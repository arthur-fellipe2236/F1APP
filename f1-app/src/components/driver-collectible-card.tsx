import { useState } from "react"

import { TeamInline } from "@/components/team-name"
import type { Driver, DriverStanding } from "@/lib/api"
import { driverPhoto, flagFromNationality, formatNationality, teamLogo } from "@/lib/assets"
import { getDriverMonogram } from "@/lib/driver-cards"
import { formatPoints } from "@/lib/format"
import { mediaUrl } from "@/lib/media"
import { cn } from "@/lib/utils"

export interface DriverCollectibleCardProps {
  driver: Driver
  standing?: DriverStanding | null
  teamName?: string | null
  season?: number
  seriesLabel?: string
  className?: string
}

/**
 * Cartão colecionável de piloto no padrão aprovado da Etapa 8A (OP-HOME-CARDS.44.05).
 * Inclui moldura dupla, cabeçalho de edição, foto com integração suave de bordas
 * (ou acabamento especial Foil Crest no fallback de monograma), nome completo sem
 * truncamento, equipe e rodapé 4 colunas (PTS, VIT, PÓD, CORR).
 */
export function DriverCollectibleCard({
  driver,
  standing,
  teamName,
  season,
  seriesLabel = "F1",
  className,
}: DriverCollectibleCardProps) {
  const [broken, setBroken] = useState(false)

  const resolvedTeamName = teamName ?? driver.team_name ?? null
  const logo = resolvedTeamName ? teamLogo(resolvedTeamName, season) : null
  const accentColor = logo?.color || "var(--theme-primary)"

  const driverNumber = driver.permanent_number ?? driver.season_number
  const fiaCode = (driver.code ?? standing?.driver_code)?.trim().toUpperCase() || null
  const position = standing?.position ?? null
  const isLeader = position === 1
  const flagSrc = flagFromNationality(driver.nationality)
  const nationalityLabel = formatNationality(driver.nationality)

  const rawPhoto = driverPhoto(driver.name, season, standing?.headshot_url ?? null)
  const resolvedPhoto =
    rawPhoto && !broken
      ? rawPhoto.startsWith("/drivers/")
        ? rawPhoto
        : (mediaUrl(rawPhoto, 240) ?? rawPhoto)
      : null
  const isWiki = Boolean(resolvedPhoto && resolvedPhoto.includes("wikimedia"))
  const monogram = getDriverMonogram(driver.name, fiaCode)

  const pointsText =
    standing?.points != null && Number.isFinite(standing.points)
      ? formatPoints(standing.points)
      : "—"
  const winsText =
    standing?.wins != null && Number.isFinite(standing.wins) ? String(standing.wins) : "—"
  const podiumsText =
    standing?.podiums != null && Number.isFinite(standing.podiums) ? String(standing.podiums) : "—"
  const racesText =
    standing?.races != null && Number.isFinite(standing.races) ? String(standing.races) : "—"

  const editionStamp = season ? `${seriesLabel.toUpperCase()} · ${season}` : seriesLabel.toUpperCase()

  return (
    <article
      className={cn(
        "group mx-auto flex h-full w-full max-w-[320px] min-w-0 flex-col border border-border/75 bg-card p-1.5 text-card-foreground shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-border sm:max-w-none",
        className,
      )}
    >
      <div
        style={{ borderTopColor: isLeader ? "#f59e0b" : accentColor }}
        className="flex flex-1 flex-col justify-between overflow-hidden border border-border/50 border-t-[3px] bg-card"
      >
        {/* Cabeçalho colecionável */}
        <div className="flex items-center justify-between gap-2 border-b border-border/50 px-3 py-2 font-mono text-[9.5px] font-bold uppercase tracking-[0.08em] text-muted-foreground">
          <span className="truncate">{editionStamp}</span>
          {position != null ? (
            <span
              className={cn(
                "shrink-0 border px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums",
                isLeader
                  ? "border-amber-500/55 bg-amber-500/10 text-amber-600 dark:text-amber-400"
                  : "border-border/70 bg-muted/60 text-foreground",
              )}
            >
              P{position}
            </span>
          ) : null}
        </div>

        {/* Zona do retrato + número + bandeira/código */}
        <div
          style={{
            backgroundImage: `linear-gradient(135deg, color-mix(in srgb, ${accentColor} 20%, transparent) 0%, transparent 66%)`,
          }}
          className="relative flex min-h-[154px] items-end justify-between gap-2 overflow-hidden px-3.5 pt-3"
        >
          <div className="z-10 flex min-w-0 flex-col gap-2 self-start">
            <span
              style={{ color: accentColor }}
              className="font-mono text-4xl font-extrabold leading-none tracking-tight tabular-nums"
            >
              {driverNumber ?? "—"}
            </span>

            {(flagSrc || fiaCode) && (
              <span className="inline-flex w-fit items-center gap-1.5 border border-border/70 bg-muted/70 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.06em] text-foreground">
                {flagSrc ? (
                  <img
                    src={flagSrc}
                    alt={nationalityLabel || ""}
                    title={nationalityLabel || undefined}
                    loading="lazy"
                    className="h-3 w-[18px] shrink-0 rounded-[1px] object-cover"
                  />
                ) : null}
                {fiaCode ? <span>{fiaCode}</span> : null}
              </span>
            )}
          </div>

          {resolvedPhoto ? (
            <div
              style={{
                WebkitMaskImage:
                  "linear-gradient(to top, transparent 0%, #000 12%, #000 94%, transparent 100%), linear-gradient(to right, transparent 0%, #000 10%, #000 94%, transparent 100%)",
                WebkitMaskComposite: "source-in",
                maskImage:
                  "linear-gradient(to top, transparent 0%, #000 12%, #000 94%, transparent 100%), linear-gradient(to right, transparent 0%, #000 10%, #000 94%, transparent 100%)",
                maskComposite: "intersect",
              }}
              className="relative z-10 h-[136px] w-[116px] shrink-0 self-end overflow-hidden"
            >
              <img
                src={resolvedPhoto}
                alt={driver.name}
                loading="lazy"
                onError={() => setBroken(true)}
                style={{
                  filter: `drop-shadow(0 6px 12px color-mix(in srgb, ${accentColor} 20%, transparent))`,
                }}
                className={cn(
                  "size-full object-cover transition-transform duration-300 group-hover:scale-105",
                  isWiki ? "object-center" : "object-top",
                )}
              />
            </div>
          ) : (
            <div
              style={{
                borderColor: `color-mix(in srgb, ${accentColor} 55%, transparent)`,
                backgroundImage: `repeating-linear-gradient(-45deg, color-mix(in srgb, ${accentColor} 10%, transparent) 0px, color-mix(in srgb, ${accentColor} 10%, transparent) 2px, transparent 2px, transparent 8px), radial-gradient(circle at 50% 42%, color-mix(in srgb, ${accentColor} 26%, transparent), transparent 76%)`,
                boxShadow: `inset 0 0 0 3px var(--card), inset 0 0 0 4px color-mix(in srgb, ${accentColor} 38%, transparent)`,
              }}
              className="relative z-10 mb-2 flex h-[116px] w-[100px] shrink-0 flex-col items-center justify-center border bg-muted/35"
              aria-hidden="true"
            >
              <div
                style={{
                  borderColor: `color-mix(in srgb, ${accentColor} 70%, transparent)`,
                  boxShadow: `0 0 16px color-mix(in srgb, ${accentColor} 26%, transparent)`,
                }}
                className="flex size-[60px] items-center justify-center rounded-full border-[1.5px] bg-card/90 font-mono text-lg font-extrabold tracking-wider text-foreground"
              >
                {monogram}
              </div>
              <span
                style={{ color: accentColor }}
                className="mt-1.5 font-mono text-[8px] font-bold uppercase tracking-[0.12em]"
              >
                {driverNumber != null ? `Foil Crest · #${driverNumber}` : "Foil Crest"}
              </span>
            </div>
          )}
        </div>

        {/* Identificação: nome completo + equipe */}
        <div className="flex flex-1 flex-col justify-center gap-1.5 border-t border-border/50 px-3.5 py-3">
          <h3 className="editorial-title-serif text-xl font-normal leading-snug tracking-tight text-foreground break-words">
            {driver.name}
          </h3>
          <div className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
            <span
              style={{ backgroundColor: accentColor }}
              className="size-1.5 shrink-0"
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <TeamInline season={season} name={resolvedTeamName} />
            </div>
          </div>
        </div>

        {/* Rodapé colecionável 4 colunas: PTS | VIT | PÓD | CORR */}
        <div className="grid grid-cols-4 divide-x divide-border/50 border-t border-border/50 bg-muted/35 font-mono">
          <div className="px-2 py-2 text-center">
            <div className="text-[8.5px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
              PTS
            </div>
            <div className="mt-0.5 text-xs font-extrabold tabular-nums text-foreground">
              {pointsText}
            </div>
          </div>
          <div className="px-2 py-2 text-center">
            <div className="text-[8.5px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
              VIT
            </div>
            <div className="mt-0.5 text-xs font-extrabold tabular-nums text-foreground">
              {winsText}
            </div>
          </div>
          <div className="px-2 py-2 text-center">
            <div className="text-[8.5px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
              PÓD
            </div>
            <div className="mt-0.5 text-xs font-extrabold tabular-nums text-foreground">
              {podiumsText}
            </div>
          </div>
          <div className="px-2 py-2 text-center">
            <div className="text-[8.5px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
              CORR
            </div>
            <div className="mt-0.5 text-xs font-extrabold tabular-nums text-foreground">
              {racesText}
            </div>
          </div>
        </div>
      </div>
    </article>
  )
}
