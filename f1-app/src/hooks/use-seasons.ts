import { useEffect } from "react"
import { api } from "@/lib/api"
import { setF2F3ActiveSeason } from "@/lib/assets"
import { useApi } from "@/hooks/use-api"

export function useSeasonsState(series?: string): {
  seasons: number[]
  loading: boolean
  isFallback: boolean
} {
  const query = useApi(() => api.seasons(series), [series])
  const hasData = Boolean(query.data && query.data.data.length > 0)
  const currentYear = new Date().getFullYear()
  const seasons = hasData
    ? query.data!.data
    : Array.from({ length: 5 }, (_, index) => currentYear - index)

  useEffect(() => {
    if (hasData && (series === "f2" || series === "f3")) {
      setF2F3ActiveSeason(series, Math.max(...seasons))
    }
  }, [hasData, series, seasons])

  return {
    seasons,
    loading: query.loading,
    isFallback: !hasData,
  }
}

export function useSeasons(series?: string): number[] {
  return useSeasonsState(series).seasons
}
