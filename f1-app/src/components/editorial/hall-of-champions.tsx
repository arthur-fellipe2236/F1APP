import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react"
import {
  AlertCircle,
  Award,
  ChevronLeft,
  ChevronRight,
  Clock,
  RefreshCw,
  Shield,
  Trophy,
} from "lucide-react"

import { TeamInline } from "@/components/team-name"
import { Skeleton } from "@/components/ui/skeleton"
import { api, type DriverStanding, type Standings, type TeamStanding } from "@/lib/api"
import { teamLogo } from "@/lib/assets"
import {
  buildHallSeasonData,
  FIRST_CONSTRUCTORS_CHAMPIONSHIP_SEASON,
  type ChampionStatus,
  type HallSeasonData,
} from "@/lib/champions"
import { formatNumber, formatPoints } from "@/lib/format"
import { createRequestGate } from "@/lib/request-gate"
import { cn } from "@/lib/utils"

const FIRST_F1_SEASON = 1950

export interface HallOfChampionsProps {
  initialSeason?: number
  className?: string
}

function getDriverInitials(name: string | null): string {
  if (!name) return "?"
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "?"
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

function StatusPill({ status }: { status: ChampionStatus }) {
  const label =
    status === "confirmed"
      ? "Título Oficial"
      : status === "in_progress"
      ? "Em Andamento"
      : status === "not_instituted"
      ? "Não Instituído"
      : "Indisponível"

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.08em]",
        status === "confirmed" &&
          "border-[color-mix(in_srgb,var(--theme-primary)_35%,transparent)] bg-[var(--theme-glow-subtle)] text-[var(--theme-primary)]",
        status === "in_progress" &&
          "border-amber-500/35 bg-amber-500/10 text-amber-600 dark:text-amber-300",
        status === "not_instituted" &&
          "border-[var(--border-medium)] bg-[var(--bg-surface-elevated)] text-[var(--text-muted)]",
        status === "unavailable" &&
          "border-[var(--border-medium)] bg-[var(--bg-surface-elevated)] text-[var(--text-muted)]",
      )}
    >
      {status === "confirmed" && <Award className="size-3 shrink-0" aria-hidden="true" />}
      {status === "in_progress" && <Clock className="size-3 shrink-0" aria-hidden="true" />}
      {label}
    </span>
  )
}

function PanelSkeleton() {
  return (
    <div
      className="editorial-surface p-5 sm:p-6 space-y-4"
      aria-busy="true"
      aria-label="Carregando dados históricos da temporada"
    >
      <div className="flex items-center justify-between gap-2">
        <Skeleton className="h-3.5 w-40" />
        <Skeleton className="h-5 w-24 rounded-full" />
      </div>
      <div className="flex items-center gap-4">
        <Skeleton className="size-16 sm:size-20 rounded-xl shrink-0" />
        <div className="space-y-2 flex-1 min-w-0">
          <Skeleton className="h-7 w-48 max-w-full" />
          <Skeleton className="h-4 w-36 max-w-full" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 pt-2">
        <Skeleton className="h-14 rounded-lg" />
        <Skeleton className="h-14 rounded-lg" />
      </div>
    </div>
  )
}

export function HallOfChampions({
  initialSeason,
  className,
}: HallOfChampionsProps) {
  const maxSeason = useMemo(() => new Date().getUTCFullYear(), [])
  const seasonOptions = useMemo(
    () =>
      Array.from(
        { length: Math.max(1, maxSeason - FIRST_F1_SEASON + 1) },
        (_, index) => maxSeason - index,
      ),
    [maxSeason],
  )

  const clampedInitial =
    typeof initialSeason === "number" &&
    Number.isInteger(initialSeason) &&
    initialSeason >= FIRST_F1_SEASON &&
    initialSeason <= maxSeason
      ? initialSeason
      : maxSeason

  const [selectedSeason, setSelectedSeason] = useState<number>(clampedInitial)
  const [seasonData, setSeasonData] = useState<HallSeasonData | null>(null)
  const [loading, setLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)
  const [brokenPhotoUrl, setBrokenPhotoUrl] = useState<string | null>(null)
  const [brokenConstructorLogoUrl, setBrokenConstructorLogoUrl] = useState<string | null>(null)

  const cacheRef = useRef<Map<number, HallSeasonData>>(new Map())
  const gateRef = useRef(createRequestGate())
  const abortRef = useRef<AbortController | null>(null)

  const headingId = useId()
  const selectId = useId()

  const loadSeason = useCallback(
    async (seasonYear: number, forceRefresh = false) => {
      if (!forceRefresh) {
        const cached = cacheRef.current.get(seasonYear)
        if (cached) {
          abortRef.current?.abort()
          gateRef.current.invalidate()
          setSeasonData(cached)
          setError(null)
          setLoading(false)
          return
        }
      }

      abortRef.current?.abort()
      const controller = new AbortController()
      abortRef.current = controller
      const token = gateRef.current.begin()

      setLoading(true)
      setError(null)

      try {
        const shouldFetchTeams = seasonYear >= FIRST_CONSTRUCTORS_CHAMPIONSHIP_SEASON
        const [driverRes, teamRes] = await Promise.allSettled([
          api.driverStandings(seasonYear, "f1"),
          shouldFetchTeams ? api.teamStandings(seasonYear, "f1") : Promise.resolve(null),
        ])

        if (!gateRef.current.isCurrent(token) || controller.signal.aborted) {
          return
        }

        const driverFailed = driverRes.status === "rejected"
        const teamFailed = shouldFetchTeams && teamRes.status === "rejected"

        if (driverFailed && (!shouldFetchTeams || teamFailed)) {
          const reason = driverRes.reason
          const message =
            reason instanceof Error && reason.message
              ? reason.message
              : "Não foi possível carregar os campeões desta temporada."
          setError(message)
          setSeasonData(null)
          setLoading(false)
          return
        }

        const driverStandings: Standings<DriverStanding> | null =
          driverRes.status === "fulfilled" ? driverRes.value : null
        const teamStandings: Standings<TeamStanding> | null =
          teamRes.status === "fulfilled" ? teamRes.value : null

        const built = buildHallSeasonData(seasonYear, driverStandings, teamStandings, {
          currentSeason: maxSeason,
        })

        if (!driverFailed && !teamFailed) {
          cacheRef.current.set(seasonYear, built)
        }

        setSeasonData(built)
        setError(null)
      } catch (err) {
        if (!gateRef.current.isCurrent(token) || controller.signal.aborted) {
          return
        }
        setError(
          err instanceof Error && err.message
            ? err.message
            : "Erro inesperado ao carregar o Hall dos Campeões.",
        )
        setSeasonData(null)
      } finally {
        if (gateRef.current.isCurrent(token) && !controller.signal.aborted) {
          setLoading(false)
        }
      }
    },
    [maxSeason],
  )

  useEffect(() => {
    void loadSeason(selectedSeason)
    return () => {
      abortRef.current?.abort()
      gateRef.current.invalidate()
    }
  }, [loadSeason, selectedSeason])

  const canGoPrevious = selectedSeason > FIRST_F1_SEASON
  const canGoNext = selectedSeason < maxSeason

  const driver = seasonData?.driver
  const constructor = seasonData?.constructor
  const constructorLogo =
    constructor?.status === "confirmed" && constructor.teamName
      ? teamLogo(constructor.teamName, selectedSeason)
      : null

  const showDriverPhoto = Boolean(
    driver?.photoUrl && brokenPhotoUrl !== driver.photoUrl,
  )
  const showConstructorLogo = Boolean(
    constructorLogo?.url && brokenConstructorLogoUrl !== constructorLogo.url,
  )

  return (
    <section
      id="hall-dos-campeoes"
      aria-labelledby={headingId}
      className={cn("space-y-5", className)}
    >
      {/* Cabeçalho da Seção + Navegação por Temporada */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <span className="editorial-kicker">Acervo Oficial FIA • 1950–{maxSeason}</span>
          <h2 id={headingId} className="editorial-title-serif text-2xl sm:text-3xl">
            Hall dos Campeões
          </h2>
          <p className="text-xs sm:text-sm text-[var(--text-muted)]">
            Campeões mundiais de Pilotos e Construtores confirmados por temporada
          </p>
        </div>

        <div
          className="flex flex-wrap items-center gap-2 self-start sm:self-auto"
          role="group"
          aria-label="Navegação por temporada do Hall dos Campeões"
        >
          <button
            type="button"
            onClick={() => canGoPrevious && setSelectedSeason((s) => s - 1)}
            disabled={!canGoPrevious}
            aria-label="Temporada anterior"
            className="inline-flex items-center justify-center gap-1 h-9 px-2.5 rounded-lg border border-[var(--border-medium)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-headline)] hover:border-[var(--theme-primary)] disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
          >
            <ChevronLeft className="size-4 shrink-0" aria-hidden="true" />
            <span className="hidden xs:inline">Anterior</span>
          </button>

          <label htmlFor={selectId} className="sr-only">
            Selecionar temporada
          </label>
          <select
            id={selectId}
            value={selectedSeason}
            onChange={(event) => setSelectedSeason(Number(event.target.value))}
            aria-label="Selecionar temporada do Hall dos Campeões"
            className="h-9 px-3 rounded-lg border border-[var(--border-medium)] bg-[var(--bg-surface)] font-mono text-xs font-bold text-[var(--text-headline)] focus:outline-none focus:border-[var(--theme-primary)] cursor-pointer"
          >
            {seasonOptions.map((year) => (
              <option key={year} value={year}>
                Temporada {year}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => canGoNext && setSelectedSeason((s) => s + 1)}
            disabled={!canGoNext}
            aria-label="Próxima temporada"
            className="inline-flex items-center justify-center gap-1 h-9 px-2.5 rounded-lg border border-[var(--border-medium)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-headline)] hover:border-[var(--theme-primary)] disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
          >
            <span className="hidden xs:inline">Próxima</span>
            <ChevronRight className="size-4 shrink-0" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Estado de Erro */}
      {error && !loading ? (
        <div
          role="alert"
          className="editorial-surface p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-rose-500/30"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="size-5 text-rose-500 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-sm font-semibold text-[var(--text-headline)]">
                Não foi possível carregar os campeões da temporada {selectedSeason}.
              </p>
              <p className="text-xs text-[var(--text-muted)]">{error}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void loadSeason(selectedSeason, true)}
            className="inline-flex items-center gap-2 h-9 px-3.5 rounded-lg border border-[var(--border-medium)] bg-[var(--bg-surface-elevated)] text-xs font-semibold text-[var(--text-headline)] hover:border-[var(--theme-primary)] transition-colors cursor-pointer shrink-0 self-start sm:self-auto"
          >
            <RefreshCw className="size-3.5 shrink-0" aria-hidden="true" />
            Tentar novamente
          </button>
        </div>
      ) : loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
          <PanelSkeleton />
          <PanelSkeleton />
        </div>
      ) : (
        /* Dois Painéis Independentes: Pilotos & Construtores */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
          {/* Painel 1: Campeão Mundial de Pilotos */}
          <article className="editorial-surface p-5 sm:p-6 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <Trophy className="size-4 text-[var(--theme-primary)] shrink-0" aria-hidden="true" />
                  <span className="editorial-kicker">Campeão Mundial de Pilotos</span>
                </div>
                {driver && <StatusPill status={driver.status} />}
              </div>

              {driver?.status === "confirmed" && driver.driverName ? (
                <div className="flex items-center gap-4 min-w-0">
                  {showDriverPhoto && driver.photoUrl ? (
                    <img
                      src={driver.photoUrl}
                      alt={driver.driverName}
                      onError={() => setBrokenPhotoUrl(driver.photoUrl)}
                      className="size-16 sm:size-20 rounded-xl object-cover object-top border border-[var(--border-medium)] bg-[var(--bg-surface-elevated)] shrink-0"
                    />
                  ) : (
                    <div
                      aria-hidden="true"
                      className="size-16 sm:size-20 rounded-xl border border-[var(--border-medium)] bg-[var(--bg-surface-elevated)] flex items-center justify-center font-mono text-lg sm:text-xl font-bold text-[var(--text-headline)] shrink-0"
                    >
                      {getDriverInitials(driver.driverName)}
                    </div>
                  )}

                  <div className="min-w-0 space-y-1.5">
                    <h3 className="editorial-title-serif text-2xl sm:text-[1.75rem] leading-tight text-[var(--text-headline)] break-words">
                      {driver.driverName}
                    </h3>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-muted)]">
                      {driver.teamName && (
                        <TeamInline name={driver.teamName} season={selectedSeason} />
                      )}
                      {driver.nationality && (
                        <span className="font-mono uppercase tracking-wider text-[10.5px]">
                          {driver.nationality}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-[var(--border-fine)] bg-[var(--bg-surface-elevated)] p-4 space-y-1.5">
                  <p className="text-sm font-semibold text-[var(--text-headline)]">
                    Temporada {selectedSeason}
                  </p>
                  <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                    {driver?.note ??
                      "Dados históricos insuficientes para confirmar o campeão de pilotos."}
                  </p>
                </div>
              )}
            </div>

            {driver?.status === "confirmed" && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-lg border border-[var(--border-fine)] bg-[var(--bg-surface-elevated)] px-3.5 py-2.5">
                    <span className="block font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                      Pontos
                    </span>
                    <span className="font-mono text-base sm:text-lg font-bold text-[var(--text-headline)] tabular-nums">
                      {formatPoints(driver.points)}
                    </span>
                  </div>
                  <div className="rounded-lg border border-[var(--border-fine)] bg-[var(--bg-surface-elevated)] px-3.5 py-2.5">
                    <span className="block font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                      Vitórias
                    </span>
                    <span className="font-mono text-base sm:text-lg font-bold text-[var(--text-headline)] tabular-nums">
                      {formatNumber(driver.wins)}
                    </span>
                  </div>
                </div>
                {driver.note && (
                  <p className="text-[11px] leading-relaxed text-[var(--text-muted)] border-t border-[var(--border-fine)] pt-2.5">
                    {driver.note}
                  </p>
                )}
              </div>
            )}
          </article>

          {/* Painel 2: Campeão Mundial de Construtores */}
          <article className="editorial-surface p-5 sm:p-6 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <Shield className="size-4 text-[var(--theme-primary)] shrink-0" aria-hidden="true" />
                  <span className="editorial-kicker">Campeão Mundial de Construtores</span>
                </div>
                {constructor && <StatusPill status={constructor.status} />}
              </div>

              {constructor?.status === "confirmed" && constructor.teamName ? (
                <div className="flex items-center gap-4 min-w-0">
                  {showConstructorLogo && constructorLogo?.url ? (
                    <div
                      className="size-16 sm:size-20 rounded-xl border border-[var(--border-medium)] p-2 flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor:
                          constructorLogo.color || "var(--bg-surface-elevated)",
                      }}
                    >
                      <img
                        src={constructorLogo.url}
                        alt={constructor.teamName}
                        onError={() =>
                          setBrokenConstructorLogoUrl(constructorLogo.url)
                        }
                        className="max-h-full max-w-full object-contain"
                      />
                    </div>
                  ) : (
                    <div
                      aria-hidden="true"
                      className="size-16 sm:size-20 rounded-xl border border-[var(--border-medium)] bg-[var(--bg-surface-elevated)] flex items-center justify-center shrink-0"
                    >
                      <Shield className="size-7 text-[var(--text-muted)]" />
                    </div>
                  )}

                  <div className="min-w-0 space-y-1">
                    <h3 className="editorial-title-serif text-2xl sm:text-[1.75rem] leading-tight text-[var(--text-headline)] break-words">
                      {constructor.teamName}
                    </h3>
                    <p className="font-mono text-[10.5px] uppercase tracking-wider text-[var(--text-muted)]">
                      Construtor Campeão • {selectedSeason}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-[var(--border-fine)] bg-[var(--bg-surface-elevated)] p-4 space-y-1.5">
                  <p className="text-sm font-semibold text-[var(--text-headline)]">
                    {constructor?.status === "not_instituted"
                      ? `Temporada ${selectedSeason} • Pré-1958`
                      : `Temporada ${selectedSeason}`}
                  </p>
                  <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                    {constructor?.note ??
                      "Dados históricos insuficientes para confirmar o campeão de construtores."}
                  </p>
                </div>
              )}
            </div>

            {constructor?.status === "confirmed" && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-lg border border-[var(--border-fine)] bg-[var(--bg-surface-elevated)] px-3.5 py-2.5">
                    <span className="block font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                      Pontos
                    </span>
                    <span className="font-mono text-base sm:text-lg font-bold text-[var(--text-headline)] tabular-nums">
                      {formatPoints(constructor.points)}
                    </span>
                  </div>
                  <div className="rounded-lg border border-[var(--border-fine)] bg-[var(--bg-surface-elevated)] px-3.5 py-2.5">
                    <span className="block font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                      Vitórias
                    </span>
                    <span className="font-mono text-base sm:text-lg font-bold text-[var(--text-headline)] tabular-nums">
                      {formatNumber(constructor.wins)}
                    </span>
                  </div>
                </div>
                {constructor.note && (
                  <p className="text-[11px] leading-relaxed text-[var(--text-muted)] border-t border-[var(--border-fine)] pt-2.5">
                    {constructor.note}
                  </p>
                )}
              </div>
            )}
          </article>
        </div>
      )}
    </section>
  )
}
