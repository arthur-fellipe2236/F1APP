import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"

import type { DriverStanding, Team, TeamStanding } from "../src/lib/api"
import {
  filterScoringTeams,
  findScoringDriversForTeam,
  getHistoricalStandingsEraLabel,
  hasTeamScoredInSeason,
} from "../src/lib/historical-team-modal"

const galleryPath = path.resolve(
  __dirname,
  "../src/components/editorial/editorial-historical-gallery.tsx",
)
const gallerySource = fs.readFileSync(galleryPath, "utf8")

const TEAMS: Team[] = [
  { id: 1, name: "Ferrari", base_city: "Maranello", base_country: "Italy", engine_manufacturer: "Ferrari", founded_year: 1950 },
  { id: 2, name: "Sauber", base_city: "Hinwil", base_country: "Switzerland", engine_manufacturer: "Ferrari", founded_year: 1993 },
  { id: 3, name: "Minardi", base_city: "Faenza", base_country: "Italy", engine_manufacturer: "Cosworth", founded_year: 1985 },
  { id: 4, name: "Simtek", base_city: "Banbury", base_country: "United Kingdom", engine_manufacturer: "Ford", founded_year: 1994 },
]

const TEAM_STANDINGS: TeamStanding[] = [
  { position: 1, team_id: 1, team_name: "Ferrari", points: 120, wins: 6 },
  { position: 10, team_id: 2, team_name: "Sauber", points: 0, wins: 0 },
  { position: null, team_id: 3, team_name: "Minardi", points: null as unknown as number, wins: 0 },
]

test("Elegibilidade points > 0 rejeita zero, null e equipes ausentes", () => {
  assert.equal(hasTeamScoredInSeason(TEAMS[0], TEAM_STANDINGS, 2024), true)
  assert.equal(hasTeamScoredInSeason(TEAMS[1], TEAM_STANDINGS, 2024), false)
  assert.equal(hasTeamScoredInSeason(TEAMS[2], TEAM_STANDINGS, 2024), false)
  assert.equal(hasTeamScoredInSeason(TEAMS[3], TEAM_STANDINGS, 2024), false)
  assert.equal(hasTeamScoredInSeason(TEAMS[0], TEAM_STANDINGS, null), false)

  const filtered = filterScoringTeams(TEAMS, TEAM_STANDINGS, 2024)
  assert.deepEqual(
    filtered.map((t) => t.name),
    ["Ferrari"],
  )
})

test("Rótulos históricos distinguem 1950–1957 (Operacional) de 1958+ (Construtores)", () => {
  assert.equal(getHistoricalStandingsEraLabel(1950), "Classificação Operacional F1APP")
  assert.equal(getHistoricalStandingsEraLabel(1954), "Classificação Operacional F1APP")
  assert.equal(getHistoricalStandingsEraLabel(1957), "Classificação Operacional F1APP")
  assert.equal(getHistoricalStandingsEraLabel(1958), "Campeonato de Construtores")
  assert.equal(getHistoricalStandingsEraLabel(2026), "Campeonato de Construtores")
})

test("findScoringDriversForTeam filtra pilotos pontuadores e preserva ordenação", () => {
  const drivers: DriverStanding[] = [
    { position: 4, driver_id: 16, driver_name: "Charles Leclerc", driver_code: "LEC", nationality: "Monegasco", team_name: "Ferrari", points: 65, wins: 1, podiums: 4, races: 10 },
    { position: 2, driver_id: 44, driver_name: "Lewis Hamilton", driver_code: "HAM", nationality: "Britânico", team_name: "Ferrari", points: 75, wins: 2, podiums: 5, races: 10 },
    { position: 19, driver_id: 99, driver_name: "Reserva Ferrari", driver_code: "RES", nationality: "Italiano", team_name: "Ferrari", points: 0, wins: 0, podiums: 0, races: 1 },
  ]
  const scoring = findScoringDriversForTeam(TEAMS[0], drivers, 2025)
  assert.deepEqual(
    scoring.map((d) => `${d.position}:${d.driver_name}:${d.points}`),
    ["2:Lewis Hamilton:75", "4:Charles Leclerc:65"],
  )
})

test("EditorialHistoricalGallery integra bolha, fechamentos, falha de standings e preserva 3 abas", () => {
  assert.match(gallerySource, /filterScoringTeams\(teams, seasonStandings\?\.teams, selectedSeason\)/)
  assert.match(gallerySource, /loadStandingsForSeason\(selectedSeason\)/)
  assert.match(gallerySource, /\(teamsError \|\| standingsError\) && selectedSeason/)
  assert.match(gallerySource, /activeBubbleTeam/)
  assert.match(gallerySource, /Fechar resumo da equipe/)
  assert.match(gallerySource, /document\.addEventListener\("pointerdown", handlePointerDown\)/)
  assert.match(gallerySource, /event\.stopPropagation\(\)/)
  assert.match(gallerySource, /setActiveBubbleTeam\(null\)/)
  assert.match(gallerySource, /Ver ficha completa/)
  assert.match(gallerySource, /value="historia"/)
  assert.match(gallerySource, /value="campanha"/)
  assert.match(gallerySource, /value="numeros"/)
})
