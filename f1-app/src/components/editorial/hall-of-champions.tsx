import { useId, useMemo, useRef, useState, type KeyboardEvent } from "react"
import { Trophy } from "lucide-react"

import { APEX_HERITAGE_BEZEL, ApexCardShell } from "@/components/apex-card-shell"
import { Card } from "@/components/ui/card"
import {
  buildHallOfChampionsTable,
  formatTitleYears,
  type ChampionCategory,
  type HallOfChampionsRow,
} from "@/lib/champions"
import { type SeriesCategory } from "@/lib/series"
import { cn } from "@/lib/utils"

export interface HallOfChampionsProps {
  className?: string
  series?: SeriesCategory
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
        <span className="font-mono text-[10.5px] font-bold uppercase tracking-[0.16em] text-[var(--accent)]">
          Ranking histórico
        </span>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="editorial-title-serif text-lg sm:text-xl">{title}</h3>
          <p className="font-mono text-[11px] tabular-nums text-[var(--text-muted)]">
            {totalTitles} títulos <span aria-hidden="true">·</span> {seasonRange}
          </p>
        </div>
      </div>

      <div className="overflow-hidden border border-[var(--border-fine)] bg-[var(--bg-surface)]">
        <div className="max-h-[24rem] overflow-auto lg:max-h-[29.625rem]">
          <table className="w-full border-collapse text-left text-xs sm:text-sm">
            <thead className="sticky top-0 z-10 bg-[var(--bg-surface-elevated)]">
              <tr className="border-b border-[var(--border-fine)]">
                <th scope="col" className="w-10 px-2.5 py-2 text-center font-mono text-[10.5px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">
                  #
                </th>
                <th scope="col" className="px-3 py-2 font-mono text-[10.5px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">
                  {category === "Piloto" ? "Piloto campeão" : "Equipe campeã"}
                </th>
                <th scope="col" className="w-20 px-3 py-2 text-right font-mono text-[10.5px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">
                  Títulos
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-fine)]">
              {rows.map((row, index) => {
                const isLeader = index === 0
                const yearsLabel = formatTitleYears(row.titleYears)

                return (
                  <tr
                    key={`${row.category}:${row.champion}`}
                    className={cn(
                      "transition-colors hover:bg-[var(--bg-surface-elevated)]/55",
                      isLeader && "border-l-2 border-l-amber-500 bg-amber-400/[0.06]",
                    )}
                  >
                    <td className="px-2.5 py-2 text-center align-middle font-mono text-[11.5px] font-bold tabular-nums text-[var(--text-muted)]">
                      {index + 1}º
                    </td>
                    <td className="min-w-0 px-3 py-2 align-middle font-semibold text-[var(--text-primary)]">
                      <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                        <span className="leading-snug">{row.champion}</span>
                        {isLeader && (
                          <span className="border border-amber-500/40 px-1.5 py-0.5 font-mono text-[10.5px] font-bold uppercase tracking-[0.08em] text-amber-700 dark:text-amber-300">
                            Recorde
                          </span>
                        )}
                      </div>
                      {yearsLabel ? (
                        <div className="mt-0.5 font-mono text-[11px] font-normal leading-snug text-[var(--text-muted)] break-words">
                          {yearsLabel}
                        </div>
                      ) : null}
                    </td>
                    <td className="px-3 py-2 text-right align-middle font-mono text-xs font-bold tabular-nums text-[var(--text-primary)]">
                      {row.titlesCount}×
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

export function HallOfChampions({ className, series = "f1" }: HallOfChampionsProps) {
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
      className={cn("space-y-3", className)}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="h-4 w-1 bg-[var(--theme-primary)]" />
          <h2
            id={headingId}
            className="flex items-center gap-2 text-base font-bold tracking-tight text-foreground uppercase"
          >
            <Trophy className="size-4 text-[var(--theme-primary)]" aria-hidden="true" />
            Hall dos Campeões
          </h2>
        </div>
        <span className="font-mono text-[10.5px] tabular-nums text-[var(--text-muted)]">
          F1 · {summary.firstDriverSeason}–{summary.lastSeason}
        </span>
      </div>

      <ApexCardShell edition="heritage" bezelGradient={APEX_HERITAGE_BEZEL} className="w-full">
        <Card className="editorial-summary-card relative z-10 gap-4 rounded-none border-0 bg-transparent p-3.5 shadow-none sm:p-4">
          <p className="font-mono text-[10.5px] uppercase tracking-[0.08em] text-[var(--text-muted)] tabular-nums">
          {summary.uniqueDrivers} pilotos · {summary.uniqueConstructors} equipes · {summary.totalDriverSeasons} temporadas
        </p>

        {series !== "f1" ? (
          <p
            role="note"
            className="border-l-2 border-l-[var(--theme-primary)] bg-[var(--bg-surface-elevated)] px-2.5 py-1.5 font-mono text-[11px] text-[var(--text-muted)]"
          >
            Escopo F1: arquivo exclusivo de campeões mundiais da Fórmula 1 ({summary.firstDriverSeason}–{summary.lastSeason}).
          </p>
        ) : null}

      <div
        role="tablist"
        aria-label="Categoria do Hall dos Campeões"
        className="flex items-center gap-5 border-b border-[var(--border-fine)]"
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
            "-mb-px inline-flex min-h-9 items-center border-b-2 pb-2 text-xs font-semibold transition-colors sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-primary)]",
            isDrivers
              ? "border-[var(--theme-primary)] text-[var(--text-headline)]"
              : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-headline)]",
          )}
        >
          Pilotos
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
            "-mb-px inline-flex min-h-9 items-center border-b-2 pb-2 text-xs font-semibold transition-colors sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-primary)]",
            !isDrivers
              ? "border-[var(--theme-primary)] text-[var(--text-headline)]"
              : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-headline)]",
          )}
        >
          Equipes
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
      </ApexCardShell>
    </section>
  )
}
