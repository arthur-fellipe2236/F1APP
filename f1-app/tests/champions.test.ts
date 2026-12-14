import test from "node:test"
import assert from "node:assert/strict"

import {
  FIRST_CONSTRUCTORS_CHAMPIONSHIP_SEASON,
  FIRST_DRIVERS_CHAMPIONSHIP_SEASON,
  LAST_OFFICIAL_CHAMPIONSHIP_SEASON,
  OFFICIAL_SEASON_CHAMPIONS,
  buildHallOfChampionsTable,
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

function makeSeasonStandings(season: number, overrides?: {
  driverOfficial?: boolean
  teamOfficial?: boolean
  completedRaces?: number
  totalRaces?: number
  pendingResults?: boolean
}): {
  drivers: Standings<DriverStanding>
  teams: Standings<TeamStanding>
} {
  const drivers: Standings<DriverStanding> = {
    season,
    completed_races: overrides?.completedRaces ?? 23,
    total_races: overrides?.totalRaces ?? 23,
    pending_results: overrides?.pendingResults ?? false,
    ...(overrides?.driverOfficial !== undefined ? { official: overrides.driverOfficial } : {}),
    data: [
      {
        position: 1,
        driver_id: 238,
        driver_name: "Andrea Kimi Antonelli",
        driver_code: "ANT",
        nationality: "Italiano",
        team_name: "Mercedes",
        points: 442,
        wins: 10,
        podiums: 18,
        races: overrides?.completedRaces ?? 23,
      },
    ],
  }
  const teams: Standings<TeamStanding> = {
    season,
    completed_races: overrides?.completedRaces ?? 23,
    total_races: overrides?.totalRaces ?? 23,
    pending_results: overrides?.pendingResults ?? false,
    ...(overrides?.teamOfficial !== undefined ? { official: overrides.teamOfficial } : {}),
    data: [
      {
        position: 1,
        team_id: 1,
        team_name: "Mercedes",
        points: 734,
        wins: 13,
        podiums: 27,
        races: overrides?.completedRaces ?? 23,
      },
    ],
  }
  return { drivers, teams }
}

test("OP-30.40 [2026 23/23] Sem official=true explícito permanece in_progress em ambos os painéis", () => {
  const { drivers, teams } = makeSeasonStandings(2026, {
    completedRaces: 23,
    totalRaces: 23,
    pendingResults: false,
  })
  const result = buildHallSeasonData(2026, drivers, teams, { currentSeason: 2026 })
  assert.equal(result.driver.status, "in_progress")
  assert.equal(result.driver.driverName, null)
  assert.equal(result.constructor.status, "in_progress")
  assert.equal(result.constructor.teamName, null)
})

test("OP-30.40 [2026 official=false] Nunca declara título oficial mesmo com official=true no outro painel ou isSeasonCompleted=true", () => {
  const withDriverFalse = makeSeasonStandings(2026, {
    driverOfficial: false,
    teamOfficial: true,
  })
  const res1 = buildHallSeasonData(2026, withDriverFalse.drivers, withDriverFalse.teams, {
    currentSeason: 2026,
    isSeasonCompleted: true,
  })
  assert.equal(res1.driver.status, "in_progress")
  assert.equal(res1.constructor.status, "in_progress")

  const withTeamFalse = makeSeasonStandings(2026, {
    driverOfficial: true,
    teamOfficial: false,
  })
  const res2 = buildHallSeasonData(2026, withTeamFalse.drivers, withTeamFalse.teams, {
    currentSeason: 2026,
    isSeasonCompleted: true,
  })
  assert.equal(res2.driver.status, "in_progress")
  assert.equal(res2.constructor.status, "in_progress")
})

test("OP-30.40 [2026 official=true / isSeasonCompleted=true] Permite encerramento apenas com confirmação explícita", () => {
  const withOfficialTrue = makeSeasonStandings(2026, { driverOfficial: true })
  const res1 = buildHallSeasonData(2026, withOfficialTrue.drivers, withOfficialTrue.teams, {
    currentSeason: 2026,
  })
  assert.equal(res1.driver.status, "confirmed")
  assert.equal(res1.driver.driverName, "Andrea Kimi Antonelli")
  assert.equal(res1.constructor.status, "confirmed")
  assert.equal(res1.constructor.teamName, "Mercedes")

  const withOption = makeSeasonStandings(2026)
  const res2 = buildHallSeasonData(2026, withOption.drivers, withOption.teams, {
    currentSeason: 2026,
    isSeasonCompleted: true,
  })
  assert.equal(res2.driver.status, "confirmed")
  assert.equal(res2.constructor.status, "confirmed")
})

test("OP-30.40 [2027 & Virada de ano] 2027 permanece in_progress; 2026 só vira histórica se completa", () => {
  const s2027 = makeSeasonStandings(2027, { completedRaces: 24, totalRaces: 24, pendingResults: false })
  const res2027Future = buildHallSeasonData(2027, s2027.drivers, s2027.teams, { currentSeason: 2026 })
  assert.equal(res2027Future.driver.status, "in_progress")
  assert.equal(res2027Future.constructor.status, "in_progress")

  const res2027 = buildHallSeasonData(2027, s2027.drivers, s2027.teams, { currentSeason: 2027 })
  assert.equal(res2027.driver.status, "in_progress")
  assert.equal(res2027.constructor.status, "in_progress")

  const s2026Complete = makeSeasonStandings(2026, { completedRaces: 24, totalRaces: 24, pendingResults: false })
  const res2026Done = buildHallSeasonData(2026, s2026Complete.drivers, s2026Complete.teams, {
    currentSeason: 2027,
  })
  assert.equal(res2026Done.driver.status, "confirmed")
  assert.equal(res2026Done.constructor.status, "confirmed")

  const s2026Incomplete = makeSeasonStandings(2026, { completedRaces: 20, totalRaces: 24, pendingResults: false })
  const res2026Incomplete = buildHallSeasonData(2026, s2026Incomplete.drivers, s2026Incomplete.teams, {
    currentSeason: 2027,
  })
  assert.equal(res2026Incomplete.driver.status, "in_progress")
  assert.equal(res2026Incomplete.constructor.status, "in_progress")
})

test("OP-30.47 Cobertura completa 1950–2026, totais agregados e ausência de duplicações", () => {
  assert.equal(FIRST_DRIVERS_CHAMPIONSHIP_SEASON, 1950)
  assert.equal(FIRST_CONSTRUCTORS_CHAMPIONSHIP_SEASON, 1958)
  assert.equal(LAST_OFFICIAL_CHAMPIONSHIP_SEASON, 2026)
  assert.equal(OFFICIAL_SEASON_CHAMPIONS.length, 77)

  const seasons = OFFICIAL_SEASON_CHAMPIONS.map((r) => r.season)
  assert.equal(new Set(seasons).size, 77)
  assert.equal(seasons[0], 1950)
  assert.equal(seasons[seasons.length - 1], 2026)

  for (const record of OFFICIAL_SEASON_CHAMPIONS) {
    if (record.season < 1958) {
      assert.equal(record.constructorChampion, null, `Temporada ${record.season} não deve ter construtor`)
    } else {
      assert.ok(record.constructorChampion, `Temporada ${record.season} deve ter construtor oficial`)
    }
  }

  const summary = buildHallOfChampionsTable()
  assert.equal(summary.totalDriverSeasons, 77)
  assert.equal(summary.totalConstructorSeasons, 69)
  assert.equal(summary.uniqueDrivers, 36)
  assert.equal(summary.uniqueConstructors, 15)
  assert.equal(summary.rows.length, 51)
  assert.equal(summary.firstDriverSeason, 1950)
  assert.equal(summary.firstConstructorSeason, 1958)
  assert.equal(summary.lastSeason, 2026)

  const rowKeys = summary.rows.map((r) => `${r.category}:${r.champion}`)
  assert.equal(new Set(rowKeys).size, summary.rows.length)

  const driverSum = summary.rows
    .filter((r) => r.category === "Piloto")
    .reduce((acc, r) => acc + r.titlesCount, 0)
  const constructorSum = summary.rows
    .filter((r) => r.category === "Equipe")
    .reduce((acc, r) => acc + r.titlesCount, 0)

  assert.equal(driverSum, 77)
  assert.equal(constructorSum, 69)

  for (const row of summary.rows) {
    assert.equal(row.titlesCount, row.titleYears.length)
    assert.equal(new Set(row.titleYears).size, row.titleYears.length)
    for (let i = 1; i < row.titleYears.length; i++) {
      assert.ok(row.titleYears[i] > row.titleYears[i - 1], `Anos fora de ordem cronológica para ${row.champion}`)
    }
  }
})

test("OP-30.47 Contagens oficiais, inclusão de 2026 e exclusão da McLaren em 2007", () => {
  const summary = buildHallOfChampionsTable()
  const findRow = (category: "Piloto" | "Equipe", champion: string) =>
    summary.rows.find((r) => r.category === category && r.champion === champion)

  assert.deepEqual(findRow("Equipe", "Ferrari")?.titlesCount, 16)
  assert.equal(findRow("Equipe", "Ferrari")?.titleYears.includes(2007), true)

  assert.deepEqual(findRow("Equipe", "McLaren")?.titlesCount, 10)
  assert.equal(findRow("Equipe", "McLaren")?.titleYears.includes(2007), false)

  assert.deepEqual(findRow("Equipe", "Williams")?.titlesCount, 9)
  assert.deepEqual(findRow("Equipe", "Mercedes")?.titlesCount, 9)
  assert.equal(findRow("Equipe", "Mercedes")?.titleYears.includes(2026), true)

  assert.deepEqual(findRow("Piloto", "Michael Schumacher")?.titlesCount, 7)
  assert.deepEqual(findRow("Piloto", "Lewis Hamilton")?.titlesCount, 7)
  assert.deepEqual(findRow("Piloto", "Juan Manuel Fangio")?.titlesCount, 5)
  assert.deepEqual(findRow("Piloto", "Alain Prost")?.titlesCount, 4)
  assert.deepEqual(findRow("Piloto", "Sebastian Vettel")?.titlesCount, 4)
  assert.deepEqual(findRow("Piloto", "Max Verstappen")?.titlesCount, 4)
  assert.deepEqual(findRow("Piloto", "Giuseppe (Nino) Farina")?.titleYears, [1950])
  assert.deepEqual(findRow("Piloto", "Andrea Kimi Antonelli")?.titlesCount, 1)
  assert.deepEqual(findRow("Piloto", "Andrea Kimi Antonelli")?.titleYears, [2026])
})

test("OP-30.47 Ordenação decrescente, desempate alfabético e bloqueio de construtores pré-1958", () => {
  const summary = buildHallOfChampionsTable()

  for (let i = 1; i < summary.rows.length; i++) {
    const prev = summary.rows[i - 1]
    const curr = summary.rows[i]
    assert.ok(prev.titlesCount >= curr.titlesCount, "Ordenação deve ser decrescente por total de títulos")
    if (prev.titlesCount === curr.titlesCount) {
      assert.ok(
        prev.champion.localeCompare(curr.champion, "pt-BR", { sensitivity: "base" }) <= 0,
        `Desempate alfabético falhou entre ${prev.champion} e ${curr.champion}`,
      )
    }
  }

  // Verifica desempates concretos: Mercedes (9) antes de Williams (9); Lewis Hamilton (7) antes de Michael Schumacher (7)
  const idxMercedes = summary.rows.findIndex((r) => r.champion === "Mercedes")
  const idxWilliams = summary.rows.findIndex((r) => r.champion === "Williams")
  assert.ok(idxMercedes >= 0 && idxWilliams > idxMercedes)

  const idxHamilton = summary.rows.findIndex((r) => r.champion === "Lewis Hamilton")
  const idxSchumacher = summary.rows.findIndex((r) => r.champion === "Michael Schumacher")
  assert.ok(idxHamilton >= 0 && idxSchumacher > idxHamilton)

  // Proteção explícita contra entrada sintética de construtor pré-1958 ou temporada duplicada
  const guarded = buildHallOfChampionsTable([
    { season: 1950, driverChampion: "Giuseppe (Nino) Farina", constructorChampion: "Alfa Romeo" },
    { season: 1950, driverChampion: "Giuseppe (Nino) Farina", constructorChampion: "Alfa Romeo" },
    { season: 1958, driverChampion: "Mike Hawthorn", constructorChampion: "Vanwall" },
  ])
  assert.equal(guarded.totalDriverSeasons, 2)
  assert.equal(guarded.totalConstructorSeasons, 1)
  assert.equal(guarded.rows.some((r) => r.champion === "Alfa Romeo"), false)
})
