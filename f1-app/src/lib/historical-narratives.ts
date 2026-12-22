import type { Team } from "./api"
import { displayTeamName } from "./assets"

export type NarrativeStatus = "published" | "partial" | "curating"

export interface HistoricalIdentityOverride {
  official_name?: string
  base?: string
  chassis?: string
  engine?: string
  founded?: string
  team_principal?: string
}

export interface CampaignHighlight {
  round?: number
  gp: string
  summary: string
}

export interface HistoricalPhoto {
  url: string
  alt: string
  caption: string
  credit: string
  license: string
  source_url: string
}

export interface HistoricalSource {
  title: string
  publisher: string
  url: string
  accessed_at: string
}

export interface TeamSeasonNarrative {
  team_key: string
  season: number
  status: NarrativeStatus
  identity_override?: HistoricalIdentityOverride
  headline: string
  sections: {
    context: string
    preparation?: string
    technical: string
    drivers_and_episodes: string
    campaign_highlights?: CampaignHighlight[]
    legacy: string
  }
  editorial_notes?: string
  photos?: HistoricalPhoto[]
  sources: HistoricalSource[]
}

export interface SeasonNarrativesFile {
  season: number
  updated_at: string
  teams: Record<string, TeamSeasonNarrative>
}

export interface NarrativesIndex {
  version: number
  updated_at: string
  available_seasons: number[]
  entries: Record<string, string[]>
}

export interface ResolvedHistoricalIdentity {
  officialName: string
  registeredName: string
  base: string
  engine: string
  chassis: string | null
  founded: string
  teamPrincipal: string | null
  isSeasonSpecific: boolean
  anachronismPrevented: boolean
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0
}

function isValidHttpOrAssetUrl(value: unknown): value is string {
  if (!isNonEmptyString(value)) return false
  const trimmed = value.trim()
  return (
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("/")
  )
}

function normalizeLookupKey(value: string | null | undefined): string {
  return (value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
}

export function validateTeamSeasonNarrative(
  raw: unknown,
  expectedSeason?: number,
): TeamSeasonNarrative | null {
  if (!raw || typeof raw !== "object") return null
  const obj = raw as Record<string, unknown>

  if (!isNonEmptyString(obj.team_key)) return null
  if (typeof obj.season !== "number" || !Number.isInteger(obj.season)) return null
  if (expectedSeason != null && obj.season !== expectedSeason) return null

  const status = obj.status
  if (status !== "published" && status !== "partial" && status !== "curating") {
    return null
  }

  if (!isNonEmptyString(obj.headline)) return null
  if (!obj.sections || typeof obj.sections !== "object") return null
  const sections = obj.sections as Record<string, unknown>

  if (
    !isNonEmptyString(sections.context) ||
    !isNonEmptyString(sections.technical) ||
    !isNonEmptyString(sections.drivers_and_episodes) ||
    !isNonEmptyString(sections.legacy)
  ) {
    return null
  }

  if (sections.preparation !== undefined && typeof sections.preparation !== "string") {
    return null
  }

  if (sections.campaign_highlights !== undefined) {
    if (!Array.isArray(sections.campaign_highlights)) return null
    for (const item of sections.campaign_highlights) {
      if (!item || typeof item !== "object") return null
      const h = item as Record<string, unknown>
      if (!isNonEmptyString(h.gp) || !isNonEmptyString(h.summary)) return null
      if (h.round !== undefined && (typeof h.round !== "number" || !Number.isInteger(h.round))) {
        return null
      }
    }
  }

  if (obj.photos !== undefined) {
    if (!Array.isArray(obj.photos)) return null
    for (const photo of obj.photos) {
      if (!photo || typeof photo !== "object") return null
      const p = photo as Record<string, unknown>
      if (
        !isValidHttpOrAssetUrl(p.url) ||
        !isNonEmptyString(p.alt) ||
        !isNonEmptyString(p.caption) ||
        !isNonEmptyString(p.credit) ||
        !isNonEmptyString(p.license) ||
        !isValidHttpOrAssetUrl(p.source_url)
      ) {
        return null
      }
    }
  }

  if (!Array.isArray(obj.sources) || obj.sources.length === 0) {
    return null
  }
  for (const source of obj.sources) {
    if (!source || typeof source !== "object") return null
    const s = source as Record<string, unknown>
    if (
      !isNonEmptyString(s.title) ||
      !isNonEmptyString(s.publisher) ||
      !isValidHttpOrAssetUrl(s.url) ||
      !isNonEmptyString(s.accessed_at)
    ) {
      return null
    }
  }

  return obj as unknown as TeamSeasonNarrative
}

export function validateSeasonNarrativesFile(raw: unknown): SeasonNarrativesFile | null {
  if (!raw || typeof raw !== "object") return null
  const obj = raw as Record<string, unknown>
  if (typeof obj.season !== "number" || !Number.isInteger(obj.season)) return null
  if (!isNonEmptyString(obj.updated_at)) return null
  if (!obj.teams || typeof obj.teams !== "object" || Array.isArray(obj.teams)) return null

  const validatedTeams: Record<string, TeamSeasonNarrative> = {}
  for (const [key, entry] of Object.entries(obj.teams as Record<string, unknown>)) {
    const valid = validateTeamSeasonNarrative(entry, obj.season)
    if (!valid) return null
    validatedTeams[key] = valid
  }

  return {
    season: obj.season,
    updated_at: obj.updated_at,
    teams: validatedTeams,
  }
}

export function validateNarrativesIndex(raw: unknown): NarrativesIndex | null {
  if (!raw || typeof raw !== "object") return null
  const obj = raw as Record<string, unknown>
  if (typeof obj.version !== "number" || !Number.isInteger(obj.version)) return null
  if (!isNonEmptyString(obj.updated_at)) return null
  if (!Array.isArray(obj.available_seasons)) return null
  if (!obj.available_seasons.every((s) => typeof s === "number" && Number.isInteger(s))) {
    return null
  }
  if (!obj.entries || typeof obj.entries !== "object" || Array.isArray(obj.entries)) {
    return null
  }

  return {
    version: obj.version,
    updated_at: obj.updated_at,
    available_seasons: obj.available_seasons,
    entries: obj.entries as Record<string, string[]>,
  }
}

export function findNarrativeForTeam(
  seasonFile: SeasonNarrativesFile | null | undefined,
  teamName: string | null | undefined,
  season: number,
): TeamSeasonNarrative | null {
  if (!seasonFile?.teams) return null
  const raw = (teamName ?? "").trim()
  if (!raw) return null

  if (Object.prototype.hasOwnProperty.call(seasonFile.teams, raw)) {
    return seasonFile.teams[raw]
  }

  const candidateKeys = new Set([
    normalizeLookupKey(raw),
    normalizeLookupKey(displayTeamName(raw, season)),
  ])
  candidateKeys.delete("")

  for (const [key, narrative] of Object.entries(seasonFile.teams)) {
    if (
      candidateKeys.has(normalizeLookupKey(key)) ||
      candidateKeys.has(normalizeLookupKey(narrative.team_key))
    ) {
      return narrative
    }
  }

  return null
}

export function resolveHistoricalIdentity(
  team: Team,
  season: number,
  narrative: TeamSeasonNarrative | null | undefined,
): ResolvedHistoricalIdentity {
  const registeredName = (team.name ?? "").trim()
  const fallbackOfficial = registeredName ? displayTeamName(registeredName, season) : "Equipe sem nome"
  const override = narrative?.identity_override

  const isAnachronisticRecord =
    team.founded_year != null && Number.isFinite(team.founded_year) && team.founded_year > season

  const sedeParts = [team.base_city, team.base_country].filter(
    (p): p is string => typeof p === "string" && p.trim().length > 0,
  )

  const officialName = override?.official_name?.trim() || fallbackOfficial

  if (override) {
    return {
      officialName,
      registeredName,
      base:
        override.base?.trim() ||
        (!isAnachronisticRecord && sedeParts.length > 0
          ? sedeParts.join(", ")
          : "Não informado para esta temporada"),
      engine:
        override.engine?.trim() ||
        (!isAnachronisticRecord && team.engine_manufacturer?.trim()
          ? team.engine_manufacturer.trim()
          : "Não informado para esta temporada"),
      chassis: override.chassis?.trim() || null,
      founded:
        override.founded?.trim() ||
        (!isAnachronisticRecord && team.founded_year != null
          ? String(team.founded_year)
          : "Não informado para esta temporada"),
      teamPrincipal: override.team_principal?.trim() || null,
      isSeasonSpecific: true,
      anachronismPrevented: isAnachronisticRecord,
    }
  }

  if (isAnachronisticRecord) {
    return {
      officialName,
      registeredName,
      base: `Não cadastrado para ${season}`,
      engine: `Não cadastrado para ${season}`,
      chassis: null,
      founded: `Não cadastrado para ${season}`,
      teamPrincipal: null,
      isSeasonSpecific: false,
      anachronismPrevented: true,
    }
  }

  return {
    officialName,
    registeredName,
    base: sedeParts.length > 0 ? sedeParts.join(", ") : "Não informado",
    engine: team.engine_manufacturer?.trim() || "Não informado",
    chassis: null,
    founded: team.founded_year != null ? String(team.founded_year) : "Não informado",
    teamPrincipal: null,
    isSeasonSpecific: false,
    anachronismPrevented: false,
  }
}

export type NarrativeFetcher = (path: string) => Promise<{
  ok: boolean
  status: number
  json: () => Promise<unknown>
}>

const defaultFetcher: NarrativeFetcher = (path) =>
  fetch(path, { headers: { Accept: "application/json" } })

export function createHistoricalNarrativeStore(fetcher: NarrativeFetcher = defaultFetcher) {
  let indexCache: NarrativesIndex | null | undefined = undefined
  let indexInFlight: Promise<NarrativesIndex | null> | null = null
  const seasonCache = new Map<number, SeasonNarrativesFile | null>()
  const seasonInFlight = new Map<number, Promise<SeasonNarrativesFile | null>>()

  async function loadIndex(): Promise<NarrativesIndex | null> {
    if (indexCache !== undefined) return indexCache
    if (indexInFlight) return indexInFlight

    indexInFlight = (async () => {
      try {
        const res = await fetcher("/history/index.json")
        if (!res.ok) {
          indexCache = null
          return null
        }
        const parsed = validateNarrativesIndex(await res.json())
        indexCache = parsed
        return parsed
      } catch {
        indexCache = null
        return null
      } finally {
        indexInFlight = null
      }
    })()

    return indexInFlight
  }

  async function loadSeason(season: number): Promise<SeasonNarrativesFile | null> {
    if (!Number.isInteger(season) || season <= 0) return null
    if (seasonCache.has(season)) {
      return seasonCache.get(season) ?? null
    }
    const existing = seasonInFlight.get(season)
    if (existing) return existing

    const promise = (async () => {
      try {
        const index = await loadIndex()
        if (index && !index.available_seasons.includes(season)) {
          seasonCache.set(season, null)
          return null
        }

        const res = await fetcher(`/history/seasons/${season}.json`)
        if (!res.ok) {
          seasonCache.set(season, null)
          return null
        }
        const parsed = validateSeasonNarrativesFile(await res.json())
        seasonCache.set(season, parsed)
        return parsed
      } catch {
        seasonCache.set(season, null)
        return null
      } finally {
        seasonInFlight.delete(season)
      }
    })()

    seasonInFlight.set(season, promise)
    return promise
  }

  function clearCache() {
    indexCache = undefined
    indexInFlight = null
    seasonCache.clear()
    seasonInFlight.clear()
  }

  return {
    loadIndex,
    loadSeason,
    clearCache,
  }
}

export const historicalNarrativeStore = createHistoricalNarrativeStore()
