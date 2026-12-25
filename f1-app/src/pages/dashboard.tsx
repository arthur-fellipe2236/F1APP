import { useAppStore } from "@/store"
import { SeasonSelector } from "@/components/season-selector"
import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react"
import type { TableColumn } from "react-data-table-component"
import { Flag, Shield, Trophy, Clock, RefreshCw } from "lucide-react"
import {
  buildRacesCardMetadata,
  formatRunnerUpGap,
  isConfirmedOfficialChampion,
} from "@/lib/home-cards"

import { CodeBadge } from "@/components/driver-code"
import {
  APEX_STEEL_BEZEL,
  ApexCardShell,
  resolveTeamEdition,
  type TeamEditionKey,
} from "@/components/apex-card-shell"
import { F1DataTable } from "@/components/data-table"
import { VirtualDataTable } from "@/components/virtual-table"
import { ErrorState } from "@/components/error-state"
import { LiveContextBanner } from "@/components/live-context-banner"
import { EditorialHero } from "@/components/editorial/editorial-hero"
import { EditorialHistoricalGallery } from "@/components/editorial/editorial-historical-gallery"
import { HallOfChampions } from "@/components/editorial/hall-of-champions"
import { RaceHighlightsCards } from "@/components/race-highlights-cards"
import { PositionBadge } from "@/components/position-badge"
import {
  RaceNewsCards,
  prioritizeNewsItems,
  splitHeadlineAndCards,
} from "@/components/race-news-cards"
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
import { type SeriesCategory } from "@/lib/series"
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
  const isTall2026Cutout =
    photoUrl.includes("/common/f1/2026/") || driver.driver_name.toLowerCase().includes("antonelli")
  const resolvedSrc = photoUrl.startsWith("/drivers/")
    ? photoUrl
    : (mediaUrl(photoUrl, 960) ?? photoUrl)

  return (
    <div className="relative shrink-0">
      <div className="h-[96px] w-[84px] md:h-[104px] md:w-[92px] shrink-0 overflow-hidden rounded-lg border-[1.5px] border-amber-300/65 bg-secondary shadow-md">
        <img
          src={resolvedSrc}
          alt={driver.driver_name}
          loading="lazy"
          onError={() => setBroken(true)}
          className={cn(
            "size-full",
            isTall2026Cutout
              ? "origin-top translate-y-[3px] scale-[2.55] object-contain object-top"
              : isWiki
                ? "object-cover object-center"
                : "object-cover object-top",
          )}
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

function StageTickRuler({
  completed,
  total,
  tickTitles,
}: {
  completed: number
  total: number
  tickTitles?: string[]
}) {
  const safeTotal = total > 0 ? Math.min(total, 30) : 0
  if (safeTotal === 0) return null

  return (
    <div
      className="editorial-tick-ruler"
      style={{ gridTemplateColumns: `repeat(${safeTotal}, minmax(0, 1fr))` }}
      aria-hidden="true"
    >
      {Array.from({ length: safeTotal }, (_, index) => {
        const state =
          index < completed ? "done" : index === completed && completed < total ? "next" : "remaining"
        return (
          <span
            key={index}
            title={tickTitles?.[index]}
            className="editorial-tick-bar"
            data-state={state}
          />
        )
      })}
    </div>
  )
}

function SummaryCardError({
  message,
  onRetry,
}: {
  message: string
  onRetry: () => void
}) {
  return (
    <div className="flex flex-col items-start gap-2.5 py-1">
      <p className="text-sm text-[var(--text-muted)]">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex min-h-8 items-center gap-1.5 border border-[var(--border-fine)] bg-[var(--bg-surface-elevated)] px-2.5 py-1 font-mono text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--text-headline)] transition-colors hover:border-[var(--theme-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-primary)]"
      >
        <RefreshCw className="size-3" aria-hidden="true" />
        Tentar novamente
      </button>
    </div>
  )
}

function SummaryCard({
  title,
  icon,
  loading,
  children,
  background,
  apexEdition,
  apexBezelGradient,
  apexAccentColor,
  className,
  style,
}: {
  title: string
  icon: ReactNode
  loading: boolean
  children: ReactNode
  background?: { url: string; className?: string } | null
  apexEdition?: TeamEditionKey
  apexBezelGradient?: string
  apexAccentColor?: string
  className?: string
  style?: CSSProperties
}) {
  const cardContent = (
    <Card
      style={apexEdition ? undefined : style}
      className={cn(
        "editorial-summary-card relative flex h-full flex-col overflow-hidden rounded-none",
        apexEdition && "border-0 bg-transparent shadow-none",
        className,
      )}
    >
      {background ? (
        <div className="pointer-events-none absolute inset-y-0 right-0 z-0 flex w-[42%] sm:w-[46%] items-center justify-end overflow-hidden p-3 sm:p-4 [mask-image:linear-gradient(to_left,black_30%,transparent_100%)]">
          <img
            src={background.url}
            alt=""
            aria-hidden
            loading="lazy"
            className="h-[76%] sm:h-[82%] w-auto max-w-full object-contain object-right select-none opacity-[0.045] dark:opacity-[0.075]"
          />
        </div>
      ) : null}
      <CardHeader className="relative z-10 pb-2">
        <CardTitle className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--text-muted)]">
          {icon}
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="relative z-10 flex flex-1 flex-col justify-between">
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

  if (apexEdition && apexBezelGradient) {
    return (
      <ApexCardShell
        edition={apexEdition}
        bezelGradient={apexBezelGradient}
        accentColor={apexAccentColor}
        className="h-full"
      >
        {cardContent}
      </ApexCardShell>
    )
  }

  return cardContent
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
    () => api.races({ page: 1, per_page: 50, season: seasonParam, series }),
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

  const racesCardMetadata = useMemo(
    () =>
      buildRacesCardMetadata({
        races: races.data?.data,
        completedRaces,
        totalRaces,
        expectedSeason: seasonParam,
        expectedSeries: series,
      }),
    [races.data?.data, completedRaces, totalRaces, seasonParam, series],
  )

  const editorialSeries: SeriesCategory =
    series === "f2" || series === "f3" ? series : "f1"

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

  const heroStandingsSeason = nextRaceState.data?.standings_season ?? null
  const heroUsesSeparateSeason =
    heroStandingsSeason != null && heroStandingsSeason !== seasonParam

  const heroDriverStandingsFallback = useApi(
    () =>
      heroUsesSeparateSeason
        ? api.driverStandings(heroStandingsSeason, series)
        : Promise.resolve(null),
    [heroUsesSeparateSeason, heroStandingsSeason, series],
  )
  const heroTeamStandingsFallback = useApi(
    () =>
      heroUsesSeparateSeason
        ? api.teamStandings(heroStandingsSeason, series)
        : Promise.resolve(null),
    [heroUsesSeparateSeason, heroStandingsSeason, series],
  )

  const heroDriverStandings = heroUsesSeparateSeason
    ? (heroDriverStandingsFallback.data?.data ?? [])
    : (driverStandings.data?.data ?? [])
  const heroTeamStandings = heroUsesSeparateSeason
    ? (heroTeamStandingsFallback.data?.data ?? [])
    : (teamStandings.data?.data ?? [])

  const newsState = useApi(
    () => withTimeout(api.latestNews(series, 4)),
    [series],
  )

  const orderedNews = useMemo(
    () => prioritizeNewsItems(newsState.data?.data ?? [], user),
    [newsState.data?.data, user],
  )

  const { headline: headlineNews, cards: newsCardItems } = useMemo(
    () => splitHeadlineAndCards(orderedNews, 3),
    [orderedNews],
  )

  return (
    <div className="editorial-premium-scope rounded-2xl p-4 sm:p-6 lg:p-8 space-y-10 sm:space-y-12">

      {/* 1. Banner contextual AO VIVO (renderizado somente quando houver sessão confirmada) */}
      <LiveContextBanner series={series} />

      {/* 2. MANCHETE EDITORIAL PREMIUM (OP-29.89) */}
      <EditorialHero
        series={editorialSeries}
        effectiveSeason={effectiveSeason}
        nextRace={nextRaceState.data ?? null}
        driverStandings={heroDriverStandings}
        teamStandings={heroTeamStandings}
        nextRaceLoading={nextRaceState.loading}
        nextRaceError={nextRaceState.error}
        onRetryNextRace={nextRaceState.reload}
        headlineNews={headlineNews}
        headlineNewsLoading={newsState.loading}
      />

      {/* 3. GRID EDITORIAL PRINCIPAL (2/3 CONTEÚDO + 1/3 SIDEBAR EDITORIAL) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* COLUNA ESQUERDA — 2/3 (8 colunas) */}
        <div className="lg:col-span-8 space-y-8 min-w-0">
          {/* 1. Últimas Notícias e Análises do Paddock */}
          <section id="noticias" className="scroll-mt-[116px] md:scroll-mt-[124px] space-y-4">
            <RaceNewsCards
              series={series}
              items={newsCardItems}
              loading={newsState.loading}
              error={newsState.error}
            />
          </section>

          {/* 2. Destaques em Vídeo e Melhores Momentos (imediatamente abaixo das notícias, mesma largura e grid) */}
          <section id="highlights-heading" className="scroll-mt-[116px] md:scroll-mt-[124px] space-y-4">
            <RaceHighlightsCards />
          </section>
        </div>

        {/* COLUNA DIREITA — 1/3 (4 colunas, Hall dos Campeões no espaço da sidebar editorial) */}
        <div className="lg:col-span-4 space-y-6 lg:sticky lg:top-28 min-w-0">
          <HallOfChampions series={editorialSeries} className="scroll-mt-[116px] md:scroll-mt-[124px]" />
        </div>
      </div>

      {/* 6. Classificação da Temporada */}
      <section aria-labelledby="standings-heading" className="space-y-5">
        <div className="editorial-standings-header flex items-end justify-between flex-wrap gap-3">
          <div id="standings-heading" className="scroll-mt-[116px] md:scroll-mt-[124px] space-y-1">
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

      <div className="grid gap-4 grid-cols-1 md:grid-cols-3">
        {(() => {
          const driverLogo = topDriver?.team_name ? teamLogo(topDriver.team_name, seasonParam) : null
          const driverAccent = driverLogo?.color || "var(--theme-primary)"
          const driverEdition = topDriver
            ? resolveTeamEdition(topDriver.driver_name, topDriver.team_name, editorialSeries, driverAccent)
            : { key: "steel" as const, bezelGradient: APEX_STEEL_BEZEL }

          return (
            <SummaryCard
              title="Líder do campeonato"
              icon={<Trophy className="size-3.5 text-[var(--theme-primary)]" />}
              loading={driverStandings.loading}
              background={driverLogo}
              apexEdition={driverEdition.key}
              apexBezelGradient={driverEdition.bezelGradient}
              apexAccentColor={driverAccent}
            >
              {driverStandings.error ? (
                <SummaryCardError
                  message="Indisponível no momento"
                  onRetry={driverStandings.reload}
                />
              ) : topDriver ? (
                (() => {
                  const gapLabel = formatRunnerUpGap(
                    topDriver.points,
                    driverStandingsData[1]?.points,
                  )
                  const showChampionTag = isConfirmedOfficialChampion(
                    driverStandings.data?.official,
                  )

                  return (
                    <div className="flex h-full flex-col justify-between gap-3">
                      <div className="flex items-center gap-3.5">
                        <div className="shrink-0">
                          <LeaderAvatar driver={topDriver} season={seasonParam} />
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <div
                              title={topDriver.driver_name}
                              className="editorial-title-serif text-xl sm:text-2xl font-normal tracking-tight leading-tight break-words"
                            >
                              {topDriver.driver_name}
                            </div>
                            {showChampionTag ? (
                              <span className="border border-amber-500/40 px-1.5 py-0.5 font-mono text-[10.5px] font-bold uppercase tracking-[0.06em] text-amber-700 dark:text-amber-300">
                                Campeão
                              </span>
                            ) : null}
                          </div>
                          <div className="text-xs text-[var(--text-muted)]">
                            <TeamInline name={topDriver.team_name} season={seasonParam} />
                          </div>
                        </div>
                      </div>

                      <div
                        style={{ borderLeftColor: driverAccent }}
                        className="flex items-baseline justify-between gap-2 rounded-[5px] border border-slate-900/15 border-l-[3px] bg-gradient-to-b from-white to-[#eae3d4] px-3 py-2 shadow-xs dark:border-white/20 dark:from-[#232a38]/95 dark:to-[#0f131b]"
                      >
                        <span className="font-mono text-xl sm:text-2xl font-bold tabular-nums text-[var(--text-headline)]">
                          {formatPoints(topDriver.points)}{" "}
                          <span className="text-[11.5px] font-medium uppercase text-[var(--text-muted)]">pts</span>
                        </span>
                        {gapLabel ? (
                          <span className="font-mono text-[11.5px] font-semibold tabular-nums text-[var(--text-muted)]">
                            {gapLabel}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  )
                })()
              ) : (
                <p className="text-sm text-[var(--text-muted)]">Sem dados</p>
              )}
            </SummaryCard>
          )
        })()}

        {(() => {
          const constructorLogo = topTeam?.team_name ? teamLogo(topTeam.team_name, seasonParam) : null
          const constructorAccent = constructorLogo?.color || "var(--theme-primary)"
          const constructorEdition = topTeam
            ? resolveTeamEdition("", topTeam.team_name, editorialSeries, constructorAccent)
            : { key: "steel" as const, bezelGradient: APEX_STEEL_BEZEL }

          return (
            <SummaryCard
              title="Líder dos construtores"
              icon={<Shield className="size-3.5 text-[var(--text-muted)]" />}
              loading={teamStandings.loading}
              background={constructorLogo}
              apexEdition={constructorEdition.key}
              apexBezelGradient={constructorEdition.bezelGradient}
              apexAccentColor={constructorAccent}
            >
              {(() => {
                const isPre1958F1 = editorialSeries === "f1" && seasonParam != null && seasonParam < 1958

                if (teamStandings.error) {
                  return (
                    <SummaryCardError
                      message="Indisponível no momento"
                      onRetry={teamStandings.reload}
                    />
                  )
                }

                if (topTeam) {
                  const teamGapLabel = formatRunnerUpGap(
                    topTeam.points,
                    teamStandingsData[1]?.points,
                  )
                  const showTeamChampionTag =
                    !isPre1958F1 &&
                    isConfirmedOfficialChampion(teamStandings.data?.official)

                  return (
                    <div className="flex h-full flex-col justify-between gap-3">
                      <div className="space-y-2">
                        <div className="flex items-center gap-3.5">
                          <div className="shrink-0">
                            <TeamBadge name={topTeam.team_name} season={seasonParam} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <div
                                title={displayTeamName(topTeam.team_name, seasonParam)}
                                className="editorial-title-serif text-xl sm:text-2xl font-normal tracking-tight leading-tight break-words"
                              >
                                {displayTeamName(topTeam.team_name, seasonParam)}
                              </div>
                              {showTeamChampionTag ? (
                                <span className="border border-amber-500/40 px-1.5 py-0.5 font-mono text-[10.5px] font-bold uppercase tracking-[0.06em] text-amber-700 dark:text-amber-300">
                                  Campeã
                                </span>
                              ) : null}
                            </div>
                          </div>
                        </div>

                        {isPre1958F1 ? (
                          <p
                            role="note"
                            className="border-l-2 border-l-amber-500/60 bg-[var(--bg-surface-elevated)] px-2 py-1 text-[11.5px] leading-snug text-[var(--text-muted)]"
                          >
                            O Mundial de Construtores foi instituído oficialmente em 1958.
                          </p>
                        ) : null}
                      </div>

                      <div
                        style={{ borderLeftColor: constructorAccent }}
                        className="flex items-baseline justify-between gap-2 rounded-[5px] border border-slate-900/15 border-l-[3px] bg-gradient-to-b from-white to-[#eae3d4] px-3 py-2 shadow-xs dark:border-white/20 dark:from-[#232a38]/95 dark:to-[#0f131b]"
                      >
                        <div className="flex items-baseline gap-4">
                          <div>
                            <div className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-[var(--text-muted)]">
                              Pontos
                            </div>
                            <div className="font-mono text-xl sm:text-2xl font-bold tabular-nums text-[var(--text-headline)]">
                              {formatPoints(topTeam.points)}
                            </div>
                          </div>
                          <div>
                            <div className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-[var(--text-muted)]">
                              Vitórias
                            </div>
                            <div className="font-mono text-xl sm:text-2xl font-bold tabular-nums text-[var(--text-headline)]">
                              {topTeam.wins}
                            </div>
                          </div>
                        </div>
                        {teamGapLabel ? (
                          <span className="font-mono text-[11.5px] font-semibold tabular-nums text-[var(--text-muted)]">
                            {teamGapLabel}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  )
                }

                if (isPre1958F1) {
                  return (
                    <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                      O Mundial de Construtores foi instituído oficialmente em 1958.
                    </p>
                  )
                }

                return <p className="text-sm text-[var(--text-muted)]">Sem dados</p>
              })()}
            </SummaryCard>
          )
        })()}

        <SummaryCard
          title="Corridas disputadas"
          icon={<Flag className="size-3.5 text-[var(--text-muted)]" />}
          apexEdition="steel"
          apexBezelGradient={APEX_STEEL_BEZEL}
          apexAccentColor="#e10600"
          loading={
            (races.loading && !driverStandings.data && !teamStandings.data) ||
            (driverStandings.loading && teamStandings.loading && !races.data?.meta?.completed_races)
          }
        >
          {(() => {
            const hasValidRacesProgress =
              totalRaces > 0 ||
              completedRaces > 0 ||
              (races.data?.meta?.completed_races != null && races.data.meta.completed_races > 0)
            const showRacesError =
              (races.error && driverStandings.error && teamStandings.error) ||
              (races.error && !hasValidRacesProgress)

            if (showRacesError) {
              return (
                <SummaryCardError
                  message="Indisponível"
                  onRetry={() => {
                    races.reload()
                    if (driverStandings.error) driverStandings.reload()
                    if (teamStandings.error) teamStandings.reload()
                  }}
                />
              )
            }

            return (
            <div className="flex h-full flex-col justify-between gap-3">
              <div className="space-y-2.5">
                <div className="flex items-baseline gap-1.5 font-mono leading-none">
                  <span className="text-2xl sm:text-3xl font-bold tabular-nums text-[var(--text-headline)]">
                    {completedRaces}
                  </span>
                  <span className="text-sm font-medium text-[var(--text-muted)]">
                    /{totalRaces} GPs
                  </span>
                </div>

                <div
                  role="progressbar"
                  aria-label="Progresso da temporada"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={progressPercentage}
                  aria-valuetext={`${completedRaces} de ${totalRaces} GPs (${progressPercentage}%)`}
                >
                  <StageTickRuler
                    completed={completedRaces}
                    total={totalRaces}
                    tickTitles={racesCardMetadata.tickTitles}
                  />
                </div>

                {racesCardMetadata.summaryLine ? (
                  <p
                    title={racesCardMetadata.summaryLine}
                    className="min-w-0 truncate font-mono text-[11px] text-[var(--text-muted)]"
                  >
                    {racesCardMetadata.summaryLine}
                  </p>
                ) : null}

                {resultsPending ? (
                  <p
                    role="status"
                    className="flex items-center gap-1.5 text-[11.5px] text-amber-700 dark:text-amber-400"
                  >
                    <Clock className="size-3 shrink-0 animate-pulse" aria-hidden />
                    <span className="min-w-0">
                      Atualizando: resultados da última corrida ainda não publicados.
                    </span>
                  </p>
                ) : null}
              </div>

              <div
                style={{ borderLeftColor: "#e10600" }}
                className="flex items-baseline justify-between gap-2 rounded-[5px] border border-slate-900/15 border-l-[3px] bg-gradient-to-b from-white to-[#eae3d4] px-3 py-2 shadow-xs font-mono text-[11.5px] text-[var(--text-muted)] dark:border-white/20 dark:from-[#232a38]/95 dark:to-[#0f131b]"
              >
                <span>
                  {completedRaces >= totalRaces && totalRaces > 0
                    ? "Temporada Concluída"
                    : completedRaces === 0
                      ? "Aguardando Início"
                      : `${remainingRaces} ${remainingRaces === 1 ? "restante" : "restantes"}`}
                </span>
                <span className="font-mono text-xl sm:text-2xl font-bold tabular-nums text-[var(--text-headline)]">
                  {progressPercentage}%
                </span>
              </div>
            </div>
            )
          })()}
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
      <div id="acervo-historico" className="scroll-mt-[116px] md:scroll-mt-[124px]">
        <EditorialHistoricalGallery series={editorialSeries} />
      </div>
    </div>
  )
}
