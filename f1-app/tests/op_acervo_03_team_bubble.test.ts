import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import type { Team, TeamStanding } from "../src/lib/api"
import {
  filterTeamsWithPositivePoints,
  getSeasonClassificationNote,
  getSeasonClassificationTitle,
} from "../src/lib/historical-team-modal"

function test(name: string, fn: () => void) {
  try {
    fn()
    console.log(`PASS: ${name}`)
  } catch (err) {
    console.error(`FAIL: ${name}`)
    console.error(err)
    process.exitCode = 1
  }
}

const TEAMS: Team[] = [
  { id: 1, name: "Alfa Romeo" },
  { id: 2, name: "Ferrari" },
  { id: 3, name: "Team Zero" },
  { id: 4, name: "Team Sem Classificação" },
]

const STANDINGS_1950: TeamStanding[] = [
  { position: 1, team_id: 1, team_name: "Alfa Romeo", points: 89, wins: 6, podiums: 11, races: 6 },
  { position: 2, team_id: 2, team_name: "Ferrari", points: 24, wins: 0, podiums: 3, races: 5 },
  { position: 3, team_id: 3, team_name: "Team Zero", points: 0, wins: 0, podiums: 0, races: 2 },
]

test("filterTeamsWithPositivePoints exibe somente equipes com points > 0", () => {
  const filtered = filterTeamsWithPositivePoints(TEAMS, STANDINGS_1950, 1950)
  assert.deepEqual(
    filtered.map((t) => t.name),
    ["Alfa Romeo", "Ferrari"],
  )
  assert.deepEqual(filterTeamsWithPositivePoints(TEAMS, [], 1950), [])
})

test("Regras históricas: 1950-1957 = Classificação Operacional F1APP; 1958+ = Campeonato de Construtores", () => {
  assert.equal(getSeasonClassificationTitle(1950), "Classificação Operacional F1APP")
  assert.equal(getSeasonClassificationTitle(1957), "Classificação Operacional F1APP")
  assert.equal(getSeasonClassificationTitle(1958), "Campeonato de Construtores")
  assert.equal(getSeasonClassificationTitle(2026), "Campeonato de Construtores")

  const note1950 = getSeasonClassificationNote(1950)
  assert.ok(note1950 && note1950.includes("1958"))
  assert.equal(getSeasonClassificationNote(1958), null)
})

test("Contrato OP-ACERVO.03: bolha flutuante integrada à ficha de três abas, Escape, clique fora e cache", () => {
  const src = fs.readFileSync(
    path.resolve(__dirname, "../src/components/editorial/editorial-historical-gallery.tsx"),
    "utf8",
  )
  assert.match(src, /filterTeamsWithPositivePoints/)
  assert.match(src, /getSeasonClassificationTitle/)
  assert.match(src, /standingsCacheRef/)
  assert.match(src, /pointerdown/)
  assert.match(src, /event\.key === "Escape"/)
  assert.match(src, /Abrir ficha completa/)
  assert.match(src, /<Tabs/)
  assert.match(src, /<Dialog/)
})
