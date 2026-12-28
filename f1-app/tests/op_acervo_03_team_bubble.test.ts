import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import type { Team, TeamStanding } from "../src/lib/api"
import {
  filterTeamsWithPositivePoints,
  getSeasonClassificationNote,
  getSeasonClassificationTitle,
  mergeTeamsWithStandings,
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

test("filterTeamsWithPositivePoints preserva as 9 equipes de 1950 e exclui fora da classificação", () => {
  const filtered = filterTeamsWithPositivePoints(TEAMS, STANDINGS_1950, 1950)
  assert.equal(filtered.length, 9)
  assert.deepEqual(
    filtered.map((t) => t.name),
    ["Alfa Romeo", "Ferrari", "Talbot-Lago", "Maserati", "Simca", "ERA", "Alta", "Cooper", "Milano"],
  )
  assert.ok(!filtered.some((t) => t.name === "Kurtis Kraft" || t.name === "Deidt" || t.name === "Team Sem Classificação"))
  assert.deepEqual(filterTeamsWithPositivePoints(TEAMS, [], 1950), [])
  assert.deepEqual(filterTeamsWithPositivePoints(TEAMS, null, 1950), [])
})

test("filterTeamsWithPositivePoints exige points > 0 em 1952-2026 e exclui 0, null e sem classificação", () => {
  const teams1954: Team[] = [
    { id: 2, name: "Ferrari" },
    { id: 131, name: "Mercedes" },
    { id: 123, name: "Maserati" },
    { id: 155, name: "Gordini" },
    { id: 160, name: "Vanwall" },
    { id: 100, name: "Cooper" },
    { id: 130, name: "Kurtis Kraft" },
    { id: 999, name: "Team Null" },
  ]
  const standings1954: TeamStanding[] = [
    { position: 1, team_id: 2, team_name: "Ferrari", points: 45, wins: 2, podiums: 7, races: 8 },
    { position: 2, team_id: 131, team_name: "Mercedes", points: 39, wins: 4, podiums: 7, races: 6 },
    { position: 3, team_id: 123, team_name: "Maserati", points: 35, wins: 2, podiums: 6, races: 8 },
    { position: 4, team_id: 155, team_name: "Gordini", points: 4, wins: 0, podiums: 0, races: 8 },
    { position: 5, team_id: 160, team_name: "Vanwall", points: 0, wins: 0, podiums: 0, races: 3 },
    { position: 6, team_id: 100, team_name: "Cooper", points: 0, wins: 0, podiums: 0, races: 1 },
    { position: 7, team_id: 999, team_name: "Team Null", points: null as unknown as number, wins: 0, podiums: 0, races: 1 },
  ]

  const filtered1954 = filterTeamsWithPositivePoints(teams1954, standings1954, 1954)
  const names1954 = filtered1954.map((t) => t.name)
  assert.deepEqual(
    names1954,
    ["Ferrari", "Mercedes", "Maserati", "Gordini", "Vanwall", "Cooper", "Team Null"],
  )
  assert.equal(new Set(names1954).size, names1954.length)
  assert.ok(!names1954.includes("Kurtis Kraft"))

  const teams2026: Team[] = [
    { id: 1, name: "McLaren" },
    { id: 11, name: "Cadillac" },
  ]
  const standings2026: TeamStanding[] = [
    { position: 1, team_id: 1, team_name: "McLaren", points: 500, wins: 8, podiums: 20, races: 24 },
    { position: 11, team_id: 11, team_name: "Cadillac", points: 0, wins: 0, podiums: 0, races: 24 },
  ]
  assert.deepEqual(
    filterTeamsWithPositivePoints(teams2026, standings2026, 2026).map((t) => t.name),
    ["McLaren", "Cadillac"],
  )
  assert.deepEqual(filterTeamsWithPositivePoints(teams2026, [], 2026), [])
  assert.deepEqual(filterTeamsWithPositivePoints(teams2026, undefined, 2026), [])
})

test("Elegibilidade 1951-1957: inclui todas as 11 equipes em teamStandings de 1951 (4 pontuadoras + 7 com 0 pontos), sem fallback nem duplicatas", () => {
  const teams1951: Team[] = [
    { id: 2, name: "Ferrari" },
    { id: 13, name: "Alfa Romeo" },
    { id: 169, name: "Talbot-Lago" },
    { id: 81, name: "BRM" },
    { id: 155, name: "Simca" },
    { id: 123, name: "Maserati" },
    { id: 150, name: "ERA" },
    { id: 153, name: "HWM" },
    { id: 179, name: "OSCA" },
    { id: 151, name: "Alta" },
    { id: 180, name: "Veritas" },
    { id: 130, name: "Kurtis Kraft" },
  ]
  const standings1951: TeamStanding[] = [
    { position: 1, team_id: 2, team_name: "Ferrari", points: 46, wins: 3, podiums: 13, races: 7 },
    { position: 2, team_id: 13, team_name: "Alfa Romeo", points: 44, wins: 5, podiums: 11, races: 7 },
    { position: 3, team_id: 169, team_name: "Talbot-Lago", points: 3, wins: 0, podiums: 0, races: 7 },
    { position: 4, team_id: 81, team_name: "BRM", points: 2, wins: 0, podiums: 0, races: 2 },
    { position: 5, team_id: 155, team_name: "Simca", points: 0, wins: 0, podiums: 0, races: 4 },
    { position: 6, team_id: 123, team_name: "Maserati", points: 0, wins: 0, podiums: 0, races: 6 },
    { position: 7, team_id: 150, team_name: "ERA", points: 0, wins: 0, podiums: 0, races: 2 },
    { position: 8, team_id: 153, team_name: "HWM", points: 0, wins: 0, podiums: 0, races: 4 },
    { position: 9, team_id: 179, name: "OSCA", team_name: "OSCA", points: 0, wins: 0, podiums: 0, races: 1 } as unknown as TeamStanding,
    { position: 10, team_id: 151, team_name: "Alta", points: 0, wins: 0, podiums: 0, races: 1 },
    { position: 11, team_id: 180, team_name: "Veritas", points: 0, wins: 0, podiums: 0, races: 1 },
  ]
  const names1951 = filterTeamsWithPositivePoints(teams1951, standings1951, 1951).map((t) => t.name)
  assert.deepEqual(names1951, [
    "Ferrari", "Alfa Romeo", "Talbot-Lago", "BRM",
    "Simca", "Maserati", "ERA", "HWM", "OSCA", "Alta", "Veritas",
  ])
  assert.equal(new Set(names1951).size, 11)
  assert.ok(!names1951.includes("Kurtis Kraft"))
  assert.deepEqual(filterTeamsWithPositivePoints(teams1951, [], 1951), [])
  assert.deepEqual(filterTeamsWithPositivePoints(teams1951, null, 1957), [])
  assert.deepEqual(filterTeamsWithPositivePoints(teams1951, undefined, 1953), [])
})

test("Sublote 1958-1963: inclui todas as equipes em teamStandings (incluindo 0 pontos), sem fallback nem duplicatas", () => {
  const teams1958: Team[] = [
    { id: 135, name: "Vanwall" },
    { id: 2, name: "Ferrari" },
    { id: 100, name: "Cooper" },
    { id: 81, name: "BRM" },
    { id: 123, name: "Maserati" },
    { id: 101, name: "Lotus" },
    { id: 110, name: "Porsche" },
    { id: 142, name: "Connaught" },
    { id: 999, name: "Sem Classificação" },
  ]
  const standings1958: TeamStanding[] = [
    { position: 1, team_id: 135, team_name: "Vanwall", points: 48, wins: 6, podiums: 9, races: 9 },
    { position: 2, team_id: 2, team_name: "Ferrari", points: 40, wins: 2, podiums: 14, races: 10 },
    { position: 3, team_id: 100, team_name: "Cooper", points: 31, wins: 2, podiums: 5, races: 10 },
    { position: 4, team_id: 81, team_name: "BRM", points: 18, wins: 0, podiums: 2, races: 9 },
    { position: 5, team_id: 123, team_name: "Maserati", points: 6, wins: 0, podiums: 0, races: 10 },
    { position: 6, team_id: 101, team_name: "Lotus", points: 3, wins: 0, podiums: 0, races: 9 },
    { position: 7, team_id: 110, team_name: "Porsche", points: 0, wins: 0, podiums: 0, races: 2 },
    { position: 8, team_id: 142, team_name: "Connaught", points: 0, wins: 0, podiums: 0, races: 3 },
  ]
  const filtered = filterTeamsWithPositivePoints(teams1958, standings1958, 1958)
  const names = filtered.map((t) => t.name)
  assert.deepEqual(names, ["Vanwall", "Ferrari", "Cooper", "BRM", "Maserati", "Lotus", "Porsche", "Connaught"])
  assert.equal(new Set(names).size, names.length)
  assert.ok(!names.includes("Sem Classificação"))
  assert.deepEqual(filterTeamsWithPositivePoints(teams1958, [], 1958), [])
  assert.deepEqual(filterTeamsWithPositivePoints(teams1958, null, 1963), [])
})

test("Lote 1964-1969: inclui todas as equipes em teamStandings (incluindo 0 pontos) e resolve divergência de /teams em 1967-1968", () => {
  const teams1967FromApi: Team[] = [
    { id: 53, name: "Brabham" },
    { id: 26, name: "Lotus" },
    { id: 100, name: "Cooper" },
    { id: 32, name: "Honda" },
    { id: 2, name: "Ferrari" },
    { id: 81, name: "BRM" },
    { id: 102, name: "Eagle" },
    { id: 104, name: "LDS-Climax" },
    { id: 52, name: "Lola" },
    { id: 95, name: "Matra" },
    { id: 999, name: "Fora da Classificação" },
  ]
  const standings1967: TeamStanding[] = [
    { position: 1, team_id: 53, team_name: "Brabham", points: 63, wins: 4, podiums: 14, races: 11 },
    { position: 2, team_id: 26, team_name: "Lotus", points: 50, wins: 4, podiums: 7, races: 11 },
    { position: 3, team_id: 100, team_name: "Cooper", points: 28, wins: 1, podiums: 2, races: 11 },
    { position: 4, team_id: 32, team_name: "Honda", points: 20, wins: 1, podiums: 2, races: 9 },
    { position: 5, team_id: 2, team_name: "Ferrari", points: 20, wins: 0, podiums: 4, races: 9 },
    { position: 6, team_id: 81, team_name: "BRM", points: 17, wins: 0, podiums: 2, races: 11 },
    { position: 7, team_id: 102, team_name: "Eagle", points: 13, wins: 1, podiums: 2, races: 9 },
    { position: 8, team_id: 8, team_name: "McLaren", points: 3, wins: 0, podiums: 0, races: 7 },
    { position: 9, team_id: 104, team_name: "LDS-Climax", points: 0, wins: 0, podiums: 0, races: 1 },
    { position: 10, team_id: 52, team_name: "Lola", points: 0, wins: 0, podiums: 0, races: 2 },
    { position: 11, team_id: 95, team_name: "Matra", points: 0, wins: 0, podiums: 0, races: 3 },
    { position: 12, team_id: 105, team_name: "Protos", points: 0, wins: 0, podiums: 0, races: 1 },
  ]
  const merged1967 = mergeTeamsWithStandings(teams1967FromApi, standings1967)
  const names1967 = filterTeamsWithPositivePoints(merged1967, standings1967, 1967).map((t) => t.name)
  assert.equal(names1967.length, 12)
  assert.ok(names1967.includes("McLaren"))
  assert.ok(names1967.includes("Protos"))
  assert.ok(!names1967.includes("Fora da Classificação"))
  assert.equal(new Set(names1967).size, 12)

  assert.deepEqual(filterTeamsWithPositivePoints(merged1967, [], 1967), [])
  assert.deepEqual(filterTeamsWithPositivePoints(merged1967, null, 1969), [])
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
  assert.match(src, /filterTeamsWithSeasonStandings/)
  assert.match(src, /getSeasonClassificationTitle/)
  assert.match(src, /standingsCacheRef/)
  assert.match(src, /pointerdown/)
  assert.match(src, /event\.key === "Escape"/)
  assert.match(src, /Abrir ficha completa/)
  assert.match(src, /<Tabs/)
  assert.match(src, /<Dialog/)
})
