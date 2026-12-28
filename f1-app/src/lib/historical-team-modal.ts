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

export function getSeasonClassificationTitle(season: number | null | undefined): string {
  return isPreConstructorsEra(season)
    ? "Classificação Operacional F1APP"
    : "Campeonato de Construtores"
}

export function getSeasonClassificationNote(season: number | null | undefined): string | null {
  if (!isPreConstructorsEra(season)) return null
  return "Classificação operacional apurada pelo F1APP a partir dos resultados das corridas — Mundial de Construtores instituído em 1958."
}

/**
 * Mescla equipes retornadas pela API com todas as equipes presentes em teamStandings.
 * Preserva equipes com zero pontos e equipes excluídas que continuam na classificação.
 */
export function mergeTeamsWithStandings(
  teams: Team[],
  teamStandings: TeamStanding[] | null | undefined,
): Team[] {
  const baseTeams = Array.isArray(teams) ? [...teams] : []
  if (!Array.isArray(teamStandings) || teamStandings.length === 0) return baseTeams

  const seenIds = new Set(baseTeams.map((team) => team.id))
  const seenNames = new Set(baseTeams.map((team) => normalizeKey(team.name)).filter(Boolean))

  for (const standing of teamStandings) {
    const rawId = standing.team_id
    const name = (standing.team_name ?? "").trim()
    const key = normalizeKey(name)
    if (!name) continue
    if ((typeof rawId === "number" && seenIds.has(rawId)) || (key && seenNames.has(key))) continue

    const id = typeof rawId === "number" ? rawId : -(baseTeams.length + 1)
    seenIds.add(id)
    if (key) seenNames.add(key)
    baseTeams.push({
      id,
      name,
      base_country: null,
      engine_manufacturer: null,
      founded_year: null,
    })
  }

  return baseTeams
}

/**
 * Mantém toda equipe presente na classificação oficial da temporada.
 * A elegibilidade não depende da pontuação: inclui equipes com zero pontos
 * e equipes excluídas do campeonato que continuam listadas em teamStandings.
 */
export function filterTeamsWithSeasonStandings(
  teams: Team[],
  teamStandings: TeamStanding[] | null | undefined,
  season: number,
): Team[] {
  if (!Array.isArray(teams) || teams.length === 0) return []
  if (!Array.isArray(teamStandings) || teamStandings.length === 0) return []

  return teams.filter((team) => findTeamStandingForSeason(team, teamStandings, season) != null)
}

/** @deprecated Use filterTeamsWithSeasonStandings. Mantido para compatibilidade. */
export function filterTeamsWithPositivePoints(
  teams: Team[],
  teamStandings: TeamStanding[] | null | undefined,
  season: number,
): Team[] {
  return filterTeamsWithSeasonStandings(teams, teamStandings, season)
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

export interface HistoricalBubbleAnchorRect {
  top: number
  left: number
  bottom: number
  width: number
  height: number
}

export interface HistoricalBubbleDesktopLayout {
  top: number
  left: number
  width: number
  maxHeight: number
}

export function getEffectiveViewportSize(): { width: number; height: number } {
  if (typeof window === "undefined") {
    return { width: 1024, height: 768 }
  }
  const docEl = typeof document !== "undefined" ? document.documentElement : null
  const width = docEl && docEl.clientWidth > 0 ? docEl.clientWidth : window.innerWidth
  const height = docEl && docEl.clientHeight > 0 ? docEl.clientHeight : window.innerHeight
  return { width, height }
}

/**
 * Calcula o posicionamento desktop do popover histórico dentro da área útil
 * da viewport (`clientWidth` × `clientHeight`), respeitando margem mínima de 12px.
 */
export function computeHistoricalBubbleDesktopPosition({
  anchorRect,
  viewportWidth,
  viewportHeight,
  measuredWidth,
  measuredHeight,
  margin = 12,
  gap = 8,
  preferredWidth = 360,
  fallbackHeight = 320,
}: {
  anchorRect: HistoricalBubbleAnchorRect
  viewportWidth: number
  viewportHeight: number
  measuredWidth?: number | null
  measuredHeight?: number | null
  margin?: number
  gap?: number
  preferredWidth?: number
  fallbackHeight?: number
}): HistoricalBubbleDesktopLayout {
  const maxAvailableWidth = Math.max(0, viewportWidth - margin * 2)
  const maxAvailableHeight = Math.max(0, viewportHeight - margin * 2)
  const width = Math.min(preferredWidth, maxAvailableWidth)
  const effectiveWidth =
    measuredWidth != null && measuredWidth > 0 ? Math.min(measuredWidth, width) : width
  const effectiveHeight =
    measuredHeight != null && measuredHeight > 0
      ? Math.min(measuredHeight, maxAvailableHeight)
      : Math.min(fallbackHeight, maxAvailableHeight)

  const rawLeft = anchorRect.left + anchorRect.width / 2 - effectiveWidth / 2
  const maxLeft = Math.max(margin, viewportWidth - effectiveWidth - margin)
  const left = Math.max(margin, Math.min(rawLeft, maxLeft))

  const spaceBelow = viewportHeight - margin - (anchorRect.bottom + gap)
  const spaceAbove = anchorRect.top - gap - margin
  const fitsBelow = effectiveHeight <= spaceBelow
  const fitsAbove = effectiveHeight <= spaceAbove

  let rawTop: number
  if (fitsBelow || (!fitsAbove && spaceBelow >= spaceAbove)) {
    rawTop = anchorRect.bottom + gap
  } else {
    rawTop = anchorRect.top - gap - effectiveHeight
  }

  const maxTop = Math.max(margin, viewportHeight - effectiveHeight - margin)
  const top = Math.max(margin, Math.min(rawTop, maxTop))

  return {
    top: Math.round(top),
    left: Math.round(left),
    width: Math.round(width),
    maxHeight: Math.round(maxAvailableHeight),
  }
}
