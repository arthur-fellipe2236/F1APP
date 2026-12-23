import { useState } from "react"

import { TeamInline } from "@/components/team-name"
import type { Driver, DriverStanding } from "@/lib/api"
import { driverPhoto, flagFromNationality, formatNationality, teamLogo } from "@/lib/assets"
import { getDriverMonogram } from "@/lib/driver-cards"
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

type TeamEditionKey = "mercedes" | "redbull" | "mclaren" | "ferrari" | "audi" | "generic"

interface TeamEditionConfig {
  key: TeamEditionKey
  label: string
  bezelGradient: string
}

function resolveTeamEdition(
  driverName: string,
  teamName: string | null,
  seriesLabel: string,
  accentColor: string,
): TeamEditionConfig {
  const normalizedTeam = (teamName ?? "").toLowerCase()
  const normalizedDriver = driverName.toLowerCase()

  if (normalizedTeam.includes("mercedes") || normalizedDriver.includes("antonelli")) {
    return {
      key: "mercedes",
      label: "Silver Arrows",
      bezelGradient: "linear-gradient(135deg, #faeaab 0%, #9b7320 32%, #f1d882 64%, #5e440f 100%)",
    }
  }
  if (
    (normalizedTeam.includes("red bull") && !normalizedTeam.includes("racing bulls")) ||
    normalizedDriver.includes("verstappen")
  ) {
    return {
      key: "redbull",
      label: "Bull & Sun",
      bezelGradient: "linear-gradient(138deg, #86ace8 0%, #1c283d 38%, #4776c2 72%, #0c121d 100%)",
    }
  }
  if (normalizedTeam.includes("mclaren") || normalizedDriver.includes("norris")) {
    return {
      key: "mclaren",
      label: "Papaya Speed",
      bezelGradient: "linear-gradient(142deg, #ffb866 0%, #8f4100 42%, #ff8000 76%, #491e00 100%)",
    }
  }
  if (normalizedTeam.includes("ferrari") || normalizedDriver.includes("hamilton")) {
    return {
      key: "ferrari",
      label: "Rosso Corsa",
      bezelGradient:
        "linear-gradient(138deg, #ff6961 0%, #780000 36%, #e0ba4c 52%, #8c0000 72%, #380000 100%)",
    }
  }
  if (
    normalizedTeam.includes("audi") ||
    normalizedTeam.includes("sauber") ||
    normalizedDriver.includes("bortoleto")
  ) {
    return {
      key: "audi",
      label: "Vorsprung",
      bezelGradient: "linear-gradient(138deg, #e2e8f0 0%, #334155 38%, #f50537 72%, #1a2232 100%)",
    }
  }

  return {
    key: "generic",
    label: seriesLabel.toUpperCase(),
    bezelGradient: `linear-gradient(138deg, color-mix(in srgb, ${accentColor} 60%, #ffffff) 0%, #1e293b 38%, ${accentColor} 72%, #0f172a 100%)`,
  }
}

function TeamBackgroundArtwork({
  edition,
  accentColor,
}: {
  edition: TeamEditionKey
  accentColor: string
}) {
  if (edition === "mercedes") {
    return (
      <svg
        className="pointer-events-none absolute inset-0 z-[1] size-full"
        viewBox="0 0 300 420"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M-25 290 C45 250, 95 140, 320 92"
          stroke="#00D2BE"
          strokeOpacity="0.52"
          strokeWidth="10"
        />
        <path
          d="M-25 308 C55 268, 108 158, 320 112"
          stroke="#00D2BE"
          strokeOpacity="0.45"
          strokeWidth="2.5"
        />
        <path
          d="M-25 322 C65 282, 120 172, 320 128"
          stroke="#e2e8f0"
          strokeOpacity="0.32"
          strokeWidth="1.2"
        />
        <circle cx="150" cy="186" r="96" stroke="#00D2BE" strokeOpacity="0.28" strokeWidth="1.4" />
        <circle
          cx="150"
          cy="186"
          r="118"
          stroke="#e2e8f0"
          strokeOpacity="0.18"
          strokeWidth="1"
          strokeDasharray="4 6"
        />
        <path
          d="M150 90 L150 186 M150 186 L67 234 M150 186 L233 234"
          stroke="#e2e8f0"
          strokeOpacity="0.22"
          strokeWidth="1.5"
        />
        <g fill="#00D2BE" fillOpacity="0.26">
          <polygon points="18,64 38,64 26,76 6,76" />
          <polygon points="44,64 64,64 52,76 32,76" />
          <polygon points="70,64 90,64 78,76 58,76" />
        </g>
        <g fill="#e2e8f0" fillOpacity="0.24">
          <polygon points="212,318 232,318 244,306 224,306" />
          <polygon points="238,318 258,318 270,306 250,306" />
          <polygon points="264,318 284,318 296,306 276,306" />
        </g>
      </svg>
    )
  }

  if (edition === "redbull") {
    return (
      <svg
        className="pointer-events-none absolute inset-0 z-[1] size-full"
        viewBox="0 0 300 420"
        fill="none"
        aria-hidden="true"
      >
        <circle cx="150" cy="182" r="84" fill="#FCD700" fillOpacity="0.1" />
        <circle cx="150" cy="182" r="84" stroke="#FCD700" strokeOpacity="0.48" strokeWidth="2" />
        <circle
          cx="150"
          cy="182"
          r="108"
          stroke="#E10600"
          strokeOpacity="0.34"
          strokeWidth="1.5"
          strokeDasharray="10 5"
        />
        <polygon points="-20,315 110,315 320,85 265,85" fill="#E10600" fillOpacity="0.16" />
        <path d="M-15 305 L295 95" stroke="#E10600" strokeOpacity="0.65" strokeWidth="3.5" />
        <path d="M-15 322 L308 104" stroke="#FCD700" strokeOpacity="0.55" strokeWidth="2" />
        <path
          d="M44 148 C78 122, 110 132, 134 152"
          stroke="#FCD700"
          strokeOpacity="0.45"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M256 148 C222 122, 190 132, 166 152"
          stroke="#FCD700"
          strokeOpacity="0.45"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M16 184 L40 184 M16 196 L32 196 M260 184 L284 184 M268 196 L284 196"
          stroke="#86ace8"
          strokeOpacity="0.55"
          strokeWidth="1.6"
        />
      </svg>
    )
  }

  if (edition === "mclaren") {
    return (
      <svg
        className="pointer-events-none absolute inset-0 z-[1] size-full"
        viewBox="0 0 300 420"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M24 272 C95 162, 192 106, 288 120 C216 138, 154 188, 108 265 Z"
          fill="#FF8000"
          fillOpacity="0.18"
        />
        <path
          d="M18 282 C96 156, 196 98, 294 114"
          stroke="#FF8000"
          strokeOpacity="0.72"
          strokeWidth="3.5"
        />
        <path
          d="M36 296 C112 174, 206 118, 298 132"
          stroke="#ffb866"
          strokeOpacity="0.45"
          strokeWidth="1.6"
          strokeDasharray="9 5"
        />
        <polygon points="0,335 165,335 0,210" fill="#FF8000" fillOpacity="0.14" />
        <polygon points="215,58 300,58 300,136" fill="#FF8000" fillOpacity="0.16" />
        <polygon points="18,124 44,104 62,104 36,124" fill="#FF8000" fillOpacity="0.42" />
        <polygon points="48,124 74,104 92,104 66,124" fill="#ffffff" fillOpacity="0.22" />
        <polygon points="218,312 244,292 262,292 236,312" fill="#FF8000" fillOpacity="0.42" />
      </svg>
    )
  }

  if (edition === "ferrari") {
    return (
      <svg
        className="pointer-events-none absolute inset-0 z-[1] size-full"
        viewBox="0 0 300 420"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M62 82 L238 82 L238 202 C238 258, 150 296, 150 296 C150 296, 62 258, 62 202 Z"
          fill="#FFF200"
          fillOpacity="0.06"
          stroke="#e0ba4c"
          strokeOpacity="0.42"
          strokeWidth="1.6"
        />
        <path
          d="M72 92 L228 92 L228 198 C228 246, 150 282, 150 282 C150 282, 72 246, 72 198 Z"
          stroke="#DC0000"
          strokeOpacity="0.45"
          strokeWidth="1.2"
        />
        <rect x="62" y="75" width="58.6" height="4" fill="#008C45" fillOpacity="0.88" />
        <rect x="120.6" y="75" width="58.8" height="4" fill="#F4F5F0" fillOpacity="0.92" />
        <rect x="179.4" y="75" width="58.6" height="4" fill="#CD212A" fillOpacity="0.88" />
        <path
          d="M16 146 L42 134 M16 160 L42 148 M16 174 L42 162"
          stroke="#e0ba4c"
          strokeOpacity="0.45"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M284 146 L258 134 M284 160 L258 148 M284 174 L258 162"
          stroke="#e0ba4c"
          strokeOpacity="0.45"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path d="M16 318 L284 318" stroke="#e0ba4c" strokeOpacity="0.45" strokeWidth="1.5" />
      </svg>
    )
  }

  if (edition === "audi") {
    return (
      <svg
        className="pointer-events-none absolute inset-0 z-[1] size-full"
        viewBox="0 0 300 420"
        fill="none"
        aria-hidden="true"
      >
        <circle cx="96" cy="186" r="28" stroke="#cbd5e1" strokeOpacity="0.34" strokeWidth="2.2" />
        <circle cx="132" cy="186" r="28" stroke="#cbd5e1" strokeOpacity="0.34" strokeWidth="2.2" />
        <circle cx="168" cy="186" r="28" stroke="#cbd5e1" strokeOpacity="0.34" strokeWidth="2.2" />
        <circle cx="204" cy="186" r="28" stroke="#F50537" strokeOpacity="0.52" strokeWidth="2.2" />
        <polygon points="16,310 56,310 78,274 38,274" fill="#F50537" fillOpacity="0.38" />
        <polygon points="64,310 88,310 110,274 86,274" fill="#cbd5e1" fillOpacity="0.2" />
        <polygon points="214,104 252,104 274,68 236,68" fill="#F50537" fillOpacity="0.34" />
        <path
          d="M0 186 L62 186 M238 186 L300 186 M150 56 L150 118"
          stroke="#F50537"
          strokeOpacity="0.48"
          strokeWidth="1.5"
        />
        <path d="M18 320 L282 100" stroke="#cbd5e1" strokeOpacity="0.16" strokeWidth="1" />
      </svg>
    )
  }

  return (
    <svg
      className="pointer-events-none absolute inset-0 z-[1] size-full"
      viewBox="0 0 300 420"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="150" cy="186" r="92" stroke={accentColor} strokeOpacity="0.32" strokeWidth="1.5" />
      <circle
        cx="150"
        cy="186"
        r="122"
        stroke={accentColor}
        strokeOpacity="0.2"
        strokeWidth="1"
        strokeDasharray="6 5"
      />
      <path
        d="M-15 292 C68 210, 140 120, 315 110"
        stroke={accentColor}
        strokeOpacity="0.45"
        strokeWidth="2.5"
      />
      <path
        d="M16 146 L48 146 M252 146 L284 146 M16 254 L42 254 M258 254 L284 254"
        stroke={accentColor}
        strokeOpacity="0.35"
        strokeWidth="1.2"
      />
    </svg>
  )
}

function getInnerSurfaceClass(edition: TeamEditionKey): string {
  switch (edition) {
    case "mercedes":
      return "bg-[radial-gradient(ellipse_at_50%_42%,rgba(0,210,190,0.25)_0%,rgba(203,213,225,0.45)_52%,#e8edf2_92%)] dark:bg-[radial-gradient(ellipse_at_50%_42%,rgba(0,210,190,0.36)_0%,rgba(180,196,210,0.14)_42%,#070b10_88%)]"
    case "redbull":
      return "bg-[#e4ebf6] bg-[radial-gradient(ellipse_at_50%_38%,rgba(252,215,0,0.22)_0%,rgba(54,113,198,0.24)_40%,transparent_72%)] dark:bg-[#081022] dark:bg-[radial-gradient(ellipse_at_50%_38%,rgba(252,215,0,0.24)_0%,rgba(54,113,198,0.34)_36%,transparent_72%)]"
    case "mclaren":
      return "bg-[#f8f0e4] bg-[radial-gradient(ellipse_at_52%_40%,rgba(255,128,0,0.28)_0%,transparent_70%)] dark:bg-[#101217] dark:bg-[radial-gradient(ellipse_at_52%_40%,rgba(255,128,0,0.44)_0%,rgba(255,128,0,0.14)_44%,transparent_72%)]"
    case "ferrari":
      return "bg-[radial-gradient(ellipse_at_50%_40%,rgba(220,0,0,0.28)_0%,rgba(224,186,76,0.12)_52%,#f8ecec_90%)] dark:bg-[radial-gradient(ellipse_at_50%_40%,rgba(220,0,0,0.56)_0%,rgba(140,0,0,0.36)_46%,#0d0507_90%)]"
    case "audi":
      return "bg-[radial-gradient(ellipse_at_50%_40%,rgba(245,5,55,0.18)_0%,rgba(203,213,225,0.35)_50%,#eef0f4_90%)] dark:bg-[radial-gradient(ellipse_at_50%_40%,rgba(245,5,55,0.32)_0%,rgba(148,163,184,0.16)_44%,#0b0e14_88%)]"
    default:
      return "bg-muted/40 dark:bg-[#0a0f17]"
  }
}

/**
 * Cartão colecionável de piloto no padrão Apex Edition V6 (OP-HOME-CARDS.61).
 * Moldura metálica com rebites, fundo exclusivo por identidade de equipe,
 * retrato uniforme de busto (ou Foil Crest no fallback), placa metálica e zero estatísticas/posições.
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
  const flagSrc = flagFromNationality(driver.nationality)
  const nationalityLabel = formatNationality(driver.nationality)

  const rawPhoto = driverPhoto(
    driver.name,
    season,
    driver.headshot_url ?? standing?.headshot_url ?? null,
  )
  const resolvedPhoto =
    rawPhoto && !broken
      ? rawPhoto.startsWith("/drivers/")
        ? rawPhoto
        : (mediaUrl(rawPhoto, 960) ?? rawPhoto)
      : null
  const isWiki = Boolean(resolvedPhoto && resolvedPhoto.includes("wikimedia"))
  const isTall2026Cutout = Boolean(
    resolvedPhoto &&
      (resolvedPhoto.includes("/common/f1/2026/") || driver.name.toLowerCase().includes("antonelli")),
  )
  const monogram = getDriverMonogram(driver.name, fiaCode)
  const edition = resolveTeamEdition(driver.name, resolvedTeamName, seriesLabel, accentColor)

  return (
    <article
      data-edition={edition.key}
      style={{
        background: edition.bezelGradient,
        boxShadow:
          "0 20px 38px -16px rgba(0,0,0,0.65), 0 2px 6px rgba(0,0,0,0.28), inset 0 1.5px 0 rgba(255,255,255,0.62), inset 0 -2px 0 rgba(0,0,0,0.45)",
      }}
      className={cn(
        "group relative mx-auto flex h-full w-full max-w-[300px] min-w-0 flex-col rounded-[12px] p-[9px] transition-transform duration-200 hover:-translate-y-1 sm:max-w-none",
        className,
      )}
    >
      {/* Rebites metálicos */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-[4px] left-[4px] z-[8] size-[5px] rounded-full bg-[radial-gradient(circle_at_30%_30%,rgba(255,255,255,0.9),rgba(0,0,0,0.6))] opacity-75"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-[4px] right-[4px] z-[8] size-[5px] rounded-full bg-[radial-gradient(circle_at_30%_30%,rgba(255,255,255,0.9),rgba(0,0,0,0.6))] opacity-75"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-[4px] left-[4px] z-[8] size-[5px] rounded-full bg-[radial-gradient(circle_at_30%_30%,rgba(255,255,255,0.9),rgba(0,0,0,0.6))] opacity-75"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-[4px] bottom-[4px] z-[8] size-[5px] rounded-full bg-[radial-gradient(circle_at_30%_30%,rgba(255,255,255,0.9),rgba(0,0,0,0.6))] opacity-75"
      />

      <div
        className={cn(
          "relative flex flex-1 flex-col justify-between overflow-hidden rounded-[7px] border border-slate-900/20 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.55),inset_0_0_24px_rgba(15,23,42,0.12)] dark:border-white/20 dark:shadow-[inset_0_0_0_1px_rgba(0,0,0,0.42),inset_0_0_34px_rgba(0,0,0,0.78)]",
          getInnerSurfaceClass(edition.key),
        )}
      >
        <TeamBackgroundArtwork edition={edition.key} accentColor={accentColor} />

        {/* Reflexo especular */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[6] bg-[linear-gradient(118deg,rgba(255,255,255,0.18)_0%,rgba(255,255,255,0.03)_24%,transparent_48%,rgba(255,255,255,0.07)_100%)]"
        />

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
                  filter: `drop-shadow(0 10px 20px color-mix(in srgb, ${accentColor} 32%, rgba(0,0,0,0.65)))`,
                }}
                className={cn(
                  "h-full max-h-full w-auto max-w-full transition-transform duration-300",
                  isTall2026Cutout
                    ? "origin-[50%_5%] translate-y-[10px] scale-[2.82] object-contain object-top"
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
              <TeamInline season={season} name={resolvedTeamName} />
            </div>
          </div>
        </div>
      </div>
    </article>
  )
}
