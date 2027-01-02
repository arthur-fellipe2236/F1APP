import { resolveTeamLogo, mapNameToTeamId, getTeamBrandColor } from "./team-resolver"
import type { SeriesCategory } from "./series"
const NATIONALITY_TO_ISO = {
  neerlandês: "nl",

  cingalês: "lk",
  "sul-coreano": "kr",
  colombiano: "co",
  jamaicano: "jm",
  português: "pt",
  "hongconguês": "hk",
  estadunidense: "us",

  britânico: "gb",
  monegasco: "mc",
  espanhol: "es",
  australiano: "au",
  alemão: "de",
  francês: "fr",
  canadense: "ca",
  finlandês: "fi",
  dinamarquês: "dk",
  japonês: "jp",
  mexicano: "mx",
  italiano: "it",
  sueco: "se",
  tailandês: "th",
  argentino: "ar",
  brasileiro: "br",
  chinês: "cn",
  belga: "be",
  neozelandês: "nz",
  austríaco: "at",
  suíço: "ch",
  irlandês: "ie",
  "sul-africano": "za",
  polonês: "pl",
  holandês: "nl",
  russo: "ru",
  raf: "ru",
  venezuelano: "ve",
  indiano: "in",
  húngaro: "hu",
  indonésio: "id",
  indonesian: "id",
  malaio: "my",
  nederlands: "nl",

  dutch: "nl",
  british: "gb",
  monegasque: "mc",
  spanish: "es",
  australian: "au",
  german: "de",
  french: "fr",
  canadian: "ca",
  finnish: "fi",
  danish: "dk",
  japanese: "jp",
  mexican: "mx",
  italian: "it",
  american: "us",
  swedish: "se",
  thai: "th",
  argentine: "ar",
  brazilian: "br",
  chinese: "cn",
  belgian: "be",
  "new zealander": "nz",
  austrian: "at",
  swiss: "ch",
  irish: "ie",
  "south african": "za",
  polish: "pl",
  russian: "ru",
  venezuelan: "ve",
  indian: "in",
  colombian: "co",
  portuguese: "pt",
  hungarian: "hu",
  malaysian: "my",
  norwegian: "no",
  paraguayan: "py",
  bulgarian: "bg",


  búlgaro: "bg",
  paraguaio: "py",
  americano: "us",
  norueguês: "no",
  rhodesian: "zw",
  rodesiano: "zw",
  "east german": "de",
  "alemão oriental": "de",
  uruguayan: "uy",
  uruguaio: "uy",
  chilean: "cl",
  chileno: "cl",
  czech: "cz",
  tcheco: "cz",
  liechtensteiner: "li",
  liechtensteinense: "li",
  "ar": "ar",
  "co": "co",
  "nl": "nl",
  "gb": "gb",
  "nz": "nz",
  "sg": "sg",

} as Record<string, string>

const COUNTRY_TO_ISO = {
  malaysia: "my",
  "malásia": "my",
  malasia: "my",
  bahrain: "bh",
  bahrein: "bh",
  "saudi arabia": "sa",
  "arábia saudita": "sa",
  australia: "au",
  "austrália": "au",
  italy: "it",
  itália: "it",
  "united states": "us",
  usa: "us",
  "estados unidos": "us",
  spain: "es",
  espanha: "es",
  monaco: "mc",
  mônaco: "mc",
  azerbaijan: "az",
  azerbaijão: "az",
  canada: "ca",
  canadá: "ca",
  france: "fr",
  frança: "fr",
  austria: "at",
  áustria: "at",
  "united kingdom": "gb",
  uk: "gb",
  "reino unido": "gb",
  belgium: "be",
  bélgica: "be",
  singapore: "sg",
  singapura: "sg",
  japão: "jp",
  japan: "jp",
  qatar: "qa",
  "catar": "qa",
  "uae": "ae",
  "abu dhabi": "ae",
  "méxico": "mx",
  mexico: "mx",
  brazil: "br",
  brasil: "br",
  netherlands: "nl",
  holanda: "nl",
  "países baixos": "nl",
  "united arab emirates": "ae",
  "emirados árabes unidos": "ae",
  china: "cn",
  hungary: "hu",
  hungria: "hu",
  suíça: "ch",
  suica: "ch",
  switzerland: "ch",
  alemanha: "de",
  germany: "de",
  italia: "it",
  "república tcheca": "cz",
  "czech republic": "cz",

  // Países-sede históricos presentes no calendário desde 1950 (nomes da fonte
  // Ergast/Jolpica em inglês e variantes em português). Sem estas entradas as
  // corridas da Argentina, Índia, Coreia, Marrocos, Portugal, Rússia, África do
  // Sul, Suécia e Turquia apareciam sem bandeira.
  argentina: "ar",
  india: "in",
  índia: "in",
  korea: "kr",
  "south korea": "kr",
  "coreia do sul": "kr",
  coreia: "kr",
  morocco: "ma",
  marrocos: "ma",
  portugal: "pt",
  russia: "ru",
  rússia: "ru",
  "south africa": "za",
  "áfrica do sul": "za",
  sweden: "se",
  suécia: "se",
  turkey: "tr",
  türkiye: "tr",
  turquia: "tr",
  vietnam: "vn",
  vietnã: "vn",
  // Variantes de nomenclatura dos países já cobertos.
  "great britain": "gb",
  england: "gb",
  inglaterra: "gb",
  "united states of america": "us",
  eua: "us",
  "the netherlands": "nl",
  "hong kong": "hk",
  "nova zelândia": "nz",
  "new zealand": "nz",
  irlanda: "ie",
  ireland: "ie",

  dutch: "nl",
  british: "gb",
  monegasque: "mc",
  spanish: "es",
  australian: "au",
  german: "de",
  french: "fr",
  canadian: "ca",
  finnish: "fi",
  danish: "dk",
  japanese: "jp",
  mexican: "mx",
  italian: "it",
  american: "us",
  swedish: "se",
  thai: "th",
  argentine: "ar",
  brazilian: "br",
  chinese: "cn",
  belgian: "be",
  "new zealander": "nz",
  austrian: "at",
  swiss: "ch",
  irish: "ie",
  "south african": "za",
  polish: "pl",
  russian: "ru",
  venezuelan: "ve",
  indian: "in",
  colombian: "co",
  portuguese: "pt",
  hungarian: "hu",
  indonesian: "id",
  malaysian: "my",
  norwegian: "no",
  paraguayan: "py",
  bulgarian: "bg",


  búlgaro: "bg",
  paraguaio: "py",
  americano: "us",
  norueguês: "no",
  rhodesian: "zw",
  rodesiano: "zw",
  "east german": "de",
  "alemão oriental": "de",
  uruguayan: "uy",
  uruguaio: "uy",
  chilean: "cl",
  chileno: "cl",
  czech: "cz",
  tcheco: "cz",
  liechtensteiner: "li",
  liechtensteinense: "li",
  "ar": "ar",
  "co": "co",
  "nl": "nl",
  "gb": "gb",
  "nz": "nz",
  "sg": "sg",

} as Record<string, string>

function lookup(table: Record<string, string>, raw: string | null | undefined) {
  if (!raw) return null
  const key = raw.trim().toLowerCase()
  return table[key] ?? null
}

export function flagFromNationality(
  nationality: string | null,
  width = 40,
): string | null {
  const iso =
    lookup(NATIONALITY_TO_ISO, nationality) ??
    (nationality && /^[a-z]{2}$/i.test(nationality.trim())
      ? nationality.toLowerCase()
      : null)
  return iso ? `https://flagcdn.com/w${width}/${iso}.png` : null
}

function stripAccents(text: string) {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
}

let countryAccentless: Record<string, string> | null = null

/**
 * Resolve o código ISO 3166-1 alfa-2 de um país de corrida/circuito.
 *
 * Ordem: (1) nome exato (inglês/português/histórico) em COUNTRY_TO_ISO;
 * (2) mesmo nome ignorando acentos e espaços extras ("Mexico"/"México",
 * "Suica"/"Suíça"); (3) código ISO de 2 letras já informado pela fonte.
 * Retorna null quando não há correspondência confiável — nunca adivinha.
 * Este é o único mapeamento de países do app: componentes devem usar
 * `flagFromCountry`/`resolveCountryIso` em vez de manter tabelas próprias.
 */
export function resolveCountryIso(
  country: string | null | undefined,
): string | null {
  if (!country) return null
  const key = country.trim().replace(/\s+/g, " ").toLowerCase()
  if (!key) return null
  const exact = COUNTRY_TO_ISO[key]
  if (exact) return exact
  if (!countryAccentless) {
    countryAccentless = {}
    for (const [name, iso] of Object.entries(COUNTRY_TO_ISO)) {
      countryAccentless[stripAccents(name)] ??= iso
    }
  }
  const loose = countryAccentless[stripAccents(key)]
  if (loose) return loose
  return /^[a-z]{2}$/.test(key) ? key : null
}

export function flagFromCountry(
  country: string | null | undefined,
  width = 40,
): string | null {
  const iso = resolveCountryIso(country)
  return iso ? `https://flagcdn.com/w${width}/${iso}.png` : null
}

const F1_LOGO_BASE =
  "https://media.formula1.com/content/dam/fom-website/2018-redesign-assets/team%20logos"
const F1_2026_BASE =
  "https://media.formula1.com/image/upload/c_fit,h_160/q_auto/v1740000001/common/f1/2026"

export function f1Logo(name: string) {
  return `${F1_LOGO_BASE}/${encodeURIComponent(name)}.png.transform/1col/image.png`
}

export interface TeamLogoAsset {
  url: string
  className?: string
  color?: string
  invertDark?: boolean
}


export const TEAM_SEASON_LOGOS: Record<string, Record<number, TeamLogoAsset>> = {
  "Ferrari": {
    ...Object.fromEntries(Array.from({ length: 15 }, (_, i) => [1950 + i, { url: "/teams/historical/1950_ferrari.png", color: "#CE2B37", className: "object-contain p-0.5 filter-none" }])),
    ...Object.fromEntries(Array.from({ length: 20 }, (_, i) => [1965 + i, { url: "/teams/ferrari_classic.svg", color: "#CE2B37", className: "object-contain p-0.5 filter-none" }])),
    ...Object.fromEntries(Array.from({ length: 9 }, (_, i) => [1985 + i, { url: "/ferrari/1983-1994.jpg", className: "bg-white rounded-sm" }])),
    ...Object.fromEntries(Array.from({ length: 2 }, (_, i) => [1994 + i, { url: "/ferrari/1994-1996.jpg", className: "bg-white rounded-sm" }])),
    ...Object.fromEntries(Array.from({ length: 11 }, (_, i) => [1996 + i, { url: "/ferrari/1996-2006.jpg", className: "bg-white rounded-sm" }])),
    ...Object.fromEntries(Array.from({ length: 4 }, (_, i) => [2007 + i, { url: "/ferrari/2007-2010.jpg", className: "bg-white rounded-sm" }])),
    ...Object.fromEntries(Array.from({ length: 7 }, (_, i) => [2011 + i, { url: "/ferrari/2011-2017.jpg", className: "bg-white rounded-sm" }])),
    ...Object.fromEntries(Array.from({ length: 1 }, (_, i) => [2018 + i, { url: "/ferrari/2018.jpg", className: "bg-white rounded-sm" }])),
    ...Object.fromEntries(Array.from({ length: 3 }, (_, i) => [2019 + i, { url: "/ferrari/2018-2021.jpg", className: "bg-white rounded-sm" }])),
    ...Object.fromEntries(Array.from({ length: 2 }, (_, i) => [2022 + i, { url: "/ferrari/2022-2024.jpg", className: "bg-white rounded-sm" }])),
    ...Object.fromEntries(Array.from({ length: 10 }, (_, i) => [2024 + i, { url: "/ferrari/2024-Present.jpg", className: "bg-white rounded-sm" }])),
  },
  "Mercedes": {
    1954: { url: "/teams/historical/1954_mercedes.png", color: "#0A141A", className: "object-contain p-0.5 filter-none" },
    1955: { url: "/teams/historical/1954_mercedes.png", color: "#0A141A", className: "object-contain p-0.5 filter-none" },
    2010: { url: "/teams/historical/2010_mercedes.png", color: "#0A141A", className: "object-contain p-0.5 filter-none" },
    2011: { url: "/teams/historical/2010_mercedes.png", color: "#0A141A", className: "object-contain p-0.5 filter-none" },
    ...Object.fromEntries(Array.from({ length: 8 }, (_, i) => [2012 + i, { url: "/teams/historical/2012_mercedes.png", color: "#0A141A", className: "object-contain p-0.5 filter-none" }])),
    ...Object.fromEntries(Array.from({ length: 6 }, (_, i) => [2020 + i, { url: "/teams/historical/2020_2025_mercedes.png", color: "#0A141A", className: "object-contain p-0 filter-none scale-[1.18]" }])),
    ...Object.fromEntries(Array.from({ length: 2 }, (_, i) => [2026 + i, { url: "/teams/historical/2026_mercedes.png", color: "#0A141A", className: "object-contain p-0 filter-none scale-[1.12]" }])),
  },
  "Red Bull": {
    ...Object.fromEntries(Array.from({ length: 13 }, (_, i) => [2005 + i, { url: "/teams/red_bull_racing_classic.svg", color: "#001A30", className: "object-contain p-0.5 filter-none" }])),
    ...Object.fromEntries(Array.from({ length: 4 }, (_, i) => [2018 + i, { url: "/teams/aston_martin_red_bull_racing.svg", color: "#001A30", className: "object-contain p-0.5 filter-none" }])),
    ...Object.fromEntries(Array.from({ length: 5 }, (_, i) => [2022 + i, { url: "/teams/oracle_red_bull_racing.svg", color: "#041E42", className: "object-contain p-0.5 filter-none" }])),
  },
  "Red Bull Racing": {
    ...Object.fromEntries(Array.from({ length: 13 }, (_, i) => [2005 + i, { url: "/teams/red_bull_racing_classic.svg", color: "#001A30", className: "object-contain p-0.5 filter-none" }])),
    ...Object.fromEntries(Array.from({ length: 4 }, (_, i) => [2018 + i, { url: "/teams/aston_martin_red_bull_racing.svg", color: "#001A30", className: "object-contain p-0.5 filter-none" }])),
    ...Object.fromEntries(Array.from({ length: 5 }, (_, i) => [2022 + i, { url: "/teams/oracle_red_bull_racing.svg", color: "#041E42", className: "object-contain p-0.5 filter-none" }])),
  },
  "Racing Bulls": {
    ...Object.fromEntries(Array.from({ length: 5 }, (_, i) => [2024 + i, { url: "/teams/racing_bulls.svg", color: "#0D1B3E", className: "object-contain p-0.5 filter-none" }])),
  },
  "RB": {
    ...Object.fromEntries(Array.from({ length: 5 }, (_, i) => [2024 + i, { url: "/teams/racing_bulls.svg", color: "#0D1B3E", className: "object-contain p-0.5 filter-none" }])),
  },
  "Visa Cash App RB": {
    ...Object.fromEntries(Array.from({ length: 5 }, (_, i) => [2024 + i, { url: "/teams/racing_bulls.svg", color: "#0D1B3E", className: "object-contain p-0.5 filter-none" }])),
  },
  "Racing Bulls F1 Team": {
    ...Object.fromEntries(Array.from({ length: 5 }, (_, i) => [2024 + i, { url: "/teams/racing_bulls.svg", color: "#0D1B3E", className: "object-contain p-0.5 filter-none" }])),
  },
  "VCARB": {
    ...Object.fromEntries(Array.from({ length: 5 }, (_, i) => [2024 + i, { url: "/teams/racing_bulls.svg", color: "#0D1B3E", className: "object-contain p-0.5 filter-none" }])),
  },
  "McLaren": {
    ...Object.fromEntries(Array.from({ length: 19 }, (_, i) => [1966 + i, { url: "/teams/mclaren_classic.svg", color: "#FF1801", className: "object-contain p-0.5 filter-none" }])),
    ...Object.fromEntries(Array.from({ length: 6 }, (_, i) => [1985 + i, { url: "/mclaren/1981-1990.jpg", className: "bg-white rounded-sm" }])),
    ...Object.fromEntries(Array.from({ length: 6 }, (_, i) => [1991 + i, { url: "/mclaren/1991-1997.jpg", className: "bg-white rounded-sm" }])),
    ...Object.fromEntries(Array.from({ length: 10 }, (_, i) => [1997 + i, { url: "/mclaren/1997-2006.jpg", className: "bg-white rounded-sm" }])),
    ...Object.fromEntries(Array.from({ length: 10 }, (_, i) => [2007 + i, { url: "/mclaren/2007-2017.jpg", className: "bg-white rounded-sm" }])),
    ...Object.fromEntries(Array.from({ length: 4 }, (_, i) => [2017 + i, { url: "/mclaren/2017-2021.jpg", className: "bg-white rounded-sm" }])),
    ...Object.fromEntries(Array.from({ length: 15 }, (_, i) => [2021 + i, { url: "/mclaren/2021-Present.jpg", className: "bg-white rounded-sm" }])),
  },
  "Renault": {
    ...Object.fromEntries(Array.from({ length: 9 }, (_, i) => [1977 + i, { url: "/teams/renault_turbo.svg", color: "#FFD000", className: "object-contain p-0.5 filter-none" }])),
    ...Object.fromEntries(Array.from({ length: 25 }, (_, i) => [1986 + i, { url: "/alpine/renault-1.jpg", className: "bg-white rounded-sm" }])),
    ...Object.fromEntries(Array.from({ length: 1 }, (_, i) => [2011 + i, { url: "/alpine/lotus.jpg", className: "bg-white rounded-sm" }])),
    ...Object.fromEntries(Array.from({ length: 15 }, (_, i) => [2016 + i, { url: "/alpine/renault-2.jpg", className: "bg-white rounded-sm" }])),
  },
  "Haas": {
    ...Object.fromEntries(Array.from({ length: 3 }, (_, i) => [2016 + i, { url: "/teams/haas_f1_team.svg", color: "#FFFFFF", className: "object-contain p-0.5 filter-none" }])),
    2019: { url: "/teams/rich_energy_haas.svg", color: "#000000", className: "object-contain p-0.5 filter-none" },
    2020: { url: "/teams/haas_f1_team.svg", color: "#FFFFFF", className: "object-contain p-0.5 filter-none" },
    2021: { url: "/teams/uralkali_haas.svg", color: "#FFFFFF", className: "object-contain p-0.5 filter-none" },
    2022: { url: "/teams/haas_f1_team.svg", color: "#FFFFFF", className: "object-contain p-0.5 filter-none" },
    ...Object.fromEntries(Array.from({ length: 15 }, (_, i) => [2023 + i, { url: "/teams/moneygram_haas.svg", color: "#FFFFFF", className: "object-contain p-0.5 filter-none" }])),
  },
  "Rich Energy Haas F1 Team": {
    2019: { url: "/teams/rich_energy_haas.svg", color: "#000000", className: "object-contain p-0.5 filter-none" },
  },
  "Williams": {
    ...Object.fromEntries(Array.from({ length: 16 }, (_, i) => [1978 + i, { url: "/teams/williams_grand_prix.svg", color: "#001B36", className: "object-contain p-0.5 filter-none" }])),
    ...Object.fromEntries(Array.from({ length: 6 }, (_, i) => [1994 + i, { url: "/williams/williams-2.jpg", className: "bg-white rounded-sm" }])),
    ...Object.fromEntries(Array.from({ length: 14 }, (_, i) => [2000 + i, { url: "/williams/williams-3.jpg", className: "bg-white rounded-sm" }])),
    ...Object.fromEntries(Array.from({ length: 5 }, (_, i) => [2014 + i, { url: "/williams/williams-4.jpg", className: "bg-white rounded-sm" }])),
    ...Object.fromEntries(Array.from({ length: 3 }, (_, i) => [2019 + i, { url: "/williams/williams-5.jpg", className: "bg-white rounded-sm" }])),
    ...Object.fromEntries(Array.from({ length: 10 }, (_, i) => [2022 + i, { url: "/williams/williams-6.jpg", className: "bg-white rounded-sm" }])),
  },
  "Williams Grand Prix Engineering": {
    ...Object.fromEntries(Array.from({ length: 16 }, (_, i) => [1978 + i, { url: "/teams/williams_grand_prix.svg", color: "#001B36", className: "object-contain p-0.5 filter-none" }])),
  },
  "Sauber": {
    ...Object.fromEntries(Array.from({ length: 13 }, (_, i) => [1993 + i, { url: "/teams/sauber.svg", color: "#FFFFFF", className: "object-contain p-0.5 filter-none" }])),
    ...Object.fromEntries(Array.from({ length: 4 }, (_, i) => [2006 + i, { url: "/teams/bmw_sauber.svg", color: "#FFFFFF", className: "object-contain p-0.5 filter-none" }])),
    ...Object.fromEntries(Array.from({ length: 14 }, (_, i) => [2010 + i, { url: "/teams/sauber.svg", color: "#FFFFFF", className: "object-contain p-0.5 filter-none" }])),
    ...Object.fromEntries(Array.from({ length: 5 }, (_, i) => [2024 + i, { url: "/teams/kicksauber.svg", color: "#52E252", className: "brightness-100 filter-none" }])),
  },
  "Sauber F1 Team": {
    ...Object.fromEntries(Array.from({ length: 14 }, (_, i) => [2010 + i, { url: "/teams/sauber.svg", color: "#FFFFFF", className: "object-contain p-0.5 filter-none" }])),
  },
  "Sauber Clássica": {
    ...Object.fromEntries(Array.from({ length: 13 }, (_, i) => [1993 + i, { url: "/teams/sauber_classic.svg", color: "#001D38", className: "object-contain p-0.5 filter-none" }])),
  },
  "BMW Sauber": {
    ...Object.fromEntries(Array.from({ length: 4 }, (_, i) => [2006 + i, { url: "/teams/bmw_sauber.svg", color: "#FFFFFF", className: "object-contain p-0.5 filter-none" }])),
  },
  "BMW Sauber F1 Team": {
    ...Object.fromEntries(Array.from({ length: 4 }, (_, i) => [2006 + i, { url: "/teams/bmw_sauber.svg", color: "#FFFFFF", className: "object-contain p-0.5 filter-none" }])),
  },
  "Virgin": {
    2010: { url: "/teams/virgin.svg", color: "#FFFFFF", className: "object-contain p-0.5 filter-none" },
    2011: { url: "/teams/marussia_virgin.svg", color: "#FFFFFF", className: "object-contain p-0.5 filter-none" },
  },
  "Virgin Racing": {
    2010: { url: "/teams/virgin.svg", color: "#FFFFFF", className: "object-contain p-0.5 filter-none" },
  },
  "Marussia Virgin": {
    2011: { url: "/teams/marussia_virgin.svg", color: "#FFFFFF", className: "object-contain p-0.5 filter-none" },
  },
  "Marussia": {
    ...Object.fromEntries(Array.from({ length: 3 }, (_, i) => [2012 + i, { url: "/teams/marussia.svg", color: "#FFFFFF", className: "object-contain p-0.5 filter-none" }])),
  },
  "Marussia F1 Team": {
    ...Object.fromEntries(Array.from({ length: 3 }, (_, i) => [2012 + i, { url: "/teams/marussia.svg", color: "#FFFFFF", className: "object-contain p-0.5 filter-none" }])),
  },
  "Manor Marussia": {
    2015: { url: "/teams/manor_marussia.svg", color: "#18181C", className: "object-contain p-0.5 filter-none" },
    2016: { url: "/teams/manor_racing.svg", color: "#001428", className: "object-contain p-0.5 filter-none" },
    2017: { url: "/teams/manor_racing.svg", color: "#001428", className: "object-contain p-0.5 filter-none" },
  },
  "Manor Racing": {
    2016: { url: "/teams/manor_racing.svg", color: "#001428", className: "object-contain p-0.5 filter-none" },
    2017: { url: "/teams/manor_racing.svg", color: "#001428", className: "object-contain p-0.5 filter-none" },
  },
  "Lotus": {
    ...Object.fromEntries(Array.from({ length: 35 }, (_, i) => [1960 + i, { url: "/teams/teamlotus.svg", color: "#004225", className: "object-contain p-0.5 filter-none" }])),
    2010: { url: "/teams/teamlotus.svg", color: "#004225", className: "object-contain" },
    2011: { url: "/teams/teamlotus.svg", color: "#004225", className: "object-contain" },
  },
  "Team Lotus": {
    ...Object.fromEntries(Array.from({ length: 35 }, (_, i) => [1960 + i, { url: "/teams/teamlotus.svg", color: "#004225", className: "object-contain p-0.5 filter-none" }])),
  },
  "Caterham": {
    ...Object.fromEntries(Array.from({ length: 3 }, (_, i) => [2012 + i, { url: "/teams/caterham.svg", color: "#003D1B", className: "object-contain p-0.5 filter-none" }])),
  },
  "Caterham F1 Team": {
    ...Object.fromEntries(Array.from({ length: 3 }, (_, i) => [2012 + i, { url: "/teams/caterham.svg", color: "#003D1B", className: "object-contain p-0.5 filter-none" }])),
  },
  "HRT": {
    2010: { url: "/teams/hispania.svg", color: "#E10600", className: "object-contain p-0.5" },
    2011: { url: "/teams/hrt.svg", color: "#1E1E1E", className: "object-contain" },
    2012: { url: "/teams/hrt.svg", color: "#1E1E1E", className: "object-contain" },
  },
  "Brawn": {
    2009: { url: "/teams/brawn.svg", color: "#FFFFFF", className: "object-contain p-0.5 filter-none" },
  },
  "Brawn GP": {
    2009: { url: "/teams/brawn.svg", color: "#FFFFFF", className: "object-contain p-0.5 filter-none" },
  },
  "Brawn GP Formula One Team": {
    2009: { url: "/teams/brawn.svg", color: "#FFFFFF", className: "object-contain p-0.5 filter-none" },
  },
  "Toyota": {
    ...Object.fromEntries(Array.from({ length: 8 }, (_, i) => [2002 + i, { url: "/teams/panasonic_toyota.svg", color: "#FFFFFF", className: "object-contain p-0.5 filter-none" }])),
  },
  "Toyota Racing": {
    ...Object.fromEntries(Array.from({ length: 8 }, (_, i) => [2002 + i, { url: "/teams/panasonic_toyota.svg", color: "#FFFFFF", className: "object-contain p-0.5 filter-none" }])),
  },
  "Panasonic Toyota Racing": {
    ...Object.fromEntries(Array.from({ length: 8 }, (_, i) => [2002 + i, { url: "/teams/panasonic_toyota.svg", color: "#FFFFFF", className: "object-contain p-0.5 filter-none" }])),
  },
  "Honda": {
    ...Object.fromEntries(Array.from({ length: 5 }, (_, i) => [1964 + i, { url: "/honda/honda-1.jpg", className: "bg-white rounded-sm" }])),
    ...Object.fromEntries(Array.from({ length: 10 }, (_, i) => [1983 + i, { url: "/honda/honda-2.jpg", className: "bg-white rounded-sm" }])),
    ...Object.fromEntries(Array.from({ length: 3 }, (_, i) => [2006 + i, { url: "/teams/honda.svg", color: "#fc0217", className: "object-contain p-0.5" }])),
  },
  "Super Aguri": {
    ...Object.fromEntries(Array.from({ length: 3 }, (_, i) => [2006 + i, { url: "/teams/superaguri.svg", color: "#FFFFFF", className: "object-contain p-0.5" }])),
  },
  "Spyker": {
    2007: { url: "/teams/spyker_f1.svg", color: "#FF7A00", className: "object-contain p-0.5 filter-none" },
  },
  "Spyker F1 Team": {
    2007: { url: "/teams/spyker_f1.svg", color: "#FF7A00", className: "object-contain p-0.5 filter-none" },
  },
  "Spyker MF1": {
    2006: { url: "/teams/spykermf1.svg", color: "#FF7A00", className: "object-contain p-0.5 filter-none" },
  },
  "Spyker MF1 Racing": {
    2006: { url: "/teams/spykermf1.svg", color: "#FF7A00", className: "object-contain p-0.5 filter-none" },
  },
  "MF1": {
    2006: { url: "/teams/mf1_racing.svg", color: "#0A0D12", className: "object-contain p-0.5 filter-none" },
  },
  "MF1 Racing": {
    2006: { url: "/teams/mf1_racing.svg", color: "#0A0D12", className: "object-contain p-0.5 filter-none" },
  },
  "Midland": {
    2006: { url: "/teams/mf1_racing.svg", color: "#0A0D12", className: "object-contain p-0.5 filter-none" },
  },
  "BAR": {
    ...Object.fromEntries(Array.from({ length: 7 }, (_, i) => [1999 + i, { url: "/teams/bar.svg", color: "#FFFFFF", className: "object-contain p-0.5 filter-none" }])),
  },
  "Lucky Strike BAR Honda": {
    ...Object.fromEntries(Array.from({ length: 7 }, (_, i) => [1999 + i, { url: "/teams/bar.svg", color: "#FFFFFF", className: "object-contain p-0.5 filter-none" }])),
  },
  "BAR Honda": {
    ...Object.fromEntries(Array.from({ length: 7 }, (_, i) => [1999 + i, { url: "/teams/bar.svg", color: "#FFFFFF", className: "object-contain p-0.5 filter-none" }])),
  },
  "British American Racing": {
    ...Object.fromEntries(Array.from({ length: 7 }, (_, i) => [1999 + i, { url: "/teams/bar.svg", color: "#FFFFFF", className: "object-contain p-0.5 filter-none" }])),
  },
  "Jaguar": {
    ...Object.fromEntries(Array.from({ length: 5 }, (_, i) => [2000 + i, { url: "/teams/jaguar.svg", color: "#004225", className: "object-contain p-0.5" }])),
  },
  "Arrows": {
    ...Object.fromEntries(Array.from({ length: 13 }, (_, i) => [1978 + i, { url: "/teams/arrows_classic.svg", color: "#FF6600", className: "object-contain p-0.5 filter-none" }])),
    ...Object.fromEntries(Array.from({ length: 6 }, (_, i) => [1991 + i, { url: "/teams/footwork_arrows.svg", color: "#FFFFFF", className: "object-contain p-0.5 filter-none" }])),
    ...Object.fromEntries(Array.from({ length: 3 }, (_, i) => [1997 + i, { url: "/teams/arrows.svg", color: "#FF6600", className: "object-contain p-0.5 filter-none" }])),
    ...Object.fromEntries(Array.from({ length: 3 }, (_, i) => [2000 + i, { url: "/teams/orange_arrows.svg", color: "#FF6600", className: "object-contain p-0.5 filter-none" }])),
  },
  "Arrows Grand Prix": {
    ...Object.fromEntries(Array.from({ length: 13 }, (_, i) => [1978 + i, { url: "/teams/arrows_classic.svg", color: "#FF6600", className: "object-contain p-0.5 filter-none" }])),
    ...Object.fromEntries(Array.from({ length: 3 }, (_, i) => [1997 + i, { url: "/teams/arrows.svg", color: "#FF6600", className: "object-contain p-0.5 filter-none" }])),
  },
  "Orange Arrows": {
    ...Object.fromEntries(Array.from({ length: 3 }, (_, i) => [2000 + i, { url: "/teams/orange_arrows.svg", color: "#FF6600", className: "object-contain p-0.5 filter-none" }])),
  },
  "Footwork": {
    ...Object.fromEntries(Array.from({ length: 6 }, (_, i) => [1991 + i, { url: "/teams/footwork_arrows.svg", color: "#FFFFFF", className: "object-contain p-0.5 filter-none" }])),
  },
  "Arrows Footwork": {
    ...Object.fromEntries(Array.from({ length: 6 }, (_, i) => [1991 + i, { url: "/teams/footwork_arrows.svg", color: "#FFFFFF", className: "object-contain p-0.5 filter-none" }])),
  },
  "Footwork Arrows": {
    ...Object.fromEntries(Array.from({ length: 6 }, (_, i) => [1991 + i, { url: "/teams/footwork_arrows.svg", color: "#FFFFFF", className: "object-contain p-0.5 filter-none" }])),
  },
  "Benetton": {
    ...Object.fromEntries(Array.from({ length: 8 }, (_, i) => [1986 + i, { url: "/teams/benetton_united.svg", color: "#007A3E", className: "object-contain p-0.5 filter-none" }])),
    ...Object.fromEntries(Array.from({ length: 8 }, (_, i) => [1994 + i, { url: "/teams/benetton_mild_seven.svg", color: "#008BE3", className: "object-contain p-0.5 filter-none" }])),
  },
  "Benetton Formula": {
    ...Object.fromEntries(Array.from({ length: 8 }, (_, i) => [1986 + i, { url: "/teams/benetton_united.svg", color: "#007A3E", className: "object-contain p-0.5 filter-none" }])),
    ...Object.fromEntries(Array.from({ length: 8 }, (_, i) => [1994 + i, { url: "/teams/benetton_mild_seven.svg", color: "#008BE3", className: "object-contain p-0.5 filter-none" }])),
  },
  "Benetton Formula United Colors of Benetton": {
    ...Object.fromEntries(Array.from({ length: 8 }, (_, i) => [1986 + i, { url: "/teams/benetton_united.svg", color: "#007A3E", className: "object-contain p-0.5 filter-none" }])),
  },
  "Benetton Formula United Colors": {
    ...Object.fromEntries(Array.from({ length: 8 }, (_, i) => [1986 + i, { url: "/teams/benetton_united.svg", color: "#007A3E", className: "object-contain p-0.5 filter-none" }])),
  },
  "Benetton United": {
    ...Object.fromEntries(Array.from({ length: 8 }, (_, i) => [1986 + i, { url: "/teams/benetton_united.svg", color: "#007A3E", className: "object-contain p-0.5 filter-none" }])),
  },
  "Benetton Formula Mild Seven": {
    ...Object.fromEntries(Array.from({ length: 8 }, (_, i) => [1994 + i, { url: "/teams/benetton_mild_seven.svg", color: "#008BE3", className: "object-contain p-0.5 filter-none" }])),
  },
  "Prost": {
    ...Object.fromEntries(Array.from({ length: 4 }, (_, i) => [1997 + i, { url: "/teams/prost.svg", color: "#002060", className: "object-contain p-0.5 filter-none" }])),
    2001: { url: "/teams/prost_acer.svg", color: "#002060", className: "object-contain p-0.5 filter-none" },
  },
  "Prost Grand Prix": {
    ...Object.fromEntries(Array.from({ length: 4 }, (_, i) => [1997 + i, { url: "/teams/prost.svg", color: "#002060", className: "object-contain p-0.5 filter-none" }])),
    2001: { url: "/teams/prost_acer.svg", color: "#002060", className: "object-contain p-0.5 filter-none" },
  },
  "Prost Grand Prix Acer": {
    2001: { url: "/teams/prost_acer.svg", color: "#002060", className: "object-contain p-0.5 filter-none" },
  },
  "Stewart": {
    1997: { url: "/teams/stewart_1997.svg", color: "#0C2340", className: "object-contain p-0.5 filter-none" },
    1998: { url: "/teams/stewart_mci_worldcom.svg", color: "#0C2340", className: "object-contain p-0.5 filter-none" },
    1999: { url: "/teams/stewart.png", color: "#0C2340", className: "object-contain p-0.5 filter-none" },
  },
  "Stewart Grand Prix": {
    1997: { url: "/teams/stewart_1997.svg", color: "#0C2340", className: "object-contain p-0.5 filter-none" },
    1998: { url: "/teams/stewart_mci_worldcom.svg", color: "#0C2340", className: "object-contain p-0.5 filter-none" },
    1999: { url: "/teams/stewart.png", color: "#0C2340", className: "object-contain p-0.5 filter-none" },
  },
  "Stewart Grand Prix MCI Worldcom": {
    1998: { url: "/teams/stewart_mci_worldcom.svg", color: "#0C2340", className: "object-contain p-0.5 filter-none" },
  },
  "Fondmetal": {
    1991: { url: "/teams/fondmetal.svg", color: "#0E1015", className: "object-contain p-0.5 filter-none" },
    1992: { url: "/teams/fondmetal.svg", color: "#0E1015", className: "object-contain p-0.5 filter-none" },
  },
  "Fondmetal Corse": {
    1991: { url: "/teams/fondmetal.svg", color: "#0E1015", className: "object-contain p-0.5 filter-none" },
    1992: { url: "/teams/fondmetal.svg", color: "#0E1015", className: "object-contain p-0.5 filter-none" },
  },
  "Lambo": {
    1991: { url: "/teams/lambo.svg", color: "#0A152E", className: "object-contain p-0.5 filter-none" },
  },
  "Modena Team": {
    1991: { url: "/teams/lambo.svg", color: "#0A152E", className: "object-contain p-0.5 filter-none" },
  },
  "Modena Team Lambo": {
    1991: { url: "/teams/lambo.svg", color: "#0A152E", className: "object-contain p-0.5 filter-none" },
  },
  "Marchese": {
    1950: { url: "/teams/marchese.svg", color: "#1A1205", className: "object-contain p-0.5 filter-none" },
    1951: { url: "/teams/marchese.svg", color: "#1A1205", className: "object-contain p-0.5 filter-none" },
  },
  "Behra-Porsche": {
    1960: { url: "/teams/behra_porsche.svg", color: "#14161A", className: "object-contain p-0.5 filter-none" },
  },
  "BRM-Ford": {
    1969: { url: "/classic/brm.svg", color: "#004225", className: "object-contain p-0.5 filter-none" },
  },
  "Adams": {
    1950: { url: "/teams/adams.svg", color: "#0A1F3F", className: "object-contain p-0.5 filter-none" },
  },
  "AFM": {
    1952: { url: "/teams/historical/1952_afm.png", color: "#0D223F", className: "object-contain p-0.5 filter-none" },
    1953: { url: "/teams/historical/1952_afm.png", color: "#0D223F", className: "object-contain p-0.5 filter-none" },
  },
  "Schroeder": {
    1951: { url: "/teams/schroeder.svg", color: "#26050A", className: "object-contain p-0.5 filter-none" },
    1953: { url: "/teams/schroeder.svg", color: "#26050A", className: "object-contain p-0.5 filter-none" },
    1954: { url: "/teams/schroeder.svg", color: "#26050A", className: "object-contain p-0.5 filter-none" },
    1955: { url: "/teams/schroeder.svg", color: "#26050A", className: "object-contain p-0.5 filter-none" },
  },
  "Turner": {
    1953: { url: "/teams/turner.svg", color: "#081D40", className: "object-contain p-0.5 filter-none" },
  },

  "Langley": {
    1950: { url: "/teams/langley.svg", color: "#200407", className: "object-contain p-0.5 filter-none" },
  },
  "Milano": {
    1950: { url: "/teams/milano.svg", color: "#1F0407", className: "object-contain p-0.5 filter-none" },
  },
  "Scuderia Milano": {
    1950: { url: "/teams/milano.svg", color: "#1F0407", className: "object-contain p-0.5 filter-none" },
  },
  "Olson": {
    1950: { url: "/teams/olson.svg", color: "#042616", className: "object-contain p-0.5 filter-none" },
  },
  "Rae": {
    1950: { url: "/teams/rae.svg", color: "#091D42", className: "object-contain p-0.5 filter-none" },
  },
  "Snowberger": {
    1950: { url: "/teams/snowberger.svg", color: "#181400", className: "object-contain p-0.5 filter-none" },
  },
  "Wetteroth": {
    1950: { url: "/teams/wetteroth.svg", color: "#1C1400", className: "object-contain p-0.5 filter-none" },
  },
  "Connaught": {
    ...Object.fromEntries(Array.from({ length: 3 }, (_, i) => [1952 + i, { url: "/teams/historical/1952_connaught.png", color: "#042817", className: "object-contain p-0.5 filter-none" }])),
    ...Object.fromEntries(Array.from({ length: 5 }, (_, i) => [1955 + i, { url: "/teams/connaught.svg", color: "#042817", className: "object-contain p-0.5 filter-none" }])),
  },
  "Dunn": {
    1957: { url: "/teams/dunn.svg", color: "#0A2044", className: "object-contain p-0.5 filter-none" },
    1958: { url: "/teams/dunn.svg", color: "#0A2044", className: "object-contain p-0.5 filter-none" },
    1959: { url: "/teams/dunn.svg", color: "#0A2044", className: "object-contain p-0.5 filter-none" },
  },
  "Elder": {
    1959: { url: "/teams/elder.svg", color: "#081E3B", className: "object-contain p-0.5 filter-none" },
  },
  "Moore": {
    1950: { url: "/teams/moore.svg", color: "#071F42", className: "object-contain p-0.5 filter-none" },
    1951: { url: "/teams/moore.svg", color: "#071F42", className: "object-contain p-0.5 filter-none" },
    1959: { url: "/teams/moore.svg", color: "#071F42", className: "object-contain p-0.5 filter-none" },
  },
  "Sutton": {
    1959: { url: "/teams/sutton.svg", color: "#1E1800", className: "object-contain p-0.5 filter-none" },
  },
  "Tec-Mec": {
    1959: { url: "/teams/tecmec.svg", color: "#200407", className: "object-contain p-0.5 filter-none" },
  },
  "Gordini": {
    ...Object.fromEntries(Array.from({ length: 5 }, (_, i) => [1952 + i, { url: "/teams/historical/1952_gordini.png", color: "#143A8A", className: "object-contain p-0.5 filter-none" }])),
  },
  "Bugatti": {
    1956: { url: "/teams/bugatti.svg", color: "#0D2554", className: "object-contain p-0.5 filter-none" },
  },
  "Stevens": {
    1950: { url: "/teams/stevens.svg", color: "#1C0608", className: "object-contain p-0.5 filter-none" },
    1952: { url: "/teams/stevens.svg", color: "#1C0608", className: "object-contain p-0.5 filter-none" },
    1953: { url: "/teams/stevens.svg", color: "#1C0608", className: "object-contain p-0.5 filter-none" },
    1954: { url: "/teams/stevens.svg", color: "#1C0608", className: "object-contain p-0.5 filter-none" },
    1955: { url: "/teams/stevens.svg", color: "#1C0608", className: "object-contain p-0.5 filter-none" },
    1956: { url: "/teams/stevens.svg", color: "#1C0608", className: "object-contain p-0.5 filter-none" },
  },
  "Lancia": {
    1954: { url: "/teams/historical/1954_lancia.png", color: "#0A2454", className: "object-contain p-0.5 filter-none" },
    1955: { url: "/teams/historical/1954_lancia.png", color: "#0A2454", className: "object-contain p-0.5 filter-none" },
  },
  "Arzani-Volpini": {
    1955: { url: "/teams/arzani_volpini.svg", color: "#1F0407", className: "object-contain p-0.5 filter-none" },
  },
  "Pankratz": {
    1954: { url: "/teams/pankratz.svg", color: "#18140E", className: "object-contain p-0.5 filter-none" },
    1955: { url: "/teams/pankratz.svg", color: "#18140E", className: "object-contain p-0.5 filter-none" },
  },
  "Pawl": {
    1951: { url: "/teams/pawl.svg", color: "#0A1D3D", className: "object-contain p-0.5 filter-none" },
    1954: { url: "/teams/pawl.svg", color: "#0A1D3D", className: "object-contain p-0.5 filter-none" },
    1955: { url: "/teams/pawl.svg", color: "#0A1D3D", className: "object-contain p-0.5 filter-none" },
  },
  "Bromme": {
    1951: { url: "/teams/bromme.svg", color: "#240407", className: "object-contain p-0.5 filter-none" },
    1952: { url: "/teams/bromme.svg", color: "#240407", className: "object-contain p-0.5 filter-none" },
    1954: { url: "/teams/bromme.svg", color: "#240407", className: "object-contain p-0.5 filter-none" },
  },
  "HWM": {
    ...Object.fromEntries(Array.from({ length: 4 }, (_, i) => [1951 + i, { url: "/teams/historical/1951_hwm.png", color: "#042818", className: "object-contain p-0.5 filter-none" }])),
  },
  "Klenk": {
    1954: { url: "/teams/historical/1954_klenk.png", color: "#1C2028", className: "object-contain p-0.5 filter-none" },
  },
  "Nichels": {
    1950: { url: "/teams/nichels.svg", color: "#091F44", className: "object-contain p-0.5 filter-none" },
    1954: { url: "/teams/nichels.svg", color: "#091F44", className: "object-contain p-0.5 filter-none" },
  },
  "BMW": {
    1952: { url: "/teams/historical/1952_bmw.png", color: "#0F1A2C", className: "object-contain p-0.5 filter-none" },
    1953: { url: "/teams/historical/1953_bmw.png", color: "#0F1A2C", className: "object-contain p-0.5 filter-none" },
  },
  "EMW": {
    1953: { url: "/teams/historical/1953_emw.png", color: "#200407", className: "object-contain p-0.5 filter-none" },
  },
  "OSCA": {
    1951: { url: "/teams/historical/1951_osca.png", color: "#220508", className: "object-contain p-0.5 filter-none" },
    1952: { url: "/teams/historical/1951_osca.png", color: "#220508", className: "object-contain p-0.5 filter-none" },
    1953: { url: "/teams/historical/1951_osca.png", color: "#220508", className: "object-contain p-0.5 filter-none" },
    1954: { url: "/teams/historical/1951_osca.png", color: "#220508", className: "object-contain p-0.5 filter-none" },
    1955: { url: "/teams/historical/1951_osca.png", color: "#220508", className: "object-contain p-0.5 filter-none" },
    1956: { url: "/teams/historical/1951_osca.png", color: "#220508", className: "object-contain p-0.5 filter-none" },
    1957: { url: "/teams/historical/1951_osca.png", color: "#220508", className: "object-contain p-0.5 filter-none" },
    1958: { url: "/teams/historical/1951_osca.png", color: "#220508", className: "object-contain p-0.5 filter-none" },
  },
  "Cooper-OSCA": {
    1959: { url: "/teams/osca.svg", color: "#220508", className: "object-contain p-0.5 filter-none" },
  },
  "Simca": {
    1950: { url: "/teams/historical/1950_simca_gordini.png", color: "#002B7F", className: "object-contain p-0.5 filter-none" },
    1951: { url: "/teams/historical/1950_simca_gordini.png", color: "#002B7F", className: "object-contain p-0.5 filter-none" },
    1952: { url: "/teams/historical/1952_simca.png", color: "#0C275E", className: "object-contain p-0.5 filter-none" },
    1953: { url: "/teams/historical/1952_simca.png", color: "#0C275E", className: "object-contain p-0.5 filter-none" },
  },
  "Simca-Gordini": {
    1950: { url: "/teams/historical/1950_simca_gordini.png", color: "#002B7F", className: "object-contain p-0.5 filter-none" },
    1951: { url: "/teams/historical/1950_simca_gordini.png", color: "#002B7F", className: "object-contain p-0.5 filter-none" },
    1952: { url: "/teams/historical/1952_simca.png", color: "#0C275E", className: "object-contain p-0.5 filter-none" },
    1953: { url: "/teams/historical/1952_simca.png", color: "#0C275E", className: "object-contain p-0.5 filter-none" },
  },
  "Veritas": {
    1951: { url: "/teams/historical/1951_veritas.png", color: "#181B22", className: "object-contain p-0.5 filter-none" },
    1952: { url: "/teams/historical/1951_veritas.png", color: "#181B22", className: "object-contain p-0.5 filter-none" },
    1953: { url: "/teams/historical/1951_veritas.png", color: "#181B22", className: "object-contain p-0.5 filter-none" },
  },
  "Frazer Nash": {
    1952: { url: "/teams/historical/1952_frazer_nash.png", color: "#042616", className: "object-contain p-0.5 filter-none" },
  },
  "Alta": {
    1950: { url: "/teams/alta.svg", color: "#052618", className: "object-contain p-0.5 filter-none" },
    1951: { url: "/teams/alta.svg", color: "#052618", className: "object-contain p-0.5 filter-none" },
    1952: { url: "/teams/alta.svg", color: "#052618", className: "object-contain p-0.5 filter-none" },
  },
  "Aston Butterworth": {
    1952: { url: "/teams/aston_butterworth.svg", color: "#04281A", className: "object-contain p-0.5 filter-none" },
  },
  "Deidt": {
    1950: { url: "/teams/deidt.svg", color: "#081E42", className: "object-contain p-0.5 filter-none" },
    1951: { url: "/teams/deidt.svg", color: "#081E42", className: "object-contain p-0.5 filter-none" },
    1952: { url: "/teams/deidt.svg", color: "#081E42", className: "object-contain p-0.5 filter-none" },
  },
  "ERA": {
    1950: { url: "/teams/historical/1950_era.png", color: "#042817", className: "object-contain p-0.5 filter-none" },
    1951: { url: "/teams/historical/1950_era.png", color: "#042817", className: "object-contain p-0.5 filter-none" },
    1952: { url: "/teams/historical/1950_era.png", color: "#042817", className: "object-contain p-0.5 filter-none" },
  },
  "Sherman": {
    1951: { url: "/teams/sherman.svg", color: "#200407", className: "object-contain p-0.5 filter-none" },
    1952: { url: "/teams/sherman.svg", color: "#200407", className: "object-contain p-0.5 filter-none" },
  },
  "Talbot-Lago": {
    1950: { url: "/teams/historical/1950_talbot_lago.png", color: "#0D2C68", className: "object-contain p-0.5 filter-none" },
    1951: { url: "/teams/historical/1950_talbot_lago.png", color: "#0D2C68", className: "object-contain p-0.5 filter-none" },
  },
  "Hall": {
    1951: { url: "/teams/hall.svg", color: "#0A1D3D", className: "object-contain p-0.5 filter-none" },
  },
  "LDS": {
    1962: { url: "/teams/lds.svg", color: "#042114", className: "object-contain p-0.5 filter-none" },
    1963: { url: "/teams/lds.svg", color: "#042114", className: "object-contain p-0.5 filter-none" },
    1968: { url: "/teams/lds.svg", color: "#042114", className: "object-contain p-0.5 filter-none" },
  },
  "LDS-Climax": {
    1967: { url: "/teams/lds_climax.svg", color: "#042114", className: "object-contain p-0.5 filter-none" },
  },
  "LDS-Alfa Romeo": {
    1965: { url: "/teams/lds.svg", color: "#042114", className: "object-contain p-0.5 filter-none" },
  },
  "Protos": {
    1967: { url: "/teams/protos.svg", color: "#0B1F3D", className: "object-contain p-0.5 filter-none" },
  },
  "Shannon": {
    1966: { url: "/teams/shannon.svg", color: "#062919", className: "object-contain p-0.5 filter-none" },
  },
  "RE": {
    1965: { url: "/teams/re.svg", color: "#240609", className: "object-contain p-0.5 filter-none" },
  },
  "BRP": {
    1963: { url: "/teams/brp.svg", color: "#103B32", className: "object-contain p-0.5 filter-none" },
    1964: { url: "/teams/brp.svg", color: "#103B32", className: "object-contain p-0.5 filter-none" },
  },
  "Derrington": {
    1964: { url: "/teams/derrington.svg", color: "#052416", className: "object-contain p-0.5 filter-none" },
  },
  "Scirocco": {
    1963: { url: "/teams/scirocco.svg", color: "#0A2042", className: "object-contain p-0.5 filter-none" },
    1964: { url: "/teams/scirocco.svg", color: "#0A2042", className: "object-contain p-0.5 filter-none" },
  },
  "Gilby": {
    1961: { url: "/teams/gilby.svg", color: "#062B1A", className: "object-contain p-0.5 filter-none" },
    1962: { url: "/teams/gilby.svg", color: "#062B1A", className: "object-contain p-0.5 filter-none" },
    1963: { url: "/teams/gilby.svg", color: "#062B1A", className: "object-contain p-0.5 filter-none" },
  },
  "Stebro": {
    1963: { url: "/teams/stebro.svg", color: "#240407", className: "object-contain p-0.5 filter-none" },
  },
  "ENB": {
    1962: { url: "/teams/enb.svg", color: "#382900", className: "object-contain p-0.5 filter-none" },
  },
  "Emeryson": {
    1956: { url: "/teams/emeryson.svg", color: "#052618", className: "object-contain p-0.5 filter-none" },
    1961: { url: "/teams/emeryson.svg", color: "#052618", className: "object-contain p-0.5 filter-none" },
    1962: { url: "/teams/emeryson.svg", color: "#052618", className: "object-contain p-0.5 filter-none" },
  },
  "De Tomaso-Osca": {
    1961: { url: "/teams/detomaso_osca.svg", color: "#0A1E3D", className: "object-contain p-0.5 filter-none" },
  },
  "Ferguson": {
    1961: { url: "/teams/ferguson.svg", color: "#0B2652", className: "object-contain p-0.5 filter-none" },
  },
  "JBW": {
    1959: { url: "/teams/jbw.svg", color: "#042416", className: "object-contain p-0.5 filter-none" },
    1960: { url: "/teams/jbw.svg", color: "#042416", className: "object-contain p-0.5 filter-none" },
    1961: { url: "/teams/jbw.svg", color: "#042416", className: "object-contain p-0.5 filter-none" },
  },
  "MBM": {
    1961: { url: "/teams/mbm.svg", color: "#240407", className: "object-contain p-0.5 filter-none" },
  },
  "Watson": {
    1950: { url: "/teams/watson.svg", color: "#1C1400", className: "object-contain p-0.5 filter-none" },
    1951: { url: "/teams/watson.svg", color: "#1C1400", className: "object-contain p-0.5 filter-none" },
    1952: { url: "/teams/watson.svg", color: "#1C1400", className: "object-contain p-0.5 filter-none" },
    1953: { url: "/teams/watson.svg", color: "#1C1400", className: "object-contain p-0.5 filter-none" },
    1956: { url: "/teams/watson.svg", color: "#1C1400", className: "object-contain p-0.5 filter-none" },
    1957: { url: "/teams/watson.svg", color: "#1C1400", className: "object-contain p-0.5 filter-none" },
    1958: { url: "/teams/watson.svg", color: "#1C1400", className: "object-contain p-0.5 filter-none" },
    1959: { url: "/teams/watson.svg", color: "#1C1400", className: "object-contain p-0.5 filter-none" },
    1960: { url: "/teams/watson.svg", color: "#1C1400", className: "object-contain p-0.5 filter-none" },
  },
  "Epperly": {
    1955: { url: "/teams/epperly.svg", color: "#1E1800", className: "object-contain p-0.5 filter-none" },
    1957: { url: "/teams/epperly.svg", color: "#1E1800", className: "object-contain p-0.5 filter-none" },
    1958: { url: "/teams/epperly.svg", color: "#1E1800", className: "object-contain p-0.5 filter-none" },
    1959: { url: "/teams/epperly.svg", color: "#1E1800", className: "object-contain p-0.5 filter-none" },
    1960: { url: "/teams/epperly.svg", color: "#1E1800", className: "object-contain p-0.5 filter-none" },
  },
  "Phillips": {
    1954: { url: "/teams/phillips.svg", color: "#091D3B", className: "object-contain p-0.5 filter-none" },
    1955: { url: "/teams/phillips.svg", color: "#091D3B", className: "object-contain p-0.5 filter-none" },
    1956: { url: "/teams/phillips.svg", color: "#091D3B", className: "object-contain p-0.5 filter-none" },
    1957: { url: "/teams/phillips.svg", color: "#091D3B", className: "object-contain p-0.5 filter-none" },
    1958: { url: "/teams/phillips.svg", color: "#091D3B", className: "object-contain p-0.5 filter-none" },
    1959: { url: "/teams/phillips.svg", color: "#091D3B", className: "object-contain p-0.5 filter-none" },
    1960: { url: "/teams/phillips.svg", color: "#091D3B", className: "object-contain p-0.5 filter-none" },
  },
  "Lesovsky": {
    1950: { url: "/teams/lesovsky.svg", color: "#0A2044", className: "object-contain p-0.5 filter-none" },
    1951: { url: "/teams/lesovsky.svg", color: "#0A2044", className: "object-contain p-0.5 filter-none" },
    1952: { url: "/teams/lesovsky.svg", color: "#0A2044", className: "object-contain p-0.5 filter-none" },
    1956: { url: "/teams/lesovsky.svg", color: "#0A2044", className: "object-contain p-0.5 filter-none" },
    1957: { url: "/teams/lesovsky.svg", color: "#0A2044", className: "object-contain p-0.5 filter-none" },
    1958: { url: "/teams/lesovsky.svg", color: "#0A2044", className: "object-contain p-0.5 filter-none" },
    1959: { url: "/teams/lesovsky.svg", color: "#0A2044", className: "object-contain p-0.5 filter-none" },
    1960: { url: "/teams/lesovsky.svg", color: "#0A2044", className: "object-contain p-0.5 filter-none" },
  },
  "Trevis": {
    1951: { url: "/teams/trevis.svg", color: "#240407", className: "object-contain p-0.5 filter-none" },
    1952: { url: "/teams/trevis.svg", color: "#240407", className: "object-contain p-0.5 filter-none" },
    1955: { url: "/teams/trevis.svg", color: "#240407", className: "object-contain p-0.5 filter-none" },
    1960: { url: "/teams/trevis.svg", color: "#240407", className: "object-contain p-0.5 filter-none" },
  },
  "Christensen": {
    1959: { url: "/teams/christensen.svg", color: "#1C0A2E", className: "object-contain p-0.5 filter-none" },
    1960: { url: "/teams/christensen.svg", color: "#1C0A2E", className: "object-contain p-0.5 filter-none" },
  },
  "Ewing": {
    1950: { url: "/teams/ewing.svg", color: "#0B1E3B", className: "object-contain p-0.5 filter-none" },
    1960: { url: "/teams/ewing.svg", color: "#0B1E3B", className: "object-contain p-0.5 filter-none" },
  },
  "Kurtis Kraft": {
    1950: { url: "/teams/kurtis_kraft.svg", color: "#240407", className: "object-contain p-0.5 filter-none" },
    1951: { url: "/teams/kurtis_kraft.svg", color: "#240407", className: "object-contain p-0.5 filter-none" },
    1952: { url: "/teams/kurtis_kraft.svg", color: "#240407", className: "object-contain p-0.5 filter-none" },
    1953: { url: "/teams/kurtis_kraft.svg", color: "#240407", className: "object-contain p-0.5 filter-none" },
    1954: { url: "/teams/kurtis_kraft.svg", color: "#240407", className: "object-contain p-0.5 filter-none" },
    1955: { url: "/teams/kurtis_kraft.svg", color: "#240407", className: "object-contain p-0.5 filter-none" },
    1956: { url: "/teams/kurtis_kraft.svg", color: "#240407", className: "object-contain p-0.5 filter-none" },
    1957: { url: "/teams/kurtis_kraft.svg", color: "#240407", className: "object-contain p-0.5 filter-none" },
    1958: { url: "/teams/kurtis_kraft.svg", color: "#240407", className: "object-contain p-0.5 filter-none" },
    1959: { url: "/teams/kurtis_kraft.svg", color: "#240407", className: "object-contain p-0.5 filter-none" },
    1960: { url: "/teams/kurtis_kraft.svg", color: "#240407", className: "object-contain p-0.5 filter-none" },
  },
  "Kuzma": {
    1951: { url: "/teams/kuzma.svg", color: "#071D3D", className: "object-contain p-0.5 filter-none" },
    1952: { url: "/teams/kuzma.svg", color: "#071D3D", className: "object-contain p-0.5 filter-none" },
    1953: { url: "/teams/kuzma.svg", color: "#071D3D", className: "object-contain p-0.5 filter-none" },
    1954: { url: "/teams/kuzma.svg", color: "#071D3D", className: "object-contain p-0.5 filter-none" },
    1955: { url: "/teams/kuzma.svg", color: "#071D3D", className: "object-contain p-0.5 filter-none" },
    1956: { url: "/teams/kuzma.svg", color: "#071D3D", className: "object-contain p-0.5 filter-none" },
    1957: { url: "/teams/kuzma.svg", color: "#071D3D", className: "object-contain p-0.5 filter-none" },
    1958: { url: "/teams/kuzma.svg", color: "#071D3D", className: "object-contain p-0.5 filter-none" },
    1959: { url: "/teams/kuzma.svg", color: "#071D3D", className: "object-contain p-0.5 filter-none" },
    1960: { url: "/teams/kuzma.svg", color: "#071D3D", className: "object-contain p-0.5 filter-none" },
  },
  "Meskowski": {
    1960: { url: "/teams/meskowski.svg", color: "#1C1400", className: "object-contain p-0.5 filter-none" },
  },
  "Scarab": {
    1960: { url: "/teams/scarab.svg", color: "#0A2852", className: "object-contain p-0.5 filter-none" },
  },
  "Merzario": {
    1978: { url: "/teams/merzario.svg", color: "#1A0406", className: "object-contain p-0.5 filter-none" },
    1979: { url: "/teams/merzario.svg", color: "#1A0406", className: "object-contain p-0.5 filter-none" },
  },
  "Rebaque": {
    1979: { url: "/teams/rebaque.svg", color: "#241107", className: "object-contain p-0.5 filter-none" },
  },
  "Martini": {
    1978: { url: "/teams/martini.svg", color: "#06162E", className: "object-contain p-0.5 filter-none" },
  },
  "Boro": {
    1976: { url: "/teams/boro.svg", color: "#E65100", className: "object-contain p-0.5 filter-none" },
    1977: { url: "/teams/boro.svg", color: "#E65100", className: "object-contain p-0.5 filter-none" },
  },
  "Kojima": {
    1976: { url: "/teams/kojima.svg", color: "#0E1012", className: "object-contain p-0.5 filter-none" },
    1977: { url: "/teams/kojima.svg", color: "#0E1012", className: "object-contain p-0.5 filter-none" },
  },
  "LEC": {
    1977: { url: "/teams/lec.svg", color: "#061633", className: "object-contain p-0.5 filter-none" },
  },
  "Parnelli": {
    1974: { url: "/teams/parnelli.svg", color: "#081124", className: "object-contain p-0.5 filter-none" },
    1975: { url: "/teams/parnelli.svg", color: "#081124", className: "object-contain p-0.5 filter-none" },
    1976: { url: "/teams/parnelli.svg", color: "#081124", className: "object-contain p-0.5 filter-none" },
  },
  "Hill": {
    1975: { url: "/teams/hill.svg", color: "#12151A", className: "object-contain p-0.5 filter-none" },
  },
  "Embassy Hill": {
    1975: { url: "/teams/hill.svg", color: "#12151A", className: "object-contain p-0.5 filter-none" },
  },
  "Lyncar": {
    1974: { url: "/teams/lyncar.svg", color: "#02140A", className: "object-contain p-0.5 filter-none" },
    1975: { url: "/teams/lyncar.svg", color: "#02140A", className: "object-contain p-0.5 filter-none" },
  },
  "Maki": {
    1974: { url: "/teams/maki.svg", color: "#0A101A", className: "object-contain p-0.5 filter-none" },
    1975: { url: "/teams/maki.svg", color: "#0A101A", className: "object-contain p-0.5 filter-none" },
  },
  "Iso Marlboro": {
    1973: { url: "/teams/iso_marlboro.svg", color: "#140204", className: "object-contain p-0.5 filter-none" },
    1974: { url: "/teams/iso_marlboro.svg", color: "#140204", className: "object-contain p-0.5 filter-none" },
  },
  "Iso-Marlboro": {
    1973: { url: "/teams/iso_marlboro.svg", color: "#140204", className: "object-contain p-0.5 filter-none" },
    1974: { url: "/teams/iso_marlboro.svg", color: "#140204", className: "object-contain p-0.5 filter-none" },
  },
  "Amon": {
    1974: { url: "/teams/amon.svg", color: "#050E20", className: "object-contain p-0.5 filter-none" },
  },
  "Token": {
    1974: { url: "/teams/token.svg", color: "#03140E", className: "object-contain p-0.5 filter-none" },
  },
  "Trojan": {
    1974: { url: "/teams/trojan.svg", color: "#0E0304", className: "object-contain p-0.5 filter-none" },
  },
  "Tecno": {
    1972: { url: "/teams/tecno.svg", color: "#120204", className: "object-contain p-0.5 filter-none" },
    1973: { url: "/teams/tecno.svg", color: "#120204", className: "object-contain p-0.5 filter-none" },
  },
  "Politoys": {
    1972: { url: "/teams/politoys.svg", color: "#100203", className: "object-contain p-0.5 filter-none" },
  },
  "Connew": {
    1972: { url: "/teams/connew.svg", color: "#0E0204", className: "object-contain p-0.5 filter-none" },
  },
  "Bellasi": {
    1970: { url: "/teams/bellasi.svg", color: "#120204", className: "object-contain p-0.5 filter-none" },
    1971: { url: "/teams/bellasi.svg", color: "#120204", className: "object-contain p-0.5 filter-none" },
  },
  "De Tomaso": {
    1970: { url: "/teams/detomaso.svg", color: "#06132C", className: "object-contain p-0.5 filter-none" },
  },
  "De Tomaso-Alfa Romeo": {
    1970: { url: "/teams/detomaso.svg", color: "#06132C", className: "object-contain p-0.5 filter-none" },
  },
  "Tyrrell": {
    ...Object.fromEntries(Array.from({ length: 10 }, (_, i) => [1970 + i, { url: "/teams/tyrrell.svg", color: "#002B7F", className: "object-contain p-0.5 filter-none" }])),
    ...Object.fromEntries(Array.from({ length: 13 }, (_, i) => [1980 + i, { url: "/teams/tyrrell_candy_braun.svg", color: "#00142A", className: "object-contain p-0.5 filter-none" }])),
    ...Object.fromEntries(Array.from({ length: 6 }, (_, i) => [1993 + i, { url: "/teams/tyrrell.svg", color: "#002B7F", className: "object-contain p-1" }])),
  },
  "Tyrrell Candy Braun": {
    ...Object.fromEntries(Array.from({ length: 13 }, (_, i) => [1980 + i, { url: "/teams/tyrrell_candy_braun.svg", color: "#00142A", className: "object-contain p-0.5 filter-none" }])),
  },
  "Ligier": {
    ...Object.fromEntries(Array.from({ length: 10 }, (_, i) => [1976 + i, { url: "/teams/ligier_gitanes.svg", color: "#002B7F", className: "object-contain p-0.5 filter-none" }])),
    ...Object.fromEntries(Array.from({ length: 7 }, (_, i) => [1986 + i, { url: "/teams/ligier_blondes.svg", color: "#001C42", className: "object-contain p-0.5 filter-none" }])),
    ...Object.fromEntries(Array.from({ length: 4 }, (_, i) => [1993 + i, { url: "/teams/ligier_gauloises.svg", color: "#001D4A", className: "object-contain p-0.5 filter-none" }])),
  },
  "Ligier F1 Team Gitanes": {
    ...Object.fromEntries(Array.from({ length: 10 }, (_, i) => [1976 + i, { url: "/teams/ligier_gitanes.svg", color: "#002B7F", className: "object-contain p-0.5 filter-none" }])),
  },
  "Ligier Gitanes Blondes": {
    ...Object.fromEntries(Array.from({ length: 7 }, (_, i) => [1986 + i, { url: "/teams/ligier_blondes.svg", color: "#001C42", className: "object-contain p-0.5 filter-none" }])),
  },
  "Ligier F1 Gauloises": {
    ...Object.fromEntries(Array.from({ length: 4 }, (_, i) => [1993 + i, { url: "/teams/ligier_gauloises.svg", color: "#001D4A", className: "object-contain p-0.5 filter-none" }])),
  },
  "Forti": {
    1995: { url: "/teams/forti.svg", color: "#FFCC00", className: "object-contain p-0.5" },
    1996: { url: "/teams/forti.svg", color: "#FFCC00", className: "object-contain p-0.5" },
  },
  "Pacific": {
    1994: { url: "/teams/pacific.svg", color: "#0A0C10", className: "object-contain p-0.5 filter-none" },
    1995: { url: "/teams/pacific.svg", color: "#0A0C10", className: "object-contain p-0.5 filter-none" },
  },
  "Pacific Grand Prix": {
    1994: { url: "/teams/pacific.svg", color: "#0A0C10", className: "object-contain p-0.5 filter-none" },
    1995: { url: "/teams/pacific.svg", color: "#0A0C10", className: "object-contain p-0.5 filter-none" },
  },
  "Pacific Racing": {
    1994: { url: "/teams/pacific.svg", color: "#0A0C10", className: "object-contain p-0.5 filter-none" },
    1995: { url: "/teams/pacific.svg", color: "#0A0C10", className: "object-contain p-0.5 filter-none" },
  },
  "Simtek": {
    1994: { url: "/teams/mtv_simtek_ford.svg", color: "#160728", className: "object-contain p-0.5 filter-none" },
    1995: { url: "/teams/mtv_simtek_ford.svg", color: "#160728", className: "object-contain p-0.5 filter-none" },
  },
  "MTV Simtek Ford": {
    1994: { url: "/teams/mtv_simtek_ford.svg", color: "#160728", className: "object-contain p-0.5 filter-none" },
    1995: { url: "/teams/mtv_simtek_ford.svg", color: "#160728", className: "object-contain p-0.5 filter-none" },
  },
  "Leyton House": {
    ...Object.fromEntries(Array.from({ length: 4 }, (_, i) => [1988 + i, { url: "/teams/leytonhouse.svg", color: "#071017", className: "object-contain p-0.5 filter-none" }])),
  },
  "Leyton House Racing": {
    ...Object.fromEntries(Array.from({ length: 4 }, (_, i) => [1988 + i, { url: "/teams/leytonhouse.svg", color: "#071017", className: "object-contain p-0.5 filter-none" }])),
  },
  "Brabham": {
    ...Object.fromEntries(Array.from({ length: 31 }, (_, i) => [1962 + i, { url: "/classic/brabham.svg", color: "#001633", className: "object-contain p-0.5 filter-none" }])),
  },
  "Euro Brun": {
    ...Object.fromEntries(Array.from({ length: 3 }, (_, i) => [1988 + i, { url: "/classic/eurobrun.svg", color: "#101217", className: "object-contain p-0.5 filter-none" }])),
  },
  "EuroBrun": {
    ...Object.fromEntries(Array.from({ length: 3 }, (_, i) => [1988 + i, { url: "/classic/eurobrun.svg", color: "#101217", className: "object-contain p-0.5 filter-none" }])),
  },
  "Osella": {
    ...Object.fromEntries(Array.from({ length: 11 }, (_, i) => [1980 + i, { url: "/classic/osella.svg", color: "#0E1117", className: "object-contain p-0.5 filter-none" }])),
  },
  "Onyx": {
    1989: { url: "/classic/onyx.svg", color: "#0B0914", className: "object-contain p-0.5 filter-none" },
    1990: { url: "/classic/onyx.svg", color: "#0B0914", className: "object-contain p-0.5 filter-none" },
  },
  "Moneytron Onyx": {
    1989: { url: "/classic/onyx.svg", color: "#0B0914", className: "object-contain p-0.5 filter-none" },
    1990: { url: "/classic/onyx.svg", color: "#0B0914", className: "object-contain p-0.5 filter-none" },
  },
  "Spirit": {
    ...Object.fromEntries(Array.from({ length: 4 }, (_, i) => [1982 + i, { url: "/classic/spirit.svg", color: "#0E1014", className: "object-contain p-0.5 filter-none" }])),
  },
  "Spirit Racing": {
    ...Object.fromEntries(Array.from({ length: 4 }, (_, i) => [1982 + i, { url: "/classic/spirit.svg", color: "#0E1014", className: "object-contain p-0.5 filter-none" }])),
  },
  "Toleman": {
    ...Object.fromEntries(Array.from({ length: 5 }, (_, i) => [1981 + i, { url: "/classic/toleman.svg", color: "#001B44", className: "object-contain p-0.5 filter-none" }])),
  },
  "Toleman Motorsport": {
    ...Object.fromEntries(Array.from({ length: 5 }, (_, i) => [1981 + i, { url: "/classic/toleman.svg", color: "#001B44", className: "object-contain p-0.5 filter-none" }])),
  },
  "Theodore": {
    ...Object.fromEntries(Array.from({ length: 4 }, (_, i) => [1980 + i, { url: "/classic/theodore.svg", color: "#D60000", className: "object-contain p-0.5 filter-none" }])),
  },
  "Theodore Racing": {
    ...Object.fromEntries(Array.from({ length: 4 }, (_, i) => [1980 + i, { url: "/classic/theodore.svg", color: "#D60000", className: "object-contain p-0.5 filter-none" }])),
  },
  "Fittipaldi": {
    ...Object.fromEntries(Array.from({ length: 8 }, (_, i) => [1975 + i, { url: "/classic/fittipaldi.svg", color: "#009B3A", className: "object-contain p-0.5 filter-none" }])),
  },
  "Fittipaldi Automotive": {
    ...Object.fromEntries(Array.from({ length: 8 }, (_, i) => [1975 + i, { url: "/classic/fittipaldi.svg", color: "#009B3A", className: "object-contain p-0.5 filter-none" }])),
  },
  "Ensign": {
    ...Object.fromEntries(Array.from({ length: 10 }, (_, i) => [1973 + i, { url: "/classic/ensign.svg", color: "#0A1830", className: "object-contain p-0.5 filter-none" }])),
  },
  "Team Ensign": {
    ...Object.fromEntries(Array.from({ length: 10 }, (_, i) => [1973 + i, { url: "/classic/ensign.svg", color: "#0A1830", className: "object-contain p-0.5 filter-none" }])),
  },
  "Shadow": {
    ...Object.fromEntries(Array.from({ length: 8 }, (_, i) => [1973 + i, { url: "/classic/shadow.svg", color: "#050608", className: "object-contain p-0.5 filter-none" }])),
  },
  "Shadow Racing Cars": {
    ...Object.fromEntries(Array.from({ length: 8 }, (_, i) => [1973 + i, { url: "/classic/shadow.svg", color: "#050608", className: "object-contain p-0.5 filter-none" }])),
  },
  "March": {
    ...Object.fromEntries(Array.from({ length: 23 }, (_, i) => [1970 + i, { url: "/classic/march.svg", color: "#009384", className: "object-contain p-0.5 filter-none" }])),
  },
  "March Engineering": {
    ...Object.fromEntries(Array.from({ length: 23 }, (_, i) => [1970 + i, { url: "/classic/march.svg", color: "#009384", className: "object-contain p-0.5 filter-none" }])),
  },
  "Wolf": {
    ...Object.fromEntries(Array.from({ length: 4 }, (_, i) => [1976 + i, { url: "/classic/wolf.svg", color: "#0A0A0A", className: "object-contain p-0.5 filter-none" }])),
  },
  "Walter Wolf Racing": {
    ...Object.fromEntries(Array.from({ length: 4 }, (_, i) => [1976 + i, { url: "/classic/wolf.svg", color: "#0A0A0A", className: "object-contain p-0.5 filter-none" }])),
  },
  "Hesketh": {
    ...Object.fromEntries(Array.from({ length: 6 }, (_, i) => [1973 + i, { url: "/classic/hesketh.svg", color: "#C00000", className: "object-contain p-0.5 filter-none" }])),
  },
  "Hesketh Racing": {
    ...Object.fromEntries(Array.from({ length: 6 }, (_, i) => [1973 + i, { url: "/classic/hesketh.svg", color: "#C00000", className: "object-contain p-0.5 filter-none" }])),
  },
  "Surtees": {
    ...Object.fromEntries(Array.from({ length: 9 }, (_, i) => [1970 + i, { url: "/classic/surtees.svg", color: "#002B7F", className: "object-contain p-0.5 filter-none" }])),
  },
  "BRM": {
    ...Object.fromEntries(Array.from({ length: 3 }, (_, i) => [1951 + i, { url: "/teams/historical/1951_brm.png", color: "#004225", className: "object-contain p-0.5 filter-none" }])),
    ...Object.fromEntries(Array.from({ length: 24 }, (_, i) => [1954 + i, { url: "/classic/brm.svg", color: "#004225", className: "object-contain p-0.5 filter-none" }])),
  },
  "British Racing Motors": {
    ...Object.fromEntries(Array.from({ length: 3 }, (_, i) => [1951 + i, { url: "/teams/historical/1951_brm.png", color: "#004225", className: "object-contain p-0.5 filter-none" }])),
    ...Object.fromEntries(Array.from({ length: 24 }, (_, i) => [1954 + i, { url: "/classic/brm.svg", color: "#004225", className: "object-contain p-0.5 filter-none" }])),
  },
  "Matra": {
    ...Object.fromEntries(Array.from({ length: 5 }, (_, i) => [1968 + i, { url: "/classic/matra.svg", color: "#0038A8", className: "object-contain p-0.5 filter-none" }])),
  },
  "Equipe Matra Sports": {
    ...Object.fromEntries(Array.from({ length: 5 }, (_, i) => [1968 + i, { url: "/classic/matra.svg", color: "#0038A8", className: "object-contain p-0.5 filter-none" }])),
  },
  "Cooper": {
    ...Object.fromEntries(Array.from({ length: 9 }, (_, i) => [1950 + i, { url: "/teams/historical/1950_cooper.png", color: "#004225", className: "object-contain p-0.5 filter-none" }])),
    ...Object.fromEntries(Array.from({ length: 11 }, (_, i) => [1959 + i, { url: "/classic/cooper.svg", color: "#002D15", className: "object-contain p-0.5 filter-none" }])),
  },
  "Cooper Car Company": {
    ...Object.fromEntries(Array.from({ length: 9 }, (_, i) => [1950 + i, { url: "/teams/historical/1950_cooper.png", color: "#004225", className: "object-contain p-0.5 filter-none" }])),
    ...Object.fromEntries(Array.from({ length: 11 }, (_, i) => [1959 + i, { url: "/classic/cooper.svg", color: "#002D15", className: "object-contain p-0.5 filter-none" }])),
  },
  "Maserati": {
    ...Object.fromEntries(Array.from({ length: 8 }, (_, i) => [1950 + i, { url: "/teams/historical/1950_maserati.png", color: "#0A1832", className: "object-contain p-0.5 filter-none" }])),
  },
  "Officine Alfieri Maserati": {
    ...Object.fromEntries(Array.from({ length: 8 }, (_, i) => [1950 + i, { url: "/teams/historical/1950_maserati.png", color: "#0A1832", className: "object-contain p-0.5 filter-none" }])),
  },
  "Vanwall": {
    ...Object.fromEntries(Array.from({ length: 7 }, (_, i) => [1954 + i, { url: "/teams/historical/1954_vanwall.png", color: "#003515", className: "object-contain p-0.5 filter-none" }])),
  },
  "Eagle": {
    ...Object.fromEntries(Array.from({ length: 4 }, (_, i) => [1966 + i, { url: "/classic/eagle.svg", color: "#0A152E", className: "object-contain p-0.5 filter-none" }])),
  },
  "Anglo American Racers": {
    ...Object.fromEntries(Array.from({ length: 4 }, (_, i) => [1966 + i, { url: "/classic/eagle.svg", color: "#0A152E", className: "object-contain p-0.5 filter-none" }])),
  },
  "Porsche": {
    ...Object.fromEntries(Array.from({ length: 5 }, (_, i) => [1960 + i, { url: "/classic/porsche.svg", color: "#141416", className: "object-contain p-0.5 filter-none" }])),
  },
  "Penske": {
    ...Object.fromEntries(Array.from({ length: 4 }, (_, i) => [1974 + i, { url: "/classic/penske.svg", color: "#002244", className: "object-contain p-0.5 filter-none" }])),
  },
  "Penske Cars": {
    ...Object.fromEntries(Array.from({ length: 4 }, (_, i) => [1974 + i, { url: "/classic/penske.svg", color: "#002244", className: "object-contain p-0.5 filter-none" }])),
  },
  "Minardi": {
    ...Object.fromEntries(Array.from({ length: 16 }, (_, i) => [1985 + i, { url: "/teams/minardi.svg", color: "#0A0D12", className: "object-contain p-0.5 filter-none" }])),
    ...Object.fromEntries(Array.from({ length: 5 }, (_, i) => [2001 + i, { url: "/teams/minardi_european.svg", color: "#0A0D12", className: "object-contain p-0.5 filter-none" }])),
  },
  "Minardi F1 Team": {
    ...Object.fromEntries(Array.from({ length: 21 }, (_, i) => [1985 + i, { url: "/teams/minardi.svg", color: "#0A0D12", className: "object-contain p-0.5 filter-none" }])),
  },
  "Minardi European": {
    ...Object.fromEntries(Array.from({ length: 5 }, (_, i) => [2001 + i, { url: "/teams/minardi_european.svg", color: "#0A0D12", className: "object-contain p-0.5 filter-none" }])),
  },
  "European Minardi": {
    ...Object.fromEntries(Array.from({ length: 5 }, (_, i) => [2001 + i, { url: "/teams/minardi_european.svg", color: "#0A0D12", className: "object-contain p-0.5 filter-none" }])),
  },
  "Jordan": {
    ...Object.fromEntries(Array.from({ length: 6 }, (_, i) => [1991 + i, { url: "/teams/jordan.svg", color: "#FFDE00", className: "object-contain p-0.5 filter-none" }])),
    1997: { url: "/teams/jordan_bitten_hisses.svg", color: "#FFDE00", className: "object-contain p-0.5 filter-none" },
    1998: { url: "/teams/jordan_buzzin_hornets.svg", color: "#FFDE00", className: "object-contain p-0.5 filter-none" },
    1999: { url: "/teams/jordan_buzzin_hornets.svg", color: "#FFDE00", className: "object-contain p-0.5 filter-none" },
    2000: { url: "/teams/jordan_buzzin_hornets.svg", color: "#FFDE00", className: "object-contain p-0.5 filter-none" },
    ...Object.fromEntries(Array.from({ length: 5 }, (_, i) => [2001 + i, { url: "/teams/jordan.svg", color: "#FFDE00", className: "object-contain p-0.5 filter-none" }])),
  },
  "Jordan Grand Prix": {
    ...Object.fromEntries(Array.from({ length: 15 }, (_, i) => [1991 + i, { url: "/teams/jordan.svg", color: "#FFDE00", className: "object-contain p-0.5 filter-none" }])),
  },
  "Jordan Grand Prix Buzzin Hornets": {
    ...Object.fromEntries(Array.from({ length: 3 }, (_, i) => [1998 + i, { url: "/teams/jordan_buzzin_hornets.svg", color: "#FFDE00", className: "object-contain p-0.5 filter-none" }])),
  },
  "Jordan Grand Prix Bitten Hisses": {
    1997: { url: "/teams/jordan_bitten_hisses.svg", color: "#FFDE00", className: "object-contain p-0.5 filter-none" },
  },
} 

const TEAM_LOGO_BY_NAME: Record<string, TeamLogoAsset> = {
  // F1 2026 Official Vector SVG Assets
  Ferrari: {
    url: `${F1_2026_BASE}/ferrari/2026ferrarilogowhite.svg`,
    color: "#E8002D",
  },
  Mercedes: {
    url: "/teams/mercedes_amg_petronas.svg",
    color: "#0A141A",
    className: "object-contain p-0.5 filter-none",
  },
  "Mercedes-AMG Petronas": {
    url: "/teams/mercedes_amg_petronas.svg",
    color: "#0A141A",
    className: "object-contain p-0.5 filter-none",
  },
  "Mercedes-AMG Petronas F1 Team": {
    url: "/teams/mercedes_amg_petronas.svg",
    color: "#0A141A",
    className: "object-contain p-0.5 filter-none",
  },
  "Red Bull Racing": {
    url: "/teams/oracle_red_bull_racing.svg",
    color: "#041E42",
    className: "object-contain p-0.5 filter-none",
  },
  "Red Bull": {
    url: "/teams/oracle_red_bull_racing.svg",
    color: "#041E42",
    className: "object-contain p-0.5 filter-none",
  },
  "Oracle Red Bull Racing": {
    url: "/teams/oracle_red_bull_racing.svg",
    color: "#041E42",
    className: "object-contain p-0.5 filter-none",
  },
  "Aston Martin Red Bull Racing": {
    url: "/teams/aston_martin_red_bull_racing.svg",
    color: "#001A30",
    className: "object-contain p-0.5 filter-none",
  },
  McLaren: {
    url: `${F1_2026_BASE}/mclaren/2026mclarenlogowhite.svg`,
    color: "#FF8000",
  },
  "Aston Martin": {
    url: "/teams/astonmartin.svg",
    color: "#229971",
  },
  Alpine: {
    url: `${F1_2026_BASE}/alpine/2026alpinelogowhite.svg`,
    color: "#0093CC",
  },
  Williams: {
    url: `${F1_2026_BASE}/williams/2026williamslogowhite.svg`,
    color: "#005AFF",
  },
  RB: {
    url: "/teams/racing_bulls.svg",
    color: "#0D1B3E",
    className: "object-contain p-0.5 filter-none",
  },
  "Racing Bulls": {
    url: "/teams/racing_bulls.svg",
    color: "#0D1B3E",
    className: "object-contain p-0.5 filter-none",
  },
  "Racing Bulls F1 Team": {
    url: "/teams/racing_bulls.svg",
    color: "#0D1B3E",
    className: "object-contain p-0.5 filter-none",
  },
  "Visa Cash App RB": {
    url: "/teams/racing_bulls.svg",
    color: "#0D1B3E",
    className: "object-contain p-0.5 filter-none",
  },
  "Visa Cash App RB Formula One Team": {
    url: "/teams/racing_bulls.svg",
    color: "#0D1B3E",
    className: "object-contain p-0.5 filter-none",
  },
  Haas: {
    url: "/teams/moneygram_haas.svg",
    color: "#FFFFFF",
    className: "object-contain p-0.5 filter-none",
  },
  "Haas F1 Team": {
    url: "/teams/haas_f1_team.svg",
    color: "#FFFFFF",
    className: "object-contain p-0.5 filter-none",
  },
  "Rich Energy Haas F1 Team": {
    url: "/teams/rich_energy_haas.svg",
    color: "#000000",
    className: "object-contain p-0.5 filter-none",
  },
  "MoneyGram Haas F1 Team": {
    url: "/teams/moneygram_haas.svg",
    color: "#FFFFFF",
    className: "object-contain p-0.5 filter-none",
  },
  "Moneygran Haas F1 Team": {
    url: "/teams/moneygram_haas.svg",
    color: "#FFFFFF",
    className: "object-contain p-0.5 filter-none",
  },
  "Uralkali Haas F1 Team": {
    url: "/teams/uralkali_haas.svg",
    color: "#FFFFFF",
    className: "object-contain p-0.5 filter-none",
  },
  Audi: {
    url: `${F1_2026_BASE}/audi/2026audilogowhite.svg`,
    color: "#1A1A1A",
  },
  Cadillac: {
    url: "/teams/cadillac.svg",
    color: "#111111",
  },
  "Kick Sauber": {
    url: "/teams/kicksauber.svg",
    color: "#52E252",
    className: "brightness-100 filter-none",
  },
  Sauber: {
    url: "/teams/sauber.svg",
    color: "#FFFFFF",
    className: "object-contain p-0.5 filter-none",
  },
  "Sauber F1 Team": {
    url: "/teams/sauber.svg",
    color: "#FFFFFF",
    className: "object-contain p-0.5 filter-none",
  },
  "Sauber Motorsport": {
    url: "/teams/sauber.svg",
    color: "#FFFFFF",
    className: "object-contain p-0.5 filter-none",
  },
  "Alfa Romeo": {
    url: "/teams/alfaromeo.svg",
    color: "#900000",
    className: "object-contain",
  },
  AlphaTauri: {
    url: "/teams/alphatauri.svg",
    color: "#00293F",
  },

  // Historical / Classic Teams
  Jaguar: { url: "/teams/jaguar.svg", color: "#004225", className: "object-contain p-0.5" },
  Arrows: { url: "/teams/arrows.svg", color: "#FF6600", className: "object-contain p-0.5 filter-none" },
  "Arrows Grand Prix": { url: "/teams/arrows.svg", color: "#FF6600", className: "object-contain p-0.5 filter-none" },
  Footwork: { url: "/teams/footwork_arrows.svg", color: "#FFFFFF", className: "object-contain p-0.5 filter-none" },
  "Arrows Footwork": { url: "/teams/footwork_arrows.svg", color: "#FFFFFF", className: "object-contain p-0.5 filter-none" },
  "Footwork Arrows": { url: "/teams/footwork_arrows.svg", color: "#FFFFFF", className: "object-contain p-0.5 filter-none" },
  Benetton: { url: "/teams/benetton_mild_seven.svg", color: "#FFFFFF", className: "object-contain p-0.5 filter-none" },
  Prost: { url: "/teams/prost.svg", color: "#002060", className: "object-contain p-0.5 filter-none" },
  Stewart: { url: "/teams/stewart_mci_worldcom.svg", color: "#0C2340", className: "object-contain p-0.5 filter-none" },
  "Stewart Grand Prix": { url: "/teams/stewart_mci_worldcom.svg", color: "#0C2340", className: "object-contain p-0.5 filter-none" },
  "Stewart Grand Prix MCI Worldcom": { url: "/teams/stewart_mci_worldcom.svg", color: "#0C2340", className: "object-contain p-0.5 filter-none" },
  Marchese: { url: "/teams/marchese.svg", color: "#1A1205", className: "object-contain p-0.5 filter-none" },
  "Behra-Porsche": { url: "/teams/behra_porsche.svg", color: "#14161A", className: "object-contain p-0.5 filter-none" },
  "BRM-Ford": { url: "/classic/brm.svg", color: "#004225", className: "object-contain p-0.5 filter-none" },
  Adams: { url: "/teams/adams.svg", color: "#0A1F3F", className: "object-contain p-0.5 filter-none" },
  AFM: { url: "/teams/afm.svg", color: "#0D223F", className: "object-contain p-0.5 filter-none" },
  "Alex von Falkenhausen Motorenbau": { url: "/teams/afm.svg", color: "#0D223F", className: "object-contain p-0.5 filter-none" },
  Schroeder: { url: "/teams/schroeder.svg", color: "#26050A", className: "object-contain p-0.5 filter-none" },
  "Schroeder Special": { url: "/teams/schroeder.svg", color: "#26050A", className: "object-contain p-0.5 filter-none" },
  Turner: { url: "/teams/turner.svg", color: "#081D40", className: "object-contain p-0.5 filter-none" },
  "Turner Special": { url: "/teams/turner.svg", color: "#081D40", className: "object-contain p-0.5 filter-none" },
  Langley: { url: "/teams/langley.svg", color: "#200407", className: "object-contain p-0.5 filter-none" },
  Milano: { url: "/teams/milano.svg", color: "#1F0407", className: "object-contain p-0.5 filter-none" },
  "Scuderia Milano": { url: "/teams/milano.svg", color: "#1F0407", className: "object-contain p-0.5 filter-none" },
  Olson: { url: "/teams/olson.svg", color: "#042616", className: "object-contain p-0.5 filter-none" },
  Rae: { url: "/teams/rae.svg", color: "#091D42", className: "object-contain p-0.5 filter-none" },
  Snowberger: { url: "/teams/snowberger.svg", color: "#181400", className: "object-contain p-0.5 filter-none" },
  Wetteroth: { url: "/teams/wetteroth.svg", color: "#1C1400", className: "object-contain p-0.5 filter-none" },
  Connaught: { url: "/teams/connaught.svg", color: "#042817", className: "object-contain p-0.5 filter-none" },
  Dunn: { url: "/teams/dunn.svg", color: "#0A2044", className: "object-contain p-0.5 filter-none" },
  Elder: { url: "/teams/elder.svg", color: "#081E3B", className: "object-contain p-0.5 filter-none" },
  Moore: { url: "/teams/moore.svg", color: "#071F42", className: "object-contain p-0.5 filter-none" },
  Sutton: { url: "/teams/sutton.svg", color: "#1E1800", className: "object-contain p-0.5 filter-none" },
  "Tec-Mec": { url: "/teams/tecmec.svg", color: "#200407", className: "object-contain p-0.5 filter-none" },
  Gordini: { url: "/teams/gordini.svg", color: "#143A8A", className: "object-contain p-0.5 filter-none" },
  Bugatti: { url: "/teams/bugatti.svg", color: "#0D2554", className: "object-contain p-0.5 filter-none" },
  Stevens: { url: "/teams/stevens.svg", color: "#1C0608", className: "object-contain p-0.5 filter-none" },
  "Arzani-Volpini": { url: "/teams/arzani_volpini.svg", color: "#1F0407", className: "object-contain p-0.5 filter-none" },
  Pankratz: { url: "/teams/pankratz.svg", color: "#18140E", className: "object-contain p-0.5 filter-none" },
  Pawl: { url: "/teams/pawl.svg", color: "#0A1D3D", className: "object-contain p-0.5 filter-none" },
  Bromme: { url: "/teams/bromme.svg", color: "#240407", className: "object-contain p-0.5 filter-none" },
  HWM: { url: "/teams/hwm.svg", color: "#042818", className: "object-contain p-0.5 filter-none" },
  Nichels: { url: "/teams/nichels.svg", color: "#091F44", className: "object-contain p-0.5 filter-none" },
  OSCA: { url: "/teams/osca.svg", color: "#220508", className: "object-contain p-0.5 filter-none" },
  "Cooper-OSCA": { url: "/teams/osca.svg", color: "#220508", className: "object-contain p-0.5 filter-none" },
  Simca: { url: "/teams/simca.svg", color: "#0C275E", className: "object-contain p-0.5 filter-none" },
  "Simca-Gordini": { url: "/teams/simca.svg", color: "#0C275E", className: "object-contain p-0.5 filter-none" },
  Veritas: { url: "/teams/veritas.svg", color: "#181B22", className: "object-contain p-0.5 filter-none" },
  "Frazer Nash": { url: "/teams/frazer_nash.svg", color: "#042616", className: "object-contain p-0.5 filter-none" },
  Alta: { url: "/teams/alta.svg", color: "#052618", className: "object-contain p-0.5 filter-none" },
  "Aston Butterworth": { url: "/teams/aston_butterworth.svg", color: "#04281A", className: "object-contain p-0.5 filter-none" },
  Deidt: { url: "/teams/deidt.svg", color: "#081E42", className: "object-contain p-0.5 filter-none" },
  ERA: { url: "/teams/era.svg", color: "#042817", className: "object-contain p-0.5 filter-none" },
  Sherman: { url: "/teams/sherman.svg", color: "#200407", className: "object-contain p-0.5 filter-none" },
  "Talbot-Lago": { url: "/teams/talbot_lago.svg", color: "#0D2C68", className: "object-contain p-0.5 filter-none" },
  Hall: { url: "/teams/hall.svg", color: "#0A1D3D", className: "object-contain p-0.5 filter-none" },
  LDS: { url: "/teams/lds.svg", color: "#042114", className: "object-contain p-0.5 filter-none" },
  "LDS-Climax": { url: "/teams/lds_climax.svg", color: "#042114", className: "object-contain p-0.5 filter-none" },
  "LDS-Alfa Romeo": { url: "/teams/lds.svg", color: "#042114", className: "object-contain p-0.5 filter-none" },
  Protos: { url: "/teams/protos.svg", color: "#0B1F3D", className: "object-contain p-0.5 filter-none" },
  Shannon: { url: "/teams/shannon.svg", color: "#062919", className: "object-contain p-0.5 filter-none" },
  RE: { url: "/teams/re.svg", color: "#240609", className: "object-contain p-0.5 filter-none" },
  BRP: { url: "/teams/brp.svg", color: "#103B32", className: "object-contain p-0.5 filter-none" },
  Derrington: { url: "/teams/derrington.svg", color: "#052416", className: "object-contain p-0.5 filter-none" },
  Scirocco: { url: "/teams/scirocco.svg", color: "#0A2042", className: "object-contain p-0.5 filter-none" },
  Gilby: { url: "/teams/gilby.svg", color: "#062B1A", className: "object-contain p-0.5 filter-none" },
  Stebro: { url: "/teams/stebro.svg", color: "#240407", className: "object-contain p-0.5 filter-none" },
  ENB: { url: "/teams/enb.svg", color: "#382900", className: "object-contain p-0.5 filter-none" },
  Emeryson: { url: "/teams/emeryson.svg", color: "#052618", className: "object-contain p-0.5 filter-none" },
  "De Tomaso-Osca": { url: "/teams/detomaso_osca.svg", color: "#0A1E3D", className: "object-contain p-0.5 filter-none" },
  Ferguson: { url: "/teams/ferguson.svg", color: "#0B2652", className: "object-contain p-0.5 filter-none" },
  JBW: { url: "/teams/jbw.svg", color: "#042416", className: "object-contain p-0.5 filter-none" },
  MBM: { url: "/teams/mbm.svg", color: "#240407", className: "object-contain p-0.5 filter-none" },
  Watson: { url: "/teams/watson.svg", color: "#1C1400", className: "object-contain p-0.5 filter-none" },
  Epperly: { url: "/teams/epperly.svg", color: "#1E1800", className: "object-contain p-0.5 filter-none" },
  Phillips: { url: "/teams/phillips.svg", color: "#091D3B", className: "object-contain p-0.5 filter-none" },
  Lesovsky: { url: "/teams/lesovsky.svg", color: "#0A2044", className: "object-contain p-0.5 filter-none" },
  Trevis: { url: "/teams/trevis.svg", color: "#240407", className: "object-contain p-0.5 filter-none" },
  Christensen: { url: "/teams/christensen.svg", color: "#1C0A2E", className: "object-contain p-0.5 filter-none" },
  Ewing: { url: "/teams/ewing.svg", color: "#0B1E3B", className: "object-contain p-0.5 filter-none" },
  "Kurtis Kraft": { url: "/teams/kurtis_kraft.svg", color: "#240407", className: "object-contain p-0.5 filter-none" },
  Kuzma: { url: "/teams/kuzma.svg", color: "#071D3D", className: "object-contain p-0.5 filter-none" },
  Meskowski: { url: "/teams/meskowski.svg", color: "#1C1400", className: "object-contain p-0.5 filter-none" },
  Scarab: { url: "/teams/scarab.svg", color: "#0A2852", className: "object-contain p-0.5 filter-none" },
  Merzario: { url: "/teams/merzario.svg", color: "#1A0406", className: "object-contain p-0.5 filter-none" },
  Rebaque: { url: "/teams/rebaque.svg", color: "#241107", className: "object-contain p-0.5 filter-none" },
  Martini: { url: "/teams/martini.svg", color: "#06162E", className: "object-contain p-0.5 filter-none" },
  Boro: { url: "/teams/boro.svg", color: "#E65100", className: "object-contain p-0.5 filter-none" },
  Kojima: { url: "/teams/kojima.svg", color: "#0E1012", className: "object-contain p-0.5 filter-none" },
  LEC: { url: "/teams/lec.svg", color: "#061633", className: "object-contain p-0.5 filter-none" },
  Parnelli: { url: "/teams/parnelli.svg", color: "#081124", className: "object-contain p-0.5 filter-none" },
  Hill: { url: "/teams/hill.svg", color: "#12151A", className: "object-contain p-0.5 filter-none" },
  "Embassy Hill": { url: "/teams/hill.svg", color: "#12151A", className: "object-contain p-0.5 filter-none" },
  Lyncar: { url: "/teams/lyncar.svg", color: "#02140A", className: "object-contain p-0.5 filter-none" },
  Maki: { url: "/teams/maki.svg", color: "#0A101A", className: "object-contain p-0.5 filter-none" },
  "Iso Marlboro": { url: "/teams/iso_marlboro.svg", color: "#140204", className: "object-contain p-0.5 filter-none" },
  "Iso-Marlboro": { url: "/teams/iso_marlboro.svg", color: "#140204", className: "object-contain p-0.5 filter-none" },
  Amon: { url: "/teams/amon.svg", color: "#050E20", className: "object-contain p-0.5 filter-none" },
  Token: { url: "/teams/token.svg", color: "#03140E", className: "object-contain p-0.5 filter-none" },
  Trojan: { url: "/teams/trojan.svg", color: "#0E0304", className: "object-contain p-0.5 filter-none" },
  Tecno: { url: "/teams/tecno.svg", color: "#120204", className: "object-contain p-0.5 filter-none" },
  Politoys: { url: "/teams/politoys.svg", color: "#100203", className: "object-contain p-0.5 filter-none" },
  Connew: { url: "/teams/connew.svg", color: "#0E0204", className: "object-contain p-0.5 filter-none" },
  Bellasi: { url: "/teams/bellasi.svg", color: "#120204", className: "object-contain p-0.5 filter-none" },
  "De Tomaso": { url: "/teams/detomaso.svg", color: "#06132C", className: "object-contain p-0.5 filter-none" },
  "De Tomaso-Alfa Romeo": { url: "/teams/detomaso.svg", color: "#06132C", className: "object-contain p-0.5 filter-none" },
  Tyrrell: { url: "/teams/tyrrell_candy_braun.svg", color: "#00142A", className: "object-contain p-0.5 filter-none" },
  "Tyrrell Candy Braun": { url: "/teams/tyrrell_candy_braun.svg", color: "#00142A", className: "object-contain p-0.5 filter-none" },
  "Tyrrell Racing": { url: "/teams/tyrrell.svg", color: "#002B7F", className: "object-contain p-1" },
  Ligier: { url: "/teams/ligier_gauloises.svg", color: "#001D4A", className: "object-contain p-0.5 filter-none" },
  "Ligier F1 Gauloises": { url: "/teams/ligier_gauloises.svg", color: "#001D4A", className: "object-contain p-0.5 filter-none" },
  "Ligier Gitanes Blondes": { url: "/teams/ligier_blondes.svg", color: "#001C42", className: "object-contain p-0.5 filter-none" },
  "Ligier Gitanes": { url: "/teams/ligier_gitanes.svg", color: "#002B7F", className: "object-contain p-0.5 filter-none" },
  Forti: { url: "/teams/forti.svg", color: "#FFCC00", className: "object-contain p-0.5" },
  Pacific: { url: "/teams/pacific.svg", color: "#0A0C10", className: "object-contain p-0.5 filter-none" },
  "Pacific Grand Prix": { url: "/teams/pacific.svg", color: "#0A0C10", className: "object-contain p-0.5 filter-none" },
  "Pacific Racing": { url: "/teams/pacific.svg", color: "#0A0C10", className: "object-contain p-0.5 filter-none" },
  Simtek: { url: "/teams/mtv_simtek_ford.svg", color: "#160728", className: "object-contain p-0.5 filter-none" },
  "MTV Simtek Ford": { url: "/teams/mtv_simtek_ford.svg", color: "#160728", className: "object-contain p-0.5 filter-none" },
  "Simtek Grand Prix": { url: "/teams/mtv_simtek_ford.svg", color: "#160728", className: "object-contain p-0.5 filter-none" },
  "Williams Grand Prix Engineering": { url: "/teams/williams_grand_prix.svg", color: "#001B36", className: "object-contain p-0.5 filter-none" },
  "Leyton House": { url: "/teams/leytonhouse.svg", color: "#071017", className: "object-contain p-0.5 filter-none" },
  "Leyton House Racing": { url: "/teams/leytonhouse.svg", color: "#071017", className: "object-contain p-0.5 filter-none" },
  Fondmetal: { url: "/teams/fondmetal.svg", color: "#0E1015", className: "object-contain p-0.5 filter-none" },
  "Fondmetal Corse": { url: "/teams/fondmetal.svg", color: "#0E1015", className: "object-contain p-0.5 filter-none" },
  Lambo: { url: "/teams/lambo.svg", color: "#0A152E", className: "object-contain p-0.5 filter-none" },
  "Modena Team": { url: "/teams/lambo.svg", color: "#0A152E", className: "object-contain p-0.5 filter-none" },
  "Modena Team Lambo": { url: "/teams/lambo.svg", color: "#0A152E", className: "object-contain p-0.5 filter-none" },
  "Andrea Moda": { url: "/teams/andreamoda.svg", color: "#111111", className: "object-contain p-0.5" },
  Minardi: { url: "/teams/minardi.svg", color: "#0A0D12", className: "object-contain p-0.5 filter-none" },
  "Minardi F1 Team": { url: "/teams/minardi.svg", color: "#0A0D12", className: "object-contain p-0.5 filter-none" },
  "Minardi European": { url: "/teams/minardi_european.svg", color: "#0A0D12", className: "object-contain p-0.5 filter-none" },
  "European Minardi": { url: "/teams/minardi_european.svg", color: "#0A0D12", className: "object-contain p-0.5 filter-none" },
  Jordan: { url: "/teams/jordan.svg", color: "#FFDE00", className: "object-contain p-0.5 filter-none" },
  "Jordan Grand Prix": { url: "/teams/jordan.svg", color: "#FFDE00", className: "object-contain p-0.5 filter-none" },
  "Jordan Grand Prix Buzzin Hornets": { url: "/teams/jordan_buzzin_hornets.svg", color: "#FFDE00", className: "object-contain p-0.5 filter-none" },
  "Jordan Grand Prix Bitten Hisses": { url: "/teams/jordan_bitten_hisses.svg", color: "#FFDE00", className: "object-contain p-0.5 filter-none" },
  "Super Aguri": { url: "/teams/superaguri.svg", color: "#FFFFFF", className: "object-contain p-0.5" },
  Honda: { url: "/teams/honda.svg", color: "#fc0217", className: "object-contain p-0.5" },
  Toyota: { url: "/teams/panasonic_toyota.svg", color: "#FFFFFF", className: "object-contain p-0.5 filter-none" },
  "Toyota Racing": { url: "/teams/panasonic_toyota.svg", color: "#FFFFFF", className: "object-contain p-0.5 filter-none" },
  "Panasonic Toyota Racing": { url: "/teams/panasonic_toyota.svg", color: "#FFFFFF", className: "object-contain p-0.5 filter-none" },
  Brawn: { url: "/teams/brawn.svg", color: "#FFFFFF", className: "object-contain p-0.5 filter-none" },
  "Brawn GP": { url: "/teams/brawn.svg", color: "#FFFFFF", className: "object-contain p-0.5 filter-none" },
  "Brawn GP Formula One Team": { url: "/teams/brawn.svg", color: "#FFFFFF", className: "object-contain p-0.5 filter-none" },
  HRT: { url: "/teams/hrt.svg", color: "#1E1E1E", className: "object-contain" },
  Lotus: { url: "/teams/teamlotus.svg", color: "#004225", className: "object-contain" },
  "Team Lotus": { url: "/teams/teamlotus.svg", color: "#004225", className: "object-contain" },
  Caterham: { url: "/teams/caterham.svg", color: "#003D1B", className: "object-contain p-0.5 filter-none" },
  "Caterham F1 Team": { url: "/teams/caterham.svg", color: "#003D1B", className: "object-contain p-0.5 filter-none" },
  Virgin: { url: "/teams/virgin.svg", color: "#FFFFFF", className: "object-contain p-0.5 filter-none" },
  "Virgin Racing": { url: "/teams/virgin.svg", color: "#FFFFFF", className: "object-contain p-0.5 filter-none" },
  Marussia: { url: "/teams/marussia.svg", color: "#FFFFFF", className: "object-contain p-0.5 filter-none" },
  "Marussia F1 Team": { url: "/teams/marussia.svg", color: "#FFFFFF", className: "object-contain p-0.5 filter-none" },
  "Marussia Virgin": { url: "/teams/marussia_virgin.svg", color: "#FFFFFF", className: "object-contain p-0.5 filter-none" },
  "Manor Marussia": { url: "/teams/manor_marussia.svg", color: "#18181C", className: "object-contain p-0.5 filter-none" },
  "Manor Racing": { url: "/teams/manor_racing.svg", color: "#001428", className: "object-contain p-0.5 filter-none" },
  Manor: { url: "/teams/manor_racing.svg", color: "#001428", className: "object-contain p-0.5 filter-none" },
  "Sauber Clássica": { url: "/teams/sauber_classic.svg", color: "#001D38", className: "object-contain p-0.5 filter-none" },
  "BMW Sauber": { url: "/teams/bmw_sauber.svg", color: "#FFFFFF", className: "object-contain p-0.5 filter-none" },
  "BMW Sauber F1 Team": { url: "/teams/bmw_sauber.svg", color: "#FFFFFF", className: "object-contain p-0.5 filter-none" },
  BAR: { url: "/teams/bar.svg", color: "#FFFFFF", className: "object-contain p-0.5 filter-none" },
  "BAR Honda": { url: "/teams/bar.svg", color: "#FFFFFF", className: "object-contain p-0.5 filter-none" },
  "Lucky Strike BAR Honda": { url: "/teams/bar.svg", color: "#FFFFFF", className: "object-contain p-0.5 filter-none" },
  "British American Racing": { url: "/teams/bar.svg", color: "#FFFFFF", className: "object-contain p-0.5 filter-none" },
  "Orange Arrows": { url: "/teams/orange_arrows.svg", color: "#FF6600", className: "object-contain p-0.5 filter-none" },
  "Prost Grand Prix": { url: "/teams/prost.svg", color: "#002060", className: "object-contain p-0.5 filter-none" },
  "Prost Grand Prix Acer": { url: "/teams/prost_acer.svg", color: "#002060", className: "object-contain p-0.5 filter-none" },
  "Benetton Formula": { url: "/teams/benetton_mild_seven.svg", color: "#008BE3", className: "object-contain p-0.5 filter-none" },
  "Benetton Formula Mild Seven": { url: "/teams/benetton_mild_seven.svg", color: "#008BE3", className: "object-contain p-0.5 filter-none" },
  "Benetton Formula United Colors of Benetton": { url: "/teams/benetton_united.svg", color: "#007A3E", className: "object-contain p-0.5 filter-none" },
  "Benetton Formula United Colors": { url: "/teams/benetton_united.svg", color: "#007A3E", className: "object-contain p-0.5 filter-none" },
  "Benetton United": { url: "/teams/benetton_united.svg", color: "#007A3E", className: "object-contain p-0.5 filter-none" },
  Spyker: { url: "/teams/spyker_f1.svg", color: "#FF7A00", className: "object-contain p-0.5 filter-none" },
  "Spyker F1": { url: "/teams/spyker_f1.svg", color: "#FF7A00", className: "object-contain p-0.5 filter-none" },
  "Spyker F1 Team": { url: "/teams/spyker_f1.svg", color: "#FF7A00", className: "object-contain p-0.5 filter-none" },
  "Spyker MF1": { url: "/teams/spykermf1.svg", color: "#FF7A00", className: "object-contain p-0.5 filter-none" },
  "Spyker MF1 Racing": { url: "/teams/spykermf1.svg", color: "#FF7A00", className: "object-contain p-0.5 filter-none" },
  MF1: { url: "/teams/mf1_racing.svg", color: "#0A0D12", className: "object-contain p-0.5 filter-none" },
  "MF1 Racing": { url: "/teams/mf1_racing.svg", color: "#0A0D12", className: "object-contain p-0.5 filter-none" },
  Midland: { url: "/teams/mf1_racing.svg", color: "#0A0D12", className: "object-contain p-0.5 filter-none" },
  "Force India": { url: "/teams/forceindia.svg", color: "#F58020", className: "object-contain" },
  "Racing Point": { url: "/teams/racingpoint.svg", color: "#F596C8" },
  "Toro Rosso": { url: "/teams/tororosso.svg", color: "#001A30", className: "object-contain brightness-100 filter-none" },
  "Lotus F1": { url: "/teams/lotusf1.svg", color: "#1E1E1E", className: "object-contain" },
  Renault: { url: "/teams/renault.svg", color: "#FFF500", className: "brightness-100 filter-none" },

  // Classic Era Teams (1985-1989)
  Brabham: { url: "/classic/brabham.svg", color: "#001633", className: "object-contain p-0.5 filter-none" },
  "Brabham Grand Prix": { url: "/classic/brabham.svg", color: "#001633", className: "object-contain p-0.5 filter-none" },
  "Motor Racing Developments": { url: "/classic/brabham.svg", color: "#001633", className: "object-contain p-0.5 filter-none" },
  March: { url: "/classic/march.svg", color: "#009384", className: "object-contain" },
  Toleman: { url: "/classic/toleman.svg", color: "#001B44", className: "object-contain p-0.5 filter-none" },
  "Toleman Motorsport": { url: "/classic/toleman.svg", color: "#001B44", className: "object-contain p-0.5 filter-none" },
  Larrousse: { url: "/classic/larrousse.svg", color: "#1B4D3E", className: "object-contain" },
  Osella: { url: "/classic/osella.svg", color: "#0E1117", className: "object-contain p-0.5 filter-none" },
  "Osella Squadra Corse": { url: "/classic/osella.svg", color: "#0E1117", className: "object-contain p-0.5 filter-none" },
  Zakspeed: { url: "/classic/zakspeed.svg", color: "#C00000", className: "object-contain" },
  Lola: { url: "/classic/lola.svg", color: "#D40000", className: "object-contain" },
  Dallara: { url: "/classic/dallara.svg", color: "#A6192E", className: "object-contain" },
  AGS: { url: "/classic/ags.svg", color: "#2A52BE", className: "object-contain" },
  Coloni: { url: "/classic/coloni.svg", color: "#F7D117", className: "object-contain" },
  Rial: { url: "/classic/rial.svg", color: "#003399", className: "object-contain" },
  Onyx: { url: "/classic/onyx.svg", color: "#0B0914", className: "object-contain p-0.5 filter-none" },
  "Moneytron Onyx": { url: "/classic/onyx.svg", color: "#0B0914", className: "object-contain p-0.5 filter-none" },
  "Onyx Grand Prix": { url: "/classic/onyx.svg", color: "#0B0914", className: "object-contain p-0.5 filter-none" },
  "Euro Brun": { url: "/classic/eurobrun.svg", color: "#101217", className: "object-contain p-0.5 filter-none" },
  EuroBrun: { url: "/classic/eurobrun.svg", color: "#101217", className: "object-contain p-0.5 filter-none" },
  "EuroBrun Racing": { url: "/classic/eurobrun.svg", color: "#101217", className: "object-contain p-0.5 filter-none" },
  Spirit: { url: "/classic/spirit.svg", color: "#0E1014", className: "object-contain p-0.5 filter-none" },
  "Spirit Racing": { url: "/classic/spirit.svg", color: "#0E1014", className: "object-contain p-0.5 filter-none" },
  RAM: { url: "/classic/ram.svg", color: "#007A3D", className: "object-contain" },
  Fittipaldi: { url: "/classic/fittipaldi.svg", color: "#009B3A", className: "object-contain p-0.5 filter-none" },
  "Fittipaldi Automotive": { url: "/classic/fittipaldi.svg", color: "#009B3A", className: "object-contain p-0.5 filter-none" },
  ATS: { url: "/classic/ats.svg", color: "#FEDF00", className: "object-contain" },
  Theodore: { url: "/classic/theodore.svg", color: "#D60000", className: "object-contain p-0.5 filter-none" },
  "Theodore Racing": { url: "/classic/theodore.svg", color: "#D60000", className: "object-contain p-0.5 filter-none" },
  Ensign: { url: "/classic/ensign.svg", color: "#0A1830", className: "object-contain p-0.5 filter-none" },
  "Team Ensign": { url: "/classic/ensign.svg", color: "#0A1830", className: "object-contain p-0.5 filter-none" },
  Shadow: { url: "/classic/shadow.svg", color: "#050608", className: "object-contain p-0.5 filter-none" },
  "Shadow Racing Cars": { url: "/classic/shadow.svg", color: "#050608", className: "object-contain p-0.5 filter-none" },
  Wolf: { url: "/classic/wolf.svg", color: "#0A0A0A", className: "object-contain p-0.5 filter-none" },
  "Walter Wolf Racing": { url: "/classic/wolf.svg", color: "#0A0A0A", className: "object-contain p-0.5 filter-none" },
  Hesketh: { url: "/classic/hesketh.svg", color: "#C00000", className: "object-contain p-0.5 filter-none" },
  "Hesketh Racing": { url: "/classic/hesketh.svg", color: "#C00000", className: "object-contain p-0.5 filter-none" },
  Surtees: { url: "/classic/surtees.svg", color: "#002B7F", className: "object-contain p-0.5 filter-none" },
  "Surtees Racing Organisation": { url: "/classic/surtees.svg", color: "#002B7F", className: "object-contain p-0.5 filter-none" },
  BRM: { url: "/classic/brm.svg", color: "#004225", className: "object-contain p-0.5 filter-none" },
  "British Racing Motors": { url: "/classic/brm.svg", color: "#004225", className: "object-contain p-0.5 filter-none" },
  Matra: { url: "/classic/matra.svg", color: "#0038A8", className: "object-contain p-0.5 filter-none" },
  "Equipe Matra Sports": { url: "/classic/matra.svg", color: "#0038A8", className: "object-contain p-0.5 filter-none" },
  Penske: { url: "/classic/penske.svg", color: "#002244", className: "object-contain p-0.5 filter-none" },
  "Penske Cars": { url: "/classic/penske.svg", color: "#002244", className: "object-contain p-0.5 filter-none" },
  Cooper: { url: "/classic/cooper.svg", color: "#002D15", className: "object-contain p-0.5 filter-none" },
  "Cooper Car Company": { url: "/classic/cooper.svg", color: "#002D15", className: "object-contain p-0.5 filter-none" },
  Eagle: { url: "/classic/eagle.svg", color: "#0A152E", className: "object-contain p-0.5 filter-none" },
  Porsche: { url: "/classic/porsche.svg", color: "#141416", className: "object-contain p-0.5 filter-none" },
  Maserati: { url: "/classic/maserati.svg", color: "#0A1832", className: "object-contain p-0.5 filter-none" },
  "Officine Alfieri Maserati": { url: "/classic/maserati.svg", color: "#0A1832", className: "object-contain p-0.5 filter-none" },
}

const TEAM_ALIASES: Record<string, string> = {
  // Force India & Racing Point
  "force india": "Force India",
  "force india f1 team": "Force India",
  "sahara force india": "Force India",
  "sahara force india f1 team": "Force India",
  "racing point force india": "Force India",
  "racing point force india f1 team": "Force India",

  // Toro Rosso
  "toro rosso": "Toro Rosso",
  "scuderia toro rosso": "Toro Rosso",
  "scuderia toro rosso honda": "Toro Rosso",
  "red bull toro rosso honda": "Toro Rosso",

  // Lotus F1, Team Lotus & Caterham
  "lotus f1": "Lotus F1",
  "lotus f1 team": "Lotus F1",
  "lotus racing": "Lotus",
  caterham: "Caterham",
  "caterham f1 team": "Caterham",

  // Virgin, Marussia & Manor
  virgin: "Virgin",
  "virgin racing": "Virgin",
  "marussia virgin": "Marussia Virgin",
  "marussia virgin racing": "Marussia Virgin",
  marussia: "Marussia",
  "marussia f1 team": "Marussia",
  manor: "Manor Racing",
  "manor marussia": "Manor Marussia",
  "manor marussia f1 team": "Manor Marussia",
  "manor racing": "Manor Racing",
  "manor racing mrt": "Manor Racing",

  // HRT
  hrt: "HRT",
  "hrt f1 team": "HRT",
  "hrt formula 1 team": "HRT",
  hispania: "HRT",
  "hispania racing": "HRT",
  "hispania racing f1 team": "HRT",
  "hispania racing team": "HRT",

  // BMW Sauber
  "bmw sauber": "BMW Sauber",
  "bmw sauber f1 team": "BMW Sauber",

  // Haas
  haas: "Haas",
  "haas f1 team": "Haas F1 Team",
  "moneygram haas f1 team": "Haas",
  "moneygran haas f1 team": "Haas",
  "uralkali haas f1 team": "Haas",
  "rich energy haas": "Rich Energy Haas F1 Team",
  "rich energy haas f1 team": "Rich Energy Haas F1 Team",

  // Red Bull
  "red bull": "Red Bull Racing",
  "red bull racing": "Red Bull Racing",
  "oracle red bull racing": "Red Bull Racing",
  "aston martin red bull racing": "Red Bull Racing",
  "red bull racing honda": "Red Bull Racing",

  // Racing Point
  "racing point": "Racing Point",
  "racing point f1 team": "Racing Point",
  "bwt racing point": "Racing Point",
  "bwt racing point f1 team": "Racing Point",
  "sportpesa racing point": "Racing Point",
  "sportpesa racing point f1 team": "Racing Point",

  // Renault
  renault: "Renault",
  "renault f1 team": "Renault",
  "renault dp world f1 team": "Renault",
  "renault sport": "Renault",
  "renault sport f1 team": "Renault",

  // Aston Martin
  "aston martin": "Aston Martin",
  "aston martin f1 team": "Aston Martin",
  "aston martin aramco": "Aston Martin",
  "aston martin aramco f1 team": "Aston Martin",
  "aston martin aramco cognac f1 team": "Aston Martin",
  "aston martin aramco cognizant": "Aston Martin",
  "aston martin aramco cognizant f1 team": "Aston Martin",
  "aston martin aramco cognizant formula one team": "Aston Martin",
  "aston martin cognizant": "Aston Martin",
  "aston martin cognizant f1 team": "Aston Martin",
  "aston martin cognizant formula one team": "Aston Martin",

  // Alpine
  alpine: "Alpine",
  "alpine f1 team": "Alpine",
  "bwt alpine f1 team": "Alpine",

  // Williams
  williams: "Williams",
  "williams racing": "Williams",
  "williams grand prix engineering": "Williams",

  // Sauber / Audi
  "kick sauber": "Kick Sauber",
  "stake f1 team kick sauber": "Kick Sauber",
  sauber: "Sauber",
  "sauber f1 team": "Sauber",
  "sauber motorsport": "Sauber",
  audi: "Audi",
  "audi f1 team": "Audi",
  "audi sport": "Audi",

  // Cadillac
  cadillac: "Cadillac",
  "cadillac f1 team": "Cadillac",
  "cadillac formula 1 team": "Cadillac",

  // AlphaTauri
  alphatauri: "AlphaTauri",
  "alphatauri f1 team": "AlphaTauri",
  "scuderia alphatauri": "AlphaTauri",
  "scuderia alphatauri f1 team": "AlphaTauri",
  "scuderia alphatauri honda": "AlphaTauri",

  // Racing Bulls / RB
  rb: "Racing Bulls",
  "racing bulls": "Racing Bulls",
  "racing bulls f1 team": "Racing Bulls",
  "visa cash app rb": "Racing Bulls",
  "visa cash app rb formula one team": "Racing Bulls",
  vcarb: "Racing Bulls",

  // Ferrari
  ferrari: "Ferrari",
  "scuderia ferrari": "Ferrari",
  "scuderia ferrari hp": "Ferrari",
  "scuderia ferrari mission winnow": "Ferrari",

  // McLaren
  mclaren: "McLaren",
  "mclaren f1 team": "McLaren",
  "mclaren formula 1 team": "McLaren",

  // Mercedes
  mercedes: "Mercedes",
  "mercedes-amg": "Mercedes",
  "mercedes-amg petronas": "Mercedes",
  "mercedes-amg petronas f1 team": "Mercedes",
  "mercedes amg": "Mercedes",

  // Alfa Romeo
  "alfa romeo": "Alfa Romeo",
  "alfa romeo racing": "Alfa Romeo",
  "alfa romeo f1 team": "Alfa Romeo",
  "alfa romeo f1 team orlen": "Alfa Romeo",
  "alfa romeo orlen": "Alfa Romeo",
  "alfa romeo f1 team stake": "Alfa Romeo",
  "team lotus": "Team Lotus",
  "euro brun": "Euro Brun",
  eurobrun: "Euro Brun",
  brabham: "Brabham",
  march: "March",
  toleman: "Toleman",
  "toleman motorsport": "Toleman",
  larrousse: "Larrousse",
  osella: "Osella",
  zakspeed: "Zakspeed",
  lola: "Lola",
  dallara: "Dallara",
  ags: "AGS",
  coloni: "Coloni",
  rial: "Rial",
  onyx: "Onyx",
  "moneytron onyx": "Onyx",
  "onyx grand prix": "Onyx",
  spirit: "Spirit",
  "spirit racing": "Spirit",
  ram: "RAM",
  "ram racing": "RAM",
  fittipaldi: "Fittipaldi",
  "fittipaldi automotive": "Fittipaldi",
  copersucar: "Fittipaldi",
  "copersucar-fittipaldi": "Fittipaldi",
  ats: "ATS",
  "ats racing": "ATS",
  "ats wheels": "ATS",
  theodore: "Theodore",
  "theodore racing": "Theodore",
  ensign: "Ensign",
  "team ensign": "Ensign",
  shadow: "Shadow",
  "shadow racing": "Shadow",
  "shadow racing cars": "Shadow",
  // 2005-2009 Historical Teams
  bar: "BAR",
  "bar honda": "BAR",
  "british american racing": "BAR",
  "lucky strike bar honda": "BAR",
  "lucky strike bar": "BAR",
  "sauber clássica": "Sauber Clássica",
  "sauber classica": "Sauber Clássica",
  "sauber petronas": "Sauber",
  "red bull sauber petronas": "Sauber",
  arrows: "Arrows",
  "orange arrows": "Orange Arrows",
  "arrows grand prix": "Arrows",
  "arrows grand prix international": "Arrows",
  footwork: "Footwork",
  "footwork arrows": "Footwork",
  "arrows footwork": "Footwork",
  "footwork grand prix": "Footwork",
  "footwork grand prix international": "Footwork",
  prost: "Prost",
  "prost grand prix": "Prost",
  "prost grand prix acer": "Prost",
  "prost acer": "Prost",
  "prost grand prix yahoo!": "Prost",
  "prost yahoo": "Prost",
  "prost grand prix formula one team": "Prost 1997",
  benetton: "Benetton",
  "benetton formula": "Benetton",
  "benetton formula 1": "Benetton",
  "benetton formula mild seven": "Benetton",
  "benetton mild seven": "Benetton",
  "benetton formula united colors": "Benetton United",
  "benetton formula united colors of benetton": "Benetton United",
  jordan: "Jordan",
  "jordan grand prix": "Jordan",
  minardi: "Minardi",
  "scuderia minardi": "Minardi",
  mf1: "MF1",
  "mf1 racing": "MF1",
  midland: "Spyker MF1",
  "midland f1": "Spyker MF1",
  "midland f1 racing": "Spyker MF1",
  "spyker mf1": "Spyker MF1",
  "spyker mf1 racing": "Spyker MF1",
  spyker: "Spyker",
  "spyker f1": "Spyker",
  "spyker f1 team": "Spyker",
  brawn: "Brawn",
  "brawn gp": "Brawn",
  "brawn gp f1 team": "Brawn",
  "brawn gp formula one team": "Brawn",
  toyota: "Toyota",
  "toyota racing": "Toyota",
  "panasonic toyota racing": "Toyota",
  "panasonic toyota": "Toyota",
  honda: "Honda",
  "honda racing": "Honda",
  "honda racing f1 team": "Honda",
  "honda f1": "Honda",
  "honda f1 team": "Honda",
  "super aguri": "Super Aguri",
  "super aguri f1": "Super Aguri",
  "super aguri f1 team": "Super Aguri",

  // 1990-1998 Constructors
  tyrrell: "Tyrrell",
  "tyrrell racing": "Tyrrell",
  "tyrrell racing organisation": "Tyrrell",
  "tyrrell candy braun": "Tyrrell Candy Braun",
  "tyrrell mild seven": "Tyrrell",
  ligier: "Ligier",
  "equipe ligier": "Ligier",
  "ligier gitanes": "Ligier Gitanes",
  "ligier gitanes blondes": "Ligier Gitanes Blondes",
  "ligier f1 team gitanes": "Ligier Gitanes",
  "ligier f1 gauloises": "Ligier",
  forti: "Forti",
  "forti corse": "Forti",
  pacific: "Pacific",
  "pacific grand prix": "Pacific",
  "pacific racing": "Pacific",
  simtek: "Simtek",
  "simtek grand prix": "Simtek",
  "mtv simtek ford": "Simtek",
  "leyton house": "Leyton House",
  "leyton house racing": "Leyton House",
  "leyton house formula one racing team": "Leyton House",
  marchese: "Marchese",
  "behra-porsche": "Behra-Porsche",
  "behra porsche": "Behra-Porsche",
  "brm-ford": "BRM-Ford",
  adams: "Adams",
  afm: "AFM",
  "alex von falkenhausen": "AFM",
  "alex von falkenhausen motorenbau": "AFM",
  schroeder: "Schroeder",
  "schroeder special": "Schroeder",
  turner: "Turner",
  "turner special": "Turner",
  langley: "Langley",
  milano: "Milano",
  "scuderia milano": "Milano",
  olson: "Olson",
  rae: "Rae",
  snowberger: "Snowberger",
  wetteroth: "Wetteroth",
  connaught: "Connaught",
  "connaught engineering": "Connaught",
  dunn: "Dunn",
  elder: "Elder",
  moore: "Moore",
  sutton: "Sutton",
  "tec-mec": "Tec-Mec",
  tecmec: "Tec-Mec",
  gordini: "Gordini",
  bugatti: "Bugatti",
  stevens: "Stevens",
  lancia: "Lancia",
  "arzani-volpini": "Arzani-Volpini",
  pankratz: "Pankratz",
  pawl: "Pawl",
  bromme: "Bromme",
  hwm: "HWM",
  klenk: "Klenk",
  nichels: "Nichels",
  bmw: "BMW",
  emw: "EMW",
  osca: "OSCA",
  "cooper-osca": "OSCA",
  simca: "Simca",
  "simca-gordini": "Simca",
  veritas: "Veritas",
  "frazer nash": "Frazer Nash",
  "frazer-nash": "Frazer Nash",
  alta: "Alta",
  "aston butterworth": "Aston Butterworth",
  "aston-butterworth": "Aston Butterworth",
  deidt: "Deidt",
  era: "ERA",
  sherman: "Sherman",
  "talbot-lago": "Talbot-Lago",
  "talbot lago": "Talbot-Lago",
  talbot: "Talbot-Lago",
  hall: "Hall",
  lds: "LDS",
  "lds-climax": "LDS-Climax",
  "lds climax": "LDS-Climax",
  "lds-alfa romeo": "LDS-Alfa Romeo",
  protos: "Protos",
  shannon: "Shannon",
  re: "RE",
  brp: "BRP",
  "british racing partnership": "BRP",
  derrington: "Derrington",
  "derrington-francis": "Derrington",
  scirocco: "Scirocco",
  "scirocco-powell": "Scirocco",
  gilby: "Gilby",
  "gilby engineering": "Gilby",
  stebro: "Stebro",
  enb: "ENB",
  "ecurie nationale belge": "ENB",
  emeryson: "Emeryson",
  "de tomaso-osca": "De Tomaso-Osca",
  "de tomaso osca": "De Tomaso-Osca",
  ferguson: "Ferguson",
  "ferguson research": "Ferguson",
  jbw: "JBW",
  mbm: "MBM",
  watson: "Watson",
  epperly: "Epperly",
  phillips: "Phillips",
  lesovsky: "Lesovsky",
  trevis: "Trevis",
  christensen: "Christensen",
  ewing: "Ewing",
  "kurtis kraft": "Kurtis Kraft",
  "kurtis-kraft": "Kurtis Kraft",
  kurtis: "Kurtis Kraft",
  kuzma: "Kuzma",
  meskowski: "Meskowski",
  scarab: "Scarab",
  merzario: "Merzario",
  "team merzario": "Merzario",
  rebaque: "Rebaque",
  "team rebaque": "Rebaque",
  martini: "Martini",
  "automobiles martini": "Martini",
  boro: "Boro",
  kojima: "Kojima",
  "kojima engineering": "Kojima",
  lec: "LEC",
  "lec refrigeration": "LEC",
  "lec refrigeration racing": "LEC",
  parnelli: "Parnelli",
  "vel's parnelli jones": "Parnelli",
  "vel's parnelli jones racing": "Parnelli",
  hill: "Hill",
  "embassy hill": "Hill",
  lyncar: "Lyncar",
  maki: "Maki",
  "maki engineering": "Maki",
  "iso marlboro": "Iso Marlboro",
  "iso-marlboro": "Iso Marlboro",
  amon: "Amon",
  "chris amon racing": "Amon",
  token: "Token",
  "token racing": "Token",
  trojan: "Trojan",
  "trojan-tauranac": "Trojan",
  "trojan-tauranac racing": "Trojan",
  tecno: "Tecno",
  politoys: "Politoys",
  connew: "Connew",
  bellasi: "Bellasi",
  "de tomaso": "De Tomaso",
  "detomaso": "De Tomaso",
  "de tomaso-alfa romeo": "De Tomaso",
  fondmetal: "Fondmetal",
  "fondmetal corse": "Fondmetal",
  "fondmetal f1": "Fondmetal",
  lambo: "Lambo",
  "modena team": "Lambo",
  "modena team lambo": "Lambo",
  modena: "Lambo",
  "andrea moda": "Andrea Moda",
  "andrea moda formula": "Andrea Moda",
  "maserati": "Maserati",
  "officine alfieri maserati": "Maserati",
  "vanwall": "Vanwall",
}

/**
 * Emblemas Históricos Homologados com Alfa Real — Exclusivo Temporada 1950 (14 Construtores)
 * Fonte primária: Acervo histórico autenticado e homologado da galeria Além da Pista.
 * Respeita a identidade de época sem anacronismo e sem fundos opacos artificiais.
 */
export const HISTORICAL_HOMOLOGATED_LOGOS: Record<number, Record<string, TeamLogoAsset>> = {
  1950: {
    "alfa romeo": { url: "/teams/historical/1950_alfa_romeo.png", color: "#990000", className: "object-contain p-0.5 filter-none" },
    "alfa romeo s.p.a.": { url: "/teams/historical/1950_alfa_romeo.png", color: "#990000", className: "object-contain p-0.5 filter-none" },
    "alfa": { url: "/teams/historical/1950_alfa_romeo.png", color: "#990000", className: "object-contain p-0.5 filter-none" },
    "ferrari": { url: "/teams/historical/1950_ferrari.png", color: "#CE2B37", className: "object-contain p-0.5 filter-none" },
    "scuderia ferrari": { url: "/teams/historical/1950_ferrari.png", color: "#CE2B37", className: "object-contain p-0.5 filter-none" },
    "maserati": { url: "/teams/historical/1950_maserati.png", color: "#0C2340", className: "object-contain p-0.5 filter-none" },
    "officine alfieri maserati": { url: "/teams/historical/1950_maserati.png", color: "#0C2340", className: "object-contain p-0.5 filter-none" },
    "talbot-lago": { url: "/teams/historical/1950_talbot_lago.png", color: "#4A708B", className: "object-contain p-0.5 filter-none" },
    "talbot lago": { url: "/teams/historical/1950_talbot_lago.png", color: "#4A708B", className: "object-contain p-0.5 filter-none" },
    "talbot": { url: "/teams/historical/1950_talbot_lago.png", color: "#4A708B", className: "object-contain p-0.5 filter-none" },
    "cooper": { url: "/teams/historical/1950_cooper.png", color: "#004225", className: "object-contain p-0.5 filter-none" },
    "cooper car company": { url: "/teams/historical/1950_cooper.png", color: "#004225", className: "object-contain p-0.5 filter-none" },
    "simca-gordini": { url: "/teams/historical/1950_simca_gordini.png", color: "#002B7F", className: "object-contain p-0.5 filter-none" },
    "simca gordini": { url: "/teams/historical/1950_simca_gordini.png", color: "#002B7F", className: "object-contain p-0.5 filter-none" },
    "equipe gordini": { url: "/teams/historical/1950_simca_gordini.png", color: "#002B7F", className: "object-contain p-0.5 filter-none" },
    "gordini": { url: "/teams/historical/1950_simca_gordini.png", color: "#002B7F", className: "object-contain p-0.5 filter-none" },
    "simca": { url: "/teams/historical/1950_simca_gordini.png", color: "#002B7F", className: "object-contain p-0.5 filter-none" },
    "era": { url: "/teams/historical/1950_era.png", color: "#003366", className: "object-contain p-0.5 filter-none" },
    "english racing automobiles": { url: "/teams/historical/1950_era.png", color: "#003366", className: "object-contain p-0.5 filter-none" },
    "alta": { url: "/teams/historical/1950_alta.png", color: "#1B4D3E", className: "object-contain p-0.5 filter-none" },
    "alta car and engineering company": { url: "/teams/historical/1950_alta.png", color: "#1B4D3E", className: "object-contain p-0.5 filter-none" },
    "milano": { url: "/teams/historical/1950_milano.png", color: "#7A0019", className: "object-contain p-0.5 filter-none" },
    "scuderia milano": { url: "/teams/historical/1950_milano.png", color: "#7A0019", className: "object-contain p-0.5 filter-none" },
    "scuderia ambrosiana": { url: "/teams/historical/1950_scuderia_ambrosiana.png", color: "#003366", className: "object-contain p-0.5 filter-none" },
    "ambrosiana": { url: "/teams/historical/1950_scuderia_ambrosiana.png", color: "#003366", className: "object-contain p-0.5 filter-none" },
    "écurie belge": { url: "/teams/historical/1950_ecurie_belge.png", color: "#E5B200", className: "object-contain p-0.5 filter-none" },
    "ecurie belge": { url: "/teams/historical/1950_ecurie_belge.png", color: "#E5B200", className: "object-contain p-0.5 filter-none" },
    "écurie rosier": { url: "/teams/historical/1950_ecurie_rosier.png", color: "#4A708B", className: "object-contain p-0.5 filter-none" },
    "ecurie rosier": { url: "/teams/historical/1950_ecurie_rosier.png", color: "#4A708B", className: "object-contain p-0.5 filter-none" },
    "écurie lutetia": { url: "/teams/historical/1950_ecurie_lutetia.png", color: "#1C3F6E", className: "object-contain p-0.5 filter-none" },
    "ecurie lutetia": { url: "/teams/historical/1950_ecurie_lutetia.png", color: "#1C3F6E", className: "object-contain p-0.5 filter-none" },
    "scuderia achille varzi": { url: "/teams/historical/1950_scuderia_achille_varzi.png", color: "#0A2540", className: "object-contain p-0.5 filter-none" },
    "achille varzi": { url: "/teams/historical/1950_scuderia_achille_varzi.png", color: "#0A2540", className: "object-contain p-0.5 filter-none" },
  }
}

export function getHistoricalSeasonLogo(name: string, season: number): TeamLogoAsset | null {
  const seasonMap = HISTORICAL_HOMOLOGATED_LOGOS[season]
  if (!seasonMap) return null
  const key = name.trim().toLowerCase()
  if (seasonMap[key]) return seasonMap[key]
  for (const [pattern, asset] of Object.entries(seasonMap)) {
    if (key === pattern || key.includes(pattern) || pattern.includes(key)) {
      return asset
    }
  }
  return null
}

type F2F3Series = "f2" | "f3"

const activeF2F3SeasonBySeries: Partial<Record<F2F3Series, number>> = {}
const dynamicF2F3TeamLogos: Partial<Record<F2F3Series, Record<string, TeamLogoAsset>>> = {}
const dynamicF2F3SeasonBySeries: Partial<Record<F2F3Series, number>> = {}

function isValidSeasonNumber(season: unknown): season is number {
  return typeof season === "number" && Number.isFinite(season) && season >= 1950 && season <= 2100
}

export function setF2F3ActiveSeason(
  series: F2F3Series,
  season: number | null | undefined,
): void {
  if (isValidSeasonNumber(season)) {
    activeF2F3SeasonBySeries[series] = season
    if (dynamicF2F3SeasonBySeries[series] !== season) {
      delete dynamicF2F3TeamLogos[series]
      delete dynamicF2F3SeasonBySeries[series]
    }
  } else {
    delete activeF2F3SeasonBySeries[series]
    delete dynamicF2F3TeamLogos[series]
    delete dynamicF2F3SeasonBySeries[series]
  }
}

export function getF2F3ActiveSeason(series: F2F3Series): number | null {
  return activeF2F3SeasonBySeries[series] ?? null
}

export function resetF2F3ActiveSeasons(): void {
  delete activeF2F3SeasonBySeries.f2
  delete activeF2F3SeasonBySeries.f3
  delete dynamicF2F3TeamLogos.f2
  delete dynamicF2F3TeamLogos.f3
  delete dynamicF2F3SeasonBySeries.f2
  delete dynamicF2F3SeasonBySeries.f3
}

export function registerF2F3RosterTeams(
  series: F2F3Series,
  season: number | null | undefined,
  teams: Array<{
    name?: string | null
    logo_url?: string | null
    color?: string | null
    color_hex?: string | null
  }>,
): void {
  if (!isValidSeasonNumber(season)) return
  setF2F3ActiveSeason(series, season)

  const map: Record<string, TeamLogoAsset> = {}
  const staticCatalog = series === "f2" ? F2_CURRENT_ROSTER_LOGOS : F3_CURRENT_ROSTER_LOGOS

  for (const team of teams) {
    const rawName = team.name?.trim()
    if (!rawName) continue
    const canonical = F2_F3_TEAM_ALIASES[rawName.toLowerCase()] || rawName
    const logoUrl =
      typeof team.logo_url === "string" && team.logo_url.trim().length > 0
        ? team.logo_url.trim()
        : null
    const color =
      (typeof team.color === "string" && team.color.trim()) ||
      (typeof team.color_hex === "string" && team.color_hex.trim()) ||
      staticCatalog[canonical]?.color ||
      staticCatalog[rawName]?.color

    if (logoUrl) {
      map[canonical] = { url: logoUrl, color }
    } else if (season === 2026 && (staticCatalog[canonical] ?? staticCatalog[rawName])) {
      const base = staticCatalog[canonical] ?? staticCatalog[rawName]
      map[canonical] = color ? { ...base, color } : base
    }
  }

  if (Object.keys(map).length > 0) {
    dynamicF2F3TeamLogos[series] = map
    dynamicF2F3SeasonBySeries[series] = season
  } else {
    delete dynamicF2F3TeamLogos[series]
    delete dynamicF2F3SeasonBySeries[series]
  }
}

const F2_F3_TEAM_ALIASES: Record<string, string> = {
  prema: "PREMA Racing",
  "prema racing": "PREMA Racing",
  trident: "TRIDENT",
  "trident motorsport": "TRIDENT",
  campos: "Campos Racing",
  "campos racing": "Campos Racing",
  rodin: "Rodin Motorsport",
  "rodin motorsport": "Rodin Motorsport",
  mp: "MP Motorsport",
  "mp motorsport": "MP Motorsport",
  dams: "DAMS Lucas Oil",
  "dams lucas oil": "DAMS Lucas Oil",
  art: "ART Grand Prix",
  "art grand prix": "ART Grand Prix",
  hitech: "Hitech Pulse-Eight",
  "hitech pulse-eight": "Hitech Pulse-Eight",
  "hitech grand prix": "Hitech Pulse-Eight",
  "hitech tgr": "Hitech Pulse-Eight",
  "van amersfoort": "Van Amersfoort Racing",
  "van amersfoort racing": "Van Amersfoort Racing",
  invicta: "Invicta Racing",
  "invicta racing": "Invicta Racing",
  aix: "AIX Racing",
  "aix racing": "AIX Racing",
}

const F2_CURRENT_ROSTER_LOGOS: Record<string, TeamLogoAsset> = {
  "Campos Racing": {
    url: "https://res.cloudinary.com/prod-f2f3/d_common:f2:fallback.webp/c_lfill,w_96/q_auto/v1770000000/common/f2/2026/camposracing/2026camposracinglogowhite.svg",
    color: "#F58220",
  },
  "Invicta Racing": {
    url: "https://res.cloudinary.com/prod-f2f3/d_common:f2:fallback.webp/c_lfill,w_96/q_auto/v1770000000/common/f2/2026/invictaracing/2026invictaracinglogowhite.svg",
    color: "#FFD700",
  },
  "Rodin Motorsport": {
    url: "https://res.cloudinary.com/prod-f2f3/d_common:f2:fallback.webp/c_lfill,w_96/q_auto/v1770000000/common/f2/2026/rodinmotorsport/2026rodinmotorsportlogowhite.svg",
    color: "#111111",
  },
  "MP Motorsport": {
    url: "https://res.cloudinary.com/prod-f2f3/d_common:f2:fallback.webp/c_lfill,w_96/q_auto/v1770000000/common/f2/2026/mpmotorsport/2026mpmotorsportlogowhite.svg",
    color: "#F37320",
  },
  "DAMS Lucas Oil": {
    url: "https://res.cloudinary.com/prod-f2f3/d_common:f2:fallback.webp/c_lfill,w_96/q_auto/v1770000000/common/f2/2026/damslucasoil/2026damslucasoillogowhite.svg",
    color: "#00A0E3",
  },
  "ART Grand Prix": {
    url: "https://res.cloudinary.com/prod-f2f3/d_common:f2:fallback.webp/c_lfill,w_96/q_auto/v1770000000/common/f2/2026/artgrandprix/2026artgrandprixlogowhite.svg",
    color: "#111111",
  },
  TRIDENT: {
    url: "https://res.cloudinary.com/prod-f2f3/d_common:f2:fallback.webp/c_lfill,w_96/q_auto/v1770000000/common/f2/2026/trident/2026tridentlogowhite.svg",
    color: "#0033A0",
  },
  "Hitech Pulse-Eight": {
    url: "https://res.cloudinary.com/prod-f2f3/d_common:f2:fallback.webp/c_lfill,w_96/q_auto/v1770000000/common/f2/2026/hitech/2026hitechlogowhite.svg",
    color: "#1E1E1E",
  },
  "Van Amersfoort Racing": {
    url: "https://res.cloudinary.com/prod-f2f3/d_common:f2:fallback.webp/c_lfill,w_96/q_auto/v1770000000/common/f2/2026/vanamersfoortracing/2026vanamersfoortracinglogowhite.svg",
    color: "#F58220",
  },
  "PREMA Racing": {
    url: "https://res.cloudinary.com/prod-f2f3/d_common:f2:fallback.webp/c_lfill,w_96/q_auto/v1770000000/common/f2/2026/premaracing/2026premaracinglogowhite.svg",
    color: "#E30613",
  },
  "AIX Racing": {
    url: "https://res.cloudinary.com/prod-f2f3/d_common:f2:fallback.webp/c_lfill,w_96/q_auto/v1770000000/common/f2/2026/aixracing/2026aixracinglogowhite.svg",
    color: "#C4D600",
  },
}

const F3_CURRENT_ROSTER_LOGOS: Record<string, TeamLogoAsset> = {
  "Campos Racing": F2_CURRENT_ROSTER_LOGOS["Campos Racing"],
  "Rodin Motorsport": F2_CURRENT_ROSTER_LOGOS["Rodin Motorsport"],
  "MP Motorsport": F2_CURRENT_ROSTER_LOGOS["MP Motorsport"],
  "DAMS Lucas Oil": F2_CURRENT_ROSTER_LOGOS["DAMS Lucas Oil"],
  "ART Grand Prix": F2_CURRENT_ROSTER_LOGOS["ART Grand Prix"],
  TRIDENT: F2_CURRENT_ROSTER_LOGOS.TRIDENT,
  "Hitech Pulse-Eight": F2_CURRENT_ROSTER_LOGOS["Hitech Pulse-Eight"],
  "Van Amersfoort Racing": F2_CURRENT_ROSTER_LOGOS["Van Amersfoort Racing"],
  "PREMA Racing": F2_CURRENT_ROSTER_LOGOS["PREMA Racing"],
  "AIX Racing": F2_CURRENT_ROSTER_LOGOS["AIX Racing"],
}

function resolveF2F3TeamLogo(
  name: string,
  series: F2F3Series,
  season?: number,
): TeamLogoAsset | null {
  const activeSeason = activeF2F3SeasonBySeries[series]
  if (!isValidSeasonNumber(activeSeason)) {
    return null
  }
  if (season !== undefined && season !== null && !Number.isNaN(season) && season !== activeSeason) {
    return null
  }

  const trimmed = name.trim()
  const canonical = F2_F3_TEAM_ALIASES[trimmed.toLowerCase()] || trimmed
  const dynamicCatalog =
    dynamicF2F3SeasonBySeries[series] === activeSeason ? dynamicF2F3TeamLogos[series] : undefined
  if (dynamicCatalog) {
    return dynamicCatalog[canonical] ?? dynamicCatalog[trimmed] ?? null
  }

  // O catálogo estático F2/F3 contém apenas URLs verificadas da temporada 2026;
  // para outras temporadas, exige confirmação explícita via roster do backend.
  if (activeSeason !== 2026) {
    return null
  }

  const staticCatalog = series === "f2" ? F2_CURRENT_ROSTER_LOGOS : F3_CURRENT_ROSTER_LOGOS
  return staticCatalog[canonical] ?? staticCatalog[trimmed] ?? null
}

function normalizeSeriesCategory(series?: string): SeriesCategory {
  const norm = (series ?? "").trim().toLowerCase()
  if (norm === "f2" || norm === "f3") return norm
  return "f1"
}

export function teamLogo(
  name: string,
  season?: number,
  series: SeriesCategory | string = "f1",
): TeamLogoAsset | null {
  if (!name) return null

  const normalizedSeries = normalizeSeriesCategory(series)
  if (normalizedSeries === "f2" || normalizedSeries === "f3") {
    return resolveF2F3TeamLogo(name, normalizedSeries, season)
  }

  // Homologação dos 14 emblemas históricos autênticos exclusivamente para a temporada 1950
  if (season !== undefined && season !== null && season === 1950) {
    const historical = getHistoricalSeasonLogo(name, 1950)
    if (historical) {
      return historical
    }
  }

  // OP-08.04: Resolução histórica assistida para contextos com temporada confiável
  if (season !== undefined && season !== null && !isNaN(season)) {
    const canonicalId = mapNameToTeamId(name, season)
    if (canonicalId) {
      const resolved = resolveTeamLogo(canonicalId, season)
      if (resolved.status === 'FOUND' && resolved.assetPath) {
        return {
          url: resolved.assetPath,
          color: getTeamBrandColor(canonicalId),
          className: "object-contain p-0.5 filter-none",
        }
      }
      // Se for lacuna histórica, fora do intervalo, extinta ou quarentena:
      // Retorna null de forma defensiva para que a UI renderize o badge com iniciais
      if (
        resolved.status === 'HISTORICAL_GAP' ||
        resolved.status === 'BEFORE_ORIGIN' ||
        resolved.status === 'AFTER_DECEASE' ||
        resolved.status === 'QUARANTINED_OR_INVALID'
      ) {
        return null
      }
    }
  }
  const canonical = TEAM_ALIASES[name.trim().toLowerCase()] || name

  // Mercedes-AMG Petronas F1 Team High-Res Vector Branding (2010-2026)
  if (
    !(season && (season === 1954 || season === 1955)) &&
    (
      canonical === "Mercedes" ||
      canonical === "Mercedes-AMG Petronas" ||
      canonical === "Mercedes-AMG Petronas F1 Team" ||
      name.toLowerCase().includes("mercedes")
    )
  ) {
    return {
      url: "/teams/mercedes_amg_petronas.svg",
      color: "#0A141A",
      className: "object-contain p-0.5 filter-none",
    }
  }

  // Red Bull Racing (2005-2026) High-Res Official Vector Branding
  if (
    canonical === "Red Bull" ||
    canonical === "Red Bull Racing" ||
    canonical === "Oracle Red Bull Racing" ||
    canonical === "Aston Martin Red Bull Racing" ||
    name.toLowerCase().includes("red bull")
  ) {
    if (season && season >= 2022) {
      return {
        url: "/teams/oracle_red_bull_racing.svg",
        color: "#041E42",
        className: "object-contain p-0.5 filter-none",
      }
    }
    if (season && season >= 2018 && season <= 2021) {
      return {
        url: "/teams/aston_martin_red_bull_racing.svg",
        color: "#001A30",
        className: "object-contain p-0.5 filter-none",
      }
    }
    if (season && season >= 2005 && season <= 2017) {
      return {
        url: "/teams/red_bull_racing_classic.svg",
        color: "#001A30",
        className: "object-contain p-0.5 filter-none",
      }
    }
    return {
      url: "/teams/oracle_red_bull_racing.svg",
      color: "#041E42",
      className: "object-contain p-0.5 filter-none",
    }
  }

  // Racing Bulls / Visa Cash App RB (2024-2026) High-Res Official Vector Branding
  if (
    canonical === "Racing Bulls" ||
    canonical === "RB" ||
    canonical === "Visa Cash App RB" ||
    canonical === "Visa Cash App RB Formula One Team" ||
    name.toLowerCase().includes("racing bulls") ||
    name.toLowerCase().includes("visa cash app") ||
    name.toLowerCase().includes("cash app rb") ||
    name.trim().toLowerCase() === "rb"
  ) {
    return {
      url: "/teams/racing_bulls.svg",
      color: "#0D1B3E",
      className: "object-contain p-0.5 filter-none",
    }
  }

  // Special high-res branding for Rich Energy Haas, Haas F1 Team, and Sauber
  if (
    (season === 2019 && (name.toLowerCase().includes("haas") || canonical === "Haas")) ||
    name.toLowerCase().includes("rich energy") ||
    canonical === "Rich Energy Haas F1 Team"
  ) {
    return {
      url: "/teams/rich_energy_haas.svg",
      color: "#000000",
      className: "object-contain p-0.5 filter-none",
    }
  }

  if (name.toLowerCase().includes("haas") || canonical === "Haas" || canonical === "Haas F1 Team") {
    if (season === 2021) {
      return {
        url: "/teams/uralkali_haas.svg",
        color: "#FFFFFF",
        className: "object-contain p-0.5 filter-none",
      }
    }
    if (season && season >= 2023) {
      return {
        url: "/teams/moneygram_haas.svg",
        color: "#FFFFFF",
        className: "object-contain p-0.5 filter-none",
      }
    }
    return {
      url: "/teams/haas_f1_team.svg",
      color: "#FFFFFF",
      className: "object-contain p-0.5 filter-none",
    }
  }

  if (name.toLowerCase().includes("sauber") || canonical === "Sauber" || canonical === "Kick Sauber" || canonical === "BMW Sauber") {
    if (season && season >= 2006 && season <= 2009) {
      return {
        url: "/teams/bmw_sauber.svg",
        color: "#001830",
        className: "object-contain p-0.5 filter-none",
      }
    }
    if (season && season >= 2024) {
      return {
        url: "/teams/kicksauber.svg",
        color: "#52E252",
        className: "object-contain p-0.5 brightness-100 filter-none",
      }
    }
    return {
      url: "/teams/sauber.svg",
      color: "#FFFFFF",
      className: "object-contain p-0.5 filter-none",
    }
  }

  // Specific historical exceptions for 2010-2014 distinct identities
  if ((season === 2012 || season === 2013 || season === 2014) && (canonical === "Caterham" || canonical === "Caterham F1 Team" || name.toLowerCase().includes("caterham"))) {
    return { url: "/teams/caterham.svg", color: "#003D1B", className: "object-contain p-0.5 filter-none" }
  }
  if ((season === 2012 || season === 2013 || season === 2014) && (canonical === "Marussia" || canonical === "Marussia F1 Team" || name.toLowerCase().includes("marussia"))) {
    return { url: "/teams/marussia.svg", color: "#FFFFFF", className: "object-contain p-0.5 filter-none" }
  }
  if (season === 2010 && (canonical === "HRT" || name.toLowerCase().includes("hispania"))) {
    return { url: "/teams/hispania.svg", color: "#E10600", className: "object-contain p-0.5" }
  }
  if ((season === 2010 || season === 2011) && (canonical === "Lotus" || canonical === "Team Lotus")) {
    return { url: "/teams/teamlotus.svg", color: "#004225", className: "object-contain" }
  }
  if (season === 2011 && (canonical === "Virgin" || canonical === "Marussia Virgin" || name.toLowerCase().includes("virgin"))) {
    return { url: "/teams/marussia_virgin.svg", color: "#FFFFFF", className: "object-contain p-0.5 filter-none" }
  }
  if (season === 2010 && (canonical === "Virgin" || canonical === "Virgin Racing" || name.toLowerCase().includes("virgin"))) {
    return { url: "/teams/virgin.svg", color: "#FFFFFF", className: "object-contain p-0.5 filter-none" }
  }
  if (season && season <= 2005 && (canonical === "Kick Sauber" || canonical === "Sauber" || canonical === "Sauber Clássica" || name.toLowerCase().includes("sauber"))) {
    return { url: "/teams/sauber_classic.svg", color: "#001D38", className: "object-contain p-0.5 filter-none" }
  }
  if (season && season >= 1980 && season <= 1992 && (canonical === "Tyrrell" || name.toLowerCase().includes("tyrrell"))) {
    return { url: "/teams/tyrrell_candy_braun.svg", color: "#00142A", className: "object-contain p-0.5 filter-none" }
  }
  if (season && season < 1980 && (canonical === "Tyrrell" || name.toLowerCase().includes("tyrrell"))) {
    return { url: "/teams/tyrrell.svg", color: "#002B7F", className: "object-contain p-0.5 filter-none" }
  }
  // Arrows and Footwork Era Overrides
  if (canonical === "Orange Arrows" || (season && season >= 2000 && season <= 2002 && name.toLowerCase().includes("arrows"))) {
    return { url: "/teams/orange_arrows.svg", color: "#FF6600", className: "object-contain p-0.5 filter-none" }
  }
  if (canonical === "Footwork" || canonical === "Arrows Footwork" || canonical === "Footwork Arrows" || (season && season >= 1991 && season <= 1996 && name.toLowerCase().includes("arrows"))) {
    return { url: "/teams/footwork_arrows.svg", color: "#FFFFFF", className: "object-contain p-0.5 filter-none" }
  }
  if (season && season >= 1997 && season <= 1999 && (canonical === "Arrows" || name.toLowerCase().includes("arrows"))) {
    return { url: "/teams/arrows.svg", color: "#FF6600", className: "object-contain p-0.5 filter-none" }
  }
  if (season && season >= 1978 && season <= 1990 && (canonical === "Arrows" || name.toLowerCase().includes("arrows"))) {
    return { url: "/teams/arrows_classic.svg", color: "#FF6600", className: "object-contain p-0.5 filter-none" }
  }

  // Jordan Grand Prix Era Overrides
  if (canonical === "Jordan" || canonical === "Jordan Grand Prix" || name.toLowerCase().includes("jordan")) {
    if (season === 1997 || name.toLowerCase().includes("bitten hisses")) {
      return { url: "/teams/jordan_bitten_hisses.svg", color: "#FFDE00", className: "object-contain p-0.5 filter-none" }
    }
    if ((season && season >= 1998 && season <= 2000) || name.toLowerCase().includes("buzzin hornets")) {
      return { url: "/teams/jordan_buzzin_hornets.svg", color: "#FFDE00", className: "object-contain p-0.5 filter-none" }
    }
    return { url: "/teams/jordan.svg", color: "#FFDE00", className: "object-contain p-0.5 filter-none" }
  }

  // Minardi Era Overrides
  if (canonical === "Minardi" || canonical === "Minardi F1 Team" || canonical === "Minardi European" || canonical === "European Minardi" || name.toLowerCase().includes("minardi")) {
    if ((season && season >= 2001) || name.toLowerCase().includes("european")) {
      return { url: "/teams/minardi_european.svg", color: "#0A0D12", className: "object-contain p-0.5 filter-none" }
    }
    return { url: "/teams/minardi.svg", color: "#0A0D12", className: "object-contain p-0.5 filter-none" }
  }

  // BAR Honda Era Overrides
  if (canonical === "BAR" || canonical === "BAR Honda" || canonical === "Lucky Strike BAR Honda" || canonical === "British American Racing" || name.toLowerCase().includes("bar")) {
    return { url: "/teams/bar.svg", color: "#FFFFFF", className: "object-contain p-0.5 filter-none" }
  }

  // Benetton Era Overrides
  if (
    canonical === "Benetton" ||
    canonical === "Benetton Formula" ||
    canonical === "Benetton United" ||
    canonical === "Benetton Formula Mild Seven" ||
    canonical === "Benetton Formula United Colors" ||
    canonical === "Benetton Formula United Colors of Benetton" ||
    name.toLowerCase().includes("benetton")
  ) {
    if ((season && season >= 1994) || name.toLowerCase().includes("mild seven")) {
      return { url: "/teams/benetton_mild_seven.svg", color: "#008BE3", className: "object-contain p-0.5 filter-none" }
    }
    return { url: "/teams/benetton_united.svg", color: "#007A3E", className: "object-contain p-0.5 filter-none" }
  }

  // Toyota Racing Era Overrides
  if (canonical === "Toyota" || canonical === "Toyota Racing" || canonical === "Panasonic Toyota Racing" || name.toLowerCase().includes("toyota")) {
    return { url: "/teams/panasonic_toyota.svg", color: "#FFFFFF", className: "object-contain p-0.5 filter-none" }
  }

  // Spyker & MF1 Era Overrides
  if (canonical === "Spyker" || canonical === "Spyker F1" || canonical === "Spyker F1 Team" || name.toLowerCase().includes("spyker")) {
    if (season === 2006 || name.toLowerCase().includes("mf1")) {
      return { url: "/teams/spykermf1.svg", color: "#FF7A00", className: "object-contain p-0.5 filter-none" }
    }
    return { url: "/teams/spyker_f1.svg", color: "#FF7A00", className: "object-contain p-0.5 filter-none" }
  }
  if (canonical === "MF1" || canonical === "MF1 Racing" || canonical === "Midland" || name.toLowerCase().includes("mf1") || name.toLowerCase().includes("midland")) {
    return { url: "/teams/mf1_racing.svg", color: "#0A0D12", className: "object-contain p-0.5 filter-none" }
  }

  // Prost Grand Prix Era Overrides
  if (canonical === "Prost" || canonical === "Prost Grand Prix" || canonical === "Prost Grand Prix Acer" || name.toLowerCase().includes("prost")) {
    if (season === 2001 || name.toLowerCase().includes("acer")) {
      return { url: "/teams/prost_acer.svg", color: "#002060", className: "object-contain p-0.5 filter-none" }
    }
    return { url: "/teams/prost.svg", color: "#002060", className: "object-contain p-0.5 filter-none" }
  }
  // 1966-1984 Classic Era High-Res Branding
  if (season && season >= 1966 && season <= 1984 && (canonical === "McLaren" || name.toLowerCase().includes("mclaren"))) {
    return { url: "/teams/mclaren_classic.svg", color: "#FF1801", className: "object-contain p-0.5 filter-none" }
  }
  if (season && season >= 1950 && season <= 1984 && (canonical === "Ferrari" || name.toLowerCase().includes("ferrari"))) {
    return { url: "/teams/ferrari_classic.svg", color: "#CE2B37", className: "object-contain p-0.5 filter-none" }
  }
  if (season && (season === 1954 || season === 1955) && (canonical === "Mercedes" || name.toLowerCase().includes("mercedes"))) {
    return { url: "/teams/historical/1954_mercedes.png", color: "#0A141A", className: "object-contain p-0.5 filter-none" }
  }
  if (canonical === "Maserati" || canonical === "Officine Alfieri Maserati" || name.toLowerCase().includes("maserati")) {
    return { url: "/classic/maserati.svg", color: "#0A1832", className: "object-contain p-0.5 filter-none" }
  }
  if (season && season <= 1985 && (canonical === "Alfa Romeo" || name.toLowerCase().includes("alfa romeo"))) {
    return { url: "/teams/alfaromeo.svg", color: "#900000", className: "object-contain p-0.5 filter-none" }
  }
  if (canonical === "Cooper" || canonical === "Cooper Car Company" || name.toLowerCase().includes("cooper")) {
    return { url: "/classic/cooper.svg", color: "#002D15", className: "object-contain p-0.5 filter-none" }
  }
  if (canonical === "Eagle" || canonical === "Anglo American Racers" || name.toLowerCase().includes("eagle")) {
    return { url: "/classic/eagle.svg", color: "#0A152E", className: "object-contain p-0.5 filter-none" }
  }
  if (canonical === "Porsche" || name.toLowerCase().includes("porsche")) {
    return { url: "/classic/porsche.svg", color: "#141416", className: "object-contain p-0.5 filter-none" }
  }
  if (season && season >= 1964 && season <= 1968 && (canonical === "Honda" || name.toLowerCase().includes("honda"))) {
    return { url: "/teams/honda.svg", color: "#fc0217", className: "object-contain p-0.5 filter-none" }
  }
  if (season && season >= 1977 && season <= 1985 && (canonical === "Renault" || name.toLowerCase().includes("renault"))) {
    return { url: "/teams/renault_turbo.svg", color: "#FFD000", className: "object-contain p-0.5 filter-none" }
  }
  if (season && season >= 1976 && season <= 1985 && (canonical === "Ligier" || name.toLowerCase().includes("ligier"))) {
    return { url: "/teams/ligier_gitanes.svg", color: "#002B7F", className: "object-contain p-0.5 filter-none" }
  }
  if (canonical === "Theodore" || canonical === "Theodore Racing" || name.toLowerCase().includes("theodore")) {
    return { url: "/classic/theodore.svg", color: "#D60000", className: "object-contain p-0.5 filter-none" }
  }
  if (canonical === "Fittipaldi" || canonical === "Fittipaldi Automotive" || name.toLowerCase().includes("fittipaldi") || name.toLowerCase().includes("copersucar")) {
    return { url: "/classic/fittipaldi.svg", color: "#009B3A", className: "object-contain p-0.5 filter-none" }
  }
  if (canonical === "Ensign" || canonical === "Team Ensign" || name.toLowerCase().includes("ensign")) {
    return { url: "/classic/ensign.svg", color: "#0A1830", className: "object-contain p-0.5 filter-none" }
  }
  if (canonical === "Shadow" || canonical === "Shadow Racing Cars" || name.toLowerCase().includes("shadow")) {
    return { url: "/classic/shadow.svg", color: "#050608", className: "object-contain p-0.5 filter-none" }
  }
  if (canonical === "Lotus" || canonical === "Team Lotus" || name.toLowerCase().includes("team lotus") || (season && season <= 1994 && name.toLowerCase().includes("lotus"))) {
    return { url: "/teams/teamlotus.svg", color: "#004225", className: "object-contain p-0.5 filter-none" }
  }
  if (canonical === "March" || canonical === "March Engineering" || (/\bmarch\b/i.test(name) && !name.toLowerCase().includes("marchese"))) {
    return { url: "/classic/march.svg", color: "#009384", className: "object-contain p-0.5 filter-none" }
  }
  if (canonical === "Wolf" || canonical === "Walter Wolf Racing" || name.toLowerCase().includes("wolf")) {
    return { url: "/classic/wolf.svg", color: "#0A0A0A", className: "object-contain p-0.5 filter-none" }
  }
  if (canonical === "Hesketh" || canonical === "Hesketh Racing" || name.toLowerCase().includes("hesketh")) {
    return { url: "/classic/hesketh.svg", color: "#C00000", className: "object-contain p-0.5 filter-none" }
  }
  if (canonical === "Surtees" || canonical === "Surtees Racing Organisation" || name.toLowerCase().includes("surtees")) {
    return { url: "/classic/surtees.svg", color: "#002B7F", className: "object-contain p-0.5 filter-none" }
  }
  if (canonical === "BRM" || canonical === "British Racing Motors" || name.toLowerCase().includes("brm") || name.toLowerCase().includes("british racing motors")) {
    if (season && season >= 1951 && season <= 1953 && canonical !== "BRM-Ford" && !name.toLowerCase().includes("brm-ford")) {
      return { url: "/teams/historical/1951_brm.png", color: "#004225", className: "object-contain p-0.5 filter-none" }
    }
    return { url: "/classic/brm.svg", color: "#004225", className: "object-contain p-0.5 filter-none" }
  }
  if (canonical === "Matra" || canonical === "Equipe Matra Sports" || name.toLowerCase().includes("matra")) {
    return { url: "/classic/matra.svg", color: "#0038A8", className: "object-contain p-0.5 filter-none" }
  }
  if (canonical === "Penske" || canonical === "Penske Cars" || name.toLowerCase().includes("penske")) {
    return { url: "/classic/penske.svg", color: "#002244", className: "object-contain p-0.5 filter-none" }
  }
  if (season && season >= 1986 && season <= 1992 && (canonical === "Ligier" || name.toLowerCase().includes("ligier"))) {
    return { url: "/teams/ligier_blondes.svg", color: "#001C42", className: "object-contain p-0.5 filter-none" }
  }
  if (season && season >= 1993 && season <= 1996 && (canonical === "Ligier" || name.toLowerCase().includes("ligier"))) {
    return { url: "/teams/ligier_gauloises.svg", color: "#001D4A", className: "object-contain p-0.5 filter-none" }
  }
  if (season && season >= 1991 && season <= 1996 && (canonical === "Footwork" || name.toLowerCase().includes("footwork") || name.toLowerCase().includes("arrows footwork"))) {
    return { url: "/teams/footwork_arrows.svg", color: "#0B1017", className: "object-contain p-0.5 filter-none" }
  }
  if (season && (season === 1994 || season === 1995) && (canonical === "Simtek" || name.toLowerCase().includes("simtek"))) {
    return { url: "/teams/mtv_simtek_ford.svg", color: "#160728", className: "object-contain p-0.5 filter-none" }
  }

  if (canonical === "Leyton House" || name.toLowerCase().includes("leyton")) {
    return { url: "/teams/leytonhouse.svg", color: "#071017", className: "object-contain p-0.5 filter-none" }
  }
  if (canonical === "Brabham" || name.toLowerCase().includes("brabham")) {
    return { url: "/classic/brabham.svg", color: "#001633", className: "object-contain p-0.5 filter-none" }
  }
  if (canonical === "Euro Brun" || canonical === "EuroBrun" || name.toLowerCase().includes("euro brun") || name.toLowerCase().includes("eurobrun")) {
    return { url: "/classic/eurobrun.svg", color: "#101217", className: "object-contain p-0.5 filter-none" }
  }
  if (canonical === "Osella" || name.toLowerCase().includes("osella")) {
    return { url: "/classic/osella.svg", color: "#0E1117", className: "object-contain p-0.5 filter-none" }
  }
  if (canonical === "Toleman" || canonical === "Toleman Motorsport" || name.toLowerCase().includes("toleman")) {
    return { url: "/classic/toleman.svg", color: "#001B44", className: "object-contain p-0.5 filter-none" }
  }
  if (canonical === "Onyx" || canonical === "Moneytron Onyx" || name.toLowerCase().includes("onyx")) {
    return { url: "/classic/onyx.svg", color: "#0B0914", className: "object-contain p-0.5 filter-none" }
  }
  if (canonical === "Spirit" || canonical === "Spirit Racing" || name.toLowerCase().includes("spirit")) {
    return { url: "/classic/spirit.svg", color: "#0E1014", className: "object-contain p-0.5 filter-none" }
  }
  if (season && season >= 1991 && season <= 1995 && (canonical === "Jordan" || name.toLowerCase().includes("jordan"))) {
    return { url: "/teams/jordan_1991.svg", color: "#005536", className: "object-contain p-0.5" }
  }
  if (season === 1997 && (canonical === "Prost" || name.toLowerCase().includes("prost"))) {
    return { url: "/teams/prost.svg", color: "#002060", className: "object-contain p-0.5 filter-none" }
  }
  if (season && (canonical === "Stewart" || name.toLowerCase().includes("stewart"))) {
    if (season === 1998 || name.toLowerCase().includes("mci worldcom")) {
      return { url: "/teams/stewart_mci_worldcom.svg", color: "#0C2340", className: "object-contain p-0.5 filter-none" }
    }
    if (season === 1997) {
      return { url: "/teams/stewart_1997.svg", color: "#0C2340", className: "object-contain p-0.5 filter-none" }
    }
    return { url: "/teams/stewart_mci_worldcom.svg", color: "#0C2340", className: "object-contain p-0.5 filter-none" }
  }
  if (canonical === "Pacific" || name.toLowerCase().includes("pacific")) {
    return { url: "/teams/pacific.svg", color: "#0A0C10", className: "object-contain p-0.5 filter-none" }
  }
  if (canonical === "Fondmetal" || name.toLowerCase().includes("fondmetal")) {
    return { url: "/teams/fondmetal.svg", color: "#0E1015", className: "object-contain p-0.5 filter-none" }
  }
  if (canonical === "Lambo" || name.toLowerCase().includes("modena team") || name.toLowerCase().includes("lambo")) {
    return { url: "/teams/lambo.svg", color: "#0A152E", className: "object-contain p-0.5 filter-none" }
  }
  if (season && (season === 1995 || season === 1996) && (canonical === "Forti" || name.toLowerCase().includes("forti"))) {
    return { url: "/teams/forti.svg", color: "#FFCC00", className: "object-contain p-0.5" }
  }

  // Classic Williams Grand Prix Engineering (1978-1993)
  if (season && season >= 1978 && season <= 1993 && (canonical === "Williams" || name.toLowerCase().includes("williams"))) {
    return { url: "/teams/williams_grand_prix.svg", color: "#001B36", className: "object-contain p-0.5 filter-none" }
  }

  // From 1985 to modern era (2026), prioritize pristine vector and curated high-res logos
  if (!season || season >= 1985) {
    // 1. Check if there is a specific curated season logo that is NOT an old scanned jpg
    const seasonLogo = season ? (TEAM_SEASON_LOGOS[canonical]?.[season] ?? TEAM_SEASON_LOGOS[name]?.[season]) : undefined
    if (seasonLogo && !seasonLogo.url.includes("/ferrari/") && !seasonLogo.url.includes("/mclaren/") && !seasonLogo.url.includes("/williams/") && !seasonLogo.url.includes("/redbull/") && !seasonLogo.url.includes("/alpine/") && !seasonLogo.url.includes("/mercedes/")) {
      const fallbackColor = TEAM_LOGO_BY_NAME[canonical]?.color ?? TEAM_LOGO_BY_NAME[name]?.color
      return {
        ...seasonLogo,
        color: seasonLogo.color ?? fallbackColor,
      }
    }

    // 2. Otherwise prioritize pristine vector logos from TEAM_LOGO_BY_NAME
    if (TEAM_LOGO_BY_NAME[canonical]) {
      return TEAM_LOGO_BY_NAME[canonical]
    }
    if (TEAM_LOGO_BY_NAME[name]) {
      return TEAM_LOGO_BY_NAME[name]
    }
  }

  // Pre-1985 vintage seasons (1950-1984)
  if (season) {
    const seasonLogo = TEAM_SEASON_LOGOS[canonical]?.[season] ?? TEAM_SEASON_LOGOS[name]?.[season]
    if (seasonLogo) {
      const fallbackColor = TEAM_LOGO_BY_NAME[canonical]?.color ?? TEAM_LOGO_BY_NAME[name]?.color
      return {
        ...seasonLogo,
        color: seasonLogo.color ?? fallbackColor,
      }
    }
  }

  return TEAM_LOGO_BY_NAME[canonical] ?? TEAM_LOGO_BY_NAME[name] ?? null
}

const ENGINE_LOGOS: Record<string, string> = {
  Ferrari: "/engines/ferrari.svg",
  Mercedes: "/engines/mercedes.svg",
  "Mercedes-Benz": "/engines/mercedes.svg",
  Renault: "/engines/renault.svg",
  Honda: "/engines/honda.svg",
  "Honda RBPT": "/engines/honda_rbpt.svg",
  "Red Bull Ford": "/engines/ford.svg",
  Ford: "/engines/ford.svg",
  "Ford Cosworth": "/engines/ford.svg",
  Cosworth: "/engines/cosworth.svg",
  BMW: "/engines/bmw.svg",
  Audi: "/engines/audi.svg",
  Porsche: "/engines/porsche.svg",
  "TAG Porsche": "/engines/tag.svg",
  TAG: "/engines/tag.svg",
  "TAG Heuer": "/engines/tag.svg",
  Peugeot: "/engines/peugeot.svg",
  "Mugen-Honda": "/engines/mugen.svg",
  Mugen: "/engines/mugen.svg",
  Yamaha: "/engines/yamaha.svg",
  Toyota: "/engines/toyota.svg",
  Lamborghini: "/engines/lamborghini.svg",
  Hart: "/engines/hart.svg",
  Judd: "/engines/judd.svg",
  Petronas: "/engines/petronas.svg",
  Ilmor: "/engines/ilmor.svg",
  "Alfa Romeo": "/engines/alfa_romeo.svg",
  Matra: "/engines/matra.svg",
  Mecachrome: "/engines/mecachrome.svg",
  Supertec: "/engines/supertec.svg",
  Playlife: "/engines/playlife.svg",
  Asiatech: "/engines/asiatech.svg",
  Acer: "/engines/ferrari.svg",
  European: "/engines/cosworth.svg",
  Fondmetal: "/engines/ford.svg",
  Megatron: "/engines/bmw.svg",
  Subaru: "/engines/subaru.svg",
  Zakspeed: "/engines/zakspeed.svg",
  "Motori Moderni": "/engines/alfa_romeo.svg",
  "BWT Mercedes": "/engines/mercedes.svg",
  Climax: "/engines/climax.svg",
  "Coventry Climax": "/engines/climax.svg",
  Repco: "/engines/repco.svg",
}

export function engineLogo(name: string | null): string | null {
  if (!name) return null
  const trimmed = name.trim()
  if (ENGINE_LOGOS[trimmed]) return ENGINE_LOGOS[trimmed]

  const lower = trimmed.toLowerCase()
  if (lower.includes("climax")) return "/engines/climax.svg"
  if (lower.includes("repco")) return "/engines/repco.svg"
  if (lower.includes("ferrari") || lower.includes("acer")) return "/engines/ferrari.svg"
  if (lower.includes("mercedes")) return "/engines/mercedes.svg"
  if (lower.includes("renault")) return "/engines/renault.svg"
  if (lower.includes("honda")) return lower.includes("rbpt") ? "/engines/honda_rbpt.svg" : "/engines/honda.svg"
  if (lower.includes("ford") || lower.includes("cosworth") || lower.includes("european") || lower.includes("fondmetal")) {
    return lower.includes("cosworth") && !lower.includes("ford") ? "/engines/cosworth.svg" : "/engines/ford.svg"
  }
  if (lower.includes("bmw") || lower.includes("megatron")) return "/engines/bmw.svg"
  if (lower.includes("audi")) return "/engines/audi.svg"
  if (lower.includes("porsche")) return "/engines/porsche.svg"
  if (lower.includes("tag")) return "/engines/tag.svg"
  if (lower.includes("peugeot")) return "/engines/peugeot.svg"
  if (lower.includes("mugen")) return "/engines/mugen.svg"
  if (lower.includes("yamaha")) return "/engines/yamaha.svg"
  if (lower.includes("toyota")) return "/engines/toyota.svg"
  if (lower.includes("lamborghini")) return "/engines/lamborghini.svg"
  if (lower.includes("hart")) return "/engines/hart.svg"
  if (lower.includes("judd")) return "/engines/judd.svg"
  if (lower.includes("petronas")) return "/engines/petronas.svg"
  if (lower.includes("ilmor")) return "/engines/ilmor.svg"
  if (lower.includes("alfa")) return "/engines/alfa_romeo.svg"
  if (lower.includes("matra")) return "/engines/matra.svg"
  if (lower.includes("mecachrome")) return "/engines/mecachrome.svg"
  if (lower.includes("supertec")) return "/engines/supertec.svg"
  if (lower.includes("playlife")) return "/engines/playlife.svg"
  if (lower.includes("asiatech")) return "/engines/asiatech.svg"
  if (lower.includes("subaru")) return "/engines/subaru.svg"
  if (lower.includes("zakspeed")) return "/engines/zakspeed.svg"

  return null
}

export interface HistoricalTeamMetadataEntry {
  canonicalName: string
  displayName: string
  entityType: string
  baseCity: string
  baseCountry: string
  engineManufacturer: string
  engineModel: string
  foundedYear: number | null
  foundationEntity: string
  validFrom: number
  validUntil: number
  competitionScope: "EUROPE" | "INDY500" | "DUAL" | "WORLD_CHAMPIONSHIP"
  sourceStatus: "VERIFIED" | "PROVISIONAL" | "UNKNOWN"
  sourceReference: string
  notes?: string
}

export interface TeamMetadataInfo {
  city: string
  country: string
  founded: number
  engine: string
  // Atributos de resolução temporal e histórica (OP-08.08H)
  canonicalName?: string
  displayName?: string
  entityType?: string
  baseCity?: string
  baseCountry?: string
  engineManufacturer?: string
  engineModel?: string
  foundedYear?: number | null
  foundationEntity?: string
  validFrom?: number
  validUntil?: number
  competitionScope?: "EUROPE" | "INDY500" | "DUAL" | "WORLD_CHAMPIONSHIP"
  sourceStatus?: string
  sourceReference?: string
  notes?: string
}

export const HISTORICAL_TEAM_METADATA: HistoricalTeamMetadataEntry[] = [
  // --- TEMPORADA 1950: 8 Construtores Exclusivos dos Grandes Prêmios Europeus ---
  {
    canonicalName: "Alfa Romeo",
    displayName: "Alfa Romeo SpA",
    entityType: "Works Constructor (Chassi e Motor)",
    baseCity: "Portello, Milão",
    baseCountry: "Itália",
    engineManufacturer: "Alfa Romeo",
    engineModel: "Alfa Romeo 158 1.5L L8 Supercharged Roots (~350 bhp)",
    foundedYear: 1910,
    foundationEntity: "A.L.F.A. (Anonima Lombarda Fabbrica Automobili, fundação em Milão em 1910)",
    validFrom: 1950,
    validUntil: 1951,
    competitionScope: "EUROPE",
    sourceStatus: "VERIFIED",
    sourceReference: "Museo Storico Alfa Romeo; FIA Official Archive; F1 Heritage",
    notes: "Equipe oficial Alfa Romeo com o Alfetta 158; segregada historicamente da operação Sauber Motorsport AG de 2018-2023."
  },
  {
    canonicalName: "Ferrari",
    displayName: "Scuderia Ferrari",
    entityType: "Works Constructor (Chassi e Motor)",
    baseCity: "Maranello, Modena",
    baseCountry: "Itália",
    engineManufacturer: "Ferrari",
    engineModel: "Ferrari 125 (1.5L V12 s/c) / 275 (3.3L V12 atm) / 375 (4.5L V12 atm)",
    foundedYear: 1947,
    foundationEntity: "Auto Costruzioni Ferrari (Maranello, 1947) / Scuderia Ferrari (Modena, 1929)",
    validFrom: 1950,
    validUntil: 1950,
    competitionScope: "EUROPE",
    sourceStatus: "VERIFIED",
    sourceReference: "Museo Ferrari Maranello; Archivio Storico Enzo Ferrari",
    notes: "Ano de fundação da construtora de automóveis em Maranello em 1947; equipe de corrida Scuderia fundada em 1929 em Modena."
  },
  {
    canonicalName: "Talbot-Lago",
    displayName: "Automobiles Talbot-Darracq SA",
    entityType: "Works Constructor & Clientes",
    baseCity: "Suresnes, Paris",
    baseCountry: "França",
    engineManufacturer: "Talbot",
    engineModel: "Talbot 23CV (4.482 cm³ / 4.5L L6 naturalmente aspirado 12V)",
    foundedYear: 1935,
    foundationEntity: "Automobiles Talbot-Darracq SA (assumida por Anthony Lago em 1935; raiz Darracq em 1896)",
    validFrom: 1950,
    validUntil: 1951,
    competitionScope: "EUROPE",
    sourceStatus: "VERIFIED",
    sourceReference: "Musée National de l'Automobile (Mulhouse); Registres Pierre Abeillon"
  },
  {
    canonicalName: "ERA",
    displayName: "English Racing Automobiles Ltd.",
    entityType: "Chassis & Engine Constructor",
    baseCity: "Bourne, Lincolnshire",
    baseCountry: "Reino Unido",
    engineManufacturer: "ERA",
    engineModel: "ERA 1.5L (1.488 cm³ L6 Supercharged Roots ~200-240 bhp)",
    foundedYear: 1933,
    foundationEntity: "English Racing Automobiles Ltd. (fundada em Bourne em 1933 por Raymond Mays e Peter Berthon)",
    validFrom: 1950,
    validUntil: 1950,
    competitionScope: "EUROPE",
    sourceStatus: "VERIFIED",
    sourceReference: "Bourne Heritage Centre; ERA Club Archives; Jenkinson 'The ERA Story'"
  },
  {
    canonicalName: "Simca",
    displayName: "Equipe Gordini / Simca-Gordini",
    entityType: "Racing Team & Engine Constructor",
    baseCity: "Paris (Boulevard Victor) / Nanterre",
    baseCountry: "França",
    engineManufacturer: "Gordini",
    engineModel: "Gordini 15C (1.490 cm³ / 1.5L L4 Supercharged Roots ~135 bhp)",
    foundedYear: 1946,
    foundationEntity: "Equipe Gordini (fundada em 1946 por Amédée Gordini); Simca industrial fundada em 1934",
    validFrom: 1950,
    validUntil: 1950,
    competitionScope: "EUROPE",
    sourceStatus: "VERIFIED",
    sourceReference: "Archives Amédée Gordini; Christian Huet 'Gordini - Un sorcier une equipe'",
    notes: "A equipe de competição era a Equipe Gordini com sede no Boulevard Victor; Simca era a montadora parceira."
  },
  {
    canonicalName: "Alta",
    displayName: "Alta Car and Engineering Co.",
    entityType: "Chassis & Engine Constructor",
    baseCity: "Surbiton, Surrey",
    baseCountry: "Reino Unido",
    engineManufacturer: "Alta",
    engineModel: "Alta 1.5L (1.490 cm³ L4 Supercharged DOHC in-house)",
    foundedYear: 1929,
    foundationEntity: "Alta Car and Engineering Company (fundada em Surbiton em 1929 por Geoffrey Taylor)",
    validFrom: 1950,
    validUntil: 1950,
    competitionScope: "EUROPE",
    sourceStatus: "VERIFIED",
    sourceReference: "Brooklands Museum; Beaulieu National Motor Museum; Taylor 'Alta Automobile'"
  },
  {
    canonicalName: "Cooper",
    displayName: "Cooper Car Company",
    entityType: "Chassis Constructor",
    baseCity: "Surbiton, Surrey",
    baseCountry: "Reino Unido",
    engineManufacturer: "JAP",
    engineModel: "JAP (John A. Prestwich) 1.1L (1.089 cm³ V-Twin V2 50° Metanol ~100 bhp)",
    foundedYear: 1946,
    foundationEntity: "Cooper Car Company (fundada em 243 Ewell Road, Surbiton, em 1946 por Charles e John Cooper)",
    validFrom: 1950,
    validUntil: 1950,
    competitionScope: "EUROPE",
    sourceStatus: "VERIFIED",
    sourceReference: "Beaulieu National Motor Museum; Doug Nye 'Cooper Cars'",
    notes: "Na temporada pioneira de 1950 o Cooper T12 de motor traseiro correu exclusivamente com motor JAP de motocicleta a metanol. Coventry Climax apenas em 1957."
  },
  {
    canonicalName: "Milano",
    displayName: "Scuderia Milano",
    entityType: "Racing Team & Special Constructor",
    baseCity: "Milão, Lombardia",
    baseCountry: "Itália",
    engineManufacturer: "Speluzzi",
    engineModel: "Speluzzi 1.5L (1.490 cm³ L4 Supercharged Roots ~240 bhp)",
    foundedYear: 1949,
    foundationEntity: "Scuderia Milano (fundada em Milão em 1949 pelos Irmãos Ruggeri)",
    validFrom: 1950,
    validUntil: 1950,
    competitionScope: "EUROPE",
    sourceStatus: "VERIFIED",
    sourceReference: "Archivio ACI Milano; Sheldon 'Record of Grand Prix Racing'"
  },

  // --- TEMPORADA 1950: 1 Construtor de Escopo Duplo (Europa e Indy 500) ---
  {
    canonicalName: "Maserati",
    displayName: "Officine Alfieri Maserati",
    entityType: "Works Constructor & Indy 500 Chassis Supplier",
    baseCity: "Modena (Viale Ciro Menotti 322)",
    baseCountry: "Itália",
    engineManufacturer: "Maserati",
    engineModel: "Maserati 4CLT 1.5L L4 s/c (Europa) / Offenhauser 270 ci (Indy 500)",
    foundedYear: 1914,
    foundationEntity: "Società Anonima Officine Alfieri Maserati (fundada em Bologna em 1914; transferida para Modena em 1939)",
    validFrom: 1950,
    validUntil: 1950,
    competitionScope: "DUAL",
    sourceStatus: "VERIFIED",
    sourceReference: "Maserati Classiche; Archivio Storico Modena; IMS Museum",
    notes: "Escopo duplo comprovado: competiu nos GPs Europeus com chassi 4CLT e motor Maserati in-house; na Indy 500 competiu com chassis clássicos 8CTF adaptados com motor Offenhauser pelas equipes americanas Lou Rassey (#21) e Iddings (#12)."
  },

  // --- TEMPORADA 1950: 15 Construtores Exclusivos das 500 Milhas de Indianápolis ---
  {
    canonicalName: "Kurtis Kraft",
    displayName: "Kurtis Kraft Inc.",
    entityType: "Specialist Racing Chassis Constructor",
    baseCity: "Glendale, Califórnia",
    baseCountry: "Estados Unidos",
    engineManufacturer: "Offenhauser",
    engineModel: "Offenhauser 270 ci (4.5L) L4 DOHC (*Exceção Carro #61: Cummins JBS-600 Supercharged Diesel)",
    foundedYear: 1938,
    foundationEntity: "Kurtis-Kraft Inc. (fundada em Glendale, Califórnia, em 1938 por Frank Kurtis)",
    validFrom: 1950,
    validUntil: 1950,
    competitionScope: "INDY500",
    sourceStatus: "VERIFIED",
    sourceReference: "Gordon White 'Kurtis-Kraft'; Cummins Historical Collection; IMS Museum",
    notes: "Exceção documentada do Carro #61: Jimmy Jackson correu pela Cummins Engine Company com chassi Kurtis Kraft 3000 e motor Cummins Model JBS-600 Supercharged Diesel (401 ci / 6.6L L6 Roots supercharged)."
  },
  {
    canonicalName: "Deidt",
    displayName: "Deidt Special",
    entityType: "Chassis Constructor (Tração Dianteira FWD)",
    baseCity: "Los Angeles, Califórnia",
    baseCountry: "Estados Unidos",
    engineManufacturer: "Offenhauser",
    engineModel: "Offenhauser 270 ci (4.5L) L4 DOHC (FWD)",
    foundedYear: 1946,
    foundationEntity: "Emil Deidt Racing Creations (oficina em Los Angeles fundada em 1946)",
    validFrom: 1950,
    validUntil: 1950,
    competitionScope: "INDY500",
    sourceStatus: "VERIFIED",
    sourceReference: "IMS Hall of Fame; Lou Moore Records"
  },
  {
    canonicalName: "Adams",
    displayName: "Adams Special",
    entityType: "Chassis Constructor",
    baseCity: "Hollywood, Califórnia",
    baseCountry: "Estados Unidos",
    engineManufacturer: "Offenhauser",
    engineModel: "Offenhauser 270 ci (4.5L) L4 DOHC",
    foundedYear: 1930,
    foundationEntity: "Frank Adams Race Cars (Hollywood, 1930)",
    validFrom: 1950,
    validUntil: 1950,
    competitionScope: "INDY500",
    sourceStatus: "VERIFIED",
    sourceReference: "IMS Archives; AAA Contest Board Bulletins"
  },
  {
    canonicalName: "Ewing",
    displayName: "Wayne Ewing Special",
    entityType: "Metal Fabrication & Racing Chassis",
    baseCity: "Canoga Park, Califórnia",
    baseCountry: "Estados Unidos",
    engineManufacturer: "Offenhauser",
    engineModel: "Offenhauser 270 ci (4.5L) L4 DOHC",
    foundedYear: 1947,
    foundationEntity: "Wayne Ewing Metal Fabrication (Canoga Park, 1947)",
    validFrom: 1950,
    validUntil: 1950,
    competitionScope: "INDY500",
    sourceStatus: "VERIFIED",
    sourceReference: "Wayne Ewing Metal Fab Archives; IMS Museum"
  },
  {
    canonicalName: "Langley",
    displayName: "Bill Langley Special",
    entityType: "Chassis Constructor",
    baseCity: "Santa Monica, Califórnia",
    baseCountry: "Estados Unidos",
    engineManufacturer: "Offenhauser",
    engineModel: "Offenhauser 270 ci (4.5L) L4 DOHC",
    foundedYear: 1949,
    foundationEntity: "Langley Racing Operations (Santa Monica, 1949)",
    validFrom: 1950,
    validUntil: 1950,
    competitionScope: "INDY500",
    sourceStatus: "VERIFIED",
    sourceReference: "AAA Official Program 1950; IMS Records"
  },
  {
    canonicalName: "Lesovsky",
    displayName: "Lesovsky Special",
    entityType: "Chassis Constructor",
    baseCity: "Los Angeles, Califórnia",
    baseCountry: "Estados Unidos",
    engineManufacturer: "Offenhauser",
    engineModel: "Offenhauser 270 ci (4.5L) L4 DOHC",
    foundedYear: 1947,
    foundationEntity: "Lujie Lesovsky Race Cars (Los Angeles, 1947)",
    validFrom: 1950,
    validUntil: 1950,
    competitionScope: "INDY500",
    sourceStatus: "VERIFIED",
    sourceReference: "IMS Hall of Fame; Popely 'Indy 500 Chronicle'"
  },
  {
    canonicalName: "Marchese",
    displayName: "Carl Marchese Special",
    entityType: "Chassis Constructor",
    baseCity: "Milwaukee, Wisconsin",
    baseCountry: "Estados Unidos",
    engineManufacturer: "Offenhauser",
    engineModel: "Offenhauser 270 ci (4.5L) L4 DOHC",
    foundedYear: 1936,
    foundationEntity: "Marchese Brothers Racing (Milwaukee, 1936)",
    validFrom: 1950,
    validUntil: 1950,
    competitionScope: "INDY500",
    sourceStatus: "VERIFIED",
    sourceReference: "Wisconsin Motorsport Museum; AAA Contest Board 1950"
  },
  {
    canonicalName: "Moore",
    displayName: "Lou Moore Special",
    entityType: "Chassis Constructor & Racing Team",
    baseCity: "Indianapolis, Indiana",
    baseCountry: "Estados Unidos",
    engineManufacturer: "Offenhauser",
    engineModel: "Offenhauser 270 ci (4.5L) L4 DOHC",
    foundedYear: 1940,
    foundationEntity: "Lou Moore Racing Enterprises (Indianapolis, 1940)",
    validFrom: 1950,
    validUntil: 1950,
    competitionScope: "INDY500",
    sourceStatus: "VERIFIED",
    sourceReference: "IMS Museum Archives; Lou Moore Ledgers"
  },
  {
    canonicalName: "Nichels",
    displayName: "Ray Nichels Special",
    entityType: "Engineering & Chassis Constructor",
    baseCity: "Griffith, Indiana",
    baseCountry: "Estados Unidos",
    engineManufacturer: "Offenhauser",
    engineModel: "Offenhauser 270 ci (4.5L) L4 DOHC",
    foundedYear: 1948,
    foundationEntity: "Nichels Engineering (fundada em Griffith em 1948 por Ray Nichels)",
    validFrom: 1950,
    validUntil: 1950,
    competitionScope: "INDY500",
    sourceStatus: "VERIFIED",
    sourceReference: "Ray Nichels Archives; IMS Boxscore 1950"
  },
  {
    canonicalName: "Olson",
    displayName: "Norman Olson Special",
    entityType: "Chassis Constructor",
    baseCity: "Detroit, Michigan",
    baseCountry: "Estados Unidos",
    engineManufacturer: "Offenhauser",
    engineModel: "Offenhauser 270 ci (4.5L) L4 DOHC",
    foundedYear: 1948,
    foundationEntity: "Olson Racing Equipment (Detroit, 1948 por Norman Olson)",
    validFrom: 1950,
    validUntil: 1950,
    competitionScope: "INDY500",
    sourceStatus: "VERIFIED",
    sourceReference: "AAA Official Program 1950; IMS Boxscore"
  },
  {
    canonicalName: "Rae",
    displayName: "Roscoe Rae Special",
    entityType: "Chassis Constructor",
    baseCity: "Chicago, Illinois",
    baseCountry: "Estados Unidos",
    engineManufacturer: "Offenhauser",
    engineModel: "Offenhauser 270 ci (4.5L) L4 DOHC",
    foundedYear: 1946,
    foundationEntity: "Roscoe Rae Speed Shop (Chicago, 1946)",
    validFrom: 1950,
    validUntil: 1950,
    competitionScope: "INDY500",
    sourceStatus: "VERIFIED",
    sourceReference: "AAA Contest Board Bulletin 1950; IMS Records"
  },
  {
    canonicalName: "Snowberger",
    displayName: "Russell Snowberger Special",
    entityType: "Chassis Constructor",
    baseCity: "Mount Clemens, Michigan",
    baseCountry: "Estados Unidos",
    engineManufacturer: "Offenhauser",
    engineModel: "Offenhauser 270 ci (4.5L) L4 DOHC",
    foundedYear: 1932,
    foundationEntity: "Snowberger Racing Enterprises (Mount Clemens, 1932)",
    validFrom: 1950,
    validUntil: 1950,
    competitionScope: "INDY500",
    sourceStatus: "VERIFIED",
    sourceReference: "Michigan Motor Sports Hall of Fame; IMS Archives"
  },
  {
    canonicalName: "Stevens",
    displayName: "Myron Stevens Special",
    entityType: "Chassis Constructor",
    baseCity: "Los Angeles, Califórnia",
    baseCountry: "Estados Unidos",
    engineManufacturer: "Offenhauser",
    engineModel: "Offenhauser 270 ci (4.5L) L4 DOHC",
    foundedYear: 1930,
    foundationEntity: "Myron Stevens Race Cars (Los Angeles, 1930)",
    validFrom: 1950,
    validUntil: 1950,
    competitionScope: "INDY500",
    sourceStatus: "VERIFIED",
    sourceReference: "IMS Hall of Fame; Belanger Motors Records"
  },
  {
    canonicalName: "Watson",
    displayName: "A.J. Watson Special",
    entityType: "Racing Car Constructor",
    baseCity: "Glendale, Califórnia",
    baseCountry: "Estados Unidos",
    engineManufacturer: "Offenhauser",
    engineModel: "Offenhauser 270 ci (4.5L) L4 DOHC",
    foundedYear: 1949,
    foundationEntity: "A.J. Watson Racing Creations (Glendale, 1949)",
    validFrom: 1950,
    validUntil: 1950,
    competitionScope: "INDY500",
    sourceStatus: "VERIFIED",
    sourceReference: "A.J. Watson Biography; IMS Hall of Fame"
  },
  {
    canonicalName: "Wetteroth",
    displayName: "Curly Wetteroth Special",
    entityType: "Chassis Constructor",
    baseCity: "Los Angeles, Califórnia",
    baseCountry: "Estados Unidos",
    engineManufacturer: "Offenhauser",
    engineModel: "Offenhauser 270 ci (4.5L) L4 DOHC",
    foundedYear: 1946,
    foundationEntity: "Curly Wetteroth Race Cars (Los Angeles, 1946)",
    validFrom: 1950,
    validUntil: 1950,
    competitionScope: "INDY500",
    sourceStatus: "VERIFIED",
    sourceReference: "IMS Museum Archives; AAA Boxscores 1950"
  },

  // --- REGRESSÃO E EXTENSÕES TEMPORAIS HOMOLOGADAS ---
  {
    canonicalName: "Alfa Romeo",
    displayName: "Alfa Romeo F1 Team",
    entityType: "Commercial Title Partnership / Sauber Motorsport AG",
    baseCity: "Hinwil",
    baseCountry: "Suíça",
    engineManufacturer: "Ferrari",
    engineModel: "Ferrari 1.6L V6 Turbo Híbrido",
    foundedYear: 2018,
    foundationEntity: "Sauber Motorsport AG (operando comercialmente como Alfa Romeo)",
    validFrom: 2018,
    validUntil: 2023,
    competitionScope: "WORLD_CHAMPIONSHIP",
    sourceStatus: "VERIFIED",
    sourceReference: "Sauber Group Archives; FIA Entry Lists 2018-2023",
    notes: "Parceria comercial da Sauber com a marca Alfa Romeo."
  },
  {
    canonicalName: "Ferrari",
    displayName: "Scuderia Ferrari",
    entityType: "Works Constructor",
    baseCity: "Maranello",
    baseCountry: "Itália",
    engineManufacturer: "Ferrari",
    engineModel: "Ferrari 066/12 1.6L V6 Turbo Híbrido",
    foundedYear: 1929,
    foundationEntity: "Scuderia Ferrari (Modena, 1929) / Auto Costruzioni Ferrari (1947)",
    validFrom: 1951,
    validUntil: 2026,
    competitionScope: "WORLD_CHAMPIONSHIP",
    sourceStatus: "VERIFIED",
    sourceReference: "Ferrari SpA Official Documentation"
  },
  {
    canonicalName: "Mercedes",
    displayName: "Mercedes-Benz",
    entityType: "Works Constructor",
    baseCity: "Stuttgart",
    baseCountry: "Alemanha",
    engineManufacturer: "Mercedes",
    engineModel: "Mercedes-Benz M196 2.5L L8",
    foundedYear: 1954,
    foundationEntity: "Daimler-Benz AG (estreia oficial no Mundial de F1 em Reims 1954)",
    validFrom: 1954,
    validUntil: 1955,
    competitionScope: "WORLD_CHAMPIONSHIP",
    sourceStatus: "VERIFIED",
    sourceReference: "Mercedes-Benz Classic Archives"
  },
  {
    canonicalName: "Mercedes",
    displayName: "Mercedes GP Petronas F1 Team",
    entityType: "Works Constructor",
    baseCity: "Brackley",
    baseCountry: "Alemanha",
    engineManufacturer: "Mercedes",
    engineModel: "Mercedes-AMG F1 M15 E Performance 1.6L V6 Turbo Híbrido",
    foundedYear: 2010,
    foundationEntity: "Mercedes-Benz Grand Prix Ltd. (aquisição da Brawn GP em 2009/2010)",
    validFrom: 2010,
    validUntil: 2011,
    competitionScope: "WORLD_CHAMPIONSHIP",
    sourceStatus: "VERIFIED",
    sourceReference: "Mercedes-AMG F1 Team Official Records"
  },
  {
    canonicalName: "Mercedes",
    displayName: "Mercedes-AMG Petronas F1 Team",
    entityType: "Works Constructor",
    baseCity: "Brackley",
    baseCountry: "Alemanha",
    engineManufacturer: "Mercedes",
    engineModel: "Mercedes-AMG F1 M15 E Performance 1.6L V6 Turbo Híbrido",
    foundedYear: 2010,
    foundationEntity: "Mercedes-Benz Grand Prix Ltd. (aquisição da Brawn GP em 2009/2010)",
    validFrom: 2012,
    validUntil: 2017,
    competitionScope: "WORLD_CHAMPIONSHIP",
    sourceStatus: "VERIFIED",
    sourceReference: "Mercedes-AMG F1 Team Official Records"
  },
  {
    canonicalName: "Mercedes",
    displayName: "Mercedes-AMG Petronas Motorsport",
    entityType: "Works Constructor",
    baseCity: "Brackley",
    baseCountry: "Alemanha",
    engineManufacturer: "Mercedes",
    engineModel: "Mercedes-AMG F1 M15 E Performance 1.6L V6 Turbo Híbrido",
    foundedYear: 2010,
    foundationEntity: "Mercedes-Benz Grand Prix Ltd. (aquisição da Brawn GP em 2009/2010)",
    validFrom: 2018,
    validUntil: 2019,
    competitionScope: "WORLD_CHAMPIONSHIP",
    sourceStatus: "VERIFIED",
    sourceReference: "Mercedes-AMG F1 Team Official Records"
  },
  {
    canonicalName: "Mercedes",
    displayName: "Mercedes-AMG Petronas F1 Team",
    entityType: "Works Constructor",
    baseCity: "Brackley",
    baseCountry: "Alemanha",
    engineManufacturer: "Mercedes",
    engineModel: "Mercedes-AMG F1 M15 E Performance 1.6L V6 Turbo Híbrido",
    foundedYear: 2010,
    foundationEntity: "Mercedes-Benz Grand Prix Ltd. (aquisição da Brawn GP em 2009/2010)",
    validFrom: 2020,
    validUntil: 2025,
    competitionScope: "WORLD_CHAMPIONSHIP",
    sourceStatus: "VERIFIED",
    sourceReference: "Mercedes-AMG F1 Team Official Records"
  },
  {
    canonicalName: "Mercedes",
    displayName: "Mercedes-AMG PETRONAS Formula One Team",
    entityType: "Works Constructor",
    baseCity: "Brackley",
    baseCountry: "Alemanha",
    engineManufacturer: "Mercedes",
    engineModel: "Mercedes-AMG F1 M15 E Performance 1.6L V6 Turbo Híbrido",
    foundedYear: 2010,
    foundationEntity: "Mercedes-Benz Grand Prix Ltd. (aquisição da Brawn GP em 2009/2010)",
    validFrom: 2026,
    validUntil: 2026,
    competitionScope: "WORLD_CHAMPIONSHIP",
    sourceStatus: "VERIFIED",
    sourceReference: "Mercedes-AMG F1 Team Official Records"
  },
  {
    canonicalName: "McLaren",
    displayName: "McLaren Formula 1 Team",
    entityType: "Constructor",
    baseCity: "Woking",
    baseCountry: "Reino Unido",
    engineManufacturer: "Mercedes",
    engineModel: "Mercedes-AMG M15 E Performance",
    foundedYear: 1963,
    foundationEntity: "Bruce McLaren Motor Racing Ltd. (fundada em 1963)",
    validFrom: 1966,
    validUntil: 2026,
    competitionScope: "WORLD_CHAMPIONSHIP",
    sourceStatus: "VERIFIED",
    sourceReference: "McLaren Racing Heritage"
  },
  {
    canonicalName: "Alpine",
    displayName: "BWT Alpine F1 Team",
    entityType: "Works Constructor",
    baseCity: "Enstone",
    baseCountry: "França",
    engineManufacturer: "Renault",
    engineModel: "Renault E-Tech RE24 1.6L V6 Turbo Híbrido",
    foundedYear: 2021,
    foundationEntity: "Alpine F1 Team (rebranding da Renault F1 Team em Enstone em 2021)",
    validFrom: 2021,
    validUntil: 2026,
    competitionScope: "WORLD_CHAMPIONSHIP",
    sourceStatus: "VERIFIED",
    sourceReference: "Alpine F1 Team Official Records"
  },
  {
    canonicalName: "Audi",
    displayName: "Audi Revolut F1 Team",
    entityType: "Works Constructor",
    baseCity: "Neuburg an der Donau",
    baseCountry: "Alemanha",
    engineManufacturer: "Audi",
    engineModel: "Audi Formula 1 Power Unit V6 Turbo Híbrido",
    foundedYear: 2026,
    foundationEntity: "Audi Formula Racing GmbH (projeto de fábrica oficial para 2026)",
    validFrom: 2026,
    validUntil: 2026,
    competitionScope: "WORLD_CHAMPIONSHIP",
    sourceStatus: "VERIFIED",
    sourceReference: "Audi Motorsport Official Announcements"
  },
  {
    canonicalName: "Red Bull Racing",
    displayName: "Oracle Red Bull Racing",
    entityType: "Constructor",
    baseCity: "Milton Keynes",
    baseCountry: "Reino Unido",
    engineManufacturer: "Honda RBPT",
    engineModel: "Honda RBPTH002 1.6L V6 Turbo Híbrido",
    foundedYear: 2005,
    foundationEntity: "Red Bull Racing Ltd. (aquisição da Jaguar Racing em 2004/2005)",
    validFrom: 2005,
    validUntil: 2026,
    competitionScope: "WORLD_CHAMPIONSHIP",
    sourceStatus: "VERIFIED",
    sourceReference: "Red Bull Racing Media"
  }
]

export const TEAM_METADATA_FALLBACK: Record<string, TeamMetadataInfo> = {
  Mercedes: { city: "Brackley", country: "Alemanha", founded: 2010, engine: "Mercedes" },
  Ferrari: { city: "Maranello", country: "Itália", founded: 1950, engine: "Ferrari" },
  Williams: { city: "Grove", country: "Reino Unido", founded: 1977, engine: "Mercedes" },
  Sauber: { city: "Hinwil", country: "Suíça", founded: 1993, engine: "Ferrari" },
  "Sauber Clássica": { city: "Hinwil", country: "Suíça", founded: 1993, engine: "Petronas" },
  "BMW Sauber": { city: "Hinwil", country: "Suíça", founded: 2006, engine: "BMW" },
  "Kick Sauber": { city: "Hinwil", country: "Suíça", founded: 2024, engine: "Ferrari" },
  Audi: { city: "Neuburg an der Donau", country: "Alemanha", founded: 2026, engine: "Audi" },
  "Red Bull Racing": { city: "Milton Keynes", country: "Reino Unido", founded: 2005, engine: "Red Bull Ford" },
  "Force India": { city: "Silverstone", country: "Reino Unido", founded: 2007, engine: "Mercedes" },
  "Racing Point": { city: "Silverstone", country: "Reino Unido", founded: 2018, engine: "BWT Mercedes" },
  "Aston Martin": { city: "Silverstone", country: "Reino Unido", founded: 2009, engine: "Mercedes" },
  "Toro Rosso": { city: "Faenza", country: "Itália", founded: 2005, engine: "Honda" },
  AlphaTauri: { city: "Faenza", country: "Itália", founded: 2020, engine: "Honda RBPT" },
  RB: { city: "Faenza", country: "Itália", founded: 2024, engine: "Honda RBPT" },
  "Racing Bulls": { city: "Faenza", country: "Itália", founded: 2025, engine: "Red Bull Ford" },
  McLaren: { city: "Woking", country: "Reino Unido", founded: 1963, engine: "Mercedes" },
  Renault: { city: "Enstone", country: "França", founded: 1977, engine: "Renault" },
  Alpine: { city: "Enstone", country: "França", founded: 2021, engine: "Renault" },
  "Lotus F1": { city: "Enstone", country: "Reino Unido", founded: 2012, engine: "Renault" },
  Haas: { city: "Kannapolis", country: "Estados Unidos", founded: 2014, engine: "Ferrari" },
  "Haas F1 Team": { city: "Kannapolis", country: "Estados Unidos", founded: 2014, engine: "Ferrari" },
  Cadillac: { city: "Fishers", country: "Estados Unidos", founded: 2026, engine: "Ferrari" },
  "Alfa Romeo": { city: "Hinwil", country: "Suíça", founded: 2018, engine: "Ferrari" },
  Benetton: { city: "Enstone", country: "Reino Unido", founded: 1986, engine: "Ford Cosworth" },
  Jordan: { city: "Silverstone", country: "Irlanda", founded: 1991, engine: "Ford Cosworth" },
  Lotus: { city: "Hethel", country: "Reino Unido", founded: 1952, engine: "Honda" },
  "Team Lotus": { city: "Hethel", country: "Reino Unido", founded: 1952, engine: "Honda" },
  Brabham: { city: "Chessington", country: "Reino Unido", founded: 1962, engine: "BMW" },
  Tyrrell: { city: "Ockham", country: "Reino Unido", founded: 1968, engine: "Ford Cosworth" },
  Ligier: { city: "Abrest", country: "França", founded: 1976, engine: "Renault" },
  Minardi: { city: "Faenza", country: "Itália", founded: 1979, engine: "Ford Cosworth" },
  Arrows: { city: "Milton Keynes", country: "Reino Unido", founded: 1978, engine: "Ford Cosworth" },
  Footwork: { city: "Milton Keynes", country: "Reino Unido", founded: 1991, engine: "Porsche" },
  Prost: { city: "Guyancourt", country: "França", founded: 1997, engine: "Peugeot" },
  Stewart: { city: "Milton Keynes", country: "Reino Unido", founded: 1997, engine: "Ford" },
  Jaguar: { city: "Milton Keynes", country: "Reino Unido", founded: 2000, engine: "Cosworth" },
  BAR: { city: "Brackley", country: "Reino Unido", founded: 1999, engine: "Honda" },
  "Lucky Strike BAR Honda": { city: "Brackley", country: "Reino Unido", founded: 1999, engine: "Honda" },
  "BAR Honda": { city: "Brackley", country: "Reino Unido", founded: 1999, engine: "Honda" },
  Honda: { city: "Brackley", country: "Japão", founded: 1964, engine: "Honda" },
  Brawn: { city: "Brackley", country: "Reino Unido", founded: 2009, engine: "Mercedes" },
  Toyota: { city: "Colônia", country: "Alemanha", founded: 2002, engine: "Toyota" },
  "Super Aguri": { city: "Leafield", country: "Japão", founded: 2006, engine: "Honda" },
  Spyker: { city: "Silverstone", country: "Holanda", founded: 2007, engine: "Ferrari" },
  "Spyker MF1": { city: "Silverstone", country: "Holanda", founded: 2006, engine: "Toyota" },
  MF1: { city: "Silverstone", country: "Rússia", founded: 2006, engine: "Toyota" },
  Midland: { city: "Silverstone", country: "Rússia", founded: 2006, engine: "Toyota" },
  Virgin: { city: "Dinnington", country: "Reino Unido", founded: 2010, engine: "Cosworth" },
  Marussia: { city: "Banbury", country: "Reino Unido", founded: 2012, engine: "Cosworth" },
  "Manor Marussia": { city: "Banbury", country: "Reino Unido", founded: 2015, engine: "Ferrari" },
  "Manor Racing": { city: "Banbury", country: "Reino Unido", founded: 2015, engine: "Mercedes" },
  Caterham: { city: "Leafield", country: "Reino Unido", founded: 2012, engine: "Renault" },
  HRT: { city: "Madrid", country: "Espanha", founded: 2010, engine: "Cosworth" },
  Larrousse: { city: "Antony", country: "França", founded: 1987, engine: "Lamborghini" },
  Lola: { city: "Huntingdon", country: "Reino Unido", founded: 1958, engine: "Ford Cosworth" },
  March: { city: "Bicester", country: "Reino Unido", founded: 1969, engine: "Judd" },
  "Leyton House": { city: "Bicester", country: "Reino Unido", founded: 1990, engine: "Judd" },
  Dallara: { city: "Varano de' Melegari", country: "Itália", founded: 1988, engine: "Ford Cosworth" },
  Osella: { city: "Volpiano", country: "Itália", founded: 1980, engine: "Ford Cosworth" },
  Fondmetal: { city: "Palosco", country: "Itália", founded: 1991, engine: "Ford Cosworth" },
  Simtek: { city: "Banbury", country: "Reino Unido", founded: 1989, engine: "Ford Cosworth" },
  Pacific: { city: "Thetford", country: "Reino Unido", founded: 1984, engine: "Ford Cosworth" },
  Forti: { city: "Alessandria", country: "Itália", founded: 1977, engine: "Ford Cosworth" },
  "Andrea Moda": { city: "Civitanova Marche", country: "Itália", founded: 1992, engine: "Judd" },
  Lambo: { city: "Modena", country: "Itália", founded: 1991, engine: "Lamborghini" },
  "Modena Team": { city: "Modena", country: "Itália", founded: 1991, engine: "Lamborghini" },
  AGS: { city: "Gonfaron", country: "França", founded: 1986, engine: "Ford Cosworth" },
  "Euro Brun": { city: "Senago", country: "Itália", founded: 1988, engine: "Judd" },
  Rial: { city: "Fussgönheim", country: "Alemanha", founded: 1988, engine: "Ford Cosworth" },
  Onyx: { city: "Littlehampton", country: "Reino Unido", founded: 1989, engine: "Ford Cosworth" },
  Zakspeed: { city: "Niederzissen", country: "Alemanha", founded: 1985, engine: "Zakspeed" },
  Coloni: { city: "Passignano sul Trasimeno", country: "Itália", founded: 1987, engine: "Ford Cosworth" },
  RAM: { city: "Silverstone", country: "Reino Unido", founded: 1976, engine: "Hart" },
  Spirit: { city: "Slough", country: "Reino Unido", founded: 1981, engine: "Hart" },
  Toleman: { city: "Witney", country: "Reino Unido", founded: 1981, engine: "Hart" },
  ATS: { city: "Bad Dürkheim", country: "Alemanha", founded: 1977, engine: "Ford Cosworth" },
  Theodore: { city: "Hong Kong", country: "Hong Kong", founded: 1977, engine: "Ford Cosworth" },
  Fittipaldi: { city: "Reading", country: "Brasil", founded: 1974, engine: "Ford Cosworth" },
  Ensign: { city: "Burntwood", country: "Reino Unido", founded: 1973, engine: "Ford Cosworth" },
  Shadow: { city: "Northampton", country: "Reino Unido", founded: 1969, engine: "Ford Cosworth" },
}

export const HISTORICAL_TEAM_ENGINES: Record<string, Record<number, string>> = {
  Ferrari: Object.fromEntries(Array.from({ length: 47 }, (_, i) => [1980 + i, "Ferrari"])),
  McLaren: {
    ...Object.fromEntries(Array.from({ length: 4 }, (_, i) => [1980 + i, "Ford Cosworth"])),
    ...Object.fromEntries(Array.from({ length: 4 }, (_, i) => [1984 + i, "TAG Porsche"])),
    ...Object.fromEntries(Array.from({ length: 5 }, (_, i) => [1988 + i, "Honda"])),
    1993: "Ford Cosworth",
    1994: "Peugeot",
    ...Object.fromEntries(Array.from({ length: 20 }, (_, i) => [1995 + i, "Mercedes"])),
    ...Object.fromEntries(Array.from({ length: 3 }, (_, i) => [2015 + i, "Honda"])),
    ...Object.fromEntries(Array.from({ length: 3 }, (_, i) => [2018 + i, "Renault"])),
    ...Object.fromEntries(Array.from({ length: 6 }, (_, i) => [2021 + i, "Mercedes"])),
  },
  Williams: {
    ...Object.fromEntries(Array.from({ length: 4 }, (_, i) => [1980 + i, "Ford Cosworth"])),
    ...Object.fromEntries(Array.from({ length: 4 }, (_, i) => [1984 + i, "Honda"])),
    1988: "Judd",
    ...Object.fromEntries(Array.from({ length: 9 }, (_, i) => [1989 + i, "Renault"])),
    1998: "Mecachrome",
    1999: "Supertec",
    ...Object.fromEntries(Array.from({ length: 6 }, (_, i) => [2000 + i, "BMW"])),
    2006: "Cosworth",
    ...Object.fromEntries(Array.from({ length: 3 }, (_, i) => [2007 + i, "Toyota"])),
    2010: "Cosworth",
    2011: "Cosworth",
    2012: "Renault",
    2013: "Renault",
    ...Object.fromEntries(Array.from({ length: 13 }, (_, i) => [2014 + i, "Mercedes"])),
  },
  "Red Bull Racing": {
    2005: "Cosworth",
    2006: "Ferrari",
    ...Object.fromEntries(Array.from({ length: 9 }, (_, i) => [2007 + i, "Renault"])),
    ...Object.fromEntries(Array.from({ length: 3 }, (_, i) => [2016 + i, "TAG Heuer"])),
    ...Object.fromEntries(Array.from({ length: 3 }, (_, i) => [2019 + i, "Honda"])),
    ...Object.fromEntries(Array.from({ length: 4 }, (_, i) => [2022 + i, "Honda RBPT"])),
    2026: "Red Bull Ford",
  },
  Mercedes: Object.fromEntries(Array.from({ length: 17 }, (_, i) => [2010 + i, "Mercedes"])),
  Renault: {
    ...Object.fromEntries(Array.from({ length: 9 }, (_, i) => [1977 + i, "Renault"])),
    ...Object.fromEntries(Array.from({ length: 10 }, (_, i) => [2002 + i, "Renault"])),
    ...Object.fromEntries(Array.from({ length: 5 }, (_, i) => [2016 + i, "Renault"])),
  },
  Alpine: {
    ...Object.fromEntries(Array.from({ length: 5 }, (_, i) => [2021 + i, "Renault"])),
    2026: "Mercedes",
  },
  "Aston Martin": {
    ...Object.fromEntries(Array.from({ length: 5 }, (_, i) => [2021 + i, "Mercedes"])),
    2026: "Honda",
  },
  "Force India": {
    2008: "Ferrari",
    ...Object.fromEntries(Array.from({ length: 10 }, (_, i) => [2009 + i, "Mercedes"])),
  },
  "Racing Point": Object.fromEntries(Array.from({ length: 3 }, (_, i) => [2018 + i, "BWT Mercedes"])),
  "Toro Rosso": {
    2006: "Cosworth",
    ...Object.fromEntries(Array.from({ length: 7 }, (_, i) => [2007 + i, "Ferrari"])),
    2014: "Renault",
    2015: "Renault",
    2016: "Ferrari",
    2017: "Renault",
    2018: "Honda",
    2019: "Honda",
  },
  AlphaTauri: {
    2020: "Honda",
    2021: "Honda",
    2022: "Honda RBPT",
    2023: "Honda RBPT",
  },
  RB: { 2024: "Honda RBPT" },
  "Racing Bulls": {
    2025: "Honda RBPT",
    2026: "Red Bull Ford",
  },
  Sauber: {
    1993: "Ilmor",
    1994: "Mercedes",
    1995: "Ford Cosworth",
    1996: "Ford Cosworth",
    ...Object.fromEntries(Array.from({ length: 9 }, (_, i) => [1997 + i, "Petronas"])),
    ...Object.fromEntries(Array.from({ length: 9 }, (_, i) => [2010 + i, "Ferrari"])),
  },
  "Sauber Clássica": Object.fromEntries(Array.from({ length: 9 }, (_, i) => [1997 + i, "Petronas"])),
  "BMW Sauber": Object.fromEntries(Array.from({ length: 4 }, (_, i) => [2006 + i, "BMW"])),
  "Alfa Romeo": Object.fromEntries(Array.from({ length: 6 }, (_, i) => [2018 + i, "Ferrari"])),
  "Kick Sauber": { 2024: "Ferrari", 2025: "Ferrari" },
  Audi: { 2026: "Audi" },
  Haas: Object.fromEntries(Array.from({ length: 11 }, (_, i) => [2016 + i, "Ferrari"])),
  "Haas F1 Team": Object.fromEntries(Array.from({ length: 11 }, (_, i) => [2016 + i, "Ferrari"])),
  Cadillac: { 2026: "Ferrari" },
  Benetton: {
    1986: "BMW",
    ...Object.fromEntries(Array.from({ length: 8 }, (_, i) => [1987 + i, "Ford Cosworth"])),
    ...Object.fromEntries(Array.from({ length: 3 }, (_, i) => [1995 + i, "Renault"])),
    ...Object.fromEntries(Array.from({ length: 3 }, (_, i) => [1998 + i, "Playlife"])),
    2001: "Renault",
  },
  Jordan: {
    1991: "Ford Cosworth",
    1992: "Yamaha",
    1993: "Hart",
    1994: "Hart",
    ...Object.fromEntries(Array.from({ length: 3 }, (_, i) => [1995 + i, "Peugeot"])),
    ...Object.fromEntries(Array.from({ length: 3 }, (_, i) => [1998 + i, "Mugen-Honda"])),
    2001: "Honda",
    2002: "Honda",
    2003: "Ford Cosworth",
    2004: "Ford Cosworth",
    2005: "Toyota",
  },
  Lotus: {
    ...Object.fromEntries(Array.from({ length: 4 }, (_, i) => [1980 + i, "Ford Cosworth"])),
    ...Object.fromEntries(Array.from({ length: 4 }, (_, i) => [1983 + i, "Renault"])),
    1987: "Honda",
    1988: "Honda",
    1989: "Judd",
    1990: "Lamborghini",
    1991: "Judd",
    1992: "Ford Cosworth",
    1993: "Ford Cosworth",
    1994: "Mugen-Honda",
    2010: "Cosworth",
    2011: "Renault",
  },
  "Team Lotus": {
    ...Object.fromEntries(Array.from({ length: 4 }, (_, i) => [1980 + i, "Ford Cosworth"])),
    ...Object.fromEntries(Array.from({ length: 4 }, (_, i) => [1983 + i, "Renault"])),
    1987: "Honda",
    1988: "Honda",
    1989: "Judd",
    1990: "Lamborghini",
    1991: "Judd",
    1992: "Ford Cosworth",
    1993: "Ford Cosworth",
    1994: "Mugen-Honda",
    2011: "Renault",
  },
  "Lotus F1": {
    ...Object.fromEntries(Array.from({ length: 3 }, (_, i) => [2012 + i, "Renault"])),
    2015: "Mercedes",
  },
  Brabham: {
    1980: "Ford Cosworth",
    1981: "Ford Cosworth",
    ...Object.fromEntries(Array.from({ length: 6 }, (_, i) => [1982 + i, "BMW"])),
    1989: "Judd",
    1990: "Judd",
    1991: "Yamaha",
    1992: "Judd",
  },
  Tyrrell: {
    ...Object.fromEntries(Array.from({ length: 6 }, (_, i) => [1980 + i, "Ford Cosworth"])),
    1985: "Renault",
    1986: "Renault",
    ...Object.fromEntries(Array.from({ length: 4 }, (_, i) => [1987 + i, "Ford Cosworth"])),
    1991: "Honda",
    1992: "Ilmor",
    ...Object.fromEntries(Array.from({ length: 4 }, (_, i) => [1993 + i, "Yamaha"])),
    1997: "Ford Cosworth",
    1998: "Ford Cosworth",
  },
  Ligier: {
    1980: "Ford Cosworth",
    1981: "Matra",
    1982: "Matra",
    1983: "Ford Cosworth",
    ...Object.fromEntries(Array.from({ length: 3 }, (_, i) => [1984 + i, "Renault"])),
    1987: "Megatron",
    1988: "Judd",
    1989: "Ford Cosworth",
    1990: "Ford Cosworth",
    1991: "Lamborghini",
    ...Object.fromEntries(Array.from({ length: 3 }, (_, i) => [1992 + i, "Renault"])),
    1995: "Mugen-Honda",
    1996: "Mugen-Honda",
  },
  Minardi: {
    ...Object.fromEntries(Array.from({ length: 3 }, (_, i) => [1985 + i, "Motori Moderni"])),
    ...Object.fromEntries(Array.from({ length: 3 }, (_, i) => [1988 + i, "Ford Cosworth"])),
    1991: "Ferrari",
    1992: "Lamborghini",
    1993: "Ford Cosworth",
    1994: "Ford Cosworth",
    1995: "Mugen-Honda",
    ...Object.fromEntries(Array.from({ length: 4 }, (_, i) => [1996 + i, "Ford Cosworth"])),
    2000: "Fondmetal",
    2001: "European",
    2002: "Asiatech",
    ...Object.fromEntries(Array.from({ length: 3 }, (_, i) => [2003 + i, "Cosworth"])),
  },
  Arrows: {
    ...Object.fromEntries(Array.from({ length: 4 }, (_, i) => [1980 + i, "Ford Cosworth"])),
    ...Object.fromEntries(Array.from({ length: 3 }, (_, i) => [1984 + i, "BMW"])),
    1987: "Megatron",
    1988: "Megatron",
    1989: "Ford Cosworth",
    1990: "Ford Cosworth",
    1996: "Hart",
    1997: "Yamaha",
    1998: "Arrows",
    1999: "Arrows",
    2000: "Supertec",
    2001: "Asiatech",
    2002: "Cosworth",
  },
  Footwork: {
    1991: "Porsche",
    1992: "Mugen-Honda",
    1993: "Mugen-Honda",
    1994: "Ford Cosworth",
    1995: "Ford Cosworth",
    1996: "Hart",
  },
  Prost: {
    1997: "Mugen-Honda",
    ...Object.fromEntries(Array.from({ length: 3 }, (_, i) => [1998 + i, "Peugeot"])),
    2001: "Acer",
  },
  Stewart: Object.fromEntries(Array.from({ length: 3 }, (_, i) => [1997 + i, "Ford"])),
  Jaguar: Object.fromEntries(Array.from({ length: 5 }, (_, i) => [2000 + i, "Cosworth"])),
  BAR: {
    1999: "Supertec",
    ...Object.fromEntries(Array.from({ length: 6 }, (_, i) => [2000 + i, "Honda"])),
  },
  "Lucky Strike BAR Honda": Object.fromEntries(Array.from({ length: 6 }, (_, i) => [2000 + i, "Honda"])),
  "BAR Honda": Object.fromEntries(Array.from({ length: 6 }, (_, i) => [2000 + i, "Honda"])),
  Honda: Object.fromEntries(Array.from({ length: 3 }, (_, i) => [2006 + i, "Honda"])),
  Brawn: { 2009: "Mercedes" },
  Toyota: Object.fromEntries(Array.from({ length: 8 }, (_, i) => [2002 + i, "Toyota"])),
  "Super Aguri": Object.fromEntries(Array.from({ length: 3 }, (_, i) => [2006 + i, "Honda"])),
  Spyker: { 2007: "Ferrari" },
  "Spyker MF1": { 2006: "Toyota" },
  MF1: { 2006: "Toyota" },
  Midland: { 2006: "Toyota" },
  Virgin: { 2010: "Cosworth", 2011: "Cosworth" },
  Marussia: {
    ...Object.fromEntries(Array.from({ length: 2 }, (_, i) => [2012 + i, "Cosworth"])),
    2014: "Ferrari",
  },
  "Manor Marussia": {
    2015: "Ferrari",
    2016: "Mercedes",
  },
  "Manor Racing": { 2016: "Mercedes" },
  Caterham: Object.fromEntries(Array.from({ length: 3 }, (_, i) => [2012 + i, "Renault"])),
  HRT: Object.fromEntries(Array.from({ length: 3 }, (_, i) => [2010 + i, "Cosworth"])),
  Larrousse: {
    1987: "Ford Cosworth",
    1988: "Ford Cosworth",
    1989: "Lamborghini",
    1990: "Lamborghini",
    1991: "Ford Cosworth",
    1992: "Lamborghini",
    1993: "Ford Cosworth",
    1994: "Ford Cosworth",
  },
  March: {
    1987: "Ford Cosworth",
    1988: "Ford Cosworth",
    1989: "Judd",
    1990: "Judd",
    1992: "Ilmor",
  },
  "Leyton House": {
    1990: "Judd",
    1991: "Ilmor",
  },
  Dallara: {
    ...Object.fromEntries(Array.from({ length: 3 }, (_, i) => [1988 + i, "Ford Cosworth"])),
    1991: "Judd",
    1992: "Ferrari",
  },
  Osella: {
    ...Object.fromEntries(Array.from({ length: 4 }, (_, i) => [1980 + i, "Ford Cosworth"])),
    ...Object.fromEntries(Array.from({ length: 5 }, (_, i) => [1984 + i, "Alfa Romeo"])),
    1989: "Ford Cosworth",
    1990: "Ford Cosworth",
  },
  Fondmetal: { 1991: "Ford Cosworth", 1992: "Ford Cosworth" },
  Simtek: { 1994: "Ford Cosworth", 1995: "Ford Cosworth" },
  Pacific: { 1994: "Ilmor", 1995: "Ford Cosworth" },
  Forti: { 1995: "Ford Cosworth", 1996: "Ford Cosworth" },
  "Andrea Moda": { 1992: "Judd" },
  Lambo: { 1991: "Lamborghini" },
  "Modena Team": { 1991: "Lamborghini" },
  AGS: {
    1986: "Motori Moderni",
    ...Object.fromEntries(Array.from({ length: 5 }, (_, i) => [1987 + i, "Ford Cosworth"])),
  },
  "Euro Brun": Object.fromEntries(Array.from({ length: 3 }, (_, i) => [1988 + i, "Judd"])),
  Rial: { 1988: "Ford Cosworth", 1989: "Ford Cosworth" },
  Onyx: { 1989: "Ford Cosworth", 1990: "Ford Cosworth" },
  Zakspeed: {
    ...Object.fromEntries(Array.from({ length: 4 }, (_, i) => [1985 + i, "Zakspeed"])),
    1989: "Yamaha",
  },
  Coloni: {
    ...Object.fromEntries(Array.from({ length: 3 }, (_, i) => [1987 + i, "Ford Cosworth"])),
    1990: "Subaru",
    1991: "Ford Cosworth",
  },
  RAM: {
    1983: "Ford Cosworth",
    1984: "Hart",
    1985: "Hart",
  },
  Spirit: {
    1983: "Honda",
    1984: "Hart",
    1985: "Hart",
  },
  Toleman: Object.fromEntries(Array.from({ length: 5 }, (_, i) => [1981 + i, "Hart"])),
  ATS: {
    ...Object.fromEntries(Array.from({ length: 3 }, (_, i) => [1980 + i, "Ford Cosworth"])),
    1983: "BMW",
    1984: "BMW",
  },
  Theodore: Object.fromEntries(Array.from({ length: 3 }, (_, i) => [1981 + i, "Ford Cosworth"])),
  Fittipaldi: Object.fromEntries(Array.from({ length: 3 }, (_, i) => [1980 + i, "Ford Cosworth"])),
  Ensign: Object.fromEntries(Array.from({ length: 3 }, (_, i) => [1980 + i, "Ford Cosworth"])),
  Shadow: { 1980: "Ford Cosworth" },
}

export function getTeamEngine(
  teamName: string | null | undefined,
  season?: number,
  fallbackEngine?: string | null,
  series: SeriesCategory | string = "f1",
): string {
  if (!teamName) return fallbackEngine || "—"
  const normalizedSeries = normalizeSeriesCategory(series)
  if (normalizedSeries === "f2" || normalizedSeries === "f3") {
    return fallbackEngine && fallbackEngine !== "—" ? fallbackEngine : "—"
  }
  const trimmed = teamName.trim()
  const canonical = TEAM_ALIASES[trimmed.toLowerCase()] || trimmed

  // 1. Resolução temporal prioritária em HISTORICAL_TEAM_ENGINES
  if (season && HISTORICAL_TEAM_ENGINES[canonical]?.[season]) {
    return HISTORICAL_TEAM_ENGINES[canonical][season]
  }
  if (season && HISTORICAL_TEAM_ENGINES[trimmed]?.[season]) {
    return HISTORICAL_TEAM_ENGINES[trimmed][season]
  }

  // 2. Resolução temporal via catálogo histórico temporal (OP-08.08H)
  if (season) {
    const historical = getTeamMetadata(teamName, season)
    if (historical?.engine && historical.engine !== "—") {
      return historical.engine
    }
  }

  // 3. Fallback informado pelo backend se válido e não-genérico
  if (fallbackEngine && fallbackEngine !== "—") return fallbackEngine

  // 4. Fallback estático contemporâneo
  return TEAM_METADATA_FALLBACK[canonical]?.engine || TEAM_METADATA_FALLBACK[trimmed]?.engine || "—"
}

export function getTeamMetadata(
  teamName: string | null | undefined,
  season?: number,
  series: SeriesCategory | string = "f1",
): TeamMetadataInfo | null {
  if (!teamName) return null
  const normalizedSeries = normalizeSeriesCategory(series)
  if (normalizedSeries === "f2" || normalizedSeries === "f3") {
    return null
  }
  const trimmed = teamName.trim()
  const canonical = TEAM_ALIASES[trimmed.toLowerCase()] || trimmed
  const lowerCanonical = canonical.toLowerCase()
  const lowerTrimmed = trimmed.toLowerCase()

  // 1. Resolução temporal se season fornecida
  if (season !== undefined && season !== null) {
    const match = HISTORICAL_TEAM_METADATA.find((entry) => {
      const matchName =
        entry.canonicalName.toLowerCase() === lowerCanonical ||
        entry.canonicalName.toLowerCase() === lowerTrimmed ||
        entry.displayName.toLowerCase() === lowerTrimmed
      return matchName && season >= entry.validFrom && season <= entry.validUntil
    })

    if (match) {
      return {
        city: match.baseCity,
        country: match.baseCountry,
        founded: match.foundedYear ?? 0,
        engine: match.engineManufacturer,
        canonicalName: match.canonicalName,
        displayName: match.displayName,
        entityType: match.entityType,
        baseCity: match.baseCity,
        baseCountry: match.baseCountry,
        engineManufacturer: match.engineManufacturer,
        engineModel: match.engineModel,
        foundedYear: match.foundedYear,
        foundationEntity: match.foundationEntity,
        validFrom: match.validFrom,
        validUntil: match.validUntil,
        competitionScope: match.competitionScope,
        sourceStatus: match.sourceStatus,
        sourceReference: match.sourceReference,
        notes: match.notes,
      }
    }
  }

  // 2. Fallback estático retrocompatível se season não informada ou sem correspondência temporal
  const fallback = TEAM_METADATA_FALLBACK[canonical] || TEAM_METADATA_FALLBACK[trimmed]
  if (fallback) {
    return {
      ...fallback,
      canonicalName: canonical,
      displayName: trimmed,
      baseCity: fallback.city,
      baseCountry: fallback.country,
      engineManufacturer: fallback.engine,
      foundedYear: fallback.founded,
    }
  }

  return null
}

export function formatTeamHeadquarters(city?: string | null, country?: string | null, teamName?: string | null, season?: number): string {
  if (teamName && season) {
    const meta = getTeamMetadata(teamName, season)
    if (meta?.city && meta?.country) return `${meta.city}, ${formatCountry(meta.country)}`
    if (meta?.country) return formatCountry(meta.country)
  }
  if (city && country) return `${city}, ${formatCountry(country)}`
  if (country) return formatCountry(country)
  if (teamName) {
    const meta = getTeamMetadata(teamName)
    if (meta?.city && meta?.country) return `${meta.city}, ${formatCountry(meta.country)}`
    if (meta?.country) return formatCountry(meta.country)
  }
  return "—"
}


const MERCEDES_DISPLAY_ALIASES = new Set([
  "mercedes",
  "mercedes-benz",
  "mercedes gp",
  "mercedes gp petronas f1 team",
  "mercedes-amg",
  "mercedes-amg petronas",
  "mercedes-amg petronas f1 team",
  "mercedes-amg petronas motorsport",
  "mercedes-amg petronas formula one team",
])

export function displayTeamName(
  name: string | null,
  season?: number,
  series: SeriesCategory | string = "f1",
): string {
  if (!name) return ""
  const trimmed = name.trim()
  const normalized = trimmed.toLowerCase()
  const normalizedSeries = normalizeSeriesCategory(series)

  if (normalizedSeries === "f2" || normalizedSeries === "f3") {
    return F2_F3_TEAM_ALIASES[normalized] || trimmed
  }

  if (normalized === "rb" || normalized === "racing bulls" || normalized === "racing bulls f1 team" || normalized === "vcarb") {
    if (season === 2024) return "Visa Cash App RB Formula One Team"
    if (season && season >= 2025) return "Visa Cash App Racing Bulls F1 Team"
    return "Racing Bulls F1 Team"
  }
  if (normalized === "alphatauri" || normalized === "scuderia alphatauri") {
    return "Scuderia AlphaTauri"
  }
  if (MERCEDES_DISPLAY_ALIASES.has(normalized)) {
    if (season && season >= 1954 && season <= 1955) return "Mercedes-Benz"
    if (season && season >= 2010 && season <= 2011) return "Mercedes GP Petronas F1 Team"
    if (season && season >= 2012 && season <= 2017) return "Mercedes-AMG Petronas F1 Team"
    if (season && season >= 2018 && season <= 2019) return "Mercedes-AMG Petronas Motorsport"
    if (season && season >= 2020 && season <= 2025) return "Mercedes-AMG Petronas F1 Team"
    if (season === 2026) return "Mercedes-AMG PETRONAS Formula One Team"
    return name
  }
  if (normalized === "toro rosso") {
    return "Scuderia Toro Rosso"
  }
  
  if (normalized === "alpine" || normalized === "alpine f1 team" || normalized === "bwt alpine" || normalized === "bwt alpine f1 team") {
    if (season === 2021) return "Alpine F1 Team"
    if (season && season >= 2022) return "BWT Alpine F1 Team"
    return "BWT Alpine F1 Team"
  }
  if (normalized === "lotus f1") {
    return "Lotus F1 Team"
  }
  if (normalized === "renault") {
    if (season && season >= 1977 && season <= 1985) return "Equipe Renault Elf"
    if (season && season >= 2002 && season <= 2006) return "Mild Seven Renault F1 Team"
    if (season && season >= 2007 && season <= 2009) return "ING Renault F1 Team"
    if (season === 2010) return "Renault F1 Team"
    if (season === 2011) return "Lotus Renault GP"
    if (season && season >= 2016 && season <= 2018) return "Renault Sport Formula One Team"
    if (season === 2019) return "Renault F1 Team"
    if (season === 2020) return "Renault DP World F1 Team"
    return "Renault F1 Team"
  }

  if (normalized === "racing point force india" || normalized === "racing point force india f1 team") {
    return "Racing Point Force India F1 Team"
  }
  if (normalized === "force india" || normalized === "sahara force india" || normalized === "force india f1 team" || normalized === "sahara force india f1 team") {
    if (season && season >= 2012 && season <= 2018) return "Sahara Force India F1 Team"
    return "Force India F1 Team"
  }
  if (normalized === "racing point" || normalized === "racing point f1 team") {
    if (season === 2019) return "SportPesa Racing Point F1 Team"
    if (season === 2020) return "BWT Racing Point F1 Team"
    return "Racing Point F1 Team"
  }
  if (normalized === "aston martin" || normalized === "aston martin aramco" || normalized === "aston martin f1 team") {
    if (season && season >= 1959 && season <= 1960) return "Aston Martin"
    if (season === 2021) return "Aston Martin Cognizant F1 Team"
    if (season === 2022 || season === 2023) return "Aston Martin Aramco Cognizant F1 Team"
    if (season && season >= 2024) return "Aston Martin Aramco F1 Team"
    return "Aston Martin Aramco F1 Team"
  }
  if (normalized === "sauber" || normalized === "kick sauber" || normalized === "stake f1 team") {
    if (season === 2024 || season === 2025) return "Stake F1 Team Kick Sauber"
    if (season === 1993) return "Team Sauber Formula 1"
    if (season && season >= 1994 && season <= 2005) return "Sauber"
    if (season && season >= 2006 && season <= 2010) return "BMW Sauber F1 Team"
    if (season && season >= 2011 && season <= 2017) return "Sauber F1 Team"
    if (season === 2018) return "Alfa Romeo Sauber F1 Team"
    if (season === 2019) return "Alfa Romeo Racing"
    if (season === 2020 || season === 2021) return "Alfa Romeo Racing ORLEN"
    if (season === 2022) return "Alfa Romeo F1 Team ORLEN"
    if (season === 2023) return "Alfa Romeo F1 Team Stake"
    return "Kick Sauber F1 Team"
  }
  if (normalized === "audi" || normalized === "audi revolut f1 team") {
    if (season && season >= 2026) return "Audi Revolut F1 Team"
    return "Audi Revolut F1 Team"
  }
  if (normalized === "cadillac" || normalized === "cadillac formula 1 team") {
    if (season && season >= 2026) return "Cadillac Formula 1 Team"
    return "Cadillac Formula 1 Team"
  }
  if (normalized === "bmw sauber") return "BMW Sauber F1 Team"
  if (normalized === "virgin") {
    if (season === 2010) return "Virgin Racing"
    if (season === 2011) return "Marussia Virgin"
    return "Virgin Racing"
  }
  if (normalized === "marussia") return "Marussia F1 Team"
  if (normalized === "manor marussia") {
    if (season === 2015) return "Manor Marussia F1 Team"
    if (season && season >= 2016) return "Manor Racing"
    return "Manor Racing"
  }
  if (normalized === "lotus") {
    if (season === 2010) return "Lotus Racing"
    if (season === 2011) return "Team Lotus"
    if (season && season >= 1968 && season <= 1971) return "Gold Leaf Team Lotus"
    if (season && season >= 1972 && season <= 1978) return "John Player Team Lotus"
    if (season === 1979) return "Martini Racing Team Lotus"
    if (season === 1980) return "Team Essex Lotus"
    if (season && season >= 1981 && season <= 1986) return "John Player Team Lotus"
    if (season && season >= 1987 && season <= 1990) return "Camel Team Lotus"
    return "Team Lotus"
  }
  if (normalized === "caterham") return "Caterham F1 Team"
  if (normalized === "hrt") {
    if (season === 2010) return "Hispania Racing Team"
    return "HRT F1 Team"
  }
  if (
    normalized === "brawn" ||
    normalized === "brawn gp" ||
    normalized === "brawn gp formula 1 team" ||
    normalized === "brawn gp formula one team"
  ) {
    return "Brawn GP Formula 1 Team"
  }
  if (normalized === "toyota") {
    if (season === 2002) return "Toyota Racing"
    if (season && season >= 2003 && season <= 2009) return "Panasonic Toyota Racing"
    return "Panasonic Toyota Racing"
  }
  if (normalized === "honda") {
    if (season && season >= 1964 && season <= 1968) return "Honda F1 Team"
    if (season && season >= 2006 && season <= 2008) return "Honda Racing F1 Team"
    return name
  }
  if (normalized === "super aguri") {
    return "Super Aguri F1 Team"
  }
  if (normalized === "spyker") {
    return "Spyker F1 Team"
  }
  if (normalized === "spyker mf1") return "Spyker MF1 Racing"
  if (normalized === "mf1") return "MF1 Racing"
  if (normalized === "bar" || normalized === "bar honda") {
    if (season === 1999) return "British American Racing"
    return "Lucky Strike BAR Honda"
  }
  if (normalized === "jordan") {
    if (season === 1991) return "Team 7UP Jordan"
    if (season && season >= 1992 && season <= 1993) return "Sasol Jordan"
    if (season && season >= 1994 && season <= 1995) return "Jordan Grand Prix"
    if (season && season >= 1996 && season <= 2002) return "Jordan Grand Prix Buzzin Hornets"
    if (season && season >= 2003 && season <= 2005) return "Jordan Grand Prix Bitten Hisses"
    return "Jordan Grand Prix"
  }
  if (normalized === "jaguar") {
    if (season === 2000) return "Jaguar Racing Beck"
    if (season === 2001) return "Jaguar Racing HSBC"
    return "Jaguar Racing"
  }
  if (normalized === "footwork") return "Arrows Footwork"
  if (normalized === "arrows") {
    if (season && season >= 1978 && season <= 1990) return "Arrows Grand Prix International"
    if (season && season >= 2000 && season <= 2002) return "Orange Arrows"
    return "Arrows"
  }
  if (normalized === "benetton") {
    if (season && season >= 1986 && season <= 1990) return "Benetton Formula United Colors of Benetton"
    if (season && season >= 1991 && season <= 1993) return "Camel Benetton Ford"
    if (season && season >= 1994 && season <= 2001) return "Benetton Formula Mild Seven"
    return "Benetton Formula"
  }
  if (normalized === "prost") {
    if (season === 1997) return "Prost Grand Prix Formula One Team"
    if (season && season >= 1998 && season <= 2000) return "Prost Grand Prix Yahoo!"
    if (season === 2001) return "Prost Grand Prix Acer"
    return "Prost Grand Prix"
  }
  if (normalized === "stewart") {
    if (season === 1997) return "Stewart Grand Prix Formula One Team"
    if (season === 1998) return "Stewart Grand Prix MCI Worldcom"
    if (season === 1999) return "Stewart Lear"
    return "Stewart Grand Prix"
  }
  if (normalized === "tyrrell") {
    if (season === 1970) return "Tyrrell Racing Organisation"
    if (season && season >= 1971 && season <= 1978) return "Elf Team Tyrrell"
    if (season === 1979) return "Team Tyrrell"
    if (season === 1980) return "Candy Team Tyrrell"
    if (season === 1981) return "Tyrrell Racing Team"
    if (season === 1982) return "Team Tyrrell"
    if (season === 1983) return "Benetton Tyrrell Team"
    if (season === 1984) return "Tyrrell Racing Organisation"
    if (season === 1985) return "Tyrrell Team"
    if (season && season >= 1986 && season <= 1987) return "Data General Team Tyrrell"
    if (season && season >= 1988 && season <= 1990) return "Tyrrell Racing Organisation"
    if (season === 1991) return "Braun Tyrrell Honda"
    if (season && season >= 1992 && season <= 1993) return "Tyrrell Racing Organisation"
    if (season && season >= 1994 && season <= 1998) return "Tyrrell Mild Seven"
    return "Tyrrell Racing"
  }
  if (normalized === "ligier") {
    if (season && season >= 1976 && season <= 1985) return "Ligier F1 Team Gitanes"
    if (season && season >= 1986 && season <= 1992) return "Ligier Gitanes Blondes"
    if (season && season >= 1993 && season <= 1996) return "Ligier F1 Gauloises"
    return "Equipe Ligier"
  }
  if (normalized === "forti") {
    return "Forti Corse"
  }
  if (normalized === "pacific") {
    return "Pacific Grand Prix"
  }
  if (normalized === "simtek") {
    return "MTV Simtek Ford"
  }
  if (normalized === "leyton house") {
    return "Leyton House Racing"
  }
  if (normalized === "fondmetal") {
    return "Fondmetal Corse"
  }
  if (normalized === "lambo" || normalized === "modena team") {
    return "Modena Team Lambo"
  }
  if (normalized === "fittipaldi") {
    if (season && season >= 1975 && season <= 1979) return "Copersucar-Fittipaldi"
    return "Fittipaldi Automotive"
  }
  if (normalized === "theodore") {
    return "Theodore Racing"
  }
  if (normalized === "ensign") {
    return "Team Ensign"
  }
  if (normalized === "shadow") {
    return "Shadow Racing Cars"
  }
  if (normalized === "ats") {
    if (season === 1963) return "Automobili Turismo e Sport"
    if (season && season >= 1977 && season <= 1984) return "ATS Wheels F1 Team"
    return "ATS"
  }
  if (normalized === "andrea moda") {
    return "Andrea Moda Formula"
  }
  if (normalized === "minardi") {
    if (season && season >= 2001 && season <= 2005) return "Minardi European"
    return "Minardi F1 Team"
  }
  if (normalized === "williams" || normalized === "williams racing") {
    if (season && season >= 1975 && season <= 1976) return "Frank Williams Racing Cars"
    if (season && season >= 1977 && season <= 1993) return "Williams Grand Prix Engineering"
    if (season && season >= 1994 && season <= 1997) return "Rothmans Williams Renault"
    if (season && season >= 1998 && season <= 1999) return "Winfield Williams"
    if (season && season >= 2000 && season <= 2005) return "BMW WilliamsF1 Team"
    if (season === 2006) return "WilliamsF1 Team"
    if (season && season >= 2007 && season <= 2011) return "AT&T Williams"
    if (season && season >= 2012 && season <= 2013) return "Williams F1 Team"
    if (season && season >= 2014 && season <= 2018) return "Williams Martini Racing"
    if (season === 2019) return "ROKiT Williams Racing"
    if (season && season >= 2020 && season <= 2024) return "Williams Racing"
    if (season && season >= 2025) return "Atlassian Williams F1 Team"
    return "Williams Racing"
  }

  if (normalized === "haas" || normalized === "haas f1 team") {
    if (season && season >= 2016 && season <= 2018) return "Haas F1 Team"
    if (season === 2019) return "Rich Energy Haas F1 Team"
    if (season === 2020) return "Haas F1 Team"
    if (season === 2021) return "Uralkali Haas F1 Team"
    if (season === 2022) return "Haas F1 Team"
    if (season && season >= 2023) return "MoneyGram Haas F1 Team"
    return "Haas F1 Team"
  }

  if (normalized === "alfa romeo" || normalized === "alfa romeo f1 team") {
    if (season && season >= 1950 && season <= 1951) return "Alfa Romeo"
    if (season === 1979) return "Autodelta"
    if (season && season >= 1980 && season <= 1983) return "Marlboro Team Alfa Romeo"
    if (season && season >= 1984 && season <= 1985) return "Benetton Team Alfa Romeo"
    if (season === 2019) return "Alfa Romeo Racing"
    if (season && season >= 2020 && season <= 2021) return "Alfa Romeo Racing ORLEN"
    if (season === 2022) return "Alfa Romeo F1 Team ORLEN"
    if (season === 2023) return "Alfa Romeo F1 Team Stake"
    return "Alfa Romeo"
  }

  if (normalized === "red bull" || normalized === "red bull racing" || normalized === "oracle red bull racing") {
    if (season && season >= 2013 && season <= 2015) return "Infiniti Red Bull Racing"
    if (season && season >= 2018 && season <= 2020) return "Aston Martin Red Bull Racing"
    if (season === 2021) return "Red Bull Racing Honda"
    if (season && season >= 2022) return "Oracle Red Bull Racing"
    if (!season) return "Oracle Red Bull Racing"
    return "Red Bull Racing"
  }

  if (normalized === "ferrari" || normalized === "scuderia ferrari" || normalized === "scuderia ferrari hp") {
    // Em 2011 o sufixo Marlboro foi removido após o GP da Grã-Bretanha (Silverstone); resolução anual adota Scuderia Ferrari a partir de 2011.
    if (season && season >= 1997 && season <= 2010) return "Scuderia Ferrari Marlboro"
    if (season && season >= 2019 && season <= 2021) return "Scuderia Ferrari Mission Winnow"
    if (season && season >= 2024) return "Scuderia Ferrari HP"
    if (!season) return "Scuderia Ferrari HP"
    return "Scuderia Ferrari"
  }

  if (normalized === "mclaren" || normalized === "mclaren f1 team") {
    if (season && season >= 1966 && season <= 1971) return "Bruce McLaren Motor Racing"
    if (season && season >= 1972 && season <= 1973) return "Yardley Team McLaren"
    if (season && season >= 1974 && season <= 1977) return "Marlboro Team Texaco"
    if (season && season >= 1978 && season <= 1980) return "Marlboro Team McLaren"
    if (season && season >= 1981 && season <= 1996) return "Marlboro McLaren International"
    if (season && season >= 1997 && season <= 2005) return "West McLaren Mercedes"
    if (season === 2006) return "Team McLaren Mercedes"
    if (season && season >= 2007 && season <= 2013) return "Vodafone McLaren Mercedes"
    if (season === 2014) return "McLaren Mercedes"
    if (season && season >= 2015 && season <= 2017) return "McLaren Honda"
    if (season && season >= 2026) return "McLaren Mastercard F1 Team"
    return "McLaren F1 Team"
  }

  // Onda 2 (1950-1969) e Onda 3 (1970-1993): delimitacao estrita por temporada
  if (normalized === "brabham") {
    if (season && season >= 1962 && season <= 1968) return "Brabham Racing Organisation"
    if (season && ((season >= 1969 && season <= 1974) || (season >= 1989 && season <= 1992))) {
      return "Motor Racing Developments"
    }
    if (season && season >= 1975 && season <= 1977) return "Martini Racing"
    if (season && season >= 1978 && season <= 1982) return "Parmalat Racing Team"
    if (season === 1983) return "Fila Sport"
    if (season === 1984) return "MRD International"
    if (season && season >= 1985 && season <= 1987) return "Motor Racing Developments Ltd."
    return name
  }
  if (normalized === "brm") {
    if (season && ((season >= 1951 && season <= 1953) || (season >= 1956 && season <= 1969))) {
      return "British Racing Motors"
    }
    if (season && season >= 1970 && season <= 1971) return "Yardley Team BRM"
    if (season && season >= 1972 && season <= 1973) return "Marlboro BRM"
    if (season === 1974) return "Team Motul BRM"
    if (season && season >= 1975 && season <= 1977) return "Stanley BRM"
    return name
  }
  if (normalized === "cooper") {
    if (season && season >= 1950 && season <= 1969) return "Cooper Car Company"
    return name
  }
  if (normalized === "maserati") {
    if (season && season >= 1950 && season <= 1960) return "Officine Alfieri Maserati"
    return name
  }
  if (normalized === "vanwall") {
    if (season && season >= 1954 && season <= 1960) return "Vandervell Products"
    return name
  }
  if (normalized === "connaught") {
    if (season && season >= 1952 && season <= 1959) return "Connaught Engineering"
    return name
  }
  if (normalized === "gordini") {
    if (season && season >= 1952 && season <= 1956) return "Equipe Gordini"
    return name
  }
  if (normalized === "simca") {
    if (season && season >= 1950 && season <= 1953) return "Simca-Gordini"
    return name
  }
  if (normalized === "alta") {
    if (season && season >= 1950 && season <= 1952) return "Alta Car and Engineering Co."
    return name
  }
  if (normalized === "era") {
    if (season && season >= 1950 && season <= 1952) return "English Racing Automobiles"
    return name
  }
  if (normalized === "veritas") {
    if (season && season >= 1951 && season <= 1953) return "Veritas"
    return name
  }
  if (normalized === "afm") {
    if (season && season >= 1952 && season <= 1953) return "Alex von Falkenhausen Motorenbau"
    return name
  }
  if (normalized === "bmw") {
    if (season && season >= 1952 && season <= 1953) return "BMW"
    return name
  }
  if (normalized === "frazer nash") {
    if (season === 1952) return "Frazer Nash"
    return name
  }
  if (normalized === "matra") {
    if (season === 1967) return "Matra Sports"
    if (season && season >= 1968 && season <= 1969) return "Matra International"
    if (season && season >= 1970 && season <= 1972) return "Equipe Matra Sports"
    return name
  }
  if (normalized === "talbot-lago") {
    if (season && season >= 1950 && season <= 1951) return "Automobiles Talbot-Darracq SA"
    return name
  }
  if (normalized === "lancia") {
    if (season && season >= 1954 && season <= 1955) return "Scuderia Lancia"
    return name
  }
  if (normalized === "hwm") {
    if (season && season >= 1951 && season <= 1954) return "Hersham and Walton Motors"
    return name
  }
  if (normalized === "osca") {
    if (season && season >= 1951 && season <= 1958) return "Officine Specializzate Costruzione Automobili"
    return name
  }
  if (normalized === "milano") {
    if (season && season >= 1950 && season <= 1953) return "Scuderia Milano"
    return name
  }
  if (normalized === "brp") {
    if (season && season >= 1963 && season <= 1964) return "British Racing Partnership"
    return name
  }
  if (normalized === "emw") {
    if (season === 1953) return "Eisenacher Motorenwerk"
    return name
  }
  if (normalized === "klenk") {
    if (season === 1954) return "Hans Klenk"
    return name
  }
  if (normalized === "porsche") {
    if (season && season >= 1961 && season <= 1962) return "Porsche System Engineering"
    return name
  }
  if (normalized === "eagle") {
    if (season && season >= 1966 && season <= 1968) return "Anglo American Racers"
    return name
  }

  // Onda 3 (1970-1993): P1 e P2 documentadas, sem vazamento para 1994+
  if (normalized === "march") {
    if (
      season &&
      ((season >= 1970 && season <= 1977) || (season >= 1981 && season <= 1982) || season === 1992)
    ) {
      return "March Engineering"
    }
    if (season && season >= 1987 && season <= 1989) return "Leyton House March Racing Team"
    return name
  }
  if (normalized === "surtees") {
    if (season && season >= 1970 && season <= 1978) return "Surtees Racing Organisation"
    return name
  }
  if (normalized === "wolf") {
    if (season && season >= 1977 && season <= 1979) return "Walter Wolf Racing"
    return name
  }
  if (normalized === "toleman") {
    if (season && season >= 1981 && season <= 1985) return "Toleman Group Motorsport"
    return name
  }
  if (normalized === "hesketh") {
    if (season && season >= 1974 && season <= 1978) return "Hesketh Racing"
    return name
  }
  if (normalized === "penske") {
    if (season && season >= 1974 && season <= 1977) return "Penske Cars"
    return name
  }
  if (normalized === "osella") {
    if (season && season >= 1980 && season <= 1990) return "Osella Squadra Corse"
    return name
  }
  if (normalized === "larrousse") {
    if (season && season >= 1987 && season <= 1993) return "Equipe Larrousse"
    return name
  }
  if (normalized === "ags") {
    if (season && season >= 1986 && season <= 1991) return "Automobiles Gonfaronnaises Sportives"
    return name
  }
  if (normalized === "zakspeed") {
    if (season && season >= 1985 && season <= 1989) return "West Zakspeed Racing"
    return name
  }
  if (normalized === "coloni") {
    if (season && season >= 1987 && season <= 1989) return "Coloni Racing"
    return name
  }
  if (normalized === "onyx") {
    if (season === 1989) return "Moneytron Onyx Formula One"
    return name
  }
  if (normalized === "rial") {
    if (season && season >= 1988 && season <= 1989) return "Rial Racing"
    return name
  }
  if (normalized === "dallara") {
    if (season && season >= 1988 && season <= 1992) return "BMS Scuderia Italia"
    return name
  }

  return name
}

const NATIONALITY_TO_PT: Record<string, string> = {
  dutch: "Neerlandês",
  nederlands: "Neerlandês",
  british: "Britânico",
  monegasque: "Monegasco",
  spanish: "Espanhol",
  australian: "Australiano",
  german: "Alemão",
  french: "Francês",
  canadian: "Canadense",
  finnish: "Finlandês",
  danish: "Dinamarquês",
  japanese: "Japonês",
  mexican: "Mexicano",
  italian: "Italiano",
  american: "Estadunidense",
  swedish: "Sueco",
  thai: "Tailandês",
  argentine: "Argentino",
  brazilian: "Brasileiro",
  chinese: "Chinês",
  belgian: "Belga",
  "new zealander": "Neozelandês",
  austrian: "Austríaco",
  swiss: "Suíço",
  irish: "Irlandês",
  "south african": "Sul-Africano",
  polish: "Polonês",
  russian: "Russo",
  venezuelan: "Venezuelano",
  indian: "Indiano",
  colombian: "Colombiano",
  portuguese: "Português",
  hungarian: "Húngaro",
  indonesian: "Indonésio",
  malaysian: "Malaio",
  norwegian: "Norueguês",
  paraguayan: "Paraguaio",
  bulgarian: "Búlgaro",
  uruguayan: "Uruguaio",
  "east german": "Alemão Oriental",
  rhodesian: "Rodesiano",
  chilean: "Chileno",
  czech: "Tcheco",
  liechtensteiner: "Liechtensteinense",
  ar: "Argentino",
  at: "Austríaco",
  ch: "Suíço",
  co: "Colombiano",
  gb: "Britânico",
  it: "Italiano",
  nl: "Neerlandês",
  nz: "Neozelandês",
  sg: "Singapurense",
  "n/a": "",
}

export function formatNationality(nationality: string | null): string {
  if (!nationality) return ""
  const trimmed = nationality.trim()
  if (!trimmed) return ""
  const mapped = NATIONALITY_TO_PT[trimmed.toLowerCase()]
  return mapped !== undefined ? mapped : trimmed
}

export function formatCountry(country: string | null | undefined): string {
  if (!country) return ""
  return country
}

export const HISTORICAL_CONSTRUCTOR_ORDERS: Record<number, Record<string, number>> = {
  1980: {
    Williams: 1,
    Ligier: 2,
    Brabham: 3,
    Renault: 4,
    "Team Lotus": 5,
    Tyrrell: 6,
    Arrows: 7,
    Fittipaldi: 8,
    McLaren: 9,
    Ferrari: 10,
    "Alfa Romeo": 11,
    ATS: 12,
    Ensign: 13,
    Osella: 14,
    Shadow: 15,
  },
  1981: {
    Williams: 1,
    Brabham: 2,
    Renault: 3,
    Ligier: 4,
    Ferrari: 5,
    McLaren: 6,
    "Team Lotus": 7,
    Arrows: 8,
    "Alfa Romeo": 9,
    Tyrrell: 10,
    Ensign: 11,
    Theodore: 12,
    ATS: 13,
    March: 14,
    Fittipaldi: 15,
    Osella: 16,
    Toleman: 17,
  },
  1982: {
    Ferrari: 1,
    McLaren: 2,
    Renault: 3,
    Williams: 4,
    Brabham: 5,
    "Team Lotus": 6,
    Tyrrell: 7,
    Ligier: 8,
    "Alfa Romeo": 9,
    Arrows: 10,
    ATS: 11,
    Osella: 12,
    Fittipaldi: 13,
    March: 14,
    Ensign: 15,
    Toleman: 16,
    Theodore: 17,
  },
  1983: {
    Ferrari: 1,
    Renault: 2,
    Brabham: 3,
    Williams: 4,
    McLaren: 5,
    "Alfa Romeo": 6,
    Tyrrell: 7,
    "Team Lotus": 8,
    Toleman: 9,
    Arrows: 10,
    Theodore: 11,
    Ligier: 12,
    Spirit: 13,
    ATS: 14,
    Osella: 15,
    RAM: 16,
  },
  1984: {
    McLaren: 1,
    Ferrari: 2,
    "Team Lotus": 3,
    Brabham: 4,
    Renault: 5,
    Williams: 6,
    Toleman: 7,
    "Alfa Romeo": 8,
    Arrows: 9,
    Ligier: 10,
    Osella: 11,
    ATS: 12,
    Spirit: 13,
    RAM: 14,
    Tyrrell: 15,
  },
  1985: {
    McLaren: 1,
    Ferrari: 2,
    Williams: 3,
    "Team Lotus": 4,
    Brabham: 5,
    Ligier: 6,
    Renault: 7,
    Arrows: 8,
    Tyrrell: 9,
    Osella: 10,
    Minardi: 11,
    "Alfa Romeo": 12,
    RAM: 13,
    Zakspeed: 14,
    Toleman: 15,
    Spirit: 16,
    Lola: 17,
  },
  1986: {
    Williams: 1,
    McLaren: 2,
    "Team Lotus": 3,
    Ferrari: 4,
    Benetton: 5,
    Ligier: 6,
    Tyrrell: 7,
    Lola: 8,
    Brabham: 9,
    Arrows: 10,
    Zakspeed: 11,
    Osella: 12,
    Minardi: 13,
    AGS: 14,
  },
  1987: {
    Williams: 1,
    McLaren: 2,
    "Team Lotus": 3,
    Ferrari: 4,
    Benetton: 5,
    Tyrrell: 6,
    Arrows: 7,
    Brabham: 8,
    Lola: 9,
    Zakspeed: 10,
    Ligier: 11,
    AGS: 12,
    March: 13,
    Osella: 14,
    Minardi: 15,
    Coloni: 16,
  },
  1988: {
    McLaren: 1,
    Ferrari: 2,
    Benetton: 3,
    "Team Lotus": 4,
    Arrows: 5,
    March: 6,
    Williams: 7,
    Tyrrell: 8,
    Rial: 9,
    Minardi: 10,
    Dallara: 11,
    AGS: 12,
    Coloni: 13,
    Larrousse: 14,
    Osella: 15,
    "Euro Brun": 16,
    Zakspeed: 17,
    Ligier: 18,
  },
  1989: {
    McLaren: 1,
    Williams: 2,
    Ferrari: 3,
    Benetton: 4,
    Tyrrell: 5,
    "Team Lotus": 6,
    Arrows: 7,
    Dallara: 8,
    Brabham: 9,
    Onyx: 10,
    March: 11,
    Larrousse: 12,
    Ligier: 13,
    Rial: 14,
    AGS: 15,
    Minardi: 16,
    Osella: 17,
    "Euro Brun": 18,
    Coloni: 19,
    Zakspeed: 20,
  },
  1999: {
    Ferrari: 1,
    McLaren: 2,
    Jordan: 3,
    Stewart: 4,
    Williams: 5,
    Benetton: 6,
    Prost: 7,
    Sauber: 8,
    Arrows: 9,
    Minardi: 10,
    BAR: 11,
  },
  2000: {
    Ferrari: 1,
    McLaren: 2,
    Williams: 3,
    Benetton: 4,
    BAR: 5,
    Jordan: 6,
    Arrows: 7,
    Sauber: 8,
    Jaguar: 9,
    Minardi: 10,
    Prost: 11,
  },
  2001: {
    Ferrari: 1,
    McLaren: 2,
    Williams: 3,
    Sauber: 4,
    Jordan: 5,
    BAR: 6,
    Benetton: 7,
    Jaguar: 8,
    Prost: 9,
    Arrows: 10,
    Minardi: 11,
  },
  2002: {
    Ferrari: 1,
    Williams: 2,
    McLaren: 3,
    Renault: 4,
    Sauber: 5,
    Jordan: 6,
    Jaguar: 7,
    BAR: 8,
    Minardi: 9,
    Toyota: 10,
    Arrows: 11,
  },
  2003: {
    Ferrari: 1,
    Williams: 2,
    McLaren: 3,
    Renault: 4,
    BAR: 5,
    Sauber: 6,
    Jaguar: 7,
    Toyota: 8,
    Jordan: 9,
    Minardi: 10,
  },
  2004: {
    Ferrari: 1,
    BAR: 2,
    Renault: 3,
    Williams: 4,
    McLaren: 5,
    Sauber: 6,
    Jaguar: 7,
    Toyota: 8,
    Jordan: 9,
    Minardi: 10,
  },
  2005: {
    Renault: 1,
    McLaren: 2,
    Ferrari: 3,
    Toyota: 4,
    Williams: 5,
    BAR: 6,
    "BAR Honda": 6,
    "Red Bull Racing": 7,
    "Red Bull": 7,
    Sauber: 8,
    Jordan: 9,
    Minardi: 10,
  },
  2006: {
    Renault: 1,
    Ferrari: 2,
    McLaren: 3,
    Honda: 4,
    "BMW Sauber": 5,
    Sauber: 5,
    Toyota: 6,
    "Red Bull Racing": 7,
    "Red Bull": 7,
    Williams: 8,
    "Toro Rosso": 9,
    MF1: 10,
    Midland: 10,
    "Spyker MF1": 10,
    "Super Aguri": 11,
  },
  2007: {
    Ferrari: 1,
    "BMW Sauber": 2,
    Sauber: 2,
    Renault: 3,
    Williams: 4,
    "Red Bull Racing": 5,
    "Red Bull": 5,
    Toyota: 6,
    "Toro Rosso": 7,
    Honda: 8,
    "Super Aguri": 9,
    Spyker: 10,
    McLaren: 11,
  },
  2008: {
    Ferrari: 1,
    McLaren: 2,
    "BMW Sauber": 3,
    Sauber: 3,
    Renault: 4,
    Toyota: 5,
    "Toro Rosso": 6,
    "Red Bull Racing": 7,
    "Red Bull": 7,
    Williams: 8,
    Honda: 9,
    "Force India": 10,
    "Super Aguri": 11,
  },
  2009: {
    Brawn: 1,
    "Brawn GP": 1,
    "Red Bull Racing": 2,
    "Red Bull": 2,
    McLaren: 3,
    Ferrari: 4,
    Toyota: 5,
    "BMW Sauber": 6,
    Sauber: 6,
    Williams: 7,
    Renault: 8,
    "Force India": 9,
    "Toro Rosso": 10,
  },
  2010: {
    "Red Bull Racing": 1,
    McLaren: 2,
    Ferrari: 3,
    Mercedes: 4,
    Renault: 5,
    Williams: 6,
    "Force India": 7,
    "BMW Sauber": 8,
    Sauber: 8,
    "Toro Rosso": 9,
    Lotus: 10,
    HRT: 11,
    Virgin: 12,
  },
  2011: {
    "Red Bull Racing": 1,
    McLaren: 2,
    Ferrari: 3,
    Mercedes: 4,
    Renault: 5,
    "Force India": 6,
    Sauber: 7,
    "Toro Rosso": 8,
    Williams: 9,
    Lotus: 10,
    HRT: 11,
    Virgin: 12,
  },
  2012: {
    "Red Bull Racing": 1,
    Ferrari: 2,
    McLaren: 3,
    "Lotus F1": 4,
    Mercedes: 5,
    Sauber: 6,
    "Force India": 7,
    Williams: 8,
    "Toro Rosso": 9,
    Caterham: 10,
    Marussia: 11,
    HRT: 12,
  },
  2013: {
    "Red Bull Racing": 1,
    Mercedes: 2,
    Ferrari: 3,
    "Lotus F1": 4,
    McLaren: 5,
    "Force India": 6,
    Sauber: 7,
    "Toro Rosso": 8,
    Williams: 9,
    Marussia: 10,
    Caterham: 11,
  },
  2014: {
    Mercedes: 1,
    "Red Bull Racing": 2,
    Williams: 3,
    Ferrari: 4,
    McLaren: 5,
    "Force India": 6,
    "Toro Rosso": 7,
    "Lotus F1": 8,
    Marussia: 9,
    Sauber: 10,
    Caterham: 11,
  },
  2015: {
    Mercedes: 1,
    Ferrari: 2,
    Williams: 3,
    "Red Bull Racing": 4,
    "Force India": 5,
    "Lotus F1": 6,
    "Toro Rosso": 7,
    Sauber: 8,
    McLaren: 9,
    Marussia: 10,
    "Manor Marussia": 10,
  },
  2016: {
    Mercedes: 1,
    "Red Bull Racing": 2,
    Ferrari: 3,
    "Force India": 4,
    Williams: 5,
    McLaren: 6,
    "Toro Rosso": 7,
    Haas: 8,
    Renault: 9,
    Sauber: 10,
    "Manor Marussia": 11,
    Marussia: 11,
  },
  2017: {
    Mercedes: 1,
    Ferrari: 2,
    "Red Bull Racing": 3,
    "Force India": 4,
    Williams: 5,
    Renault: 6,
    "Toro Rosso": 7,
    Haas: 8,
    McLaren: 9,
    Sauber: 10,
  },
  2018: {
    Mercedes: 1,
    Ferrari: 2,
    "Red Bull Racing": 3,
    Renault: 4,
    Haas: 5,
    McLaren: 6,
    "Force India": 7,
    "Racing Point": 7,
    Sauber: 8,
    "Toro Rosso": 9,
    Williams: 10,
  },
  2019: {
    Mercedes: 1,
    Ferrari: 2,
    "Red Bull Racing": 3,
    McLaren: 4,
    Renault: 5,
    "Toro Rosso": 6,
    "Racing Point": 7,
    "Alfa Romeo": 8,
    Haas: 9,
    Williams: 10,
  },
  2020: {
    Mercedes: 1,
    "Red Bull Racing": 2,
    McLaren: 3,
    "Racing Point": 4,
    Renault: 5,
    Ferrari: 6,
    AlphaTauri: 7,
    "Alfa Romeo": 8,
    Haas: 9,
    Williams: 10,
  },
  2021: {
    Mercedes: 1,
    "Red Bull Racing": 2,
    Ferrari: 3,
    McLaren: 4,
    Alpine: 5,
    AlphaTauri: 6,
    "Aston Martin": 7,
    Williams: 8,
    "Alfa Romeo": 9,
    Haas: 10,
  },
  2022: {
    "Red Bull Racing": 1,
    Ferrari: 2,
    Mercedes: 3,
    Alpine: 4,
    McLaren: 5,
    "Alfa Romeo": 6,
    "Aston Martin": 7,
    Haas: 8,
    AlphaTauri: 9,
    Williams: 10,
  },
  2023: {
    "Red Bull Racing": 1,
    Mercedes: 2,
    Ferrari: 3,
    McLaren: 4,
    "Aston Martin": 5,
    Alpine: 6,
    Williams: 7,
    AlphaTauri: 8,
    "Alfa Romeo": 9,
    Haas: 10,
  },
  2026: {
    McLaren: 1,
    Mercedes: 2,
    "Red Bull Racing": 3,
    Ferrari: 4,
    Williams: 5,
    "Aston Martin": 6,
    Alpine: 7,
    Haas: 8,
    Audi: 9,
    "Racing Bulls": 10,
    Cadillac: 11,
  },
}

export function getTeamStandingsOrder(name: string | null | undefined, season?: number): number {
  if (!name || !season) return 999
  const seasonTable = HISTORICAL_CONSTRUCTOR_ORDERS[season]
  if (!seasonTable) return 999
  const canonical = TEAM_ALIASES[name.trim().toLowerCase()] || name
  return seasonTable[canonical] ?? seasonTable[name] ?? 999
}

const APPROVED_1950_DRIVER_PHOTOS: Record<string, string> = {
  "giuseppe farina": "/drivers/1950/nino_farina_1950_editorial.jpg",
  "nino farina": "/drivers/1950/nino_farina_1950_editorial.jpg",
  "juan manuel fangio": "/drivers/1950/juan_fangio_1950_editorial.jpg",
  "juan fangio": "/drivers/1950/juan_fangio_1950_editorial.jpg",
  "luigi fagioli": "/drivers/1950/luigi_fagioli_1950_editorial.jpg",
  "louis rosier": "/drivers/1950/louis_rosier_1950_editorial.jpg",
  "alberto ascari": "/drivers/1950/alberto_ascari_1950_editorial.jpg",
  "prince bira": "/drivers/1950/prince_bira_1950.jpg",
  "birabongse bhanudej": "/drivers/1950/prince_bira_1950.jpg",
  "b bira": "/drivers/1950/prince_bira_1950.jpg",
  "louis chiron": "/drivers/1950/louis_chiron_1950_cutout.png",
  "reg parnell": "/drivers/1950/reg_parnell_1950_cutout.png",
  "yves giraud-cabantous": "/drivers/1950/yves_cabantous_1950_cutout.png",
  "yves cabantous": "/drivers/1950/yves_cabantous_1950_cutout.png",
  "raymond sommer": "/drivers/1950/raymond_sommer_1950_cutout.png",
  "philippe étancelin": "/drivers/1950/philippe_etancelin_1950.jpg",
  "philippe etancelin": "/drivers/1950/philippe_etancelin_1950.jpg",
}

const APPROVED_1951_DRIVER_PHOTOS: Record<string, string> = {
  "juan manuel fangio": "/drivers/1950/juan_fangio_1950_cutout.png",
  "juan fangio": "/drivers/1950/juan_fangio_1950_cutout.png",
  "josé froilán gonzález": "/drivers/1951/jose_froilan_gonzalez_1951_cutout.png",
  "jose froilan gonzalez": "/drivers/1951/jose_froilan_gonzalez_1951_cutout.png",
  "froilán gonzález": "/drivers/1951/jose_froilan_gonzalez_1951_cutout.png",
  "froilan gonzalez": "/drivers/1951/jose_froilan_gonzalez_1951_cutout.png",
  "reg parnell": "/drivers/1950/reg_parnell_1950_cutout.png",
  "louis rosier": "/drivers/1951/louis_rosier_1951.jpg",
  "yves giraud-cabantous": "/drivers/1950/yves_cabantous_1950_cutout.png",
  "yves cabantous": "/drivers/1950/yves_cabantous_1950_cutout.png",
  "alberto ascari": "/drivers/1950/alberto_ascari_1950_cutout.png",
  "nino farina": "/drivers/1950/nino_farina_1950_cutout.png",
  "giuseppe farina": "/drivers/1950/nino_farina_1950_cutout.png",
  "luigi fagioli": "/drivers/1950/luigi_fagioli_1950_cutout.png",
}

const APPROVED_1952_DRIVER_PHOTOS: Record<string, string> = {
  "alberto ascari": "/drivers/1950/alberto_ascari_1950_cutout.png",
  "nino farina": "/drivers/1950/nino_farina_1950_cutout.png",
  "giuseppe farina": "/drivers/1950/nino_farina_1950_cutout.png",
  "josé froilán gonzález": "/drivers/1951/jose_froilan_gonzalez_1951_cutout.png",
  "jose froilan gonzalez": "/drivers/1951/jose_froilan_gonzalez_1951_cutout.png",
  "froilán gonzález": "/drivers/1951/jose_froilan_gonzalez_1951_cutout.png",
  "froilan gonzalez": "/drivers/1951/jose_froilan_gonzalez_1951_cutout.png",
  "piero taruffi": "/drivers/1952/piero_taruffi_1952_cutout.png",
  "luigi villoresi": "/drivers/1952/luigi_villoresi_1952.jpg",
  "maurice trintignant": "/drivers/1952/maurice_trintignant_1952_cutout.png",
  "jean behra": "/drivers/1952/jean_behra_1952_cutout.png",
}

const APPROVED_1953_DRIVER_PHOTOS: Record<string, string> = {
  "alberto ascari": "/drivers/1950/alberto_ascari_1950_cutout.png",
  "juan manuel fangio": "/drivers/1950/juan_fangio_1950_cutout.png",
  "juan fangio": "/drivers/1950/juan_fangio_1950_cutout.png",
  "nino farina": "/drivers/1950/nino_farina_1950_cutout.png",
  "giuseppe farina": "/drivers/1950/nino_farina_1950_cutout.png",
  "luigi villoresi": "/drivers/1952/luigi_villoresi_1952.jpg",
  "josé froilán gonzález": "/drivers/1951/jose_froilan_gonzalez_1951_cutout.png",
  "jose froilan gonzalez": "/drivers/1951/jose_froilan_gonzalez_1951_cutout.png",
  "froilán gonzález": "/drivers/1951/jose_froilan_gonzalez_1951_cutout.png",
  "froilan gonzalez": "/drivers/1951/jose_froilan_gonzalez_1951_cutout.png",
  "maurice trintignant": "/drivers/1952/maurice_trintignant_1952_cutout.png",
  "onofre marimón": "/drivers/1953/onofre_marimon_1953_cutout.png",
  "onofre marimon": "/drivers/1953/onofre_marimon_1953_cutout.png",
  "hermann lang": "/drivers/1953/hermann_lang_1953_cutout.png",
  "oscar gálvez": "/drivers/1953/oscar_galvez_1953_cutout.png",
  "oscar galvez": "/drivers/1953/oscar_galvez_1953_cutout.png",
  "oscar alfredo gálvez": "/drivers/1953/oscar_galvez_1953_cutout.png",
  "oscar alfredo galvez": "/drivers/1953/oscar_galvez_1953_cutout.png",
}

const APPROVED_1954_DRIVER_PHOTOS: Record<string, string> = {
  "juan manuel fangio": "/drivers/1950/juan_fangio_1950_cutout.png",
  "juan fangio": "/drivers/1950/juan_fangio_1950_cutout.png",
  "josé froilán gonzález": "/drivers/1951/jose_froilan_gonzalez_1951_cutout.png",
  "jose froilan gonzalez": "/drivers/1951/jose_froilan_gonzalez_1951_cutout.png",
  "froilán gonzález": "/drivers/1951/jose_froilan_gonzalez_1951_cutout.png",
  "froilan gonzalez": "/drivers/1951/jose_froilan_gonzalez_1951_cutout.png",
  "maurice trintignant": "/drivers/1952/maurice_trintignant_1952_cutout.png",
  "nino farina": "/drivers/1950/nino_farina_1950_cutout.png",
  "giuseppe farina": "/drivers/1950/nino_farina_1950_cutout.png",
  "onofre marimón": "/drivers/1953/onofre_marimon_1953_cutout.png",
  "onofre marimon": "/drivers/1953/onofre_marimon_1953_cutout.png",
  "prince bira": "/drivers/1950/prince_bira_1950.jpg",
  "birabongse bhanudej": "/drivers/1950/prince_bira_1950.jpg",
  "b bira": "/drivers/1950/prince_bira_1950.jpg",
  "luigi villoresi": "/drivers/1952/luigi_villoresi_1952.jpg",
  "alberto ascari": "/drivers/1950/alberto_ascari_1950_cutout.png",
  "jean behra": "/drivers/1952/jean_behra_1952_cutout.png",
  "karl kling": "/drivers/1954/karl_kling_1954_cutout.png",
  "roberto mieres": "/drivers/1954/roberto_mieres_1954_cutout.png",
  "stirling moss": "/drivers/1954/stirling_moss_1954_cutout.png",
}

const APPROVED_1955_DRIVER_PHOTOS: Record<string, string> = {
  "juan manuel fangio": "/drivers/1950/juan_fangio_1950_cutout.png",
  "juan fangio": "/drivers/1950/juan_fangio_1950_cutout.png",
  "stirling moss": "/drivers/1954/stirling_moss_1954_cutout.png",
  "maurice trintignant": "/drivers/1952/maurice_trintignant_1952_cutout.png",
  "nino farina": "/drivers/1950/nino_farina_1950_cutout.png",
  "giuseppe farina": "/drivers/1950/nino_farina_1950_cutout.png",
  "piero taruffi": "/drivers/1952/piero_taruffi_1952_cutout.png",
  "roberto mieres": "/drivers/1954/roberto_mieres_1954_cutout.png",
  "jean behra": "/drivers/1952/jean_behra_1952_cutout.png",
  "karl kling": "/drivers/1954/karl_kling_1954_cutout.png",
  "josé froilán gonzález": "/drivers/1951/jose_froilan_gonzalez_1951_cutout.png",
  "jose froilan gonzalez": "/drivers/1951/jose_froilan_gonzalez_1951_cutout.png",
  "froilán gonzález": "/drivers/1951/jose_froilan_gonzalez_1951_cutout.png",
  "froilan gonzalez": "/drivers/1951/jose_froilan_gonzalez_1951_cutout.png",
  "luigi villoresi": "/drivers/1952/luigi_villoresi_1952.jpg",
  "carlos menditeguy": "/drivers/1955/carlos_menditeguy_1955_cutout.png",
}

const APPROVED_1956_DRIVER_PHOTOS: Record<string, string> = {
  "juan manuel fangio": "/drivers/1950/juan_fangio_1950_cutout.png",
  "juan fangio": "/drivers/1950/juan_fangio_1950_cutout.png",
  "stirling moss": "/drivers/1954/stirling_moss_1954_cutout.png",
  "jean behra": "/drivers/1952/jean_behra_1952_cutout.png",
  "louis rosier": "/drivers/1950/louis_rosier_1950.jpg",
  "luigi villoresi": "/drivers/1952/luigi_villoresi_1952.jpg",
}

const APPROVED_1957_DRIVER_PHOTOS: Record<string, string> = {
  "juan manuel fangio": "/drivers/1950/juan_fangio_1950_cutout.png",
  "juan fangio": "/drivers/1950/juan_fangio_1950_cutout.png",
  "stirling moss": "/drivers/1954/stirling_moss_1954_cutout.png",
  "jean behra": "/drivers/1952/jean_behra_1952_cutout.png",
  "maurice trintignant": "/drivers/1952/maurice_trintignant_1952_cutout.png",
  "carlos menditeguy": "/drivers/1955/carlos_menditeguy_1955_cutout.png",
  "josé froilán gonzález": "/drivers/1951/jose_froilan_gonzalez_1951_cutout.png",
  "jose froilan gonzalez": "/drivers/1951/jose_froilan_gonzalez_1951_cutout.png",
  "froilán gonzález": "/drivers/1951/jose_froilan_gonzalez_1951_cutout.png",
  "froilan gonzalez": "/drivers/1951/jose_froilan_gonzalez_1951_cutout.png",
  "masten gregory": "/drivers/1957/masten_gregory_1957_cutout.png",
}

const APPROVED_1958_DRIVER_PHOTOS: Record<string, string> = {
  "stirling moss": "/drivers/1954/stirling_moss_1954_cutout.png",
  "maurice trintignant": "/drivers/1952/maurice_trintignant_1952_cutout.png",
  "jean behra": "/drivers/1952/jean_behra_1952_cutout.png",
  "juan manuel fangio": "/drivers/1950/juan_fangio_1950_cutout.png",
  "juan fangio": "/drivers/1950/juan_fangio_1950_cutout.png",
  "jack brabham": "/drivers/1958/jack_brabham_1958_cutout.png",
  "jo bonnier": "/drivers/1958/jo_bonnier_1958_cutout.png",
  "joakim bonnier": "/drivers/1958/jo_bonnier_1958_cutout.png",
}

const APPROVED_1959_DRIVER_PHOTOS: Record<string, string> = {
  "jack brabham": "/drivers/1958/jack_brabham_1958_cutout.png",
  "stirling moss": "/drivers/1954/stirling_moss_1954_cutout.png",
  "maurice trintignant": "/drivers/1952/maurice_trintignant_1952_cutout.png",
  "jo bonnier": "/drivers/1958/jo_bonnier_1958_cutout.png",
  "joakim bonnier": "/drivers/1958/jo_bonnier_1958_cutout.png",
  "masten gregory": "/drivers/1957/masten_gregory_1957_cutout.png",
  "jean behra": "/drivers/1952/jean_behra_1952_cutout.png",
  "bruce mclaren": "/drivers/1959/bruce_mclaren_1959_cutout.png",
  "dan gurney": "/drivers/1959/dan_gurney_1959_cutout.png",
  "rodger ward": "/drivers/1959/rodger_ward_1959.jpg",
}

const HISTORICAL_DRIVER_PHOTOS: Record<string, string> = {
  "Nelson Piquet": "/drivers/piquet_1987.jpg",
  "Ayrton Senna": "/drivers/senna.jpg",
  "Alain Prost": "/drivers/prost.jpg",
  "Niki Lauda": "/drivers/lauda.jpg",
  "Keke Rosberg": "/drivers/rosberg.jpg",
  "Nigel Mansell": "/drivers/mansell.jpg",
  "Alan Jones": "/drivers/alan_jones.jpg",
  "Emerson Fittipaldi": "/drivers/fittipaldi.jpg",
  "Jackie Stewart": "/drivers/stewart.jpg",
  "James Hunt": "/drivers/hunt.jpg",
  "Mario Andretti": "/drivers/andretti.jpg",
  "Jody Scheckter": "/drivers/scheckter.jpg",
  "Jochen Rindt": "/drivers/rindt.jpg",
  "Ronnie Peterson": "/drivers/peterson.jpg",
  "Clay Regazzoni": "/drivers/regazzoni.jpg",
  "Carlos Reutemann": "/drivers/reutemann.jpg",
  "Graham Hill": "/drivers/graham_hill.jpg",
  "Jim Clark": "/drivers/clark.jpg",
  "Jack Brabham": "/drivers/brabham.jpg",
  "Denny Hulme": "/drivers/hulme.jpg",
  "John Surtees": "/drivers/surtees.jpg",
  "Phil Hill": "/drivers/phil_hill.jpg",
  "Bruce McLaren": "/drivers/mclaren.jpg",
  "Dan Gurney": "/drivers/gurney.jpg",
  "Juan Manuel Fangio": "/drivers/fangio.jpg",
  "Juan Fangio": "/drivers/fangio.jpg",
  "Alberto Ascari": "/drivers/ascari.jpg",
  "Nino Farina": "/drivers/farina.jpg",
  "Giuseppe Farina": "/drivers/farina.jpg",
  "Luigi Fagioli": "/drivers/fagioli.jpg",
  "Louis Rosier": "/drivers/rosier.jpg",
  "Reg Parnell": "/drivers/parnell.jpg",
  "Dorino Serafini": "/drivers/serafini.jpg",
  "Peter Whitehead": "/drivers/whitehead.jpg",
  "Prince Bira": "/drivers/bira.jpg",
  "Louis Chiron": "/drivers/chiron.jpg",
  "Raymond Sommer": "/drivers/sommer.jpg",
  "Philippe Étancelin": "/drivers/etancelin.jpg",
  "Philippe Etancelin": "/drivers/etancelin.jpg",
  "Yves Giraud-Cabantous": "/drivers/cabantous.jpg",
  "Yves Cabantous": "/drivers/cabantous.jpg",
  "Eugène Chaboud": "/drivers/chaboud.jpg",
  "Eugene Chaboud": "/drivers/chaboud.jpg",
  "Mike Hawthorn": "/drivers/hawthorn.jpg",
  "Stirling Moss": "/drivers/moss.jpg",
}

export function driverPhoto(
  driverName: string | null | undefined,
  season?: number,
  fallbackUrl?: string | null,
  series: SeriesCategory | string = "f1",
): string | null {
  const cleanedFallback =
    typeof fallbackUrl === "string" && fallbackUrl.trim().length > 0
      ? fallbackUrl.trim()
      : null

  if (!driverName) return cleanedFallback

  const normalizedSeries = normalizeSeriesCategory(series)
  if (normalizedSeries === "f2" || normalizedSeries === "f3") {
    return cleanedFallback
  }

  const norm = driverName.trim().toLowerCase()
  if (season === 1950) {
    return APPROVED_1950_DRIVER_PHOTOS[norm] ?? null
  }
  if (season === 1951) {
    return APPROVED_1951_DRIVER_PHOTOS[norm] ?? null
  }
  if (season === 1952) {
    return APPROVED_1952_DRIVER_PHOTOS[norm] ?? null
  }
  if (season === 1953) {
    return APPROVED_1953_DRIVER_PHOTOS[norm] ?? null
  }
  if (season === 1954) {
    return APPROVED_1954_DRIVER_PHOTOS[norm] ?? null
  }
  if (season === 1955) {
    return APPROVED_1955_DRIVER_PHOTOS[norm] ?? null
  }
  if (season === 1956) {
    return APPROVED_1956_DRIVER_PHOTOS[norm] ?? null
  }
  if (season === 1957) {
    return APPROVED_1957_DRIVER_PHOTOS[norm] ?? null
  }
  if (season === 1958) {
    return APPROVED_1958_DRIVER_PHOTOS[norm] ?? null
  }
  if (season === 1959) {
    return APPROVED_1959_DRIVER_PHOTOS[norm] ?? null
  }
  if (
    (norm.includes("piquet") || norm.includes("fittipaldi")) &&
    (norm.includes("jr") || norm.includes("junior"))
  ) {
    return cleanedFallback
  }

  for (const [key, path] of Object.entries(HISTORICAL_DRIVER_PHOTOS)) {
    if (norm === key.toLowerCase() || norm.includes(key.toLowerCase())) {
      if (!season || season <= 2000 || !cleanedFallback) {
        return path
      }
    }
  }

  return cleanedFallback
}

