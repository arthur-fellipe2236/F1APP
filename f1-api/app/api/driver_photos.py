import unicodedata

from sqlalchemy import or_

from ..models import Driver, DriverSeasonPhoto

VALID_PORTRAIT_STATUSES = ("approved", "pending_review", "rejected")

# RESTRICTED_EDITORIAL_2026_FALLBACK:
# Fotografias oficiais da temporada 2026 (uso editorial restrito; nao redistribuir).
VERIFIED_2026_SEASON_PHOTOS = {
    "lando norris": (
        "https://media.formula1.com/image/upload/v1740000001/"
        "common/f1/2026/mclaren/lannor01/2026mclarenlannor01right.webp"
    ),
    "oscar piastri": (
        "https://media.formula1.com/image/upload/v1740000001/"
        "common/f1/2026/mclaren/oscpia01/2026mclarenoscpia01right.webp"
    ),
    "andrea kimi antonelli": (
        "https://media.formula1.com/image/upload/c_fill%2Cw_720/q_auto/v1740000001/"
        "common/f1/2026/mercedes/andant01/2026mercedesandant01right.webp"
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
}

# 11 retratos de 1950 documentados em f1-app/public/drivers/ATTRIBUTION_1950.md
VERIFIED_1950_PORTRAITS: list[dict] = [
    {
        "names": ["luigi fagioli"],
        "team_name": "Alfa Romeo",
        "photo_url": "/drivers/fagioli.jpg",
        "source_url": "https://commons.wikimedia.org/wiki/File:Luigi_Fagioli_in_his_Maserati_at_the_1932_Targa_Florio_(cropped).jpg",
        "author": "Agence de presse Meurisse / Bibliothèque nationale de France (Gallica)",
        "license": "Public domain",
        "license_url": None,
        "attribution_required": False,
        "width": 645,
        "height": 800,
        "adaptation_notes": "Redimensionado (645x800)",
    },
    {
        "names": ["louis rosier"],
        "team_name": "Talbot-Lago",
        "photo_url": "/drivers/rosier.jpg",
        "source_url": "https://commons.wikimedia.org/wiki/File:Louis_Rosier_Zandvoort_1950.jpg",
        "author": "Noske, J.D. / Anefo",
        "license": "CC BY-SA 3.0 nl",
        "license_url": "https://creativecommons.org/licenses/by-sa/3.0/nl/deed.en",
        "attribution_required": True,
        "width": 800,
        "height": 795,
        "adaptation_notes": "Recorte centrado no piloto/cockpit #18 e redimensionamento (800x795), adaptação sob CC BY-SA 3.0 nl",
    },
    {
        "names": ["reg parnell"],
        "team_name": "Maserati",
        "photo_url": "/drivers/parnell.jpg",
        "source_url": "https://commons.wikimedia.org/wiki/File:Autoraces_te_Zandvoort,_Bestanddeelnr_902-9002.jpg",
        "author": "Daan Noske (Noske, J.D.) / Anefo — Nationaal Archief",
        "license": "CC0",
        "license_url": "http://creativecommons.org/publicdomain/zero/1.0/deed.en",
        "attribution_required": False,
        "width": 735,
        "height": 800,
        "adaptation_notes": "Recorte centrado no piloto (735x800)",
    },
    {
        "names": ["dorino serafini"],
        "team_name": "Ferrari",
        "photo_url": "/drivers/serafini.jpg",
        "source_url": "https://commons.wikimedia.org/wiki/File:1951_Ascari_Serafini_Nuvolari_ecc.jpg",
        "author": "Fotógrafo desconhecido",
        "license": "Public domain",
        "license_url": None,
        "attribution_required": False,
        "width": 210,
        "height": 265,
        "adaptation_notes": "Recorte individual do piloto à esquerda (210x265)",
    },
    {
        "names": ["peter whitehead"],
        "team_name": "Ferrari",
        "photo_url": "/drivers/whitehead.jpg",
        "source_url": "https://commons.wikimedia.org/wiki/File:Peter_Whitehead,_winner_Grand_Prix_Czechoslovakia_(Brno_1949).jpg",
        "author": "Autor desconhecido — Ruch v tělovýchově a sportu, Vol. 4, No. 38, p. 9",
        "license": "Public domain",
        "license_url": None,
        "attribution_required": False,
        "width": 349,
        "height": 349,
        "adaptation_notes": "Conversão JPEG padronizada (349x349)",
    },
    {
        "names": ["prince bira", "birabongse bhanudej", "b bira"],
        "team_name": "Maserati",
        "photo_url": "/drivers/bira.jpg",
        "source_url": "https://commons.wikimedia.org/wiki/File:Autorace_te_Zandvoort._Prins_Bira_van_Siam_kijkt_motor_van_zijn_Maserati_na,_Bestanddeelnr_902-8956.jpg",
        "author": "van Oorschot / Anefo — Nationaal Archief",
        "license": "CC0",
        "license_url": "http://creativecommons.org/publicdomain/zero/1.0/deed.en",
        "attribution_required": False,
        "width": 800,
        "height": 762,
        "adaptation_notes": "Recorte centrado no piloto e redimensionamento (800x762)",
    },
    {
        "names": ["louis chiron"],
        "team_name": "Maserati",
        "photo_url": "/drivers/chiron.jpg",
        "source_url": "https://commons.wikimedia.org/wiki/File:Louis_Chiron_1931bw.jpg",
        "author": "Georges Devred (Agence Rol)",
        "license": "Public domain",
        "license_url": None,
        "attribution_required": False,
        "width": 600,
        "height": 800,
        "adaptation_notes": "Redimensionado (600x800)",
    },
    {
        "names": ["raymond sommer"],
        "team_name": "Talbot-Lago",
        "photo_url": "/drivers/sommer.jpg",
        "source_url": "https://commons.wikimedia.org/wiki/File:Raymond_Sommer_1932.jpg",
        "author": "Agence de presse Meurisse / Bibliothèque nationale de France (Gallica)",
        "license": "Public domain",
        "license_url": None,
        "attribution_required": False,
        "width": 613,
        "height": 800,
        "adaptation_notes": "Redimensionado (613x800)",
    },
    {
        "names": ["philippe etancelin"],
        "team_name": "Talbot-Lago",
        "photo_url": "/drivers/etancelin.jpg",
        "source_url": "https://commons.wikimedia.org/wiki/File:Philippe_%C3%89tancelin_at_the_1933_Grand_Prix_de_la_Marne_(cropped).jpg",
        "author": "Agence de presse Meurisse / Bibliothèque nationale de France (Gallica)",
        "license": "Public domain",
        "license_url": None,
        "attribution_required": False,
        "width": 624,
        "height": 800,
        "adaptation_notes": "Redimensionado (624x800)",
    },
    {
        "names": ["yves giraud-cabantous", "yves cabantous"],
        "team_name": "Talbot-Lago",
        "photo_url": "/drivers/cabantous.jpg",
        "source_url": "https://commons.wikimedia.org/wiki/File:Yves_Giraud-Cabantous_in_1930.jpg",
        "author": "Agence Rol",
        "license": "Public domain",
        "license_url": None,
        "attribution_required": False,
        "width": 800,
        "height": 800,
        "adaptation_notes": "Redimensionado (800x800)",
    },
    {
        "names": ["eugene chaboud"],
        "team_name": "Talbot-Lago",
        "photo_url": "/drivers/chaboud.jpg",
        "source_url": "https://commons.wikimedia.org/wiki/File:Eug%C3%A8ne_Chaboud,_vainqueur_des_24_heures_du_Mans_1938.jpg",
        "author": "Excelsior (20 juin 1938, p. 5)",
        "license": "Public domain",
        "license_url": None,
        "attribution_required": False,
        "width": 452,
        "height": 429,
        "adaptation_notes": "Conversão JPEG padronizada (452x429)",
    },
]

DRIVER_NAME_ALIASES = {
    "yves cabantous": "yves giraud-cabantous",
    "nino farina": "giuseppe farina",
    "juan fangio": "juan manuel fangio",
    "carlos sainz jr": "carlos sainz",
    "carlos sainz jr.": "carlos sainz",
    "alex albon": "alexander albon",
    "kimi antonelli": "andrea kimi antonelli",
    "b bira": "prince bira",
    "birabongse bhanudej": "prince bira",
}


def _normalize_name(name: str | None) -> str:
    if not name:
        return ""
    decomposed = unicodedata.normalize("NFKD", name)
    ascii_only = "".join(ch for ch in decomposed if not unicodedata.combining(ch))
    return " ".join(ascii_only.lower().split())


def canonical_driver_name(name: str | None) -> str:
    norm = _normalize_name(name)
    return DRIVER_NAME_ALIASES.get(norm, norm)


def _normalize_series(series: str | None) -> str:
    value = (series or "f1").strip().lower()
    return value if value in ("f1", "f2", "f3") else "f1"


def seed_verified_1950_portraits(db_session) -> int:
    """Importa de forma idempotente os 11 retratos de 1950 já documentados.

    Não aprova os 29 retratos históricos sem documentação e não redistribui
    os 22 retratos comerciais de 2026.
    """
    drivers = Driver.query.filter(Driver.series == "f1").all()
    driver_by_norm: dict[str, Driver] = {}
    for d in drivers:
        norm = _normalize_name(d.full_name)
        driver_by_norm[norm] = d
        canon = canonical_driver_name(d.full_name)
        driver_by_norm.setdefault(canon, d)

    inserted = 0
    for entry in VERIFIED_1950_PORTRAITS:
        matched_driver = None
        for candidate_name in entry["names"]:
            norm_candidate = _normalize_name(candidate_name)
            matched_driver = driver_by_norm.get(norm_candidate) or driver_by_norm.get(
                canonical_driver_name(candidate_name)
            )
            if matched_driver:
                break
        if not matched_driver:
            continue

        existing = DriverSeasonPhoto.query.filter_by(
            driver_id=matched_driver.id,
            season=1950,
            series="f1",
            photo_url=entry["photo_url"],
        ).first()
        if existing:
            continue

        has_primary = (
            DriverSeasonPhoto.query.filter_by(
                driver_id=matched_driver.id,
                season=1950,
                series="f1",
                is_primary=True,
            ).first()
            is not None
        )

        record = DriverSeasonPhoto(
            driver_id=matched_driver.id,
            season=1950,
            series="f1",
            photo_url=entry["photo_url"],
            is_primary=not has_primary,
            status="approved",
            team_name=entry["team_name"],
            source_url=entry["source_url"],
            author=entry["author"],
            license=entry["license"],
            license_url=entry["license_url"],
            attribution_required=entry["attribution_required"],
            width=entry["width"],
            height=entry["height"],
            adaptation_notes=entry["adaptation_notes"],
        )
        db_session.add(record)
        inserted += 1

    if inserted:
        db_session.flush()
    return inserted


def resolve_driver_season_photos(
    driver_entries: list[tuple[int, str, str | None]],
    season: int | None,
    *,
    series: str = "f1",
    allow_timeless_fallback: bool = True,
) -> dict[int, str | None]:
    """Resolve retratos com governança de status, série e hierarquia por temporada.

    Prioridade:
    1. Registro aprovado e principal (is_primary=True) para (driver_id, season, series).
    2. Registro aprovado alternativo (is_primary=False) para (driver_id, season, series).
    3. Em 2026 (F1), fallback legado restrito VERIFIED_2026_SEASON_PHOTOS.
    4. Retrato atemporal aprovado (season IS NULL, is_primary=True depois False) se permitido.
    5. Sem temporada selecionada, mantém default_url (headshot_url).
    6. Caso contrário, retorna None.
    """
    if not driver_entries:
        return {}

    norm_series = _normalize_series(series)
    driver_ids = [driver_id for driver_id, _, _ in driver_entries]

    season_primary: dict[int, str] = {}
    season_alt: dict[int, str] = {}
    timeless_primary: dict[int, str] = {}
    timeless_alt: dict[int, str] = {}

    if season is not None:
        filters = [
            DriverSeasonPhoto.driver_id.in_(driver_ids),
            DriverSeasonPhoto.status == "approved",
            DriverSeasonPhoto.series == norm_series,
        ]
        if allow_timeless_fallback:
            filters.append(
                or_(
                    DriverSeasonPhoto.season == season,
                    DriverSeasonPhoto.season.is_(None),
                )
            )
        else:
            filters.append(DriverSeasonPhoto.season == season)

        rows = (
            DriverSeasonPhoto.query.filter(*filters)
            .order_by(DriverSeasonPhoto.is_primary.desc(), DriverSeasonPhoto.id.asc())
            .all()
        )
        for row in rows:
            url = (row.photo_url or "").strip()
            if not url:
                continue
            if row.season == season:
                if row.is_primary:
                    season_primary.setdefault(row.driver_id, url)
                else:
                    season_alt.setdefault(row.driver_id, url)
            elif row.season is None and allow_timeless_fallback:
                if row.is_primary:
                    timeless_primary.setdefault(row.driver_id, url)
                else:
                    timeless_alt.setdefault(row.driver_id, url)
    elif allow_timeless_fallback:
        rows = (
            DriverSeasonPhoto.query.filter(
                DriverSeasonPhoto.driver_id.in_(driver_ids),
                DriverSeasonPhoto.status == "approved",
                DriverSeasonPhoto.series == norm_series,
                DriverSeasonPhoto.season.is_(None),
            )
            .order_by(DriverSeasonPhoto.is_primary.desc(), DriverSeasonPhoto.id.asc())
            .all()
        )
        for row in rows:
            url = (row.photo_url or "").strip()
            if not url:
                continue
            if row.is_primary:
                timeless_primary.setdefault(row.driver_id, url)
            else:
                timeless_alt.setdefault(row.driver_id, url)

    resolved: dict[int, str | None] = {}
    for driver_id, full_name, default_url in driver_entries:
        # 1-2. Foto especifica da temporada (aprovada: principal, depois alternativa)
        exact = season_primary.get(driver_id) or season_alt.get(driver_id)
        if exact:
            resolved[driver_id] = exact
            continue

        # 3-4. Foto atemporal aprovada (principal, depois alternativa) se permitido
        if allow_timeless_fallback:
            timeless = timeless_primary.get(driver_id) or timeless_alt.get(driver_id)
            if timeless:
                resolved[driver_id] = timeless
                continue

        # 5. Fallback editorial legado de 2026 (exclusivamente F1, ultimo recurso)
        if season == 2026 and norm_series == "f1":
            canon = canonical_driver_name(full_name)
            verified = VERIFIED_2026_SEASON_PHOTOS.get(canon) or VERIFIED_2026_SEASON_PHOTOS.get(
                _normalize_name(full_name)
            )
            if verified:
                resolved[driver_id] = verified
                continue

        # 6. Sem temporada selecionada mantem default_url; caso contrario None
        resolved[driver_id] = default_url if season is None else None

    return resolved
