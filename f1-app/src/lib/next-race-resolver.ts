import type { DriverStanding, NextRace, TeamStanding } from "./api"
import { instantMs } from "./datetime"

export interface NextEventResolution {
  type: "race" | "test" | "top5" | "empty"
  race?: NextRace | null
  standings?: DriverStanding[]
  teamStandings?: TeamStanding[]
  season?: number
  isTest?: boolean
}

const SEVEN_DAYS_MS = 7 * 86_400_000

/**
 * Seleciona os até 5 melhores pilotos da classificação oficial, preservando
 * a ordem de desempate e critérios oficiais providos pelo backend.
 */
export function selectTop5Drivers(standings: DriverStanding[] | null | undefined): DriverStanding[] {
  if (!standings || !Array.isArray(standings)) return []
  return [...standings]
    .sort((a, b) => {
      const posA = a.position ?? 999
      const posB = b.position ?? 999
      if (posA !== posB) return posA - posB
      return (b.points ?? 0) - (a.points ?? 0)
    })
    .slice(0, 5)
}

/**
 * Seleciona os até 5 melhores construtores da classificação oficial, preservando
 * a ordem de desempate e pontuação oficial providos pelo backend.
 */
export function selectTop5Teams(standings: TeamStanding[] | null | undefined): TeamStanding[] {
  if (!standings || !Array.isArray(standings)) return []
  return [...standings]
    .sort((a, b) => {
      const posA = a.position ?? 999
      const posB = b.position ?? 999
      if (posA !== posB) return posA - posB
      return (b.points ?? 0) - (a.points ?? 0)
    })
    .slice(0, 5)
}

function buildPreseasonRaceEvent(
  preseason: NonNullable<NextRace["preseason"]>,
  base?: NextRace | null,
): NextRace {
  return {
    source: base?.source || "fia-preseason",
    round: null,
    name: preseason.name || `Pré-Temporada ${preseason.season}`,
    country: preseason.country ?? null,
    location: preseason.location ?? null,
    circuit: preseason.circuit ?? null,
    weekend_start: preseason.start_date || "",
    weekend_end: preseason.end_date || preseason.start_date || "",
    race_start: preseason.is_time_confirmed ? preseason.start_utc : null,
    season: preseason.season,
    is_testing: true,
    event_type: "test",
    time_status: preseason.time_status,
    is_time_confirmed: preseason.is_time_confirmed,
    preseason,
  }
}

/**
 * Avalia a prioridade temporal do card/mapa (OP-06.54 + OP-MAPA-PROXIMA-CORRIDA):
 * - Com pré-temporada confirmada: troca para o local de testes quando now >= start_utc - 7 dias.
 * - Sem pré-temporada confirmada (status: "tbd"): mantém Top 5 da temporada encerrada até a janela da 1ª etapa oficial (-7 dias da abertura); nunca trata abertura como teste.
 * - Durante a temporada ativa: exibe a próxima corrida ou teste em curso.
 * - Em offseason / virada do ano: mantém Top 5 da temporada encerrada (`standings_season`).
 */
export function resolveNextRaceCardState(params: {
  nextRaceData?: NextRace | null
  driverStandings?: DriverStanding[] | null
  teamStandings?: TeamStanding[] | null
  isError?: boolean
  referenceDate?: Date
}): NextEventResolution {
  const { nextRaceData, driverStandings, teamStandings, isError, referenceDate } = params
  const nowMs = (referenceDate ?? new Date()).getTime()
  const top5 = selectTop5Drivers(driverStandings)
  const top5Teams = selectTop5Teams(teamStandings)
  const hasStandings = top5.length > 0 || top5Teams.length > 0
  const standingsSeason = nextRaceData?.standings_season ?? nextRaceData?.season ?? undefined

  if (isError && !hasStandings) {
    return { type: "empty" }
  }

  const preseason = nextRaceData?.preseason
  if (preseason) {
    if (preseason.status === "confirmed" && preseason.start_utc) {
      const startMs = instantMs(preseason.start_utc)
      const switchAtMs = instantMs(preseason.switch_at_utc) ?? (startMs != null ? startMs - SEVEN_DAYS_MS : null)
      const endMs = instantMs(preseason.end_utc) ?? (startMs != null ? startMs + 86_400_000 - 1 : null)

      if (switchAtMs != null && endMs != null && nowMs >= switchAtMs && nowMs <= endMs) {
        return {
          type: "test",
          race: buildPreseasonRaceEvent(preseason, nextRaceData),
          season: preseason.season ?? nextRaceData?.season ?? undefined,
          isTest: true,
        }
      }

      if (switchAtMs != null && nowMs < switchAtMs) {
        const roundStartMs =
          instantMs(nextRaceData?.race_start) ??
          (nextRaceData?.weekend_start ? instantMs(`${nextRaceData.weekend_start}T00:00:00+00:00`) : null)
        const isFutureOpening = Boolean(
          nextRaceData?.offseason ||
          (roundStartMs != null && roundStartMs > (endMs ?? switchAtMs)),
        )
        if (isFutureOpening && hasStandings) {
          return {
            type: "top5",
            standings: top5,
            teamStandings: top5Teams,
            season: standingsSeason,
          }
        }
      }
    } else if (preseason.status === "tbd") {
      if (nextRaceData?.offseason && hasStandings) {
        return {
          type: "top5",
          standings: top5,
          teamStandings: top5Teams,
          season: standingsSeason,
        }
      }
      if (nextRaceData && !nextRaceData.offseason && nextRaceData.round === 1) {
        const openingMs =
          instantMs(nextRaceData.race_start) ??
          (nextRaceData.weekend_start ? instantMs(`${nextRaceData.weekend_start}T00:00:00+00:00`) : null)
        if (openingMs != null && nowMs < openingMs - SEVEN_DAYS_MS && hasStandings) {
          return {
            type: "top5",
            standings: top5,
            teamStandings: top5Teams,
            season: standingsSeason,
          }
        }
      }
    }
  }

  // 1 e 2: Evento futuro retornado (corrida ou teste)
  if (nextRaceData && !nextRaceData.offseason) {
    const isTest = Boolean(
      nextRaceData.is_testing ||
      nextRaceData.event_type === "test" ||
      (nextRaceData.name && /testing|testes|pre-season|pós-temporada/i.test(nextRaceData.name))
    )

    if (isTest) {
      return {
        type: "test",
        race: nextRaceData,
        season: nextRaceData.season ?? undefined,
        isTest: true,
      }
    }

    return {
      type: "race",
      race: nextRaceData,
      season: nextRaceData.season ?? undefined,
      isTest: false,
    }
  }

  // 3: Temporada encerrada / sem eventos futuros -> Top 5 oficial
  if (hasStandings) {
    return {
      type: "top5",
      standings: top5,
      teamStandings: top5Teams,
      season: standingsSeason,
    }
  }

  return {
    type: "empty",
    season: standingsSeason,
  }
}

export interface EditorialTrackPanelView {
  mode: "top5" | "offseason" | "test" | "race"
  resolved: NextEventResolution
  activeRace: NextRace | null
  seasonLabel: number
  isTesting: boolean
  isDateOnlyPreseason: boolean
  preseasonPeriodText: string
  top5Drivers: DriverStanding[]
  top5Teams: TeamStanding[]
}

export function resolveEditorialTrackPanelView(params: {
  race: NextRace | null
  effectiveSeason?: number | string
  driverStandings?: DriverStanding[] | null
  teamStandings?: TeamStanding[] | null
  error?: string
  referenceDate?: Date
}): EditorialTrackPanelView {
  const { race, effectiveSeason, driverStandings, teamStandings, error, referenceDate } = params
  const resolved = resolveNextRaceCardState({
    nextRaceData: race,
    driverStandings,
    teamStandings,
    isError: Boolean(error),
    referenceDate,
  })
  const activeRace = resolved.race ?? race
  const isTesting = Boolean(resolved.isTest || activeRace?.is_testing)
  const top5Drivers = resolved.standings ?? selectTop5Drivers(driverStandings)
  const top5Teams = resolved.teamStandings ?? selectTop5Teams(teamStandings)
  const hasTop5Standings = top5Drivers.length > 0 || top5Teams.length > 0
  const seasonLabel =
    resolved.season ??
    activeRace?.standings_season ??
    activeRace?.season ??
    (Number(effectiveSeason) || 2026)
  const isDateOnlyPreseason = isTesting && activeRace?.is_time_confirmed === false
  const preseasonPeriodText =
    isDateOnlyPreseason && activeRace?.weekend_start
      ? activeRace.weekend_end && activeRace.weekend_end !== activeRace.weekend_start
        ? `${activeRace.weekend_start} a ${activeRace.weekend_end}`
        : activeRace.weekend_start
      : ""

  if (resolved.type === "top5" || (resolved.type === "race" && hasTop5Standings)) {
    return {
      mode: "top5",
      resolved,
      activeRace,
      seasonLabel,
      isTesting: false,
      isDateOnlyPreseason: false,
      preseasonPeriodText: "",
      top5Drivers,
      top5Teams,
    }
  }

  if (!activeRace || (activeRace.offseason && !isTesting)) {
    return {
      mode: "offseason",
      resolved,
      activeRace,
      seasonLabel,
      isTesting: false,
      isDateOnlyPreseason: false,
      preseasonPeriodText: "",
      top5Drivers: [],
      top5Teams: [],
    }
  }

  return {
    mode: isTesting ? "test" : "race",
    resolved,
    activeRace,
    seasonLabel,
    isTesting,
    isDateOnlyPreseason,
    preseasonPeriodText,
    top5Drivers: [],
    top5Teams: [],
  }
}
