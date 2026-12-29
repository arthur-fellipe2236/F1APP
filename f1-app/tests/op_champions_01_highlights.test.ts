import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { createJiti } from "jiti"
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"

import type { DriverStanding, Standings, TeamStanding } from "../src/lib/api"

const jiti = createJiti(__filename, {
  jsx: true,
  alias: {
    "@": path.resolve(__dirname, "../src"),
  },
})

;(globalThis as { React?: typeof React }).React = React

const {
  APEX_CHAMPION_BEZEL,
  APEX_STEEL_BEZEL,
  ApexCardShell,
  resolveTeamEdition,
} = await jiti.import<typeof import("../src/components/apex-card-shell")>(
  "../src/components/apex-card-shell.tsx",
)
const { DriverCollectibleCard } = await jiti.import<
  typeof import("../src/components/driver-collectible-card")
>("../src/components/driver-collectible-card.tsx")
const { TeamCollectibleCard } = await jiti.import<
  typeof import("../src/components/team-collectible-card")
>("../src/components/team-collectible-card.tsx")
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

  // Temporada futura/não catalogada (2027) com 24/24 corridas sem official=true não destaca
  const unconfirmed2027 = resolveConfirmedChampionsForSeason({
    season: 2027,
    driverStandings: makeDriversStandings(inProgressDrivers.data, { total_races: 24, completed_races: 24, pending_results: false }),
    teamStandings: makeTeamsStandings(inProgressTeams.data, { total_races: 24, completed_races: 24, pending_results: false }),
    currentSeason: 2027,
  })
  assert.equal(unconfirmed2027.isSeasonEnded, false)
  assert.equal(unconfirmed2027.driverChampionName, null)
  assert.equal(unconfirmed2027.constructorChampionName, null)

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

test("7. F2 e F3 2026: confirma campeões por progresso completo sem exigir official=true e bloqueia inconsistências", () => {
  const f2Drivers2026 = makeDriversStandings(
    [
      { position: 1, driver_id: 501, driver_name: "Alexander Dunne", driver_code: "DUN", nationality: "Irish", team_name: "Rodin Motorsport", points: 245, wins: 5, podiums: 11, races: 14 },
      { position: 2, driver_id: 502, driver_name: "Rafael Câmara", driver_code: "CAM", nationality: "Brazilian", team_name: "Campos Racing", points: 210, wins: 4, podiums: 9, races: 14 },
    ],
    { season: 2026, total_races: 14, completed_races: 14, pending_results: false },
  )
  const f2Teams2026 = makeTeamsStandings(
    [
      { position: 1, team_id: 601, team_name: "Campos Racing", points: 360, wins: 6, podiums: 15, races: 14 },
      { position: 2, team_id: 602, team_name: "Rodin Motorsport", points: 310, wins: 5, podiums: 12, races: 14 },
    ],
    { season: 2026, total_races: 14, completed_races: 14, pending_results: false },
  )

  const resF2 = resolveConfirmedChampionsForSeason({
    series: "f2",
    season: 2026,
    driverStandings: f2Drivers2026,
    teamStandings: f2Teams2026,
    currentSeason: 2026,
  })
  assert.equal(resF2.isSeasonEnded, true)
  assert.equal(resF2.driverChampionName, "Alexander Dunne")
  assert.equal(resF2.constructorChampionName, "Campos Racing")
  assert.equal(isDriverSeasonChampion("Alexander Dunne", f2Drivers2026.data[0], resF2.driverChampionName), true)
  assert.equal(isDriverSeasonChampion("Rafael Câmara", f2Drivers2026.data[1], resF2.driverChampionName), false)
  assert.equal(isTeamSeasonChampion("Campos Racing", f2Teams2026.data[0], resF2.constructorChampionName), true)
  assert.equal(isTeamSeasonChampion("Rodin Motorsport", f2Teams2026.data[1], resF2.constructorChampionName), false)

  const f3Drivers2026 = makeDriversStandings(
    [
      { position: 1, driver_id: 701, driver_name: "Ugo Ugochukwu", driver_code: "UGO", nationality: "American", team_name: "Campos Racing", points: 185, wins: 4, podiums: 8, races: 10 },
      { position: 2, driver_id: 702, driver_name: "Freddie Slater", driver_code: "SLA", nationality: "British", team_name: "PREMA Racing", points: 162, wins: 3, podiums: 7, races: 10 },
    ],
    { season: 2026, total_races: 10, completed_races: 10, pending_results: false },
  )
  const f3Teams2026 = makeTeamsStandings(
    [
      { position: 1, team_id: 801, team_name: "Campos Racing", points: 320, wins: 5, podiums: 12, races: 10 },
      { position: 2, team_id: 802, team_name: "PREMA Racing", points: 290, wins: 4, podiums: 11, races: 10 },
    ],
    { season: 2026, total_races: 10, completed_races: 10, pending_results: false },
  )

  const resF3 = resolveConfirmedChampionsForSeason({
    series: "F3",
    season: 2026,
    driverStandings: f3Drivers2026,
    teamStandings: f3Teams2026,
    currentSeason: 2026,
  })
  assert.equal(resF3.isSeasonEnded, true)
  assert.equal(resF3.driverChampionName, "Ugo Ugochukwu")
  assert.equal(resF3.constructorChampionName, "Campos Racing")
  assert.equal(isDriverSeasonChampion("Ugo Ugochukwu", f3Drivers2026.data[0], resF3.driverChampionName), true)
  assert.equal(isDriverSeasonChampion("Freddie Slater", f3Drivers2026.data[1], resF3.driverChampionName), false)
  assert.equal(isTeamSeasonChampion("Campos Racing", f3Teams2026.data[0], resF3.constructorChampionName), true)
  assert.equal(isTeamSeasonChampion("PREMA Racing", f3Teams2026.data[1], resF3.constructorChampionName), false)

  // Desacoplamento F2/F3: validação independente de driverStandings e teamStandings
  const driversOnly = resolveConfirmedChampionsForSeason({
    series: "f2",
    season: 2026,
    driverStandings: f2Drivers2026,
    teamStandings: null,
    currentSeason: 2026,
  })
  assert.equal(driversOnly.driverChampionName, "Alexander Dunne")
  assert.equal(driversOnly.constructorChampionName, null)
  assert.equal(driversOnly.isSeasonEnded, false)

  const teamsOnly = resolveConfirmedChampionsForSeason({
    series: "f2",
    season: 2026,
    driverStandings: undefined,
    teamStandings: f2Teams2026,
    currentSeason: 2026,
  })
  assert.equal(teamsOnly.driverChampionName, null)
  assert.equal(teamsOnly.constructorChampionName, "Campos Racing")
  assert.equal(teamsOnly.isSeasonEnded, false)

  const driversCompleteTeamsIncomplete = resolveConfirmedChampionsForSeason({
    series: "f2",
    season: 2026,
    driverStandings: f2Drivers2026,
    teamStandings: makeTeamsStandings(f2Teams2026.data, { season: 2026, total_races: 14, completed_races: 13, pending_results: false }),
    currentSeason: 2026,
  })
  assert.equal(driversCompleteTeamsIncomplete.driverChampionName, "Alexander Dunne")
  assert.equal(driversCompleteTeamsIncomplete.constructorChampionName, null)
  assert.equal(driversCompleteTeamsIncomplete.isSeasonEnded, false)

  const teamsCompleteDriversIncomplete = resolveConfirmedChampionsForSeason({
    series: "f2",
    season: 2026,
    driverStandings: makeDriversStandings(f2Drivers2026.data, { season: 2026, total_races: 14, completed_races: 13, pending_results: false }),
    teamStandings: f2Teams2026,
    currentSeason: 2026,
  })
  assert.equal(teamsCompleteDriversIncomplete.driverChampionName, null)
  assert.equal(teamsCompleteDriversIncomplete.constructorChampionName, "Campos Racing")
  assert.equal(teamsCompleteDriversIncomplete.isSeasonEnded, false)

  // Ambas inválidas / inconsistentes: nenhum título confirmado
  const bothInvalidCases: Array<[string, Standings<DriverStanding> | null | undefined, Standings<TeamStanding> | null | undefined]> = [
    ["ambas incompletas", makeDriversStandings(f2Drivers2026.data, { season: 2026, total_races: 14, completed_races: 13, pending_results: false }), makeTeamsStandings(f2Teams2026.data, { season: 2026, total_races: 14, completed_races: 13, pending_results: false })],
    ["ambas com pending_results true", makeDriversStandings(f2Drivers2026.data, { season: 2026, total_races: 14, completed_races: 14, pending_results: true }), makeTeamsStandings(f2Teams2026.data, { season: 2026, total_races: 14, completed_races: 14, pending_results: true })],
    ["ambas ausentes", undefined, null],
    ["temporadas divergentes", makeDriversStandings(f2Drivers2026.data, { season: 2025, total_races: 14, completed_races: 14, pending_results: false }), makeTeamsStandings(f2Teams2026.data, { season: 2025, total_races: 14, completed_races: 14, pending_results: false })],
    ["total_races ausente/zero", makeDriversStandings(f2Drivers2026.data, { season: 2026, total_races: 0, completed_races: 0, pending_results: false }), makeTeamsStandings(f2Teams2026.data, { season: 2026, total_races: 0, completed_races: 0, pending_results: false })],
    ["pending_results ausente", makeDriversStandings(f2Drivers2026.data, { season: 2026, total_races: 14, completed_races: 14 }), makeTeamsStandings(f2Teams2026.data, { season: 2026, total_races: 14, completed_races: 14 })],
  ]

  for (const [label, d, t] of bothInvalidCases) {
    const res = resolveConfirmedChampionsForSeason({
      series: "f2",
      season: 2026,
      driverStandings: d,
      teamStandings: t,
      currentSeason: 2026,
    })
    assert.equal(res.isSeasonEnded, false, `${label} must not end season`)
    assert.equal(res.driverChampionName, null, `${label} driver must be null`)
    assert.equal(res.constructorChampionName, null, `${label} constructor must be null`)
  }

  // Isolamento da Home: dashboard.tsx só consome confirmedChampions quando series === "f1"
  const dashSrc = fs.readFileSync(path.resolve(__dirname, "../src/pages/dashboard.tsx"), "utf8")
  const driversPageSrc = fs.readFileSync(path.resolve(__dirname, "../src/pages/drivers.tsx"), "utf8")
  const teamsPageSrc = fs.readFileSync(path.resolve(__dirname, "../src/pages/teams.tsx"), "utf8")
  assert.match(dashSrc, /series === "f1"\s*\?\s*resolveConfirmedChampionsForSeason/)
  assert.match(driversPageSrc, /resolveConfirmedChampionsForSeason\(\{\s*series,/)
  assert.match(teamsPageSrc, /resolveConfirmedChampionsForSeason\(\{\s*series,/)
})

test("8. Borda padrão única em Pilotos e Equipes; dourado exclusivo para campeões confirmados", () => {
  const mercTeamEdition = resolveTeamEdition("", "Mercedes-AMG PETRONAS Formula One Team", "F1", "#00D2BE")
  const mercDriverEdition = resolveTeamEdition("Kimi Antonelli", "Mercedes", "F1", "#00D2BE")
  const mclarenEdition = resolveTeamEdition("Lando Norris", "McLaren", "F1", "#FF8000")
  const ferrariEdition = resolveTeamEdition("Charles Leclerc", "Ferrari", "F1", "#DC0000")
  const redBullEdition = resolveTeamEdition("Max Verstappen", "Red Bull Racing", "F1", "#3671C6")
  const audiEdition = resolveTeamEdition("Gabriel Bortoleto", "Audi", "F1", "#F50537")
  const genericEdition = resolveTeamEdition("Pierre Gasly", "Alpine", "F1", "#0093CC")

  // Todas as edições usam exatamente a mesma borda padrão APEX_STEEL_BEZEL (sem prata/turquesa na borda Mercedes)
  for (const edition of [
    mercTeamEdition,
    mercDriverEdition,
    mclarenEdition,
    ferrariEdition,
    redBullEdition,
    audiEdition,
    genericEdition,
  ]) {
    assert.equal(edition.bezelGradient, APEX_STEEL_BEZEL)
    assert.doesNotMatch(edition.bezelGradient, /#00d2be|#faeaab|#9b7320|#f1d882|#5e440f/i)
    assert.notEqual(edition.bezelGradient, APEX_CHAMPION_BEZEL)
  }

  // 1. Mercedes não campeã = borda padrão
  const mercNonChampionHtml = renderToStaticMarkup(
    React.createElement(TeamCollectibleCard, {
      team: {
        id: 1,
        name: "Mercedes",
        base_city: "Brackley",
        base_country: "United Kingdom",
        engine_manufacturer: "Mercedes",
        founded_year: 1954,
      },
      season: 2026,
      series: "f1",
      isChampion: false,
    }),
  )
  assert.match(mercNonChampionHtml, /data-edition="mercedes"/)
  assert.doesNotMatch(mercNonChampionHtml, /data-champion="true"/)
  assert.ok(mercNonChampionHtml.includes("#334155"))
  assert.ok(!mercNonChampionHtml.includes("#fef08a"))

  // 2. Equipe não Mercedes não campeã = borda padrão
  const mclarenNonChampionHtml = renderToStaticMarkup(
    React.createElement(TeamCollectibleCard, {
      team: {
        id: 2,
        name: "McLaren",
        base_city: "Woking",
        base_country: "United Kingdom",
        engine_manufacturer: "Mercedes",
        founded_year: 1966,
      },
      season: 2026,
      series: "f1",
      isChampion: false,
    }),
  )
  assert.match(mclarenNonChampionHtml, /data-edition="mclaren"/)
  assert.doesNotMatch(mclarenNonChampionHtml, /data-champion="true"/)
  assert.ok(mclarenNonChampionHtml.includes("#334155"))
  assert.ok(!mclarenNonChampionHtml.includes("#fef08a"))

  // 3. Piloto campeão = dourado
  const championDriverHtml = renderToStaticMarkup(
    React.createElement(DriverCollectibleCard, {
      driver: {
        id: 4,
        first_name: "Lando",
        last_name: "Norris",
        name: "Lando Norris",
        code: "NOR",
        permanent_number: 4,
        nationality: "British",
        team_id: 2,
        team_name: "McLaren",
      },
      season: 2025,
      seriesLabel: "F1",
      isChampion: true,
    }),
  )
  assert.match(championDriverHtml, /data-champion="true"/)
  assert.ok(championDriverHtml.includes("#fef08a"))

  // 4. Equipe campeã = dourado (inclusive Mercedes quando campeã confirmada)
  const championTeamHtml = renderToStaticMarkup(
    React.createElement(TeamCollectibleCard, {
      team: {
        id: 1,
        name: "Mercedes",
        base_city: "Brackley",
        base_country: "United Kingdom",
        engine_manufacturer: "Mercedes",
        founded_year: 1954,
      },
      season: 2021,
      series: "f1",
      isChampion: true,
    }),
  )
  assert.match(championTeamHtml, /data-edition="mercedes"/)
  assert.match(championTeamHtml, /data-champion="true"/)
  assert.ok(championTeamHtml.includes("#fef08a"))

  // ApexCardShell preserva transição direta entre padrão e dourado
  const shellStandard = renderToStaticMarkup(
    React.createElement(
      ApexCardShell,
      {
        edition: "mercedes",
        bezelGradient: mercTeamEdition.bezelGradient,
        isChampion: false,
      },
      React.createElement("span", null, "Standard"),
    ),
  )
  assert.ok(shellStandard.includes("#334155"))
  assert.ok(!shellStandard.includes("#fef08a"))
})

test("9. OP-CHAMPIONS-2026-FIX.01: 2026 destaca somente Andrea Kimi Antonelli e Mercedes com borda dourada", () => {
  const drivers2026 = makeDriversStandings(
    [
      { position: 1, driver_id: 238, driver_name: "Andrea Kimi Antonelli", driver_code: "ANT", nationality: "Italian", team_name: "Mercedes", points: 442, wins: 8, podiums: 16, races: 23 },
      { position: 2, driver_id: 13, driver_name: "Max Verstappen", driver_code: "VER", nationality: "Dutch", team_name: "Red Bull Racing", points: 341, wins: 5, podiums: 12, races: 23 },
      { position: 3, driver_id: 36, driver_name: "George Russell", driver_code: "RUS", nationality: "British", team_name: "Mercedes", points: 292, wins: 3, podiums: 10, races: 23 },
    ],
    { season: 2026, total_races: 23, completed_races: 23, pending_results: false },
  )
  const teams2026 = makeTeamsStandings(
    [
      { position: 1, team_id: 3, team_name: "Mercedes", points: 734, wins: 13, podiums: 27, races: 23 },
      { position: 2, team_id: 2, team_name: "Ferrari", points: 545, wins: 5, podiums: 18, races: 23 },
      { position: 3, team_id: 8, team_name: "McLaren", points: 486, wins: 4, podiums: 15, races: 23 },
    ],
    { season: 2026, total_races: 23, completed_races: 23, pending_results: false },
  )

  const resolvedDrivers = resolveConfirmedChampionsForSeason({
    series: "f1",
    season: 2026,
    driverStandings: drivers2026,
    currentSeason: 2026,
  })
  assert.equal(resolvedDrivers.driverChampionName, "Andrea Kimi Antonelli")
  assert.equal(isDriverSeasonChampion("Andrea Kimi Antonelli", drivers2026.data[0], resolvedDrivers.driverChampionName), true)
  assert.equal(isDriverSeasonChampion("Max Verstappen", drivers2026.data[1], resolvedDrivers.driverChampionName), false)
  assert.equal(isDriverSeasonChampion("George Russell", drivers2026.data[2], resolvedDrivers.driverChampionName), false)

  const resolvedTeams = resolveConfirmedChampionsForSeason({
    series: "f1",
    season: 2026,
    teamStandings: teams2026,
    currentSeason: 2026,
  })
  assert.equal(resolvedTeams.constructorChampionName, "Mercedes")
  assert.equal(isTeamSeasonChampion("Mercedes", teams2026.data[0], resolvedTeams.constructorChampionName), true)
  assert.equal(isTeamSeasonChampion("Ferrari", teams2026.data[1], resolvedTeams.constructorChampionName), false)
  assert.equal(isTeamSeasonChampion("McLaren", teams2026.data[2], resolvedTeams.constructorChampionName), false)

  const antonelliHtml = renderToStaticMarkup(
    React.createElement(DriverCollectibleCard, {
      driver: {
        id: 238,
        first_name: "Andrea Kimi",
        last_name: "Antonelli",
        name: "Andrea Kimi Antonelli",
        code: "ANT",
        permanent_number: 12,
        nationality: "Italian",
        team_id: 3,
        team_name: "Mercedes",
      },
      standing: drivers2026.data[0],
      teamName: "Mercedes",
      season: 2026,
      seriesLabel: "F1",
      isChampion: true,
    }),
  )
  assert.match(antonelliHtml, /data-champion="true"/)
  assert.ok(antonelliHtml.includes("#fef08a"))

  const russellHtml = renderToStaticMarkup(
    React.createElement(DriverCollectibleCard, {
      driver: {
        id: 36,
        first_name: "George",
        last_name: "Russell",
        name: "George Russell",
        code: "RUS",
        permanent_number: 63,
        nationality: "British",
        team_id: 3,
        team_name: "Mercedes",
      },
      standing: drivers2026.data[2],
      teamName: "Mercedes",
      season: 2026,
      seriesLabel: "F1",
      isChampion: false,
    }),
  )
  assert.doesNotMatch(russellHtml, /data-champion="true"/)
  assert.ok(russellHtml.includes("#334155"))
  assert.ok(!russellHtml.includes("#fef08a"))
  assert.ok(!russellHtml.includes("#00d2be"))
})

console.log(`op_champions_01_highlights.test.ts: ${passed}/${passed + failed} PASS`)
if (failed > 0) {
  process.exit(1)
}
