import type { Race } from "./api"
import { formatPoints } from "./format"

/**
 * Formats the point gap between the championship leader and the runner-up (P2).
 * Returns null when runner-up points are unavailable or non-numeric.
 */
export function formatRunnerUpGap(
  leaderPoints: number | null | undefined,
  runnerUpPoints: number | null | undefined,
): string | null {
  if (
    typeof leaderPoints !== "number" ||
    !Number.isFinite(leaderPoints) ||
    typeof runnerUpPoints !== "number" ||
    !Number.isFinite(runnerUpPoints)
  ) {
    return null
  }

  const gapValue = Math.max(0, leaderPoints - runnerUpPoints)
  if (gapValue === 0) {
    return "Empate P2"
  }

  return `+${formatPoints(gapValue)} pts P2`
}

/**
 * Only returns true when the API explicitly confirms the season champion as official.
 */
export function isConfirmedOfficialChampion(official: boolean | undefined): boolean {
  return official === true
}

export interface RacesCardMetadata {
  summaryLine: string | null
  tickTitles: string[]
}

function resolveRaceName(race: Pick<Race, "round" | "name">): string {
  const trimmed = typeof race.name === "string" ? race.name.trim() : ""
  return trimmed.length > 0 ? trimmed : `Etapa ${race.round}`
}

/**
 * Builds round/GP metadata for the "Corridas disputadas" card without extra API calls.
 * Excludes preseason/testing entries (round <= 0 or is_testing === true) and guards season/series.
 */
export function buildRacesCardMetadata({
  races,
  completedRaces,
  totalRaces,
  expectedSeason,
  expectedSeries,
}: {
  races: Race[] | undefined
  completedRaces: number
  totalRaces: number
  expectedSeason?: number
  expectedSeries?: string
}): RacesCardMetadata {
  const safeTotal = totalRaces > 0 ? Math.min(totalRaces, 30) : 0
  const validRaces = (races ?? [])
    .filter((race) => {
      if (typeof race.round !== "number" || !Number.isFinite(race.round) || race.round <= 0) {
        return false
      }
      if (race.is_testing === true) {
        return false
      }
      if (expectedSeason != null && race.season != null && race.season !== expectedSeason) {
        return false
      }
      if (
        expectedSeries != null &&
        race.series != null &&
        race.series.toLowerCase() !== expectedSeries.toLowerCase()
      ) {
        return false
      }
      return true
    })
    .sort((a, b) => a.round - b.round)

  const byRound = new Map<number, Race>()
  for (const race of validRaces) {
    if (!byRound.has(race.round)) {
      byRound.set(race.round, race)
    }
  }

  const tickTitles = Array.from({ length: safeTotal }, (_, index) => {
    const roundNumber = index + 1
    const match = byRound.get(roundNumber) ?? validRaces[index]
    const label = match ? resolveRaceName(match) : `Etapa ${roundNumber}`
    return `R${match?.round ?? roundNumber} · ${label}`
  })

  if (totalRaces <= 0 || validRaces.length === 0) {
    return { summaryLine: null, tickTitles }
  }

  if (completedRaces >= totalRaces) {
    const finalRace = byRound.get(totalRaces) ?? validRaces[validRaces.length - 1]
    return {
      summaryLine: `Final: R${finalRace.round} · ${resolveRaceName(finalRace)}`,
      tickTitles,
    }
  }

  if (completedRaces <= 0) {
    const nextRace = byRound.get(1) ?? validRaces[0]
    return {
      summaryLine: `Próxima: R${nextRace.round} · ${resolveRaceName(nextRace)}`,
      tickTitles,
    }
  }

  const lastRace =
    byRound.get(completedRaces) ??
    validRaces[Math.min(completedRaces - 1, validRaces.length - 1)]
  return {
    summaryLine: `Última: R${lastRace.round} · ${resolveRaceName(lastRace)}`,
    tickTitles,
  }
}
