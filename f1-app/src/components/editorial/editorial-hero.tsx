import { useEffect, useState } from "react"
import { AlertCircle, Radio } from "lucide-react"

import { EditorialTrackPanel } from "@/components/editorial/editorial-track-panel"
import {
  api,
  type DriverStanding,
  type LiveTower,
  type NewsItem,
  type NextRace,
  type TeamStanding,
} from "@/lib/api"
import { mediaUrl } from "@/lib/media"
import { SERIES_NAMES, type SeriesCategory } from "@/lib/series"
import { cn } from "@/lib/utils"

export interface EditorialHeroProps {
  series: SeriesCategory
  effectiveSeason: number | string
  nextRace: NextRace | null
  driverStandings?: DriverStanding[] | null
  teamStandings?: TeamStanding[] | null
  nextRaceLoading?: boolean
  nextRaceError?: string
  onRetryNextRace?: () => void
  headlineNews?: NewsItem | null
  headlineNewsLoading?: boolean
  className?: string
}

const DEFAULT_HERO_PHOTO = "/backgrounds/bg-mclaren.webp"

/**
 * Manchete Editorial Premium de duas colunas (#manchete):
 * - Coluna esquerda: fotografia de pista, overlay escuro, kicker, manchete serifada,
 *   resumo contextual real e CTAs preservados para Destaques e Live Timing.
 * - Coluna direita: traçado do circuito, próxima etapa e painel de sessões (com estados reais de API).
 */
export function EditorialHero({
  series,
  effectiveSeason,
  nextRace,
  driverStandings,
  teamStandings,
  nextRaceLoading = false,
  nextRaceError,
  onRetryNextRace,
  headlineNews = null,
  className,
}: EditorialHeroProps) {
  const [liveTower, setLiveTower] = useState<LiveTower | null>(null)
  const resolvedNewsPhoto = headlineNews?.image
    ? (mediaUrl(headlineNews.image, 1280) ?? headlineNews.image)
    : DEFAULT_HERO_PHOTO
  const [photoSrc, setPhotoSrc] = useState(resolvedNewsPhoto)

  useEffect(() => {
    setPhotoSrc(resolvedNewsPhoto)
  }, [resolvedNewsPhoto])

  useEffect(() => {
    let active = true

    api
      .liveTower(undefined, { series })
      .then((data) => {
        if (active) setLiveTower(data)
      })
      .catch(() => {
        if (active) setLiveTower(null)
      })

    return () => {
      active = false
    }
  }, [series])

  const isLive = Boolean(liveTower?.session?.live)
  const currentLap = liveTower?.current_lap
  const seriesName = SERIES_NAMES[series] ?? series.toUpperCase()
  const seasonYear = nextRace?.season ?? (Number(effectiveSeason) || 2026)
  const isOffseason = Boolean(nextRace?.offseason)
  const raceName = nextRace?.name?.trim() || `Grande Prêmio de ${series.toUpperCase()}`
  const circuitName =
    nextRace?.circuit?.trim() ||
    nextRace?.location?.trim() ||
    "Circuito Internacional"
  const countryName = nextRace?.country?.trim() || ""
  const trackTemp =
    liveTower?.weather?.track_temperature != null
      ? `${Math.round(liveTower.weather.track_temperature)}°C`
      : null

  const kickerLabel = isLive
    ? `Ao Vivo • ${seriesName}`
    : headlineNews
      ? `Manchete Principal • ${headlineNews.article_type || seriesName}`
      : nextRaceLoading && !nextRace
        ? `Sincronizando Programação • ${seriesName}`
        : isOffseason
          ? `Pré-Temporada • ${seriesName}`
          : nextRace?.round
            ? `Manchete Principal • Etapa ${nextRace.round} • ${seriesName}`
            : `Manchete Principal • ${seriesName}`

  const headlineNode = headlineNews?.title ? (
    <>{headlineNews.title}</>
  ) : isLive ? (
    <>
      Batalha ao vivo em <em>{circuitName}</em>: {raceName}
    </>
  ) : isOffseason ? (
    <>
      Temporada {seasonYear} de <em>{seriesName}</em> em preparação oficial
    </>
  ) : nextRace?.name ? (
    <>
      {raceName} acelera em <em>{circuitName}</em> na temporada {seasonYear}
    </>
  ) : (
    <>
      Cobertura Editorial <em>{seriesName}</em> • Temporada {seasonYear}
    </>
  )

  return (
    <section
      id="manchete"
      aria-label="Manchete Principal e Próximo Circuito"
      className={cn("editorial-hero-grid", className)}
    >
      <div className="editorial-hero-split">
        {/* Coluna Esquerda: Fotografia + Overlay + Manchete Serifada + CTAs */}
        <article className="editorial-hero-lead">
          <div className="editorial-hero-photo" aria-hidden="true">
            <img
              src={photoSrc}
              alt=""
              loading="eager"
              decoding="async"
              onError={() => {
                if (photoSrc !== "/backgrounds/bg-default.webp") {
                  setPhotoSrc("/backgrounds/bg-default.webp")
                }
              }}
            />
          </div>

          <div className="editorial-hero-overlay">
            <div className="flex flex-wrap items-center gap-2">
              <span className="editorial-hero-kicker">
                {isLive && <Radio className="size-3 animate-pulse" aria-hidden="true" />}
                <span>{kickerLabel}</span>
              </span>
              {isLive && currentLap != null && (
                <span className="editorial-hero-meta-chip">Volta {currentLap}</span>
              )}
              {trackTemp && (
                <span className="editorial-hero-meta-chip">Pista {trackTemp}</span>
              )}
            </div>

            <h1 className="editorial-hero-headline">{headlineNode}</h1>

            <div className="editorial-hero-excerpt-stack">
              {headlineNews?.meta_description ? (
                <p className="editorial-hero-excerpt">{headlineNews.meta_description}</p>
              ) : nextRaceError && !nextRace ? (
                <p className="editorial-hero-excerpt flex items-start gap-2" role="alert">
                  <AlertCircle className="size-4 shrink-0 mt-0.5 text-[var(--theme-primary)]" />
                  <span>
                    Programação da próxima etapa indisponível no momento ({nextRaceError}).
                  </span>
                </p>
              ) : isLive ? (
                <p className="editorial-hero-excerpt">
                  Sessão oficial em andamento{liveTower?.session?.session_name ? ` (${liveTower.session.session_name})` : ""} em{" "}
                  {circuitName}. Acompanhe tempos de volta e condições de pista em tempo real.
                </p>
              ) : isOffseason ? (
                <p className="editorial-hero-excerpt">
                  {nextRace?.message ||
                    `Sem etapas futuras ativas para ${seriesName} na programação atual.`}
                </p>
              ) : !nextRace ? (
                <p className="editorial-hero-excerpt">
                  {nextRaceLoading
                    ? `Sincronizando a programação oficial de ${seriesName} para a temporada ${seasonYear}.`
                    : `Calendário de ${seriesName} aguardando confirmação oficial de próximas etapas para a temporada ${seasonYear}.`}
                </p>
              ) : (
                <p className="editorial-hero-excerpt">
                  {countryName ? `${countryName} • ` : ""}
                  {circuitName}. Acompanhe o cronograma completo de sessões, notícias do paddock e
                  os destaques oficiais da temporada {seasonYear}.
                </p>
              )}
            </div>
          </div>
        </article>

        {/* Coluna Direita: Circuito, Próxima Corrida e Painel de Sessões */}
        <div className="editorial-hero-stage">
          <EditorialTrackPanel
            series={series}
            effectiveSeason={effectiveSeason}
            race={nextRace}
            driverStandings={driverStandings}
            teamStandings={teamStandings}
            loading={nextRaceLoading}
            error={nextRaceError}
            onRetry={onRetryNextRace}
          />
        </div>
      </div>
    </section>
  )
}
