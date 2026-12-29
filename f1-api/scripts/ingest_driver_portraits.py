#!/usr/bin/env python3
"""Pipeline READ-ONLY de descoberta de retratos no Wikimedia Commons.

Coleta candidatos por nome e aliases, extrai metadados (autor, origem,
dimensões e licença), detecta duplicatas por URL e SHA-256 (opcional) e
gera relatórios JSON e Markdown para revisão humana.

Regras:
- Nunca aprova automaticamente imagens (status sempre 'pending_review').
- Sinaliza licenças ausentes, comerciais ou conflitantes.
- Não baixa nem incorpora imagens ao repositório automaticamente.
"""

from __future__ import annotations

import argparse
import hashlib
import html
import json
import re
import time
import unicodedata
from pathlib import Path
from typing import Any
from urllib.parse import urlparse, urlunparse

import requests

USER_AGENT = "F1APP-PortraitIngest/1.0 (https://github.com/arthur-fellipe2236/F1APP; contact@f1app.local)"
COMMONS_API = "https://commons.wikimedia.org/w/api.php"
ENWIKI_API = "https://en.wikipedia.org/w/api.php"

FREE_LICENSE_PREFIXES = (
    "public domain",
    "cc0",
    "cc by ",
    "cc-by",
    "cc by-sa",
    "cc-by-sa",
    "ogl",
)

BLOCKED_LICENSE_MARKERS = (
    "fair use",
    "non-free",
    "all rights reserved",
    "copyrighted",
)


def clean_html(raw: str | None) -> str:
    if not raw:
        return ""
    text = re.sub(r"<[^>]+>", " ", html.unescape(raw))
    return " ".join(text.split()).strip()


def normalize_name(name: str | None) -> str:
    if not name:
        return ""
    decomposed = unicodedata.normalize("NFKD", name)
    ascii_only = "".join(ch for ch in decomposed if not unicodedata.combining(ch))
    return " ".join(ascii_only.lower().split())


def normalize_url(url: str | None) -> str:
    if not url:
        return ""
    parsed = urlparse(url.strip())
    return urlunparse((parsed.scheme.lower(), parsed.netloc.lower(), parsed.path, "", "", ""))


def evaluate_license(license_short: str, author: str, license_url: str) -> tuple[str, bool, str]:
    """Avalia metadados sem nunca aprovar automaticamente.

    Retorna (status_candidato, has_conflict, reason).
    """
    lic_norm = normalize_name(license_short)
    if not lic_norm:
        return "pending_review", True, "missing_license"
    if any(marker in lic_norm for marker in BLOCKED_LICENSE_MARKERS):
        return "pending_review", True, f"non_free_or_restricted:{license_short}"
    if not any(lic_norm.startswith(prefix) for prefix in FREE_LICENSE_PREFIXES):
        return "pending_review", True, f"unrecognized_license:{license_short}"
    if not author or normalize_name(author) in ("unknown", "unknown author"):
        if "public domain" not in lic_norm and "cc0" not in lic_norm:
            return "pending_review", True, "missing_author_for_attribution"
    if ("cc by" in lic_norm or "cc-by" in lic_norm) and not license_url:
        return "pending_review", True, "missing_license_url"
    return "pending_review", False, "eligible_for_human_review"


def compute_remote_sha256(session: requests.Session, url: str) -> str | None:
    resp = session.get(url, timeout=20, stream=True)
    resp.raise_for_status()
    digest = hashlib.sha256()
    for chunk in resp.iter_content(chunk_size=65536):
        if chunk:
            digest.update(chunk)
    return digest.hexdigest()


def compute_local_sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(65536), b""):
            digest.update(chunk)
    return digest.hexdigest()


def fetch_wikipedia_pageimage(
    session: requests.Session, query_names: list[str], delay: float
) -> tuple[str | None, str | None]:
    for name in query_names:
        resp = session.get(
            ENWIKI_API,
            params={
                "format": "json",
                "action": "query",
                "titles": name,
                "redirects": "1",
                "prop": "pageimages",
                "piprop": "name",
            },
            timeout=15,
        )
        resp.raise_for_status()
        pages = resp.json().get("query", {}).get("pages", {})
        for page in pages.values():
            pageimage = page.get("pageimage")
            if pageimage:
                time.sleep(delay)
                return f"File:{pageimage}", name
        time.sleep(delay)
    return None, None


def fetch_commons_metadata(
    session: requests.Session, file_titles: list[str]
) -> dict[str, dict[str, Any]]:
    if not file_titles:
        return {}
    resp = session.get(
        COMMONS_API,
        params={
            "format": "json",
            "action": "query",
            "titles": "|".join(file_titles),
            "prop": "imageinfo",
            "iiprop": "url|size|extmetadata",
        },
        timeout=20,
    )
    resp.raise_for_status()
    pages = resp.json().get("query", {}).get("pages", {})
    out: dict[str, dict[str, Any]] = {}
    for page in pages.values():
        ii = (page.get("imageinfo") or [{}])[0]
        ext = ii.get("extmetadata") or {}
        if not ii.get("url"):
            continue
        out[page["title"]] = {
            "title": page["title"],
            "image_url": ii.get("url"),
            "source_url": ii.get("descriptionurl"),
            "width": ii.get("width"),
            "height": ii.get("height"),
            "author": clean_html((ext.get("Artist") or {}).get("value")),
            "license": clean_html((ext.get("LicenseShortName") or {}).get("value")),
            "license_url": clean_html((ext.get("LicenseUrl") or {}).get("value")),
            "attribution_required": clean_html(
                (ext.get("AttributionRequired") or {}).get("value")
            ).lower()
            == "true",
            "date": clean_html((ext.get("DateTimeOriginal") or {}).get("value")),
        }
    return out


def discover_candidates(
    drivers: list[dict[str, Any]],
    *,
    existing_urls: set[str] | None = None,
    existing_hashes: set[str] | None = None,
    delay: float = 0.5,
    compute_sha256: bool = False,
    session: requests.Session | None = None,
) -> list[dict[str, Any]]:
    seen_urls = {normalize_url(u) for u in (existing_urls or set()) if u}
    seen_hashes = set(existing_hashes or set())
    http = session or requests.Session()
    http.headers.update({"User-Agent": USER_AGENT})

    candidates: list[dict[str, Any]] = []
    for entry in drivers:
        canonical = entry["name"]
        aliases = entry.get("aliases") or []
        search_terms = [canonical, *aliases]
        file_title, matched_term = fetch_wikipedia_pageimage(http, search_terms, delay)
        if not file_title:
            candidates.append(
                {
                    "driver": canonical,
                    "matched_alias": None,
                    "status": "pending_review",
                    "duplicate": False,
                    "license_conflict": True,
                    "reason": "no_candidate_found",
                }
            )
            continue

        meta_map = fetch_commons_metadata(http, [file_title])
        meta = meta_map.get(file_title) or meta_map.get(file_title.replace("_", " "))
        time.sleep(delay)
        if not meta:
            candidates.append(
                {
                    "driver": canonical,
                    "matched_alias": matched_term,
                    "status": "pending_review",
                    "duplicate": False,
                    "license_conflict": True,
                    "reason": "commons_metadata_missing",
                }
            )
            continue

        norm_url = normalize_url(meta["image_url"])
        is_dup = norm_url in seen_urls
        seen_urls.add(norm_url)

        sha256_hex = None
        if compute_sha256 and meta.get("image_url"):
            sha256_hex = compute_remote_sha256(http, meta["image_url"])
            time.sleep(delay)
            if sha256_hex in seen_hashes:
                is_dup = True
            elif sha256_hex:
                seen_hashes.add(sha256_hex)

        status, conflict, reason = evaluate_license(
            meta["license"], meta["author"], meta["license_url"]
        )
        candidates.append(
            {
                "driver": canonical,
                "matched_alias": matched_term,
                "status": status,  # Sempre pending_review; nunca aprova automaticamente
                "duplicate": is_dup,
                "license_conflict": conflict,
                "reason": "duplicate_detected" if is_dup else reason,
                "title": meta["title"],
                "image_url": meta["image_url"],
                "source_url": meta["source_url"],
                "width": meta["width"],
                "height": meta["height"],
                "author": meta["author"],
                "license": meta["license"],
                "license_url": meta["license_url"],
                "attribution_required": meta["attribution_required"],
                "date": meta["date"],
                "sha256": sha256_hex,
            }
        )

    return candidates


def render_markdown_report(candidates: list[dict[str, Any]]) -> str:
    lines = [
        "# Relatório de Candidatos — Wikimedia Commons (pending_review)",
        "",
        "Nenhuma imagem é aprovada automaticamente por este script.",
        "",
        "| Piloto | Status | Duplicata | Conflito de Licença | Licença | Autor | Dimensões | Origem |",
        "| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |",
    ]
    for item in candidates:
        dims = (
            f"{item.get('width')}x{item.get('height')}"
            if item.get("width") and item.get("height")
            else "—"
        )
        lines.append(
            "| {driver} | {status} | {dup} | {conf} | {lic} | {auth} | {dims} | {src} |".format(
                driver=item.get("driver", ""),
                status=item.get("status", "pending_review"),
                dup="sim" if item.get("duplicate") else "não",
                conf="sim" if item.get("license_conflict") else "não",
                lic=item.get("license") or "—",
                auth=item.get("author") or "—",
                dims=dims,
                src=item.get("source_url") or "—",
            )
        )
    return "\n".join(lines) + "\n"


def main() -> int:
    parser = argparse.ArgumentParser(description="Descoberta Wikimedia Commons para retratos de pilotos")
    parser.add_argument("--input-json", required=True, help="JSON com lista de {name, aliases}")
    parser.add_argument("--out-json", required=True, help="Caminho do relatório JSON")
    parser.add_argument("--out-md", required=True, help="Caminho do relatório Markdown")
    parser.add_argument("--delay", type=float, default=0.5, help="Intervalo entre requisições (s)")
    parser.add_argument("--compute-sha256", action="store_true", help="Calcula SHA-256 para deduplicação")
    args = parser.parse_args()

    drivers = json.loads(Path(args.input_json).read_text(encoding="utf-8"))
    candidates = discover_candidates(
        drivers,
        delay=args.delay,
        compute_sha256=args.compute_sha256,
    )

    out_json = Path(args.out_json)
    out_json.parent.mkdir(parents=True, exist_ok=True)
    out_json.write_text(json.dumps(candidates, indent=2, ensure_ascii=False), encoding="utf-8")

    out_md = Path(args.out_md)
    out_md.parent.mkdir(parents=True, exist_ok=True)
    out_md.write_text(render_markdown_report(candidates), encoding="utf-8")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
