import test from "node:test"
import assert from "node:assert/strict"

import {
  selectTop5Drivers,
  resolveNextRaceCardState,
  resolveEditorialTrackPanelView,
} from "../src/lib/next-race-resolver"
import type { NextRace, DriverStanding } from "../src/lib/api"

// Mock de pilotos de teste
const MOCK_STANDINGS_2026: DriverStanding[] = [
  { position: 1, driver_id: 1, driver_name: "Andrea Kimi Antonelli", driver_code: "ANT", nationality: "Italian", team_name: "Mercedes", points: 402, wins: 8, podiums: 16, races: 21 },
  { position: 2, driver_id: 2, driver_name: "Max Verstappen", driver_code: "VER", nationality: "Dutch", team_name: "Red Bull Racing", points: 388, wins: 7, podiums: 15, races: 21 },
  { position: 3, driver_id: 3, driver_name: "Lando Norris", driver_code: "NOR", nationality: "British", team_name: "McLaren", points: 345, wins: 4, podiums: 13, races: 21 },
  { position: 4, driver_id: 4, driver_name: "Charles Leclerc", driver_code: "LEC", nationality: "Monegasque", team_name: "Ferrari", points: 310, wins: 2, podiums: 11, races: 21 },
  { position: 5, driver_id: 5, driver_name: "Lewis Hamilton", driver_code: "HAM", nationality: "British", team_name: "Ferrari", points: 205, wins: 0, podiums: 6, races: 21 },
  { position: 6, driver_id: 6, driver_name: "George Russell", driver_code: "RUS", nationality: "British", team_name: "Mercedes", points: 198, wins: 0, podiums: 5, races: 21 },
  { position: 7, driver_id: 7, driver_name: "Oscar Piastri", driver_code: "PIA", nationality: "Australian", team_name: "McLaren", points: 195, wins: 0, podiums: 4, races: 21 },
]

test("OP-06.54 [Cenário 1] Existência de corridas futuras: prioridade 1 (mostra próxima corrida)", () => {
  const futureRace: NextRace = {
    source: "formula1.com+openf1",
    round: 22,
    name: "Qatar Grand Prix",
    country: "Qatar",
    location: "Lusail",
    circuit: "Lusail",
    weekend_start: "2026-11-27",
    weekend_end: "2026-11-29",
    race_start: "2026-11-29T16:00:00+00:00",
  }

  const res = resolveNextRaceCardState({
    nextRaceData: futureRace,
    driverStandings: MOCK_STANDINGS_2026,
  })

  assert.equal(res.type, "race", "Deve priorizar a corrida futura")
  assert.equal(res.isTest, false)
  assert.equal(res.race?.name, "Qatar Grand Prix")
  assert.equal(res.race?.round, 22)
})

test("OP-06.54 [Cenário 2] Ausência de corridas e existência de testes futuros: prioridade 2 (mostra teste)", () => {
  const futureTest: NextRace = {
    source: "openf1",
    round: null,
    name: "Pre-Season Testing 2027",
    country: "Bahrain",
    location: "Sakhir",
    circuit: "Bahrain International Circuit",
    weekend_start: "2027-02-18",
    weekend_end: "2027-02-20",
    race_start: "2027-02-18T07:00:00+00:00",
    is_testing: true,
  }

  const res = resolveNextRaceCardState({
    nextRaceData: futureTest,
    driverStandings: MOCK_STANDINGS_2026,
  })

  assert.equal(res.type, "test", "Deve priorizar o teste de pré ou pós-temporada")
  assert.equal(res.isTest, true)
  assert.equal(res.race?.name, "Pre-Season Testing 2027")
})

test("OP-06.54 [Cenário 3] Ausência de corridas e testes: prioridade 3 (mostra Top 5 da temporada encerrada)", () => {
  const offseasonPayload: NextRace = {
    source: "auto",
    offseason: true,
    season: 2026,
    message: "Temporada de Fórmula 1 encerrada.",
    round: null,
    name: null,
    country: null,
    location: null,
    circuit: null,
    weekend_start: "",
    weekend_end: "",
    race_start: null,
  }

  const res = resolveNextRaceCardState({
    nextRaceData: offseasonPayload,
    driverStandings: MOCK_STANDINGS_2026,
  })

  assert.equal(res.type, "top5", "Deve exibir o Top 5 oficial de pilotos")
  assert.equal(res.season, 2026)
  assert.equal(res.standings?.length, 5, "Exibe exatamente 5 pilotos")
  assert.equal(res.standings?.[0].driver_name, "Andrea Kimi Antonelli")
  assert.equal(res.standings?.[0].position, 1)
  assert.equal(res.standings?.[4].driver_name, "Lewis Hamilton")
  assert.equal(res.standings?.[4].position, 5)
  // Pilotos P6 e P7 não devem estar presentes
  assert.ok(!res.standings?.some((d) => d.position > 5), "Apenas os 5 primeiros entram")
})

test("OP-06.54 [Cenário 4] Temporada nova: transição automática e independente de anos fixos", () => {
  // Simulando transição para a temporada 2027
  const newSeasonRace: NextRace = {
    source: "formula1.com+openf1",
    round: 1,
    name: "Australian Grand Prix",
    country: "Australia",
    location: "Melbourne",
    circuit: "Albert Park",
    weekend_start: "2027-03-12",
    weekend_end: "2027-03-14",
    race_start: "2027-03-14T05:00:00+00:00",
    season: 2027,
  }

  const res = resolveNextRaceCardState({
    nextRaceData: newSeasonRace,
    driverStandings: [], // Temporada nova sem classificação inicial
  })

  assert.equal(res.type, "race", "Volta automaticamente a exibir corrida ao iniciar nova temporada")
  assert.equal(res.season, 2027)
  assert.equal(res.race?.name, "Australian Grand Prix")
})

test("OP-06.54 [Cenário 5] Classificação com menos de 5 pilotos disponíveis", () => {
  const shortStandings: DriverStanding[] = [
    { position: 1, driver_id: 101, driver_name: "Piloto Alfa", driver_code: "ALF", nationality: "BR", team_name: "Equipe A", points: 50, wins: 2, podiums: 2, races: 2 },
    { position: 2, driver_id: 102, driver_name: "Piloto Beta", driver_code: "BET", nationality: "IT", team_name: "Equipe B", points: 36, wins: 0, podiums: 2, races: 2 },
    { position: 3, driver_id: 103, driver_name: "Piloto Gama", driver_code: "GAM", nationality: "FR", team_name: "Equipe C", points: 25, wins: 0, podiums: 1, races: 2 },
  ]

  const top5 = selectTop5Drivers(shortStandings)
  assert.equal(top5.length, 3, "Deve retornar os 3 pilotos disponíveis sem quebrar ou dar erro de índice")
  assert.equal(top5[0].driver_name, "Piloto Alfa")
  assert.equal(top5[2].driver_name, "Piloto Gama")
})

test("OP-06.54 [Cenário 6] Empates e ordenação oficial preservados", () => {
  const tiedStandings: DriverStanding[] = [
    { position: 1, driver_id: 1, driver_name: "Campeão", driver_code: "CAM", nationality: "BR", team_name: "Team A", points: 100, wins: 3, podiums: 5, races: 10 },
    // Empatados em 88 pontos (como no caso real da F3: Théophile Naël P5 e Pedro Clerot P6)
    { position: 5, driver_id: 5, driver_name: "Théophile Naël", driver_code: "NAË", nationality: "FR", team_name: "VAR", points: 88, wins: 0, podiums: 0, races: 9 },
    { position: 6, driver_id: 6, driver_name: "Pedro Clerot", driver_code: "CLE", nationality: "BR", team_name: "Rodin", points: 88, wins: 0, podiums: 0, races: 9 },
    { position: 2, driver_id: 2, driver_name: "Vice", driver_code: "VIC", nationality: "DE", team_name: "Team B", points: 95, wins: 2, podiums: 4, races: 10 },
    { position: 3, driver_id: 3, driver_name: "Terceiro", driver_code: "TER", nationality: "ES", team_name: "Team C", points: 92, wins: 1, podiums: 3, races: 10 },
    { position: 4, driver_id: 4, driver_name: "Quarto", driver_code: "QUA", nationality: "GB", team_name: "Team D", points: 90, wins: 1, podiums: 2, races: 10 },
  ]

  const top5 = selectTop5Drivers(tiedStandings)
  assert.equal(top5.length, 5, "Deve conter exatamente 5 pilotos")
  assert.equal(top5[0].position, 1)
  assert.equal(top5[1].position, 2)
  assert.equal(top5[2].position, 3)
  assert.equal(top5[3].position, 4)
  assert.equal(top5[4].position, 5, "Quinto lugar oficial deve ser Théophile Naël pelo critério de desempate oficial")
  assert.equal(top5[4].driver_name, "Théophile Naël")
  assert.ok(!top5.some((d) => d.driver_name === "Pedro Clerot"), "P6 empatado em pontos não entra no Top 5 oficial")
})

test("OP-MAPA-PROXIMA-CORRIDA [Cenário 7] Virada 2026->2027, -8 dias e marco exato de -7 dias na F1", () => {
  const f1Payload2027: NextRace = {
    source: "formula1.com+openf1",
    round: 1,
    name: "Bahrain Grand Prix",
    country: "Bahrain",
    location: "Sakhir",
    circuit: "Bahrain International Circuit",
    weekend_start: "2027-03-12",
    weekend_end: "2027-03-14",
    race_start: "2027-03-14T15:00:00+00:00",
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

  // Virada de ano (31/12/2026 e 01/01/2027) -> mantém Top 5 de 2026
  for (const iso of ["2026-12-31T23:00:00Z", "2027-01-01T12:00:00Z"]) {
    const res = resolveNextRaceCardState({
      nextRaceData: f1Payload2027,
      driverStandings: MOCK_STANDINGS_2026,
      referenceDate: new Date(iso),
    })
    assert.equal(res.type, "top5")
    assert.equal(res.season, 2026)
  }

  // -8 dias (1s antes do marco exato de -7 dias) -> ainda mantém Top 5 de 2026
  const atMinus8 = resolveNextRaceCardState({
    nextRaceData: f1Payload2027,
    driverStandings: MOCK_STANDINGS_2026,
    referenceDate: new Date("2027-02-16T23:59:59Z"),
  })
  assert.equal(atMinus8.type, "top5")
  assert.equal(atMinus8.season, 2026)

  // Marco exato de -7 dias -> troca para mapa/local da pré-temporada em Sakhir, sem inventar horário
  const atMinus7 = resolveNextRaceCardState({
    nextRaceData: f1Payload2027,
    driverStandings: MOCK_STANDINGS_2026,
    referenceDate: new Date("2027-02-17T00:00:00Z"),
  })
  assert.equal(atMinus7.type, "test")
  assert.equal(atMinus7.isTest, true)
  assert.equal(atMinus7.race?.location, "Sakhir")
  assert.equal(atMinus7.race?.circuit, "Bahrain International Circuit")
  assert.equal(atMinus7.race?.is_time_confirmed, false)
  assert.equal(atMinus7.race?.race_start, null)
})

test("OP-MAPA-PROXIMA-CORRIDA [Cenário 8] F2 e F3 com status tbd não antecipam abertura nem herdam F1", () => {
  const f2Opening2027: NextRace = {
    source: "fia-formula2-2027",
    round: 1,
    name: "Sakhir Formula 2 Round 2027",
    country: "Bahrain",
    location: "Sakhir",
    circuit: "Bahrain International Circuit",
    weekend_start: "2027-03-12",
    weekend_end: "2027-03-14",
    race_start: "2027-03-14T08:00:00+00:00",
    season: 2027,
    standings_season: 2026,
    preseason: {
      season: 2027,
      series: "f2",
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

  // Em 17/02/2027 (quando F1 já trocou para pré-temporada), F2 permanece no Top 5 de 2026
  const f2InFeb = resolveNextRaceCardState({
    nextRaceData: f2Opening2027,
    driverStandings: MOCK_STANDINGS_2026,
    referenceDate: new Date("2027-02-17T12:00:00Z"),
  })
  assert.equal(f2InFeb.type, "top5")
  assert.equal(f2InFeb.season, 2026)

  // Em 06/03/2027 (-8 dias da corrida, mas dentro de -7 dias do weekend_start? 14/03 - 7d = 07/03)
  // Ainda fora da janela da 1ª etapa oficial -> mantém Top 5, nunca trata abertura como teste
  const f2BeforeWindow = resolveNextRaceCardState({
    nextRaceData: f2Opening2027,
    driverStandings: MOCK_STANDINGS_2026,
    referenceDate: new Date("2027-03-06T12:00:00Z"),
  })
  assert.equal(f2BeforeWindow.type, "top5")

  // Dentro da janela da 1ª etapa oficial (14/03 - 7 dias = 07/03) -> mostra a corrida oficial
  const f2InRaceWindow = resolveNextRaceCardState({
    nextRaceData: f2Opening2027,
    driverStandings: MOCK_STANDINGS_2026,
    referenceDate: new Date("2027-03-08T00:00:00Z"),
  })
  assert.equal(f2InRaceWindow.type, "race")
  assert.equal(f2InRaceWindow.isTest, false)
  assert.equal(f2InRaceWindow.race?.name, "Sakhir Formula 2 Round 2027")
})

test("OP-HOME-MAP.01 [Cenário 9] Durante a temporada, área grande do mapa exibe Top 5 de F1/F2/F3 e troca exatamente em switch_at_utc", () => {
  const activeRaceF1: NextRace = {
    source: "formula1.com+openf1",
    round: 5,
    name: "Saudi Arabian Grand Prix",
    country: "Saudi Arabia",
    location: "Jeddah",
    circuit: "Jeddah Corniche Circuit",
    weekend_start: "2026-04-17",
    weekend_end: "2026-04-19",
    race_start: "2026-04-19T17:00:00+00:00",
    season: 2026,
    standings_season: 2026,
  }

  const inSeasonView = resolveEditorialTrackPanelView({
    race: activeRaceF1,
    effectiveSeason: 2026,
    driverStandings: MOCK_STANDINGS_2026,
  })
  assert.equal(inSeasonView.mode, "top5")
  assert.equal(inSeasonView.seasonLabel, 2026)
  assert.equal(inSeasonView.top5Drivers.length, 5)

  // F2/F3 com datas independentes de pré-temporada vs F1
  const f1Confirmed2027: NextRace = {
    source: "formula1.com+openf1",
    round: 1,
    name: "Bahrain Grand Prix",
    country: "Bahrain",
    location: "Sakhir",
    circuit: "Bahrain International Circuit",
    weekend_start: "2027-03-12",
    weekend_end: "2027-03-14",
    race_start: "2027-03-14T15:00:00+00:00",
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

  const f3ConfirmedLater: NextRace = {
    source: "fia-formula3-2027",
    offseason: true,
    season: 2026,
    standings_season: 2026,
    weekend_start: "",
    weekend_end: "",
    race_start: null,
    preseason: {
      season: 2027,
      series: "f3",
      status: "confirmed",
      name: "FIA Formula 3 Pre-Season Testing 2027",
      start_date: "2027-03-01",
      end_date: "2027-03-03",
      start_utc: "2027-03-01T00:00:00+00:00",
      end_utc: "2027-03-03T23:59:59+00:00",
      switch_at_utc: "2027-02-22T00:00:00+00:00",
      is_time_confirmed: false,
      time_status: "date_only",
      circuit: "Circuit de Barcelona-Catalunya",
      location: "Barcelona",
      country: "Spain",
    },
  }

  // Em 17/02/2027 00:00:00Z, F1 muda para pré-temporada, enquanto F3 segue no Top 5 de 2026
  const atF1Switch = new Date("2027-02-17T00:00:00Z")
  const f1PanelAtSwitch = resolveEditorialTrackPanelView({
    race: f1Confirmed2027,
    effectiveSeason: 2027,
    driverStandings: MOCK_STANDINGS_2026,
    referenceDate: atF1Switch,
  })
  assert.equal(f1PanelAtSwitch.mode, "test")
  assert.equal(f1PanelAtSwitch.activeRace?.location, "Sakhir")

  const f3PanelAtF1Switch = resolveEditorialTrackPanelView({
    race: f3ConfirmedLater,
    effectiveSeason: 2026,
    driverStandings: MOCK_STANDINGS_2026,
    referenceDate: atF1Switch,
  })
  assert.equal(f3PanelAtF1Switch.mode, "top5")
  assert.equal(f3PanelAtF1Switch.seasonLabel, 2026)

  // Em 22/02/2027 00:00:00Z, F3 muda independentemente para Barcelona
  const f3PanelAtOwnSwitch = resolveEditorialTrackPanelView({
    race: f3ConfirmedLater,
    effectiveSeason: 2026,
    driverStandings: MOCK_STANDINGS_2026,
    referenceDate: new Date("2027-02-22T00:00:00Z"),
  })
  assert.equal(f3PanelAtOwnSwitch.mode, "test")
  assert.equal(f3PanelAtOwnSwitch.activeRace?.location, "Barcelona")

  // Fallback seguro quando standings estão vazios durante a temporada ou erro de API
  const emptyStandingsInSeason = resolveEditorialTrackPanelView({
    race: activeRaceF1,
    effectiveSeason: 2026,
    driverStandings: [],
    teamStandings: [],
  })
  assert.equal(emptyStandingsInSeason.mode, "race")

  const apiErrorFallback = resolveEditorialTrackPanelView({
    race: null,
    effectiveSeason: 2026,
    driverStandings: [],
    teamStandings: [],
    error: "Network error",
  })
  assert.equal(apiErrorFallback.mode, "offseason")
})
