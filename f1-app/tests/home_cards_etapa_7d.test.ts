import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"

import { isConfirmedOfficialChampion } from "../src/lib/home-cards"

const dashboardPath = path.resolve(__dirname, "../src/pages/dashboard.tsx")
const dashboardSource = fs.readFileSync(dashboardPath, "utf8")

test("Card 3 trata races.error isolado quando não há dados válidos e conecta races.reload()", () => {
  assert.match(dashboardSource, /const hasValidRacesProgress =/)
  assert.match(dashboardSource, /\(races\.error && !hasValidRacesProgress\)/)
  assert.match(dashboardSource, /if \(showRacesError\)/)
  assert.match(dashboardSource, /races\.reload\(\)/)
})

test("Card 2 exibe selo Campeã apenas com official === true e nunca em F1 pré-1958", () => {
  assert.match(
    dashboardSource,
    /const showTeamChampionTag =\s*!isPre1958F1 &&\s*isConfirmedOfficialChampion\(teamStandings\.data\?\.official\)/,
  )
  assert.match(dashboardSource, /showTeamChampionTag \?[\s\S]*Campeã/)

  // Validação lógica das condições de exibição
  const evalBadge = (isPre1958F1: boolean, official?: boolean) =>
    !isPre1958F1 && isConfirmedOfficialChampion(official)

  assert.equal(evalBadge(false, true), true)
  assert.equal(evalBadge(false, false), false)
  assert.equal(evalBadge(false, undefined), false)
  assert.equal(evalBadge(true, true), false)
})
