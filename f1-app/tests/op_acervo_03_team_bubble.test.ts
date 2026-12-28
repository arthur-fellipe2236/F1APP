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
  { id: 13, name: "Alfa Romeo" },
  { id: 2, name: "Ferrari" },
  { id: 169, name: "Talbot-Lago" },
  { id: 123, name: "Maserati" },
  { id: 155, name: "Simca" },
  { id: 167, name: "ERA" },
  { id: 168, name: "Alta" },
  { id: 100, name: "Cooper" },
  { id: 178, name: "Milano" },
  { id: 130, name: "Kurtis Kraft" },
  { id: 165, name: "Deidt" },
  { id: 999, name: "Team Sem Classificação" },
]

const STANDINGS_1950: TeamStanding[] = [
  { position: 1, team_id: 13, team_name: "Alfa Romeo", points: 48, wins: 6, podiums: 12, races: 6 },
  { position: 2, team_id: 2, team_name: "Ferrari", points: 15, wins: 0, podiums: 4, races: 5 },
  { position: 3, team_id: 169, team_name: "Talbot-Lago", points: 15, wins: 0, podiums: 2, races: 6 },
  { position: 4, team_id: 123, team_name: "Maserati", points: 7, wins: 0, podiums: 1, races: 7 },
  { position: 5, team_id: 155, team_name: "Simca", points: 3, wins: 0, podiums: 0, races: 3 },
  { position: 6, team_id: 167, team_name: "ERA", points: 0, wins: 0, podiums: 0, races: 3 },
  { position: 7, team_id: 168, team_name: "Alta", points: 0, wins: 0, podiums: 0, races: 2 },
  { position: 8, team_id: 100, team_name: "Cooper", points: 0, wins: 0, podiums: 0, races: 1 },
  { position: 9, team_id: 178, team_name: "Milano", points: 0, wins: 0, podiums: 0, races: 1 },
]

test("filterTeamsWithPositivePoints exibe as 9 equipes classificadas de 1950 (incluindo 0 pontos) e exclui fora da classificação", () => {
  const filtered = filterTeamsWithPositivePoints(TEAMS, STANDINGS_1950, 1950)
  assert.equal(filtered.length, 9)
  assert.deepEqual(
    filtered.map((t) => t.name),
    ["Alfa Romeo", "Ferrari", "Talbot-Lago", "Maserati", "Simca", "ERA", "Alta", "Cooper", "Milano"],
  )
  assert.ok(!filtered.some((t) => t.name === "Kurtis Kraft" || t.name === "Deidt" || t.name === "Team Sem Classificação"))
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
