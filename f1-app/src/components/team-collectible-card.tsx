import { useState } from "react"
import { ApexCardShell, resolveTeamEdition } from "@/components/apex-card-shell"
import type { Team } from "@/lib/api"
import {
  displayTeamName,
  engineLogo,
  flagFromCountry,
  formatCountry,
  getTeamEngine,
  getTeamMetadata,
  teamLogo,
} from "@/lib/assets"
import type { SeriesCategory } from "@/lib/series"
import { cn } from "@/lib/utils"

interface TeamCollectibleCardProps {
  team: Team & { color_hex?: string | null }
  season?: number
  series: string
  isChampion?: boolean
}

function teamInitials(name: string): string {
  const words = name.split(/\s+/).filter(Boolean)
  const letters =
    words.length > 1 ? words.map((word) => word[0]).join("") : name.slice(0, 2)
  return letters.toUpperCase().slice(0, 3)
}

function getColorLuminance(hexColor: string): number {
  if (!hexColor) return 0
  const hex = hexColor.replace("#", "")
  if (hex.length !== 6) return 0
  const r = parseInt(hex.slice(0, 2), 16)
  const g = parseInt(hex.slice(2, 4), 16)
  const b = parseInt(hex.slice(4, 6), 16)
  return (r * 299 + g * 587 + b * 114) / 1000
}

function getContrastTextColor(hexColor: string): string {
  return getColorLuminance(hexColor) >= 140 ? "#09090b" : "#ffffff"
}

export function TeamCollectibleCard({
  team,
  season,
  series,
  isChampion = false,
}: TeamCollectibleCardProps) {
  const [logoBroken, setLogoBroken] = useState(false)

  const normalizedSeries: SeriesCategory =
    series.trim().toLowerCase() === "f2"
      ? "f2"
      : series.trim().toLowerCase() === "f3"
        ? "f3"
        : "f1"
  const fullName = displayTeamName(team.name, season, normalizedSeries)
  const logo = teamLogo(team.name, season, normalizedSeries)
  const accentColor = logo?.color || team.color_hex || "#E10600"
  const seriesLabel = series.toUpperCase()
  const headerPeriodLabel = season ? `${seriesLabel} · ${season}` : seriesLabel
  const edition = resolveTeamEdition(fullName, team.name, seriesLabel, accentColor)

  const meta = getTeamMetadata(team.name, season, normalizedSeries)
  const city = meta?.city || team.base_city
  const country = meta?.country || team.base_country
  const flagUrl = flagFromCountry(country)
  const formattedCountry = formatCountry(country)
  const locationText =
    city && country
      ? `${city}, ${formattedCountry}`
      : formattedCountry || "—"

  const engineName = getTeamEngine(team.name, season, team.engine_manufacturer, normalizedSeries)
  const engineSvg = engineLogo(engineName)
  const founded = meta?.founded || team.founded_year
  const foundedText = founded ? String(founded) : "—"

  const isHistoricalTransparent = Boolean(
    logo?.url && (season === 1950 || logo.url.includes("/teams/historical/")),
  )
  const isWhiteMonoLogo = Boolean(
    logo?.url?.includes("logowhite.svg") || logo?.className?.includes("make-black"),
  )
  const isLightLogoBg = Boolean(
    isWhiteMonoLogo &&
      logo?.color &&
      !logo.className?.includes("filter-none") &&
      getColorLuminance(logo.color) >= 155,
  )
  const isDarkLogoBg = logo?.color ? getColorLuminance(logo.color) <= 40 : false
  const isLightAccent = getColorLuminance(accentColor) >= 170

  return (
    <ApexCardShell
      edition={edition.key}
      bezelGradient={edition.bezelGradient}
      accentColor={accentColor}
      isChampion={isChampion}
      dataEdition={edition.key}
      className="h-full"
      innerClassName="flex h-full flex-col justify-between gap-3 p-3.5 sm:p-4"
    >
      {/* Top Edition & Series Strip */}
      <div className="flex items-center justify-between gap-2">
        <span
          className="inline-flex min-w-0 items-center gap-1.5 rounded-full border border-border/60 bg-background/85 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-foreground/85 backdrop-blur-xs"
          style={{
            borderColor: isLightAccent ? undefined : `${accentColor}45`,
          }}
        >
          <span
            className="size-1.5 shrink-0 rounded-full"
            style={{ backgroundColor: accentColor }}
            aria-hidden="true"
          />
          <span className="truncate">{edition.label}</span>
        </span>
        <span className="shrink-0 rounded-md border border-border/60 bg-background/80 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
          {headerPeriodLabel}
        </span>
      </div>

      {/* Center Logo Stage */}
      <div className="relative flex h-28 items-center justify-center rounded-xl border border-border/40 bg-background/55 px-4 py-3 backdrop-blur-[2px] dark:bg-zinc-950/45">
        <div
          className="pointer-events-none absolute inset-0 rounded-xl opacity-20"
          style={{
            background: `radial-gradient(circle at 50% 50%, ${accentColor}55 0%, transparent 70%)`,
          }}
          aria-hidden="true"
        />

        {!logo || logoBroken || !logo.url ? (
          <div
            className="relative z-10 flex h-16 w-16 items-center justify-center rounded-xl border border-white/25 px-2 font-serif text-xl font-bold tracking-tight shadow-md"
            style={{
              backgroundColor: accentColor,
              color: getContrastTextColor(accentColor),
            }}
            aria-label={fullName}
          >
            {teamInitials(fullName)}
          </div>
        ) : isHistoricalTransparent ? (
          (() => {
            const isSizedMercedes =
              logo.url === "/teams/historical/2020_2025_mercedes.png" ||
              logo.url === "/teams/historical/2026_mercedes.png"
            return (
              <div
                className={cn(
                  "relative z-10 flex w-full max-w-[160px] items-center justify-center bg-transparent border-0 shadow-none ring-0 p-0",
                  isSizedMercedes ? "h-24" : "h-20",
                )}
              >
                <img
                  src={logo.url}
                  alt={fullName}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  onError={() => setLogoBroken(true)}
                  className={cn(
                    "max-h-full max-w-full object-contain filter-none drop-shadow-[0_2px_6px_rgba(0,0,0,0.22)]",
                    isSizedMercedes && logo.className,
                  )}
                />
              </div>
            )
          })()
        ) : (
          <div
            className={cn(
              "relative z-10 flex h-16 w-24 items-center justify-center rounded-xl border border-border/50 p-2.5 shadow-sm transition-transform duration-300 group-hover:scale-105",
              isDarkLogoBg && "ring-1 ring-white/20 dark:border-white/25",
              !logo.color &&
                (isWhiteMonoLogo
                  ? "bg-zinc-900 border-white/20"
                  : "bg-white dark:bg-zinc-900 border-border/70"),
            )}
            style={logo.color ? { backgroundColor: logo.color } : undefined}
          >
            <img
              src={logo.url}
              alt={fullName}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setLogoBroken(true)}
              className={cn(
                "max-h-full max-w-full object-contain drop-shadow-xs",
                isLightLogoBg && "brightness-0",
                logo.className,
              )}
            />
          </div>
        )}
      </div>

      {/* Team Nameplate */}
      <div className="min-w-0 space-y-1 border-b border-border/50 pb-2.5">
        <div
          className="h-0.5 w-10 rounded-full"
          style={{ backgroundColor: accentColor }}
          aria-hidden="true"
        />
        <h3 className="font-serif text-base font-bold leading-snug tracking-tight text-foreground break-words sm:text-[17px]">
          {fullName}
        </h3>
      </div>

      {/* Metadata Specs */}
      <dl className="grid grid-cols-1 gap-2 text-xs">
        <div className="flex items-center justify-between gap-2">
          <dt className="shrink-0 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
            Sede
          </dt>
          <dd className="flex min-w-0 items-center justify-end gap-1.5 font-medium text-foreground">
            {flagUrl && (
              <img
                src={flagUrl}
                alt=""
                aria-hidden="true"
                loading="lazy"
                className="h-3.5 w-5 shrink-0 rounded-[2px] object-cover shadow-2xs"
              />
            )}
            <span className="truncate text-right" title={locationText}>
              {locationText}
            </span>
          </dd>
        </div>

        <div className="flex items-center justify-between gap-2">
          <dt className="shrink-0 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
            Motor
          </dt>
          <dd className="flex min-w-0 items-center justify-end gap-1.5 font-medium text-foreground">
            {engineSvg ? (
              <span className="flex size-5 shrink-0 items-center justify-center rounded border border-border/60 bg-white/90 p-0.5 dark:border-white/20 dark:bg-zinc-900">
                <img
                  src={engineSvg}
                  alt=""
                  aria-hidden="true"
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="max-h-full max-w-full object-contain"
                />
              </span>
            ) : (
              <span
                className="size-1.5 shrink-0 rounded-full bg-muted-foreground/50"
                aria-hidden="true"
              />
            )}
            <span className="truncate text-right" title={engineName}>
              {engineName}
            </span>
          </dd>
        </div>

        <div className="flex items-center justify-between gap-2">
          <dt className="shrink-0 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
            Fundação
          </dt>
          <dd className="font-mono font-semibold tabular-nums text-foreground">
            {foundedText}
          </dd>
        </div>
      </dl>
    </ApexCardShell>
  )
}
