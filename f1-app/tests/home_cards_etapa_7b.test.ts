import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"

import type { Race } from "../src/lib/api"
import { buildRacesCardMetadata } from "../src/lib/home-cards"

const dashboardPath = path.resolve(__dirname, "../src/pages/dashboard.tsx")
const dashboardSource = fs.readFileSync(dashboardPath, "utf8")

function makeRace(
  round: number,
  name: string,
  opts: Partial<Race> = {},
): Race {
  return {
    id: 1000 + round,
    season: 2026,
    series: "f1",
    round,
    name,
    date: "2026-06-01",
    circuit_id: null,
    circuit_name: null,
    circuit_country: null,
    ...opts,
  }
}

test("F1 2026 concluída exibe Final: R{round} · {name} e títulos por tick", () => {
  const races = Array.from({ length: 23 }, (_, i) =>
    makeRace(i + 1, i === 22 ? "Abu Dhabi Grand Prix" : `GP ${i + 1}`),
  )
  const meta = buildRacesCardMetadata({
    races,
    completedRaces: 23,
    totalRaces: 23,
    expectedSeason: 2026,
    expectedSeries: "f1",
  })

  assert.equal(meta.summaryLine, "Final: R23 · Abu Dhabi Grand Prix")
  assert.equal(meta.tickTitles.length, 23)
  assert.equal(meta.tickTitles[0], "R1 · GP 1")
  assert.equal(meta.tickTitles[22], "R23 · Abu Dhabi Grand Prix")
})

test("F1 1954 histórica exibe Final da última etapa da temporada", () => {
  const races = Array.from({ length: 9 }, (_, i) =>
    makeRace(i + 1, i === 8 ? "Spanish Grand Prix" : `1954 GP ${i + 1}`, {
      season: 1954,
    }),
  )
  const meta = buildRacesCardMetadata({
    races,
    completedRaces: 9,
    totalRaces: 9,
    expectedSeason: 1954,
    expectedSeries: "f1",
  })

  assert.equal(meta.summaryLine, "Final: R9 · Spanish Grand Prix")
  assert.equal(meta.tickTitles.length, 9)
})

test("F2 com pré-temporada round: 0 e is_testing: true ignora testes ao mapear rodadas", () => {
  const races = [
    makeRace(0, "Pre-Season Test", { series: "f2", is_testing: true }),
    makeRace(1, "Melbourne", { series: "f2" }),
    makeRace(2, "Sakhir", { series: "f2" }),
  ]
  const meta = buildRacesCardMetadata({
    races,
    completedRaces: 1,
    totalRaces: 14,
    expectedSeason: 2026,
    expectedSeries: "f2",
  })

  assert.equal(meta.summaryLine, "Última: R1 · Melbourne")
  assert.equal(meta.tickTitles[0], "R1 · Melbourne")
  assert.equal(meta.tickTitles[1], "R2 · Sakhir")
})

test("Temporada sem corridas concluídas exibe Próxima: R1 · {name}", () => {
  const races = [makeRace(1, "Australian Grand Prix")]
  const meta = buildRacesCardMetadata({
    races,
    completedRaces: 0,
    totalRaces: 24,
    expectedSeason: 2026,
    expectedSeries: "f1",
  })

  assert.equal(meta.summaryLine, "Próxima: R1 · Australian Grand Prix")
})

test("Calendário incompleto, sem nome ou de outra temporada/série usa fallback seguro", () => {
  const metaNoName = buildRacesCardMetadata({
    races: [makeRace(3, "   ")],
    completedRaces: 3,
    totalRaces: 10,
    expectedSeason: 2026,
    expectedSeries: "f1",
  })
  assert.equal(metaNoName.summaryLine, "Última: R3 · Etapa 3")
  assert.equal(metaNoName.tickTitles[1], "R2 · Etapa 2")

  const metaMismatch = buildRacesCardMetadata({
    races: [makeRace(1, "Outra Série", { series: "f3", season: 2025 })],
    completedRaces: 1,
    totalRaces: 10,
    expectedSeason: 2026,
    expectedSeries: "f1",
  })
  assert.equal(metaMismatch.summaryLine, null)
})

test("dashboard.tsx usa per_page: 50, StageTickRuler preservada e min-w-0 truncate para 320px", () => {
  assert.match(dashboardSource, /api\.races\(\{\s*page:\s*1,\s*per_page:\s*50,\s*season:\s*seasonParam,\s*series\s*\}\)/)
  assert.match(dashboardSource, /<StageTickRuler[\s\S]*tickTitles=\{racesCardMetadata\.tickTitles\}/)
  assert.match(dashboardSource, /className="min-w-0 truncate font-mono text-\[11px\] text-\[var\(--text-muted\)\]"/)
})
