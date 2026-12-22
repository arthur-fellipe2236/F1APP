import assert from "node:assert/strict"
import type { DriverStanding, NextRace, TeamStanding } from "../src/lib/api"
import { resolveEditorialTrackPanelView } from "../src/lib/next-race-resolver"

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

const MOCK_DRIVERS_2026: DriverStanding[] = [
  { position: 1, driver_id: 1, driver_name: "Lando Norris", driver_code: "NOR", nationality: "GBR", team_name: "McLaren", points: 420, wins: 8, podiums: 16, races: 24 },
  { position: 2, driver_id: 2, driver_name: "Charles Leclerc", driver_code: "LEC", nationality: "MON", team_name: "Ferrari", points: 398, wins: 6, podiums: 15, races: 24 },
  { position: 3, driver_id: 3, driver_name: "Max Verstappen", driver_code: "VER", nationality: "NED", team_name: "Red Bull Racing", points: 380, wins: 5, podiums: 14, races: 24 },
  { position: 4, driver_id: 4, driver_name: "George Russell", driver_code: "RUS", nationality: "GBR", team_name: "Mercedes", points: 310, wins: 3, podiums: 11, races: 24 },
  { position: 5, driver_id: 5, driver_name: "Oscar Piastri", driver_code: "PIA", nationality: "AUS", team_name: "McLaren", points: 295, wins: 2, podiums: 10, races: 24 },
]

const MOCK_TEAMS_2026: TeamStanding[] = [
  { position: 1, team_id: 1, team_name: "McLaren", points: 715, wins: 10, podiums: 26, races: 24 },
  { position: 2, team_id: 2, team_name: "Ferrari", points: 640, wins: 7, podiums: 21, races: 24 },
  { position: 3, team_id: 3, team_name: "Red Bull Racing", points: 540, wins: 5, podiums: 17, races: 24 },
  { position: 4, team_id: 4, team_name: "Mercedes", points: 490, wins: 3, podiums: 14, races: 24 },
  { position: 5, team_id: 5, team_name: "Aston Martin", points: 180, wins: 0, podiums: 2, races: 24 },
]

const F1_2027_PAYLOAD: NextRace = {
  source: "openf1",
  round: 1,
  name: "Bahrain Grand Prix",
  country: "Bahrain",
  location: "Sakhir",
  circuit: "Bahrain International Circuit",
  weekend_start: "2027-03-11",
  weekend_end: "2027-03-14",
  race_start: "2027-03-13T12:00:00+00:00",
  season: 2027,
  standings_season: 2026,
  preseason: {
    season: 2027,
    series: "f1",
    status: "confirmed",
    name: "Formula 1 Pre-Season Testing 2027",
    start_date: "2027-02-24",
    end_date: "2027-02-27",
    start_utc: "2027-02-24T00:00:00+00:00",
    end_utc: "2027-02-27T23:59:59+00:00",
    switch_at_utc: "2027-02-17T00:00:00+00:00",
    is_time_confirmed: false,
    time_status: "date_only",
    circuit: "Bahrain International Circuit",
    location: "Sakhir",
    country: "Bahrain",
  },
}

test("F1 antes de 17/02/2027 UTC exibe Top 5 de 2026 e não Bahrain Grand Prix", () => {
  const view = resolveEditorialTrackPanelView({
    race: F1_2027_PAYLOAD,
    effectiveSeason: 2026,
    driverStandings: MOCK_DRIVERS_2026,
    teamStandings: MOCK_TEAMS_2026,
    referenceDate: new Date("2026-12-21T23:00:00Z"),
  })
  assert.equal(view.mode, "top5")
  assert.equal(view.seasonLabel, 2026)
  assert.equal(view.top5Drivers.length, 5)
  assert.equal(view.top5Teams.length, 5)
  assert.equal(view.top5Drivers[0].driver_name, "Lando Norris")
})

test("F1 na janela de pré-temporada exibe Sakhir sem horário oficial fictício", () => {
  const view = resolveEditorialTrackPanelView({
    race: F1_2027_PAYLOAD,
    effectiveSeason: 2026,
    driverStandings: MOCK_DRIVERS_2026,
    teamStandings: MOCK_TEAMS_2026,
    referenceDate: new Date("2027-02-17T00:00:00Z"),
  })
  assert.equal(view.mode, "test")
  assert.equal(view.isTesting, true)
  assert.equal(view.isDateOnlyPreseason, true)
  assert.equal(view.preseasonPeriodText, "2027-02-24 a 2027-02-27")
  assert.equal(view.activeRace?.location, "Sakhir")
  assert.equal(view.activeRace?.circuit, "Bahrain International Circuit")
  assert.equal(view.activeRace?.race_start, null)
})

test("F2 e F3 com status tbd exibem Top 5 de 2026 sem placeholder ou testes inexistentes", () => {
  for (const series of ["f2", "f3"] as const) {
    const payload: NextRace = {
      source: "auto",
      offseason: true,
      season: 2026,
      standings_season: 2026,
      message: `Temporada de ${series.toUpperCase()} encerrada.`,
      preseason: {
        season: 2027,
        series,
        status: "tbd",
        name: null,
        start_date: null,
        end_date: null,
        start_utc: null,
        end_utc: null,
        switch_at_utc: null,
        is_time_confirmed: false,
        time_status: "tbd",
        circuit: null,
        location: null,
        country: null,
      },
    }

    const view = resolveEditorialTrackPanelView({
      race: payload,
      effectiveSeason: 2026,
      driverStandings: MOCK_DRIVERS_2026,
      teamStandings: MOCK_TEAMS_2026,
      referenceDate: new Date("2027-02-17T12:00:00Z"),
    })
    assert.equal(view.mode, "top5")
    assert.equal(view.seasonLabel, 2026)
    assert.equal(view.isTesting, false)
    assert.equal(view.top5Drivers.length, 5)
  }
})

test("Seletor histórico (effectiveSeason 2024) não altera a temporada do Top 5 (standings_season 2026)", () => {
  const view = resolveEditorialTrackPanelView({
    race: F1_2027_PAYLOAD,
    effectiveSeason: 2024,
    driverStandings: MOCK_DRIVERS_2026,
    teamStandings: MOCK_TEAMS_2026,
    referenceDate: new Date("2026-12-21T23:00:00Z"),
  })
  assert.equal(view.mode, "top5")
  assert.equal(view.seasonLabel, 2026)
})
