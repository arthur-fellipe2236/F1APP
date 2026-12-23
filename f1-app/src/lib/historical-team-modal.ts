import type { DriverStanding, Team, TeamStanding } from "./api"
import { displayTeamName } from "./assets"

function normalizeKey(value: string | null | undefined): string {
  return (value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
}

export function isPreConstructorsEra(season: number | null | undefined): boolean {
  return typeof season === "number" && season >= 1950 && season <= 1957
}

export function getHistoricalStandingsEraLabel(season: number | null | undefined): string {
  return isPreConstructorsEra(season)
    ? "Classificação Operacional F1APP"
    : "Campeonato de Construtores"
}

export function hasTeamScoredInSeason(
  team: Team,
  teamStandings: TeamStanding[] | null | undefined,
  season: number | null | undefined,
): boolean {
  if (typeof season !== "number" || !Number.isFinite(season)) return false
  const standing = findTeamStandingForSeason(team, teamStandings, season)
  return Boolean(
    standing &&
      typeof standing.points === "number" &&
      Number.isFinite(standing.points) &&
      standing.points > 0,
  )
}

export function filterScoringTeams(
  teams: Team[],
  teamStandings: TeamStanding[] | null | undefined,
  season: number | null | undefined,
): Team[] {
  if (!Array.isArray(teams) || teams.length === 0) return []
  return teams.filter((team) => hasTeamScoredInSeason(team, teamStandings, season))
}

export function findScoringDriversForTeam(
  team: Team,
  driverStandings: DriverStanding[] | null | undefined,
  season: number,
): DriverStanding[] {
  return findDriverStandingsForTeam(team, driverStandings, season).filter(
    (driver) => typeof driver.points === "number" && Number.isFinite(driver.points) && driver.points > 0,
  )
}

export function getHistoricalOfficialTeamName(
  teamName: string | null | undefined,
  season: number | null | undefined,
): string {
  const raw = (teamName ?? "").trim()
  if (!raw) return "Equipe sem nome"
  if (typeof season === "number" && Number.isFinite(season)) {
    return displayTeamName(raw, season)
  }
  return raw
}

function buildTeamCandidateNames(team: Team, season: number): Set<string> {
  const candidates = new Set<string>()
  const raw = (team.name ?? "").trim()
  if (raw) {
    candidates.add(normalizeKey(raw))
    candidates.add(normalizeKey(displayTeamName(raw, season)))
  }
  candidates.delete("")
  return candidates
}

export function findTeamStandingForSeason(
  team: Team,
  teamStandings: TeamStanding[] | null | undefined,
  season: number,
): TeamStanding | null {
  if (!Array.isArray(teamStandings) || teamStandings.length === 0) return null

  const byId = teamStandings.find((row) => row.team_id != null && row.team_id === team.id)
  if (byId) return byId

  const candidates = buildTeamCandidateNames(team, season)
  return (
    teamStandings.find((row) => {
      const rowKey = normalizeKey(row.team_name)
      const rowOfficialKey = normalizeKey(displayTeamName(row.team_name, season))
      return candidates.has(rowKey) || candidates.has(rowOfficialKey)
    }) ?? null
  )
}

export function findDriverStandingsForTeam(
  team: Team,
  driverStandings: DriverStanding[] | null | undefined,
  season: number,
): DriverStanding[] {
  if (!Array.isArray(driverStandings) || driverStandings.length === 0) return []
  const candidates = buildTeamCandidateNames(team, season)

  return driverStandings
    .filter((driver) => {
      const dKey = normalizeKey(driver.team_name)
      const dOfficialKey = normalizeKey(displayTeamName(driver.team_name, season))
      return (dKey && candidates.has(dKey)) || (dOfficialKey && candidates.has(dOfficialKey))
    })
    .sort((a, b) => {
      const posA = a.position ?? 999
      const posB = b.position ?? 999
      if (posA !== posB) return posA - posB
      return (b.points ?? 0) - (a.points ?? 0)
    })
}
