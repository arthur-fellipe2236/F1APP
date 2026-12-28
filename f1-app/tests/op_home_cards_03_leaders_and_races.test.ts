import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import {
  computeSeasonProgress,
  partitionStandingsWithFavorite,
  shouldShowRacesCardError,
} from "../src/lib/season-progress"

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

test("Favorito que não lidera não substitui o líder real nos cards de Piloto e Equipe", () => {
  const drivers = [
    { driver_id: "ver", driver_name: "Max Verstappen", position: 1 },
    { driver_id: "nor", driver_name: "Lando Norris", position: 2 },
    { driver_id: "lec", driver_name: "Charles Leclerc", position: 3 },
  ]
  const teams = [
    { team_id: "mcl", team_name: "McLaren", position: 1 },
    { team_id: "fer", team_name: "Ferrari", position: 2 },
    { team_id: "rbr", team_name: "Red Bull Racing", position: 3 },
  ]

  const driverRes = partitionStandingsWithFavorite(drivers, (d) => d.driver_id === "lec")
  assert.equal(driverRes.leader?.driver_id, "ver")
  assert.equal(driverRes.displayRows[0]?.driver_id, "lec")
  assert.equal(driverRes.displayRows.length, 3)

  const teamRes = partitionStandingsWithFavorite(teams, (t) => t.team_id === "rbr")
  assert.equal(teamRes.leader?.team_id, "mcl")
  assert.equal(teamRes.displayRows[0]?.team_id, "rbr")
  assert.equal(teamRes.displayRows.length, 3)
})

test("Temporadas encerradas (ex: F1 2021 e F1 2024) preservam o campeão oficial como líder", () => {
  const closedDrivers = [
    { driver_id: "ver", driver_name: "Max Verstappen", position: 1 },
    { driver_id: "ham", driver_name: "Lewis Hamilton", position: 2 },
  ]
  const closedTeams = [
    { team_id: "mer", team_name: "Mercedes", position: 1 },
    { team_id: "rbr", team_name: "Red Bull Racing", position: 2 },
  ]

  const dRes = partitionStandingsWithFavorite(closedDrivers, (d) => d.driver_id === "ham")
  const tRes = partitionStandingsWithFavorite(closedTeams, (t) => t.team_id === "rbr")

  assert.equal(dRes.leader?.driver_id, "ver")
  assert.equal(tRes.leader?.team_id, "mer")

  const f12021 = computeSeasonProgress({ series: "f1", season: 2021 })
  assert.equal(f12021.completedRaces, 22)
  assert.equal(f12021.totalRaces, 22)
  assert.equal(f12021.status, "completed")
})

test("Falha de /api/v1/races nunca exibe N/0 GPs quando totalRaces <= 0", () => {
  assert.equal(
    shouldShowRacesCardError({
      racesError: true,
      driverStandingsError: false,
      teamStandingsError: false,
      racesLoading: false,
      completedRaces: 5,
      totalRaces: 0,
    }),
    true,
  )

  assert.equal(
    shouldShowRacesCardError({
      racesError: false,
      driverStandingsError: false,
      teamStandingsError: false,
      racesLoading: false,
      completedRaces: 5,
      totalRaces: 0,
    }),
    true,
  )

  // Quando standings já fornecem total oficial válido (> 0 e >= completedRaces), preserva progresso
  assert.equal(
    shouldShowRacesCardError({
      racesError: true,
      driverStandingsError: false,
      teamStandingsError: false,
      racesLoading: false,
      completedRaces: 5,
      totalRaces: 24,
    }),
    false,
  )
})

test("Preserva F2/F3 independentes e uso de partitionStandingsWithFavorite/shouldShowRacesCardError no dashboard", () => {
  const f2 = computeSeasonProgress({
    series: "f2",
    season: 2026,
    driverStandings: { completed_races: 2, total_races: 14 },
  })
  const f3 = computeSeasonProgress({
    series: "f3",
    season: 2026,
    driverStandings: { completed_races: 1, total_races: 10 },
  })
  assert.equal(f2.totalRaces, 14)
  assert.equal(f2.completedRaces, 2)
  assert.equal(f3.totalRaces, 10)
  assert.equal(f3.completedRaces, 1)

  const dashboardSource = fs.readFileSync(
    path.resolve(process.cwd(), "src", "pages", "dashboard.tsx"),
    "utf8",
  )
  assert.match(dashboardSource, /partitionStandingsWithFavorite\(/)
  assert.match(dashboardSource, /shouldShowRacesCardError\(/)
})
