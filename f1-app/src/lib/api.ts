import { registerF2F3RosterTeams, setF2F3ActiveSeason } from "./assets"

export interface Meta {
  page: number
  per_page: number
  total: number
  pages: number
  championship_total?: number
  completed_races?: number
  pending_results?: boolean
  roster_status?: string | null
  roster_message?: string | null
  roster_source?: string | null
}

export interface Paginated<T> {
  data: T[]
  meta: Meta
}

export interface Team {
  id: number
  name: string
  base_city?: string | null
  base_country: string | null
  engine_manufacturer: string | null
  founded_year: number | null
  season?: number | null
  series?: string | null
  logo_url?: string | null
  color?: string | null
}

export interface Driver {
  id: number
  first_name: string
  last_name: string
  name: string
  code: string | null
  permanent_number: number | null
  nationality: string | null
  team_id: number | null
  team_name?: string | null
  season_number?: number | null
  headshot_url?: string | null
}

export interface DriverDetail extends Driver {
  team: Team | null
}

export interface RaceWinner {
  name: string
  code: string | null
  nationality: string | null
  headshot_url?: string | null
}

export interface Circuit {
  id: number
  name: string
  city: string | null
  country: string | null
  length_km: number | null
  laps: number | null
  round?: number | null
  winner?: RaceWinner | null
  sprint_winner?: RaceWinner | null
}

export interface Race {
  id: number
  season: number
  series?: string
  round: number
  name: string
  date: string | null
  circuit_id: number | null
  circuit_name: string | null
  circuit_country: string | null
  is_testing?: boolean
}

export interface RaceResult {
  id: number
  race_id: number
  driver_id: number
  driver_name: string | null
  driver_code: string | null
  driver_nationality: string | null
  team_id: number | null
  team_name: string | null
  position: number | null
  points: number
  sprint_points: number
  grid: number | null
  laps: number | null
  status: string | null
  fastest_lap: boolean
}

export interface DriverStanding {
  position: number
  driver_id: number
  driver_name: string
  driver_code: string | null
  nationality: string | null
  headshot_url?: string | null
  team_name: string | null
  points: number
  wins: number
  podiums: number
  races: number
}

export interface TeamStanding {
  position: number | null
  position_text?: string | null
  excluded?: boolean
  sanctioned?: boolean
  sanction_type?: string | null
  sanction_note?: string | null
  team_id: number | null
  team_name: string
  points: number
  wins: number
  podiums: number
  races: number
}

export interface Standings<T> {
  season: number | null
  data: T[]
  official?: boolean
  note?: string
  /** Corridas/etapas da temporada que já têm resultados oficiais. */
  completed_races?: number
  /** Total de etapas oficiais do campeonato na temporada (exclui pré-temporada). */
  total_races?: number
  /** Existe corrida encerrada ainda sem resultados na fonte: voltar a consultar. */
  pending_results?: boolean
}

export type ResultsStateName =
  | "available"
  | "upcoming"
  | "in_progress"
  | "pending"
  | "unavailable"

export interface ResultsState {
  state: ResultsStateName
  /** Verdadeiro somente quando há resultados publicados. */
  final: boolean
  message: string | null
}

export interface RaceResultsResponse extends Paginated<RaceResult> {
  results_state?: ResultsState
}

export interface QualifyingRow {
  position: number | null
  driver_name: string | null
  driver_code: string | null
  driver_number: string | null
  team_name: string | null
  q1: string | null
  q2: string | null
  q3: string | null
  best_time: string | null
}

export interface QualifyingResponse {
  data: QualifyingRow[]
  info: {
    season: number
    round: number
    series: string
    /** `qualifying`: tempos; `starting_grid`: apenas grid; `none`: sem dados. */
    kind: "qualifying" | "starting_grid" | "none"
    columns: Array<"q1" | "q2" | "q3">
    message: string | null
  }
}

export interface ScheduleInfo {
  source: string
  status: "fresh" | "stale" | "seed"
  stale: boolean
  fetched_at: string | null
  time_zone_display: string
}

export interface PreseasonMetadata {
  season: number
  series: "f1" | "f2" | "f3" | string
  status: "confirmed" | "tbd"
  name: string | null
  start_date: string | null
  end_date: string | null
  start_utc: string | null
  end_utc: string | null
  switch_at_utc: string | null
  is_time_confirmed: boolean
  time_status: "confirmed" | "date_only" | "tbd" | string
  circuit: string | null
  location: string | null
  country: string | null
  source?: string | null
}

export interface NextRace {
  source: string
  round: number | null
  name: string | null
  country: string | null
  location: string | null
  circuit: string | null
  weekend_start: string
  weekend_end: string
  race_start: string | null
  sessions?: LiveSessionEntry[] | null
  schedule?: ScheduleInfo | null
  offseason?: boolean
  season?: number
  standings_season?: number | null
  preseason?: PreseasonMetadata | null
  message?: string
  is_testing?: boolean
  event_type?: "race" | "test"
  time_status?: string
  is_time_confirmed?: boolean
}

export interface NewsItem {
  id: string
  title: string
  slug: string
  url: string
  article_type: string
  updated_at: string
  meta_description: string | null
  image: string | null
  matched: boolean
  title_en?: string
  meta_description_en?: string | null
}

export interface NewsArticleSummary {
  title: string | null
  url: string
  sentences: number
  summary: string[]
  summary_en: string[]
  summary_source?: "body" | "metadata"
  limitation_note?: string | null
}

export interface LiveSession {
  key: number
  session_key?: number
  name: string | null
  session_name?: string | null
  type: string | null
  year: number
  circuit: string | null
  country: string | null
  location: string | null
  meeting_name: string | null
  date_start: string
  date_end: string
  state: "scheduled" | "live" | "finished"
  live: boolean
  is_testing?: boolean
  period?: string | null
  time_status?: "confirmed" | "estimated"
  is_time_confirmed?: boolean
}

export interface LiveSessionEntry {
  key: number
  session_key?: number
  name: string | null
  session_name?: string | null
  type: string | null
  date_start: string
  date_end: string
  state: "scheduled" | "live" | "finished"
  is_testing?: boolean
  period?: string | null
  time_status?: "confirmed" | "estimated"
  is_time_confirmed?: boolean
}

export interface SessionLike {
  key?: number
  session_key?: number
  name?: string | null
  session_name?: string | null
  type?: string | null
  [key: string]: any
}

/**
 * Identifica se uma sessão corresponde à Corrida Principal (Race),
 * verificando o identificador canônico (session_name / type) ou nomes localizados legados.
 */
export function isRaceSession(session?: SessionLike | null): boolean {
  if (!session) return false
  const canonName = (session.session_name ?? "").toLowerCase().trim()
  const name = (session.name ?? "").toLowerCase().trim()
  const type = (session.type ?? "").toLowerCase().trim()

  // 1. Identificador canônico exato da OpenF1
  if (canonName === "race") return true

  // 2. Rótulos localizados legados em português ou inglês (incluindo Feature Race da F2/F3)
  const raceNames = ["race", "corrida", "corrida principal", "feature race"]
  if (raceNames.includes(name) || raceNames.includes(canonName)) {
    return true
  }

  // 3. session_type exato "Race" (garantindo que não seja Sprint)
  if (type === "race" && !canonName.includes("sprint") && !name.includes("sprint")) {
    return true
  }

  return false
}

/**
 * Encontra a sessão de Corrida Principal dentro de uma lista de sessões de um evento.
 */
export function findRaceSession<T extends SessionLike = SessionLike>(
  sessions?: T[] | null
): T | undefined {
  if (!sessions || !Array.isArray(sessions)) return undefined
  return sessions.find(isRaceSession) as T | undefined
}

export interface LiveMeetingEntry {
  meeting_key: number
  round: number
  is_testing?: boolean
  meeting_name: string
  circuit: string | null
  country: string | null
  location: string | null
  date_start: string
  date_end: string
  sessions: LiveSessionEntry[]
}

export interface LiveDriverRow {
  driver_number: number
  name: string
  code: string | null
  team: string | null
  team_colour: string | null
  position: number | null
  gap_to_leader: number | string | null
  interval: number | string | null
  lap_number: number | null
  compound: string | null
  stops: number
  last_lap: number | null
}

export interface LiveWeather {
  air_temperature: number | null
  track_temperature: number | null
  wind_speed: number | null
  humidity: number | null
  rainfall: number | null
}

export interface LiveMessage {
  date: string | null
  message: string | null
  flag: string | null
}

export interface SourceStatus {
  available: boolean
  status_code?: number | null
  reason?: string | null
  message?: string | null
}

export interface LiveTower {
  session: LiveSession | null
  flag: string | null
  current_lap: number | null
  drivers: LiveDriverRow[]
  weather: LiveWeather
  messages: LiveMessage[]
  updated_at?: string
  data_status?: "live" | "cached" | "scheduled" | "finished" | "unavailable"
  source_status?: SourceStatus
  is_stale?: boolean
  last_valid_update?: string | null
  series?: string
}

export class ApiError extends Error {
  status: number
  details?: any

  constructor(message: string, status: number, details?: any) {
    super(message)
    this.status = status
    this.details = details
  }
}

const BASE_URL = `${import.meta.env?.VITE_API_URL ?? ""}/api/v1`

const SHORT_GET_CACHE_TTL_MS = 1500
const IN_FLIGHT_GET_REQUESTS = new Map<string, Promise<unknown>>()
const SHORT_GET_CACHE = new Map<string, { expiresAt: number; value: unknown }>()

function canonicalizeGetKey(path: string): string {
  const qIndex = path.indexOf("?")
  const pathname = qIndex >= 0 ? path.slice(0, qIndex) : path
  const rawQuery = qIndex >= 0 ? path.slice(qIndex + 1) : ""
  const params = new URLSearchParams(rawQuery)
  if (pathname === "/races" && !params.has("page")) {
    params.set("page", "1")
  }
  const sorted = [...params.entries()].sort(([aKey, aVal], [bKey, bVal]) =>
    aKey === bKey ? aVal.localeCompare(bVal) : aKey.localeCompare(bKey),
  )
  if (sorted.length === 0) return pathname
  const normalized = new URLSearchParams()
  for (const [k, v] of sorted) {
    normalized.append(k, v)
  }
  return `${pathname}?${normalized.toString()}`
}

function isShortCacheableGetPath(canonicalKey: string): boolean {
  const qIndex = canonicalKey.indexOf("?")
  const pathname = qIndex >= 0 ? canonicalKey.slice(0, qIndex) : canonicalKey
  return (
    pathname === "/seasons" ||
    pathname === "/standings/drivers" ||
    pathname === "/standings/teams" ||
    pathname === "/races"
  )
}

export function clearApiRequestCache(): void {
  IN_FLIGHT_GET_REQUESTS.clear()
  SHORT_GET_CACHE.clear()
}

async function fetchJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, init)
  const body = (await res.json().catch(() => null)) as
    (T & { error?: string; details?: any }) | null
  if (!res.ok || body === null) {
    throw new ApiError(
      body?.error ?? `Erro na resposta da API (${res.status})`,
      res.status,
      body?.details
    )
  }
  return body as T
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const method = init?.method ? init.method.toUpperCase() : "GET"
  const isPlainGet = method === "GET" && !init?.signal && init?.cache !== "no-store"

  if (!isPlainGet) {
    if (method !== "GET") {
      SHORT_GET_CACHE.clear()
    }
    return fetchJson<T>(path, init)
  }

  const key = canonicalizeGetKey(path)
  const shortCacheable = isShortCacheableGetPath(key)
  if (shortCacheable) {
    const cached = SHORT_GET_CACHE.get(key)
    if (cached && cached.expiresAt > Date.now()) {
      return cached.value as T
    }
    if (cached) {
      SHORT_GET_CACHE.delete(key)
    }
  }

  const inFlight = IN_FLIGHT_GET_REQUESTS.get(key)
  if (inFlight) {
    return inFlight as Promise<T>
  }

  const promise = fetchJson<T>(path, init)
    .then((data) => {
      if (shortCacheable) {
        SHORT_GET_CACHE.set(key, {
          expiresAt: Date.now() + SHORT_GET_CACHE_TTL_MS,
          value: data,
        })
      }
      return data
    })
    .finally(() => {
      IN_FLIGHT_GET_REQUESTS.delete(key)
    })

  IN_FLIGHT_GET_REQUESTS.set(key, promise)
  return promise
}

function qs(params: Record<string, string | number | undefined>) {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") {
      search.set(key, String(value))
    }
  }
  const query = search.toString()
  return query ? `?${query}` : ""
}

export async function fetchAll<T>(
  fn: (params: { page: number; per_page: number }) => Promise<Paginated<T>>,
  options?: { concurrency?: number },
): Promise<T[]> {
  const first = await fn({ page: 1, per_page: 50 })
  const totalPages = first.meta?.pages ?? 1
  if (totalPages <= 1) {
    return [...first.data]
  }

  const concurrency = Math.max(1, Math.min(8, options?.concurrency ?? 4))
  const all = [...first.data]

  for (let startPage = 2; startPage <= totalPages; startPage += concurrency) {
    const batchPages: number[] = []
    for (let p = startPage; p < startPage + concurrency && p <= totalPages; p += 1) {
      batchPages.push(p)
    }
    const batchResults = await Promise.all(
      batchPages.map((page) => fn({ page, per_page: 50 })),
    )
    for (const res of batchResults) {
      all.push(...res.data)
    }
  }

  return all
}

export async function fetchAllRaceResults(
  raceId: number,
  options?: { concurrency?: number },
): Promise<RaceResultsResponse> {
  const first = await api.raceResults(raceId, { page: 1, per_page: 50 })
  const totalPages = first.meta?.pages ?? 1
  if (totalPages <= 1) {
    return first
  }

  const concurrency = Math.max(1, Math.min(8, options?.concurrency ?? 4))
  const all = [...first.data]

  for (let startPage = 2; startPage <= totalPages; startPage += concurrency) {
    const batchPages: number[] = []
    for (let p = startPage; p < startPage + concurrency && p <= totalPages; p += 1) {
      batchPages.push(p)
    }
    const batchResults = await Promise.all(
      batchPages.map((page) => api.raceResults(raceId, { page, per_page: 50 })),
    )
    for (const res of batchResults) {
      all.push(...res.data)
    }
  }

  return {
    ...first,
    data: all,
    meta: {
      ...first.meta,
      per_page: all.length,
    },
  }
}

export type ListParams = {
  page?: number
  per_page?: number
}

function isF2F3Series(series?: string): series is "f2" | "f3" {
  return series === "f2" || series === "f3"
}

export const api = {
  health: () => request<{ status: string; service: string }>("/health"),

  seasons: async (series?: string) => {
    const res = await request<{ data: number[] }>(`/seasons${qs({ series })}`)
    if (isF2F3Series(series) && Array.isArray(res?.data) && res.data.length > 0) {
      const latestSeason = Math.max(...res.data)
      setF2F3ActiveSeason(series, latestSeason)
    }
    return res
  },

  drivers: async (params: ListParams & { team_id?: number; season?: number; series?: string } = {}) => {
    const res = await request<Paginated<Driver>>(`/drivers${qs(params)}`)
    if (isF2F3Series(params.series) && Array.isArray(res?.data) && res.data.length > 0) {
      const rowSeason = (res.data[0] as Driver & { season?: number | null })?.season ?? params.season
      if (typeof rowSeason === "number") {
        setF2F3ActiveSeason(params.series, rowSeason)
      }
    }
    return res
  },

  teams: async (params: ListParams & { season?: number; series?: string } = {}) => {
    const res = await request<Paginated<Team>>(`/teams${qs(params)}`)
    if (isF2F3Series(params.series) && Array.isArray(res?.data) && res.data.length > 0) {
      const rowSeason = res.data[0]?.season ?? params.season
      if (typeof rowSeason === "number") {
        registerF2F3RosterTeams(params.series, rowSeason, res.data)
      }
    }
    return res
  },

  circuits: (params: ListParams & { season?: number; series?: string; race_type?: string } = {}) =>
    request<Paginated<Circuit>>(`/circuits${qs(params)}`),

  races: (params: ListParams & { season?: number; series?: string } = {}) =>
    request<Paginated<Race>>(`/races${qs(params)}`),

  race: (raceId: number) => request<Race>(`/races/${raceId}`),

  nextRace: () => request<NextRace>("/next-race"),
  nextF2Race: async () => {
    const res = await request<NextRace>("/f2/next-race")
    const targetSeason = res?.standings_season ?? res?.season
    if (typeof targetSeason === "number") {
      setF2F3ActiveSeason("f2", targetSeason)
    }
    return res
  },
  nextF3Race: async () => {
    const res = await request<NextRace>("/f3/next-race")
    const targetSeason = res?.standings_season ?? res?.season
    if (typeof targetSeason === "number") {
      setF2F3ActiveSeason("f3", targetSeason)
    }
    return res
  },

  latestNews: (series?: string, limit = 3) =>
    request<{ data: NewsItem[] }>(`/news?upcoming=1&limit=${limit}&lang=pt-BR${series ? `&series=${series}` : ''}`),

  brazilianNews: (series: "f1" | "f2" | "f3" = "f1", limit = 3) =>
    request<{ data: NewsItem[] }>(
      `/news?br_drivers=1&series=${series}&limit=${limit}&lang=pt-BR`,
    ),

  newsArticle: (
    url: string,
    meta?: {
      title?: string | null
      meta_description?: string | null
      article_type?: string | null
    },
  ) =>
    request<NewsArticleSummary>(
      `/news/article${qs({
        url,
        lang: "pt-BR",
        title: meta?.title ?? undefined,
        meta_description: meta?.meta_description ?? undefined,
        article_type: meta?.article_type ?? undefined,
      })}`,
    ),

  liveTower: (
    sessionKey?: number | null,
    options?: { series?: string; init?: RequestInit } | RequestInit
  ) => {
    const isOptions =
      options &&
      typeof options === "object" &&
      ("series" in options || "init" in options)
    const series = isOptions ? (options as { series?: string }).series : undefined
    const init = isOptions
      ? (options as { init?: RequestInit }).init
      : (options as RequestInit | undefined)
    const params: Record<string, any> = {}
    if (sessionKey) params.session_key = sessionKey
    if (series) params.series = series
    return request<LiveTower>(`/live/tower${qs(params)}`, init)
  },

  liveSessions: (year?: number, series?: string) =>
    request<{ year: number; series?: string; data: LiveMeetingEntry[]; schedule?: ScheduleInfo | null }>(
      `/live/sessions${qs({ year, series })}`,
    ),

  liveState: (sessionKey?: number | null, series?: string) =>
    request<{
      active: boolean
      state: string
      session_key?: number
      session_name?: string
      meeting_name?: string
      date_start?: string
      date_end?: string
      series?: string
      is_testing?: boolean
    }>(`/live/state${qs({ session_key: sessionKey ?? undefined, series })}`),

  raceResults: (raceId: number, params: ListParams = {}) =>
    request<RaceResultsResponse>(`/races/${raceId}/results${qs(params)}`),

  raceQualifying: (raceId: number) =>
    request<QualifyingResponse>(`/races/${raceId}/qualifying`),

  driverStandings: (season?: number, series?: string) =>
    request<Standings<DriverStanding>>(`/standings/drivers${qs({ season, series })}`),

  teamStandings: (season?: number, series?: string) =>
    request<Standings<TeamStanding>>(`/standings/teams${qs({ season, series })}`),
}
