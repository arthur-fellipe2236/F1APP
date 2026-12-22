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
