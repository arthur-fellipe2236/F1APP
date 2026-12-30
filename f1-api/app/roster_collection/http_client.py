"""Cliente HTTP resiliente para coleta de páginas e payloads de elencos."""

from __future__ import annotations

import json
import socket
import urllib.error
import urllib.request
from typing import Any, Callable, Dict

from .contracts import RosterFetchError

TextFetcher = Callable[[str, float], str]


def default_fetch_text(url: str, timeout: float = 10.0) -> str:
    """Executa GET HTTP com classificação explícita de timeout, 4xx/5xx e resposta vazia."""
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": "F1APP-RosterCollector/1.0 (+https://f1-app-navy.vercel.app)",
            "Accept": "text/html,application/json;q=0.9,*/*;q=0.8",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            status = getattr(resp, "status", 200)
            if status and status >= 400:
                raise RosterFetchError(
                    f"HTTP {status} ao consultar {url}",
                    reason="http_error",
                    status_code=int(status),
                    url=url,
                )
            body = resp.read().decode("utf-8", errors="replace")
    except RosterFetchError:
        raise
    except urllib.error.HTTPError as exc:
        raise RosterFetchError(
            f"HTTP {exc.code} ao consultar {url}",
            reason="http_error",
            status_code=int(exc.code),
            url=url,
        ) from exc
    except (TimeoutError, socket.timeout) as exc:
        raise RosterFetchError(
            f"Timeout ao consultar {url}",
            reason="timeout",
            url=url,
        ) from exc
    except urllib.error.URLError as exc:
        if isinstance(exc.reason, (TimeoutError, socket.timeout)):
            raise RosterFetchError(
                f"Timeout ao consultar {url}",
                reason="timeout",
                url=url,
            ) from exc
        raise RosterFetchError(
            f"Fonte indisponível ao consultar {url}: {exc.reason}",
            reason="network_error",
            url=url,
        ) from exc
    except OSError as exc:
        raise RosterFetchError(
            f"Erro de rede ao consultar {url}: {exc}",
            reason="network_error",
            url=url,
        ) from exc

    if not body or not body.strip():
        raise RosterFetchError(
            f"Resposta vazia recebida de {url}",
            reason="empty_response",
            url=url,
        )
    return body


def fetch_json_with(
    url: str,
    fetcher: TextFetcher = default_fetch_text,
    timeout: float = 10.0,
) -> Any:
    raw = fetcher(url, timeout)
    if not raw or not raw.strip():
        raise RosterFetchError(
            f"Resposta JSON vazia recebida de {url}",
            reason="empty_response",
            url=url,
        )
    try:
        return json.loads(raw)
    except ValueError as exc:
        raise RosterFetchError(
            f"JSON inválido recebido de {url}",
            reason="invalid_json",
            url=url,
        ) from exc


def utc_now_iso() -> str:
    from datetime import datetime, timezone

    return datetime.now(timezone.utc).isoformat()


def wrap_unexpected_fetch_error(exc: Exception, url: str) -> RosterFetchError:
    if isinstance(exc, RosterFetchError):
        return exc
    if isinstance(exc, (TimeoutError, socket.timeout)):
        return RosterFetchError(f"Timeout ao consultar {url}", reason="timeout", url=url)
    return RosterFetchError(f"Falha ao consultar {url}: {exc}", reason="network_error", url=url)
