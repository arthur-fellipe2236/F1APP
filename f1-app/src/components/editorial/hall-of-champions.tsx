import { useId, useMemo, useRef, useState, type KeyboardEvent } from "react"
import { Trophy } from "lucide-react"

import { Card } from "@/components/ui/card"
import { buildHallOfChampionsTable, type ChampionCategory, type HallOfChampionsRow } from "@/lib/champions"
import { cn } from "@/lib/utils"

export interface HallOfChampionsProps {
  className?: string
}

function ChampionTable({
  title,
  category,
  rows,
  seasonRange,
}: {
  title: string
  category: ChampionCategory
  rows: HallOfChampionsRow[]
  seasonRange: string
}) {
  const totalTitles = rows.reduce((sum, row) => sum + row.titlesCount, 0)

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-1">
        <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--accent)]">
          Ranking histórico
        </span>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="editorial-title-serif text-lg sm:text-xl">{title}</h3>
          <p className="font-mono text-[10px] tabular-nums text-[var(--text-muted)]">
            {rows.length} {category === "Piloto" ? "pilotos" : "equipes"} <span aria-hidden="true">·</span>{" "}
            {totalTitles} títulos <span aria-hidden="true">·</span> {seasonRange}
          </p>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-[var(--border-fine)] bg-[var(--bg-surface)]">
        <div className="max-h-[24rem] overflow-auto lg:max-h-[29.625rem]">
          <table className="w-full border-collapse text-left text-xs sm:text-sm">
            <thead className="sticky top-0 z-10 bg-[var(--bg-elevated)] backdrop-blur-sm">
              <tr className="border-b border-[var(--border-fine)]">
                <th scope="col" className="w-10 px-2.5 py-2.5 text-center font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">
                  #
                </th>
                <th scope="col" className="px-3 py-2.5 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">
                  {category === "Piloto" ? "Piloto campeão" : "Equipe campeã"}
                </th>
                <th scope="col" className="w-20 px-3 py-2.5 text-right font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">
                  Títulos
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-fine)]">
              {rows.map((row, index) => {
                const isLeader = index === 0

                return (
                  <tr
                    key={`${row.category}:${row.champion}`}
                    className={cn(
                      "transition-colors hover:bg-[var(--bg-elevated)]/55",
                      isLeader && "bg-amber-400/[0.07]",
                    )}
                  >
                    <td className="px-2.5 py-2.5 text-center align-middle">
                      <span
                        className={cn(
                          "inline-flex h-6 min-w-6 items-center justify-center rounded-full font-mono text-[10px] font-bold tabular-nums",
                          isLeader
                            ? "border border-amber-400/40 bg-amber-400/15 text-amber-600 dark:text-amber-300"
                            : "bg-[var(--bg-elevated)] text-[var(--text-muted)]",
                        )}
                      >
                        {index + 1}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 align-middle font-semibold text-[var(--text-primary)]">
                      <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                        <span className="leading-snug">{row.champion}</span>
                        {isLeader && (
                          <span className="rounded-full border border-amber-400/35 bg-amber-400/10 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[0.08em] text-amber-700 dark:text-amber-300">
                            Líder
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-right align-middle">
                      <span className="inline-flex min-w-8 items-center justify-center rounded-lg border border-[var(--border-fine)] bg-[var(--bg-elevated)] px-2 py-0.5 font-mono text-xs font-bold tabular-nums text-[var(--text-primary)]">
                        {row.titlesCount}
                      </span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

export function HallOfChampions({ className }: HallOfChampionsProps) {
  const headingId = useId()
  const panelId = useId()
  const summary = useMemo(() => buildHallOfChampionsTable(), [])
  const [activeCategory, setActiveCategory] = useState<ChampionCategory>("Piloto")
  const isDrivers = activeCategory === "Piloto"
  const rows = summary.rows.filter((row) => row.category === activeCategory)
  const driversTabRef = useRef<HTMLButtonElement>(null)
  const teamsTabRef = useRef<HTMLButtonElement>(null)

  const handleTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft" || e.key === "Home" || e.key === "End") {
      e.preventDefault()
      const next: ChampionCategory =
        e.key === "Home"
          ? "Piloto"
          : e.key === "End"
            ? "Equipe"
            : isDrivers
              ? "Equipe"
              : "Piloto"
      setActiveCategory(next)
      if (next === "Piloto") {
        driversTabRef.current?.focus()
      } else {
        teamsTabRef.current?.focus()
      }
    }
  }

  return (
    <section
      id="hall-dos-campeoes"
      aria-labelledby={headingId}
      className={cn("space-y-4", className)}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="h-4 w-1 rounded-full bg-red-600" />
          <h2
            id={headingId}
            className="flex items-center gap-2 text-base font-bold tracking-tight text-foreground uppercase"
          >
            <Trophy className="size-4 text-red-500" aria-hidden="true" />
            Hall dos Campeões
          </h2>
        </div>
        <span className="rounded-full border border-[var(--border-fine)] bg-[var(--bg-elevated)] px-2.5 py-0.5 font-mono text-[10px] tabular-nums text-[var(--text-muted)]">
          F1 · {summary.firstDriverSeason}–{summary.lastSeason}
        </span>
      </div>

      <Card className="gap-4 rounded-xl border border-border/50 bg-card/90 p-4 backdrop-blur-md sm:p-5">
        <div className="grid grid-cols-3 gap-2">
        <div className="rounded-xl border border-[var(--border-fine)] bg-[var(--bg-elevated)]/55 p-2.5">
          <p className="font-mono text-[9px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">
            Pilotos
          </p>
          <p className="mt-0.5 text-lg font-semibold tabular-nums text-[var(--text-primary)]">
            {summary.uniqueDrivers}
          </p>
        </div>
        <div className="rounded-xl border border-[var(--border-fine)] bg-[var(--bg-elevated)]/55 p-2.5">
          <p className="font-mono text-[9px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">
            Equipes
          </p>
          <p className="mt-0.5 text-lg font-semibold tabular-nums text-[var(--text-primary)]">
            {summary.uniqueConstructors}
          </p>
        </div>
        <div className="rounded-xl border border-[var(--border-fine)] bg-[var(--bg-elevated)]/55 p-2.5">
          <p className="font-mono text-[9px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">
            Temporadas
          </p>
          <p className="mt-0.5 text-lg font-semibold tabular-nums text-[var(--text-primary)]">
            {summary.totalDriverSeasons}
          </p>
        </div>
      </div>

      <div
        role="tablist"
        aria-label="Categoria do Hall dos Campeões"
        className="grid grid-cols-2 gap-1.5 rounded-xl border border-[var(--border-fine)] bg-[var(--bg-elevated)]/65 p-1"
      >
        <button
          ref={driversTabRef}
          type="button"
          role="tab"
          id={`${panelId}-pilotos-tab`}
          aria-selected={isDrivers}
          aria-controls={panelId}
          tabIndex={isDrivers ? 0 : -1}
          onClick={() => setActiveCategory("Piloto")}
          onKeyDown={handleTabKeyDown}
          className={cn(
            "flex min-h-10 items-center justify-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]",
            isDrivers
              ? "border-[var(--border-fine)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm"
              : "border-transparent text-[var(--text-muted)] hover:bg-[var(--bg-surface)]/60 hover:text-[var(--text-primary)]",
          )}
        >
          Pilotos
          <span className="rounded-full bg-[var(--bg-elevated)] px-2 py-0.5 font-mono text-[10px] tabular-nums">
            {summary.uniqueDrivers}
          </span>
        </button>
        <button
          ref={teamsTabRef}
          type="button"
          role="tab"
          id={`${panelId}-equipes-tab`}
          aria-selected={!isDrivers}
          aria-controls={panelId}
          tabIndex={!isDrivers ? 0 : -1}
          onClick={() => setActiveCategory("Equipe")}
          onKeyDown={handleTabKeyDown}
          className={cn(
            "flex min-h-10 items-center justify-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]",
            !isDrivers
              ? "border-[var(--border-fine)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm"
              : "border-transparent text-[var(--text-muted)] hover:bg-[var(--bg-surface)]/60 hover:text-[var(--text-primary)]",
          )}
        >
          Equipes
          <span className="rounded-full bg-[var(--bg-elevated)] px-2 py-0.5 font-mono text-[10px] tabular-nums">
            {summary.uniqueConstructors}
          </span>
        </button>
      </div>

      <div
        id={panelId}
        role="tabpanel"
        aria-labelledby={`${panelId}-${isDrivers ? "pilotos" : "equipes"}-tab`}
        className="min-w-0"
      >
        <ChampionTable
          title={isDrivers ? "Campeões Mundiais de Pilotos" : "Campeões Mundiais de Construtores"}
          category={activeCategory}
          rows={rows}
          seasonRange={
            isDrivers
              ? `${summary.firstDriverSeason}–${summary.lastSeason}`
              : `${summary.firstConstructorSeason}–${summary.lastSeason}`
          }
        />
        </div>
      </Card>
    </section>
  )
}
