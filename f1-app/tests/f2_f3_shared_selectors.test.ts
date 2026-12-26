import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"

import { resolveSeasonReset, ALL_SEASONS_VALUE } from "../src/lib/season-utils"
import { teamLogo } from "../src/lib/assets"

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
  const f2f3Teams = [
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

  for (const name of f2f3Teams) {
    const asset = teamLogo(name, 2026)
    assert.ok(asset, `Equipe '${name}' deve resolver logo em assets.ts`)
    assert.ok(asset.url && asset.url.length > 0, `Equipe '${name}' deve possuir URL de logo`)
    assert.ok(asset.color && asset.color.startsWith("#"), `Equipe '${name}' deve possuir cor`)
  }
})
