import unicodedata

from ..models import DriverSeasonPhoto

# Fotografias oficiais verificadas (1336x3840 WebP, uniformes 2026+)
VERIFIED_2026_PLUS_SEASON_PHOTOS = {
    "lando norris": (
        "https://media.formula1.com/image/upload/v1740000001/"
        "common/f1/2026/mclaren/lannor01/2026mclarenlannor01right.webp"
    ),
    "oscar piastri": (
        "https://media.formula1.com/image/upload/v1740000001/"
        "common/f1/2026/mclaren/oscpia01/2026mclarenoscpia01right.webp"
    ),
    "george russell": (
        "https://media.formula1.com/image/upload/v1740000001/"
        "common/f1/2026/mercedes/georus01/2026mercedesgeorus01right.webp"
    ),
    "max verstappen": (
        "https://media.formula1.com/image/upload/v1740000001/"
        "common/f1/2026/redbullracing/maxver01/2026redbullracingmaxver01right.webp"
    ),
    "charles leclerc": (
        "https://media.formula1.com/image/upload/v1740000001/"
        "common/f1/2026/ferrari/chalec01/2026ferrarichalec01right.webp"
    ),
    "lewis hamilton": (
        "https://media.formula1.com/image/upload/v1740000001/"
        "common/f1/2026/ferrari/lewham01/2026ferrarilewham01right.webp"
    ),
    "alexander albon": (
        "https://media.formula1.com/image/upload/v1740000001/"
        "common/f1/2026/williams/alealb01/2026williamsalealb01right.webp"
    ),
    "carlos sainz": (
        "https://media.formula1.com/image/upload/v1740000001/"
        "common/f1/2026/williams/carsai01/2026williamscarsai01right.webp"
    ),
    "fernando alonso": (
        "https://media.formula1.com/image/upload/v1740000001/"
        "common/f1/2026/astonmartin/feralo01/2026astonmartinferalo01right.webp"
    ),
    "lance stroll": (
        "https://media.formula1.com/image/upload/v1740000001/"
        "common/f1/2026/astonmartin/lanstr01/2026astonmartinlanstr01right.webp"
    ),
    "pierre gasly": (
        "https://media.formula1.com/image/upload/v1740000001/"
        "common/f1/2026/alpine/piegas01/2026alpinepiegas01right.webp"
    ),
    "franco colapinto": (
        "https://media.formula1.com/image/upload/v1740000001/"
        "common/f1/2026/alpine/fracol01/2026alpinefracol01right.webp"
    ),
    "oliver bearman": (
        "https://media.formula1.com/image/upload/v1740000001/"
        "common/f1/2026/haas/olibea01/2026haasolibea01right.webp"
    ),
    "liam lawson": (
        "https://media.formula1.com/image/upload/v1740000001/"
        "common/f1/2026/racingbulls/lialaw01/2026racingbullslialaw01right.webp"
    ),
    "isack hadjar": (
        "https://media.formula1.com/image/upload/v1740000001/"
        "common/f1/2026/redbullracing/isahad01/2026redbullracingisahad01right.webp"
    ),
    "arvid lindblad": (
        "https://media.formula1.com/image/upload/v1740000001/"
        "common/f1/2026/racingbulls/arvlin01/2026racingbullsarvlin01right.webp"
    ),
    "nico hulkenberg": (
        "https://media.formula1.com/image/upload/v1740000001/"
        "common/f1/2026/audi/nichul01/2026audinichul01right.webp"
    ),
    "gabriel bortoleto": (
        "https://media.formula1.com/image/upload/v1740000001/"
        "common/f1/2026/audi/gabbor01/2026audigabbor01right.webp"
    ),
    "sergio perez": (
        "https://media.formula1.com/image/upload/v1740000001/"
        "common/f1/2026/cadillac/serper01/2026cadillacserper01right.webp"
    ),
    "valtteri bottas": (
        "https://media.formula1.com/image/upload/v1740000001/"
        "common/f1/2026/cadillac/valbot01/2026cadillacvalbot01right.webp"
    ),
    "esteban ocon": (
        "https://media.formula1.com/image/upload/v1740000001/"
        "common/f1/2026/haas/estoco01/2026haasestoco01right.webp"
    ),
    "rafael camara": (
        "https://media.formula1.com/image/upload/v1740000001/"
        "common/f1/2026/haas/rafcam01/2026haasrafcam01right.webp"
    ),
}


def _normalize_name(name: str | None) -> str:
    if not name:
        return ""
    decomposed = unicodedata.normalize("NFKD", name)
    ascii_only = "".join(ch for ch in decomposed if not unicodedata.combining(ch))
    return " ".join(ascii_only.lower().split())


def _is_current_2026_official_url(url: str | None, verified_url: str) -> bool:
    if not url:
        return False
    return url.strip() == verified_url


def resolve_driver_season_photos(
    driver_entries: list[tuple[int, str, str | None]],
    season: int | None,
) -> dict[int, str | None]:
    """Resolve a foto de cada piloto para a temporada informada.

    Regras:
    - Para temporadas ``>= 2026``, pilotos em ``VERIFIED_2026_PLUS_SEASON_PHOTOS``
      recebem sempre o retrato oficial corrigido de 2026+ (substituindo também URLs
      antigas em alta resolução ou registros em ``DriverSeasonPhoto`` com equipe/uniforme
      incorreto). Um registro de ``DriverSeasonPhoto`` só prevalece quando corresponde
      exatamente à URL oficial verificada daquele piloto.
    - Para demais pilotos ou temporadas históricas (``< 2026``), prioriza
      ``DriverSeasonPhoto`` e faz fallback para ``headshot_url``.
    """
    if not driver_entries:
        return {}

    db_photos: dict[int, str] = {}
    if season is not None:
        driver_ids = [driver_id for driver_id, _, _ in driver_entries]
        rows = DriverSeasonPhoto.query.filter(
            DriverSeasonPhoto.season == season,
            DriverSeasonPhoto.driver_id.in_(driver_ids),
        ).all()
        db_photos = {row.driver_id: row.photo_url for row in rows if row.photo_url}

    resolved: dict[int, str | None] = {}
    for driver_id, full_name, default_url in driver_entries:
        db_url = db_photos.get(driver_id)
        if season is not None and season >= 2026:
            verified = VERIFIED_2026_PLUS_SEASON_PHOTOS.get(_normalize_name(full_name))
            if verified:
                if db_url and _is_current_2026_official_url(db_url, verified):
                    resolved[driver_id] = db_url.strip()
                else:
                    resolved[driver_id] = verified
                continue

        if db_url:
            resolved[driver_id] = db_url
        else:
            resolved[driver_id] = default_url

    return resolved
