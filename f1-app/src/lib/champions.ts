import type { DriverStanding, Standings, TeamStanding } from "./api"
import { driverPhoto } from "./assets"

export const FIRST_CONSTRUCTORS_CHAMPIONSHIP_SEASON = 1958

export type ChampionStatus =
  | "confirmed"
  | "in_progress"
  | "not_instituted"
  | "unavailable"

export interface DriverChampionRecord {
  season: number
  status: ChampionStatus
  driverName: string | null
  teamName: string | null
  nationality: string | null
  points: number | null
  wins: number | null
  photoUrl: string | null
  note: string | null
}

export interface ConstructorChampionRecord {
  season: number
  status: ChampionStatus
  teamName: string | null
  points: number | null
  wins: number | null
  note: string | null
}

export interface HallSeasonData {
  season: number
  driver: DriverChampionRecord
  constructor: ConstructorChampionRecord
}

export interface BuildHallSeasonOptions {
  currentSeason?: number
  isSeasonCompleted?: boolean
  resultsPending?: boolean
}

type SanctionAwareRow = {
  excluded?: boolean
  sanction_type?: string | null
  position?: number | null
  position_text?: string | null
}

function isRowExcluded(row: SanctionAwareRow | null | undefined): boolean {
  if (!row) return true
  if (row.excluded === true) return true
  if (row.sanction_type === "championship_exclusion") return true
  if (
    typeof row.position_text === "string" &&
    row.position_text.trim().toUpperCase() === "EX"
  ) {
    return true
  }
  return false
}

function hasIncompleteRaceProgress(
  standings: Standings<unknown> | null | undefined,
): boolean {
  if (!standings) return false
  if (standings.pending_results === true) return true
  if (
    typeof standings.total_races === "number" &&
    standings.total_races > 0 &&
    typeof standings.completed_races === "number" &&
    standings.completed_races < standings.total_races
  ) {
    return true
  }
  return false
}

function hasExplicitCompletedProgress(
  standings: Standings<unknown> | null | undefined,
): boolean {
  if (!standings) return false
  return (
    standings.pending_results !== true &&
    typeof standings.total_races === "number" &&
    standings.total_races > 0 &&
    typeof standings.completed_races === "number" &&
    standings.completed_races >= standings.total_races
  )
}

function isSeasonInProgress(
  season: number,
  driverStandings: Standings<DriverStanding> | null | undefined,
  teamStandings: Standings<TeamStanding> | null | undefined,
  options: BuildHallSeasonOptions,
): boolean {
  if (options.isSeasonCompleted === false || options.resultsPending === true) {
    return true
  }
  if (hasIncompleteRaceProgress(driverStandings) || hasIncompleteRaceProgress(teamStandings)) {
    return true
  }
  const currentSeason = options.currentSeason ?? new Date().getUTCFullYear()
  if (season >= currentSeason && options.isSeasonCompleted !== true) {
    const explicitlyDone =
      hasExplicitCompletedProgress(driverStandings) ||
      hasExplicitCompletedProgress(teamStandings)
    if (!explicitlyDone) return true
  }
  return false
}

function finiteOrNull(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null
}

function selectOfficialDriverChampion(
  season: number,
  driverStandings: Standings<DriverStanding> | null | undefined,
  inProgress: boolean,
): DriverChampionRecord {
  if (inProgress) {
    return {
      season,
      status: "in_progress",
      driverName: null,
      teamName: null,
      nationality: null,
      points: null,
      wins: null,
      photoUrl: null,
      note: "Temporada em andamento — campeão mundial ainda não definido oficialmente.",
    }
  }

  const rows = Array.isArray(driverStandings?.data) ? driverStandings.data : []
  const eligible = rows
    .filter(
      (row): row is DriverStanding =>
        Boolean(row) &&
        typeof row.driver_name === "string" &&
        row.driver_name.trim().length > 0 &&
        !isRowExcluded(row as DriverStanding & SanctionAwareRow) &&
        typeof row.position === "number" &&
        Number.isFinite(row.position) &&
        row.position > 0,
    )
    .sort((a, b) => a.position - b.position)

  const champion = eligible[0]
  if (!champion) {
    return {
      season,
      status: "unavailable",
      driverName: null,
      teamName: null,
      nationality: null,
      points: null,
      wins: null,
      photoUrl: null,
      note:
        driverStandings?.note?.trim() ||
        "Dados históricos insuficientes para confirmar o campeão de pilotos.",
    }
  }

  const name = champion.driver_name.trim()
  const team =
    typeof champion.team_name === "string" && champion.team_name.trim().length > 0
      ? champion.team_name.trim()
      : null
  const nationality =
    typeof champion.nationality === "string" && champion.nationality.trim().length > 0
      ? champion.nationality.trim()
      : null
  const photoUrl = driverPhoto(name, season, champion.headshot_url ?? null)

  return {
    season,
    status: "confirmed",
    driverName: name,
    teamName: team,
    nationality,
    points: finiteOrNull(champion.points),
    wins: finiteOrNull(champion.wins),
    photoUrl,
    note: driverStandings?.note?.trim() || null,
  }
}

function selectOfficialConstructorChampion(
  season: number,
  teamStandings: Standings<TeamStanding> | null | undefined,
  inProgress: boolean,
): ConstructorChampionRecord {
  if (season < FIRST_CONSTRUCTORS_CHAMPIONSHIP_SEASON) {
    return {
      season,
      status: "not_instituted",
      teamName: null,
      points: null,
      wins: null,
      note:
        teamStandings?.note?.trim() ||
        "Campeonato Mundial de Construtores não instituído pela FIA até 1958.",
    }
  }

  if (inProgress) {
    return {
      season,
      status: "in_progress",
      teamName: null,
      points: null,
      wins: null,
      note: "Temporada em andamento — campeão mundial ainda não definido oficialmente.",
    }
  }

  const rows = Array.isArray(teamStandings?.data) ? teamStandings.data : []
  const eligible = rows
    .filter(
      (row): row is TeamStanding =>
        Boolean(row) &&
        typeof row.team_name === "string" &&
        row.team_name.trim().length > 0 &&
        !isRowExcluded(row) &&
        (row.position === null ||
          row.position === undefined ||
          (typeof row.position === "number" &&
            Number.isFinite(row.position) &&
            row.position > 0)),
    )
    .sort((a, b) => {
      const pa = typeof a.position === "number" ? a.position : Number.MAX_SAFE_INTEGER
      const pb = typeof b.position === "number" ? b.position : Number.MAX_SAFE_INTEGER
      return pa - pb
    })

  const champion = eligible[0]
  if (!champion) {
    return {
      season,
      status: "unavailable",
      teamName: null,
      points: null,
      wins: null,
      note:
        teamStandings?.note?.trim() ||
        "Dados históricos insuficientes para confirmar o campeão de construtores.",
    }
  }

  const combinedNote =
    teamStandings?.note?.trim() || champion.sanction_note?.trim() || null

  return {
    season,
    status: "confirmed",
    teamName: champion.team_name.trim(),
    points: finiteOrNull(champion.points),
    wins: finiteOrNull(champion.wins),
    note: combinedNote,
  }
}

/**
 * Consolida o registro oficial do Hall dos Campeões para uma temporada de F1.
 * Aplica bloqueio histórico pré-1958 para construtores, descarta registros
 * excluídos (ex.: `EX` / `excluded`) e evita antecipação em temporadas ativas.
 */
export function buildHallSeasonData(
  season: number,
  driverStandings: Standings<DriverStanding> | null | undefined,
  teamStandings: Standings<TeamStanding> | null | undefined,
  options: BuildHallSeasonOptions = {},
): HallSeasonData {
  if (!Number.isInteger(season) || season < 1950) {
    return {
      season,
      driver: {
        season,
        status: "unavailable",
        driverName: null,
        teamName: null,
        nationality: null,
        points: null,
        wins: null,
        photoUrl: null,
        note: "Temporada inválida para o Campeonato Mundial de Fórmula 1.",
      },
      constructor: {
        season,
        status: "unavailable",
        teamName: null,
        points: null,
        wins: null,
        note: "Temporada inválida para o Campeonato Mundial de Fórmula 1.",
      },
    }
  }

  const inProgress = isSeasonInProgress(
    season,
    driverStandings,
    teamStandings,
    options,
  )

  return {
    season,
    driver: selectOfficialDriverChampion(season, driverStandings, inProgress),
    constructor: selectOfficialConstructorChampion(season, teamStandings, inProgress),
  }
}
