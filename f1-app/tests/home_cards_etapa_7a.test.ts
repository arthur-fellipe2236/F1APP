import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"

import {
  formatRunnerUpGap,
  isConfirmedOfficialChampion,
} from "../src/lib/home-cards"

const dashboardPath = path.resolve(__dirname, "../src/pages/dashboard.tsx")
const dashboardSource = fs.readFileSync(dashboardPath, "utf8")

test("formatRunnerUpGap calcula diferença, empate e ausência de P2 corretamente", () => {
  assert.equal(formatRunnerUpGap(734, 672), "+62 pts P2")
  assert.equal(formatRunnerUpGap(42, 25.14), "+16,9 pts P2")
  assert.equal(formatRunnerUpGap(100, 100), "Empate P2")
  assert.equal(formatRunnerUpGap(100, undefined), null)
  assert.equal(formatRunnerUpGap(100, null), null)
  assert.equal(formatRunnerUpGap(undefined, 80), null)
})

test("isConfirmedOfficialChampion só retorna true quando official === true", () => {
  assert.equal(isConfirmedOfficialChampion(true), true)
  assert.equal(isConfirmedOfficialChampion(false), false)
  assert.equal(isConfirmedOfficialChampion(undefined), false)
})

test("Cards 1, 2 e 3 oferecem botão Tentar novamente reutilizando reload() nos estados de erro", () => {
  assert.match(dashboardSource, /function SummaryCardError/)
  assert.match(dashboardSource, />[\s\S]*Tentar novamente[\s\S]*<\/button>/)
  assert.match(dashboardSource, /onRetry=\{driverStandings\.reload\}/)
  assert.match(dashboardSource, /onRetry=\{teamStandings\.reload\}/)
  assert.match(dashboardSource, /races\.reload\(\)[\s\S]*driverStandings\.reload\(\)[\s\S]*teamStandings\.reload\(\)/)
})

test("Card 1 exibe selo Campeão apenas com official === true e Card 2 exibe gap P2 de construtores", () => {
  assert.match(dashboardSource, /isConfirmedOfficialChampion\(\s*driverStandings\.data\?\.official,?\s*\)/)
  assert.match(dashboardSource, /showChampionTag \?[\s\S]*Campeão/)
  assert.match(dashboardSource, /formatRunnerUpGap\(\s*topTeam\.points,\s*teamStandingsData\[1\]\?\.points/)
})
