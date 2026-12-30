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

# 11 retratos aprovados de 1950 documentados em f1-app/public/drivers/ATTRIBUTION_1950.md
VERIFIED_1950_PORTRAITS: list[dict] = [
    {
        "names": ["nino farina", "giuseppe farina", "emilio giuseppe farina"],
        "team_name": "Alfa Romeo",
        "photo_url": "/drivers/1950/nino_farina_1950.jpg",
        "source_url": "https://commons.wikimedia.org/wiki/File:Giuseppe_Farina_-_El_Gr%C3%A1fico_1750.jpg",
        "author": "El Gráfico",
        "license": "Public domain",
        "license_url": None,
        "attribution_required": False,
        "width": 800,
        "height": 1000,
        "adaptation_notes": "Recorte individual e padronização 800x1000 JPEG",
    },
    {
        "names": ["juan fangio", "juan manuel fangio"],
        "team_name": "Alfa Romeo",
        "photo_url": "/drivers/1950/juan_fangio_1950.jpg",
        "source_url": "https://commons.wikimedia.org/wiki/File:Fangio_froilan_1953.jpg",
        "author": 'Autor desconhecido — Fototeca "Benito Panunzi" (Biblioteca Nacional da Argentina)',
        "license": "Public domain",
        "license_url": None,
        "attribution_required": False,
        "width": 800,
        "height": 1000,
        "adaptation_notes": "Recorte individual à esquerda e padronização 800x1000 JPEG",
    },
    {
        "names": ["luigi fagioli"],
        "team_name": "Alfa Romeo",
        "photo_url": "/drivers/1950/luigi_fagioli_1950.jpg",
        "source_url": "https://commons.wikimedia.org/wiki/File:Luigi_Fagioli_in_his_Maserati_at_the_1932_Targa_Florio_(cropped).jpg",
        "author": "Agence de presse Meurisse / Bibliothèque nationale de France (Gallica)",
        "license": "Public domain",
        "license_url": None,
        "attribution_required": False,
        "width": 800,
        "height": 1000,
        "adaptation_notes": "Padronização 800x1000 JPEG",
    },
    {
        "names": ["louis rosier"],
        "team_name": "Talbot-Lago",
        "photo_url": "/drivers/1950/louis_rosier_1950.jpg",
        "source_url": "https://commons.wikimedia.org/wiki/File:Louis_Rosier_Zandvoort_1950.jpg",
        "author": "Noske, J.D. / Anefo",
        "license": "CC BY-SA 3.0 nl",
        "license_url": "https://creativecommons.org/licenses/by-sa/3.0/nl/deed.en",
        "attribution_required": True,
        "width": 800,
        "height": 1000,
        "adaptation_notes": "Recorte centrado no piloto/cockpit #18 e padronização 800x1000 JPEG, adaptação sob CC BY-SA 3.0 nl",
    },
    {
        "names": ["alberto ascari"],
        "team_name": "Ferrari",
        "photo_url": "/drivers/1950/alberto_ascari_1950.jpg",
        "source_url": "https://commons.wikimedia.org/wiki/File:Alberto_Ascari_-_El_Gr%C3%A1fico_1587.jpg",
        "author": "El Gráfico",
        "license": "Public domain",
        "license_url": None,
        "attribution_required": False,
        "width": 800,
        "height": 1000,
        "adaptation_notes": "Recorte individual e padronização 800x1000 JPEG",
    },
    {
        "names": ["prince bira", "birabongse bhanudej", "b bira"],
        "team_name": "Maserati",
        "photo_url": "/drivers/1950/prince_bira_1950.jpg",
        "source_url": "https://commons.wikimedia.org/wiki/File:Autorace_te_Zandvoort._Prins_Bira_van_Siam_kijkt_motor_van_zijn_Maserati_na,_Bestanddeelnr_902-8956.jpg",
        "author": "van Oorschot / Anefo — Nationaal Archief",
        "license": "CC0",
        "license_url": "http://creativecommons.org/publicdomain/zero/1.0/deed.en",
        "attribution_required": False,
        "width": 800,
        "height": 1000,
        "adaptation_notes": "Recorte centrado no piloto e padronização 800x1000 JPEG",
    },
    {
        "names": ["louis chiron"],
        "team_name": "Maserati",
        "photo_url": "/drivers/1950/louis_chiron_1950.jpg",
        "source_url": "https://commons.wikimedia.org/wiki/File:Louis_Chiron_1931bw.jpg",
        "author": "Georges Devred (Agence Rol)",
        "license": "Public domain",
        "license_url": None,
        "attribution_required": False,
        "width": 800,
        "height": 1000,
        "adaptation_notes": "Padronização 800x1000 JPEG",
    },
    {
        "names": ["reg parnell"],
        "team_name": "Maserati",
        "photo_url": "/drivers/1950/reg_parnell_1950.jpg",
        "source_url": "https://commons.wikimedia.org/wiki/File:Autoraces_te_Zandvoort,_Bestanddeelnr_902-9002.jpg",
        "author": "Daan Noske (Noske, J.D.) / Anefo — Nationaal Archief",
        "license": "CC0",
        "license_url": "http://creativecommons.org/publicdomain/zero/1.0/deed.en",
        "attribution_required": False,
        "width": 800,
        "height": 1000,
        "adaptation_notes": "Recorte centrado no piloto e padronização 800x1000 JPEG",
    },
    {
        "names": ["yves giraud-cabantous", "yves cabantous"],
        "team_name": "Talbot-Lago",
        "photo_url": "/drivers/1950/yves_cabantous_1950.jpg",
        "source_url": "https://commons.wikimedia.org/wiki/File:Yves_Giraud-Cabantous_in_1930.jpg",
        "author": "Agence Rol",
        "license": "Public domain",
        "license_url": None,
        "attribution_required": False,
        "width": 800,
        "height": 1000,
        "adaptation_notes": "Padronização 800x1000 JPEG",
    },
    {
        "names": ["raymond sommer"],
        "team_name": "Talbot-Lago",
        "photo_url": "/drivers/1950/raymond_sommer_1950.jpg",
        "source_url": "https://commons.wikimedia.org/wiki/File:Raymond_Sommer_1932.jpg",
        "author": "Agence de presse Meurisse / Bibliothèque nationale de France (Gallica)",
        "license": "Public domain",
        "license_url": None,
        "attribution_required": False,
        "width": 800,
        "height": 1000,
        "adaptation_notes": "Padronização 800x1000 JPEG",
    },
    {
        "names": ["philippe etancelin"],
        "team_name": "Talbot-Lago",
        "photo_url": "/drivers/1950/philippe_etancelin_1950.jpg",
        "source_url": "https://commons.wikimedia.org/wiki/File:Philippe_%C3%89tancelin_at_the_1933_Grand_Prix_de_la_Marne_(cropped).jpg",
        "author": "Agence de presse Meurisse / Bibliothèque nationale de France (Gallica)",
        "license": "Public domain",
        "license_url": None,
        "attribution_required": False,
        "width": 800,
        "height": 1000,
        "adaptation_notes": "Padronização 800x1000 JPEG",
    },
]

# Catálogo sazonal verificado de retratos com licença aberta (2025-1950).
# Cada entrada preserva equipe, período, fonte, autoria, licença, dimensões e
# natureza (restricted_editorial=False para licenças abertas).
VERIFIED_SEASON_PHOTOS: dict[int, dict[str, dict]] = {
    2025: {
        "lando norris": {
            "team_name": "McLaren",
            "team_period": "2025 (temporada completa)",
            "photo_url": "https://upload.wikimedia.org/wikipedia/commons/thumb/9/90/2024-08-25_Motorsport%2C_Formel_1%2C_Gro%C3%9Fer_Preis_der_Niederlande_2024_STP_3968_by_Stepro_%28cropped2%29.jpg/500px-2024-08-25_Motorsport%2C_Formel_1%2C_Gro%C3%9Fer_Preis_der_Niederlande_2024_STP_3968_by_Stepro_%28cropped2%29.jpg",
            "source_url": "https://commons.wikimedia.org/wiki/File:2024-08-25_Motorsport,_Formel_1,_Gro%C3%9Fer_Preis_der_Niederlande_2024_STP_3968_by_Stepro_(cropped2).jpg",
            "author": "Steffen Prößdorf / Mb2437",
            "license": "CC BY-SA 4.0",
            "license_url": "https://creativecommons.org/licenses/by-sa/4.0",
            "attribution_required": True,
            "restricted_editorial": False,
            "width": 1234,
            "height": 1521,
            "adaptation_notes": "Retrato de busto em uniforme McLaren (2024-08-25)",
        },
        "max verstappen": {
            "team_name": "Red Bull Racing",
            "team_period": "2025 (temporada completa)",
            "photo_url": "https://upload.wikimedia.org/wikipedia/commons/thumb/5/52/2024-08-25_Motorsport%2C_Formel_1%2C_Gro%C3%9Fer_Preis_der_Niederlande_2024_STP_3973_by_Stepro_%28medium_crop%29.jpg/500px-2024-08-25_Motorsport%2C_Formel_1%2C_Gro%C3%9Fer_Preis_der_Niederlande_2024_STP_3973_by_Stepro_%28medium_crop%29.jpg",
            "source_url": "https://commons.wikimedia.org/wiki/File:2024-08-25_Motorsport,_Formel_1,_Gro%C3%9Fer_Preis_der_Niederlande_2024_STP_3973_by_Stepro_(medium_crop).jpg",
            "author": "Steffen Prößdorf",
            "license": "CC BY-SA 4.0",
            "license_url": "https://creativecommons.org/licenses/by-sa/4.0",
            "attribution_required": True,
            "restricted_editorial": False,
            "width": 1728,
            "height": 2282,
            "adaptation_notes": "Retrato de busto em uniforme Oracle Red Bull Racing (2024-08-25)",
        },
        "oscar piastri": {
            "team_name": "McLaren",
            "team_period": "2025 (temporada completa)",
            "photo_url": "https://upload.wikimedia.org/wikipedia/commons/thumb/9/97/Oscar_Piastri_2025_%28cropped%29.jpg/500px-Oscar_Piastri_2025_%28cropped%29.jpg",
            "source_url": "https://commons.wikimedia.org/wiki/File:Oscar_Piastri_2025_(cropped).jpg",
            "author": "Wikimedia Commons contributor (Oscar Piastri 2025)",
            "license": "CC BY-SA 4.0",
            "license_url": "https://creativecommons.org/licenses/by-sa/4.0",
            "attribution_required": True,
            "restricted_editorial": False,
            "width": 3024,
            "height": 3104,
            "adaptation_notes": "Uniforme oficial McLaren 2025",
        },
        "lewis hamilton": {
            "team_name": "Ferrari",
            "team_period": "2025 (temporada completa)",
            "photo_url": "https://upload.wikimedia.org/wikipedia/commons/thumb/3/32/2025_Japan_GP_-_Ferrari_-_Lewis_Hamilton_-_Fanzone_Stage_%28cropped%29.jpg/500px-2025_Japan_GP_-_Ferrari_-_Lewis_Hamilton_-_Fanzone_Stage_%28cropped%29.jpg",
            "source_url": "https://commons.wikimedia.org/wiki/File:2025_Japan_GP_-_Ferrari_-_Lewis_Hamilton_-_Fanzone_Stage_(cropped).jpg",
            "author": "Liauzh",
            "license": "CC BY-SA 4.0",
            "license_url": "https://creativecommons.org/licenses/by-sa/4.0",
            "attribution_required": True,
            "restricted_editorial": False,
            "width": 1068,
            "height": 1678,
            "adaptation_notes": "Uniforme oficial Scuderia Ferrari HP no GP do Japão 2025 (2025-04-05)",
        },
        "andrea kimi antonelli": {
            "team_name": "Mercedes",
            "team_period": "2025 (temporada completa)",
            "photo_url": "https://upload.wikimedia.org/wikipedia/commons/thumb/f/f3/Kimi_Antonelli_at_the_2025_US_Grand_Prix_in_Austin%2C_TX_%28cropped%29.jpg/500px-Kimi_Antonelli_at_the_2025_US_Grand_Prix_in_Austin%2C_TX_%28cropped%29.jpg",
            "source_url": "https://commons.wikimedia.org/wiki/File:Kimi_Antonelli_at_the_2025_US_Grand_Prix_in_Austin,_TX_(cropped).jpg",
            "author": "Kuyper",
            "license": "CC BY-SA 4.0",
            "license_url": "https://creativecommons.org/licenses/by-sa/4.0",
            "attribution_required": True,
            "restricted_editorial": False,
            "width": 723,
            "height": 1023,
            "adaptation_notes": "Uniforme oficial Mercedes-AMG Petronas no GP dos EUA 2025 (2025-10-17)",
        },
        "alexander albon": {
            "team_name": "Williams",
            "team_period": "2025 (identidade Atlassian Williams)",
            "photo_url": "https://upload.wikimedia.org/wikipedia/commons/thumb/4/4a/Alex_Albon_at_the_Melbourne_Walk_during_the_2026_Australian_Grand_Prix_%28028A8626%29_%28cropped%29.jpg/500px-Alex_Albon_at_the_Melbourne_Walk_during_the_2026_Australian_Grand_Prix_%28028A8626%29_%28cropped%29.jpg",
            "source_url": "https://commons.wikimedia.org/wiki/File:Alex_Albon_at_the_Melbourne_Walk_during_the_2026_Australian_Grand_Prix_(028A8626)_(cropped).jpg",
            "author": "Yu Chu Chin",
            "license": "CC BY-SA 4.0",
            "license_url": "https://creativecommons.org/licenses/by-sa/4.0",
            "attribution_required": True,
            "restricted_editorial": False,
            "width": 1492,
            "height": 1990,
            "adaptation_notes": "Uniforme Atlassian Williams F1 Team (identidade compatível com 2025)",
        },
        "fernando alonso": {
            "team_name": "Aston Martin",
            "team_period": "2025 (temporada completa)",
            "photo_url": "https://upload.wikimedia.org/wikipedia/commons/thumb/1/1e/2025_Japan_GP_-_Aston_Martin_-_Fernando_Alonso_-_Fanzone_Stage_%28cropped%29.jpg/500px-2025_Japan_GP_-_Aston_Martin_-_Fernando_Alonso_-_Fanzone_Stage_%28cropped%29.jpg",
            "source_url": "https://commons.wikimedia.org/wiki/File:2025_Japan_GP_-_Aston_Martin_-_Fernando_Alonso_-_Fanzone_Stage_(cropped).jpg",
            "author": "Liauzh",
            "license": "CC BY-SA 4.0",
            "license_url": "https://creativecommons.org/licenses/by-sa/4.0",
            "attribution_required": True,
            "restricted_editorial": False,
            "width": 729,
            "height": 1012,
            "adaptation_notes": "Uniforme oficial Aston Martin Aramco no GP do Japão 2025 (2025-04-04)",
        },
        "oliver bearman": {
            "team_name": "Haas",
            "team_period": "2025 (temporada completa)",
            "photo_url": "https://upload.wikimedia.org/wikipedia/commons/thumb/9/9a/2025_Japan_GP_-_Haas_-_Oliver_Bearman_-_Thursday_%28cropped%29.jpg/500px-2025_Japan_GP_-_Haas_-_Oliver_Bearman_-_Thursday_%28cropped%29.jpg",
            "source_url": "https://commons.wikimedia.org/wiki/File:2025_Japan_GP_-_Haas_-_Oliver_Bearman_-_Thursday_(cropped).jpg",
            "author": "Liauzh",
            "license": "CC BY-SA 4.0",
            "license_url": "https://creativecommons.org/licenses/by-sa/4.0",
            "attribution_required": True,
            "restricted_editorial": False,
            "width": 1428,
            "height": 2218,
            "adaptation_notes": "Uniforme oficial MoneyGram Haas no GP do Japão 2025 (2025-04-03)",
        },
        "liam lawson": {
            "team_name": "Racing Bulls",
            "team_period": "2025 (etapas 3-24 pela Racing Bulls; etapas 1-2 pela Red Bull Racing)",
            "photo_url": "https://upload.wikimedia.org/wikipedia/commons/thumb/8/83/Liam_Lawson_2025.png/500px-Liam_Lawson_2025.png",
            "source_url": "https://commons.wikimedia.org/wiki/File:Liam_Lawson_2025.png",
            "author": "Honda Racing US",
            "license": "CC BY 4.0",
            "license_url": "https://creativecommons.org/licenses/by/4.0",
            "attribution_required": True,
            "restricted_editorial": False,
            "width": 600,
            "height": 800,
            "adaptation_notes": "Macacão oficial Visa Cash App Racing Bulls 2025 (período principal)",
        },
        "lance stroll": {
            "team_name": "Aston Martin",
            "team_period": "2025 (temporada completa)",
            "photo_url": "https://upload.wikimedia.org/wikipedia/commons/thumb/4/4e/2025_Japan_GP_-_Aston_Martin_-_Lance_Stroll_-_Fanzone_Stage_%28cropped%29.jpg/500px-2025_Japan_GP_-_Aston_Martin_-_Lance_Stroll_-_Fanzone_Stage_%28cropped%29.jpg",
            "source_url": "https://commons.wikimedia.org/wiki/File:2025_Japan_GP_-_Aston_Martin_-_Lance_Stroll_-_Fanzone_Stage_(cropped).jpg",
            "author": "Liauzh",
            "license": "CC BY-SA 4.0",
            "license_url": "https://creativecommons.org/licenses/by-sa/4.0",
            "attribution_required": True,
            "restricted_editorial": False,
            "width": 1539,
            "height": 1944,
            "adaptation_notes": "Uniforme oficial Aston Martin Aramco no GP do Japão 2025 (2025-04-04)",
        },
        "yuki tsunoda": {
            "team_name": "Red Bull Racing",
            "team_period": "2025 (etapas 3-24 pela Red Bull Racing; etapas 1-2 pela Racing Bulls)",
            "photo_url": "https://upload.wikimedia.org/wikipedia/commons/thumb/5/54/Yuki_Tsunoda_2025.png/500px-Yuki_Tsunoda_2025.png",
            "source_url": "https://commons.wikimedia.org/wiki/File:Yuki_Tsunoda_2025.png",
            "author": "GOLDNRUSH PODCAST",
            "license": "CC BY 3.0",
            "license_url": "https://creativecommons.org/licenses/by/3.0",
            "attribution_required": True,
            "restricted_editorial": False,
            "width": 1200,
            "height": 1600,
            "adaptation_notes": "Uniforme oficial Oracle Red Bull Racing 2025 (período principal após Japão)",
        },
        "gabriel bortoleto": {
            "team_name": "Kick Sauber",
            "team_period": "2025 (temporada completa)",
            "photo_url": "https://upload.wikimedia.org/wikipedia/commons/thumb/f/fe/Gabriel_Bortoleto_%28cropped%29.jpg/500px-Gabriel_Bortoleto_%28cropped%29.jpg",
            "source_url": "https://commons.wikimedia.org/wiki/File:Gabriel_Bortoleto_(cropped).jpg",
            "author": "GingerTom14",
            "license": "CC BY-SA 4.0",
            "license_url": "https://creativecommons.org/licenses/by-sa/4.0",
            "attribution_required": True,
            "restricted_editorial": False,
            "width": 609,
            "height": 830,
            "adaptation_notes": "Uniforme oficial Stake F1 Team Kick Sauber no Festival of Speed de Goodwood 2025 (2025-07-10)",
        },
        "george russell": {
            "team_name": "Mercedes",
            "team_period": "2025 (temporada completa)",
            "photo_url": "https://upload.wikimedia.org/wikipedia/commons/thumb/7/7f/KingsLeonSilverstne040724_%2828_of_112%29_%2853838006028%29_%28cropped%29.jpg/500px-KingsLeonSilverstne040724_%2828_of_112%29_%2853838006028%29_%28cropped%29.jpg",
            "source_url": "https://commons.wikimedia.org/wiki/File:KingsLeonSilverstne040724_(28_of_112)_(53838006028)_(cropped).jpg",
            "author": "Raph_PH",
            "license": "CC BY 2.0",
            "license_url": "https://creativecommons.org/licenses/by/2.0",
            "attribution_required": True,
            "restricted_editorial": False,
            "width": 1331,
            "height": 1599,
            "adaptation_notes": "Uniforme oficial Mercedes-AMG Petronas (identidade compatível com 2025)",
        },
        "franco colapinto": {
            "team_name": "Alpine",
            "team_period": "2025 (etapas 7-24 pela Alpine)",
            "photo_url": "https://upload.wikimedia.org/wikipedia/commons/thumb/1/1c/Franco_Colapinto_at_the_Melbourne_Walk_during_the_2026_Australian_Grand_Prix_%28028A8698%29_cropped.jpg/500px-Franco_Colapinto_at_the_Melbourne_Walk_during_the_2026_Australian_Grand_Prix_%28028A8698%29_cropped.jpg",
            "source_url": "https://commons.wikimedia.org/wiki/File:Franco_Colapinto_at_the_Melbourne_Walk_during_the_2026_Australian_Grand_Prix_(028A8698)_cropped.jpg",
            "author": "Yu Chu Chin",
            "license": "CC BY-SA 4.0",
            "license_url": "https://creativecommons.org/licenses/by-sa/4.0",
            "attribution_required": True,
            "restricted_editorial": False,
            "width": 2463,
            "height": 3696,
            "adaptation_notes": "Uniforme oficial BWT Alpine Formula One Team (identidade compatível com 2025)",
        },
        "charles leclerc": {
            "team_name": "Ferrari",
            "team_period": "2025 (temporada completa)",
            "photo_url": "/drivers/2025/charles_leclerc_2025.jpg",
            "source_url": "https://commons.wikimedia.org/wiki/File:Charles_Leclerc_at_the_2026_Cannes_Film_Festival_(cropped).jpg",
            "author": "Gabriel Hutchinson",
            "license": "CC BY-SA 4.0",
            "license_url": "https://creativecommons.org/licenses/by-sa/4.0",
            "attribution_required": True,
            "restricted_editorial": False,
            "width": 864,
            "height": 1152,
            "adaptation_notes": "Rosto original preservado; vestimenta adaptada para macacão Scuderia Ferrari HP 2025 (derivada sob CC BY-SA 4.0)",
        },
        "carlos sainz": {
            "team_name": "Williams",
            "team_period": "2025 (temporada completa)",
            "photo_url": "/drivers/2025/carlos_sainz_2025.jpg",
            "source_url": "https://commons.wikimedia.org/wiki/File:Carlos_Sainz_at_the_83rd_Venice_FILM_festival-9_(cropped).jpg",
            "author": "LucaFazPhoto",
            "license": "CC BY-SA 4.0",
            "license_url": "https://creativecommons.org/licenses/by-sa/4.0",
            "attribution_required": True,
            "restricted_editorial": False,
            "width": 864,
            "height": 1152,
            "adaptation_notes": "Rosto original preservado; vestimenta adaptada para macacão Atlassian Williams Racing 2025 (derivada sob CC BY-SA 4.0)",
        },
        "nico hulkenberg": {
            "team_name": "Kick Sauber",
            "team_period": "2025 (temporada completa)",
            "photo_url": "/drivers/2025/nico_hulkenberg_2025.jpg",
            "source_url": "https://commons.wikimedia.org/wiki/File:2019_Formula_One_tests_Barcelona,_Hulkenberg_(40287128313).jpg",
            "author": "Marc Alvarado",
            "license": "CC BY-SA 2.0",
            "license_url": "https://creativecommons.org/licenses/by-sa/2.0",
            "attribution_required": True,
            "restricted_editorial": False,
            "width": 864,
            "height": 1152,
            "adaptation_notes": "Rosto original preservado; vestimenta adaptada para macacão Stake F1 Team Kick Sauber 2025 (derivada sob CC BY-SA 2.0)",
        },
        "isack hadjar": {
            "team_name": "Racing Bulls",
            "team_period": "2025 (temporada completa)",
            "photo_url": "/drivers/2025/isack_hadjar_2025.jpg",
            "source_url": "https://commons.wikimedia.org/wiki/File:Isack_Hadjar_at_the_Melbourne_Walk_during_the_2026_Australian_Grand_Prix_(028A8753)_(cropped).jpg",
            "author": "Yu Chu Chin",
            "license": "CC BY-SA 4.0",
            "license_url": "https://creativecommons.org/licenses/by-sa/4.0",
            "attribution_required": True,
            "restricted_editorial": False,
            "width": 864,
            "height": 1152,
            "adaptation_notes": "Rosto original preservado; vestimenta adaptada para macacão Visa Cash App Racing Bulls 2025 (derivada sob CC BY-SA 4.0)",
        },
        "esteban ocon": {
            "team_name": "Haas",
            "team_period": "2025 (temporada completa)",
            "photo_url": "/drivers/2025/esteban_ocon_2025.jpg",
            "source_url": "https://commons.wikimedia.org/wiki/File:Esteban_Ocon_2024_Suzuka_(cropped).jpg",
            "author": "Rrtb505050",
            "license": "CC0",
            "license_url": "https://creativecommons.org/publicdomain/zero/1.0/",
            "attribution_required": False,
            "restricted_editorial": False,
            "width": 864,
            "height": 1152,
            "adaptation_notes": "Rosto original e boné EO31 preservados; vestimenta adaptada para macacão MoneyGram Haas F1 Team 2025",
        },
        "pierre gasly": {
            "team_name": "Alpine",
            "team_period": "2025 (temporada completa)",
            "photo_url": "/drivers/2025/pierre_gasly_2025.jpg",
            "source_url": "https://commons.wikimedia.org/wiki/File:2022_French_Grand_Prix_(52279065728)_(cropped).png",
            "author": "nabtifal",
            "license": "CC BY 2.0",
            "license_url": "https://creativecommons.org/licenses/by/2.0",
            "attribution_required": True,
            "restricted_editorial": False,
            "width": 864,
            "height": 1152,
            "adaptation_notes": "Rosto original preservado; vestimenta adaptada para macacão BWT Alpine F1 Team 2025 (derivada sob CC BY 2.0)",
        },
        "jack doohan": {
            "team_name": "Alpine",
            "team_period": "2025 (etapas 1-6 pela Alpine)",
            "photo_url": "/drivers/2025/jack_doohan_2025.jpg",
            "source_url": "https://commons.wikimedia.org/wiki/File:Jack_Doohan_2023.jpg",
            "author": "Byxelized",
            "license": "CC0",
            "license_url": "https://creativecommons.org/publicdomain/zero/1.0/",
            "attribution_required": False,
            "restricted_editorial": False,
            "width": 756,
            "height": 1344,
            "adaptation_notes": "Rosto original e boné Alpine preservados; vestimenta adaptada para macacão BWT Alpine F1 Team 2025",
        },
    },
    1950: {
        entry["names"][0]: {
            "team_name": entry["team_name"],
            "team_period": "1950",
            "photo_url": entry["photo_url"],
            "source_url": entry["source_url"],
            "author": entry["author"],
            "license": entry["license"],
            "license_url": entry["license_url"],
            "attribution_required": entry["attribution_required"],
            "restricted_editorial": False,
            "width": entry["width"],
            "height": entry["height"],
            "adaptation_notes": entry["adaptation_notes"],
        }
        for entry in VERIFIED_1950_PORTRAITS
    },
}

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


def seed_verified_season_portraits(db_session, season: int) -> int:
    """Importa de forma idempotente os retratos sazonais verificados de `season`."""
    season_catalog = VERIFIED_SEASON_PHOTOS.get(season)
    if not season_catalog:
        return 0

    drivers = Driver.query.filter(Driver.series == "f1").all()
    driver_by_norm: dict[str, Driver] = {}
    for d in drivers:
        norm = _normalize_name(d.full_name)
        driver_by_norm[norm] = d
        canon = canonical_driver_name(d.full_name)
        driver_by_norm.setdefault(canon, d)

    inserted = 0
    for key_name, entry in season_catalog.items():
        matched_driver = driver_by_norm.get(_normalize_name(key_name)) or driver_by_norm.get(
            canonical_driver_name(key_name)
        )
        if not matched_driver:
            continue

        existing = DriverSeasonPhoto.query.filter_by(
            driver_id=matched_driver.id,
            season=season,
            series="f1",
            photo_url=entry["photo_url"],
        ).first()
        if existing:
            continue

        has_primary = (
            DriverSeasonPhoto.query.filter_by(
                driver_id=matched_driver.id,
                season=season,
                series="f1",
                is_primary=True,
            ).first()
            is not None
        )

        record = DriverSeasonPhoto(
            driver_id=matched_driver.id,
            season=season,
            series="f1",
            photo_url=entry["photo_url"],
            is_primary=not has_primary,
            status="approved",
            team_name=entry.get("team_name"),
            source_url=entry["source_url"],
            author=entry["author"],
            license=entry["license"],
            license_url=entry.get("license_url"),
            attribution_required=bool(entry.get("attribution_required", False)),
            width=entry.get("width"),
            height=entry.get("height"),
            adaptation_notes=entry.get("adaptation_notes"),
        )
        db_session.add(record)
        inserted += 1

    if inserted:
        db_session.flush()
    return inserted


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
    driver_teams: dict[int, str | None] | None = None,
) -> dict[int, str | None]:
    """Resolve retratos com governança de status, série e hierarquia por temporada.

    Prioridade:
    1. Registro aprovado e principal (is_primary=True) para (driver_id, season, series).
    2. Registro aprovado alternativo (is_primary=False) para (driver_id, season, series).
    3. Retrato atemporal aprovado (season IS NULL, is_primary=True depois False) se permitido.
    4. Em 2026 (F1), fallback editorial legado VERIFIED_2026_SEASON_PHOTOS (restrito);
       para 2025-1950 (F1), catálogo sazonal aberto VERIFIED_SEASON_PHOTOS.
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

        # 5. Fallback sazonal verificado (exclusivamente F1, ultimo recurso)
        if season == 2026 and norm_series == "f1":
            canon = canonical_driver_name(full_name)
            verified = VERIFIED_2026_SEASON_PHOTOS.get(canon) or VERIFIED_2026_SEASON_PHOTOS.get(
                _normalize_name(full_name)
            )
            if verified:
                resolved[driver_id] = verified
                continue
        elif season is not None and norm_series == "f1" and season in VERIFIED_SEASON_PHOTOS:
            canon = canonical_driver_name(full_name)
            season_map = VERIFIED_SEASON_PHOTOS[season]
            entry = season_map.get(canon) or season_map.get(_normalize_name(full_name))
            if entry:
                expected_team = (driver_teams or {}).get(driver_id)
                entry_team = entry.get("team_name")
                if not expected_team or not entry_team or _normalize_name(expected_team) == _normalize_name(entry_team):
                    resolved[driver_id] = entry["photo_url"]
                    continue

        # 6. Sem temporada selecionada mantem default_url; caso contrario None
        resolved[driver_id] = default_url if season is None else None

    return resolved
