import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"

import type { DriverStanding, Standings, TeamStanding } from "../src/lib/api"
import {
  isDriverSeasonChampion,
  isTeamSeasonChampion,
  resolveConfirmedChampionsForSeason,
} from "../src/lib/champions"

let passed = 0
let failed = 0

function test(name: string, fn: () => void) {
  try {
    fn()
    console.log(`PASS: ${name}`)
    passed += 1
  } catch (err) {
    console.error(`FAIL: ${name}`)
    console.error(err)
    failed += 1
  }
}

function makeDriversStandings(
  rows: DriverStanding[],
  overrides: Partial<Standings<DriverStanding>> = {},
): Standings<DriverStanding> {
  return {
    data: rows,
    ...overrides,
  }
}

function makeTeamsStandings(
  rows: TeamStanding[],
  overrides: Partial<Standings<TeamStanding>> = {},
): Standings<TeamStanding> {
  return {
    data: rows,
    ...overrides,
  }
}

test("1. Campeão correto em temporadas encerradas (2025 histórica e 2026 com official=true)", () => {
  const drivers2025 = makeDriversStandings(
    [
      { position: 1, driver_id: 1, driver_name: "Lando Norris", driver_code: "NOR", nationality: "British", team_name: "McLaren", points: 423, wins: 7, podiums: 18, races: 24 },
      { position: 2, driver_id: 2, driver_name: "Max Verstappen", driver_code: "VER", nationality: "Dutch", team_name: "Red Bull Racing", points: 421, wins: 8, podiums: 15, races: 24 },
    ],
    { total_races: 24, completed_races: 24, pending_results: false },
  )
  const teams2025 = makeTeamsStandings(
    [
      { position: 1, team_id: 1, team_name: "McLaren", points: 833, wins: 14, podiums: 34, races: 24 },
      { position: 2, team_id: 2, team_name: "Red Bull Racing", points: 502, wins: 8, podiums: 16, races: 24 },
    ],
    { total_races: 24, completed_races: 24, pending_results: false },
  )

  const res2025 = resolveConfirmedChampionsForSeason({
    season: 2025,
    driverStandings: drivers2025,
    teamStandings: teams2025,
    currentSeason: 2026,
  })
  assert.equal(res2025.isSeasonEnded, true)
  assert.equal(res2025.driverChampionName, "Lando Norris")
  assert.equal(res2025.constructorChampionName, "McLaren")

  // Caso 2007 com exclusão (McLaren EX -> Ferrari campeã)
  const teams2007 = makeTeamsStandings(
    [
      { position: null, team_id: 8, team_name: "McLaren", points: 0, wins: 8, podiums: 24, races: 17, excluded: true, position_text: "EX" },
      { position: 1, team_id: 2, team_name: "Ferrari", points: 204, wins: 9, podiums: 22, races: 17 },
    ],
    { total_races: 17, completed_races: 17, pending_results: false },
  )
  const res2007 = resolveConfirmedChampionsForSeason({
    season: 2007,
    teamStandings: teams2007,
    currentSeason: 2026,
  })
  assert.equal(res2007.constructorChampionName, "Ferrari")
  assert.equal(isTeamSeasonChampion("McLaren", teams2007.data[0], res2007.constructorChampionName), false)
  assert.equal(isTeamSeasonChampion("Ferrari", teams2007.data[1], res2007.constructorChampionName), true)

  // Temporada atual 2026 com official=true e sem pendências: destaca
  const res2026Confirmed = resolveConfirmedChampionsForSeason({
    season: 2026,
    driverStandings: makeDriversStandings(
      [{ position: 1, driver_id: 12, driver_name: "Andrea Kimi Antonelli", driver_code: "ANT", nationality: "Italian", team_name: "Mercedes", points: 450, wins: 8, podiums: 16, races: 23 }],
      { total_races: 23, completed_races: 23, pending_results: false, official: true },
    ),
    teamStandings: makeTeamsStandings(
      [{ position: 1, team_id: 3, team_name: "Mercedes", points: 734, wins: 13, podiums: 27, races: 23 }],
      { total_races: 23, completed_races: 23, pending_results: false, official: true },
    ),
    currentSeason: 2026,
  })
  assert.equal(res2026Confirmed.isSeasonEnded, true)
  assert.equal(res2026Confirmed.driverChampionName, "Andrea Kimi Antonelli")
  assert.equal(res2026Confirmed.constructorChampionName, "Mercedes")
})

test("2. Temporada histórica selecionada (1950 pré-Construtores e 1994 completa)", () => {
  const drivers1950 = makeDriversStandings([
    { position: 1, driver_id: 1, driver_name: "Giuseppe Farina", driver_code: "FAR", nationality: "Italian", team_name: "Alfa Romeo", points: 30, wins: 3, podiums: 3, races: 6 },
    { position: 2, driver_id: 2, driver_name: "Juan Manuel Fangio", driver_code: "FAN", nationality: "Argentine", team_name: "Alfa Romeo", points: 27, wins: 3, podiums: 3, races: 6 },
  ])
  const teams1950 = makeTeamsStandings([
    { position: 1, team_id: 1, team_name: "Alfa Romeo", points: 88, wins: 6, podiums: 11, races: 6 },
  ])

  const res1950 = resolveConfirmedChampionsForSeason({
    season: 1950,
    driverStandings: drivers1950,
    teamStandings: teams1950,
    currentSeason: 2026,
  })
  assert.equal(res1950.driverChampionName, "Giuseppe Farina")
  assert.equal(res1950.constructorChampionName, null)

  const drivers1994 = makeDriversStandings([
    { position: 1, driver_id: 10, driver_name: "Michael Schumacher", driver_code: "MSC", nationality: "German", team_name: "Benetton", points: 92, wins: 8, podiums: 10, races: 16 },
  ])
  const teams1994 = makeTeamsStandings([
    { position: 1, team_id: 20, team_name: "Williams", points: 118, wins: 7, podiums: 13, races: 16 },
  ])
  const res1994 = resolveConfirmedChampionsForSeason({
    season: 1994,
    driverStandings: drivers1994,
    teamStandings: teams1994,
    currentSeason: 2026,
  })
  assert.equal(res1994.driverChampionName, "Michael Schumacher")
  assert.equal(res1994.constructorChampionName, "Williams")
})

test("3. Temporada em andamento não gera destaque (provisório não é título)", () => {
  const inProgressDrivers = makeDriversStandings(
    [
      { position: 1, driver_id: 1, driver_name: "Andrea Kimi Antonelli", driver_code: "ANT", nationality: "Italian", team_name: "Mercedes", points: 250, wins: 5, podiums: 9, races: 12 },
    ],
    { total_races: 24, completed_races: 12, pending_results: false },
  )
  const inProgressTeams = makeTeamsStandings(
    [
      { position: 1, team_id: 1, team_name: "Mercedes", points: 410, wins: 7, podiums: 14, races: 12 },
    ],
    { total_races: 24, completed_races: 12, pending_results: false },
  )

  const res = resolveConfirmedChampionsForSeason({
    season: 2026,
    driverStandings: inProgressDrivers,
    teamStandings: inProgressTeams,
    currentSeason: 2026,
  })
  assert.equal(res.isSeasonEnded, false)
  assert.equal(res.driverChampionName, null)
  assert.equal(res.constructorChampionName, null)

  // OP-30.40: Mesmo com 23/23 corridas, sem official=true explícito não destaca em 2026
  const unconfirmed2026 = resolveConfirmedChampionsForSeason({
    season: 2026,
    driverStandings: makeDriversStandings(inProgressDrivers.data, { total_races: 23, completed_races: 23, pending_results: false }),
    teamStandings: makeTeamsStandings(inProgressTeams.data, { total_races: 23, completed_races: 23, pending_results: false }),
    currentSeason: 2026,
  })
  assert.equal(unconfirmed2026.isSeasonEnded, false)
  assert.equal(unconfirmed2026.driverChampionName, null)
  assert.equal(unconfirmed2026.constructorChampionName, null)

  // Mesmo com official=true no outro campo, se pending_results: true ou official: false, não destaca
  const pendingRes = resolveConfirmedChampionsForSeason({
    season: 2026,
    driverStandings: makeDriversStandings(inProgressDrivers.data, { total_races: 24, completed_races: 24, pending_results: true, official: true }),
    teamStandings: makeTeamsStandings(inProgressTeams.data, { total_races: 24, completed_races: 24, official: false }),
    currentSeason: 2026,
  })
  assert.equal(pendingRes.isSeasonEnded, false)
  assert.equal(pendingRes.driverChampionName, null)
  assert.equal(pendingRes.constructorChampionName, null)
})

test("4. Ausência de campeão confirmado (standings vazios, null ou sem posição válida)", () => {
  const emptyRes = resolveConfirmedChampionsForSeason({
    season: 2024,
    driverStandings: makeDriversStandings([]),
    teamStandings: makeTeamsStandings([]),
    currentSeason: 2026,
  })
  assert.equal(emptyRes.isSeasonEnded, false)
  assert.equal(emptyRes.driverChampionName, null)
  assert.equal(emptyRes.constructorChampionName, null)

  const nullRes = resolveConfirmedChampionsForSeason({
    season: 2026,
    driverStandings: null,
    teamStandings: undefined,
    currentSeason: 2026,
  })
  assert.equal(nullRes.isSeasonEnded, false)
  assert.equal(nullRes.driverChampionName, null)
  assert.equal(nullRes.constructorChampionName, null)
})

test("5. Ausência de destaque nos demais cards (somente o campeão recebe true)", () => {
  const rows: DriverStanding[] = [
    { position: 1, driver_id: 1, driver_name: "Lando Norris", driver_code: "NOR", nationality: "British", team_name: "McLaren", points: 423, wins: 7, podiums: 18, races: 24 },
    { position: 2, driver_id: 2, driver_name: "Max Verstappen", driver_code: "VER", nationality: "Dutch", team_name: "Red Bull Racing", points: 421, wins: 8, podiums: 15, races: 24 },
    { position: 3, driver_id: 3, driver_name: "Oscar Piastri", driver_code: "PIA", nationality: "Australian", team_name: "McLaren", points: 390, wins: 6, podiums: 16, races: 24 },
  ]
  const res = resolveConfirmedChampionsForSeason({
    season: 2025,
    driverStandings: makeDriversStandings(rows, { total_races: 24, completed_races: 24 }),
    currentSeason: 2026,
  })
  assert.equal(isDriverSeasonChampion("Lando Norris", rows[0], res.driverChampionName), true)
  assert.equal(isDriverSeasonChampion("Max Verstappen", rows[1], res.driverChampionName), false)
  assert.equal(isDriverSeasonChampion("Oscar Piastri", rows[2], res.driverChampionName), false)
})

test("6. Home sem destaque antes do encerramento + contrato dos componentes", () => {
  // Temporada atual sem total_races e sem official: true não destaca na Home
  const currentNoConfirm = resolveConfirmedChampionsForSeason({
    season: 2026,
    driverStandings: makeDriversStandings([
      { position: 1, driver_id: 1, driver_name: "Andrea Kimi Antonelli", driver_code: "ANT", nationality: "Italian", team_name: "Mercedes", points: 100, wins: 2, podiums: 4, races: 5 },
    ]),
    teamStandings: makeTeamsStandings([
      { position: 1, team_id: 1, team_name: "Mercedes", points: 180, wins: 3, podiums: 6, races: 5 },
    ]),
    currentSeason: 2026,
  })
  assert.equal(currentNoConfirm.driverChampionName, null)
  assert.equal(currentNoConfirm.constructorChampionName, null)

  const shellSrc = fs.readFileSync(path.resolve(__dirname, "../src/components/apex-card-shell.tsx"), "utf8")
  const driverCardSrc = fs.readFileSync(path.resolve(__dirname, "../src/components/driver-collectible-card.tsx"), "utf8")
  const teamCardSrc = fs.readFileSync(path.resolve(__dirname, "../src/components/team-collectible-card.tsx"), "utf8")
  const dashSrc = fs.readFileSync(path.resolve(__dirname, "../src/pages/dashboard.tsx"), "utf8")
  const driversPageSrc = fs.readFileSync(path.resolve(__dirname, "../src/pages/drivers.tsx"), "utf8")
  const teamsPageSrc = fs.readFileSync(path.resolve(__dirname, "../src/pages/teams.tsx"), "utf8")

  assert.match(shellSrc, /APEX_CHAMPION_BEZEL/)
  assert.match(shellSrc, /data-champion/)
  assert.match(driverCardSrc, /isChampion/)
  assert.match(teamCardSrc, /isChampion/)
  assert.match(dashSrc, /resolveConfirmedChampionsForSeason/)
  assert.match(dashSrc, /apexIsChampion/)
  assert.match(driversPageSrc, /resolveConfirmedChampionsForSeason/)
  assert.match(teamsPageSrc, /resolveConfirmedChampionsForSeason/)
})

test("7. Escopo exclusivo F1: vencedores de F2 e F3 não recebem destaque de campeões mundiais", () => {
  const f2Drivers = makeDriversStandings(
    [{ position: 1, driver_id: 501, driver_name: "Gabriel Bortoleto", driver_code: "BOR", nationality: "Brazilian", team_name: "Invicta Racing", points: 214, wins: 2, podiums: 8, races: 14 }],
    { total_races: 14, completed_races: 14, pending_results: false, official: true },
  )
  const f2Teams = makeTeamsStandings(
    [{ position: 1, team_id: 601, team_name: "Invicta Racing", points: 288, wins: 3, podiums: 10, races: 14 }],
    { total_races: 14, completed_races: 14, pending_results: false, official: true },
  )

  for (const s of ["f2", "F2", "f3", "F3"]) {
    const res = resolveConfirmedChampionsForSeason({
      series: s,
      season: 2024,
      driverStandings: f2Drivers,
      teamStandings: f2Teams,
      currentSeason: 2026,
    })
    assert.equal(res.isSeasonEnded, false)
    assert.equal(res.driverChampionName, null)
    assert.equal(res.constructorChampionName, null)
  }

  const dashSrc = fs.readFileSync(path.resolve(__dirname, "../src/pages/dashboard.tsx"), "utf8")
  const driversPageSrc = fs.readFileSync(path.resolve(__dirname, "../src/pages/drivers.tsx"), "utf8")
  const teamsPageSrc = fs.readFileSync(path.resolve(__dirname, "../src/pages/teams.tsx"), "utf8")
  assert.match(dashSrc, /resolveConfirmedChampionsForSeason\(\{\s*series,/)
  assert.match(driversPageSrc, /resolveConfirmedChampionsForSeason\(\{\s*series,/)
  assert.match(teamsPageSrc, /resolveConfirmedChampionsForSeason\(\{\s*series,/)
})

console.log(`op_champions_01_highlights.test.ts: ${passed}/${passed + failed} PASS`)
if (failed > 0) {
  process.exit(1)
}
