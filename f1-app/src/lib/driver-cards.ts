import { driverPhoto } from "./assets"
import type { SeriesCategory } from "./series"

export function getDriverMonogram(name: string, code?: string | null): string {
  const cleanCode = code?.trim().toUpperCase()
  if (cleanCode && cleanCode.length >= 2 && cleanCode.length <= 3) {
    return cleanCode
  }
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (parts.length === 0) return "F1"
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase()
}

/**
 * Na década de 1950 (F1 1950–1959), exibe nos cartões somente pilotos
 * com fotografia histórica aprovada em `driverPhoto` (fonte de verdade dos assets).
 * Temporadas de 1960 a 2026 e demais categorias preservam o comportamento original.
 */
export function filterDriverCardsForSeason<
  T extends { id: number; name: string; headshot_url?: string | null },
>(
  drivers: T[],
  season: number | undefined,
  series: SeriesCategory | string,
  standingsByDriverId?: Map<number, { headshot_url?: string | null }>,
): T[] {
  const normalizedSeries = series.trim().toLowerCase() as SeriesCategory
  if (normalizedSeries !== "f1" || season === undefined || season < 1950 || season > 1959) {
    return drivers
  }
  return drivers.filter((driver) => {
    const standingHeadshot = standingsByDriverId?.get(driver.id)?.headshot_url ?? null
    return Boolean(
      driverPhoto(driver.name, season, driver.headshot_url ?? standingHeadshot, normalizedSeries),
    )
  })
}
