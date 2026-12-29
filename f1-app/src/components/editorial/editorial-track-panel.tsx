import { useEffect, useMemo, useState } from "react"
import { AlertCircle, CalendarClock, RefreshCw, Trophy } from "lucide-react"

import { resolveCatalogedCircuitTrack } from "@/lib/circuit-tracks"
import { displayTeamName } from "@/lib/assets"
import {
  type DriverStanding,
  type LiveSessionEntry,
  type NextRace,
  type TeamStanding,
} from "@/lib/api"
import { formatSessionDateTime, instantMs } from "@/lib/datetime"
import {
  resolveEditorialTrackPanelView,
} from "@/lib/next-race-resolver"
import { SERIES_NAMES, type SeriesCategory } from "@/lib/series"
import { cn } from "@/lib/utils"

export interface EditorialTrackPanelProps {
  series: SeriesCategory
  effectiveSeason?: number | string
  race: NextRace | null
  driverStandings?: DriverStanding[] | null
  teamStandings?: TeamStanding[] | null
  referenceDate?: Date
  loading?: boolean
  error?: string
  onRetry?: () => void
  className?: string
}

interface RemainingTime {
  days: number
  hours: number
  minutes: number
  seconds: number
  done: boolean
}

function calculateRemaining(targetIso: string | null | undefined): RemainingTime {
  if (!targetIso) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, done: true }
  }
  const targetMs = instantMs(targetIso)
  const diff = (targetMs ?? Number.NaN) - Date.now()
  if (!Number.isFinite(diff) || diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, done: true }
  }
  return {
    days: Math.floor(diff / 86_400_000),
    hours: Math.floor(diff / 3_600_000) % 24,
    minutes: Math.floor(diff / 60_000) % 60,
    seconds: Math.floor(diff / 1_000) % 60,
    done: false,
  }
}

/**
 * Painel editorial de circuito, contagem regressiva e sessões da coluna direita do Hero:
 * - Loading sem dados: skeleton editorial estruturado, sem etapa ou cronômetro fictício.
 * - Erro sem dados: alerta honesto com botão "Tentar novamente" conectado ao reload real.
 * - Off-season / ausência legítima: aviso explícito com identificação fiel da categoria (F1/F2/F3).
 * - Sucesso com próxima etapa ativa: layout editorial (#hero-track-card / .session-panel) alinhado
 *   aos tokens da .editorial-premium-scope e exibindo todas as sessões disponíveis.
 */
export function EditorialTrackPanel({
  series,
  effectiveSeason,
  race,
  driverStandings,
  teamStandings,
  referenceDate,
  loading = false,
  error,
  onRetry,
  className,
}: EditorialTrackPanelProps) {
  const seriesName = SERIES_NAMES[series] ?? series.toUpperCase()
  const panelView = useMemo(
    () =>
      resolveEditorialTrackPanelView({
        race,
        effectiveSeason,
        driverStandings,
        teamStandings,
        error,
        referenceDate,
      }),
    [race, effectiveSeason, driverStandings, teamStandings, error, referenceDate],
  )
  const {
    activeRace,
    seasonLabel: seasonYear,
    isTesting,
    isDateOnlyPreseason,
    preseasonPeriodText,
  } = panelView

  const [trackSurface, setTrackSurface] = useState<"dark" | "light">("dark")
  const [top5Tab, setTop5Tab] = useState<"drivers" | "teams">("drivers")

  const nextSession = useMemo(() => {
    if (panelView.mode === "top5" || !activeRace || (activeRace.offseason && !isTesting)) {
      return { key: null as number | null, name: "Temporada em Preparação", date: null as string | null }
    }
    if (isTesting && activeRace.is_time_confirmed === false) {
      return { key: null as number | null, name: "Pré-Temporada Oficial", date: null as string | null }
    }
    if (!activeRace.sessions || activeRace.sessions.length === 0) {
      return {
        key: null as number | null,
        name: isTesting ? "Início dos Testes" : "Corrida Principal",
        date: activeRace.race_start ?? null,
      }
    }
    const now = Date.now()
    const liveSession = activeRace.sessions.find((s) => s.state === "live")
    if (liveSession) {
      return {
        key: liveSession.key ?? null,
        name: liveSession.name || liveSession.session_name || "Sessão ao Vivo",
        date: liveSession.date_start,
      }
    }
    const upcoming = activeRace.sessions.find((s) => {
      const ms = instantMs(s.date_start)
      return ms != null && ms > now
    })
    if (upcoming) {
      return {
        key: upcoming.key ?? null,
        name: upcoming.name || upcoming.session_name || "Próxima Sessão",
        date: upcoming.date_start,
      }
    }
    return { key: null as number | null, name: "Corrida", date: activeRace.race_start ?? null }
  }, [panelView.mode, activeRace, isTesting])

  const [countdown, setCountdown] = useState<RemainingTime>(() =>
    calculateRemaining(nextSession.date),
  )

  useEffect(() => {
    setCountdown(calculateRemaining(nextSession.date))
    if (!nextSession.date) return

    const timer = setInterval(() => {
      setCountdown(calculateRemaining(nextSession.date))
    }, 1000)
    return () => clearInterval(timer)
  }, [nextSession.date])

  if (loading && !race) {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-label={`Carregando programação oficial de ${seriesName}`}
        className={cn(
          "editorial-surface p-5 sm:p-6 min-h-[360px] lg:min-h-[430px] flex flex-col justify-between gap-5",
          className,
        )}
      >
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="editorial-kicker">Sincronizando Programação • {seriesName}</span>
            <div className="h-4 w-16 rounded bg-white/5 animate-pulse" />
          </div>
          <div className="h-7 w-3/4 rounded bg-white/5 animate-pulse" />
          <div className="h-3.5 w-1/2 rounded bg-white/5 animate-pulse" />
        </div>

        <div className="rounded-xl border border-[var(--border-fine)] bg-[var(--bg-surface-elevated)] h-36 sm:h-44 p-4 flex flex-col items-center justify-center gap-2.5">
          <div className="h-3 w-32 rounded bg-white/5 animate-pulse" />
          <div className="h-5 w-48 rounded bg-white/5 animate-pulse" />
          <div className="h-3 w-40 rounded bg-white/5 animate-pulse" />
        </div>

        <div className="space-y-3">
          <div className="grid grid-cols-4 gap-2">
            {[0, 1, 2, 3].map((slot) => (
              <div
                key={slot}
                className="rounded-lg border border-[var(--border-fine)] bg-[var(--bg-surface-elevated)] p-2.5 space-y-1.5"
              >
                <div className="h-5 w-8 mx-auto rounded bg-white/5 animate-pulse" />
                <div className="h-2.5 w-10 mx-auto rounded bg-white/5 animate-pulse" />
              </div>
            ))}
          </div>

          <div className="space-y-2 pt-2.5 border-t border-[var(--border-fine)]">
            <div className="h-4 w-full rounded bg-white/5 animate-pulse" />
            <div className="h-4 w-5/6 rounded bg-white/5 animate-pulse" />
          </div>
        </div>
      </div>
    )
  }

  if (error && !race) {
    return (
      <div
        role="alert"
        aria-live="polite"
        className={cn(
          "editorial-surface p-5 sm:p-6 min-h-[360px] lg:min-h-[430px] flex flex-col justify-between gap-5",
          className,
        )}
      >
        <div className="space-y-2">
          <span className="editorial-kicker">Programação Indisponível • {seriesName}</span>
          <h2 className="editorial-title-serif text-2xl sm:text-[28px] leading-tight">
            Dados da próxima etapa temporariamente indisponíveis
          </h2>
          <p className="text-xs sm:text-sm leading-relaxed text-[var(--text-muted)]">
            Não foi possível confirmar a etapa, o circuito ou a contagem regressiva oficial de{" "}
            <strong className="text-[var(--text-headline)]">{seriesName}</strong> junto à fonte de
            calendário.
          </p>
        </div>

        <div className="rounded-xl border border-[var(--border-accent)] bg-[var(--bg-surface-elevated)] p-4 space-y-3">
          <p className="text-xs sm:text-sm leading-relaxed text-[var(--text-body)] flex items-start gap-2">
            <AlertCircle
              className="h-4 w-4 shrink-0 mt-0.5 text-[var(--theme-primary)]"
              aria-hidden="true"
            />
            <span>{error}</span>
          </p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-2 rounded-md border border-[var(--border-medium)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-semibold text-[var(--text-headline)] hover:border-[var(--theme-primary)] hover:bg-white/5 transition-colors cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5 text-[var(--theme-primary)]" aria-hidden="true" />
              <span>Tentar novamente</span>
            </button>
          )}
        </div>

        <div className="border-t border-[var(--border-fine)] pt-3 text-xs text-[var(--text-muted)] flex items-center justify-between gap-2">
          <span>
            {seriesName} • Temporada {seasonYear}
          </span>
          <span className="font-mono uppercase tracking-wider text-[10px]">
            Aguardando sincronização
          </span>
        </div>
      </div>
    )
  }

  if (panelView.mode === "top5") {
    const { top5Drivers, top5Teams, seasonLabel } = panelView
    const showTeamsTab = top5Tab === "teams" && top5Teams.length > 0

    return (
      <article
        aria-label={`Top 5 oficial de ${seriesName} — Temporada ${seasonLabel}`}
        className={cn(
          "editorial-surface apex-border-frame p-5 sm:p-6 min-h-[360px] lg:min-h-[430px] flex flex-col justify-between gap-4",
          className,
        )}
      >
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="editorial-kicker inline-flex items-center gap-1.5">
              <Trophy className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
              <span>Classificação Oficial FIA • {seriesName}</span>
            </span>
            <span className="font-mono text-xs font-bold text-[var(--text-muted)]">
              {seasonLabel}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h2 className="editorial-title-serif text-2xl sm:text-[26px] leading-tight">
              Top 5 {showTeamsTab ? "Construtores" : "Pilotos"} • {seasonLabel}
            </h2>
            {top5Teams.length > 0 && (
              <div
                role="tablist"
                aria-label="Alternar Top 5 entre pilotos e equipes"
                className="inline-flex items-center rounded-md border border-[var(--border-fine)] bg-[var(--bg-surface-elevated)] p-0.5 text-[11px] font-semibold"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={!showTeamsTab}
                  onClick={() => setTop5Tab("drivers")}
                  className={cn(
                    "px-2.5 py-1 rounded transition-colors cursor-pointer",
                    !showTeamsTab
                      ? "bg-[var(--theme-primary)] text-white"
                      : "text-[var(--text-muted)] hover:text-[var(--text-headline)]",
                  )}
                >
                  Pilotos
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={showTeamsTab}
                  onClick={() => setTop5Tab("teams")}
                  className={cn(
                    "px-2.5 py-1 rounded transition-colors cursor-pointer",
                    showTeamsTab
                      ? "bg-[var(--theme-primary)] text-white"
                      : "text-[var(--text-muted)] hover:text-[var(--text-headline)]",
                  )}
                >
                  Equipes
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-2 flex-1">
          {showTeamsTab
            ? top5Teams.map((team) => (
                <div
                  key={team.team_id ?? `${team.position}-${team.team_name}`}
                  className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border-fine)] bg-[var(--bg-surface-elevated)] px-3 py-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={cn(
                        "font-mono text-xs font-bold size-6 rounded flex items-center justify-center shrink-0",
                        team.position === 1
                          ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                          : "bg-white/5 text-[var(--text-muted)] border border-white/10",
                      )}
                    >
                      {team.position ?? "-"}
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[var(--text-headline)] truncate">
                        {displayTeamName(team.team_name, seasonLabel, series)}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] truncate">
                        {team.wins} {team.wins === 1 ? "vitória" : "vitórias"} • {team.podiums} pódios
                      </div>
                    </div>
                  </div>
                  <span className="font-mono text-xs font-bold text-[var(--text-headline)] shrink-0">
                    {team.points} pts
                  </span>
                </div>
              ))
            : top5Drivers.map((driver) => (
                <div
                  key={driver.driver_id ?? `${driver.position}-${driver.driver_name}`}
                  className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border-fine)] bg-[var(--bg-surface-elevated)] px-3 py-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={cn(
                        "font-mono text-xs font-bold size-6 rounded flex items-center justify-center shrink-0",
                        driver.position === 1
                          ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                          : "bg-white/5 text-[var(--text-muted)] border border-white/10",
                      )}
                    >
                      {driver.position ?? "-"}
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[var(--text-headline)] truncate">
                        {driver.driver_name}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] truncate">
                        {driver.team_name ? displayTeamName(driver.team_name, seasonLabel, series) : seriesName}
                      </div>
                    </div>
                  </div>
                  <span className="font-mono text-xs font-bold text-[var(--text-headline)] shrink-0">
                    {driver.points} pts
                  </span>
                </div>
              ))}
        </div>

        <div className="border-t border-[var(--border-fine)] pt-3 text-xs text-[var(--text-muted)] flex items-center justify-between gap-2">
          <span>Temporada {seasonLabel} encerrada</span>
          <span className="font-mono">Homologada pela FIA</span>
        </div>
      </article>
    )
  }

  if (!activeRace || (activeRace.offseason && !isTesting)) {
    const statusMessage =
      race?.message?.trim() ||
      `As etapas oficiais de ${seriesName} para a temporada ${seasonYear} aguardam confirmação da FIA. Programação e sessões serão sincronizadas automaticamente.`

    return (
      <div
        aria-live="polite"
        className={cn(
          "editorial-surface p-5 sm:p-6 min-h-[360px] lg:min-h-[430px] flex flex-col justify-between gap-5",
          className,
        )}
      >
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="editorial-kicker inline-flex items-center gap-1.5">
              <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Pré-Temporada FIA • {seriesName}</span>
            </span>
            <span className="font-mono text-xs font-bold text-[var(--text-muted)]">
              {seasonYear}
            </span>
          </div>
          <h2 className="editorial-title-serif text-2xl sm:text-[28px] leading-tight">
            {seriesName} • Temporada {seasonYear}
          </h2>
          <p className="text-xs text-[var(--text-muted)]">
            Calendário oficial em definição pela FIA
          </p>
        </div>

        <div className="rounded-xl border border-[var(--border-fine)] bg-[var(--bg-surface-elevated)] p-5 flex flex-col items-center justify-center text-center gap-2 min-h-[160px]">
          <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[var(--theme-primary)]">
            {series.toUpperCase()} • Calendário Oficial
          </span>
          <p className="text-sm font-bold text-[var(--text-headline)]">
            Aguardando publicação de próximas etapas
          </p>
          <p className="text-xs leading-relaxed text-[var(--text-muted)] max-w-sm">
            {statusMessage}
          </p>
        </div>

        <div className="border-t border-[var(--border-fine)] pt-3 text-xs text-[var(--text-muted)] flex items-center justify-between gap-2">
          <span>Calendário {seasonYear}</span>
          <span className="font-mono">Aguardando confirmação FIA</span>
        </div>
      </div>
    )
  }

  const sessions = Array.isArray(activeRace.sessions) ? activeRace.sessions : []
  const anyLive = sessions.some((s) => s.state === "live")
  const roundLabel = isTesting
    ? "Pré-Temporada"
    : activeRace.round
      ? `${activeRace.round}ª Etapa`
      : "Próxima Etapa"
  const gpName = activeRace.name?.trim() || `Grande Prêmio de ${series.toUpperCase()}`
  const circuitName =
    activeRace.circuit?.trim() || activeRace.location?.trim() || "Circuito Homologado FIA"
  const locationParts = [activeRace.location?.trim(), activeRace.country?.trim()].filter(
    (part, index, list): part is string => Boolean(part) && list.indexOf(part) === index,
  )
  const locationText =
    locationParts.length > 0 ? locationParts.join(" · ") : "Calendário Oficial FIA"
  const stageKicker = isTesting
    ? "Pré-Temporada Oficial FIA"
    : anyLive
      ? "Sessão Oficial em Curso"
      : countdown.done
        ? "Fim de Semana de GP"
        : "Próxima Etapa"
  const targetMetaText = isDateOnlyPreseason
    ? preseasonPeriodText
    : nextSession.date
      ? formatSessionDateTime(nextSession.date)
      : ""
  const trackGeometry = resolveCatalogedCircuitTrack({
    circuit: activeRace.circuit,
    location: activeRace.location,
    name: activeRace.name,
  })
  const corner1 = trackGeometry?.corners.find((corner) => corner.number === 1) ?? null

  return (
    <article
      className={cn("editorial-track-card", className)}
      data-track-surface={trackSurface}
      aria-label={`Painel da próxima etapa: ${gpName}`}
    >
      <div className="editorial-track-stage">
        <div className="editorial-track-stage-top">
          <div className="editorial-track-gp-badge">
            <small>
              {gpName} • {roundLabel} • {series.toUpperCase()}
            </small>
            <strong>{circuitName}</strong>
          </div>

          <div className="editorial-track-top-right">
            <span className="editorial-track-spec-chip">{locationText}</span>
            <button
              type="button"
              className="editorial-track-surface-btn"
              onClick={() => setTrackSurface((prev) => (prev === "dark" ? "light" : "dark"))}
              aria-pressed={trackSurface === "light"}
              aria-label="Alternar contraste claro ou escuro do painel do circuito"
            >
              {trackSurface === "light" ? "Fundo: Claro" : "Fundo: Escuro"}
            </button>
          </div>
        </div>

        {trackGeometry ? (
          <div
            className="editorial-track-svg-wrap"
            role="img"
            aria-label={`Traçado vetorial oficial de ${trackGeometry.displayName} (${trackGeometry.pointsCount} pontos, ${trackGeometry.cornersCount} curvas)`}
          >
            <svg
              className="editorial-track-svg"
              viewBox={trackGeometry.viewBox}
              preserveAspectRatio="xMidYMid meet"
              data-circuit-key={trackGeometry.circuitKey}
              data-points-count={trackGeometry.pointsCount}
              data-corners-count={trackGeometry.cornersCount}
            >
              <path className="editorial-track-path-glow" d={trackGeometry.path} />
              <path className="editorial-track-path-base" d={trackGeometry.path} />
              <path className="editorial-track-path-main" d={trackGeometry.path} />
              <path className="editorial-track-path-core" d={trackGeometry.path} />

              <line
                className="editorial-track-sf-bar"
                x1={trackGeometry.startFinish.x1}
                y1={trackGeometry.startFinish.y1}
                x2={trackGeometry.startFinish.x2}
                y2={trackGeometry.startFinish.y2}
              />
              <text
                className="editorial-track-sf-text"
                x={trackGeometry.startFinish.labelX}
                y={trackGeometry.startFinish.labelY}
                textAnchor="middle"
              >
                S/F
              </text>
              <line
                className="editorial-track-sf-arrow"
                x1={trackGeometry.startFinish.arrowX1}
                y1={trackGeometry.startFinish.arrowY1}
                x2={trackGeometry.startFinish.arrowX2}
                y2={trackGeometry.startFinish.arrowY2}
              />
              <polyline
                className="editorial-track-sf-arrow"
                points={trackGeometry.startFinish.arrowHeadPoints}
              />

              {trackGeometry.corners
                .filter((corner) => corner.number !== 1)
                .map((corner) => (
                  <circle
                    key={corner.number}
                    className="editorial-track-corner-dot"
                    cx={corner.x}
                    cy={corner.y}
                    r={3.2}
                    data-corner-number={corner.number}
                  />
                ))}

              {corner1 && (
                <>
                  <circle
                    className="editorial-track-c1-dot"
                    cx={corner1.x}
                    cy={corner1.y}
                    r={5.5}
                    data-corner-number={1}
                  />
                  <text
                    className="editorial-track-c1-text"
                    x={Number((corner1.x + 12).toFixed(1))}
                    y={Number((corner1.y + 4).toFixed(1))}
                  >
                    T1
                  </text>
                </>
              )}
            </svg>
          </div>
        ) : (
          <div className="editorial-track-stage-center">
            <span className="editorial-track-circuit-kicker">
              {stageKicker} • {seriesName}
            </span>
            <h2 className="editorial-track-circuit-name">{circuitName}</h2>
            <p className="editorial-track-circuit-meta">
              {locationText} • Temporada {seasonYear}
            </p>
          </div>
        )}

        <div className="editorial-track-legend">
          <span className="editorial-track-legend-item">
            <span className="editorial-track-swatch" aria-hidden="true" />
            <span>
              {trackGeometry
                ? `Traçado oficial • ${trackGeometry.cornersCount} curvas`
                : "Circuito Homologado FIA"}
            </span>
          </span>
          {trackGeometry ? (
            <span className="editorial-track-legend-item">
              <span className="editorial-track-sf-swatch" aria-hidden="true" />
              <span>S/F &bull; T1</span>
            </span>
          ) : (
            <span>
              {series.toUpperCase()} • {roundLabel}
            </span>
          )}
        </div>
      </div>

      <div className="editorial-session-panel">
        <div className="editorial-session-countdown-bar">
          <div className="editorial-countdown-heading">
            <span className="editorial-countdown-eyebrow">
              {isDateOnlyPreseason
                ? "Pré-Temporada Oficial"
                : anyLive
                  ? "Sessão ao Vivo na Pista"
                  : "Contagem Regressiva"}
            </span>
            <h3 className="editorial-countdown-target">{nextSession.name}</h3>
            {targetMetaText && (
              <span className="editorial-countdown-meta">{targetMetaText}</span>
            )}
          </div>

          {isDateOnlyPreseason ? (
            <div className="editorial-session-item">
              <div className="editorial-session-item-top">
                <span className="editorial-session-name">Período oficial</span>
              </div>
              <span className="editorial-session-datetime">
                Horário oficial a confirmar pela FIA
              </span>
            </div>
          ) : (
            <div
              className="editorial-countdown-grid"
              role="timer"
              aria-label={`Tempo restante até ${nextSession.name}`}
            >
              <div className="editorial-countdown-unit">
                <span className="editorial-countdown-value">
                  {String(countdown.days).padStart(2, "0")}
                </span>
                <span className="editorial-countdown-label">Dias</span>
              </div>
              <div className="editorial-countdown-unit">
                <span className="editorial-countdown-value">
                  {String(countdown.hours).padStart(2, "0")}
                </span>
                <span className="editorial-countdown-label">Horas</span>
              </div>
              <div className="editorial-countdown-unit">
                <span className="editorial-countdown-value">
                  {String(countdown.minutes).padStart(2, "0")}
                </span>
                <span className="editorial-countdown-label">Minutos</span>
              </div>
              <div className="editorial-countdown-unit">
                <span className="editorial-countdown-value is-accent">
                  {String(countdown.seconds).padStart(2, "0")}
                </span>
                <span className="editorial-countdown-label">Segundos</span>
              </div>
            </div>
          )}
        </div>

        {sessions.length > 0 ? (
          <div className="editorial-session-schedule-list">
            {sessions.map((session: LiveSessionEntry) => {
              const sessionName = session.name || session.session_name || "Sessão"
              const isSessionLive = session.state === "live"
              const isFinished = session.state === "finished"
              const isNext =
                !isSessionLive && !isFinished && nextSession.key != null && session.key === nextSession.key
              const formattedTime = formatSessionDateTime(session.date_start)

              return (
                <div
                  key={session.key || `${sessionName}-${session.date_start}`}
                  className={cn(
                    "editorial-session-item",
                    isSessionLive && "is-live",
                    isNext && "is-next",
                    isFinished && "is-ended",
                  )}
                >
                  <div className="editorial-session-item-top">
                    <span className="editorial-session-name">{sessionName}</span>
                    {isSessionLive ? (
                      <span className="editorial-session-tag">Ao vivo</span>
                    ) : isNext ? (
                      <span className="editorial-session-tag">Próxima</span>
                    ) : isFinished ? (
                      <span className="editorial-session-tag">Encerrada</span>
                    ) : null}
                  </div>
                  <span className="editorial-session-datetime">
                    {formattedTime || "Horário a confirmar"}
                  </span>
                </div>
              )
            })}
          </div>
        ) : (
          <div className="editorial-session-item">
            <div className="editorial-session-item-top">
              <span className="editorial-session-name">
                {isTesting ? "Testes de Pré-Temporada" : "Grande Prêmio"}
              </span>
            </div>
            <span className="editorial-session-datetime">
              {!isDateOnlyPreseason && activeRace.race_start
                ? formatSessionDateTime(activeRace.race_start)
                : "Horário oficial a confirmar"}
            </span>
          </div>
        )}
      </div>
    </article>
  )
}
