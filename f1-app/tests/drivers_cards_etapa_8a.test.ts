import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"

import { filterDriverCardsForSeason, getDriverMonogram } from "../src/lib/driver-cards"

const cardPath = path.resolve(__dirname, "../src/components/driver-collectible-card.tsx")
const shellPath = path.resolve(__dirname, "../src/components/apex-card-shell.tsx")
const driversPagePath = path.resolve(__dirname, "../src/pages/drivers.tsx")

const cardSource = fs.readFileSync(cardPath, "utf8")
const shellSource = fs.readFileSync(shellPath, "utf8")
const combinedCardSource = `${cardSource}\n${shellSource}`
const driversPageSource = fs.readFileSync(driversPagePath, "utf8")

test("getDriverMonogram prioriza código FIA válido e gera iniciais no fallback", () => {
  assert.equal(getDriverMonogram("Andrea Kimi Antonelli", "ANT"), "ANT")
  assert.equal(getDriverMonogram("Max Verstappen", "ver"), "VER")
  assert.equal(getDriverMonogram("Juan Manuel Fangio", null), "JF")
  assert.equal(getDriverMonogram("Ayrton Senna", ""), "AS")
  assert.equal(getDriverMonogram("Fangio", null), "FA")
  assert.equal(getDriverMonogram("", null), "F1")
})

test("DriverCollectibleCard implementa padrão Apex Edition V6 (5 identidades de equipe, sem estatísticas/posições)", () => {
  assert.match(cardSource, /driver\.headshot_url \?\? standing\?\.headshot_url \?\? null/)
  assert.match(cardSource, /mediaUrl\(rawPhoto, 960\)/)
  assert.doesNotMatch(cardSource, /mediaUrl\(rawPhoto, 240\)/)

  // Enquadramento global sem corte superior (OP-PILOTOS.08)
  assert.match(cardSource, /origin-top translate-y-\[4px\] scale-\[2\.55\]/)
  assert.doesNotMatch(cardSource, /origin-\[50%_5%\]/)
  assert.match(cardSource, /onError=\{\(\) => setBroken\(true\)\}/)
  assert.match(cardSource, /Foil Crest/)
  assert.match(cardSource, /\{monogram\}/)
  assert.match(cardSource, /maskImage/)
  assert.match(cardSource, /break-words/)
  assert.doesNotMatch(cardSource, /truncate\s+.*\{driver\.name\}/)

  // Identidades exclusivas V6
  assert.match(combinedCardSource, /Silver Arrows/)
  assert.match(combinedCardSource, /Bull & Sun/)
  assert.match(combinedCardSource, /Papaya Speed/)
  assert.match(combinedCardSource, /Rosso Corsa/)
  assert.match(combinedCardSource, /Vorsprung/)

  // Remoção obrigatória de estatísticas e posições
  assert.doesNotMatch(cardSource, />\s*PTS\s*</)
  assert.doesNotMatch(cardSource, />\s*VIT\s*</)
  assert.doesNotMatch(cardSource, />\s*PÓD\s*</)
  assert.doesNotMatch(cardSource, />\s*CORR\s*</)
  assert.doesNotMatch(cardSource, /P\{position\}/)
})

test("DriversPage preserva alternância Cartões/Tabela, filtros e grid responsivo", () => {
  assert.match(driversPageSource, /api\.driverStandings\(seasonParam, series\)/)
  assert.match(driversPageSource, /standingsByDriverId/)
  assert.match(driversPageSource, /grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4/)
  assert.match(driversPageSource, /Cartões/)
  assert.match(driversPageSource, /Tabela/)
  assert.match(driversPageSource, /<DriverCollectibleCard/)
  assert.match(driversPageSource, /<VirtualDataTable/)
  assert.match(driversPageSource, /useAppStore/)
  assert.doesNotMatch(driversPageSource, /<SeriesSelector/)
  assert.match(driversPageSource, /<SeasonSelector/)
  assert.match(driversPageSource, /filterDriverCardsForSeason/)
})

test("filterDriverCardsForSeason exibe apenas pilotos com foto aprovada na década de 1950 e preserva 1960–2026", () => {
  const sample1950 = [
    { id: 1, name: "Nino Farina", headshot_url: null },
    { id: 2, name: "Bill Cantrell", headshot_url: null },
    { id: 3, name: "Juan Fangio", headshot_url: null },
    { id: 4, name: "Consalvo Sanesi", headshot_url: "/drivers/fake_unapproved.jpg" },
    { id: 5, name: "Alberto Ascari", headshot_url: null },
  ]
  const filtered1950 = filterDriverCardsForSeason(sample1950, 1950, "f1")
  assert.deepEqual(
    filtered1950.map((d) => d.name),
    ["Nino Farina", "Juan Fangio", "Alberto Ascari"],
  )

  // Temporada 1959 (com foto aprovada vs sem foto aprovada)
  const sample1959 = [
    { id: 10, name: "Jack Brabham", headshot_url: null },
    { id: 11, name: "Tony Brooks", headshot_url: null },
    { id: 12, name: "Bruce McLaren", headshot_url: null },
  ]
  const filtered1959 = filterDriverCardsForSeason(sample1959, 1959, "f1")
  assert.deepEqual(
    filtered1959.map((d) => d.name),
    ["Jack Brabham", "Bruce McLaren"],
  )

  // Temporadas fora de 1950–1959 (1960 e 2026) e F2/F3 preservam todos os cards
  const preserved1960 = filterDriverCardsForSeason(sample1950, 1960, "f1")
  assert.equal(preserved1960.length, sample1950.length)
  const preserved2026 = filterDriverCardsForSeason(sample1950, 2026, "f1")
  assert.equal(preserved2026.length, sample1950.length)
  const preservedF2 = filterDriverCardsForSeason(sample1950, 1955, "f2")
  assert.equal(preservedF2.length, sample1950.length)
})
