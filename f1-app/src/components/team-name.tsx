import { useState } from "react"
import { teamLogo, displayTeamName } from "@/lib/assets"
import type { SeriesCategory } from "@/lib/series"
import { cn } from "@/lib/utils"

function initials(name: string): string {
  const words = name.split(/\s+/).filter(Boolean)
  const letters =
    words.length > 1 ? words.map((w) => w[0]).join("") : name.slice(0, 2)
  return letters.toUpperCase().slice(0, 3)
}

function getLuminance(hexColor: string): number {
  if (!hexColor) return 0
  const hex = hexColor.replace("#", "")
  if (hex.length !== 6) return 0
  const r = parseInt(hex.substr(0, 2), 16)
  const g = parseInt(hex.substr(2, 2), 16)
  const b = parseInt(hex.substr(4, 2), 16)
  return (r * 299 + g * 587 + b * 114) / 1000
}

function getContrastColor(hexColor: string) {
  return getLuminance(hexColor) >= 140 ? "#000000" : "#ffffff"
}

interface TeamLogoSlotProps {
  name: string
  season?: number
  series?: SeriesCategory | string
  hoverScale?: boolean
  initialsLimit?: number
  initialsClassName?: string
}

function TeamLogoSlot({
  name,
  season,
  series = "f1",
  hoverScale = false,
  initialsLimit,
  initialsClassName = "text-[10px]",
}: TeamLogoSlotProps) {
  const [broken, setBroken] = useState(false)
  const logo = teamLogo(name, season, series)
  const hoverClass = hoverScale ? "transition-transform duration-300 group-hover:scale-105" : "transition-all"

  if (!logo || broken || !logo.url) {
    const bgColor = logo?.color || "var(--secondary)"
    const textColor = logo?.color ? getContrastColor(logo.color) : "var(--secondary-foreground)"
    const label = initialsLimit ? initials(name).slice(0, initialsLimit) : initials(name)

    return (
      <span
        className={cn(
          "flex h-10 w-10 shrink-0 items-center justify-center rounded-md px-1 font-bold shadow-xs border border-border/40",
          initialsClassName,
          hoverClass
        )}
        style={{ backgroundColor: bgColor, color: textColor }}
      >
        {label}
      </span>
    )
  }

  const isHistoricalTransparent = season === 1950 || logo.url.includes("/teams/historical/")
  if (isHistoricalTransparent) {
    return (
      <span
        className={cn(
          "flex h-10 w-10 shrink-0 items-center justify-center bg-transparent border-0 shadow-none ring-0",
          hoverClass
        )}
      >
        <img
          src={logo.url}
          alt=""
          aria-hidden
          loading="lazy"
          onError={() => setBroken(true)}
          className={cn("h-full w-full object-contain filter-none", logo.className || "p-0.5")}
        />
      </span>
    )
  }

  const isWhiteMonoLogo = logo.url.includes("logowhite.svg") || logo.className?.includes("make-black")
  const isLightBg =
    isWhiteMonoLogo && logo.color && !logo.className?.includes("filter-none")
      ? getLuminance(logo.color) >= 155
      : false
  const isDarkBg = logo.color ? getLuminance(logo.color) <= 40 : false
  const isHistorical = !logo.color

  return (
    <span
      className={cn(
        "flex h-10 w-10 shrink-0 items-center justify-center rounded-md p-1 shadow-xs border border-border/50",
        hoverClass,
        isDarkBg && "ring-1 ring-white/20 dark:border-white/25",
        isHistorical ? "bg-white text-zinc-900 border-border/70" : !logo.color && "bg-white dark:bg-zinc-800"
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
  )
}

export function TeamInline({
  name,
  season,
  series = "f1",
}: {
  name: string | null
  season?: number
  series?: SeriesCategory | string
}) {
  if (!name) return <span>—</span>

  return (
    <span className="flex min-w-0 max-w-full items-center gap-2 py-1">
      <TeamLogoSlot name={name} season={season} series={series} initialsLimit={3} initialsClassName="text-[10px]" />
      <span className="min-w-0 whitespace-normal break-words leading-tight">{displayTeamName(name, season, series)}</span>
    </span>
  )
}

export function TeamName({
  name,
  season,
  series = "f1",
}: {
  name: string
  season?: number
  series?: SeriesCategory | string
}) {
  return (
    <span className="flex min-w-0 max-w-full items-center gap-3 min-h-10 py-1 group">
      <TeamLogoSlot name={name} season={season} series={series} hoverScale initialsClassName="text-[11px]" />
      <span className="min-w-0 whitespace-normal break-words leading-tight font-medium text-foreground">
        {displayTeamName(name, season, series)}
      </span>
    </span>
  )
}
