import { useMemo } from "react"
import { AlertCircle, Calendar, Flag, Gauge, RefreshCw } from "lucide-react"

import { useApi } from "@/hooks/use-api"
import {
  api,
  type DriverStanding,
  type NextRace,
  type Race,
  type RaceResult,
  type ResultsState,
  type TeamStanding,
} from "@/lib/api"
import { DISPLAY_TIME_ZONE } from "@/lib/datetime"
import { isTestingOrNonChampionshipRace } from "@/lib/season-progress"
import { SERIES_NAMES, type SeriesCategory } from "@/lib/series"
import { cn } from "@/lib/utils"

const REQUEST_TIMEOUT_MS = 8000

type RaceWithCompletionFlags = Race & {
  has_results?: boolean
  is_completed?: boolean
  is_cancelled?: boolean
  is_postponed?: boolean
}

interface LastRacePayload {
  race: RaceWithCompletionFlags | null
  results: RaceResult[] | null
  resultsState?: ResultsState
}

export interface ThermometerMetric {
  label: string
  value: string
  sub: string
}

export interface SeasonThermometerMetrics {
  gap: ThermometerMetric
  leader: ThermometerMetric
  scoringDrivers: ThermometerMetric
  scoringConstructors: ThermometerMetric
}

export interface EditorialSidebarProps {
  series: SeriesCategory
  effectiveSeason: number | string
  driverStandings?: readonly DriverStanding[] | null
  teamStandings?: readonly TeamStanding[] | null
  standingsLoading?: boolean
  standingsError?: string
  /** Opcional: permite reutilizar dados já carregados de próximo GP sem requisição duplicada. */
  nextRaceData?: NextRace | null
  nextRaceLoading?: boolean
  nextRaceError?: string
  onRetryNextRace?: () => void
  className?: string
}

function withTimeout<T>(promise: Promise<T>, timeoutMs = REQUEST_TIMEOUT_MS): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      reject(new Error("Tempo limite de 8s excedido ao consultar dados."))
    }, timeoutMs)

    promise.then(
      (value) => {
        window.clearTimeout(timer)
        resolve(value)
      },
      (err: unknown) => {
        window.clearTimeout(timer)
        reject(err)
      },
    )
  })
}

function fetchNextRaceBySeries(series: SeriesCategory): Promise<NextRace> {
  if (series === "f2") return api.nextF2Race()
  if (series === "f3") return api.nextF3Race()
  return api.nextRace()
}

function formatEditorialDate(isoStr: string | null | undefined): string {
  if (!isoStr || typeof isoStr !== "string") return ""
  const trimmed = isoStr.trim()
  if (!trimmed) return ""
  const parsed = new Date(trimmed.length === 10 ? `${trimmed}T12:00:00Z` : trimmed)
  if (Number.isNaN(parsed.getTime())) return trimmed
  return parsed.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: DISPLAY_TIME_ZONE,
  })
}

function selectLatestCompletedRace(
  races: readonly RaceWithCompletionFlags[],
  referenceDate: Date = new Date(),
): RaceWithCompletionFlags | null {
  const hasExplicitFlags = races.some(
    (r) => typeof r?.has_results === "boolean" || typeof r?.is_completed === "boolean",
  )

  const candidates = races
    .filter((r) => {
      if (!r || isTestingOrNonChampionshipRace(r)) return false
      if (r.is_cancelled || r.is_postponed) return false
      if (!Number.isFinite(Number(r.round)) || Number(r.round) <= 0) return false

      if (hasExplicitFlags) {
        return r.has_results === true && r.is_completed !== false
      }

      if (!r.date) return false
      const raceDate = new Date(r.date.length === 10 ? `${r.date}T23:59:59Z` : r.date)
      return !Number.isNaN(raceDate.getTime()) && raceDate <= referenceDate
    })
    .sort((a, b) => Number(b.round) - Number(a.round))

  return candidates[0] ?? null
}

/**
 * Calcula os quatro indicadores do Termômetro da Temporada exclusivamente a partir
 * dos dados reais já carregados de pilotos e construtores.
 */
export function computeSeasonThermometer(
  driversList?: readonly DriverStanding[] | null,
  constructorsList?: readonly TeamStanding[] | null,
): SeasonThermometerMetrics {
  const validDrivers = (Array.isArray(driversList) ? driversList : [])
    .map((d) => ({
      name: typeof d?.driver_name === "string" ? d.driver_name.trim() : "",
      pts: typeof d?.points === "number" && Number.isFinite(d.points) && d.points >= 0 ? d.points : NaN,
      pos: typeof d?.position === "number" && Number.isFinite(d.position) ? d.position : 999,
    }))
    .filter((d) => d.name.length > 0 && Number.isFinite(d.pts))
    .sort((a, b) => b.pts - a.pts || a.pos - b.pos)

  const validConstructors = (Array.isArray(constructorsList) ? constructorsList : [])
    .map((c) => ({
      name: typeof c?.team_name === "string" ? c.team_name.trim() : "",
      pts: typeof c?.points === "number" && Number.isFinite(c.points) && c.points >= 0 ? c.points : NaN,
      pos: typeof c?.position === "number" && Number.isFinite(c.position) ? c.position : 999,
    }))
    .filter((c) => c.name.length > 0 && Number.isFinite(c.pts))
    .sort((a, b) => b.pts - a.pts || a.pos - b.pos)

  let gapValue = "Dados insuficientes"
  let gapSub = "Aguardando classificação válida"
  if (validDrivers.length === 1) {
    gapValue = `${validDrivers[0].pts} pts`
    gapSub = `Líder isolado: ${validDrivers[0].name}`
  } else if (validDrivers.length >= 2) {
    const diff = Math.round((validDrivers[0].pts - validDrivers[1].pts) * 100) / 100
    if (diff === 0) {
      gapValue = "Empate (0 pts)"
      gapSub = `${validDrivers[0].name} e ${validDrivers[1].name} (${validDrivers[0].pts} pts)`
    } else {
      gapValue = `+${diff} pts`
      gapSub = `${validDrivers[0].name} sobre ${validDrivers[1].name}`
    }
  }

  let leaderValue = "Dados insuficientes"
  let leaderSub = "Aguardando construtores"
  if (validConstructors.length >= 1) {
    const topPts = validConstructors[0].pts
    const leaders = validConstructors.filter((c) => c.pts === topPts)
    if (leaders.length > 1) {
      leaderValue = `Empate (${topPts} pts)`
      leaderSub = leaders.map((l) => l.name).join(" / ")
    } else {
      leaderValue = validConstructors[0].name
      leaderSub = `${topPts} pts`
    }
  }

  const scoringDrivers = validDrivers.filter((d) => d.pts > 0).length
  const scoringConstructors = validConstructors.filter((c) => c.pts > 0).length

  return {
    gap: { label: "Diferença 1º–2º", value: gapValue, sub: gapSub },
    leader: { label: "Líder Construtores", value: leaderValue, sub: leaderSub },
    scoringDrivers: {
      label: "Pilotos Pontuando",
      value: validDrivers.length > 0 ? String(scoringDrivers) : "—",
      sub:
        validDrivers.length > 0
          ? `de ${validDrivers.length} classificados`
          : "Sem registros válidos",
    },
    scoringConstructors: {
      label: "Equipes Pontuando",
      value: validConstructors.length > 0 ? String(scoringConstructors) : "—",
      sub:
        validConstructors.length > 0
          ? `de ${validConstructors.length} construtores`
          : "Sem registros válidos",
    },
  }
}

export function EditorialSidebar({
  series,
  effectiveSeason,
  driverStandings,
  teamStandings,
  standingsLoading = false,
  standingsError,
  nextRaceData,
  nextRaceLoading,
  nextRaceError,
  onRetryNextRace,
  className,
}: EditorialSidebarProps) {
  const seasonNumber = useMemo(() => {
    const parsed = Number(effectiveSeason)
    return Number.isFinite(parsed) && parsed >= 1950 ? parsed : 0
  }, [effectiveSeason])

  const seriesLabel = SERIES_NAMES[series] ?? series.toUpperCase()
  const useExternalNextRace = nextRaceData !== undefined || nextRaceLoading !== undefined || nextRaceError !== undefined

  const internalNextRace = useApi<NextRace | null>(
    () => {
      if (useExternalNextRace) return Promise.resolve(null)
      return withTimeout(fetchNextRaceBySeries(series), REQUEST_TIMEOUT_MS)
    },
    [series, useExternalNextRace],
  )

  const resolvedNextRace = useExternalNextRace ? nextRaceData : internalNextRace.data
  const resolvedNextLoading = useExternalNextRace ? Boolean(nextRaceLoading) : internalNextRace.loading
  const resolvedNextError = useExternalNextRace ? nextRaceError : internalNextRace.error

  const lastRaceState = useApi<LastRacePayload>(
    async () => {
      if (!seasonNumber) {
        return { race: null, results: null }
      }
      const racesResponse = await withTimeout(
        api.races({ series, season: seasonNumber, page: 1, per_page: 50 }),
        REQUEST_TIMEOUT_MS,
      )
      const latest = selectLatestCompletedRace(racesResponse.data ?? [])
      if (!latest) {
        return { race: null, results: null }
      }
      const resultsResponse = await withTimeout(
        api.raceResults(latest.id, { page: 1, per_page: 50 }),
        REQUEST_TIMEOUT_MS,
      )
      return {
        race: latest,
        results: Array.isArray(resultsResponse.data) ? resultsResponse.data : null,
        resultsState: resultsResponse.results_state,
      }
    },
    [series, seasonNumber],
  )

  const thermometer = useMemo(
    () => computeSeasonThermometer(driverStandings, teamStandings),
    [driverStandings, teamStandings],
  )

  const thermometerItems = [
    thermometer.gap,
    thermometer.leader,
    thermometer.scoringDrivers,
    thermometer.scoringConstructors,
  ]

  const lastRace = lastRaceState.data?.race ?? null
  const lastRows = lastRaceState.data?.results ?? null
  const lastResultsState = lastRaceState.data?.resultsState

  const podium = useMemo(() => {
    if (!Array.isArray(lastRows)) return []
    return lastRows
      .filter(
        (r) =>
          r &&
          typeof r.position === "number" &&
          Number.isInteger(r.position) &&
          r.position >= 1 &&
          r.position <= 3 &&
          typeof r.driver_name === "string" &&
          r.driver_name.trim().length > 0,
      )
      .sort((a, b) => (a.position ?? 99) - (b.position ?? 99))
  }, [lastRows])

  const fastestLapDriver = useMemo(() => {
    if (!Array.isArray(lastRows)) return null
    return (
      lastRows.find(
        (r) =>
          r &&
          r.fastest_lap === true &&
          typeof r.driver_name === "string" &&
          r.driver_name.trim().length > 0,
      ) ?? null
    )
  }, [lastRows])

  const nextRaceCircuitText = [resolvedNextRace?.circuit, resolvedNextRace?.country]
    .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
    .join(" • ")

  const nextRaceDateText = formatEditorialDate(
    resolvedNextRace?.race_start || resolvedNextRace?.weekend_end || resolvedNextRace?.weekend_start,
  )

  const handleRetryNext = () => {
    if (useExternalNextRace) {
      onRetryNextRace?.()
    } else {
      internalNextRace.reload()
    }
  }

  return (
    <aside
      aria-label="Resumo de Corridas e Termômetro da Temporada"
      className={cn("editorial-premium-scope !bg-transparent !bg-none space-y-6", className)}
    >
      {/* Card 1: Próximo GP & Última Etapa */}
      <section className="editorial-surface p-5" aria-labelledby="editorial-sidebar-race-title">
        <h3
          id="editorial-sidebar-race-title"
          className="editorial-title-serif text-xl pb-2 mb-4 border-b border-[var(--border-fine)]"
        >
          Próximo GP &amp; Última Etapa
        </h3>

        <div className="flex flex-col gap-4">
          {/* Bloco Próximo GP */}
          <div className="flex flex-col gap-1.5" aria-live="polite">
            <div className="flex items-center justify-between gap-2">
              <span className="editorial-kicker inline-flex items-center gap-1.5">
                <Calendar className="h-3 w-3" aria-hidden="true" />
                Próximo GP
                {resolvedNextRace && !resolvedNextRace.offseason && resolvedNextRace.round
                  ? ` • Etapa ${resolvedNextRace.round}`
                  : ""}
              </span>
              <span className="text-[11px] font-mono text-[var(--text-muted)]">{seriesLabel}</span>
            </div>

            {resolvedNextLoading ? (
              <div className="space-y-2 py-1" role="status" aria-label="Carregando próximo GP">
                <div className="h-4 w-3/4 rounded bg-white/5 animate-pulse" />
                <div className="h-3 w-1/2 rounded bg-white/5 animate-pulse" />
              </div>
            ) : resolvedNextError ? (
              <div className="flex flex-col gap-2 pt-1" role="alert">
                <p className="text-xs text-[var(--text-muted)] flex items-start gap-1.5">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[var(--theme-primary)]" />
                  <span>{resolvedNextError}</span>
                </p>
                {(!useExternalNextRace || onRetryNextRace) && (
                  <button
                    type="button"
                    onClick={handleRetryNext}
                    className="self-start inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1 rounded border border-[var(--border-medium)] text-[var(--text-headline)] hover:bg-white/5 transition-colors cursor-pointer"
                  >
                    <RefreshCw className="h-3 w-3" />
                    Tentar novamente
                  </button>
                )}
              </div>
            ) : !resolvedNextRace || resolvedNextRace.offseason || !resolvedNextRace.name ? (
              <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                {resolvedNextRace?.message || `Informações do próximo GP de ${seriesLabel} indisponíveis no momento.`}
              </p>
            ) : (
              <>
                <p className="text-[15px] font-bold leading-snug text-[var(--text-headline)]">
                  {resolvedNextRace.name}
                </p>
                {nextRaceCircuitText && (
                  <p className="text-xs leading-snug text-[var(--text-muted)]">
                    {nextRaceCircuitText}
                  </p>
                )}
                {nextRaceDateText && (
                  <p className="text-xs leading-snug text-[var(--text-muted)]">
                    {resolvedNextRace.is_testing || resolvedNextRace.event_type === "test"
                      ? `Sessão: ${nextRaceDateText}`
                      : `Corrida: ${nextRaceDateText}`}
                  </p>
                )}
              </>
            )}
          </div>

          {/* Bloco Última Etapa */}
          <div
            className="flex flex-col gap-1.5 pt-3.5 border-t border-[var(--border-fine)]"
            aria-live="polite"
          >
            <span className="editorial-kicker inline-flex items-center gap-1.5">
              <Flag className="h-3 w-3" aria-hidden="true" />
              Última Etapa ({seasonNumber || effectiveSeason})
              {lastRace?.round ? ` • Etapa ${lastRace.round}` : ""}
            </span>

            {lastRaceState.loading ? (
              <div className="space-y-2 py-1" role="status" aria-label="Carregando última etapa">
                <div className="h-4 w-2/3 rounded bg-white/5 animate-pulse" />
                <div className="h-3 w-full rounded bg-white/5 animate-pulse" />
                <div className="h-3 w-5/6 rounded bg-white/5 animate-pulse" />
              </div>
            ) : lastRaceState.error ? (
              <div className="flex flex-col gap-2 pt-1" role="alert">
                <p className="text-xs text-[var(--text-muted)] flex items-start gap-1.5">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[var(--theme-primary)]" />
                  <span>{lastRaceState.error}</span>
                </p>
                <button
                  type="button"
                  onClick={lastRaceState.reload}
                  className="self-start inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-1 rounded border border-[var(--border-medium)] text-[var(--text-headline)] hover:bg-white/5 transition-colors cursor-pointer"
                >
                  <RefreshCw className="h-3 w-3" />
                  Tentar novamente
                </button>
              </div>
            ) : !lastRace ? (
              <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                Nenhuma etapa concluída registrada para {seriesLabel} em {seasonNumber || effectiveSeason}.
              </p>
            ) : podium.length < 3 ? (
              <>
                <p className="text-[15px] font-bold leading-snug text-[var(--text-headline)]">
                  {lastRace.name}
                </p>
                <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                  {lastResultsState?.message || "Pódio oficial ainda não consolidado."}
                </p>
              </>
            ) : (
              <>
                <p className="text-[15px] font-bold leading-snug text-[var(--text-headline)]">
                  {lastRace.name}
                </p>
                <ul className="mt-1 flex flex-col gap-1.5 list-none p-0 m-0">
                  {podium.map((row) => (
                    <li
                      key={`${row.position}-${row.driver_id}`}
                      className="flex items-baseline justify-between gap-2 text-[12.5px] leading-snug"
                    >
                      <span className="font-mono text-[11px] font-bold text-[var(--theme-primary)] min-w-[24px]">
                        P{row.position}
                      </span>
                      <span className="font-semibold text-[var(--text-headline)] flex-1 min-w-0 truncate">
                        {row.driver_name?.trim()}
                      </span>
                      {row.team_name && (
                        <span className="text-[11px] text-[var(--text-muted)] text-right shrink-0">
                          {row.team_name}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
                <p className="mt-1.5 text-[11.5px] leading-snug text-[var(--text-muted)] border-l-2 border-[var(--theme-primary)] pl-2">
                  {fastestLapDriver ? (
                    <>
                      Volta mais rápida:{" "}
                      <strong className="text-[var(--text-headline)]">
                        {fastestLapDriver.driver_name?.trim()}
                      </strong>
                    </>
                  ) : (
                    "Volta mais rápida não informada nos registros oficiais."
                  )}
                </p>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Card 2: Termômetro da Temporada */}
      <section className="editorial-surface p-5" aria-labelledby="editorial-sidebar-thermometer-title">
        <div className="flex items-center justify-between gap-2 pb-2 mb-4 border-b border-[var(--border-fine)]">
          <h3
            id="editorial-sidebar-thermometer-title"
            className="editorial-title-serif text-xl flex items-center gap-2"
          >
            <Gauge className="h-4 w-4 text-[var(--theme-primary)]" aria-hidden="true" />
            Termômetro da Temporada {seasonNumber || effectiveSeason}
          </h3>
        </div>

        {standingsLoading && !driverStandings?.length && !teamStandings?.length ? (
          <div className="grid grid-cols-2 gap-2.5" role="status" aria-label="Calculando termômetro">
            {[0, 1, 2, 3].map((slot) => (
              <div
                key={slot}
                className="rounded-lg border border-[var(--border-fine)] bg-[var(--bg-surface-elevated)] p-2.5 space-y-2"
              >
                <div className="h-2.5 w-3/4 rounded bg-white/5 animate-pulse" />
                <div className="h-4 w-1/2 rounded bg-white/5 animate-pulse" />
                <div className="h-2.5 w-5/6 rounded bg-white/5 animate-pulse" />
              </div>
            ))}
          </div>
        ) : standingsError && !driverStandings?.length && !teamStandings?.length ? (
          <p className="text-xs text-[var(--text-muted)] flex items-start gap-1.5" role="alert">
            <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[var(--theme-primary)]" />
            <span>Não foi possível calcular o termômetro: {standingsError}</span>
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-2.5" aria-live="polite">
            {thermometerItems.map((item) => (
              <div
                key={item.label}
                className="rounded-lg border border-[var(--border-fine)] bg-[var(--bg-surface-elevated)] p-2.5 flex flex-col gap-1 min-w-0"
              >
                <span className="font-mono text-[10px] font-bold tracking-[0.05em] uppercase text-[var(--text-muted)]">
                  {item.label}
                </span>
                <span className="text-sm font-bold leading-tight text-[var(--text-headline)] break-words">
                  {item.value}
                </span>
                <span className="text-[11px] leading-snug text-[var(--text-muted)] break-words">
                  {item.sub}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </aside>
  )
}
