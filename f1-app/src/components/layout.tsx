import { useEffect, useState } from "react"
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
    return <Badge variant="outline" className="text-white/50 border-white/20">API: verificando…</Badge>
  }
  if (status === "online") {
    return (
      <Badge className="gap-1.5 bg-white/10 hover:bg-white/20 text-white border-white/10">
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
      className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-white/10 border border-white/10 text-xs"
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
      <span className="text-[10px] uppercase font-bold text-white/70">API</span>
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
    <div className="min-h-screen relative transition-colors duration-700 overflow-x-hidden flex flex-col bg-[#07080c]">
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
        className="sticky top-0 z-50 bg-[#07080c]/95 backdrop-blur-xl border-b border-white/10 text-white shadow-2xl transition-colors duration-700 team-header-layer"
        style={{ 
          boxShadow: isThemed ? "0 4px 30px var(--team-glow)" : "none"
        }}
      >
        {/* DESKTOP HEADER (MD+) — EDITORIAL SLIM */}
        <div className="mx-auto hidden md:flex items-center justify-between h-16 max-w-7xl px-4 lg:px-6 relative z-10 w-full gap-4">
          {/* LOGO OFICIAL APEX MASTER E NOME OFICIAL */}
          <Link to="/" className="flex items-center gap-3 hover:opacity-95 transition-opacity shrink-0 group select-none" title="Além da Pista - Início">
            <AlemDaPistaLogo className="h-10 w-10 shrink-0 transition-transform group-hover:scale-105" />
            <div className="flex flex-col text-left">
              <span className="font-f1 text-base lg:text-lg font-black tracking-wider text-white leading-none">
                ALÉM DA PISTA
              </span>
              <span className="text-[9px] uppercase tracking-[0.18em] text-white/70 font-sans font-medium mt-0.5">
                O esporte não termina na linha de chegada
              </span>
            </div>
          </Link>

          {/* CÁPSULA PILL DE NAVEGAÇÃO FLUTUANTE COMPACTA E UNIFORME */}
          <div className="w-fit max-w-full">
            <nav className="w-fit max-w-full h-11 rounded-full bg-[#101015]/85 border border-white/15 backdrop-blur-xl px-3.5 lg:px-4 flex items-center justify-center gap-2 lg:gap-3 shadow-[0_6px_24px_rgba(0,0,0,0.5)]">
              <div className="flex items-center gap-1.5 lg:gap-2.5 min-w-0">
                {navItems.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) =>
                      cn(
                        "flex items-center gap-1.5 font-f1 uppercase text-[11px] lg:text-xs xl:text-[13px] tracking-wider transition-all shrink-0 whitespace-nowrap px-2 py-1 rounded-md",
                        item.isHighlight
                          ? isActive
                            ? "px-3 py-1 rounded-full bg-gradient-to-r from-amber-500 to-[#E10600] text-white font-black border border-amber-200 shadow-[0_0_18px_rgba(245,158,11,0.65)]"
                            : "px-3 py-1 rounded-full bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 hover:text-amber-200 font-extrabold border border-amber-400/50 shadow-[0_0_12px_rgba(245,158,11,0.28)]"
                          : isActive
                          ? "text-white font-bold bg-white/10"
                          : "text-white/70 font-semibold hover:text-white hover:bg-white/5"
                      )
                    }
                  >
                    {item.isHighlight && <BookOpen className="w-3.5 h-3.5 text-amber-300 shrink-0" />}
                    {item.label}
                  </NavLink>
                ))}
                {user?.is_admin && (
                  <NavLink
                    to="/admin"
                    className={({ isActive }) =>
                      cn(
                        "flex items-center font-f1 uppercase text-[11px] lg:text-xs tracking-wider font-semibold transition-all hover:text-amber-500 shrink-0 whitespace-nowrap px-2 py-1 rounded-md",
                        isActive ? "text-amber-500 font-bold bg-amber-500/10" : "text-amber-500/70"
                      )
                    }
                  >
                    Admin
                  </NavLink>
                )}
              </div>

              <div className="h-4 w-px bg-white/15 shrink-0" aria-hidden="true" />

              <div className="flex items-center gap-2 shrink-0">
                <HealthBadge />
                <UserProfile />
                <TeamThemeSelector />
                <ModeToggle />
              </div>
            </nav>
          </div>
        </div>

        {/* MOBILE HEADER BAR (< MD) */}
        <div className="mx-auto flex md:hidden h-14 w-full items-center justify-between px-3 relative z-10">
          <Link 
            to="/" 
            className="flex items-center gap-2 shrink-0 min-w-0"
            onClick={() => setIsMobileMenuOpen(false)}
          >
            <AlemDaPistaLogo className="h-8.5 w-8.5 shrink-0" />
            <div className="flex flex-col text-left min-w-0">
              <span className="font-f1 text-sm font-black tracking-wider text-white leading-none">
                ALÉM DA PISTA
              </span>
              <span className="text-[6.5px] xs:text-[7.5px] uppercase tracking-[0.08em] text-white/75 font-sans font-medium mt-0.5 truncate max-w-[185px] xs:max-w-none">
                O esporte não termina na linha de chegada
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-1.5 shrink-0">
            <HealthDot />
            <ModeToggle />
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className={cn(
                "flex items-center justify-center w-10 h-10 rounded-xl transition-all duration-200 border cursor-pointer shrink-0",
                isMobileMenuOpen
                  ? "bg-white/20 border-white/40 text-white shadow-inner"
                  : "bg-black/40 border-white/10 text-white/80 hover:text-white hover:bg-white/10 active:scale-95"
              )}
              aria-label={isMobileMenuOpen ? "Fechar menu" : "Abrir menu"}
            >
              {isMobileMenuOpen ? (
                <X className="h-5 w-5" />
              ) : (
                <Menu className="h-5 w-5" />
              )}
            </button>
          </div>
        </div>

        {/* MOBILE DRAWER / SHEET OVERLAY */}
        {isMobileMenuOpen && (
          <div className="md:hidden fixed inset-x-0 top-14 bottom-0 z-50 bg-black/95 backdrop-blur-xl border-t border-white/10 flex flex-col overflow-y-auto animate-in slide-in-from-top-2 duration-200">
            <div className="p-4 flex flex-col gap-2 flex-1 pb-16">
              <span className="text-[11px] font-f1 font-bold uppercase tracking-widest text-white/40 px-2 pb-1">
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
                          "flex items-center justify-between px-4 py-3.5 rounded-xl text-base font-semibold transition-all duration-200",
                          item.isHighlight
                            ? isActive
                              ? "bg-gradient-to-r from-amber-500/30 to-[#E10600]/30 text-amber-200 font-bold border-l-4 border-amber-400 shadow-sm"
                              : "bg-amber-500/10 text-amber-300 border border-amber-400/30 hover:bg-amber-500/20"
                            : isActive
                            ? "bg-white/15 text-white font-bold border-l-4 border-[hsl(var(--primary))] shadow-sm"
                            : "text-white/70 hover:text-white hover:bg-white/5 active:bg-white/10"
                        )
                      }
                    >
                      <div className="flex items-center gap-3">
                        {Icon && <Icon className="h-5 w-5 opacity-80" />}
                        <span className="font-f1 uppercase tracking-wider text-sm">{item.label}</span>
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
                        "flex items-center gap-3 px-4 py-3.5 rounded-xl text-sm font-f1 uppercase tracking-wider font-semibold transition-all duration-200 text-amber-400",
                        isActive
                          ? "bg-amber-500/20 text-amber-300 font-bold border-l-4 border-amber-400"
                          : "hover:bg-amber-500/10 active:bg-amber-500/15"
                      )
                    }
                  >
                    <ShieldAlert className="h-5 w-5 opacity-90" />
                    <span>Painel Admin</span>
                  </NavLink>
                )}
              </div>

              {/* SEPARATOR */}
              <div className="my-3 border-t border-white/10" />

              {/* MOBILE SETTINGS & CUSTOMIZATION */}
              <span className="text-[11px] font-f1 font-bold uppercase tracking-widest text-white/40 px-2 pb-1">
                Personalização & Conta
              </span>

              <div className="flex flex-col gap-3 p-3.5 bg-white/5 rounded-2xl border border-white/10">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-white/70 font-medium">Tema da Equipe:</span>
                  <TeamThemeSelector />
                </div>
                <div className="flex items-center justify-between border-t border-white/10 pt-2.5">
                  <span className="text-xs text-white/70 font-medium">Sua Conta:</span>
                  <UserProfile />
                </div>
                <div className="flex items-center justify-between border-t border-white/10 pt-2.5">
                  <span className="text-xs text-white/70 font-medium">Status do Servidor:</span>
                  <HealthBadge />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* DESKTOP (MD+): FAIXA INTEGRADA — SELETOR DE CATEGORIAS + IDENTIDADE & ATALHOS EDITORIAIS NA HOME */}
        <div
          className={cn(
            "hidden md:flex w-full mx-auto relative items-center py-2 select-none",
            isHomePage
              ? "max-w-7xl px-4 lg:px-6 border-t border-white/10 justify-between gap-3 flex-wrap"
              : "max-w-5xl px-2 justify-center"
          )}
        >
          {isHomePage && (
            <div
              className="inline-flex items-center gap-2 rounded-full border border-white/12 bg-white/5 px-3 py-1 text-[11px] font-medium text-white/85 whitespace-nowrap"
              aria-live="polite"
            >
              <span
                className="size-2 rounded-full shrink-0"
                style={{ backgroundColor: "var(--theme-primary, #E10600)" }}
                aria-hidden="true"
              />
              <span>
                Edição Editorial &bull; {editorialSeriesName} ({editorialSeries.toUpperCase()}) &bull; Temporada {effectiveSeason}
              </span>
            </div>
          )}

          <TabsPrimitive.Root 
            value={series} 
            onValueChange={setSeries} 
            className={cn(
              "pointer-events-auto shrink-0",
              isHomePage ? "w-[300px] lg:w-[340px]" : "w-[380px] lg:w-[420px]"
            )}
          >
            <TabsPrimitive.List className="h-9.5 lg:h-10 grid w-full grid-cols-3 p-1 rounded-xl bg-black/60 border border-white/15 shadow-xl backdrop-blur-md">
              <TabsPrimitive.Trigger
                value="f1"
                className={cn(
                  "h-full flex items-center justify-center rounded-lg transition-all duration-300 font-bold outline-none cursor-pointer",
                  "text-white/50 hover:text-white hover:bg-white/5",
                  "data-[state=active]:bg-[#E10600] data-[state=active]:text-white data-[state=active]:shadow-[0_0_16px_rgba(225,6,0,0.8)]"
                )}
                title="Formula 1"
              >
                <F1Logo className="h-3.5 lg:h-4 w-auto" />
              </TabsPrimitive.Trigger>
              <TabsPrimitive.Trigger
                value="f2"
                className={cn(
                  "h-full flex items-center justify-center rounded-lg transition-all duration-300 font-bold outline-none cursor-pointer",
                  "text-white/50 hover:text-white hover:bg-white/5",
                  "data-[state=active]:bg-[#0090D0] data-[state=active]:text-white data-[state=active]:shadow-[0_0_16px_rgba(0,144,208,0.8)]"
                )}
                title="FIA Formula 2"
              >
                <F2Logo className="h-3.5 lg:h-4 w-auto" />
              </TabsPrimitive.Trigger>
              <TabsPrimitive.Trigger
                value="f3"
                className={cn(
                  "h-full flex items-center justify-center rounded-lg transition-all duration-300 font-bold outline-none cursor-pointer",
                  "text-white/50 hover:text-white hover:bg-white/5",
                  "data-[state=active]:bg-[#F9A01B] data-[state=active]:text-white data-[state=active]:shadow-[0_0_16px_rgba(249,160,27,0.8)]"
                )}
                title="FIA Formula 3"
              >
                <F3Logo className="h-3.5 lg:h-4 w-auto" />
              </TabsPrimitive.Trigger>
            </TabsPrimitive.List>
          </TabsPrimitive.Root>

          {isHomePage && (
            <nav aria-label="Atalhos editoriais do painel" className="flex items-center gap-1.5 flex-wrap">
              {editorialAnchors.map((anchor) => (
                <a
                  key={anchor.href}
                  href={anchor.href}
                  className="rounded-full border border-white/12 bg-white/5 px-2.5 lg:px-3 py-1 text-[11px] font-medium text-white/80 hover:text-white hover:bg-white/12 hover:border-white/25 transition-colors whitespace-nowrap"
                >
                  {anchor.label}
                </a>
              ))}
            </nav>
          )}
        </div>

        {/* MOBILE (< MD): SELETOR DE CATEGORIAS + ATALHOS EDITORIAIS INTEGRADOS */}
        <div className="flex md:hidden w-full flex-col gap-1.5 bg-transparent px-3 pb-2.5 pt-0.5 items-center relative z-10">
          <TabsPrimitive.Root value={series} onValueChange={setSeries} className="w-[220px] pointer-events-auto">
            <TabsPrimitive.List className="h-7.5 grid w-full grid-cols-3 p-0.5 rounded-lg bg-[#101015]/85 border border-white/15 shadow-xl backdrop-blur-md">
              <TabsPrimitive.Trigger
                value="f1"
                className={cn(
                  "h-full flex items-center justify-center rounded-md transition-all duration-300 font-bold outline-none cursor-pointer",
                  "text-white/50 hover:text-white hover:bg-white/5",
                  "data-[state=active]:bg-[#E10600] data-[state=active]:text-white data-[state=active]:shadow-[0_0_12px_rgba(225,6,0,0.7)]"
                )}
                title="Formula 1"
              >
                <F1Logo className="h-2.5 w-auto" />
              </TabsPrimitive.Trigger>
              <TabsPrimitive.Trigger
                value="f2"
                className={cn(
                  "h-full flex items-center justify-center rounded-md transition-all duration-300 font-bold outline-none cursor-pointer",
                  "text-white/50 hover:text-white hover:bg-white/5",
                  "data-[state=active]:bg-[#0090D0] data-[state=active]:text-white data-[state=active]:shadow-[0_0_12px_rgba(0,144,208,0.7)]"
                )}
                title="FIA Formula 2"
              >
                <F2Logo className="h-2.5 w-auto" />
              </TabsPrimitive.Trigger>
              <TabsPrimitive.Trigger
                value="f3"
                className={cn(
                  "h-full flex items-center justify-center rounded-md transition-all duration-300 font-bold outline-none cursor-pointer",
                  "text-white/50 hover:text-white hover:bg-white/5",
                  "data-[state=active]:bg-[#F9A01B] data-[state=active]:text-white data-[state=active]:shadow-[0_0_12px_rgba(249,160,27,0.7)]"
                )}
                title="FIA Formula 3"
              >
                <F3Logo className="h-2.5 w-auto" />
              </TabsPrimitive.Trigger>
            </TabsPrimitive.List>
          </TabsPrimitive.Root>

          {isHomePage && (
            <div className="w-full border-t border-white/10 pt-1.5 flex flex-col items-center gap-1.5 min-w-0">
              <div
                className="inline-flex items-center gap-1.5 text-[10px] font-medium text-white/80"
                aria-live="polite"
              >
                <span
                  className="size-1.5 rounded-full shrink-0"
                  style={{ backgroundColor: "var(--theme-primary, #E10600)" }}
                  aria-hidden="true"
                />
                <span>
                  Edição Editorial &bull; {editorialSeriesName} ({editorialSeries.toUpperCase()}) &bull; Temporada {effectiveSeason}
                </span>
              </div>
              <nav
                aria-label="Atalhos editoriais do painel"
                className="w-full flex items-center justify-start sm:justify-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar"
              >
                {editorialAnchors.map((anchor) => (
                  <a
                    key={anchor.href}
                    href={anchor.href}
                    className="shrink-0 rounded-full border border-white/12 bg-white/5 px-2.5 py-1 text-[10px] font-medium text-white/80 hover:text-white hover:bg-white/12 transition-colors whitespace-nowrap"
                  >
                    {anchor.label}
                  </a>
                ))}
              </nav>
            </div>
          )}
        </div>
      </header>
      <main className="mx-auto max-w-6xl w-full px-3 sm:px-4 py-4 sm:py-8 relative z-10 flex-1 pb-24 md:pb-8">
        <Outlet />
      </main>
      {!location.pathname.startsWith("/novatos") && <RadioPlayer />}
      <footer className="mx-auto max-w-6xl w-full px-4 pb-8 relative z-10 text-center space-y-1.5">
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
