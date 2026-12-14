import { useId, useMemo, useState } from "react"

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
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--accent)]">
            Ranking histórico
          </span>
          <h3 className="editorial-title-serif text-xl sm:text-2xl">{title}</h3>
        </div>
        <p className="font-mono text-[10px] tabular-nums text-[var(--text-muted)] sm:text-right">
          {rows.length} {category === "Piloto" ? "pilotos" : "equipes"} <span aria-hidden="true">·</span>{" "}
          {totalTitles} títulos <span aria-hidden="true">·</span> {seasonRange}
        </p>
      </div>

      <div className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[34rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/70">
                <th scope="col" className="w-12 px-3 py-3 text-center font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] sm:px-4">
                  #
                </th>
                <th scope="col" className="px-3 py-3 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] sm:px-4">
                  {category === "Piloto" ? "Piloto campeão" : "Equipe campeã"}
                </th>
                <th scope="col" className="px-3 py-3 text-right font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] sm:px-4">
                  Títulos
                </th>
                <th scope="col" className="px-3 py-3 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] sm:px-4">
                  Temporadas
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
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
                    <td className="px-3 py-3 text-center sm:px-4">
                      <span
                        className={cn(
                          "inline-flex h-7 min-w-7 items-center justify-center rounded-full font-mono text-[11px] font-bold tabular-nums",
                          isLeader
                            ? "border border-amber-400/40 bg-amber-400/15 text-amber-600 dark:text-amber-300"
                            : "bg-[var(--bg-elevated)] text-[var(--text-muted)]",
                        )}
                      >
                        {index + 1}
                      </span>
                    </td>
                    <td className="px-3 py-3 font-semibold text-[var(--text-primary)] sm:px-4">
                      <div className="flex min-w-0 flex-wrap items-center gap-2">
                        <span className="whitespace-nowrap">{row.champion}</span>
                        {isLeader && (
                          <span className="rounded-full border border-amber-400/35 bg-amber-400/10 px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[0.1em] text-amber-700 dark:text-amber-300">
                            Líder histórico
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-3 text-right sm:px-4">
                      <span className="inline-flex min-w-9 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 font-mono text-sm font-bold tabular-nums text-[var(--text-primary)]">
                        {row.titlesCount}
                      </span>
                    </td>
                    <td className="px-3 py-3 sm:px-4">
                      <div className="flex flex-wrap gap-1.5">
                        {row.titleYears.map((year) => (
                          <span
                            key={year}
                            className="rounded-md bg-[var(--bg-elevated)] px-1.5 py-1 font-mono text-[10px] tabular-nums text-[var(--text-muted)]"
                          >
                            {year}
                          </span>
                        ))}
                      </div>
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

  return (
    <section
      id="hall-dos-campeoes"
      aria-labelledby={headingId}
      className={cn(
        "space-y-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-sm sm:space-y-7 sm:p-6",
        className,
      )}
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="editorial-kicker">
            Acervo Oficial FIA
          </span>
          <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 font-mono text-[10px] tabular-nums text-[var(--text-muted)]">
            {summary.firstDriverSeason}–{summary.lastSeason}
          </span>
        </div>
        <div className="space-y-2">
          <h2 id={headingId} className="editorial-title-serif text-2xl sm:text-3xl">
            Hall dos Campeões
          </h2>
          <p className="max-w-2xl text-xs leading-relaxed text-[var(--text-muted)] sm:text-sm">
            Uma retrospectiva dos maiores vencedores da Fórmula 1. Explore separadamente os títulos mundiais de Pilotos e Construtores.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/55 p-3">
          <p className="font-mono text-[9px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] sm:text-[10px]">
            Pilotos
          </p>
          <p className="mt-1 text-xl font-semibold tabular-nums text-[var(--text-primary)] sm:text-2xl">
            {summary.uniqueDrivers}
          </p>
        </div>
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/55 p-3">
          <p className="font-mono text-[9px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] sm:text-[10px]">
            Equipes
          </p>
          <p className="mt-1 text-xl font-semibold tabular-nums text-[var(--text-primary)] sm:text-2xl">
            {summary.uniqueConstructors}
          </p>
        </div>
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/55 p-3">
          <p className="font-mono text-[9px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] sm:text-[10px]">
            Temporadas
          </p>
          <p className="mt-1 text-xl font-semibold tabular-nums text-[var(--text-primary)] sm:text-2xl">
            {summary.totalDriverSeasons}
          </p>
        </div>
      </div>

      <div
        role="tablist"
        aria-label="Categoria do Hall dos Campeões"
        className="grid grid-cols-2 gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/65 p-1.5"
      >
        <button
          type="button"
          role="tab"
          id={`${panelId}-pilotos-tab`}
          aria-selected={isDrivers}
          aria-controls={panelId}
          onClick={() => setActiveCategory("Piloto")}
          className={cn(
            "flex min-h-12 items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]",
            isDrivers
              ? "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm"
              : "border-transparent text-[var(--text-muted)] hover:bg-[var(--bg-surface)]/60 hover:text-[var(--text-primary)]",
          )}
        >
          Pilotos
          <span className="rounded-full bg-[var(--bg-elevated)] px-2 py-0.5 font-mono text-[10px] tabular-nums">
            {summary.uniqueDrivers}
          </span>
        </button>
        <button
          type="button"
          role="tab"
          id={`${panelId}-equipes-tab`}
          aria-selected={!isDrivers}
          aria-controls={panelId}
          onClick={() => setActiveCategory("Equipe")}
          className={cn(
            "flex min-h-12 items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]",
            !isDrivers
              ? "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm"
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
    </section>
  )
}
