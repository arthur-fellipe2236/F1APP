import { useCallback, useEffect, useId, useRef, useState } from "react"
import {
  AlertCircle,
  Building2,
  Calendar,
  ChevronDown,
  Cpu,
  History,
  ImageOff,
  RefreshCw,
  Trophy,
  Users,
} from "lucide-react"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { api, type DriverStanding, type Team, type TeamStanding } from "@/lib/api"
import {
  findDriverStandingsForTeam,
  findTeamStandingForSeason,
  getHistoricalOfficialTeamName,
  isPreConstructorsEra,
} from "@/lib/historical-team-modal"
import { createRequestGate } from "@/lib/request-gate"
import { SERIES_NAMES, type SeriesCategory } from "@/lib/series"
import { cn } from "@/lib/utils"

export interface SeasonLogosManifest {
  source?: string
  seasons?: Record<string, Record<string, string>>
}

export interface EditorialHistoricalGalleryProps {
  series?: SeriesCategory
  defaultExpanded?: boolean
  className?: string
}

/**
 * Associa o nome oficial da equipe e a temporada ao caminho de logo no manifesto
 * `/teams/season-logos-manifest.json`, retornando `null` quando ausente ou vazio.
 */
export function resolveTeamLogoFromManifest(
  manifest: SeasonLogosManifest | null | undefined,
  season: number | string,
  teamName: string | null | undefined,
): string | null {
  if (!manifest?.seasons || typeof manifest.seasons !== "object") return null
  const seasonKey = String(season ?? "").trim()
  if (!seasonKey || !Object.prototype.hasOwnProperty.call(manifest.seasons, seasonKey)) {
    return null
  }
  const seasonEntries = manifest.seasons[seasonKey]
  if (!seasonEntries || typeof seasonEntries !== "object") return null

  const normalizedName = typeof teamName === "string" ? teamName.trim() : ""
  if (!normalizedName) return null

  const rawPath = Object.prototype.hasOwnProperty.call(seasonEntries, normalizedName)
    ? seasonEntries[normalizedName]
    : undefined
  if (typeof rawPath !== "string") return null

  const trimmed = rawPath.trim()
  return trimmed.length > 0 ? trimmed : null
}

export function EditorialHistoricalGallery({
  series = "f1",
  defaultExpanded = false,
  className,
}: EditorialHistoricalGalleryProps) {
  const [expanded, setExpanded] = useState(defaultExpanded)
  const [seasons, setSeasons] = useState<number[]>([])
  const [selectedSeason, setSelectedSeason] = useState<number | null>(null)
  const [manifest, setManifest] = useState<SeasonLogosManifest | null>(null)
  const [teams, setTeams] = useState<Team[]>([])
  const [brokenLogos, setBrokenLogos] = useState<Record<string, boolean>>({})
  const [selectedTeam, setSelectedTeam] = useState<Team | null>(null)
  const [seasonStandings, setSeasonStandings] = useState<{
    teams: TeamStanding[]
    drivers: DriverStanding[]
  } | null>(null)
  const [standingsLoading, setStandingsLoading] = useState(false)
  const [standingsError, setStandingsError] = useState<string | null>(null)

  const [bootstrapLoading, setBootstrapLoading] = useState(false)
  const [bootstrapError, setBootstrapError] = useState<string | null>(null)
  const [teamsLoading, setTeamsLoading] = useState(false)
  const [teamsError, setTeamsError] = useState<string | null>(null)

  const toggleButtonRef = useRef<HTMLButtonElement | null>(null)
  const teamsCacheRef = useRef<Map<number, Team[]>>(new Map())
  const standingsCacheRef = useRef<
    Map<number, { teams: TeamStanding[]; drivers: DriverStanding[] }>
  >(new Map())
  const bootstrapGateRef = useRef(createRequestGate())
  const teamsGateRef = useRef(createRequestGate())
  const standingsGateRef = useRef(createRequestGate())
  const bootstrapDoneRef = useRef(false)
  const manifestRef = useRef<SeasonLogosManifest | null>(null)

  const headingId = useId()
  const buttonId = useId()
  const panelId = useId()
  const selectId = useId()

  const isF1 = series === "f1"
  const seriesLabel = SERIES_NAMES[series] ?? series.toUpperCase()

  const loadTeamsForSeason = useCallback(async (seasonYear: number) => {
    const cached = teamsCacheRef.current.get(seasonYear)
    if (cached) {
      teamsGateRef.current.invalidate()
      setTeams(cached)
      setTeamsError(null)
      setTeamsLoading(false)
      return
    }

    const token = teamsGateRef.current.begin()
    setTeamsLoading(true)
    setTeamsError(null)
    setTeams([])

    try {
      const response = await api.teams({
        series: "f1",
        season: seasonYear,
        page: 1,
        per_page: 50,
      })
      if (!teamsGateRef.current.isCurrent(token)) return

      const list = Array.isArray(response.data) ? response.data : []
      teamsCacheRef.current.set(seasonYear, list)
      setTeams(list)
      setTeamsLoading(false)
    } catch (err: unknown) {
      if (!teamsGateRef.current.isCurrent(token)) return
      const msg =
        err instanceof Error && err.message
          ? err.message
          : `Não foi possível carregar as equipes da temporada ${seasonYear}.`
      setTeamsError(msg)
      setTeamsLoading(false)
    }
  }, [])

  const loadSeasonsAndManifest = useCallback(async () => {
    const token = bootstrapGateRef.current.begin()
    setBootstrapLoading(true)
    setBootstrapError(null)

    try {
      const [seasonsRes, manifestRes] = await Promise.all([
        api.seasons("f1"),
        manifestRef.current
          ? Promise.resolve(null)
          : fetch("/teams/season-logos-manifest.json", {
              headers: { Accept: "application/json" },
            }),
      ])

      if (!bootstrapGateRef.current.isCurrent(token)) return

      const apiSeasons = Array.isArray(seasonsRes?.data)
        ? seasonsRes.data.filter((y): y is number => typeof y === "number" && Number.isFinite(y))
        : []

      if (apiSeasons.length === 0) {
        throw new Error("Nenhuma temporada disponível na API oficial.")
      }

      let resolvedManifest = manifestRef.current
      if (manifestRes) {
        if (!manifestRes.ok) {
          throw new Error(`Falha ao carregar manifesto de logos (HTTP ${manifestRes.status}).`)
        }
        resolvedManifest = (await manifestRes.json()) as SeasonLogosManifest
        if (!bootstrapGateRef.current.isCurrent(token)) return
        manifestRef.current = resolvedManifest
        setManifest(resolvedManifest)
      }

      bootstrapDoneRef.current = true
      setSeasons(apiSeasons)
      setBootstrapLoading(false)

      const initialSeason = apiSeasons[0]
      setSelectedSeason(initialSeason)
      void loadTeamsForSeason(initialSeason)
    } catch (err: unknown) {
      if (!bootstrapGateRef.current.isCurrent(token)) return
      bootstrapDoneRef.current = false
      const msg =
        err instanceof Error && err.message
          ? err.message
          : "Não foi possível carregar as temporadas oficiais."
      setBootstrapError(msg)
      setBootstrapLoading(false)
    }
  }, [loadTeamsForSeason])

  useEffect(() => {
    if (!expanded || !isF1) return
    if (!bootstrapDoneRef.current && !bootstrapLoading) {
      void loadSeasonsAndManifest()
    }
  }, [expanded, isF1, bootstrapLoading, loadSeasonsAndManifest])

  const loadStandingsForSeason = useCallback(async (seasonYear: number) => {
    const cached = standingsCacheRef.current.get(seasonYear)
    if (cached) {
      standingsGateRef.current.invalidate()
      setSeasonStandings(cached)
      setStandingsError(null)
      setStandingsLoading(false)
      return
    }

    const token = standingsGateRef.current.begin()
    setStandingsLoading(true)
    setStandingsError(null)
    setSeasonStandings(null)

    try {
      const [teamRes, driverRes] = await Promise.all([
        api.teamStandings(seasonYear, "f1"),
        api.driverStandings(seasonYear, "f1"),
      ])
      if (!standingsGateRef.current.isCurrent(token)) return

      const entry = {
        teams: Array.isArray(teamRes?.data) ? teamRes.data : [],
        drivers: Array.isArray(driverRes?.data) ? driverRes.data : [],
      }
      standingsCacheRef.current.set(seasonYear, entry)
      setSeasonStandings(entry)
      setStandingsLoading(false)
    } catch (err: unknown) {
      if (!standingsGateRef.current.isCurrent(token)) return
      const msg =
        err instanceof Error && err.message
          ? err.message
          : `Não foi possível carregar o desempenho da temporada ${seasonYear}.`
      setStandingsError(msg)
      setStandingsLoading(false)
    }
  }, [])

  useEffect(() => {
    const bootstrapGate = bootstrapGateRef.current
    const teamsGate = teamsGateRef.current
    const standingsGate = standingsGateRef.current
    return () => {
      bootstrapGate.invalidate()
      teamsGate.invalidate()
      standingsGate.invalidate()
    }
  }, [])

  const handleToggle = () => {
    setExpanded((prev) => !prev)
  }

  const handleSeasonChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    const nextSeason = Number(event.target.value)
    if (!Number.isFinite(nextSeason) || nextSeason <= 0) return
    standingsGateRef.current.invalidate()
    setSelectedTeam(null)
    setSeasonStandings(null)
    setStandingsError(null)
    setSelectedSeason(nextSeason)
    void loadTeamsForSeason(nextSeason)
  }

  const handleSelectTeam = (team: Team) => {
    setSelectedTeam(team)
    if (selectedSeason != null) {
      void loadStandingsForSeason(selectedSeason)
    }
  }

  const handleCloseModal = () => {
    standingsGateRef.current.invalidate()
    setSelectedTeam(null)
  }

  const handlePanelKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape" && expanded) {
      event.preventDefault()
      setExpanded(false)
      toggleButtonRef.current?.focus()
    }
  }

  const markLogoBroken = (key: string) => {
    setBrokenLogos((prev) => (prev[key] ? prev : { ...prev, [key]: true }))
  }

  const statusText = (() => {
    if (!isF1) return `Acervo histórico disponível exclusivamente para Fórmula 1.`
    if (bootstrapLoading) return "Carregando temporadas disponíveis..."
    if (bootstrapError) return bootstrapError
    if (teamsLoading && selectedSeason) return `Carregando equipes da temporada ${selectedSeason}...`
    if (teamsError) return teamsError
    if (selectedSeason && teams.length === 0) {
      return `Nenhuma equipe encontrada para a temporada ${selectedSeason}.`
    }
    if (selectedSeason && teams.length > 0) {
      return `${teams.length} equipes carregadas para a temporada ${selectedSeason}.`
    }
    return ""
  })()

  return (
    <section
      aria-labelledby={headingId}
      className={cn("editorial-premium-scope !bg-transparent !bg-none", className)}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div className="flex flex-wrap items-center gap-3">
          <h2 id={headingId} className="editorial-title-serif text-2xl sm:text-[28px] flex items-center gap-2">
            <History className="h-5 w-5 text-[var(--theme-primary)]" aria-hidden="true" />
            Acervo Histórico
          </h2>

          <button
            ref={toggleButtonRef}
            id={buttonId}
            type="button"
            aria-expanded={expanded}
            aria-controls={panelId}
            onClick={handleToggle}
            className="inline-flex items-center gap-2 rounded-full border border-[var(--border-medium)] bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-headline)] hover:border-[var(--theme-primary)] transition-colors cursor-pointer"
          >
            <span>Ver logos por temporada</span>
            <ChevronDown
              className={cn(
                "h-3.5 w-3.5 transition-transform duration-200",
                expanded && "rotate-180",
              )}
              aria-hidden="true"
            />
          </button>
        </div>

        <span className="text-xs text-[var(--text-muted)]">
          {isF1
            ? "Registros oficiais por temporada (1950–2026)"
            : `Categoria ativa: ${seriesLabel}`}
        </span>
      </div>

      <div
        id={panelId}
        role="region"
        aria-labelledby={buttonId}
        aria-busy={bootstrapLoading || teamsLoading}
        hidden={!expanded}
        onKeyDown={handlePanelKeyDown}
        className="editorial-surface p-5 space-y-4"
      >
        {!isF1 ? (
          <div className="rounded-lg border border-[var(--border-fine)] bg-[var(--bg-surface-elevated)] p-4 text-xs leading-relaxed text-[var(--text-muted)]">
            O acervo histórico de logos por temporada cobre exclusivamente as temporadas oficiais de{" "}
            <strong className="text-[var(--text-headline)]">Fórmula 1</strong> (1950–2026). Não há
            manifesto histórico compatível para <strong className="text-[var(--text-headline)]">{seriesLabel}</strong>.
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border-fine)]">
              <div>
                <h3 className="text-base font-bold text-[var(--text-headline)]">
                  Galeria de Logos por Temporada
                </h3>
                <p className="text-xs text-[var(--text-muted)]">
                  Associação oficial via manifesto histórico de construtores e equipes
                </p>
              </div>

              <div className="flex items-center gap-2">
                <label
                  htmlFor={selectId}
                  className="font-mono text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]"
                >
                  Temporada
                </label>
                <select
                  id={selectId}
                  aria-label="Selecionar temporada"
                  disabled={bootstrapLoading || seasons.length === 0}
                  value={selectedSeason ?? ""}
                  onChange={handleSeasonChange}
                  className="rounded-md border border-[var(--border-medium)] bg-[var(--bg-surface-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--text-headline)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-primary)] disabled:opacity-50"
                >
                  {bootstrapLoading ? (
                    <option value="">Carregando...</option>
                  ) : seasons.length === 0 ? (
                    <option value="">Indisponível</option>
                  ) : (
                    seasons.map((year) => (
                      <option key={year} value={year}>
                        {year}
                      </option>
                    ))
                  )}
                </select>
              </div>
            </div>

            <div role="status" aria-live="polite" className="text-xs text-[var(--text-muted)]">
              {statusText}
            </div>

            {bootstrapError ? (
              <div
                role="alert"
                className="rounded-lg border border-[var(--border-accent)] bg-[var(--bg-surface-elevated)] p-4 flex flex-col gap-2"
              >
                <p className="text-xs text-[var(--text-body)] flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0 text-[var(--theme-primary)]" />
                  <span>{bootstrapError}</span>
                </p>
                <button
                  type="button"
                  onClick={() => void loadSeasonsAndManifest()}
                  className="self-start inline-flex items-center gap-1.5 rounded border border-[var(--border-medium)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-headline)] hover:bg-white/5 transition-colors cursor-pointer"
                >
                  <RefreshCw className="h-3 w-3" />
                  Tentar novamente
                </button>
              </div>
            ) : teamsError && selectedSeason ? (
              <div
                role="alert"
                className="rounded-lg border border-[var(--border-accent)] bg-[var(--bg-surface-elevated)] p-4 flex flex-col gap-2"
              >
                <p className="text-xs text-[var(--text-body)] flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0 text-[var(--theme-primary)]" />
                  <span>{teamsError}</span>
                </p>
                <button
                  type="button"
                  onClick={() => void loadTeamsForSeason(selectedSeason)}
                  className="self-start inline-flex items-center gap-1.5 rounded border border-[var(--border-medium)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-headline)] hover:bg-white/5 transition-colors cursor-pointer"
                >
                  <RefreshCw className="h-3 w-3" />
                  Tentar novamente
                </button>
              </div>
            ) : bootstrapLoading || teamsLoading ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {[0, 1, 2, 3].map((idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-[var(--border-fine)] bg-[var(--bg-surface-elevated)] p-3 space-y-2"
                  >
                    <div className="h-14 rounded bg-white/5 animate-pulse" />
                    <div className="h-3.5 w-3/4 rounded bg-white/5 animate-pulse" />
                    <div className="h-3 w-1/2 rounded bg-white/5 animate-pulse" />
                  </div>
                ))}
              </div>
            ) : selectedSeason && teams.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">
                Nenhuma equipe retornada pela API oficial para a temporada {selectedSeason}.
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {teams.map((team) => {
                  const teamName =
                    typeof team.name === "string" && team.name.trim().length > 0
                      ? team.name.trim()
                      : "Equipe sem nome"
                  const seasonKey = selectedSeason ?? ""
                  const logoPath = resolveTeamLogoFromManifest(manifest, seasonKey, teamName)
                  const brokenKey = `${seasonKey}:${teamName}:${logoPath ?? ""}`
                  const isBroken = Boolean(brokenLogos[brokenKey])
                  const metaText = [team.base_country, team.engine_manufacturer]
                    .filter((part): part is string => typeof part === "string" && part.trim().length > 0)
                    .join(" • ")

                  return (
                    <article
                      key={`${team.id}-${teamName}`}
                      className="rounded-lg border border-[var(--border-fine)] bg-[var(--bg-surface-elevated)] p-3 flex flex-col gap-2"
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectTeam(team)}
                        aria-label={`Ver histórico de ${teamName} na temporada ${seasonKey}`}
                        className="h-16 w-full rounded-md bg-black/25 border border-[var(--border-fine)] flex items-center justify-center p-2 overflow-hidden cursor-pointer hover:border-[var(--theme-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-primary)] transition-colors"
                      >
                        {logoPath && !isBroken ? (
                          <img
                            src={logoPath}
                            alt={`Logo ${teamName} (${seasonKey})`}
                            loading="lazy"
                            decoding="async"
                            onError={() => markLogoBroken(brokenKey)}
                            className="max-h-12 max-w-full object-contain"
                          />
                        ) : (
                          <span className="inline-flex flex-col items-center justify-center gap-1 text-[10px] text-center leading-tight text-[var(--text-muted)] px-1">
                            <ImageOff className="h-3.5 w-3.5 opacity-70" aria-hidden="true" />
                            <span>Logo indisponível para esta temporada</span>
                          </span>
                        )}
                      </button>

                      <h4 className="text-xs font-bold leading-snug text-[var(--text-headline)]">
                        {teamName}
                      </h4>
                      {metaText && (
                        <p className="text-[11px] leading-snug text-[var(--text-muted)]">
                          {metaText}
                        </p>
                      )}
                    </article>
                  )
                })}
              </div>
            )}
          </>
        )}
      </div>

      <Dialog
        open={Boolean(selectedTeam && selectedSeason != null)}
        onOpenChange={(open) => {
          if (!open) handleCloseModal()
        }}
      >
        <DialogContent className="sm:max-w-lg bg-[var(--bg-surface)] text-[var(--text-headline)] border border-[var(--border-medium)]">
          {selectedTeam && selectedSeason != null && (() => {
            const officialName = getHistoricalOfficialTeamName(
              selectedTeam.name,
              selectedSeason,
            )
            const registeredName = (selectedTeam.name ?? "").trim()
            const modalLogoPath = resolveTeamLogoFromManifest(
              manifest,
              selectedSeason,
              registeredName,
            )
            const modalBrokenKey = `${selectedSeason}:${registeredName}:${modalLogoPath ?? ""}`
            const modalLogoBroken = Boolean(brokenLogos[modalBrokenKey])
            const sedeParts = [selectedTeam.base_city, selectedTeam.base_country].filter(
              (p): p is string => typeof p === "string" && p.trim().length > 0,
            )
            const sedeText = sedeParts.length > 0 ? sedeParts.join(", ") : "Não informado"
            const engineText = selectedTeam.engine_manufacturer?.trim() || "Não informado"
            const foundedText =
              selectedTeam.founded_year != null ? String(selectedTeam.founded_year) : "Não informado"
            const teamStanding = findTeamStandingForSeason(
              selectedTeam,
              seasonStandings?.teams,
              selectedSeason,
            )
            const teamDrivers = findDriverStandingsForTeam(
              selectedTeam,
              seasonStandings?.drivers,
              selectedSeason,
            )
            const preConstructors = isPreConstructorsEra(selectedSeason)

            return (
              <div className="space-y-4">
                <DialogHeader className="pr-10">
                  <div className="flex items-center gap-3">
                    <div className="h-14 w-20 shrink-0 rounded-lg bg-black/30 border border-[var(--border-fine)] flex items-center justify-center p-2 overflow-hidden">
                      {modalLogoPath && !modalLogoBroken ? (
                        <img
                          src={modalLogoPath}
                          alt={`Logo ${officialName} (${selectedSeason})`}
                          onError={() => markLogoBroken(modalBrokenKey)}
                          className="max-h-10 max-w-full object-contain"
                        />
                      ) : (
                        <ImageOff className="h-4 w-4 text-[var(--text-muted)]" aria-hidden="true" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--theme-primary)]">
                        Fórmula 1 • Temporada {selectedSeason}
                      </span>
                      <DialogTitle className="text-lg font-bold leading-tight text-[var(--text-headline)]">
                        {officialName}
                      </DialogTitle>
                      {registeredName && officialName !== registeredName && (
                        <DialogDescription className="text-xs text-[var(--text-muted)]">
                          Registro histórico: {registeredName}
                        </DialogDescription>
                      )}
                    </div>
                  </div>
                </DialogHeader>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                  <div className="rounded-lg border border-[var(--border-fine)] bg-[var(--bg-surface-elevated)] p-2.5 space-y-0.5">
                    <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase text-[var(--text-muted)]">
                      <Building2 className="h-3 w-3" aria-hidden="true" />
                      <span>Sede</span>
                    </div>
                    <div className="font-medium text-[var(--text-headline)]">{sedeText}</div>
                  </div>
                  <div className="rounded-lg border border-[var(--border-fine)] bg-[var(--bg-surface-elevated)] p-2.5 space-y-0.5">
                    <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase text-[var(--text-muted)]">
                      <Cpu className="h-3 w-3" aria-hidden="true" />
                      <span>Motor</span>
                    </div>
                    <div className="font-medium text-[var(--text-headline)]">{engineText}</div>
                  </div>
                  <div className="rounded-lg border border-[var(--border-fine)] bg-[var(--bg-surface-elevated)] p-2.5 space-y-0.5">
                    <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase text-[var(--text-muted)]">
                      <Calendar className="h-3 w-3" aria-hidden="true" />
                      <span>Fundação</span>
                    </div>
                    <div className="font-medium text-[var(--text-headline)]">{foundedText}</div>
                  </div>
                </div>

                {standingsLoading ? (
                  <div className="space-y-2 py-2" role="status" aria-label="Carregando histórico da temporada">
                    <div className="h-16 rounded-lg bg-white/5 animate-pulse" />
                    <div className="h-24 rounded-lg bg-white/5 animate-pulse" />
                  </div>
                ) : standingsError ? (
                  <div
                    role="alert"
                    className="rounded-lg border border-[var(--border-accent)] bg-[var(--bg-surface-elevated)] p-3 space-y-2 text-xs"
                  >
                    <p className="flex items-start gap-2 text-[var(--text-body)]">
                      <AlertCircle className="h-4 w-4 shrink-0 text-[var(--theme-primary)]" />
                      <span>{standingsError}</span>
                    </p>
                    <button
                      type="button"
                      onClick={() => void loadStandingsForSeason(selectedSeason)}
                      className="inline-flex items-center gap-1.5 rounded border border-[var(--border-medium)] px-2.5 py-1 text-[11px] font-medium hover:bg-white/5 cursor-pointer"
                    >
                      <RefreshCw className="h-3 w-3" />
                      Tentar novamente
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="space-y-2">
                      <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
                        <Trophy className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                        <span>Desempenho no Mundial de Construtores ({selectedSeason})</span>
                      </h4>

                      {preConstructors ? (
                        <p className="rounded-lg border border-[var(--border-fine)] bg-[var(--bg-surface-elevated)] p-3 text-xs text-[var(--text-muted)]">
                          Mundial de Construtores instituído em 1958.
                        </p>
                      ) : teamStanding ? (
                        <div className="rounded-lg border border-[var(--border-fine)] bg-[var(--bg-surface-elevated)] p-3 space-y-2">
                          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                            <div>
                              <span className="block text-[10px] text-[var(--text-muted)]">Posição</span>
                              <strong className="font-mono text-sm">
                                {teamStanding.excluded
                                  ? teamStanding.position_text || "EXCL"
                                  : teamStanding.position != null
                                    ? `${teamStanding.position}º`
                                    : "Indisp."}
                              </strong>
                            </div>
                            <div>
                              <span className="block text-[10px] text-[var(--text-muted)]">Pontos</span>
                              <strong className="font-mono text-sm">{teamStanding.points}</strong>
                            </div>
                            <div>
                              <span className="block text-[10px] text-[var(--text-muted)]">Vitórias</span>
                              <strong className="font-mono text-sm">{teamStanding.wins}</strong>
                            </div>
                            <div>
                              <span className="block text-[10px] text-[var(--text-muted)]">Pódios</span>
                              <strong className="font-mono text-sm">{teamStanding.podiums}</strong>
                            </div>
                            <div>
                              <span className="block text-[10px] text-[var(--text-muted)]">Corridas</span>
                              <strong className="font-mono text-sm">{teamStanding.races}</strong>
                            </div>
                          </div>
                          {teamStanding.sanction_note && (
                            <p className="text-[11px] text-amber-400">{teamStanding.sanction_note}</p>
                          )}
                        </div>
                      ) : (
                        <p className="rounded-lg border border-[var(--border-fine)] bg-[var(--bg-surface-elevated)] p-3 text-xs text-[var(--text-muted)]">
                          Classificação de construtores indisponível para esta equipe na temporada {selectedSeason}.
                        </p>
                      )}
                    </div>

                    <div className="space-y-2">
                      <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5">
                        <Users className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Pilotos na Temporada ({selectedSeason})</span>
                      </h4>

                      {teamDrivers.length > 0 ? (
                        <div className="space-y-1.5">
                          {teamDrivers.map((driver) => (
                            <div
                              key={driver.driver_id ?? `${driver.position}-${driver.driver_name}`}
                              className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-fine)] bg-[var(--bg-surface-elevated)] px-3 py-2 text-xs"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="font-mono font-bold text-[11px] px-1.5 py-0.5 rounded bg-white/5 border border-white/10 shrink-0">
                                  {driver.position != null ? `${driver.position}º` : "-"}
                                </span>
                                <span className="font-semibold truncate">{driver.driver_name}</span>
                              </div>
                              <span className="font-mono font-bold shrink-0">
                                {driver.points != null ? `${driver.points} pts` : "Dados incompletos"}
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="rounded-lg border border-[var(--border-fine)] bg-[var(--bg-surface-elevated)] p-3 text-xs text-[var(--text-muted)]">
                          Dados de pilotos indisponíveis ou incompletos para esta equipe em {selectedSeason}.
                        </p>
                      )}
                    </div>
                  </>
                )}
              </div>
            )
          })()}
        </DialogContent>
      </Dialog>
    </section>
  )
}
