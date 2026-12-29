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

function isSeasonInProgress(
  season: number,
  driverStandings: Standings<DriverStanding> | null | undefined,
  teamStandings: Standings<TeamStanding> | null | undefined,
  options: BuildHallSeasonOptions,
): boolean {
  if (options.isSeasonCompleted === false || options.resultsPending === true) {
    return true
  }

  const pertinentTeamOfficial =
    season >= FIRST_CONSTRUCTORS_CHAMPIONSHIP_SEASON
      ? teamStandings?.official
      : undefined

  if (driverStandings?.official === false || pertinentTeamOfficial === false) {
    return true
  }

  if (
    hasIncompleteRaceProgress(driverStandings) ||
    hasIncompleteRaceProgress(teamStandings)
  ) {
    return true
  }

  const currentSeason = options.currentSeason ?? new Date().getUTCFullYear()
  if (season >= currentSeason) {
    const explicitlyConfirmed =
      options.isSeasonCompleted === true ||
      driverStandings?.official === true ||
      pertinentTeamOfficial === true
    return !explicitlyConfirmed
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

export const FIRST_DRIVERS_CHAMPIONSHIP_SEASON = 1950
export const LAST_OFFICIAL_CHAMPIONSHIP_SEASON = 2026

export type ChampionCategory = "Piloto" | "Equipe"

export interface OfficialSeasonChampionRecord {
  season: number
  driverChampion: string
  constructorChampion: string | null
}

export interface HallOfChampionsRow {
  category: ChampionCategory
  champion: string
  titlesCount: number
  titleYears: number[]
}

export interface HallOfChampionsSummary {
  rows: HallOfChampionsRow[]
  totalDriverSeasons: number
  totalConstructorSeasons: number
  uniqueDrivers: number
  uniqueConstructors: number
  firstDriverSeason: number
  firstConstructorSeason: number
  lastSeason: number
}

/**
 * Registro oficial consolidado dos campeões mundiais de Pilotos (1950–2026)
 * e Construtores (1958–2026), com nomes normalizados sem mesclar equipes distintas.
 */
export const OFFICIAL_SEASON_CHAMPIONS: readonly OfficialSeasonChampionRecord[] = [
  { season: 1950, driverChampion: "Giuseppe (Nino) Farina", constructorChampion: null },
  { season: 1951, driverChampion: "Juan Manuel Fangio", constructorChampion: null },
  { season: 1952, driverChampion: "Alberto Ascari", constructorChampion: null },
  { season: 1953, driverChampion: "Alberto Ascari", constructorChampion: null },
  { season: 1954, driverChampion: "Juan Manuel Fangio", constructorChampion: null },
  { season: 1955, driverChampion: "Juan Manuel Fangio", constructorChampion: null },
  { season: 1956, driverChampion: "Juan Manuel Fangio", constructorChampion: null },
  { season: 1957, driverChampion: "Juan Manuel Fangio", constructorChampion: null },
  { season: 1958, driverChampion: "Mike Hawthorn", constructorChampion: "Vanwall" },
  { season: 1959, driverChampion: "Jack Brabham", constructorChampion: "Cooper" },
  { season: 1960, driverChampion: "Jack Brabham", constructorChampion: "Cooper" },
  { season: 1961, driverChampion: "Phil Hill", constructorChampion: "Ferrari" },
  { season: 1962, driverChampion: "Graham Hill", constructorChampion: "BRM" },
  { season: 1963, driverChampion: "Jim Clark", constructorChampion: "Lotus" },
  { season: 1964, driverChampion: "John Surtees", constructorChampion: "Ferrari" },
  { season: 1965, driverChampion: "Jim Clark", constructorChampion: "Lotus" },
  { season: 1966, driverChampion: "Jack Brabham", constructorChampion: "Brabham" },
  { season: 1967, driverChampion: "Denny Hulme", constructorChampion: "Brabham" },
  { season: 1968, driverChampion: "Graham Hill", constructorChampion: "Lotus" },
  { season: 1969, driverChampion: "Jackie Stewart", constructorChampion: "Matra" },
  { season: 1970, driverChampion: "Jochen Rindt", constructorChampion: "Lotus" },
  { season: 1971, driverChampion: "Jackie Stewart", constructorChampion: "Tyrrell" },
  { season: 1972, driverChampion: "Emerson Fittipaldi", constructorChampion: "Lotus" },
  { season: 1973, driverChampion: "Jackie Stewart", constructorChampion: "Lotus" },
  { season: 1974, driverChampion: "Emerson Fittipaldi", constructorChampion: "McLaren" },
  { season: 1975, driverChampion: "Niki Lauda", constructorChampion: "Ferrari" },
  { season: 1976, driverChampion: "James Hunt", constructorChampion: "Ferrari" },
  { season: 1977, driverChampion: "Niki Lauda", constructorChampion: "Ferrari" },
  { season: 1978, driverChampion: "Mario Andretti", constructorChampion: "Lotus" },
  { season: 1979, driverChampion: "Jody Scheckter", constructorChampion: "Ferrari" },
  { season: 1980, driverChampion: "Alan Jones", constructorChampion: "Williams" },
  { season: 1981, driverChampion: "Nelson Piquet", constructorChampion: "Williams" },
  { season: 1982, driverChampion: "Keke Rosberg", constructorChampion: "Ferrari" },
  { season: 1983, driverChampion: "Nelson Piquet", constructorChampion: "Ferrari" },
  { season: 1984, driverChampion: "Niki Lauda", constructorChampion: "McLaren" },
  { season: 1985, driverChampion: "Alain Prost", constructorChampion: "McLaren" },
  { season: 1986, driverChampion: "Alain Prost", constructorChampion: "Williams" },
  { season: 1987, driverChampion: "Nelson Piquet", constructorChampion: "Williams" },
  { season: 1988, driverChampion: "Ayrton Senna", constructorChampion: "McLaren" },
  { season: 1989, driverChampion: "Alain Prost", constructorChampion: "McLaren" },
  { season: 1990, driverChampion: "Ayrton Senna", constructorChampion: "McLaren" },
  { season: 1991, driverChampion: "Ayrton Senna", constructorChampion: "McLaren" },
  { season: 1992, driverChampion: "Nigel Mansell", constructorChampion: "Williams" },
  { season: 1993, driverChampion: "Alain Prost", constructorChampion: "Williams" },
  { season: 1994, driverChampion: "Michael Schumacher", constructorChampion: "Williams" },
  { season: 1995, driverChampion: "Michael Schumacher", constructorChampion: "Benetton" },
  { season: 1996, driverChampion: "Damon Hill", constructorChampion: "Williams" },
  { season: 1997, driverChampion: "Jacques Villeneuve", constructorChampion: "Williams" },
  { season: 1998, driverChampion: "Mika Häkkinen", constructorChampion: "McLaren" },
  { season: 1999, driverChampion: "Mika Häkkinen", constructorChampion: "Ferrari" },
  { season: 2000, driverChampion: "Michael Schumacher", constructorChampion: "Ferrari" },
  { season: 2001, driverChampion: "Michael Schumacher", constructorChampion: "Ferrari" },
  { season: 2002, driverChampion: "Michael Schumacher", constructorChampion: "Ferrari" },
  { season: 2003, driverChampion: "Michael Schumacher", constructorChampion: "Ferrari" },
  { season: 2004, driverChampion: "Michael Schumacher", constructorChampion: "Ferrari" },
  { season: 2005, driverChampion: "Fernando Alonso", constructorChampion: "Renault" },
  { season: 2006, driverChampion: "Fernando Alonso", constructorChampion: "Renault" },
  { season: 2007, driverChampion: "Kimi Räikkönen", constructorChampion: "Ferrari" },
  { season: 2008, driverChampion: "Lewis Hamilton", constructorChampion: "Ferrari" },
  { season: 2009, driverChampion: "Jenson Button", constructorChampion: "Brawn" },
  { season: 2010, driverChampion: "Sebastian Vettel", constructorChampion: "Red Bull Racing" },
  { season: 2011, driverChampion: "Sebastian Vettel", constructorChampion: "Red Bull Racing" },
  { season: 2012, driverChampion: "Sebastian Vettel", constructorChampion: "Red Bull Racing" },
  { season: 2013, driverChampion: "Sebastian Vettel", constructorChampion: "Red Bull Racing" },
  { season: 2014, driverChampion: "Lewis Hamilton", constructorChampion: "Mercedes" },
  { season: 2015, driverChampion: "Lewis Hamilton", constructorChampion: "Mercedes" },
  { season: 2016, driverChampion: "Nico Rosberg", constructorChampion: "Mercedes" },
  { season: 2017, driverChampion: "Lewis Hamilton", constructorChampion: "Mercedes" },
  { season: 2018, driverChampion: "Lewis Hamilton", constructorChampion: "Mercedes" },
  { season: 2019, driverChampion: "Lewis Hamilton", constructorChampion: "Mercedes" },
  { season: 2020, driverChampion: "Lewis Hamilton", constructorChampion: "Mercedes" },
  { season: 2021, driverChampion: "Max Verstappen", constructorChampion: "Mercedes" },
  { season: 2022, driverChampion: "Max Verstappen", constructorChampion: "Red Bull Racing" },
  { season: 2023, driverChampion: "Max Verstappen", constructorChampion: "Red Bull Racing" },
  { season: 2024, driverChampion: "Max Verstappen", constructorChampion: "McLaren" },
  { season: 2025, driverChampion: "Lando Norris", constructorChampion: "McLaren" },
  { season: 2026, driverChampion: "Andrea Kimi Antonelli", constructorChampion: "Mercedes" },
]

/**
 * Agrega os campeões mundiais oficiais de Pilotos e Construtores em uma única
 * lista ordenada de forma decrescente por total de títulos (desempate alfabético)
 * e com os anos em ordem cronológica, derivando todas as contagens dos registros.
 */
export function buildHallOfChampionsTable(
  records: readonly OfficialSeasonChampionRecord[] = OFFICIAL_SEASON_CHAMPIONS,
): HallOfChampionsSummary {
  const seenDriverSeasons = new Set<number>()
  const seenConstructorSeasons = new Set<number>()
  const driverYearsByName = new Map<string, Set<number>>()
  const constructorYearsByName = new Map<string, Set<number>>()

  let minDriverSeason = Number.POSITIVE_INFINITY
  let minConstructorSeason = Number.POSITIVE_INFINITY
  let maxSeason = Number.NEGATIVE_INFINITY

  for (const record of records) {
    if (!Number.isInteger(record.season) || record.season < FIRST_DRIVERS_CHAMPIONSHIP_SEASON) {
      continue
    }

    const driverName = record.driverChampion.trim()
    if (driverName && !seenDriverSeasons.has(record.season)) {
      seenDriverSeasons.add(record.season)
      let years = driverYearsByName.get(driverName)
      if (!years) {
        years = new Set<number>()
        driverYearsByName.set(driverName, years)
      }
      years.add(record.season)
      if (record.season < minDriverSeason) minDriverSeason = record.season
      if (record.season > maxSeason) maxSeason = record.season
    }

    const constructorName = record.constructorChampion?.trim() ?? ""
    if (
      constructorName &&
      record.season >= FIRST_CONSTRUCTORS_CHAMPIONSHIP_SEASON &&
      !seenConstructorSeasons.has(record.season)
    ) {
      seenConstructorSeasons.add(record.season)
      let years = constructorYearsByName.get(constructorName)
      if (!years) {
        years = new Set<number>()
        constructorYearsByName.set(constructorName, years)
      }
      years.add(record.season)
      if (record.season < minConstructorSeason) minConstructorSeason = record.season
      if (record.season > maxSeason) maxSeason = record.season
    }
  }

  const toRows = (
    category: ChampionCategory,
    map: Map<string, Set<number>>,
  ): HallOfChampionsRow[] =>
    Array.from(map.entries()).map(([champion, yearsSet]) => {
      const titleYears = Array.from(yearsSet).sort((a, b) => a - b)
      return {
        category,
        champion,
        titlesCount: titleYears.length,
        titleYears,
      }
    })

  const driverRows = toRows("Piloto", driverYearsByName)
  const constructorRows = toRows("Equipe", constructorYearsByName)

  const rows = [...driverRows, ...constructorRows].sort((a, b) => {
    if (b.titlesCount !== a.titlesCount) {
      return b.titlesCount - a.titlesCount
    }
    const byName = a.champion.localeCompare(b.champion, "pt-BR", { sensitivity: "base" })
    if (byName !== 0) return byName
    return a.category.localeCompare(b.category, "pt-BR")
  })

  return {
    rows,
    totalDriverSeasons: seenDriverSeasons.size,
    totalConstructorSeasons: seenConstructorSeasons.size,
    uniqueDrivers: driverRows.length,
    uniqueConstructors: constructorRows.length,
    firstDriverSeason: Number.isFinite(minDriverSeason)
      ? minDriverSeason
      : FIRST_DRIVERS_CHAMPIONSHIP_SEASON,
    firstConstructorSeason: Number.isFinite(minConstructorSeason)
      ? minConstructorSeason
      : FIRST_CONSTRUCTORS_CHAMPIONSHIP_SEASON,
    lastSeason: Number.isFinite(maxSeason) ? maxSeason : LAST_OFFICIAL_CHAMPIONSHIP_SEASON,
  }
}

/**
 * Formata anos de títulos agrupando sequências consecutivas (ex.: 1999–2004).
 * Ignora valores inválidos ou duplicados e retorna null quando não há anos válidos.
 */
export function formatTitleYears(
  years: readonly number[] | null | undefined,
): string | null {
  if (!Array.isArray(years) || years.length === 0) {
    return null
  }

  const valid = Array.from(
    new Set(
      years.filter(
        (year): year is number =>
          typeof year === "number" &&
          Number.isInteger(year) &&
          year >= FIRST_DRIVERS_CHAMPIONSHIP_SEASON,
      ),
    ),
  ).sort((a, b) => a - b)

  if (valid.length === 0) {
    return null
  }

  const segments: string[] = []
  let start = valid[0]
  let end = valid[0]

  for (let i = 1; i < valid.length; i += 1) {
    const current = valid[i]
    if (current === end + 1) {
      end = current
    } else {
      segments.push(start === end ? `${start}` : `${start}–${end}`)
      start = current
      end = current
    }
  }
  segments.push(start === end ? `${start}` : `${start}–${end}`)

  return segments.join(", ")
}

export interface ConfirmedSeasonChampions {
  isSeasonEnded: boolean
  driverChampionName: string | null
  constructorChampionName: string | null
}

function hasOfficialChampionRecord(season: number): boolean {
  return OFFICIAL_SEASON_CHAMPIONS.some((record) => record.season === season)
}

function resolveSeasonCompletionFlag(
  season: number,
  driverStandings: Standings<DriverStanding> | null | undefined,
  teamStandings: Standings<TeamStanding> | null | undefined,
  currentSeason: number,
): boolean | undefined {
  if (driverStandings?.official === false) return false
  if (season >= FIRST_CONSTRUCTORS_CHAMPIONSHIP_SEASON && teamStandings?.official === false) {
    return false
  }
  if (driverStandings?.pending_results === true || teamStandings?.pending_results === true) {
    return false
  }

  const totalRaces = Math.max(
    driverStandings?.total_races ?? 0,
    teamStandings?.total_races ?? 0,
  )
  const completedRaces = Math.max(
    driverStandings?.completed_races ?? 0,
    teamStandings?.completed_races ?? 0,
  )

  if (season >= currentSeason) {
    const explicitlyConfirmed =
      driverStandings?.official === true ||
      (season >= FIRST_CONSTRUCTORS_CHAMPIONSHIP_SEASON && teamStandings?.official === true)
    const officiallyCatalogedAndCompleted =
      hasOfficialChampionRecord(season) &&
      totalRaces > 0 &&
      completedRaces >= totalRaces
    if (!explicitlyConfirmed && !officiallyCatalogedAndCompleted) return false
    if (totalRaces > 0 && completedRaces < totalRaces) return false
    return true
  }

  if (totalRaces > 0) {
    return completedRaces >= totalRaces
  }

  return undefined
}

function isFeederStandingsConfirmedForSeason(
  standings: Standings<unknown> | null | undefined,
  season: number,
): boolean {
  if (!standings) return false
  if (standings.season !== season) return false
  if (!Array.isArray(standings.data) || standings.data.length === 0) return false
  if (standings.official === false) return false
  if (standings.pending_results !== false) return false
  if (
    typeof standings.total_races !== "number" ||
    !Number.isFinite(standings.total_races) ||
    standings.total_races <= 0
  ) {
    return false
  }
  if (
    typeof standings.completed_races !== "number" ||
    !Number.isFinite(standings.completed_races) ||
    standings.completed_races < standings.total_races
  ) {
    return false
  }
  return true
}

/**
 * Resolve os campeões oficiais confirmados apenas quando a temporada está
 * oficialmente encerrada e sem pendências de resultados (F1, F2 e F3).
 */
export function resolveConfirmedChampionsForSeason({
  series = "f1",
  season,
  driverStandings,
  teamStandings,
  currentSeason = new Date().getUTCFullYear(),
}: {
  series?: string | null
  season: number | null | undefined
  driverStandings?: Standings<DriverStanding> | null
  teamStandings?: Standings<TeamStanding> | null
  currentSeason?: number
}): ConfirmedSeasonChampions {
  if (typeof season !== "number" || !Number.isInteger(season) || season < 1950) {
    return {
      isSeasonEnded: false,
      driverChampionName: null,
      constructorChampionName: null,
    }
  }

  const normalizedSeries = (series ?? "f1").trim().toLowerCase()
  if (normalizedSeries === "f2" || normalizedSeries === "f3") {
    const driver = isFeederStandingsConfirmedForSeason(driverStandings, season)
      ? selectOfficialDriverChampion(season, driverStandings, false)
      : null
    const constructor = isFeederStandingsConfirmedForSeason(teamStandings, season)
      ? selectOfficialConstructorChampion(season, teamStandings, false)
      : null

    const driverChampionName =
      driver && driver.status === "confirmed" ? driver.driverName : null
    const constructorChampionName =
      constructor && constructor.status === "confirmed" ? constructor.teamName : null

    return {
      isSeasonEnded: driverChampionName !== null && constructorChampionName !== null,
      driverChampionName,
      constructorChampionName,
    }
  }

  if (normalizedSeries !== "f1") {
    return {
      isSeasonEnded: false,
      driverChampionName: null,
      constructorChampionName: null,
    }
  }

  const completionFlag = resolveSeasonCompletionFlag(
    season,
    driverStandings,
    teamStandings,
    currentSeason,
  )

  const hall = buildHallSeasonData(season, driverStandings, teamStandings, {
    currentSeason,
    isSeasonCompleted: completionFlag,
    resultsPending:
      driverStandings?.pending_results === true || teamStandings?.pending_results === true,
  })

  const driverChampionName =
    hall.driver.status === "confirmed" ? hall.driver.driverName : null
  const constructorChampionName =
    hall.constructor.status === "confirmed" ? hall.constructor.teamName : null

  return {
    isSeasonEnded: driverChampionName !== null || constructorChampionName !== null,
    driverChampionName,
    constructorChampionName,
  }
}

function normalizeChampionName(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase()
}

export function isDriverSeasonChampion(
  driverName: string | null | undefined,
  standing: (Pick<DriverStanding, "driver_name" | "position"> & SanctionAwareRow) | null | undefined,
  confirmedDriverChampionName: string | null | undefined,
): boolean {
  if (!confirmedDriverChampionName) return false
  if (standing && isRowExcluded(standing)) return false
  const target = normalizeChampionName(confirmedDriverChampionName)
  const candidate = normalizeChampionName(standing?.driver_name ?? driverName)
  return Boolean(target && candidate && target === candidate)
}

export function isTeamSeasonChampion(
  teamName: string | null | undefined,
  standing: (Pick<TeamStanding, "team_name" | "position"> & SanctionAwareRow) | null | undefined,
  confirmedConstructorChampionName: string | null | undefined,
): boolean {
  if (!confirmedConstructorChampionName) return false
  if (standing && isRowExcluded(standing)) return false
  const target = normalizeChampionName(confirmedConstructorChampionName)
  const candidate = normalizeChampionName(standing?.team_name ?? teamName)
  return Boolean(target && candidate && target === candidate)
}
