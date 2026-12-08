import { useAppStore } from "@/store"
import { SeasonSelector } from "@/components/season-selector"
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import type { TableColumn } from "react-data-table-component"
import { Flag, Shield, Trophy, CheckCircle2, Clock, Gauge, ChevronRight } from "lucide-react"

import { CodeBadge } from "@/components/driver-code"
import { F1DataTable } from "@/components/data-table"
import { VirtualDataTable } from "@/components/virtual-table"
import { ErrorState } from "@/components/error-state"
import { LiveContextBanner } from "@/components/live-context-banner"
import { EditorialHero } from "@/components/editorial/editorial-hero"
import { EditorialHistoricalGallery } from "@/components/editorial/editorial-historical-gallery"
import { EditorialSidebar } from "@/components/editorial/editorial-sidebar"
import { RaceHighlightsCards } from "@/components/race-highlights-cards"
import { PositionBadge } from "@/components/position-badge"
import { RaceNewsCards } from "@/components/race-news-cards"
import { WorldStandingsEnriched } from "@/components/world-standings-enriched"
import { TeamInline, TeamName } from "@/components/team-name"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useApi } from "@/hooks/use-api"
import { useSeasons } from "@/hooks/use-seasons"
import { api, type DriverStanding, type NextRace, type TeamStanding } from "@/lib/api"
import { teamLogo, displayTeamName, driverPhoto } from "@/lib/assets"
import { formatPoints } from "@/lib/format"
import { mediaUrl } from "@/lib/media"
import { onSeasonDataUpdated } from "@/lib/request-gate"
import {
  computeSeasonProgress,
  resolveEffectiveSeason,
  seasonProgressPollInterval,
} from "@/lib/season-progress"
import { SERIES_NAMES, type SeriesCategory } from "@/lib/series"
import { cn } from "@/lib/utils"

function renderEditorialPointsCell(
  points: number,
  maxPoints: number,
  barColor?: string | null,
) {
  const numericPoints = typeof points === "number" && Number.isFinite(points) ? points : 0
  const showBar = maxPoints > 0 && numericPoints >= 0
  const pct = showBar ? Math.max(4, Math.min(100, Math.round((numericPoints / maxPoints) * 100))) : 0

  return (
    <div className="op29-pts-wrap">
      <span className="op29-pts-num text-sm">{formatPoints(points)}</span>
      {showBar && (
        <div className="op29-mini-bar" aria-hidden="true">
          <div
            className="op29-mini-fill"
            style={{
              width: `${pct}%`,
              background: barColor || "var(--theme-primary)",
            }}
          />
        </div>
      )}
    </div>
  )
}

const getDriverColumns = (
  seasonParam?: number,
  maxPoints = 0,
  favoriteTeamName?: string | null,
): TableColumn<DriverStanding>[] => [
  {
    name: "Pos",
    width: "76px",
    cell: (row) => (
      <div className="flex items-center">
        <PositionBadge position={row.position} />
      </div>
    ),
  },
  {
    name: "Piloto",
    sortable: true,
    selector: (row) => row.driver_name,
    minWidth: "200px",
    grow: 1.2,
    wrap: true,
    cell: (row) => (
      <div className="flex min-w-0 flex-wrap items-center gap-2 py-1">
        <span className="font-bold text-foreground text-sm tracking-tight break-words">{row.driver_name}</span>
        <CodeBadge code={row.driver_code} nationality={row.nationality} />
      </div>
    ),
  },
  {
    name: "Equipe",
    sortable: true,
    selector: (row) => row.team_name ?? "",
    minWidth: "220px",
    grow: 1.5,
    wrap: true,
    cell: (row) => {
      const isFavoriteTeam = Boolean(
        favoriteTeamName &&
        row.team_name &&
        row.team_name.toLowerCase() === favoriteTeamName.toLowerCase(),
      )
      return (
        <div className="flex flex-wrap items-center gap-2">
          <TeamInline name={row.team_name} season={seasonParam} />
          {isFavoriteTeam && <span className="op29-fav-badge">Favorita</span>}
        </div>
      )
    },
  },
  {
    name: "Corridas",
    width: "104px",
    right: true,
    sortable: true,
    selector: (row) => row.races,
    cell: (row) => (
      <span className="font-mono text-muted-foreground tabular-nums text-xs sm:text-sm">
        {row.races}
      </span>
    ),
  },
  {
    name: "Pódios",
    width: "88px",
    right: true,
    sortable: true,
    selector: (row) => row.podiums,
    cell: (row) => (
      <span className="font-mono text-muted-foreground tabular-nums text-xs sm:text-sm">
        {row.podiums}
      </span>
    ),
  },
  {
    name: "Vitórias",
    width: "96px",
    right: true,
    sortable: true,
    selector: (row) => row.wins,
    cell: (row) => (
      <span
        className={cn(
          "font-mono tabular-nums text-xs sm:text-sm",
          row.wins > 0 ? "font-bold text-amber-400" : "text-muted-foreground"
        )}
      >
        {row.wins}
      </span>
    ),
  },
  {
    name: "Pontos",
    width: "156px",
    right: true,
    sortable: true,
    selector: (row) => row.points,
    cell: (row) =>
      renderEditorialPointsCell(
        row.points,
        maxPoints,
        row.team_name ? teamLogo(row.team_name, seasonParam)?.color : null,
      ),
  },
]

const getTeamColumns = (
  seasonParam?: number,
  maxPoints = 0,
  favoriteTeamId?: number | null,
): TableColumn<TeamStanding>[] => [
  {
    name: "Pos",
    width: "76px",
    cell: (row) => (
      <div className="flex items-center">
        <PositionBadge position={row.position} label={row.position_text} />
      </div>
    ),
  },
  {
    name: "Equipe",
    sortable: true,
    selector: (row) => row.team_name,
    minWidth: "220px",
    grow: 1.5,
    wrap: true,
    cell: (row) => {
      const isFavoriteTeam = Boolean(favoriteTeamId != null && row.team_id === favoriteTeamId)
      return (
        <div className="flex flex-wrap items-center gap-2">
          <TeamName name={row.team_name} season={seasonParam} />
          {isFavoriteTeam && <span className="op29-fav-badge">Favorita</span>}
        </div>
      )
    },
  },
  {
    name: "Corridas",
    width: "104px",
    right: true,
    sortable: true,
    selector: (row) => row.races,
    cell: (row) => (
      <span className="font-mono text-muted-foreground tabular-nums text-xs sm:text-sm">
        {row.races}
      </span>
    ),
  },
  {
    name: "Vitórias",
    width: "96px",
    right: true,
    sortable: true,
    selector: (row) => row.wins,
    cell: (row) => (
      <span
        className={cn(
          "font-mono tabular-nums text-xs sm:text-sm",
          row.wins > 0 ? "font-bold text-amber-400" : "text-muted-foreground"
        )}
      >
        {row.wins}
      </span>
    ),
  },
  {
    name: "Pódios",
    width: "88px",
    right: true,
    sortable: true,
    selector: (row) => row.podiums,
    cell: (row) => (
      <span className="font-mono text-muted-foreground tabular-nums text-xs sm:text-sm">
        {row.podiums}
      </span>
    ),
  },
  {
    name: "Pontos",
    width: "156px",
    right: true,
    sortable: true,
    selector: (row) => row.points,
    cell: (row) =>
      renderEditorialPointsCell(
        row.points,
        maxPoints,
        row.team_name ? teamLogo(row.team_name, seasonParam)?.color : null,
      ),
  },
]

function LeaderAvatar({ driver, season }: { driver: DriverStanding; season?: number }) {
  const [broken, setBroken] = useState(false)
  const photoUrl = driverPhoto(driver.driver_name, season, driver.headshot_url)

  if (!photoUrl || broken) {
    return (
      <div className="relative shrink-0">
        <span className="flex size-20 md:size-24 shrink-0 items-center justify-center rounded-2xl bg-secondary text-2xl font-bold text-muted-foreground ring-2 ring-amber-500/30 shadow-md">
          {(driver.driver_code ?? driver.driver_name.slice(0, 3)).toUpperCase()}
        </span>
        <div className="absolute -bottom-1 -right-1 flex items-center justify-center rounded-full bg-amber-500 text-black font-extrabold text-[10px] md:text-xs px-1.5 py-0.5 shadow-md border-2 border-background ring-1 ring-amber-500/30">
          1º
        </div>
      </div>
    )
  }

  const isWiki = photoUrl.includes("wikimedia")
  return (
    <div className="relative shrink-0">
      <div className="size-20 md:size-24 shrink-0 overflow-hidden rounded-2xl bg-secondary ring-2 ring-amber-500/30 dark:ring-amber-400/20 shadow-lg border border-border/50">
        <img
          src={photoUrl.startsWith("/drivers/") ? photoUrl : (mediaUrl(photoUrl, 200) ?? photoUrl)}
          alt={driver.driver_name}
          loading="lazy"
          onError={() => setBroken(true)}
          className={`size-full object-cover ${isWiki ? "object-center" : "object-top"} transition-transform duration-500 group-hover:scale-105`}
        />
      </div>
      <div className="absolute -bottom-1 -right-1 flex items-center justify-center rounded-full bg-amber-500 text-black font-extrabold text-[10px] md:text-xs px-1.5 py-0.5 shadow-md border-2 border-background ring-1 ring-amber-500/30">
        1º
      </div>
    </div>
  )
}

function getBadgeLuminance(hexColor: string): number {
  if (!hexColor) return 0
  const hex = hexColor.replace("#", "")
  if (hex.length !== 6) return 0
  const r = parseInt(hex.substr(0, 2), 16)
  const g = parseInt(hex.substr(2, 2), 16)
  const b = parseInt(hex.substr(4, 2), 16)
  return (r * 299 + g * 587 + b * 114) / 1000
}

function TeamBadge({ name, season }: { name: string; season?: number }) {
  const [broken, setBroken] = useState(false)
  const logo = teamLogo(name, season)
  
  if (!logo || broken || !logo.url) {
    const initials = (
      name
        .split(/\s+/)
        .map((word) => word[0])
        .join("") || name.slice(0, 2)
    )
      .toUpperCase()
      .slice(0, 3)
      
    let bgColor = "var(--secondary)"
    let textColor = "var(--secondary-foreground)"
    if (logo?.color) {
      bgColor = logo.color
      textColor = getBadgeLuminance(logo.color) >= 140 ? "#000000" : "#ffffff"
    }
    
    return (
      <div className="relative shrink-0">
        <span 
          className="flex h-16 w-20 sm:h-18 sm:w-24 md:h-20 md:w-28 shrink-0 items-center justify-center rounded-2xl text-xl font-bold ring-2 ring-blue-500/30 shadow-md border border-border/50"
          style={{ backgroundColor: bgColor, color: textColor }}
        >
          {initials}
        </span>
        <div className="absolute -bottom-1 -right-1 flex items-center justify-center rounded-full bg-blue-500 text-white font-extrabold text-[10px] md:text-xs px-1.5 py-0.5 shadow-md border-2 border-background ring-1 ring-blue-500/30">
          1º
        </div>
      </div>
    )
  }
  
  const is1950Historical = (season === 1950) || (logo.url && logo.url.includes("/teams/historical/1950_"))
  if (is1950Historical) {
    return (
      <div className="relative shrink-0">
        <span className="flex h-[54px] w-[115px] sm:h-[70px] sm:w-[150px] md:h-[76px] md:w-[160px] shrink-0 items-center justify-center p-1 bg-transparent border-0 shadow-none ring-0">
          <img
            src={logo.url}
            alt=""
            aria-hidden
            loading="lazy"
            onError={() => setBroken(true)}
            className="h-full w-full object-contain filter-none"
          />
        </span>
        <div className="absolute -bottom-1 -right-1 flex items-center justify-center rounded-full bg-blue-500 text-white font-extrabold text-[10px] md:text-xs px-1.5 py-0.5 shadow-md border-2 border-background ring-1 ring-blue-500/30">
          1º
        </div>
      </div>
    )
  }

  const isWhiteMonoLogo = logo.url.includes("logowhite.svg") || logo.className?.includes("make-black")
  const isLightBg = isWhiteMonoLogo && logo.color && !logo.className?.includes("filter-none") ? getBadgeLuminance(logo.color) >= 155 : false
  const isDarkBg = logo.color ? getBadgeLuminance(logo.color) <= 40 : false

  return (
    <div className="relative shrink-0">
      <span 
        className={cn(
          "flex h-16 w-20 sm:h-18 sm:w-24 md:h-20 md:w-28 shrink-0 items-center justify-center rounded-2xl p-2.5 shadow-md border border-border/50 transition-all",
          isDarkBg && "ring-1 ring-white/20 dark:border-white/25",
          !logo.color ? "bg-white text-zinc-900 border-border/70" : undefined
        )}
        style={logo.color ? { backgroundColor: logo.color } : undefined}
      >
        <img
          src={logo.url}
          alt=""
          aria-hidden
          loading="lazy"
          onError={() => setBroken(true)}
          className={cn(
            "h-full w-full object-contain drop-shadow-xs",
            isLightBg && "brightness-0",
            logo.className
          )}
        />
      </span>
      <div className="absolute -bottom-1 -right-1 flex items-center justify-center rounded-full bg-blue-500 text-white font-extrabold text-[10px] md:text-xs px-1.5 py-0.5 shadow-md border-2 border-background ring-1 ring-blue-500/30">
        1º
      </div>
    </div>
  )
}

function SeasonProgressBadge({ completed, total, percentage }: { completed: number; total: number; percentage: number }) {
  const isCompleted = completed >= total && total > 0
  return (
    <div className="relative shrink-0">
      <div
        className={cn(
          "flex h-16 w-20 sm:h-18 sm:w-24 md:h-20 md:w-28 shrink-0 flex-col items-center justify-center rounded-2xl p-2 shadow-md border border-border/50 transition-all overflow-hidden relative group-hover:scale-105 duration-500",
          isCompleted
            ? "bg-gradient-to-br from-emerald-950/60 via-zinc-900 to-black ring-2 ring-emerald-500/30"
            : "bg-gradient-to-br from-zinc-900 via-zinc-900/90 to-black ring-2 ring-primary/30"
        )}
      >
        <div
          className="absolute inset-0 opacity-15 pointer-events-none"
          style={{
            backgroundImage: `radial-gradient(circle at 50% 50%, rgba(255,255,255,0.2) 1px, transparent 1px)`,
            backgroundSize: "8px 8px",
          }}
        />
        <div className="relative z-10 flex flex-col items-center justify-center">
          <Flag className={cn("size-6 sm:size-7 transition-colors drop-shadow", isCompleted ? "text-emerald-400" : "text-primary")} />
          <span className="text-[10px] sm:text-xs font-mono font-bold tracking-wider mt-1 text-foreground/90 uppercase">
            ETAPAS
          </span>
        </div>
      </div>
      <div
        className={cn(
          "absolute -bottom-1 -right-1 flex items-center justify-center rounded-full font-mono font-extrabold text-[10px] md:text-xs px-1.5 py-0.5 shadow-md border-2 border-background ring-1",
          isCompleted
            ? "bg-emerald-500 text-black ring-emerald-500/30"
            : "bg-primary text-primary-foreground ring-primary/30"
        )}
      >
        {percentage}%
      </div>
    </div>
  )
}

function SummaryCard({
  title,
  icon,
  loading,
  children,
  background,
}: {
  title: string
  icon: ReactNode
  loading: boolean
  children: ReactNode
  background?: { url: string; className?: string } | null
}) {
  return (
    <Card className="relative flex h-full flex-col group overflow-hidden border-white/10 bg-card/90 backdrop-blur-xl transition-all duration-500 hover:-translate-y-1 hover:shadow-2xl hover:shadow-primary/20 hover:border-primary/40">
      <div className="absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r from-transparent via-primary/60 to-transparent z-20 opacity-70 group-hover:opacity-100 transition-opacity" />
      {background ? (
        <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden rounded-xl">
          <img
            src={background.url}
            alt=""
            aria-hidden
            loading="lazy"
            className={cn(
              "size-full object-contain p-3 opacity-20 dark:opacity-25 transition-transform duration-700 group-hover:scale-105 group-hover:opacity-35",
              background.className,
            )}
          />
        </div>
      ) : null}
      <CardHeader className="relative z-10">
        <CardTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
          {icon}
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="relative z-10 flex-1">
        {loading ? (
          <div className="space-y-2">
            <Skeleton className="h-5 w-36" />
            <Skeleton className="h-4 w-24" />
          </div>
        ) : (
          children
        )}
      </CardContent>
    </Card>
  )
}

const F1_2021_DRIVERS = [
  { position: 1, driver_id: 202101, driver_name: "Max Verstappen", driver_code: "VER", nationality: "Neerlandês", team_name: "Red Bull Racing", points: 395.5, races: 22, podiums: 18, wins: 10, headshot_url: "https://media.formula1.com/d_driver_fallback_image.png/content/dam/fom-website/drivers/M/MAXVER01_Max_Verstappen/maxver01.png" },
  { position: 2, driver_id: 202102, driver_name: "Lewis Hamilton", driver_code: "HAM", nationality: "Britânico", team_name: "Mercedes", points: 387.5, races: 22, podiums: 17, wins: 8 },
  { position: 3, driver_id: 202103, driver_name: "Valtteri Bottas", driver_code: "BOT", nationality: "Finlandês", team_name: "Mercedes", points: 226, races: 22, podiums: 11, wins: 1 },
  { position: 4, driver_id: 202104, driver_name: "Sergio Pérez", driver_code: "PÉR", nationality: "Mexicano", team_name: "Red Bull Racing", points: 190, races: 22, podiums: 5, wins: 1 },
  { position: 5, driver_id: 202105, driver_name: "Carlos Sainz", driver_code: "SAI", nationality: "Espanhol", team_name: "Ferrari", points: 164.5, races: 22, podiums: 4, wins: 0 },
  { position: 6, driver_id: 202106, driver_name: "Lando Norris", driver_code: "NOR", nationality: "Britânico", team_name: "McLaren", points: 160, races: 22, podiums: 4, wins: 0 },
  { position: 7, driver_id: 202107, driver_name: "Charles Leclerc", driver_code: "LEC", nationality: "Monegasco", team_name: "Ferrari", points: 159, races: 22, podiums: 1, wins: 0 },
  { position: 8, driver_id: 202108, driver_name: "Daniel Ricciardo", driver_code: "RIC", nationality: "Australiano", team_name: "McLaren", points: 115, races: 22, podiums: 1, wins: 1 },
  { position: 9, driver_id: 202109, driver_name: "Pierre Gasly", driver_code: "GAS", nationality: "Francês", team_name: "AlphaTauri", points: 110, races: 22, podiums: 1, wins: 0 },
  { position: 10, driver_id: 202110, driver_name: "Fernando Alonso", driver_code: "ALO", nationality: "Espanhol", team_name: "Alpine", points: 81, races: 22, podiums: 1, wins: 0 },
  { position: 11, driver_id: 202111, driver_name: "Esteban Ocon", driver_code: "OCO", nationality: "Francês", team_name: "Alpine", points: 74, races: 22, podiums: 1, wins: 1 },
  { position: 12, driver_id: 202112, driver_name: "Sebastian Vettel", driver_code: "VET", nationality: "Alemão", team_name: "Aston Martin", points: 43, races: 22, podiums: 1, wins: 0 },
  { position: 13, driver_id: 202113, driver_name: "Lance Stroll", driver_code: "STR", nationality: "Canadense", team_name: "Aston Martin", points: 34, races: 22, podiums: 0, wins: 0 },
  { position: 14, driver_id: 202114, driver_name: "Yuki Tsunoda", driver_code: "TSU", nationality: "Japonês", team_name: "AlphaTauri", points: 32, races: 22, podiums: 0, wins: 0 },
  { position: 15, driver_id: 202115, driver_name: "George Russell", driver_code: "RUS", nationality: "Britânico", team_name: "Williams", points: 16, races: 22, podiums: 1, wins: 0 },
  { position: 16, driver_id: 202116, driver_name: "Kimi Räikkönen", driver_code: "RAI", nationality: "Finlandês", team_name: "Alfa Romeo", points: 10, races: 22, podiums: 0, wins: 0 },
  { position: 17, driver_id: 202117, driver_name: "Nicholas Latifi", driver_code: "LAT", nationality: "Canadense", team_name: "Williams", points: 7, races: 22, podiums: 0, wins: 0 },
  { position: 18, driver_id: 202118, driver_name: "Antonio Giovinazzi", driver_code: "GIO", nationality: "Italiano", team_name: "Alfa Romeo", points: 3, races: 22, podiums: 0, wins: 0 },
  { position: 19, driver_id: 202119, driver_name: "Mick Schumacher", driver_code: "MSC", nationality: "Alemão", team_name: "Haas", points: 0, races: 22, podiums: 0, wins: 0 },
  { position: 20, driver_id: 202120, driver_name: "Robert Kubica", driver_code: "KUB", nationality: "Polonês", team_name: "Alfa Romeo", points: 0, races: 2, podiums: 0, wins: 0 },
  { position: 21, driver_id: 202121, driver_name: "Nikita Mazepin", driver_code: "MAZ", nationality: "Russo", team_name: "Haas", points: 0, races: 22, podiums: 0, wins: 0 },
]

const F1_2021_TEAMS = [
  { position: 1, team_id: 20211, team_name: "Mercedes", points: 613.5, races: 22, podiums: 28, wins: 9 },
  { position: 2, team_id: 20212, team_name: "Red Bull Racing", points: 585.5, races: 22, podiums: 23, wins: 11 },
  { position: 3, team_id: 20213, team_name: "Ferrari", points: 323.5, races: 22, podiums: 5, wins: 0 },
  { position: 4, team_id: 20214, team_name: "McLaren", points: 275, races: 22, podiums: 5, wins: 1 },
  { position: 5, team_id: 20215, team_name: "Alpine", points: 155, races: 22, podiums: 2, wins: 1 },
  { position: 6, team_id: 20216, team_name: "AlphaTauri", points: 142, races: 22, podiums: 1, wins: 0 },
  { position: 7, team_id: 20217, team_name: "Aston Martin", points: 77, races: 22, podiums: 1, wins: 0 },
  { position: 8, team_id: 20218, team_name: "Williams", points: 23, races: 22, podiums: 1, wins: 0 },
  { position: 9, team_id: 20219, team_name: "Alfa Romeo", points: 13, races: 22, podiums: 0, wins: 0 },
  { position: 10, team_id: 202110, team_name: "Haas", points: 0, races: 22, podiums: 0, wins: 0 },
]





const NEXT_RACE_TIMEOUT_MS = 8000

function withTimeout<T>(promise: Promise<T>, timeoutMs = NEXT_RACE_TIMEOUT_MS): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      reject(new Error("Tempo limite de 8s excedido ao consultar dados."))
    }, timeoutMs)
    promise.then(
      (value) => {
        window.clearTimeout(timer)
        resolve(value)
      },
      (err: unknown) => {
        window.clearTimeout(timer)
        reject(err)
      },
    )
  })
}

export function DashboardPage() {
  const { series, setSeries, season, setSeason } = useAppStore()
  const seasons = useSeasons(series)

  const effectiveSeason = useMemo(
    () => resolveEffectiveSeason(season, series, seasons),
    [season, series, seasons],
  )
  const seasonParam = Number(effectiveSeason) || 2026

  useEffect(() => {
    if (season !== effectiveSeason) {
      setSeason(effectiveSeason)
    }
  }, [season, effectiveSeason, setSeason])

  // Suporte a link direto por categoria (ex: /?series=f2 ou /?series=f3)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const urlSeries = params.get("series")?.toLowerCase()
    if (urlSeries === "f1" || urlSeries === "f2" || urlSeries === "f3") {
      setSeries(urlSeries)
    }
  }, [setSeries])

  // Enquanto houver corrida encerrada sem resultados na fonte (pending_results),
  // reconsulta a cada 60s; na temporada corrente em andamento mantém verificação
  // periódica leve (120s, apenas com a aba visível) e encerra o polling assim
  // que todas as etapas da temporada tiverem resultados confirmados.
  const currentYear = new Date().getFullYear()
  const pendingPoll = (data?: {
    pending_results?: boolean
    completed_races?: number
    total_races?: number
  }) =>
    seasonProgressPollInterval({
      pendingResults: data?.pending_results,
      completedRaces: data?.completed_races,
      totalRaces: data?.total_races,
      season: seasonParam,
      currentYear,
    })

  const [resetPaginationToggle, setResetPaginationToggle] = useState(false)

  useEffect(() => {
    setResetPaginationToggle((prev) => !prev)
  }, [seasonParam, series])

  const driverStandings = useApi(
    () => api.driverStandings(seasonParam, series),
    [seasonParam, series],
    pendingPoll,
  )
  const teamStandings = useApi(
    () => api.teamStandings(seasonParam, series),
    [seasonParam, series],
    pendingPoll,
  )
  const races = useApi(
    () => api.races({ page: 1, per_page: 1, season: seasonParam, series }),
    [seasonParam, series],
    (data) =>
      seasonProgressPollInterval({
        pendingResults:
          data?.meta?.pending_results ??
          driverStandings.data?.pending_results ??
          teamStandings.data?.pending_results,
        completedRaces:
          data?.meta?.completed_races ??
          driverStandings.data?.completed_races ??
          teamStandings.data?.completed_races,
        totalRaces:
          data?.meta?.championship_total ??
          driverStandings.data?.total_races ??
          teamStandings.data?.total_races,
        season: seasonParam,
        currentYear,
      }),
  )

  // Revalida imediatamente o progresso da temporada e a classificação quando
  // uma importação de resultados terminar (ex.: em detalhes da corrida).
  useEffect(() => {
    return onSeasonDataUpdated((evt) => {
      if (evt.series && evt.series !== series) return
      if (evt.season && evt.season !== seasonParam) return
      driverStandings.reload()
      teamStandings.reload()
      races.reload()
    })
  }, [series, seasonParam, driverStandings, teamStandings, races])

  // Mantém os 3 endpoints de progresso em sincronia caso um deles receba
  // primeiro a confirmação de uma nova corrida concluída.
  const dCompleted = driverStandings.data?.completed_races
  const tCompleted = teamStandings.data?.completed_races
  const rCompleted = races.data?.meta?.completed_races
  useEffect(() => {
    const counts = [dCompleted, tCompleted, rCompleted].filter(
      (v): v is number => typeof v === "number" && Number.isFinite(v),
    )
    if (counts.length < 2) return
    const maxCount = Math.max(...counts)
    if (typeof dCompleted === "number" && dCompleted < maxCount && !driverStandings.loading) {
      driverStandings.reload()
    }
    if (typeof tCompleted === "number" && tCompleted < maxCount && !teamStandings.loading) {
      teamStandings.reload()
    }
    if (typeof rCompleted === "number" && rCompleted < maxCount && !races.loading) {
      races.reload()
    }
  }, [dCompleted, tCompleted, rCompleted, driverStandings, teamStandings, races])

  const isF22026 = series === "f2" && seasonParam === 2026
  const isF32026 = series === "f3" && seasonParam === 2026
  const isF12021 = series === "f1" && seasonParam === 2021

  // Cópias: a lista de favoritos é reordenada abaixo e não pode mutar os dados em cache.
  let driverStandingsData = isF12021 ? ([...F1_2021_DRIVERS] as any[]) : [...(driverStandings.data?.data ?? [])]
  const { user } = useAppStore()
  
  if (user?.favorite_driver_id && driverStandingsData.length > 0) {
    const favIndex = driverStandingsData.findIndex(d => d.driver_id === user.favorite_driver_id)
    if (favIndex > -1) {
      const fav = driverStandingsData.splice(favIndex, 1)[0]
      driverStandingsData = [fav, ...driverStandingsData]
    }
  }
  let teamStandingsData = isF12021 ? ([...F1_2021_TEAMS] as any[]) : [...(teamStandings.data?.data ?? [])]
  if (user?.favorite_team_id && teamStandingsData.length > 0) {
    const favIndex = teamStandingsData.findIndex(t => t.team_id === user.favorite_team_id)
    if (favIndex > -1) {
      const fav = teamStandingsData.splice(favIndex, 1)[0]
      teamStandingsData = [fav, ...teamStandingsData]
    }
  }

  const topDriver = useMemo(
    () => driverStandingsData[0],
    [driverStandingsData],
  )
  const topTeam = useMemo(
    () => teamStandingsData[0],
    [teamStandingsData],
  )

  const seasonProgress = useMemo(
    () =>
      computeSeasonProgress({
        series,
        season: seasonParam,
        driverStandings: driverStandings.data
          ? { ...driverStandings.data, data: driverStandingsData }
          : undefined,
        teamStandings: teamStandings.data
          ? { ...teamStandings.data, data: teamStandingsData }
          : undefined,
        racesMeta: races.data?.meta,
      }),
    [
      series,
      seasonParam,
      driverStandings.data,
      driverStandingsData,
      teamStandings.data,
      teamStandingsData,
      races.data?.meta,
    ],
  )
  const {
    completedRaces,
    totalRaces,
    remainingRaces,
    progressPercentage,
    resultsPending,
  } = seasonProgress

  const editorialSeries: SeriesCategory =
    series === "f2" || series === "f3" ? series : "f1"
  const editorialSeriesName = SERIES_NAMES[editorialSeries] ?? editorialSeries.toUpperCase()

  const maxDriverPoints = useMemo(
    () =>
      driverStandingsData.reduce(
        (max, row) =>
          typeof row.points === "number" && Number.isFinite(row.points) && row.points > max
            ? row.points
            : max,
        0,
      ),
    [driverStandingsData],
  )
  const maxTeamPoints = useMemo(
    () =>
      teamStandingsData.reduce(
        (max, row) =>
          typeof row.points === "number" && Number.isFinite(row.points) && row.points > max
            ? row.points
            : max,
        0,
      ),
    [teamStandingsData],
  )
  const favoriteTeamName = useMemo(() => {
    if (user?.favorite_team_id == null) return null
    return teamStandingsData.find((t) => t.team_id === user.favorite_team_id)?.team_name ?? null
  }, [teamStandingsData, user?.favorite_team_id])

  const nextRaceState = useApi<NextRace>(
    () =>
      withTimeout(
        editorialSeries === "f2"
          ? api.nextF2Race()
          : editorialSeries === "f3"
            ? api.nextF3Race()
            : api.nextRace(),
      ),
    [editorialSeries],
  )

  const navListRef = useRef<HTMLUListElement | null>(null)
  const [navScrollState, setNavScrollState] = useState({ canLeft: false, canRight: false })

  const updateNavScrollState = useCallback(() => {
    const el = navListRef.current
    if (!el) return
    const canLeft = el.scrollLeft > 4
    const canRight = el.scrollLeft + el.clientWidth < el.scrollWidth - 4
    setNavScrollState((prev) =>
      prev.canLeft === canLeft && prev.canRight === canRight ? prev : { canLeft, canRight },
    )
  }, [])

  useEffect(() => {
    updateNavScrollState()
    const el = navListRef.current
    window.addEventListener("resize", updateNavScrollState)
    let observer: ResizeObserver | null = null
    if (el && typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(updateNavScrollState)
      observer.observe(el)
    }
    return () => {
      window.removeEventListener("resize", updateNavScrollState)
      observer?.disconnect()
    }
  }, [updateNavScrollState])

  return (
    <div className="editorial-premium-scope rounded-2xl p-4 sm:p-6 lg:p-8 space-y-10 sm:space-y-12">
      {/* 0. Faixa Superior Editorial Premium (OP-29.88) */}
      <header className="editorial-masthead" aria-label="Cabeçalho Editorial Além da Pista">
        <div className="editorial-masthead-top">
          <div className="editorial-brand-group">
            <p className="editorial-brand-title">
              Além da <span>Pista</span>
            </p>
            <span className="editorial-brand-tagline">
              Edição Editorial &bull; O esporte não termina na linha de chegada
            </span>
          </div>

          <div className="editorial-series-pill" aria-live="polite">
            <span
              className="size-2 rounded-full shrink-0"
              style={{ backgroundColor: "var(--theme-primary)" }}
              aria-hidden="true"
            />
            <span>
              {editorialSeriesName} ({editorialSeries.toUpperCase()}) &bull; Temporada {effectiveSeason}
            </span>
          </div>
        </div>

        <nav
          className="editorial-nav-strip"
          aria-label="Atalhos editoriais do painel"
          data-scroll-left={navScrollState.canLeft ? "true" : "false"}
          data-scroll-right={navScrollState.canRight ? "true" : "false"}
        >
          <ul
            ref={navListRef}
            onScroll={updateNavScrollState}
            className="editorial-nav-links"
          >
            <li>
              <a href="#noticias" className="editorial-nav-link">
                Notícias
              </a>
            </li>
            <li>
              <a href="#highlights-heading" className="editorial-nav-link">
                Melhores Momentos
              </a>
            </li>
            <li>
              <a href="#standings-heading" className="editorial-nav-link">
                Classificação
              </a>
            </li>
            <li>
              <a href="#acervo-historico" className="editorial-nav-link">
                Acervo Histórico
              </a>
            </li>
          </ul>
          {navScrollState.canRight && (
            <button
              type="button"
              className="editorial-nav-scroll-hint"
              onClick={() => navListRef.current?.scrollBy({ left: 160, behavior: "smooth" })}
              aria-label="Deslizar para ver mais atalhos editoriais"
              title="Deslize para ver mais opções"
            >
              <ChevronRight className="size-4" aria-hidden="true" />
            </button>
          )}
        </nav>
      </header>

      {/* 1. Banner contextual AO VIVO (renderizado somente quando houver sessão confirmada) */}
      <LiveContextBanner series={series} />

      {/* 2. MANCHETE EDITORIAL PREMIUM (OP-29.89) */}
      <EditorialHero
        series={editorialSeries}
        effectiveSeason={effectiveSeason}
        nextRace={nextRaceState.data ?? null}
        nextRaceLoading={nextRaceState.loading}
        nextRaceError={nextRaceState.error}
        onRetryNextRace={nextRaceState.reload}
      />

      {/* 3. GRID EDITORIAL PRINCIPAL (2/3 CONTEÚDO + 1/3 SIDEBAR EDITORIAL) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* COLUNA ESQUERDA — 2/3 (8 colunas) */}
        <div className="lg:col-span-8 space-y-8 min-w-0">
          {/* 1. Últimas Notícias e Análises do Paddock */}
          <section id="noticias" className="scroll-mt-[152px] md:scroll-mt-[176px] space-y-4">
            <RaceNewsCards series={series} />
          </section>

          {/* 2. Classificação Enriquecida */}
          <WorldStandingsEnriched
            series={series}
            season={effectiveSeason}
            variant="editorial"
          />
        </div>

        {/* COLUNA DIREITA — 1/3 (4 colunas, sidebar editorial sticky no desktop) */}
        <div className="lg:col-span-4 space-y-6 lg:sticky lg:top-24 min-w-0">
          <EditorialSidebar
            series={editorialSeries}
            effectiveSeason={effectiveSeason}
            driverStandings={driverStandingsData}
            teamStandings={teamStandingsData}
            standingsLoading={driverStandings.loading || teamStandings.loading}
            standingsError={driverStandings.error ?? teamStandings.error}
            nextRaceData={nextRaceState.data ?? null}
            nextRaceLoading={nextRaceState.loading}
            nextRaceError={nextRaceState.error}
            onRetryNextRace={nextRaceState.reload}
          />
        </div>
      </div>

      {/* 4. Destaques em Vídeo e Melhores Momentos (largura integral, ED-04) */}
      <section id="highlights-heading" className="scroll-mt-[152px] md:scroll-mt-[176px] space-y-4">
        <RaceHighlightsCards />
      </section>

      {/* 6. Classificação da Temporada */}
      <section aria-labelledby="standings-heading" className="space-y-5">
        <div className="editorial-standings-header flex items-end justify-between flex-wrap gap-3">
          <div id="standings-heading" className="scroll-mt-[152px] md:scroll-mt-[176px] space-y-1">
            <span className="editorial-kicker">Classificação Oficial FIA</span>
            <h2 className="editorial-title-serif text-2xl sm:text-3xl">
              Classificação do Campeonato
            </h2>
            <p className="text-xs sm:text-sm text-[var(--text-muted)]">
              Tabelas consolidadas com aplicação do critério oficial de desempate FIA
            </p>
          </div>
          <div className="flex items-center gap-2 ml-auto">
            <span className="text-sm text-[var(--text-muted)]">Temporada</span>
            <SeasonSelector value={effectiveSeason} onValueChange={setSeason} />
          </div>
        </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <SummaryCard
          title="Líder do campeonato"
          icon={<Trophy className="size-4 text-amber-500" />}
          loading={driverStandings.loading}
          background={topDriver?.team_name ? teamLogo(topDriver.team_name, seasonParam) : null}
        >
          {topDriver ? (
            <div className="flex items-center gap-4 py-2">
              <div className="shrink-0 transition-transform duration-500 group-hover:scale-105">
                <LeaderAvatar driver={topDriver} season={seasonParam} />
              </div>
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="text-xl sm:text-2xl md:text-3xl font-bold tracking-tight truncate leading-tight">
                  {topDriver.driver_name}
                </div>
                <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                  <TeamInline name={topDriver.team_name} season={seasonParam} />
                  <span className="font-semibold text-foreground text-xs md:text-sm whitespace-nowrap bg-secondary/80 px-2.5 py-0.5 rounded-md border border-border/40 font-mono">
                    {formatPoints(topDriver.points)} pts
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <p className="text-muted-foreground">Sem dados</p>
          )}
        </SummaryCard>

        <SummaryCard
          title="Líder dos construtores"
          icon={<Shield className="size-4 text-blue-500" />}
          loading={teamStandings.loading}
          background={topTeam?.team_name ? teamLogo(topTeam.team_name, seasonParam) : null}
        >
          {topTeam ? (
            <div className="flex items-center gap-4 py-2">
              <div className="shrink-0 transition-transform duration-500 group-hover:scale-105">
                <TeamBadge name={topTeam.team_name} season={seasonParam} />
              </div>
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="text-xl sm:text-2xl md:text-3xl font-bold tracking-tight truncate leading-tight">
                  {displayTeamName(topTeam.team_name, seasonParam)}
                </div>
                <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                  <span className="font-semibold text-foreground text-xs md:text-sm whitespace-nowrap bg-secondary/80 px-2.5 py-0.5 rounded-md border border-border/40 font-mono">
                    {formatPoints(topTeam.points)} pts
                  </span>
                  <span>·</span>
                  <span className="text-xs md:text-sm">
                    {topTeam.wins} {topTeam.wins === 1 ? "vitória" : "vitórias"}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <p className="text-muted-foreground">Sem dados</p>
          )}
        </SummaryCard>

        <SummaryCard
          title="Corridas disputadas"
          icon={<Flag className="size-4 text-emerald-500" />}
          loading={
            (races.loading && !driverStandings.data && !teamStandings.data) ||
            (driverStandings.loading && teamStandings.loading && !races.data?.meta?.completed_races)
          }
        >
          {races.error && driverStandings.error && teamStandings.error ? (
            <p className="text-muted-foreground">Indisponível</p>
          ) : (
            <div className="flex items-center gap-4 py-2">
              <div className="shrink-0 transition-transform duration-500 group-hover:scale-105">
                <SeasonProgressBadge
                  completed={completedRaces}
                  total={totalRaces}
                  percentage={progressPercentage}
                />
              </div>
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="text-xl sm:text-2xl md:text-3xl font-extrabold tracking-tight font-mono leading-tight flex items-baseline gap-2">
                  <span>{completedRaces}</span>
                  <span className="text-xs sm:text-sm font-semibold text-muted-foreground font-sans">
                    de {totalRaces} GPs
                  </span>
                </div>

                <div className="h-2 w-full rounded-full bg-secondary/80 overflow-hidden border border-border/40 p-[1px]">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all duration-1000",
                      progressPercentage === 100
                        ? "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.6)]"
                        : "bg-gradient-to-r from-red-500 via-amber-500 to-emerald-500 shadow-[0_0_8px_rgba(239,68,68,0.5)]"
                    )}
                    style={{ width: `${Math.max(4, progressPercentage)}%` }}
                  />
                </div>

                {resultsPending ? (
                  <p
                    role="status"
                    className="flex items-center gap-1.5 text-[11px] md:text-xs text-amber-400"
                  >
                    <Clock className="size-3 shrink-0 animate-pulse" aria-hidden />
                    <span className="min-w-0">
                      Atualizando: resultados da última corrida ainda não publicados.
                    </span>
                  </p>
                ) : null}

                <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground pt-0.5">
                  {completedRaces >= totalRaces && totalRaces > 0 ? (
                    <span className="inline-flex items-center gap-1 text-[11px] md:text-xs font-semibold text-emerald-400 bg-emerald-950/60 border border-emerald-500/30 px-2 py-0.5 rounded-md font-mono">
                      <CheckCircle2 className="size-3" /> Temporada Concluída
                    </span>
                  ) : completedRaces === 0 ? (
                    <span className="inline-flex items-center gap-1 text-[11px] md:text-xs font-semibold text-amber-400 bg-amber-950/60 border border-amber-500/30 px-2 py-0.5 rounded-md font-mono">
                      <Clock className="size-3" /> Aguardando Início
                    </span>
                  ) : (
                    <>
                      <span className="font-semibold text-foreground text-xs md:text-sm whitespace-nowrap bg-secondary/80 px-2 py-0.5 rounded-md border border-border/40 font-mono flex items-center gap-1">
                        <Gauge className="size-3 text-red-500" />
                        {progressPercentage}% Concluído
                      </span>
                      <span>·</span>
                      <span className="text-xs md:text-sm font-mono">
                        {remainingRaces} {remainingRaces === 1 ? "restante" : "restantes"}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}
        </SummaryCard>
      </div>

      <div className="editorial-standings-scope">
      <Tabs defaultValue="drivers" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-1">
          <TabsList className="bg-secondary/40 border border-border/40 p-1 rounded-xl">
            <TabsTrigger
              value="drivers"
              className="data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm rounded-lg text-xs sm:text-sm font-semibold transition-all"
            >
              Classificação de pilotos
            </TabsTrigger>
            <TabsTrigger
              value="teams"
              className="data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm rounded-lg text-xs sm:text-sm font-semibold transition-all"
            >
              Classificação de equipes
            </TabsTrigger>
          </TabsList>
          {resultsPending ? (
            <span
              role="status"
              className="inline-flex items-center gap-1.5 rounded-md border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs text-amber-300"
            >
              <Clock className="size-3.5 shrink-0 animate-pulse" aria-hidden />
              Classificação provisória — aguardando publicação oficial da última corrida
            </span>
          ) : null}
        </div>
        <TabsContent value="drivers">
          {driverStandings.error ? (
            <ErrorState
              message={driverStandings.error}
              onRetry={driverStandings.reload}
            />
          ) : (isF22026 || isF32026) ? (
            <div className="editorial-table-shell rounded-xl overflow-hidden">
            <VirtualDataTable
              columns={getDriverColumns(seasonParam, maxDriverPoints, favoriteTeamName)}
              data={driverStandingsData}
              renderMobileCard={(row) => (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <PositionBadge position={row.position} />
                      <span className="font-bold text-base leading-tight text-foreground">{row.driver_name}</span>
                    </div>
                    <span className="font-mono font-bold text-base tabular-nums bg-secondary/80 border border-border/40 px-2 py-0.5 rounded-md">
                      {formatPoints(row.points)} <span className="text-[10px] uppercase font-sans text-muted-foreground">pts</span>
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-border/40">
                    <TeamInline season={seasonParam} name={row.team_name ?? null} />
                  </div>
                </div>
              )}
            getRowColor={(row) => {
                const logo = teamLogo(row.team_name ?? "", seasonParam);
                return logo?.color || undefined;
              }}
            />
            </div>
          ) : (
            <div
              className={isF12021 ? "f1-2021-isolated-standings" : ""}
              style={isF12021 ? { maxHeight: "280px", overflowY: "auto" } : {}}
            >
              <F1DataTable
                columns={getDriverColumns(seasonParam, maxDriverPoints, favoriteTeamName)}
                data={driverStandingsData}
                keyField="driver_id"
                progressPending={driverStandings.loading}
                progressSkeleton
                pagination={false}
                fixedHeader={isF12021}
                fixedHeaderScrollHeight={isF12021 ? "280px" : undefined}
                conditionalRowStyles={
                  favoriteTeamName
                    ? [
                        {
                          when: (row) =>
                            Boolean(
                              row.team_name &&
                                row.team_name.toLowerCase() === favoriteTeamName.toLowerCase(),
                            ),
                          style: {
                            backgroundColor: "var(--theme-glow-subtle)",
                            borderLeft: "3px solid var(--theme-primary)",
                          },
                        },
                      ]
                    : undefined
                }
                renderMobileCard={(row) => (
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <PositionBadge position={row.position} />
                      <div className="min-w-0">
                        <div className="font-bold text-base leading-tight break-words text-foreground">
                          {row.driver_name}
                        </div>
                        <div className="mt-1 min-w-0">
                          <TeamInline season={seasonParam} name={row.team_name ?? null} />
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono font-black text-base text-foreground tabular-nums bg-secondary/80 border border-border/40 px-2.5 py-0.5 rounded-md">
                        {formatPoints(row.points)} <span className="text-[10px] font-sans font-semibold text-muted-foreground uppercase">pts</span>
                      </div>
                      <div className="text-xs text-muted-foreground font-mono mt-1">
                        {row.wins > 0 ? `${row.wins} vit.` : `${row.races} corr.`}
                      </div>
                    </div>
                  </div>
                )}
              />
            </div>
          )}
        </TabsContent>
        <TabsContent value="teams">
          {!isF12021 && teamStandings.data?.note && (
            <div className="mb-3 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
              ⚠️ {teamStandings.data.note}
            </div>
          )}
          {teamStandings.error ? (
            <ErrorState
              message={teamStandings.error}
              onRetry={teamStandings.reload}
            />
          ) : (
            <F1DataTable
              columns={getTeamColumns(seasonParam, maxTeamPoints, user?.favorite_team_id)}
              data={teamStandingsData}
              keyField="team_name"
              progressPending={teamStandings.loading}
              progressSkeleton
              pagination={true}
              paginationResetDefaultPage={resetPaginationToggle}
              paginationPerPage={20}
              paginationRowsPerPageOptions={[10, 20, 50, 100]}
              conditionalRowStyles={
                user?.favorite_team_id != null
                  ? [
                      {
                        when: (row) => row.team_id === user.favorite_team_id,
                        style: {
                          backgroundColor: "var(--theme-glow-subtle)",
                          borderLeft: "3px solid var(--theme-primary)",
                        },
                      },
                    ]
                  : undefined
              }
              renderMobileCard={(row) => (
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <PositionBadge position={row.position} label={row.position_text} />
                    <div className="min-w-0">
                      <TeamName name={row.team_name} season={seasonParam} />
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono font-black text-base text-foreground tabular-nums bg-secondary/80 border border-border/40 px-2.5 py-0.5 rounded-md">
                      {formatPoints(row.points)} <span className="text-[10px] font-sans font-semibold text-muted-foreground uppercase">pts</span>
                    </div>
                    <div className="text-xs text-muted-foreground font-mono mt-1">
                      {row.wins > 0 ? `${row.wins} vitórias` : `${row.podiums} pódios`}
                    </div>
                  </div>
                </div>
              )}
            />
          )}
        </TabsContent>
      </Tabs>
      </div>
      </section>

      {/* 7. Acervo Histórico Editorial */}
      <div id="acervo-historico" className="scroll-mt-[152px] md:scroll-mt-[176px]">
        <EditorialHistoricalGallery series={editorialSeries} />
      </div>
    </div>
  )
}
