export const SEASON_2025_NUMBER_OVERRIDES: Record<string, number> = {
  "lando norris": 4,
  "jack doohan": 7,
  "oliver bearman": 87,
  "max verstappen": 1,
}

export function resolveDriverCardNumber(
  driverName: string | null | undefined,
  season: number | undefined,
  series: string,
  permanentNumber: number | null | undefined,
  seasonNumber: number | null | undefined,
): number | null | undefined {
  const normSeries = series.trim().toLowerCase()
  const normName = (driverName ?? "").trim().toLowerCase()
  if (season === 2025 && normSeries === "f1" && normName in SEASON_2025_NUMBER_OVERRIDES) {
    return SEASON_2025_NUMBER_OVERRIDES[normName]
  }
  return permanentNumber ?? seasonNumber
}
