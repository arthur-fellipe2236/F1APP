import { useMemo, useEffect, useState } from "react"
import { LayoutGrid, Table as TableIcon } from "lucide-react"
import { useAppStore } from "@/store"
import { SeasonSelector } from "@/components/season-selector"
import { TeamCollectibleCard } from "@/components/team-collectible-card"
import { TeamInline } from "@/components/team-name"

import { VirtualDataTable } from "@/components/virtual-table"
import { ErrorState } from "@/components/error-state"
import type { TableColumn } from "react-data-table-component"
import { TeamName } from "@/components/team-name"
import { PageHeader } from "@/components/page-header"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { useApi } from "@/hooks/use-api"
import { useSeasonsState } from "@/hooks/use-seasons"
import { resolveSeasonReset } from "@/lib/season-utils"
import { isTeamSeasonChampion, resolveConfirmedChampionsForSeason } from "@/lib/champions"
import { api, type Team, type TeamStanding } from "@/lib/api"
import { resolveRosterEmptyMessage } from "@/lib/roster-status"
import { engineLogo, flagFromCountry, formatCountry, getTeamEngine, getTeamMetadata, getTeamStandingsOrder, teamLogo } from "@/lib/assets"
import type { SeriesCategory } from "@/lib/series"

async function fetchAllTeams(params: { season?: number; series?: string }) {
  const first = await api.teams({ ...params, page: 1, per_page: 50 })
  const all = [...first.data]
  for (let page = 2; page <= first.meta.pages; page += 1) {
    const next = await api.teams({ ...params, page, per_page: 50 })
    all.push(...next.data)
  }
  return { data: all, meta: first.meta }
}

const getColumns = (seasonParam?: number, series: SeriesCategory | string = "f1"): TableColumn<Team>[] => [
  {
    name: "Equipe",
    sortable: true,
    selector: (row) => row.name,
    minWidth: "220px",
    cell: (row) => <TeamName name={row.name} season={seasonParam} series={series} />,
  },
  {
    name: "Sede",
    sortable: true,
    minWidth: "190px",
    selector: (row) => {
      const meta = getTeamMetadata(row.name, seasonParam, series)
      return meta?.country || row.base_country || ""
    },
    cell: (row) => {
      const meta = getTeamMetadata(row.name, seasonParam, series)
      const city = meta?.city || row.base_city
      const country = meta?.country || row.base_country
      const flagUrl = flagFromCountry(country)
      const locationText = city && country ? `${city}, ${formatCountry(country)}` : (formatCountry(country) || "—")
      
      return (
        <span className="flex items-center gap-2 font-medium text-xs sm:text-sm">
          {flagUrl && (
            <img
              src={flagUrl}
              alt=""
              aria-hidden
              loading="lazy"
              className="h-3.5 w-5 shrink-0 rounded-[2px] object-cover shadow-xs"
            />
          )}
          <span className="truncate" title={locationText}>
            {locationText}
          </span>
        </span>
      )
    },
  },
  {
    name: "Motor",
    sortable: true,
    minWidth: "160px",
    selector: (row) => getTeamEngine(row.name, seasonParam, row.engine_manufacturer, series),
    cell: (row) => {
      const engineName = getTeamEngine(row.name, seasonParam, row.engine_manufacturer, series)
      const logo = engineLogo(engineName)
      
      return (
        <span
          className="flex items-center gap-2 font-medium text-xs sm:text-sm"
          title={`Motor: ${engineName}`}
        >
          {logo ? (
            <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-white/10 dark:bg-white/5 border border-white/20 p-1 shadow-xs">
              <img
                src={logo}
                alt={engineName}
                loading="lazy"
                referrerPolicy="no-referrer"
                className="max-h-full max-w-full object-contain"
              />
            </span>
          ) : (
            <span className="size-2 rounded-full bg-muted-foreground/40 shrink-0" />
          )}
          <span className="truncate">{engineName}</span>
        </span>
      )
    },
  },
  {
    name: "Fundação",
    right: true,
    sortable: true,
    width: "110px",
    selector: (row) => {
      const meta = getTeamMetadata(row.name, seasonParam, series)
      return meta?.founded || row.founded_year || 0
    },
    format: (row) => {
      const meta = getTeamMetadata(row.name, seasonParam, series)
      const year = meta?.founded || row.founded_year
      return year ? String(year) : "—"
    },
  },
]

export function TeamsPage() {
  const { series, season, setSeason } = useAppStore()
  const [viewMode, setViewMode] = useState<"cards" | "table">("cards")

  const { seasons, loading: seasonsLoading } = useSeasonsState(series)
  const defaultSeason = String(seasons[0] ?? "")

  useEffect(() => {
    const nextSeason = resolveSeasonReset({
      series,
      season,
      seasons,
      loading: seasonsLoading,
      includeAll: false,
    })
    if (nextSeason !== null) {
      setSeason(nextSeason)
    }
  }, [series, seasons, seasonsLoading, season, setSeason])

  const seasonParam =
    (season === "all" ? undefined : Number(season || defaultSeason)) ||
    undefined

  const teams = useApi(
    () => fetchAllTeams({ season: seasonParam, series }),
    [seasonParam, series],
  )

  const teamStandings = useApi(
    () => api.teamStandings(seasonParam, series),
    [seasonParam, series],
  )

  const standingsByTeamName = useMemo(() => {
    const map = new Map<string, TeamStanding>()
    for (const row of teamStandings.data?.data ?? []) {
      if (row.team_name) {
        map.set(row.team_name.trim().toLowerCase(), row)
      }
    }
    return map
  }, [teamStandings.data])

  const confirmedConstructorChampionName = useMemo(
    () =>
      resolveConfirmedChampionsForSeason({
        series,
        season: seasonParam,
        teamStandings: teamStandings.data,
      }).constructorChampionName,
    [series, seasonParam, teamStandings.data],
  )

  const sortedTeams = useMemo(() => {
    const list = teams.data?.data ?? []
    if (series === "f1") {
      return [...list].sort((a, b) => {
        const orderA = getTeamStandingsOrder(a.name, seasonParam)
        const orderB = getTeamStandingsOrder(b.name, seasonParam)
        if (orderA !== orderB) return orderA - orderB
        return a.name.localeCompare(b.name)
      })
    }
    return [...list].sort((a, b) => a.name.localeCompare(b.name))
  }, [teams.data, seasonParam, series])

  return (
    <div className="space-y-6">
      
      <PageHeader
        title="Equipes"
      >
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Label htmlFor="season-filter" className="text-muted-foreground">
              Temporada
            </Label>
            <SeasonSelector
              value={String(season || defaultSeason)}
              onValueChange={(value) => setSeason(value)}
              series={series}
              className="w-[180px]"
            />
          </div>
          <div className="inline-flex items-center border border-border/70 bg-muted/40 p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("cards")}
              aria-pressed={viewMode === "cards"}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium transition-colors ${
                viewMode === "cards"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <LayoutGrid className="size-3.5" aria-hidden="true" />
              Cartões
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              aria-pressed={viewMode === "table"}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium transition-colors ${
                viewMode === "table"
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <TableIcon className="size-3.5" aria-hidden="true" />
              Tabela
            </button>
          </div>
        </div>
      </PageHeader>

      {teams.error ? (
        <ErrorState message={teams.error} onRetry={teams.reload} />
      ) : viewMode === "cards" ? (
        teams.loading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 8 }, (_, index) => (
              <div key={index} className="space-y-3 border border-border/70 bg-card p-4">
                <Skeleton className="h-5 w-28" />
                <Skeleton className="h-28 w-full" />
                <Skeleton className="h-6 w-3/4" />
                <Skeleton className="h-14 w-full" />
              </div>
            ))}
          </div>
        ) : sortedTeams.length === 0 ? (
          <div className="border border-border/70 bg-card p-8 text-center text-sm text-muted-foreground">
            {resolveRosterEmptyMessage(
              teams.data?.meta,
              "Nenhuma equipe encontrada para os filtros selecionados.",
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {sortedTeams.map((team) => (
              <TeamCollectibleCard
                key={team.id}
                team={team}
                season={seasonParam}
                series={series}
                isChampion={isTeamSeasonChampion(
                  team.name,
                  standingsByTeamName.get(team.name.trim().toLowerCase()) ?? null,
                  confirmedConstructorChampionName,
                )}
              />
            ))}
          </div>
        )
      ) : (
        <VirtualDataTable
          columns={getColumns(seasonParam, series)}
          data={sortedTeams}
          getRowColor={(row) => teamLogo(row.name, seasonParam, series)?.color || undefined}
          renderMobileCard={(row) => {
            const meta = getTeamMetadata(row.name, seasonParam, series)
            const city = meta?.city || row.base_city
            const country = meta?.country || row.base_country
            const flagUrl = flagFromCountry(country)
            const locationText = city && country ? `${city}, ${formatCountry(country)}` : (formatCountry(country) || "—")
            const engineName = getTeamEngine(row.name, seasonParam, row.engine_manufacturer, series)
            const engineSvg = engineLogo(engineName)
            const founded = meta?.founded || row.founded_year

            return (
              <>
                <div className="flex items-center justify-between mb-2">
                  <TeamInline season={seasonParam} series={series} name={row.name} />
                  {country && (
                    <span className="flex items-center gap-1.5 text-xs text-muted-foreground font-medium">
                      {flagUrl && (
                        <img
                          src={flagUrl}
                          alt=""
                          aria-hidden
                          loading="lazy"
                          className="h-3 w-4.5 rounded-[2px] object-cover shadow-xs"
                        />
                      )}
                      <span>{locationText}</span>
                    </span>
                  )}
                </div>
                <div className="flex flex-col gap-1.5 mt-2 text-sm text-muted-foreground pt-1.5 border-t border-border/40">
                  <div className="flex items-center justify-between">
                    <span>Motor:</span>
                    <span className="flex items-center gap-1.5 font-medium text-foreground">
                      {engineSvg && (
                        <span className="flex size-5.5 shrink-0 items-center justify-center rounded bg-white/10 dark:bg-white/5 border border-white/20 p-0.5 shadow-2xs">
                          <img src={engineSvg} alt="" className="max-h-full max-w-full object-contain" />
                        </span>
                      )}
                      <span>{engineName}</span>
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Fundação:</span>
                    <span className="font-medium text-foreground">{founded || "—"}</span>
                  </div>
                </div>
              </>
            )
          }}
        />
      )}
    </div>
  )
}
