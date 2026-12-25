import { useEffect, useRef, useState } from "react"
import { Link, NavLink, Outlet, useLocation } from "react-router-dom"
import { useTheme } from "next-themes"
import {
  Menu,
  X,
  Users,
  Trophy,
  Flag,
  Calendar,
  Radio,
  Sparkles,
  GitCompare,
  ShieldAlert,
  BookOpen,
} from "lucide-react"

import { api } from "@/lib/api"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import { UserProfile } from "@/components/user-profile"
import { ModeToggle } from "@/components/mode-toggle"
import { TeamThemeSelector, THEMES } from "@/components/team-theme-selector"
import { Tabs as TabsPrimitive } from "radix-ui"
import { useAppStore } from "@/store"
import { useSeasons } from "@/hooks/use-seasons"
import { resolveEffectiveSeason } from "@/lib/season-progress"
import { SERIES_NAMES, type SeriesCategory } from "@/lib/series"
import { RadioPlayer } from "@/components/radio-player"
import { AlemDaPistaLogo } from "@/components/alem-da-pista-logo"

const editorialAnchors = [
  { href: "#noticias", label: "Notícias" },
  { href: "#highlights-heading", label: "Melhores Momentos" },
  { href: "#standings-heading", label: "Classificação" },
  { href: "#hall-dos-campeoes", label: "Hall dos Campeões" },
  { href: "#acervo-historico", label: "Acervo Histórico" },
]

const navItems = [
  { to: "/pilotos", label: "Pilotos", icon: Users },
  { to: "/equipes", label: "Equipes", icon: Trophy },
  { to: "/circuitos", label: "Resultados", icon: Flag },
  { to: "/calendario", label: "Calendário", icon: Calendar },
  { to: "/live", label: "Ao Vivo", icon: Radio },
  { to: "/bolao", label: "Bolão", icon: Sparkles },
  { to: "/comparar", label: "Comparar", icon: GitCompare },
  { to: "/novatos", label: "Novatos na F1", icon: BookOpen, isHighlight: true },
]


function HealthBadge() {
  const [status, setStatus] = useState<"checking" | "online" | "offline">(
    "checking",
  )

  useEffect(() => {
    api
      .health()
      .then(() => setStatus("online"))
      .catch(() => setStatus("offline"))
  }, [])

  if (status === "checking") {
    return (
      <Badge
        variant="outline"
        className="text-[var(--eh-text-muted)] border-[var(--eh-border-medium)] bg-transparent"
      >
        API: verificando…
      </Badge>
    )
  }
  if (status === "online") {
    return (
      <Badge className="gap-1.5 bg-[var(--eh-surface-elevated)] hover:bg-[var(--eh-surface-hover)] text-[var(--eh-text)] border-[var(--eh-border-fine)]">
        <span className="size-1.5 rounded-full bg-emerald-500" />
        API online
      </Badge>
    )
  }
  return (
    <Badge variant="destructive" className="gap-1.5">
      <span className="size-1.5 rounded-full bg-current" />
      API offline
    </Badge>
  )
}

function HealthDot() {
  const [status, setStatus] = useState<"checking" | "online" | "offline">(
    "checking",
  )

  useEffect(() => {
    api
      .health()
      .then(() => setStatus("online"))
      .catch(() => setStatus("offline"))
  }, [])

  return (
    <div
      className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-[var(--eh-surface-elevated)] border border-[var(--eh-border-fine)] text-xs"
      title={`Status da API: ${status}`}
    >
      <span
        className={cn(
          "size-2 rounded-full",
          status === "online" && "bg-emerald-500 animate-pulse",
          status === "checking" && "bg-amber-500 animate-ping",
          status === "offline" && "bg-rose-500",
        )}
      />
      <span className="text-[10px] uppercase font-bold text-[var(--eh-text-muted)]">API</span>
    </div>
  )
}

function F1Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 320 80" className={className} fill="currentColor">
      <path d="M45.2583 80L80.7417 45.575H80.7333C94.7167 32.0167 100.392 29.9583 127.058 29.9583H233.408L264.008 0H123.025C87.3333 0 77.2417 3.4 56.3083 24.1167L0 80H45.2583ZM127.7 34.7417H228.842L200.792 62.7917H128.225C114.925 62.7917 111.983 63.4167 105.383 70.0167L95.4 80H53.4333L84.4583 48.975C96.6417 36.8 100.842 34.7417 127.7 34.7417ZM320 0L239.783 80H190.175L270.175 0H320Z" />
    </svg>
  )
}

function F2Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="25 0 475 160" className={className} fill="currentColor">
      <path d="m380.29 156.2c12.981-0.16226 23.042-3.9755 30.506-8.5839 11.213-6.9288 16.389-15.496 17.07-16.535l13.403-20.738h-124.59l5.7118-8.8435h94.585c24.778 0 37.873-12.365 43.195-20.608 3.3264-5.1601 35.098-54.359 35.098-54.359 3.6348-5.6469 7.4967-14.198 1.9472-21.03-1.6551-2.1744-5.1276-5.0952-12.316-5.0952h-136.13c-24.778 0-37.873 12.365-43.195 20.608-3.3265 5.1601-16.34 25.249-16.34 25.249h124.41l-5.7118 8.8435h-93.125c-12.981 0.16227-23.042 3.9755-30.506 8.5839-11.213 6.9288-16.389 15.496-17.07 16.535l-0.0487 0.08113c-0.95735 1.4442-48.923 75.876-48.923 75.876h162.04zm-108.2-109.92 29.597-45.856h-131.26c-41.183 0-61.84 33.622-61.84 33.622l-78.845 122.15h68.882l35.65-55.219h72.565c24.778 0 37.873-12.365 43.195-20.608 3.3265-5.1601 16.34-25.249 16.34-25.249h-102.5l5.7118-8.8435z" />
    </svg>
  )
}

function F3Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="25 0 475 160" className={className} fill="currentColor">
      <path d="m272.09 46.273 29.597-45.856h-131.26c-41.183 0-61.84 33.622-61.84 33.622l-78.845 122.15h68.882l35.65-55.219h72.565c24.778 0 37.873-12.365 43.195-20.608 3.3265-5.1601 16.34-25.249 16.34-25.249h-102.5l5.7118-8.8435zm155.84 84.719c2.1581-3.2615 67.34-104.45 67.34-104.45 3.6348-5.6469 7.4967-14.198 1.9472-21.03-1.6551-2.1744-5.1276-5.0952-12.316-5.0952h-136.13c-24.778 0-37.873 12.365-43.195 20.608-3.3264 5.1601-16.34 25.249-16.34 25.249h124.41l-5.7118 8.8435h-124.41l-29.938 46.392h124.41l-5.7118 8.8435h-124.41l-29.614 45.856h162.02c12.981-0.16226 23.042-3.9755 30.506-8.5839 11.213-6.9288 16.389-15.496 17.07-16.535l0.0487-0.0811z" />
    </svg>
  )
}

export function Layout() {
  const { series, setSeries, season, teamTheme, user } = useAppStore()
  const { resolvedTheme } = useTheme()
  const location = useLocation()
  const isHomePage = location.pathname === "/"
  const editorialSeries: SeriesCategory =
    series === "f2" || series === "f3" ? series : "f1"
  const editorialSeriesName =
    SERIES_NAMES[editorialSeries] ?? editorialSeries.toUpperCase()
  const seasons = useSeasons(editorialSeries)
  const effectiveSeason = resolveEffectiveSeason(season, series, seasons)
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const [prevPathname, setPrevPathname] = useState(location.pathname)
  const headerRef = useRef<HTMLElement | null>(null)
  const [mobileDrawerTop, setMobileDrawerTop] = useState(95)

  useEffect(() => {
    const syncHeaderBottom = () => {
      const bottom = headerRef.current?.getBoundingClientRect().bottom
      if (typeof bottom === "number" && Number.isFinite(bottom) && bottom > 0) {
        setMobileDrawerTop(Math.round(bottom))
      }
    }
    syncHeaderBottom()
    window.addEventListener("resize", syncHeaderBottom)
    return () => window.removeEventListener("resize", syncHeaderBottom)
  }, [isMobileMenuOpen, isHomePage, location.pathname])

  // Close mobile menu on page navigation without cascading effect renders
  if (prevPathname !== location.pathname) {
    setPrevPathname(location.pathname)
    setIsMobileMenuOpen(false)
  }

  useEffect(() => {
    const html = document.documentElement
    // Remove old hardcoded team themes if they exist
    html.classList.forEach((cls) => {
      if (cls.startsWith("theme-")) html.classList.remove(cls)
    })

    const themeObj = THEMES.find((t) => t.id === teamTheme)
    
    if (themeObj && themeObj.id !== "default" && themeObj.color) {
      // Accent color powers the primary UI elements (buttons, active states)
      const activeAccent = themeObj.accent || themeObj.color;
      
      html.style.setProperty("--primary", activeAccent);
      html.style.setProperty("--ring", activeAccent);
      
      // Base color powers the ambient background and glowing borders
      const activeBase = resolvedTheme === "dark" ? themeObj.darkColor : themeObj.color;
      const r = parseInt(activeBase.slice(1,3), 16);
      const g = parseInt(activeBase.slice(3,5), 16);
      const b = parseInt(activeBase.slice(5,7), 16);
      
      const bgOpacity = resolvedTheme === "dark" ? "0.15" : "0.08";
      html.style.setProperty("--team-bg-color", `rgba(${r}, ${g}, ${b}, ${bgOpacity})`);
      html.style.setProperty("--team-border-color", activeAccent);
      html.style.setProperty("--team-glow", `rgba(${parseInt(activeAccent.slice(1,3),16)}, ${parseInt(activeAccent.slice(3,5),16)}, ${parseInt(activeAccent.slice(5,7),16)}, 0.4)`);

      html.classList.add("theme-active"); // Flag to activate deep CSS rules
    } else {
      // Reset to default tailwind values from index.css
      html.style.removeProperty("--primary");
      html.style.removeProperty("--ring");
      html.style.removeProperty("--team-bg-color");
      html.style.removeProperty("--team-border-color");
      html.style.removeProperty("--team-glow");
      html.style.removeProperty("--team-text");
      html.classList.remove("theme-active");
    }
  }, [teamTheme, resolvedTheme])

  const themeObj = THEMES.find((t) => t.id === teamTheme);
  const isThemed = themeObj && themeObj.id !== "default";

  const atmosphericGlow = isThemed
    ? `radial-gradient(ellipse 95% 65% at 50% -8%, var(--team-glow, rgba(225,6,0,0.35)) 0%, color-mix(in srgb, var(--primary) 20%, transparent) 40%, transparent 75%)`
    : `radial-gradient(ellipse 90% 55% at 50% -8%, rgba(225, 6, 0, 0.22) 0%, rgba(30, 41, 59, 0.32) 35%, transparent 75%)`;

  return (
    <div className="min-h-screen relative transition-colors duration-700 overflow-x-clip flex flex-col bg-[#07080c]">
      {/* Iluminação Atmosférica Suave no Topo (Fundo Deep Carbon puro sem tramas ou listras) */}
      <div 
        className="fixed inset-0 pointer-events-none transition-all duration-1000 z-0 team-bg-layer" 
        style={{ 
          backgroundColor: isThemed ? "var(--team-bg-color, transparent)" : "transparent",
          backgroundImage: atmosphericGlow,
          backgroundSize: "100% 100%",
          backgroundRepeat: "no-repeat",
          backgroundPosition: "center top",
          opacity: 0.85,
          transform: "translate3d(0, 0, 0)",
          WebkitTransform: "translate3d(0, 0, 0)",
        }} 
      />

      <header
        ref={headerRef}
        className="editorial-header-shell sticky top-0 z-50 backdrop-blur-xl transition-colors duration-500 team-header-layer"
        style={{
          boxShadow: isThemed ? "0 4px 28px var(--eh-glow)" : undefined,
        }}
      >
        {/* DESKTOP HEADER (MD+) — CAMADA 1: MASTHEAD PRINCIPAL */}
        <div className="mx-auto hidden md:flex items-center justify-between h-14 max-w-6xl min-[1440px]:max-w-[1320px] 2xl:max-w-[1440px] px-3 sm:px-4 2xl:px-6 relative z-10 w-full gap-3 lg:gap-4">
          <Link
            to="/"
            className="flex items-center gap-2.5 hover:opacity-95 transition-opacity shrink-0 group select-none"
            title="Além da Pista - Início"
          >
            <AlemDaPistaLogo className="h-8.5 w-8.5 shrink-0 transition-transform group-hover:scale-105" />
            <div className="flex flex-col text-left">
              <span className="editorial-header-brand text-[22px] lg:text-2xl font-normal whitespace-nowrap leading-none">
                Além da <span>Pista</span>
              </span>
              <span className="hidden xl:block text-[8px] uppercase tracking-[0.11em] text-[var(--eh-text-muted)] font-medium whitespace-nowrap mt-0.5">
                O esporte não termina na linha de chegada
              </span>
            </div>
          </Link>

          <nav
            aria-label="Navegação principal"
            className="flex items-center gap-2 lg:gap-3.5 min-w-0"
          >
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  item.isHighlight
                    ? cn(
                        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider transition-all shrink-0 whitespace-nowrap border",
                        isActive
                          ? "bg-gradient-to-r from-amber-500 to-[#E10600] text-white border-amber-300 shadow-[0_0_14px_rgba(245,158,11,0.45)]"
                          : "bg-amber-500/12 hover:bg-amber-500/22 text-amber-600 dark:text-amber-300 border-amber-500/35"
                      )
                    : cn("editorial-header-link", isActive && "is-active")
                }
              >
                {item.isHighlight && <BookOpen className="w-3.5 h-3.5 shrink-0" />}
                {item.label}
              </NavLink>
            ))}
            {user?.is_admin && (
              <NavLink
                to="/admin"
                className={({ isActive }) =>
                  cn(
                    "editorial-header-link text-amber-600 dark:text-amber-400",
                    isActive && "is-active"
                  )
                }
              >
                Admin
              </NavLink>
            )}
          </nav>

          <div className="flex items-center gap-1.5 shrink-0">
            <span className="hidden xl:inline-flex">
              <HealthBadge />
            </span>
            <span className="inline-flex xl:hidden">
              <HealthDot />
            </span>
            <UserProfile />
            <TeamThemeSelector />
            <ModeToggle />
          </div>
        </div>

        {/* DESKTOP (MD+) — CAMADA 2: ÂNCORAS EDITORIAIS + SELETOR F1/F2/F3 */}
        <div className="hidden md:block w-full border-t border-[var(--eh-border-fine)]">
          <div
            className={cn(
              "mx-auto max-w-6xl min-[1440px]:max-w-[1320px] 2xl:max-w-[1440px] px-3 sm:px-4 2xl:px-6 min-h-[42px] py-1.5 flex items-center gap-3 select-none",
              isHomePage ? "justify-between" : "justify-center"
            )}
          >
            {isHomePage && (
              <nav
                aria-label="Atalhos editoriais do painel"
                className="flex items-center gap-4 xl:gap-5 min-w-0"
              >
                {editorialAnchors.map((anchor) => (
                  <a
                    key={anchor.href}
                    href={anchor.href}
                    className="editorial-anchor-link"
                  >
                    {anchor.label}
                  </a>
                ))}
              </nav>
            )}

            <TabsPrimitive.Root
              value={series}
              onValueChange={setSeries}
              className="pointer-events-auto shrink-0 w-[196px] lg:w-[216px]"
            >
              <TabsPrimitive.List className="h-8 grid w-full grid-cols-3 p-0.5 rounded-lg bg-[var(--eh-surface-elevated)] border border-[var(--eh-border-fine)]">
                <TabsPrimitive.Trigger
                  value="f1"
                  className={cn(
                    "h-full flex items-center justify-center rounded-md transition-all duration-200 font-bold outline-none cursor-pointer",
                    "text-[var(--eh-text-muted)] hover:text-[var(--eh-text)] hover:bg-[var(--eh-surface-hover)]",
                    "data-[state=active]:bg-[#E10600] data-[state=active]:text-white data-[state=active]:shadow-[0_0_12px_rgba(225,6,0,0.6)]"
                  )}
                  title="Formula 1"
                >
                  <F1Logo className="h-3 lg:h-3.5 w-auto" />
                </TabsPrimitive.Trigger>
                <TabsPrimitive.Trigger
                  value="f2"
                  className={cn(
                    "h-full flex items-center justify-center rounded-md transition-all duration-200 font-bold outline-none cursor-pointer",
                    "text-[var(--eh-text-muted)] hover:text-[var(--eh-text)] hover:bg-[var(--eh-surface-hover)]",
                    "data-[state=active]:bg-[#0090D0] data-[state=active]:text-white data-[state=active]:shadow-[0_0_12px_rgba(0,144,208,0.6)]"
                  )}
                  title="FIA Formula 2"
                >
                  <F2Logo className="h-3 lg:h-3.5 w-auto" />
                </TabsPrimitive.Trigger>
                <TabsPrimitive.Trigger
                  value="f3"
                  className={cn(
                    "h-full flex items-center justify-center rounded-md transition-all duration-200 font-bold outline-none cursor-pointer",
                    "text-[var(--eh-text-muted)] hover:text-[var(--eh-text)] hover:bg-[var(--eh-surface-hover)]",
                    "data-[state=active]:bg-[#F9A01B] data-[state=active]:text-white data-[state=active]:shadow-[0_0_12px_rgba(249,160,27,0.6)]"
                  )}
                  title="FIA Formula 3"
                >
                  <F3Logo className="h-3 lg:h-3.5 w-auto" />
                </TabsPrimitive.Trigger>
              </TabsPrimitive.List>
            </TabsPrimitive.Root>
          </div>
        </div>

        {/* MOBILE HEADER BAR (< MD) — FAIXA 1: MARCA E CONTROLES */}
        <div className="mx-auto flex md:hidden h-13 w-full items-center justify-between px-2.5 min-[360px]:px-3 relative z-10 gap-1.5 min-[360px]:gap-2">
          <Link
            to="/"
            className="flex items-center gap-1.5 min-[360px]:gap-2 min-w-0 flex-1"
            onClick={() => setIsMobileMenuOpen(false)}
          >
            <AlemDaPistaLogo className="h-7 w-7 min-[360px]:h-8 min-[360px]:w-8 shrink-0" />
            <div className="flex flex-col text-left min-w-0">
              <span className="editorial-header-brand text-lg min-[360px]:text-xl font-normal whitespace-nowrap truncate">
                Além da <span>Pista</span>
              </span>
              <span className="hidden min-[430px]:block text-[7.5px] uppercase tracking-[0.07em] text-[var(--eh-text-muted)] font-medium truncate max-w-[180px]">
                O esporte não termina na linha de chegada
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-1 shrink-0">
            <HealthDot />
            <TeamThemeSelector />
            <ModeToggle />
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className={cn(
                "flex items-center justify-center w-9 h-9 rounded-lg transition-all duration-200 border cursor-pointer shrink-0",
                isMobileMenuOpen
                  ? "bg-[var(--eh-surface-hover)] border-[var(--eh-border-medium)] text-[var(--eh-text)]"
                  : "bg-[var(--eh-surface-elevated)] border-[var(--eh-border-fine)] text-[var(--eh-text-muted)] hover:text-[var(--eh-text)] hover:bg-[var(--eh-surface-hover)] active:scale-95"
              )}
              aria-label={isMobileMenuOpen ? "Fechar menu" : "Abrir menu"}
              aria-expanded={isMobileMenuOpen}
            >
              {isMobileMenuOpen ? (
                <X className="h-4.5 w-4.5" />
              ) : (
                <Menu className="h-4.5 w-4.5" />
              )}
            </button>
          </div>
        </div>

        {/* MOBILE (< MD) — FAIXA 2: SELETOR F1/F2/F3 + ATALHOS EDITORIAIS ROLÁVEIS */}
        <div className="flex md:hidden w-full border-t border-[var(--eh-border-fine)] px-3 h-10 items-center justify-between gap-2.5 relative z-10">
          <TabsPrimitive.Root
            value={series}
            onValueChange={setSeries}
            className="w-[132px] shrink-0 pointer-events-auto"
          >
            <TabsPrimitive.List className="h-7 grid w-full grid-cols-3 p-0.5 rounded-lg bg-[var(--eh-surface-elevated)] border border-[var(--eh-border-fine)]">
              <TabsPrimitive.Trigger
                value="f1"
                className={cn(
                  "h-full flex items-center justify-center rounded-md transition-all duration-200 font-bold outline-none cursor-pointer",
                  "text-[var(--eh-text-muted)] hover:text-[var(--eh-text)]",
                  "data-[state=active]:bg-[#E10600] data-[state=active]:text-white data-[state=active]:shadow-[0_0_10px_rgba(225,6,0,0.6)]"
                )}
                title="Formula 1"
              >
                <F1Logo className="h-2.5 w-auto" />
              </TabsPrimitive.Trigger>
              <TabsPrimitive.Trigger
                value="f2"
                className={cn(
                  "h-full flex items-center justify-center rounded-md transition-all duration-200 font-bold outline-none cursor-pointer",
                  "text-[var(--eh-text-muted)] hover:text-[var(--eh-text)]",
                  "data-[state=active]:bg-[#0090D0] data-[state=active]:text-white data-[state=active]:shadow-[0_0_10px_rgba(0,144,208,0.6)]"
                )}
                title="FIA Formula 2"
              >
                <F2Logo className="h-2.5 w-auto" />
              </TabsPrimitive.Trigger>
              <TabsPrimitive.Trigger
                value="f3"
                className={cn(
                  "h-full flex items-center justify-center rounded-md transition-all duration-200 font-bold outline-none cursor-pointer",
                  "text-[var(--eh-text-muted)] hover:text-[var(--eh-text)]",
                  "data-[state=active]:bg-[#F9A01B] data-[state=active]:text-white data-[state=active]:shadow-[0_0_10px_rgba(249,160,27,0.6)]"
                )}
                title="FIA Formula 3"
              >
                <F3Logo className="h-2.5 w-auto" />
              </TabsPrimitive.Trigger>
            </TabsPrimitive.List>
          </TabsPrimitive.Root>

          {isHomePage ? (
            <nav
              aria-label="Atalhos editoriais do painel"
              className="editorial-anchor-strip flex-1 min-w-0 flex items-center gap-3.5 overflow-x-auto no-scrollbar pr-3"
            >
              {editorialAnchors.map((anchor) => (
                <a
                  key={anchor.href}
                  href={anchor.href}
                  className="editorial-anchor-link text-[11px]"
                >
                  {anchor.label}
                </a>
              ))}
            </nav>
          ) : (
            <div
              className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.04em] text-[var(--eh-text-muted)] truncate min-w-0"
              aria-live="polite"
            >
              <span
                className="size-1.5 rounded-full shrink-0"
                style={{ backgroundColor: "var(--eh-accent)" }}
                aria-hidden="true"
              />
              <span className="truncate">
                {editorialSeriesName} &bull; {effectiveSeason}
              </span>
            </div>
          )}
        </div>

      </header>

      {/* MOBILE DRAWER / SHEET OVERLAY (fora de <header> para evitar containing block do backdrop-blur) */}
      {isMobileMenuOpen && (
        <div
          className="editorial-drawer-shell md:hidden fixed inset-x-0 bottom-0 z-[60] backdrop-blur-xl border-t border-[var(--eh-border-fine)] flex flex-col overflow-y-auto overscroll-contain animate-in slide-in-from-top-2 duration-200"
          style={{
            backgroundColor: "var(--eh-drawer-bg)",
            color: "var(--eh-text)",
            top: `${mobileDrawerTop}px`,
          }}
        >
          <div className="p-4 flex flex-col gap-2.5 flex-1 pb-24">
            {isHomePage && (
              <div className="space-y-2 pb-2 border-b border-[var(--eh-border-fine)]">
                <span className="text-[11px] font-bold uppercase tracking-widest text-[var(--eh-text-muted)] px-1">
                  Atalhos do Painel
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {editorialAnchors.map((anchor) => (
                    <a
                      key={anchor.href}
                      href={anchor.href}
                      onClick={() => setIsMobileMenuOpen(false)}
                      className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-[var(--eh-surface-elevated)] border border-[var(--eh-border-fine)] text-[var(--eh-text)] hover:bg-[var(--eh-surface-hover)] transition-colors"
                    >
                      {anchor.label}
                    </a>
                  ))}
                </div>
              </div>
            )}
            <span className="text-[11px] font-bold uppercase tracking-widest text-[var(--eh-text-muted)] px-1 pt-1">
              Navegação
            </span>
            <div className="grid grid-cols-1 gap-1.5">
              {navItems.map((item) => {
                const Icon = item.icon
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        "flex items-center justify-between px-3.5 py-3 rounded-xl text-sm font-semibold transition-all duration-200",
                        item.isHighlight
                          ? isActive
                            ? "bg-gradient-to-r from-amber-500/25 to-[#E10600]/25 text-amber-600 dark:text-amber-200 font-bold border-l-4 border-amber-400"
                            : "bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/30 hover:bg-amber-500/20"
                          : isActive
                          ? "bg-[var(--eh-surface-hover)] text-[var(--eh-text)] font-bold border-l-4 border-[var(--eh-accent)]"
                          : "text-[var(--eh-text-muted)] hover:text-[var(--eh-text)] hover:bg-[var(--eh-surface-elevated)]"
                      )
                    }
                  >
                    <div className="flex items-center gap-3">
                      {Icon && <Icon className="h-4.5 w-4.5 opacity-80" />}
                      <span className="uppercase tracking-wider text-xs">{item.label}</span>
                    </div>
                  </NavLink>
                )
              })}

              {user?.is_admin && (
                <NavLink
                  to="/admin"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      "flex items-center gap-3 px-3.5 py-3 rounded-xl text-xs uppercase tracking-wider font-semibold transition-all duration-200 text-amber-600 dark:text-amber-400",
                      isActive
                        ? "bg-amber-500/20 font-bold border-l-4 border-amber-400"
                        : "hover:bg-amber-500/10"
                    )
                  }
                >
                  <ShieldAlert className="h-4.5 w-4.5 opacity-90" />
                  <span>Painel Admin</span>
                </NavLink>
              )}
            </div>

            <div className="my-2 border-t border-[var(--eh-border-fine)]" />

            <span className="text-[11px] font-bold uppercase tracking-widest text-[var(--eh-text-muted)] px-1">
              Personalização & Conta
            </span>

            <div className="flex flex-col gap-3 p-3.5 bg-[var(--eh-surface-elevated)] rounded-2xl border border-[var(--eh-border-fine)]">
              <div className="flex items-center justify-between">
                <span className="text-xs text-[var(--eh-text-muted)] font-medium">Tema da Equipe:</span>
                <TeamThemeSelector />
              </div>
              <div className="flex items-center justify-between border-t border-[var(--eh-border-fine)] pt-2.5">
                <span className="text-xs text-[var(--eh-text-muted)] font-medium">Sua Conta:</span>
                <UserProfile />
              </div>
              <div className="flex items-center justify-between border-t border-[var(--eh-border-fine)] pt-2.5">
                <span className="text-xs text-[var(--eh-text-muted)] font-medium">Status do Servidor:</span>
                <HealthBadge />
              </div>
            </div>
          </div>
        </div>
      )}
      <main className="mx-auto max-w-6xl lg:max-w-[1260px] min-[1440px]:max-w-[1400px] 2xl:max-w-[1520px] w-full px-3 sm:px-4 2xl:px-6 py-4 sm:py-8 relative z-10 flex-1 pb-24 md:pb-8">
        <Outlet />
      </main>
      {!location.pathname.startsWith("/novatos") && (
        <RadioPlayer hideFloating={isMobileMenuOpen} />
      )}
      <footer className="mx-auto max-w-6xl min-[1440px]:max-w-[1320px] 2xl:max-w-[1440px] w-full px-4 2xl:px-6 pb-24 md:pb-8 relative z-10 text-center space-y-1.5">
        <p className="font-f1 text-sm font-semibold tracking-wider text-foreground">
          ALÉM DA PISTA
        </p>
        <p className="text-xs text-muted-foreground mx-auto max-w-2xl leading-relaxed">
          O esporte não termina na linha de chegada. Informação, educação, análises e acompanhamento ao vivo.
        </p>
      </footer>
    </div>
  )
}
