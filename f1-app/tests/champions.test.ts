import test from "node:test"
import assert from "node:assert/strict"

import {
  FIRST_CONSTRUCTORS_CHAMPIONSHIP_SEASON,
  buildHallSeasonData,
} from "../src/lib/champions"
import type { DriverStanding, Standings, TeamStanding } from "../src/lib/api"

test("OP-30.23 [1950] Farina campeão de pilotos e construtores não instituído antes de 1958", () => {
  const drivers: Standings<DriverStanding> = {
    season: 1950,
    data: [
      {
        position: 1,
        driver_id: 1,
        driver_name: "Nino Farina",
        driver_code: "FAR",
        nationality: "Italy",
        team_name: "Alfa Romeo",
        points: 30,
        wins: 3,
        podiums: 3,
        races: 6,
      },
    ],
  }
  const teams: Standings<TeamStanding> = {
    season: 1950,
    official: false,
    note: "A Copa de Construtores da FIA so foi criada em 1958. Classificacao retroativa nao-oficial.",
    data: [
      {
        position: 1,
        team_id: 1,
        team_name: "Alfa Romeo",
        points: 48,
        wins: 6,
        podiums: 11,
        races: 6,
      },
    ],
  }

  const result = buildHallSeasonData(1950, drivers, teams, { currentSeason: 2026 })
  assert.equal(FIRST_CONSTRUCTORS_CHAMPIONSHIP_SEASON, 1958)
  assert.equal(result.driver.status, "confirmed")
  assert.equal(result.driver.driverName, "Nino Farina")
  assert.equal(result.driver.teamName, "Alfa Romeo")
  assert.equal(result.driver.photoUrl, "/drivers/farina.jpg")
  assert.equal(result.constructor.status, "not_instituted")
  assert.equal(result.constructor.teamName, null)
  assert.match(result.constructor.note ?? "", /1958/)
})

test("OP-30.23 [1958] Hawthorn e Vanwall confirmados no primeiro Mundial oficial de Construtores", () => {
  const drivers: Standings<DriverStanding> = {
    season: 1958,
    data: [
      {
        position: 1,
        driver_id: 2,
        driver_name: "Mike Hawthorn",
        driver_code: "HAW",
        nationality: "United Kingdom",
        team_name: "Ferrari",
        points: 42,
        wins: 1,
        podiums: 7,
        races: 10,
      },
    ],
  }
  const teams: Standings<TeamStanding> = {
    season: 1958,
    official: true,
    data: [
      {
        position: 1,
        team_id: 2,
        team_name: "Vanwall",
        points: 48,
        wins: 6,
        podiums: 9,
        races: 10,
      },
    ],
  }

  const result = buildHallSeasonData(1958, drivers, teams, { currentSeason: 2026 })
  assert.equal(result.driver.status, "confirmed")
  assert.equal(result.driver.driverName, "Mike Hawthorn")
  assert.equal(result.driver.photoUrl, "/drivers/hawthorn.jpg")
  assert.equal(result.constructor.status, "confirmed")
  assert.equal(result.constructor.teamName, "Vanwall")
  assert.equal(result.constructor.points, 48)
})

test("OP-30.23 [1988] Senna e McLaren confirmados", () => {
  const drivers: Standings<DriverStanding> = {
    season: 1988,
    data: [
      {
        position: 1,
        driver_id: 3,
        driver_name: "Ayrton Senna",
        driver_code: "SEN",
        nationality: "Brazil",
        team_name: "McLaren",
        points: 90,
        wins: 8,
        podiums: 11,
        races: 16,
      },
    ],
  }
  const teams: Standings<TeamStanding> = {
    season: 1988,
    data: [
      {
        position: 1,
        team_id: 3,
        team_name: "McLaren",
        points: 199,
        wins: 15,
        podiums: 25,
        races: 16,
      },
    ],
  }

  const result = buildHallSeasonData(1988, drivers, teams, { currentSeason: 2026 })
  assert.equal(result.driver.status, "confirmed")
  assert.equal(result.driver.driverName, "Ayrton Senna")
  assert.equal(result.driver.photoUrl, "/drivers/senna.jpg")
  assert.equal(result.constructor.status, "confirmed")
  assert.equal(result.constructor.teamName, "McLaren")
})

test("OP-30.23 [1997] Villeneuve e Williams confirmados ignorando piloto desclassificado", () => {
  const drivers: Standings<DriverStanding> = {
    season: 1997,
    data: [
      {
        position: 1,
        driver_id: 4,
        driver_name: "Jacques Villeneuve",
        driver_code: "VIL",
        nationality: "Canada",
        team_name: "Williams",
        points: 81,
        wins: 7,
        podiums: 8,
        races: 17,
      },
      {
        position: 2,
        driver_id: 5,
        driver_name: "Heinz-Harald Frentzen",
        driver_code: "FRE",
        nationality: "Germany",
        team_name: "Williams",
        points: 42,
        wins: 1,
        podiums: 7,
        races: 17,
      },
    ],
  }
  const teams: Standings<TeamStanding> = {
    season: 1997,
    data: [
      {
        position: 1,
        team_id: 4,
        team_name: "Williams",
        points: 123,
        wins: 8,
        podiums: 15,
        races: 17,
      },
    ],
  }

  const result = buildHallSeasonData(1997, drivers, teams, { currentSeason: 2026 })
  assert.equal(result.driver.status, "confirmed")
  assert.equal(result.driver.driverName, "Jacques Villeneuve")
  assert.equal(result.constructor.status, "confirmed")
  assert.equal(result.constructor.teamName, "Williams")
})

test("OP-30.23 [2007] Räikkönen e Ferrari confirmados excluindo McLaren marcada EX e preservando nota oficial", () => {
  const spygateNote =
    "McLaren excluida do Campeonato Mundial de Construtores de 2007 por decisao do Conselho Mundial da FIA (13/09/2007)."
  const drivers: Standings<DriverStanding> = {
    season: 2007,
    data: [
      {
        position: 1,
        driver_id: 6,
        driver_name: "Kimi Räikkönen",
        driver_code: "RAI",
        nationality: "Finland",
        team_name: "Ferrari",
        points: 110,
        wins: 6,
        podiums: 12,
        races: 17,
      },
    ],
  }
  const teams: Standings<TeamStanding> = {
    season: 2007,
    note: spygateNote,
    data: [
      {
        position: 1,
        position_text: "EX",
        excluded: true,
        sanction_type: "championship_exclusion",
        sanction_note: spygateNote,
        team_id: 3,
        team_name: "McLaren",
        points: 0,
        wins: 8,
        podiums: 24,
        races: 17,
      },
      {
        position: 1,
        team_id: 7,
        team_name: "Ferrari",
        points: 204,
        wins: 9,
        podiums: 22,
        races: 17,
      },
    ],
  }

  const result = buildHallSeasonData(2007, drivers, teams, { currentSeason: 2026 })
  assert.equal(result.driver.status, "confirmed")
  assert.equal(result.driver.driverName, "Kimi Räikkönen")
  assert.equal(result.constructor.status, "confirmed")
  assert.equal(result.constructor.teamName, "Ferrari")
  assert.equal(result.constructor.points, 204)
  assert.equal(result.constructor.note, spygateNote)
})

test("OP-30.23 [2025] Norris e McLaren confirmados com fallback limpo de fotografia (null)", () => {
  const drivers: Standings<DriverStanding> = {
    season: 2025,
    data: [
      {
        position: 1,
        driver_id: 8,
        driver_name: "Lando Norris",
        driver_code: "NOR",
        nationality: "United Kingdom",
        headshot_url: null,
        team_name: "McLaren",
        points: 423,
        wins: 7,
        podiums: 18,
        races: 24,
      },
    ],
  }
  const teams: Standings<TeamStanding> = {
    season: 2025,
    data: [
      {
        position: 1,
        team_id: 3,
        team_name: "McLaren",
        points: 833,
        wins: 14,
        podiums: 34,
        races: 24,
      },
    ],
  }

  const result = buildHallSeasonData(2025, drivers, teams, { currentSeason: 2026 })
  assert.equal(result.driver.status, "confirmed")
  assert.equal(result.driver.driverName, "Lando Norris")
  assert.equal(result.driver.photoUrl, null)
  assert.equal(result.constructor.status, "confirmed")
  assert.equal(result.constructor.teamName, "McLaren")
})

test("OP-30.23 [2026] Temporada em andamento não antecipa campeão mesmo havendo líder na API", () => {
  const drivers: Standings<DriverStanding> = {
    season: 2026,
    completed_races: 23,
    total_races: 24,
    pending_results: false,
    data: [
      {
        position: 1,
        driver_id: 9,
        driver_name: "Andrea Kimi Antonelli",
        driver_code: "ANT",
        nationality: "Italy",
        team_name: "Mercedes",
        points: 442,
        wins: 8,
        podiums: 15,
        races: 23,
      },
    ],
  }
  const teams: Standings<TeamStanding> = {
    season: 2026,
    completed_races: 23,
    total_races: 24,
    data: [
      {
        position: 1,
        team_id: 10,
        team_name: "Mercedes",
        points: 734,
        wins: 12,
        podiums: 25,
        races: 23,
      },
    ],
  }

  const result = buildHallSeasonData(2026, drivers, teams, { currentSeason: 2026 })
  assert.equal(result.driver.status, "in_progress")
  assert.equal(result.driver.driverName, null)
  assert.equal(result.constructor.status, "in_progress")
  assert.equal(result.constructor.teamName, null)
})

test("OP-30.23 [Vazio/Inválido] Respostas vazias ou temporada inválida retornam unavailable sem fabricar dados", () => {
  const empty = buildHallSeasonData(1999, { season: 1999, data: [] }, { season: 1999, data: [] }, { currentSeason: 2026 })
  assert.equal(empty.driver.status, "unavailable")
  assert.equal(empty.driver.driverName, null)
  assert.equal(empty.constructor.status, "unavailable")
  assert.equal(empty.constructor.teamName, null)

  const invalid = buildHallSeasonData(1949, null, undefined, { currentSeason: 2026 })
  assert.equal(invalid.driver.status, "unavailable")
  assert.equal(invalid.constructor.status, "unavailable")
})
