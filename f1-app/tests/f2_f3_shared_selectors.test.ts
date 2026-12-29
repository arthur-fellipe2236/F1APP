import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"

import { resolveSeasonReset, ALL_SEASONS_VALUE } from "../src/lib/season-utils"
import { resetF2F3ActiveSeasons, setF2F3ActiveSeason, teamLogo } from "../src/lib/assets"
import {
  mergePersistedAppState,
  normalizePersistedSeries,
  useAppStore,
} from "../src/store"

test("resolveSeasonReset - transitions cleanly from season='all' to active season", () => {
  // F1: navigating from Calendar ('all') to Drivers/Teams (includeAll=false) resets to latest season
  assert.equal(
    resolveSeasonReset({
      series: "f1",
      season: ALL_SEASONS_VALUE,
      seasons: [2026, 2025, 2024],
      loading: false,
      includeAll: false,
    }),
    "2026"
  )

  // F2/F3: navigating from Calendar ('all') to Drivers/Teams resets to active season
  assert.equal(
    resolveSeasonReset({
      series: "f2",
      season: ALL_SEASONS_VALUE,
      seasons: [2027],
      loading: false,
      includeAll: false,
    }),
    "2027"
  )

  // Calendar (includeAll=true) preserves 'all'
  assert.equal(
    resolveSeasonReset({
      series: "f1",
      season: ALL_SEASONS_VALUE,
      seasons: [2026, 2025],
      loading: false,
      includeAll: true,
    }),
    null
  )

  // Switching from F1 2024 to F2 2027 resets season to 2027
  assert.equal(
    resolveSeasonReset({
      series: "f2",
      season: "2024",
      seasons: [2027],
      loading: false,
      includeAll: false,
    }),
    "2027"
  )

  // Never resets prematurely while seasons list is loading
  assert.equal(
    resolveSeasonReset({
      series: "f2",
      season: "2026",
      seasons: [2026, 2025],
      loading: true,
      includeAll: false,
    }),
    null
  )
})

test("Shared Series Selectors - no duplicated SeriesSelector in Drivers, Teams, or Races", () => {
  const pagesDir = path.resolve(process.cwd(), "src/pages")
  for (const file of ["drivers.tsx", "teams.tsx", "races.tsx"]) {
    const src = fs.readFileSync(path.join(pagesDir, file), "utf8")
    assert.equal(
      src.includes("SeriesSelector"),
      false,
      `${file} não deve renderizar SeriesSelector duplicado; apenas o seletor global do header deve existir`
    )
    assert.equal(
      src.includes("useSeasonsState"),
      true,
      `${file} deve usar useSeasonsState`
    )
    assert.equal(
      src.includes("resolveSeasonReset"),
      true,
      `${file} deve usar resolveSeasonReset`
    )
  }

  const layoutSrc = fs.readFileSync(
    path.resolve(process.cwd(), "src/components/layout.tsx"),
    "utf8"
  )
  assert.match(layoutSrc, /value=\{series\}/)
  assert.match(layoutSrc, /onValueChange=\{setSeries\}/)
})

test("F2 & F3 Team Logos - all canonical teams resolve in assets.ts", () => {
  resetF2F3ActiveSeasons()
  setF2F3ActiveSeason("f2", 2026)
  setF2F3ActiveSeason("f3", 2026)

  const f2Teams = [
    "Campos Racing",
    "Invicta Racing",
    "Rodin Motorsport",
    "MP Motorsport",
    "DAMS Lucas Oil",
    "ART Grand Prix",
    "Trident",
    "Hitech Pulse-Eight",
    "Van Amersfoort Racing",
    "Prema Racing",
    "AIX Racing",
  ]

  for (const name of f2Teams) {
    const asset = teamLogo(name, 2026, "f2")
    assert.ok(asset, `Equipe F2 '${name}' deve resolver logo em assets.ts`)
    assert.ok(asset.url && asset.url.length > 0, `Equipe F2 '${name}' deve possuir URL de logo`)
    assert.ok(asset.color && asset.color.startsWith("#"), `Equipe F2 '${name}' deve possuir cor`)
  }

  for (const name of f2Teams.filter((team) => team !== "Invicta Racing")) {
    const asset = teamLogo(name, 2026, "f3")
    assert.ok(asset, `Equipe F3 '${name}' deve resolver logo em assets.ts`)
    assert.ok(asset.url && asset.url.length > 0, `Equipe F3 '${name}' deve possuir URL de logo`)
    assert.ok(asset.color && asset.color.startsWith("#"), `Equipe F3 '${name}' deve possuir cor`)
  }

  assert.equal(teamLogo("Invicta Racing", 2026, "f3"), null)
  assert.equal(teamLogo("Campos Racing", 2026, "f1"), null)
  resetF2F3ActiveSeasons()
})

test("normalizePersistedSeries - accepts only f1, f2, f3 and falls back to f1", () => {
  assert.equal(normalizePersistedSeries("f1"), "f1")
  assert.equal(normalizePersistedSeries("f2"), "f2")
  assert.equal(normalizePersistedSeries("f3"), "f3")

  assert.equal(normalizePersistedSeries("F1"), "f1")
  assert.equal(normalizePersistedSeries("F2"), "f1")
  assert.equal(normalizePersistedSeries("F3"), "f1")
  assert.equal(normalizePersistedSeries("indycar"), "f1")
  assert.equal(normalizePersistedSeries(""), "f1")
  assert.equal(normalizePersistedSeries(null), "f1")
  assert.equal(normalizePersistedSeries(undefined), "f1")
  assert.equal(normalizePersistedSeries(2), "f1")
})

test("useAppStore - normalizes setSeries and persist rehydration merge", () => {
  const store = useAppStore.getState()
  store.setSeries("f2")
  assert.equal(useAppStore.getState().series, "f2")

  store.setSeries("f3")
  assert.equal(useAppStore.getState().series, "f3")

  store.setSeries("INVALID")
  assert.equal(useAppStore.getState().series, "f1")

  store.setSeries("F2")
  assert.equal(useAppStore.getState().series, "f1")

  const currentState = useAppStore.getState()
  assert.equal(mergePersistedAppState({ series: "f2" }, currentState).series, "f2")
  assert.equal(mergePersistedAppState({ series: "f3" }, currentState).series, "f3")
  assert.equal(mergePersistedAppState({ series: "F2" }, currentState).series, "f1")
  assert.equal(mergePersistedAppState({ series: "unknown" }, currentState).series, "f1")
  assert.equal(mergePersistedAppState({ series: null }, currentState).series, "f1")
  assert.equal(mergePersistedAppState({}, currentState).series, "f1")
  assert.equal(mergePersistedAppState(undefined, currentState).series, "f1")
})
