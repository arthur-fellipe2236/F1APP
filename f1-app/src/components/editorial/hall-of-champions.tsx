import { useId, useMemo } from "react"
import { Shield, Trophy } from "lucide-react"

import { buildHallOfChampionsTable, type ChampionCategory } from "@/lib/champions"
import { cn } from "@/lib/utils"

export interface HallOfChampionsProps {
  className?: string
}

function CategoryBadge({ category }: { category: ChampionCategory }) {
  const isTeam = category === "Equipe"
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.08em] whitespace-nowrap",
        isTeam
          ? "border-[color-mix(in_srgb,var(--theme-primary)_35%,transparent)] bg-[var(--theme-glow-subtle)] text-[var(--theme-primary)]"
          : "border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]",
      )}
    >
      {isTeam ? <Shield className="h-3 w-3" /> : <Trophy className="h-3 w-3" />}
      {category}
    </span>
  )
}

export function HallOfChampions({ className }: HallOfChampionsProps) {
  const headingId = useId()

  const summary = useMemo(() => buildHallOfChampionsTable(), [])

  return (
    <section
      id="hall-dos-campeoes"
      aria-labelledby={headingId}
      className={cn("space-y-4", className)}
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div className="space-y-1">
          <span className="editorial-kicker">
            Acervo Oficial FIA • {summary.firstDriverSeason}–{summary.lastSeason}
          </span>
          <h2 id={headingId} className="editorial-title-serif text-2xl sm:text-3xl">
            Hall dos Campeões
          </h2>
          <p className="text-xs sm:text-sm text-[var(--text-muted)]">
            Ranking histórico consolidado de títulos mundiais de Pilotos ({summary.firstDriverSeason}–
            {summary.lastSeason}) e Construtores ({summary.firstConstructorSeason}–{summary.lastSeason})
          </p>
        </div>

        <p className="font-mono text-[11px] text-[var(--text-muted)] whitespace-nowrap">
          {summary.uniqueDrivers} pilotos ({summary.totalDriverSeasons} títulos) •{" "}
          {summary.uniqueConstructors} equipes ({summary.totalConstructorSeasons} títulos)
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
                  Categoria
                </th>
                <th
                  scope="col"
                  className="px-3 py-2.5 sm:px-4 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] whitespace-nowrap"
                >
                  Campeão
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
              {summary.rows.map((row) => (
                <tr
                  key={`${row.category}:${row.champion}`}
                  className="transition-colors hover:bg-[var(--bg-elevated)]/45"
                >
                  <td className="px-3 py-2.5 sm:px-4 align-middle">
                    <CategoryBadge category={row.category} />
                  </td>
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
    </section>
  )
}
