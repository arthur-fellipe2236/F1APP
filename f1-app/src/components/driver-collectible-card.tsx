import { useState } from "react"

import { ApexCardShell, resolveTeamEdition } from "@/components/apex-card-shell"
import { TeamInline } from "@/components/team-name"
import type { Driver, DriverStanding } from "@/lib/api"
import { driverPhoto, flagFromNationality, formatNationality, teamLogo } from "@/lib/assets"
import type { SeriesCategory } from "@/lib/series"
import { getDriverMonogram } from "@/lib/driver-cards"
import { mediaUrl } from "@/lib/media"
import { resolveDriverCardNumber } from "@/lib/driver-card-overrides"
import { cn } from "@/lib/utils"

export interface DriverCollectibleCardProps {
  driver: Driver
  standing?: DriverStanding | null
  teamName?: string | null
  season?: number
  seriesLabel?: string
  isChampion?: boolean
  className?: string
}

/**
 * Cartão colecionável de piloto no padrão Apex Edition V6 (OP-HOME-CARDS.61).
 * Moldura metálica com rebites, fundo exclusivo por identidade de equipe,
 * retrato uniforme de busto (ou Foil Crest no fallback), placa metálica e zero estatísticas/posições.
 */
const CUTOUT_PROTOTYPE_2025: Record<string, string> = {
  "charles leclerc": "/drivers/cutouts/charles_leclerc_cutout.png",
  "george russell": "/drivers/cutouts/george_russell_cutout.png",
  "lando norris": "/drivers/cutouts/lando_norris_cutout.png",
  "pierre gasly": "/drivers/cutouts/pierre_gasly_cutout.png",
  "jack doohan": "/drivers/cutouts/jack_doohan_cutout.png",
  "franco colapinto": "/drivers/cutouts/franco_colapinto_cutout.png",
  "fernando alonso": "/drivers/cutouts/fernando_alonso_cutout.png",
  "lance stroll": "/drivers/cutouts/lance_stroll_cutout.png",
  "lewis hamilton": "/drivers/cutouts/lewis_hamilton_cutout.png",
  "esteban ocon": "/drivers/cutouts/esteban_ocon_cutout.png",
  "oliver bearman": "/drivers/cutouts/oliver_bearman_cutout.png",
  "nico hulkenberg": "/drivers/cutouts/nico_hulkenberg_cutout.png",
  "gabriel bortoleto": "/drivers/cutouts/gabriel_bortoleto_cutout.png",
  "oscar piastri": "/drivers/cutouts/oscar_piastri_cutout.png",
  "andrea kimi antonelli": "/drivers/cutouts/andrea_kimi_antonelli_cutout.png",
  "liam lawson": "/drivers/cutouts/liam_lawson_cutout.png",
  "yuki tsunoda": "/drivers/cutouts/yuki_tsunoda_cutout.png",
  "max verstappen": "/drivers/cutouts/max_verstappen_cutout.png",
  "isack hadjar": "/drivers/cutouts/isack_hadjar_cutout.png",
  "alexander albon": "/drivers/cutouts/alexander_albon_cutout.png",
  "carlos sainz": "/drivers/cutouts/carlos_sainz_cutout.png",
}

export function DriverCollectibleCard({
  driver,
  standing,
  teamName,
  season,
  seriesLabel = "F1",
  isChampion = false,
  className,
}: DriverCollectibleCardProps) {
  const [broken, setBroken] = useState(false)

  const normalizedSeries: SeriesCategory =
    seriesLabel.trim().toLowerCase() === "f2"
      ? "f2"
      : seriesLabel.trim().toLowerCase() === "f3"
        ? "f3"
        : "f1"
  const resolvedTeamName = teamName ?? driver.team_name ?? null
  const logo = resolvedTeamName ? teamLogo(resolvedTeamName, season, normalizedSeries) : null
  const accentColor = logo?.color || "var(--theme-primary)"

  const prototypeCutout =
    season === 2025 && normalizedSeries === "f1"
      ? (CUTOUT_PROTOTYPE_2025[driver.name.trim().toLowerCase()] ?? null)
      : null

  const rawPhoto =
    prototypeCutout ??
    driverPhoto(
      driver.name,
      season,
      driver.headshot_url ?? standing?.headshot_url ?? null,
      normalizedSeries,
    )
  const resolvedPhoto =
    rawPhoto && !broken
      ? rawPhoto.startsWith("/drivers/")
        ? rawPhoto
        : (mediaUrl(rawPhoto, 960) ?? rawPhoto)
      : null
  const isPrototypeCutout = Boolean(prototypeCutout && resolvedPhoto === prototypeCutout)
  const driverNumber = resolveDriverCardNumber(
    driver.name,
    season,
    normalizedSeries,
    driver.permanent_number,
    driver.season_number,
  )
  const fiaCode = (driver.code ?? standing?.driver_code)?.trim().toUpperCase() || null
  const flagSrc = flagFromNationality(driver.nationality)
  const nationalityLabel = formatNationality(driver.nationality)
  const isWiki = Boolean(resolvedPhoto && resolvedPhoto.includes("wikimedia"))
  const isTall2026Cutout = Boolean(
    resolvedPhoto &&
      (resolvedPhoto.includes("/common/f1/2026/") ||
        resolvedPhoto.includes("/common/f2/") ||
        resolvedPhoto.includes("/common/f3/") ||
        driver.name.toLowerCase().includes("antonelli")),
  )
  const monogram = getDriverMonogram(driver.name, fiaCode)
  const edition = resolveTeamEdition(driver.name, resolvedTeamName, seriesLabel, accentColor)

  return (
    <article
      className={cn(
        "group mx-auto flex h-full w-full max-w-[300px] min-w-0 flex-col transition-transform duration-200 hover:-translate-y-1 sm:max-w-none",
        className,
      )}
    >
      <ApexCardShell
        edition={edition.key}
        bezelGradient={edition.bezelGradient}
        accentColor={accentColor}
        isChampion={isChampion}
        dataEdition={edition.key}
        className="flex-1 p-[9px]"
      >
        {/* Cabeçalho colecionável (sem posição ou estatísticas) */}
        <div className="relative z-[4] flex items-center justify-between gap-2 px-3 pt-2.5 pb-1 font-mono">
          <div className="flex min-w-0 items-center gap-1.5">
            <span
              style={{
                borderColor: `color-mix(in srgb, ${accentColor} 68%, transparent)`,
                backgroundColor: `color-mix(in srgb, ${accentColor} 18%, transparent)`,
              }}
              className="shrink-0 rounded-[3px] border bg-white/90 px-1.5 py-0.5 text-xs font-extrabold tabular-nums text-slate-900 dark:bg-black/60 dark:text-white"
            >
              #{driverNumber ?? "—"}
            </span>
            <span className="truncate text-[8px] font-extrabold uppercase tracking-[0.11em] text-slate-600 dark:text-slate-300/80">
              {edition.label}
            </span>
          </div>

          {(flagSrc || fiaCode) && (
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-[3px] border border-slate-900/15 bg-white/85 px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.06em] text-slate-900 dark:border-white/20 dark:bg-black/55 dark:text-slate-50">
              {flagSrc ? (
                <img
                  src={flagSrc}
                  alt={nationalityLabel || ""}
                  title={nationalityLabel || undefined}
                  loading="lazy"
                  className="h-2.5 w-[15px] shrink-0 rounded-[1px] object-cover"
                />
              ) : null}
              {fiaCode ? <span>{fiaCode}</span> : null}
            </span>
          )}
        </div>

        {/* Retrato em busto uniforme ou Foil Crest */}
        <div className="relative z-[3] flex min-h-[228px] flex-1 items-end justify-center overflow-hidden pt-2">
          {resolvedPhoto ? (
            <div
              style={{
                WebkitMaskImage: "linear-gradient(to top, transparent 0%, #000 13%, #000 100%)",
                maskImage: "linear-gradient(to top, transparent 0%, #000 13%, #000 100%)",
              }}
              className="relative flex h-[228px] w-full items-end justify-center overflow-hidden"
            >
              <img
                src={resolvedPhoto}
                alt={driver.name}
                loading="lazy"
                onError={() => setBroken(true)}
                style={{
                  filter: isPrototypeCutout
                    ? `drop-shadow(0 12px 24px color-mix(in srgb, ${accentColor} 38%, rgba(0,0,0,0.72)))`
                    : `drop-shadow(0 10px 20px color-mix(in srgb, ${accentColor} 32%, rgba(0,0,0,0.65)))`,
                }}
                className={cn(
                  "h-full max-h-full w-auto max-w-full transition-transform duration-300",
                  isTall2026Cutout
                    ? "origin-top translate-y-[4px] scale-[2.55] object-contain object-top"
                    : isPrototypeCutout
                      ? "origin-bottom scale-[1.04] object-contain object-bottom"
                      : isWiki
                        ? "object-cover object-top"
                        : "origin-bottom scale-[1.02] object-contain object-bottom",
                )}
              />
            </div>
          ) : (
            <div
              style={{
                borderColor: `color-mix(in srgb, ${accentColor} 55%, transparent)`,
                backgroundImage: `repeating-linear-gradient(-45deg, color-mix(in srgb, ${accentColor} 10%, transparent) 0px, color-mix(in srgb, ${accentColor} 10%, transparent) 2px, transparent 2px, transparent 8px), radial-gradient(circle at 50% 42%, color-mix(in srgb, ${accentColor} 26%, transparent), transparent 76%)`,
              }}
              className="relative z-[3] mb-4 flex h-[146px] w-[124px] flex-col items-center justify-center rounded-md border bg-white/75 shadow-inner dark:bg-black/45"
              aria-hidden="true"
            >
              <div
                style={{
                  borderColor: `color-mix(in srgb, ${accentColor} 70%, transparent)`,
                  boxShadow: `0 0 18px color-mix(in srgb, ${accentColor} 28%, transparent)`,
                }}
                className="flex size-[68px] items-center justify-center rounded-full border-[1.5px] bg-card/95 font-mono text-xl font-extrabold tracking-wider text-foreground"
              >
                {monogram}
              </div>
              <span
                style={{ color: accentColor }}
                className="mt-2 font-mono text-[8.5px] font-bold uppercase tracking-[0.12em]"
              >
                {driverNumber != null ? `Foil Crest · #${driverNumber}` : "Foil Crest"}
              </span>
            </div>
          )}
        </div>

        {/* Placa metálica inferior: nome completo + equipe */}
        <div
          style={{ borderLeftColor: accentColor }}
          className="relative z-[4] mx-2 mb-2 rounded-[5px] border border-slate-900/15 border-l-[3px] bg-gradient-to-b from-white to-[#eae3d4] px-3 py-2.5 shadow-[inset_0_1px_0_#ffffff,0_4px_10px_rgba(15,23,42,0.12)] dark:border-white/20 dark:from-[#232a38]/95 dark:to-[#0f131b] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_6px_14px_rgba(0,0,0,0.48)]"
        >
          <h3 className="editorial-title-serif text-[21px] font-normal leading-[1.08] tracking-tight text-slate-900 dark:text-slate-50 break-words">
            {driver.name}
          </h3>
          <div className="mt-1.5 flex min-w-0 items-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300/85">
            <span
              style={{ backgroundColor: accentColor }}
              className="size-[7px] shrink-0"
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <TeamInline season={season} series={normalizedSeries} name={resolvedTeamName} />
            </div>
          </div>
        </div>
      </ApexCardShell>
    </article>
  )
}
