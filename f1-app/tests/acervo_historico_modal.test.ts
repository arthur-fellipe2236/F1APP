import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import type { DriverStanding, Team, TeamStanding } from "../src/lib/api"
import {
  filterTeamsWithSeasonStandings,
  findDriverStandingsForTeam,
  findTeamStandingForSeason,
  mergeTeamsWithStandings,
  getHistoricalOfficialTeamName,
  isPreConstructorsEra,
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

const MERCEDES_TEAM: Team = {
  id: 131,
  name: "Mercedes",
  base_city: "Brackley",
  base_country: "United Kingdom",
  engine_manufacturer: "Mercedes",
  founded_year: 2010,
}

test("Nome oficial histórico por temporada via displayTeamName", () => {
  assert.equal(getHistoricalOfficialTeamName("Mercedes", 1954), "Mercedes-Benz")
  assert.equal(getHistoricalOfficialTeamName("Mercedes", 2010), "Mercedes GP Petronas F1 Team")
  assert.equal(getHistoricalOfficialTeamName("Mercedes", 2018), "Mercedes-AMG Petronas Motorsport")
  assert.equal(
    getHistoricalOfficialTeamName("Mercedes", 2026),
    "Mercedes-AMG PETRONAS Formula One Team",
  )
})

test("Identificação da era pré-Construtores (1950-1957)", () => {
  assert.equal(isPreConstructorsEra(1950), true)
  assert.equal(isPreConstructorsEra(1957), true)
  assert.equal(isPreConstructorsEra(1958), false)
  assert.equal(isPreConstructorsEra(2026), false)
})

test("Correspondência de classificação de construtores por team_id e nome oficial", () => {
  const standings: TeamStanding[] = [
    {
      position: 1,
      team_id: 131,
      team_name: "Mercedes-AMG PETRONAS Formula One Team",
      points: 734,
      wins: 13,
      podiums: 27,
      races: 24,
    },
  ]
  const found = findTeamStandingForSeason(MERCEDES_TEAM, standings, 2026)
  assert.ok(found)
  assert.equal(found.points, 734)
  assert.equal(found.wins, 13)

  const missing = findTeamStandingForSeason(
    { ...MERCEDES_TEAM, id: 999, name: "Equipe Sem Classificação" },
    standings,
    2026,
  )
  assert.equal(missing, null)
})

test("Elegibilidade histórica inclui toda equipe da classificação, mesmo com zero pontos", () => {
  const standings: TeamStanding[] = [
    { position: 10, team_id: 34, team_name: "MF1", points: 0, wins: 0, podiums: 0, races: 14 },
    { position: 11, team_id: 31, team_name: "Super Aguri", points: 0, wins: 0, podiums: 0, races: 18 },
    { position: 12, team_id: 8, team_name: "McLaren", points: 0, wins: 8, podiums: 24, races: 17 },
  ]
  const baseTeams: Team[] = [
    { id: 34, name: "MF1", base_city: null, base_country: null, engine_manufacturer: null, founded_year: null },
    { id: 999, name: "Equipe fora da classificação", base_city: null, base_country: null, engine_manufacturer: null, founded_year: null },
  ]
  const merged = mergeTeamsWithStandings(baseTeams, standings)
  const eligible = filterTeamsWithSeasonStandings(merged, standings, 2007)

  assert.deepEqual(eligible.map((team) => team.name).sort(), ["MF1", "McLaren", "Super Aguri"])
  assert.ok(eligible.every((team) => team.name !== "Equipe fora da classificação"))
})

test("Filtro de pilotos por equipe na temporada e tratamento de lista vazia", () => {
  const drivers: DriverStanding[] = [
    {
      position: 1,
      driver_id: 12,
      driver_name: "Andrea Kimi Antonelli",
      driver_code: "ANT",
      nationality: "ITA",
      team_name: "Mercedes",
      points: 442,
      wins: 7,
      podiums: 15,
      races: 24,
    },
    {
      position: 3,
      driver_id: 63,
      driver_name: "George Russell",
      driver_code: "RUS",
      nationality: "GBR",
      team_name: "Mercedes-AMG PETRONAS Formula One Team",
      points: 292,
      wins: 6,
      podiums: 12,
      races: 24,
    },
    {
      position: 2,
      driver_id: 33,
      driver_name: "Max Verstappen",
      driver_code: "VER",
      nationality: "NED",
      team_name: "Red Bull Racing",
      points: 341,
      wins: 5,
      podiums: 13,
      races: 24,
    },
  ]

  const matched = findDriverStandingsForTeam(MERCEDES_TEAM, drivers, 2026)
  assert.equal(matched.length, 2)
  assert.equal(matched[0].driver_name, "Andrea Kimi Antonelli")
  assert.equal(matched[1].driver_name, "George Russell")
  assert.equal(findDriverStandingsForTeam(MERCEDES_TEAM, [], 1954).length, 0)
})

test("Contrato do componente: somente logo clicável, Dialog reutilizado, cache e limpeza", () => {
  const gallerySrc = fs.readFileSync(
    path.resolve(__dirname, "../src/components/editorial/editorial-historical-gallery.tsx"),
    "utf8",
  )
  assert.match(gallerySrc, /from "@\/components\/ui\/dialog"/)
  assert.match(gallerySrc, /standingsCacheRef/)
  assert.match(gallerySrc, /standingsGateRef/)
  assert.match(gallerySrc, /Mundial de Construtores instituído em 1958/)
  assert.match(gallerySrc, /aria-label=\{`Ver histórico de \$\{teamName\} na temporada \$\{seasonKey\}`\}/)
  assert.match(gallerySrc, /setSelectedTeam\(null\)/)
})
