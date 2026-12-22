import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"

const dashboardPath = path.resolve(__dirname, "../src/pages/dashboard.tsx")
const homeCardsPath = path.resolve(__dirname, "../src/lib/home-cards.ts")
const hallPath = path.resolve(__dirname, "../src/components/editorial/hall-of-champions.tsx")
const cssPath = path.resolve(__dirname, "../src/index.css")

const dashboardSource = fs.readFileSync(dashboardPath, "utf8")
const homeCardsSource = fs.readFileSync(homeCardsPath, "utf8")
const hallSource = fs.readFileSync(hallPath, "utf8")
const cssSource = fs.readFileSync(cssPath, "utf8")

test("Card 1 (Líder do campeonato) inclui gap P2, tipografia editorial e estado de erro", () => {
  assert.match(dashboardSource, /title="Líder do campeonato"/)
  assert.match(dashboardSource, /driverStandingsData\[1\]\?\.points/)
  assert.match(homeCardsSource, /pts P2/)
  assert.match(homeCardsSource, /Empate P2/)
  assert.match(dashboardSource, /driverStandings\.error \?/)
})

test("Card 2 (Líder dos construtores) preserva equipe, pontos e vitórias em pré-1958 com aviso complementar", () => {
  assert.match(dashboardSource, /title="Líder dos construtores"/)
  assert.match(dashboardSource, /const isPre1958F1 = editorialSeries === "f1" && seasonParam != null && seasonParam < 1958/)
  assert.doesNotMatch(dashboardSource, /Anterior a 1958/)
  assert.match(dashboardSource, /O Mundial de Construtores foi instituído oficialmente em 1958\./)
  assert.match(dashboardSource, /if \(topTeam\) \{[\s\S]*isPre1958F1[\s\S]*Pontos[\s\S]*Vitórias/)
  assert.match(dashboardSource, /if \(teamStandings\.error\)/)
})

test("Card 3 (Corridas disputadas) usa régua de etapas StageTickRuler sem badge duplicado", () => {
  assert.match(dashboardSource, /function StageTickRuler/)
  assert.match(dashboardSource, /<StageTickRuler[\s\S]*completed=\{completedRaces\}[\s\S]*total=\{totalRaces\}/)
  assert.doesNotMatch(dashboardSource, /function SeasonProgressBadge/)
  assert.match(cssSource, /\.editorial-tick-ruler/)
  assert.match(cssSource, /\.editorial-tick-bar/)
})

test("Card 4 (Hall dos Campeões) recebe series, consolida contadores e exibe aviso F1 em F2/F3", () => {
  assert.match(dashboardSource, /<HallOfChampions series=\{editorialSeries\}/)
  assert.match(hallSource, /series\?: SeriesCategory/)
  assert.match(hallSource, /series !== "f1"/)
  assert.match(hallSource, /Escopo F1: arquivo exclusivo de campeões mundiais da Fórmula 1/)
  assert.match(hallSource, /\{summary\.uniqueDrivers\} pilotos · \{summary\.uniqueConstructors\} equipes · \{summary\.totalDriverSeasons\} temporadas/)
  assert.match(hallSource, /role="tablist"/)
  assert.match(hallSource, /handleTabKeyDown/)
})

test("SummaryCard e CSS preservam estética editorial sem group-hover falso", () => {
  assert.match(cssSource, /\.editorial-summary-card/)
  assert.doesNotMatch(dashboardSource, /group-hover:opacity/)
})
