import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react"
import {
  AlertCircle,
  BookOpen,
  Building2,
  Calendar,
  ChevronDown,
  Cpu,
  ExternalLink,
  Flag,
  History,
  ImageOff,
  Info,
  RefreshCw,
  Trophy,
  Users,
  X,
} from "lucide-react"

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { api, type DriverStanding, type Team, type TeamStanding } from "@/lib/api"
import {
  findNarrativeForTeam,
  historicalNarrativeStore,
  resolveHistoricalIdentity,
  type SeasonNarrativesFile,
} from "@/lib/historical-narratives"
import {
  computeHistoricalBubbleDesktopPosition,
  filterTeamsWithSeasonStandings,
  findDriverStandingsForTeam,
  findTeamStandingForSeason,
  getEffectiveViewportSize,
  getSeasonClassificationNote,
  getSeasonClassificationTitle,
  isPreConstructorsEra,
  mergeTeamsWithStandings,
  type HistoricalBubbleAnchorRect,
} from "@/lib/historical-team-modal"
import { createRequestGate } from "@/lib/request-gate"
import { SERIES_NAMES, type SeriesCategory } from "@/lib/series"
import { cn } from "@/lib/utils"
import { displayTeamName } from "@/lib/assets"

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
  const [bubbleState, setBubbleState] = useState<{
    team: Team
    anchorRect: HistoricalBubbleAnchorRect | null
  } | null>(null)
  const [bubbleSize, setBubbleSize] = useState<{ width: number; height: number } | null>(null)
  const [viewportSize, setViewportSize] = useState<{ width: number; height: number }>(() =>
    getEffectiveViewportSize(),
  )
  const [seasonStandings, setSeasonStandings] = useState<{
    teams: TeamStanding[]
    drivers: DriverStanding[]
  } | null>(null)
  const [standingsLoading, setStandingsLoading] = useState(false)
  const [standingsError, setStandingsError] = useState<string | null>(null)
  const [seasonNarratives, setSeasonNarratives] = useState<SeasonNarrativesFile | null>(null)
  const [narrativeLoading, setNarrativeLoading] = useState(false)
  const [narrativeError, setNarrativeError] = useState<string | null>(null)
  const [activeModalTab, setActiveModalTab] = useState<"historia" | "campanha" | "numeros">("historia")

  const [bootstrapLoading, setBootstrapLoading] = useState(false)
  const [bootstrapError, setBootstrapError] = useState<string | null>(null)
  const [teamsLoading, setTeamsLoading] = useState(false)
  const [teamsError, setTeamsError] = useState<string | null>(null)

  const toggleButtonRef = useRef<HTMLButtonElement | null>(null)
  const bubbleRef = useRef<HTMLDivElement | null>(null)
  const bubbleTriggerRef = useRef<HTMLButtonElement | null>(null)
  const teamsCacheRef = useRef<Map<number, Team[]>>(new Map())
  const standingsCacheRef = useRef<
    Map<number, { teams: TeamStanding[]; drivers: DriverStanding[] }>
  >(new Map())
  const bootstrapGateRef = useRef(createRequestGate())
  const teamsGateRef = useRef(createRequestGate())
  const standingsGateRef = useRef(createRequestGate())
  const narrativeGateRef = useRef(createRequestGate())
  const bootstrapDoneRef = useRef(false)
  const manifestRef = useRef<SeasonLogosManifest | null>(null)

  const headingId = useId()
  const buttonId = useId()
  const panelId = useId()
  const selectId = useId()

  const isF1 = series === "f1"
  const seriesLabel = SERIES_NAMES[series] ?? series.toUpperCase()

  const loadTeamsForSeason = useCallback(async (seasonYear: number) => {
    const cachedTeams = teamsCacheRef.current.get(seasonYear)
    const cachedStandings = standingsCacheRef.current.get(seasonYear)
    if (cachedTeams && cachedStandings) {
      teamsGateRef.current.invalidate()
      setTeams(cachedTeams)
      setSeasonStandings(cachedStandings)
      setTeamsError(null)
      setTeamsLoading(false)
      return
    }

    const token = teamsGateRef.current.begin()
    setTeamsLoading(true)
    setTeamsError(null)
    setTeams([])

    try {
      const [response, teamStandingsRes, driverStandingsRes] = await Promise.all([
        api.teams({
          series: "f1",
          season: seasonYear,
          page: 1,
          per_page: 50,
        }),
        cachedStandings ? Promise.resolve(null) : api.teamStandings(seasonYear, "f1"),
        cachedStandings ? Promise.resolve(null) : api.driverStandings(seasonYear, "f1"),
      ])
      if (!teamsGateRef.current.isCurrent(token)) return

      const standingsEntry = cachedStandings ?? {
        teams: Array.isArray(teamStandingsRes?.data) ? teamStandingsRes.data : [],
        drivers: Array.isArray(driverStandingsRes?.data) ? driverStandingsRes.data : [],
      }
      if (!cachedStandings) {
        standingsCacheRef.current.set(seasonYear, standingsEntry)
      }

      const rawList = Array.isArray(response.data) ? response.data : []
      const mergedList = mergeTeamsWithStandings(rawList, standingsEntry.teams)
      const filteredList = filterTeamsWithSeasonStandings(mergedList, standingsEntry.teams, seasonYear)
      teamsCacheRef.current.set(seasonYear, filteredList)
      setSeasonStandings(standingsEntry)
      setTeams(filteredList)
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

  const loadNarrativeForSeason = useCallback(async (seasonYear: number) => {
    const token = narrativeGateRef.current.begin()
    setNarrativeLoading(true)
    setNarrativeError(null)
    setSeasonNarratives(null)

    try {
      const file = await historicalNarrativeStore.loadSeason(seasonYear)
      if (!narrativeGateRef.current.isCurrent(token)) return
      setSeasonNarratives(file)
      setNarrativeLoading(false)
    } catch (err: unknown) {
      if (!narrativeGateRef.current.isCurrent(token)) return
      const msg =
        err instanceof Error && err.message
          ? err.message
          : `Não foi possível carregar a narrativa da temporada ${seasonYear}.`
      setSeasonNarratives(null)
      setNarrativeError(msg)
      setNarrativeLoading(false)
    }
  }, [])

  useEffect(() => {
    const bootstrapGate = bootstrapGateRef.current
    const teamsGate = teamsGateRef.current
    const standingsGate = standingsGateRef.current
    const narrativeGate = narrativeGateRef.current
    return () => {
      bootstrapGate.invalidate()
      teamsGate.invalidate()
      standingsGate.invalidate()
      narrativeGate.invalidate()
    }
  }, [])

  useEffect(() => {
    if (typeof window === "undefined") return
    const handleResize = () => {
      setViewportSize(getEffectiveViewportSize())
    }
    window.addEventListener("resize", handleResize)
    return () => window.removeEventListener("resize", handleResize)
  }, [])

  useLayoutEffect(() => {
    if (!bubbleState || !bubbleRef.current) {
      setBubbleSize(null)
      return
    }
    const nextViewport = getEffectiveViewportSize()
    setViewportSize((prev) =>
      prev.width === nextViewport.width && prev.height === nextViewport.height
        ? prev
        : nextViewport,
    )
    const rect = bubbleRef.current.getBoundingClientRect()
    const nextWidth = Math.round(rect.width)
    const nextHeight = Math.round(rect.height)
    setBubbleSize((prev) =>
      prev && prev.width === nextWidth && prev.height === nextHeight
        ? prev
        : { width: nextWidth, height: nextHeight },
    )
  }, [bubbleState, standingsLoading, narrativeLoading, selectedSeason])

  useEffect(() => {
    if (!bubbleState) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault()
        event.stopPropagation()
        setBubbleState(null)
        bubbleTriggerRef.current?.focus()
      }
    }
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null
      if (!target) return
      if (bubbleRef.current?.contains(target)) return
      if (bubbleTriggerRef.current?.contains(target)) return
      setBubbleState(null)
    }
    document.addEventListener("keydown", handleKeyDown, true)
    document.addEventListener("pointerdown", handlePointerDown)
    return () => {
      document.removeEventListener("keydown", handleKeyDown, true)
      document.removeEventListener("pointerdown", handlePointerDown)
    }
  }, [bubbleState])

  const handleToggle = () => {
    setExpanded((prev) => {
      if (prev) {
        setBubbleState(null)
        setSelectedTeam(null)
      }
      return !prev
    })
  }

  const handleSeasonChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    const nextSeason = Number(event.target.value)
    if (!Number.isFinite(nextSeason) || nextSeason <= 0) return
    standingsGateRef.current.invalidate()
    narrativeGateRef.current.invalidate()
    setBubbleState(null)
    setSelectedTeam(null)
    setSeasonStandings(null)
    setSeasonNarratives(null)
    setNarrativeError(null)
    setNarrativeLoading(false)
    setStandingsError(null)
    setActiveModalTab("historia")
    setSelectedSeason(nextSeason)
    void loadTeamsForSeason(nextSeason)
  }

  const handleSelectTeam = (
    team: Team,
    triggerElement?: HTMLButtonElement | null,
  ) => {
    if (
      bubbleState &&
      bubbleState.team.id === team.id &&
      bubbleState.team.name === team.name
    ) {
      setBubbleState(null)
      return
    }
    bubbleTriggerRef.current = triggerElement ?? null
    const rect = triggerElement ? triggerElement.getBoundingClientRect() : null
    setBubbleState({
      team,
      anchorRect: rect
        ? {
            top: rect.top,
            left: rect.left,
            bottom: rect.bottom,
            width: rect.width,
            height: rect.height,
          }
        : null,
    })
    if (selectedSeason != null) {
      void loadStandingsForSeason(selectedSeason)
      void loadNarrativeForSeason(selectedSeason)
    }
  }

  const handleOpenFullModal = (
    team: Team,
    tab: "historia" | "campanha" | "numeros" = "historia",
  ) => {
    setBubbleState(null)
    setSelectedTeam(team)
    setActiveModalTab(tab)
    if (selectedSeason != null) {
      void loadStandingsForSeason(selectedSeason)
      void loadNarrativeForSeason(selectedSeason)
    }
  }

  const handleCloseModal = () => {
    standingsGateRef.current.invalidate()
    narrativeGateRef.current.invalidate()
    setSelectedTeam(null)
    setActiveModalTab("historia")
  }

  const handlePanelKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape" && expanded) {
      if (bubbleState) {
        event.preventDefault()
        setBubbleState(null)
        bubbleTriggerRef.current?.focus()
        return
      }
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
                Nenhuma equipe com pontuação positiva (points &gt; 0) encontrada para a temporada{" "}
                {selectedSeason}.
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {teams.map((team) => {
                  const teamName =
                    typeof team.name === "string" && team.name.trim().length > 0
                      ? team.name.trim()
                      : "Equipe sem nome"
                  const seasonKey = selectedSeason ?? ""
                  const displaySeason = Number(seasonKey)
                  const officialTeamName =
                    Number.isFinite(displaySeason) && displaySeason > 0
                      ? displayTeamName(teamName, displaySeason)
                      : teamName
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
                        onClick={(event) => handleSelectTeam(team, event.currentTarget)}
                        aria-expanded={
                          Boolean(
                            bubbleState &&
                              bubbleState.team.id === team.id &&
                              bubbleState.team.name === team.name,
                          )
                        }
                        aria-label={`Ver histórico de ${teamName} na temporada ${seasonKey}`}
                        className="h-16 w-full rounded-md bg-black/25 border border-[var(--border-fine)] flex items-center justify-center p-2 overflow-hidden cursor-pointer hover:border-[var(--theme-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-primary)] transition-colors"
                      >
                        {logoPath && !isBroken ? (
                          <img
                            src={logoPath}
                            alt={`Logo ${officialTeamName} (${seasonKey})`}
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
                        {officialTeamName}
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

      {bubbleState && selectedSeason != null && (() => {
        const bubbleTeam = bubbleState.team
        const narrative = findNarrativeForTeam(
          seasonNarratives,
          bubbleTeam.name,
          selectedSeason,
        )
        const identity = resolveHistoricalIdentity(
          bubbleTeam,
          selectedSeason,
          narrative,
        )
        const officialName = identity.officialName
        const registeredName = identity.registeredName
        const bubbleLogoPath = resolveTeamLogoFromManifest(
          manifest,
          selectedSeason,
          registeredName,
        )
        const bubbleBrokenKey = `${selectedSeason}:${registeredName}:${bubbleLogoPath ?? ""}`
        const bubbleLogoBroken = Boolean(brokenLogos[bubbleBrokenKey])
        const teamStanding = findTeamStandingForSeason(
          bubbleTeam,
          seasonStandings?.teams,
          selectedSeason,
        )
        const preConstructors = isPreConstructorsEra(selectedSeason)
        const classificationTitle = getSeasonClassificationTitle(selectedSeason)
        const classificationNote = getSeasonClassificationNote(selectedSeason)

        const isDesktop = viewportSize.width >= 640 && bubbleState.anchorRect != null
        const desktopLayout =
          isDesktop && bubbleState.anchorRect
            ? computeHistoricalBubbleDesktopPosition({
                anchorRect: bubbleState.anchorRect,
                viewportWidth: viewportSize.width,
                viewportHeight: viewportSize.height,
                measuredWidth: bubbleSize?.width,
                measuredHeight: bubbleSize?.height,
                preferredWidth: 440,
              })
            : null
        const safeDesktopTop = desktopLayout
          ? Math.max(desktopLayout.top, 96)
          : undefined
        const safeDesktopMaxHeight =
          desktopLayout && safeDesktopTop != null
            ? Math.min(desktopLayout.maxHeight, Math.max(240, viewportSize.height - safeDesktopTop - 12))
            : undefined
        const desktopStyle = desktopLayout
          ? {
              top: `${safeDesktopTop}px`,
              left: `${desktopLayout.left}px`,
              width: `${desktopLayout.width}px`,
              maxHeight: `${safeDesktopMaxHeight}px`,
            }
          : undefined

        return (
          <div
            ref={bubbleRef}
            role="dialog"
            aria-modal="false"
            aria-label={`Histórico de ${officialName} (${selectedSeason})`}
            style={desktopStyle}
            className={cn(
              "fixed z-[60] rounded-2xl border border-slate-900/20 border-t-[3px] border-t-[#e10600] bg-white text-slate-900 shadow-[0_24px_60px_rgba(15,23,42,0.28)] p-4 sm:p-5 space-y-3.5 overflow-y-auto dark:border-white/25 dark:border-t-[#e10600] dark:bg-[#141923] dark:text-white dark:shadow-[0_24px_60px_rgba(0,0,0,0.85)]",
              !isDesktop && "inset-x-3 bottom-20 max-h-[72dvh]",
            )}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-[52px] w-[60px] shrink-0 rounded-[10px] bg-slate-100 border border-slate-900/15 flex items-center justify-center p-1.5 overflow-hidden dark:bg-[#0d1118] dark:border-white/15">
                  {bubbleLogoPath && !bubbleLogoBroken ? (
                    <img
                      src={bubbleLogoPath}
                      alt={`Logo ${officialName} (${selectedSeason})`}
                      className="max-h-full max-w-full object-contain"
                    />
                  ) : (
                    <ImageOff className="h-4 w-4 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-[11px] font-mono font-bold uppercase tracking-[0.08em] text-[#e10600] dark:text-[#ff6b66]">
                    Temporada {selectedSeason}
                  </div>
                  <h4 className="editorial-title-serif text-lg sm:text-[20px] font-bold leading-tight line-clamp-2">
                    {officialName}
                  </h4>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setBubbleState(null)
                  bubbleTriggerRef.current?.focus()
                }}
                aria-label="Fechar resumo histórico"
                className="h-8 w-8 shrink-0 inline-flex items-center justify-center rounded-lg border border-slate-900/15 bg-slate-100 text-slate-700 hover:text-slate-950 hover:bg-slate-200 dark:border-white/20 dark:bg-[#1e2533] dark:text-slate-200 dark:hover:text-white dark:hover:bg-white/10 cursor-pointer transition-colors"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="rounded-xl border border-slate-900/15 bg-[#f4f5f7] p-3.5 space-y-2 dark:border-white/15 dark:bg-[#1b2230]">
              <div className="flex items-center justify-between gap-2 text-[11.5px] font-mono font-bold uppercase tracking-[0.06em] text-amber-700 dark:text-amber-400">
                <span className="inline-flex items-center gap-1.5">
                  <Trophy className="h-3.5 w-3.5 text-amber-500 dark:text-amber-400 shrink-0" aria-hidden="true" />
                  <span>{classificationTitle}</span>
                </span>
                {preConstructors && (
                  <span className="rounded border border-amber-600/35 bg-amber-500/15 px-1.5 py-0.5 text-[10.5px] font-bold text-amber-800 dark:border-amber-400/35 dark:text-amber-200">
                    Pré-1958
                  </span>
                )}
              </div>

              {standingsLoading ? (
                <div className="h-10 rounded bg-slate-200 dark:bg-white/10 animate-pulse" />
              ) : teamStanding ? (
                <div className="grid grid-cols-4 gap-2.5 pt-0.5">
                  <div>
                    <span className="block text-[11.5px] text-slate-600 dark:text-slate-300">Pos.</span>
                    <strong className="font-mono text-[17px] font-bold text-slate-950 dark:text-white">
                      {teamStanding.excluded
                        ? teamStanding.position_text || "EXCL"
                        : teamStanding.position != null
                          ? `${teamStanding.position}º`
                          : "-"}
                    </strong>
                  </div>
                  <div>
                    <span className="block text-[11.5px] text-slate-600 dark:text-slate-300">Pontos</span>
                    <strong className="font-mono text-[17px] font-bold text-slate-950 dark:text-white">
                      {teamStanding.points}
                    </strong>
                  </div>
                  <div>
                    <span className="block text-[11.5px] text-slate-600 dark:text-slate-300">Vitórias</span>
                    <strong className="font-mono text-[17px] font-bold text-slate-950 dark:text-white">
                      {teamStanding.wins}
                    </strong>
                  </div>
                  <div>
                    <span className="block text-[11.5px] text-slate-600 dark:text-slate-300">Pódios</span>
                    <strong className="font-mono text-[17px] font-bold text-slate-950 dark:text-white">
                      {teamStanding.podiums}
                    </strong>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Classificação indisponível para {selectedSeason}.
                </p>
              )}

              {classificationNote && (
                <p className="pt-2 border-t border-slate-900/10 dark:border-white/10 text-[11.5px] leading-snug text-slate-600 dark:text-slate-300">
                  {classificationNote}
                </p>
              )}
            </div>

            {narrativeLoading ? (
              <div className="h-12 rounded bg-slate-200 dark:bg-white/10 animate-pulse" />
            ) : (
              <p className="text-[13.5px] leading-relaxed text-slate-800 dark:text-slate-200 line-clamp-4">
                {narrative?.sections?.context ||
                  narrative?.headline ||
                  `${officialName} integrou a temporada de ${selectedSeason} da Fórmula 1. Abra a ficha completa para consultar história, campanha e números.`}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-900/10 dark:border-white/15">
              <button
                type="button"
                onClick={() => handleOpenFullModal(bubbleTeam, "historia")}
                className="flex-1 rounded-lg bg-[#e10600] px-3.5 py-2.5 text-[13px] font-bold text-white hover:opacity-90 transition-opacity cursor-pointer"
              >
                Abrir ficha completa
              </button>
              <button
                type="button"
                onClick={() => handleOpenFullModal(bubbleTeam, "campanha")}
                className="rounded-lg border border-slate-900/20 bg-slate-100 px-3 py-2 text-[12.5px] font-semibold text-slate-900 hover:bg-slate-200 dark:border-white/20 dark:bg-[#1e2533] dark:text-slate-100 dark:hover:bg-white/10 cursor-pointer transition-colors"
              >
                Campanha
              </button>
              <button
                type="button"
                onClick={() => handleOpenFullModal(bubbleTeam, "numeros")}
                className="rounded-lg border border-slate-900/20 bg-slate-100 px-3 py-2 text-[12.5px] font-semibold text-slate-900 hover:bg-slate-200 dark:border-white/20 dark:bg-[#1e2533] dark:text-slate-100 dark:hover:bg-white/10 cursor-pointer transition-colors"
              >
                Números
              </button>
            </div>
          </div>
        )
      })()}

      <Dialog
        open={Boolean(selectedTeam && selectedSeason != null)}
        onOpenChange={(open) => {
          if (!open) handleCloseModal()
        }}
      >
        <DialogContent className="sm:max-w-3xl !flex !flex-col !max-h-[90dvh] !overflow-hidden rounded-2xl border border-slate-900/15 border-t-[3px] border-t-[#e10600] bg-white p-4 sm:p-6 text-slate-900 shadow-2xl dark:border-white/15 dark:border-t-[#e10600] dark:bg-[#141923] dark:text-white">
          {selectedTeam && selectedSeason != null && (() => {
            const narrative = findNarrativeForTeam(
              seasonNarratives,
              selectedTeam.name,
              selectedSeason,
            )
            const identity = resolveHistoricalIdentity(
              selectedTeam,
              selectedSeason,
              narrative,
            )
            const officialName = identity.officialName
            const registeredName = identity.registeredName
            const modalLogoPath = resolveTeamLogoFromManifest(
              manifest,
              selectedSeason,
              registeredName,
            )
            const modalBrokenKey = `${selectedSeason}:${registeredName}:${modalLogoPath ?? ""}`
            const modalLogoBroken = Boolean(brokenLogos[modalBrokenKey])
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
            const statusBadgeLabel = narrative
              ? narrative.status === "published"
                ? "Arquivo editorial"
                : narrative.status === "partial"
                  ? "Conteúdo parcial"
                  : "Em curadoria"
              : "Em curadoria"

            return (
              <div className="flex flex-col min-h-0 flex-1 gap-4 overflow-hidden">
                <DialogHeader className="pr-10 shrink-0">
                  <div className="flex items-start gap-3.5">
                    <div className="h-14 w-20 sm:h-16 sm:w-24 shrink-0 rounded-xl border border-slate-900/10 bg-slate-100 dark:border-white/10 dark:bg-[#0d1118] flex items-center justify-center p-2 overflow-hidden">
                      {modalLogoPath && !modalLogoBroken ? (
                        <img
                          src={modalLogoPath}
                          alt={`Logo ${officialName} (${selectedSeason})`}
                          onError={() => markLogoBroken(modalBrokenKey)}
                          className="max-h-10 sm:max-h-12 max-w-full object-contain"
                        />
                      ) : (
                        <ImageOff className="h-5 w-5 text-slate-400 dark:text-slate-500" aria-hidden="true" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#c8100a] dark:text-[#ff4d45]">
                          Fórmula 1 • Temporada {selectedSeason}
                        </span>
                        <span className="inline-flex items-center rounded-full border border-slate-900/15 bg-slate-100 px-2.5 py-0.5 text-[10.5px] font-mono font-semibold uppercase text-slate-700 dark:border-white/15 dark:bg-[#1b2230] dark:text-slate-300">
                          {statusBadgeLabel}
                        </span>
                      </div>
                      <DialogTitle className="text-xl sm:text-2xl font-bold leading-snug text-slate-900 dark:text-white mt-1">
                        {officialName}
                      </DialogTitle>
                      {registeredName && officialName !== registeredName && (
                        <DialogDescription className="text-xs sm:text-[13px] text-slate-600 dark:text-slate-300 mt-0.5">
                          Registro no manifesto: {registeredName}
                        </DialogDescription>
                      )}
                    </div>
                  </div>
                </DialogHeader>

                <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-4">
                  {narrative?.headline && (
                    <p className="text-sm sm:text-[15px] leading-relaxed text-slate-700 dark:text-slate-200 border-l-[3px] border-[#e10600] pl-3.5 py-0.5">
                      {narrative.headline}
                    </p>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-sm">
                    <div className="rounded-xl border border-slate-900/10 bg-[#f4f5f7] p-3 sm:p-3.5 space-y-1 dark:border-white/10 dark:bg-[#1b2230]">
                      <div className="flex items-center gap-1.5 text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                        <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Sede</span>
                      </div>
                      <div className="text-[13px] sm:text-sm font-semibold text-slate-900 dark:text-white leading-snug">{identity.base}</div>
                    </div>
                    <div className="rounded-xl border border-slate-900/10 bg-[#f4f5f7] p-3 sm:p-3.5 space-y-1 dark:border-white/10 dark:bg-[#1b2230]">
                      <div className="flex items-center gap-1.5 text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                        <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{identity.chassis ? "Chassi & Motor" : "Motor"}</span>
                      </div>
                      <div className="text-[13px] sm:text-sm font-semibold text-slate-900 dark:text-white leading-snug">
                        {identity.chassis ? `${identity.chassis} • ${identity.engine}` : identity.engine}
                      </div>
                    </div>
                    <div className="rounded-xl border border-slate-900/10 bg-[#f4f5f7] p-3 sm:p-3.5 space-y-1 dark:border-white/10 dark:bg-[#1b2230]">
                      <div className="flex items-center gap-1.5 text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                        <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{identity.teamPrincipal ? "Chefia / Fundação" : "Fundação"}</span>
                      </div>
                      <div className="text-[13px] sm:text-sm font-semibold text-slate-900 dark:text-white leading-snug">
                        {identity.teamPrincipal
                          ? `${identity.teamPrincipal} • ${identity.founded}`
                          : identity.founded}
                      </div>
                    </div>
                  </div>

                  <Tabs
                    value={activeModalTab}
                    onValueChange={(value) =>
                      setActiveModalTab(value as "historia" | "campanha" | "numeros")
                    }
                    className="flex flex-col gap-3.5"
                  >
                    <TabsList className="w-full h-auto grid grid-cols-3 shrink-0 rounded-xl border border-slate-900/10 bg-[#f4f5f7] p-1 dark:border-white/10 dark:bg-[#0d1118] sticky top-0 z-10">
                      <TabsTrigger
                        value="historia"
                        className="gap-1 sm:gap-1.5 rounded-lg px-1.5 sm:px-3 py-2 text-[11px] sm:text-[13px] font-semibold text-slate-600 data-[state=active]:bg-white data-[state=active]:text-slate-900 data-[state=active]:shadow-sm dark:text-slate-300 dark:data-[state=active]:bg-[#232b3b] dark:data-[state=active]:text-white cursor-pointer"
                      >
                        <BookOpen className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
                        <span>História</span>
                      </TabsTrigger>
                      <TabsTrigger
                        value="campanha"
                        className="gap-1 sm:gap-1.5 rounded-lg px-1.5 sm:px-3 py-2 text-[11px] sm:text-[13px] font-semibold text-slate-600 data-[state=active]:bg-white data-[state=active]:text-slate-900 data-[state=active]:shadow-sm dark:text-slate-300 dark:data-[state=active]:bg-[#232b3b] dark:data-[state=active]:text-white cursor-pointer"
                      >
                        <Flag className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
                        <span>Campanha</span>
                      </TabsTrigger>
                      <TabsTrigger
                        value="numeros"
                        className="gap-1 sm:gap-1.5 rounded-lg px-1 sm:px-3 py-2 text-[10.5px] sm:text-[13px] font-semibold text-slate-600 data-[state=active]:bg-white data-[state=active]:text-slate-900 data-[state=active]:shadow-sm dark:text-slate-300 dark:data-[state=active]:bg-[#232b3b] dark:data-[state=active]:text-white cursor-pointer whitespace-nowrap"
                      >
                        <Trophy className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0" aria-hidden="true" />
                        <span>Números &amp; Fontes</span>
                      </TabsTrigger>
                    </TabsList>

                    <div className="space-y-4">
                    <TabsContent value="historia" className="space-y-3.5 mt-0">
                      {narrativeLoading ? (
                        <div className="space-y-2.5 py-2" role="status" aria-label="Carregando narrativa histórica">
                          <div className="h-16 rounded-xl bg-slate-200 dark:bg-white/10 animate-pulse" />
                          <div className="h-24 rounded-xl bg-slate-200 dark:bg-white/10 animate-pulse" />
                        </div>
                      ) : narrativeError ? (
                        <div
                          role="alert"
                          className="rounded-xl border border-[#e10600]/40 bg-[#f4f5f7] dark:bg-[#1b2230] p-4 space-y-2.5 text-sm"
                        >
                          <p className="flex items-start gap-2 text-slate-800 dark:text-slate-200">
                            <AlertCircle className="h-4 w-4 shrink-0 text-[#e10600]" />
                            <span>{narrativeError}</span>
                          </p>
                          <button
                            type="button"
                            onClick={() => void loadNarrativeForSeason(selectedSeason)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-900/20 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 hover:bg-slate-100 dark:border-white/20 dark:bg-[#232b3b] dark:text-white dark:hover:bg-white/10 cursor-pointer"
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                            Tentar novamente
                          </button>
                        </div>
                      ) : narrative ? (
                        <>
                          {narrative.photos && narrative.photos.length > 0 && (
                            <div className="grid grid-cols-1 gap-3.5">
                              {narrative.photos.map((photo) => (
                                <figure
                                  key={photo.url}
                                  className="rounded-xl border border-slate-900/10 bg-[#f4f5f7] dark:border-white/10 dark:bg-[#1b2230] overflow-hidden"
                                >
                                  <img
                                    src={photo.url}
                                    alt={photo.alt}
                                    className="w-full max-h-56 object-cover"
                                  />
                                  <figcaption className="p-3 text-xs text-slate-600 dark:text-slate-300 space-y-1">
                                    <p className="text-slate-800 dark:text-slate-100">{photo.caption}</p>
                                    <p className="font-mono text-[11px]">
                                      Crédito: {photo.credit} • Licença: {photo.license}
                                    </p>
                                  </figcaption>
                                </figure>
                              ))}
                            </div>
                          )}

                          <div className="space-y-3 text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                            <section className="rounded-xl border border-slate-900/10 bg-[#f4f5f7] p-3.5 sm:p-4 space-y-1.5 dark:border-white/10 dark:bg-[#1b2230]">
                              <h4 className="font-mono text-[11.5px] sm:text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                                Contexto e Trajetória
                              </h4>
                              <p>{narrative.sections.context}</p>
                            </section>

                            {narrative.sections.preparation && (
                              <section className="rounded-xl border border-slate-900/10 bg-[#f4f5f7] p-3.5 sm:p-4 space-y-1.5 dark:border-white/10 dark:bg-[#1b2230]">
                                <h4 className="font-mono text-[11.5px] sm:text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                                  Preparação para a Temporada
                                </h4>
                                <p>{narrative.sections.preparation}</p>
                              </section>
                            )}

                            <section className="rounded-xl border border-slate-900/10 bg-[#f4f5f7] p-3.5 sm:p-4 space-y-1.5 dark:border-white/10 dark:bg-[#1b2230]">
                              <h4 className="font-mono text-[11.5px] sm:text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                                Carro, Motor e Evolução Técnica
                              </h4>
                              <p>{narrative.sections.technical}</p>
                            </section>

                            <section className="rounded-xl border border-slate-900/10 bg-[#f4f5f7] p-3.5 sm:p-4 space-y-1.5 dark:border-white/10 dark:bg-[#1b2230]">
                              <h4 className="font-mono text-[11.5px] sm:text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                                Pilotos e Episódios Marcantes
                              </h4>
                              <p>{narrative.sections.drivers_and_episodes}</p>
                            </section>

                            <section className="rounded-xl border border-slate-900/10 bg-[#f4f5f7] p-3.5 sm:p-4 space-y-1.5 dark:border-white/10 dark:bg-[#1b2230]">
                              <h4 className="font-mono text-[11.5px] sm:text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                                Resultado Final e Legado
                              </h4>
                              <p>{narrative.sections.legacy}</p>
                            </section>
                          </div>

                          {narrative.editorial_notes && (
                            <div className="rounded-xl border border-slate-900/10 bg-[#f4f5f7] p-3.5 text-xs sm:text-[13px] text-slate-700 dark:border-white/10 dark:bg-[#1b2230] dark:text-slate-300 flex items-start gap-2.5">
                              <Info className="h-4 w-4 shrink-0 mt-0.5 text-[#c8100a] dark:text-[#ff4d45]" aria-hidden="true" />
                              <span>{narrative.editorial_notes}</span>
                            </div>
                          )}
                        </>
                      ) : (
                        <div className="rounded-xl border border-slate-900/10 bg-[#f4f5f7] p-4 space-y-2 text-sm text-slate-700 dark:border-white/10 dark:bg-[#1b2230] dark:text-slate-300">
                          <p className="font-semibold text-slate-900 dark:text-white">
                            Narrativa editorial em curadoria
                          </p>
                          <p className="leading-relaxed">
                            O relato histórico detalhado de <strong className="text-slate-900 dark:text-white">{officialName}</strong> na temporada{" "}
                            <strong className="text-slate-900 dark:text-white">{selectedSeason}</strong> ainda está em fase de pesquisa e revisão documental.
                          </p>
                          {identity.anachronismPrevented && (
                            <p className="text-xs sm:text-[13px]">
                              Metadados da equipe moderna foram omitidos para evitar anacronismo histórico nesta temporada.
                            </p>
                          )}
                          <p className="text-xs sm:text-[13px]">
                            Consulte a aba <strong className="text-slate-900 dark:text-white">Números &amp; Fontes</strong> para ver a classificação e os pilotos disponíveis na API oficial.
                          </p>
                        </div>
                      )}
                    </TabsContent>

                    <TabsContent value="campanha" className="space-y-3 mt-0">
                      {narrative?.sections.campaign_highlights &&
                      narrative.sections.campaign_highlights.length > 0 ? (
                        <div className="space-y-2.5">
                          {narrative.sections.campaign_highlights.map((item, idx) => (
                            <div
                              key={`${item.round ?? idx}-${item.gp}`}
                              className="rounded-xl border border-slate-900/10 bg-[#f4f5f7] p-3.5 sm:p-4 space-y-1.5 text-sm dark:border-white/10 dark:bg-[#1b2230]"
                            >
                              <div className="flex flex-wrap items-center gap-2">
                                {item.round != null && (
                                  <span className="font-mono text-[11px] font-bold uppercase px-2 py-0.5 rounded-md bg-white border border-slate-900/15 text-slate-700 dark:bg-[#232b3b] dark:border-white/15 dark:text-slate-200">
                                    Etapa {item.round}
                                  </span>
                                )}
                                <strong className="text-slate-900 dark:text-white">{item.gp}</strong>
                              </div>
                              <p className="text-slate-800 dark:text-slate-200 leading-relaxed">{item.summary}</p>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="rounded-xl border border-slate-900/10 bg-[#f4f5f7] p-4 text-sm text-slate-700 dark:border-white/10 dark:bg-[#1b2230] dark:text-slate-300 space-y-1.5">
                          <p className="font-semibold text-slate-900 dark:text-white">
                            Cronologia corrida a corrida em curadoria
                          </p>
                          <p>
                            Ainda não há resumo etapa por etapa publicado para {officialName} em {selectedSeason}.
                          </p>
                        </div>
                      )}
                    </TabsContent>

                    <TabsContent value="numeros" className="space-y-4 mt-0">
                      {standingsLoading ? (
                        <div className="space-y-2.5 py-2" role="status" aria-label="Carregando histórico da temporada">
                          <div className="h-16 rounded-xl bg-slate-200 dark:bg-white/10 animate-pulse" />
                          <div className="h-24 rounded-xl bg-slate-200 dark:bg-white/10 animate-pulse" />
                        </div>
                      ) : standingsError ? (
                        <div
                          role="alert"
                          className="rounded-xl border border-[#e10600]/40 bg-[#f4f5f7] dark:bg-[#1b2230] p-4 space-y-2.5 text-sm"
                        >
                          <p className="flex items-start gap-2 text-slate-800 dark:text-slate-200">
                            <AlertCircle className="h-4 w-4 shrink-0 text-[#e10600]" />
                            <span>{standingsError}</span>
                          </p>
                          <button
                            type="button"
                            onClick={() => void loadStandingsForSeason(selectedSeason)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-900/20 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 hover:bg-slate-100 dark:border-white/20 dark:bg-[#232b3b] dark:text-white dark:hover:bg-white/10 cursor-pointer"
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                            Tentar novamente
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="space-y-2.5">
                            <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                              <Trophy className="h-4 w-4 text-amber-500 dark:text-amber-400" aria-hidden="true" />
                              <span>
                                {getSeasonClassificationTitle(selectedSeason)} ({selectedSeason})
                              </span>
                            </h4>

                            {preConstructors && (
                              <p className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-xs sm:text-[13px] text-amber-900 dark:text-amber-200">
                                {getSeasonClassificationNote(selectedSeason)}
                              </p>
                            )}

                            {teamStanding ? (
                              <div className="rounded-xl border border-slate-900/10 bg-[#f4f5f7] p-3.5 sm:p-4 space-y-2 dark:border-white/10 dark:bg-[#1b2230]">
                                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-sm">
                                  <div>
                                    <span className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">Posição</span>
                                    <strong className="font-mono text-base font-bold text-slate-900 dark:text-white">
                                      {teamStanding.excluded
                                        ? teamStanding.position_text || "EXCL"
                                        : teamStanding.position != null
                                          ? `${teamStanding.position}º`
                                          : "Indisp."}
                                    </strong>
                                  </div>
                                  <div>
                                    <span className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">Pontos</span>
                                    <strong className="font-mono text-base font-bold text-slate-900 dark:text-white">{teamStanding.points}</strong>
                                  </div>
                                  <div>
                                    <span className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">Vitórias</span>
                                    <strong className="font-mono text-base font-bold text-slate-900 dark:text-white">{teamStanding.wins}</strong>
                                  </div>
                                  <div>
                                    <span className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">Pódios</span>
                                    <strong className="font-mono text-base font-bold text-slate-900 dark:text-white">{teamStanding.podiums}</strong>
                                  </div>
                                  <div>
                                    <span className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">Corridas</span>
                                    <strong className="font-mono text-base font-bold text-slate-900 dark:text-white">{teamStanding.races}</strong>
                                  </div>
                                </div>
                                {teamStanding.sanction_note && (
                                  <p className="text-xs text-amber-700 dark:text-amber-300">{teamStanding.sanction_note}</p>
                                )}
                              </div>
                            ) : (
                              <p className="rounded-xl border border-slate-900/10 bg-[#f4f5f7] p-3.5 text-sm text-slate-700 dark:border-white/10 dark:bg-[#1b2230] dark:text-slate-300">
                                {preConstructors
                                  ? "Classificação operacional indisponível para esta equipe na temporada (Mundial de Construtores instituído em 1958)."
                                  : `Classificação de construtores indisponível para esta equipe na temporada ${selectedSeason}.`}
                              </p>
                            )}
                          </div>

                          <div className="space-y-2.5">
                            <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                              <Users className="h-4 w-4" aria-hidden="true" />
                              <span>Pilotos na Temporada ({selectedSeason})</span>
                            </h4>

                            {teamDrivers.length > 0 ? (
                              <div className="space-y-2">
                                {teamDrivers.map((driver) => (
                                  <div
                                    key={driver.driver_id ?? `${driver.position}-${driver.driver_name}`}
                                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-900/10 bg-[#f4f5f7] px-3.5 py-2.5 text-[13px] sm:text-sm dark:border-white/10 dark:bg-[#1b2230]"
                                  >
                                    <div className="flex items-center gap-2.5 min-w-0">
                                      <span className="font-mono font-bold text-xs px-2 py-0.5 rounded-md bg-white border border-slate-900/15 text-slate-800 dark:bg-[#232b3b] dark:border-white/15 dark:text-slate-100 shrink-0">
                                        {driver.position != null ? `${driver.position}º` : "-"}
                                      </span>
                                      <span className="font-semibold text-slate-900 dark:text-white truncate">{driver.driver_name}</span>
                                    </div>
                                    <span className="font-mono font-bold text-slate-900 dark:text-white shrink-0">
                                      {driver.points != null ? `${driver.points} pts` : "Dados incompletos"}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <p className="rounded-xl border border-slate-900/10 bg-[#f4f5f7] p-3.5 text-sm text-slate-700 dark:border-white/10 dark:bg-[#1b2230] dark:text-slate-300">
                                Dados de pilotos indisponíveis ou incompletos para esta equipe em {selectedSeason}.
                              </p>
                            )}
                          </div>
                        </>
                      )}

                      <div className="space-y-2.5">
                        <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                          <BookOpen className="h-4 w-4" aria-hidden="true" />
                          <span>Fontes e Referências</span>
                        </h4>

                        {narrative && narrative.sources.length > 0 ? (
                          <ul className="space-y-2">
                            {narrative.sources.map((src) => (
                              <li
                                key={src.url}
                                className="rounded-xl border border-slate-900/10 bg-[#f4f5f7] px-3.5 py-2.5 text-[13px] sm:text-sm dark:border-white/10 dark:bg-[#1b2230]"
                              >
                                <a
                                  href={src.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 font-semibold text-[#c8100a] dark:text-[#ff645e] hover:underline"
                                >
                                  <span>{src.title}</span>
                                  <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                </a>
                                <div className="text-[11px] font-mono text-slate-600 dark:text-slate-300 mt-1">
                                  {src.publisher} • Verificado em {src.accessed_at}
                                </div>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="rounded-xl border border-slate-900/10 bg-[#f4f5f7] p-3.5 text-sm text-slate-700 dark:border-white/10 dark:bg-[#1b2230] dark:text-slate-300">
                            Referências documentais em curadoria para {officialName} ({selectedSeason}).
                          </p>
                        )}
                      </div>
                    </TabsContent>
                    </div>
                  </Tabs>
                </div>
              </div>
            )
          })()}
        </DialogContent>
      </Dialog>
    </section>
  )
}
