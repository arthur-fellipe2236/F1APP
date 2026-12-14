import { useId, useMemo } from "react"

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
  return (
    <div className="space-y-2">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <h3 className="editorial-title-serif text-xl sm:text-2xl">{title}</h3>
        <p className="font-mono text-[11px] text-[var(--text-muted)] whitespace-nowrap">
          {rows.length} {category === "Piloto" ? "pilotos" : "equipes"} • {rows.reduce((sum, row) => sum + row.titlesCount, 0)} títulos • {seasonRange}
        </p>
      </div>

      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/70">
                <th
                  scope="col"
                  className="px-3 py-2.5 sm:px-4 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] whitespace-nowrap"
                >
                  {category === "Piloto" ? "Piloto campeão" : "Equipe campeã"}
                </th>
                <th
                  scope="col"
                  className="px-3 py-2.5 sm:px-4 text-right font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] whitespace-nowrap"
                >
                  Total de títulos
                </th>
                <th
                  scope="col"
                  className="px-3 py-2.5 sm:px-4 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] whitespace-nowrap"
                >
                  Anos dos títulos
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {rows.map((row) => (
                <tr
                  key={`${row.category}:${row.champion}`}
                  className="transition-colors hover:bg-[var(--bg-elevated)]/45"
                >
                  <td className="px-3 py-2.5 sm:px-4 align-middle font-semibold text-[var(--text-primary)] whitespace-nowrap">
                    {row.champion}
                  </td>
                  <td className="px-3 py-2.5 sm:px-4 align-middle text-right font-mono text-sm font-bold tabular-nums text-[var(--text-primary)]">
                    {row.titlesCount}
                  </td>
                  <td className="px-3 py-2.5 sm:px-4 align-middle font-mono text-xs tabular-nums text-[var(--text-muted)] whitespace-nowrap">
                    {row.titleYears.join(", ")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

export function HallOfChampions({ className }: HallOfChampionsProps) {
  const headingId = useId()
  const summary = useMemo(() => buildHallOfChampionsTable(), [])
  const driverRows = summary.rows.filter((row) => row.category === "Piloto")
  const constructorRows = summary.rows.filter((row) => row.category === "Equipe")

  return (
    <section
      id="hall-dos-campeoes"
      aria-labelledby={headingId}
      className={cn("space-y-6", className)}
    >
      <div className="space-y-1">
        <span className="editorial-kicker">
          Acervo Oficial FIA • {summary.firstDriverSeason}–{summary.lastSeason}
        </span>
        <h2 id={headingId} className="editorial-title-serif text-2xl sm:text-3xl">
          Hall dos Campeões
        </h2>
        <p className="text-xs sm:text-sm text-[var(--text-muted)]">
          Rankings independentes dos Campeonatos Mundiais de Pilotos ({summary.firstDriverSeason}–
          {summary.lastSeason}) e Construtores ({summary.firstConstructorSeason}–{summary.lastSeason}).
        </p>
      </div>

      <ChampionTable
        title="Campeões Mundiais de Pilotos"
        category="Piloto"
        rows={driverRows}
        seasonRange={`${summary.firstDriverSeason}–${summary.lastSeason}`}
      />

      <ChampionTable
        title="Campeões Mundiais de Construtores"
        category="Equipe"
        rows={constructorRows}
        seasonRange={`${summary.firstConstructorSeason}–${summary.lastSeason}`}
      />
    </section>
  )
}
