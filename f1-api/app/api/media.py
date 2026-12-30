"""Proxy de midia otimizada (WebP redimensionado) com espelho no Blob.

GET /api/v1/media/proxy?url=<origem>&w=<largura>
- origem limitada a CDNs conhecidos (anti-SSRF)
- resultado otimizado e gravado no Vercel Blob (se BLOB_READ_WRITE_TOKEN
  existir) e mapeado no cache compartilhado (Redis); responde 302
- sem Blob, devolve o WebP diretamente com cache-control longo
"""

import hashlib
import io
import os
from pathlib import Path
import tempfile
import threading
import time
from urllib.parse import urlparse

import requests
from flask import Blueprint, make_response, redirect, request
from PIL import Image

from .. import blob, cache
from .helpers import ApiError, parse_int

bp = Blueprint("media", __name__)

ALLOWED_HOSTS = (
    "media.formula1.com",
    "www.formula1.com",
    "flagcdn.com",
    "upload.wikimedia.org",
    "thumb.wikimedia.org",
    "res.cloudinary.com",
    "images.ctfassets.net",
)
WIKIMEDIA_HOSTS = ("upload.wikimedia.org", "thumb.wikimedia.org")
USER_AGENT = (
    "F1APP-MediaProxy/1.0 "
    "(https://github.com/arthur-fellipe2236/F1APP; chinapegasus@hotmail.com)"
)
CACHE_TTL = 30 * 24 * 3600
MAX_RETRIES_429 = 3
BASE_BACKOFF_SECONDS = 0.5
MAX_BACKOFF_SECONDS = 3.0
WIKIMEDIA_MIN_INTERVAL_SECONDS = 0.15

_image_cache = {}
_image_cache_lock = threading.Lock()
_inflight_events: dict[str, threading.Event] = {}
_inflight_lock = threading.Lock()
_wikimedia_rate_lock = threading.Lock()
_wikimedia_last_request_ts = 0.0


def _disk_cache_dir() -> Path:
    configured = os.environ.get("MEDIA_CACHE_DIR", "").strip()
    base = Path(configured) if configured else (Path(tempfile.gettempdir()) / "f1api_media_cache")
    base.mkdir(parents=True, exist_ok=True)
    return base


def _read_disk_cache(key: str) -> bytes | None:
    path = _disk_cache_dir() / f"{key}.webp"
    try:
        if not path.is_file():
            return None
        age = time.time() - path.stat().st_mtime
        if age > CACHE_TTL:
            path.unlink(missing_ok=True)
            return None
        return path.read_bytes()
    except OSError:
        return None


def _write_disk_cache(key: str, data: bytes) -> None:
    path = _disk_cache_dir() / f"{key}.webp"
    tmp_path = _disk_cache_dir() / f"{key}.{threading.get_ident()}.tmp"
    try:
        tmp_path.write_bytes(data)
        tmp_path.replace(path)
    except OSError:
        tmp_path.unlink(missing_ok=True)


def _is_wikimedia_host(hostname: str | None) -> bool:
    return bool(hostname and hostname.lower() in WIKIMEDIA_HOSTS)


def _pace_wikimedia_request() -> None:
    global _wikimedia_last_request_ts
    with _wikimedia_rate_lock:
        now = time.monotonic()
        elapsed = now - _wikimedia_last_request_ts
        if elapsed < WIKIMEDIA_MIN_INTERVAL_SECONDS:
            time.sleep(WIKIMEDIA_MIN_INTERVAL_SECONDS - elapsed)
        _wikimedia_last_request_ts = time.monotonic()


def _retry_delay(response: requests.Response, attempt: int) -> float:
    retry_after = response.headers.get("Retry-After")
    if retry_after:
        try:
            parsed = float(retry_after)
            if parsed > 0:
                return min(parsed, MAX_BACKOFF_SECONDS)
        except ValueError:
            pass
    return min(BASE_BACKOFF_SECONDS * (2**attempt), MAX_BACKOFF_SECONDS)


def _fetch_upstream(url: str) -> requests.Response:
    hostname = urlparse(url).hostname
    is_wikimedia = _is_wikimedia_host(hostname)
    last_status = 502

    for attempt in range(MAX_RETRIES_429 + 1):
        if is_wikimedia:
            _pace_wikimedia_request()
        response = requests.get(
            url, headers={"User-Agent": USER_AGENT}, timeout=30
        )
        last_status = response.status_code
        if response.status_code == 200:
            return response
        if response.status_code in (429, 503):
            if attempt < MAX_RETRIES_429:
                time.sleep(_retry_delay(response, attempt))
                continue
            raise ApiError("origem da midia limitou requisicoes", 429)
        raise ApiError("origem da midia indisponivel", 502)

    raise ApiError("origem da midia limitou requisicoes", 429 if last_status == 429 else 502)


def _optimized_bytes(url, width):
    response = _fetch_upstream(url)
    image = Image.open(io.BytesIO(response.content))
    if image.width > width:
        height = max(1, round(image.height * width / image.width))
        image = image.resize((width, height), Image.LANCZOS)
    if image.mode not in ("RGB", "RGBA"):
        image = image.convert("RGBA")
    buffer = io.BytesIO()
    image.save(buffer, format="WEBP", quality=80, method=4)
    return buffer.getvalue()


@bp.get("/media/proxy")
def media_proxy():
    """
    Proxy otimizado de imagens (WebP + Blob)
    ---
    tags:
      - Media
    parameters:
      - in: query
        name: url
        required: true
        schema:
          type: string
        description: URL da imagem (CDNs oficiais permitidos)
      - in: query
        name: w
        schema:
          type: integer
          default: 640
          minimum: 16
          maximum: 1280
        description: Largura maxima em pixels
    responses:
      302:
        description: Redirecionamento para o Blob publico otimizado
      200:
        description: WebP otimizado (sem Blob configurado)
        content:
          image/webp:
            schema:
              type: string
              format: binary
      400:
        description: URL fora da lista permitida
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/Error'
    """
    url = request.args.get("url") or ""
    parsed = urlparse(url)
    is_motorsport = parsed.hostname and parsed.hostname.endswith('.motorsport.com')
    if parsed.scheme != "https" or (parsed.hostname not in ALLOWED_HOSTS and not is_motorsport):
        raise ApiError(
            "Somente imagens de formula1.com, flagcdn.com e wikimedia.org",
            400,
        )
    width = parse_int(request.args.get("w"), "w") or 640
    width = max(16, min(width, 1280))

    key = hashlib.sha1(f"{url}|{width}".encode()).hexdigest()
    redis_hit = cache.get(f"media:{key}")
    if redis_hit:
        return redirect(redis_hit, code=302)

    with _image_cache_lock:
        mem_hit = _image_cache.get(key)
    if mem_hit is not None:
        stored_url, data = mem_hit
    else:
        disk_hit = _read_disk_cache(key)
        if disk_hit is not None:
            stored_url, data = None, disk_hit
            with _image_cache_lock:
                _image_cache[key] = (stored_url, data)
        else:
            # Singleflight: evita fetches duplicados em rajada para o mesmo asset
            with _inflight_lock:
                event = _inflight_events.get(key)
                is_owner = event is None
                if is_owner:
                    event = threading.Event()
                    _inflight_events[key] = event

            if not is_owner:
                event.wait(timeout=35)
                with _image_cache_lock:
                    mem_after = _image_cache.get(key)
                if mem_after is not None:
                    stored_url, data = mem_after
                else:
                    disk_after = _read_disk_cache(key)
                    if disk_after is None:
                        raise ApiError("origem da midia temporariamente indisponivel", 503)
                    stored_url, data = None, disk_after
            else:
                try:
                    try:
                        data = _optimized_bytes(url, width)
                    except ApiError as exc:
                        if exc.status_code == 429 or _is_wikimedia_host(parsed.hostname):
                            raise
                        return redirect(url, code=302)
                    except (OSError, requests.RequestException):
                        if _is_wikimedia_host(parsed.hostname):
                            raise ApiError("origem da midia temporariamente indisponivel", 503)
                        return redirect(url, code=302)

                    _write_disk_cache(key, data)
                    stored_url = None
                    if blob.enabled():
                        try:
                            stored_url = blob.upload_public(
                                f"media/{key}.webp", data, "image/webp"
                            )
                        except requests.RequestException:
                            stored_url = None
                    if stored_url:
                        cache.set(f"media:{key}", stored_url, CACHE_TTL)
                    else:
                        with _image_cache_lock:
                            _image_cache[key] = (stored_url, data)
                            if len(_image_cache) > 100:
                                _image_cache.pop(next(iter(_image_cache)))
                finally:
                    with _inflight_lock:
                        _inflight_events.pop(key, None)
                    event.set()

    if stored_url:
        return redirect(stored_url, code=302)

    response = make_response(data)
    response.headers["Content-Type"] = "image/webp"
    response.headers["Cache-Control"] = "public, max-age=2592000, immutable"
    return response
