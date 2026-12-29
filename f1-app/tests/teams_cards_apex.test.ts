import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { createJiti } from "jiti"
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"

import type { Team } from "../src/lib/api"
import { displayTeamName } from "../src/lib/assets"

const jiti = createJiti(__filename, {
  jsx: true,
  alias: {
    "@": path.resolve(__dirname, "../src"),
  },
})

;(globalThis as { React?: typeof React }).React = React

const { TeamCollectibleCard } = await jiti.import<
  typeof import("../src/components/team-collectible-card")
>("../src/components/team-collectible-card.tsx")

const teamCardPath = path.resolve(__dirname, "../src/components/team-collectible-card.tsx")
const teamsPagePath = path.resolve(__dirname, "../src/pages/teams.tsx")

const teamCardSource = fs.readFileSync(teamCardPath, "utf8")
const teamsPageSource = fs.readFileSync(teamsPagePath, "utf8")

test("TeamCollectibleCard reutiliza ApexCardShell e preserva dados e tratamento de logos", () => {
  assert.match(teamCardSource, /from "@\/components\/apex-card-shell"/)
  assert.match(teamCardSource, /<ApexCardShell/)
  assert.match(teamCardSource, /resolveTeamEdition\(/)
  assert.match(teamCardSource, /logo\?\.color \|\| team\.color_hex \|\| "#E10600"/)
  assert.match(teamCardSource, /season \? `\$\{seriesLabel\} · \$\{season\}` : seriesLabel/)
  assert.match(teamCardSource, /displayTeamName\(team\.name, season(, normalizedSeries)?\)/)
  assert.match(teamCardSource, /getTeamEngine\(team\.name, season, team\.engine_manufacturer(, normalizedSeries)?\)/)
  assert.match(teamCardSource, /engineLogo\(engineName\)/)
  assert.match(teamCardSource, /flagFromCountry\(country\)/)
  assert.match(teamCardSource, /formatCountry\(country\)/)
  assert.match(teamCardSource, /break-words/)
  assert.doesNotMatch(teamCardSource, /truncate.*\{fullName\}/)

  // Tratamento de logos brancas, históricas (1950) e fallback
  assert.match(teamCardSource, /logowhite\.svg/)
  assert.match(teamCardSource, /brightness-0/)
  assert.match(teamCardSource, /\/teams\/historical\//)
  assert.match(teamCardSource, /bg-transparent border-0 shadow-none ring-0 p-0/)
  assert.match(teamCardSource, /onError=\{\(\) => setLogoBroken\(true\)\}/)
})

test("TeamCollectibleCard renderiza equipe moderna, nome histórico e logo 1950 sem erro", () => {
  const ferrari: Team = {
    id: 6,
    name: "Ferrari",
    base_city: "Maranello",
    base_country: "Italy",
    engine_manufacturer: "Ferrari",
    founded_year: 1950,
    color_hex: "#E80020",
  }

  const ferrariHtml = renderToStaticMarkup(
    React.createElement(TeamCollectibleCard, {
      team: ferrari,
      season: 2026,
      series: "f1",
    }),
  )

  assert.match(ferrariHtml, /data-edition="ferrari"/)
  assert.match(ferrariHtml, /Rosso Corsa/)
  assert.match(ferrariHtml, /F1 · 2026/)
  assert.match(ferrariHtml, new RegExp(displayTeamName("Ferrari", 2026).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")))
  assert.match(ferrariHtml, /Maranello, Itália/)
  assert.match(ferrariHtml, /Ferrari/)
  assert.match(ferrariHtml, /1\.?929/)

  const alfa1950: Team = {
    id: 51,
    name: "Alfa Romeo",
    base_city: "Milan",
    base_country: "Italy",
    engine_manufacturer: "Alfa Romeo",
    founded_year: 1950,
    color_hex: "#900000",
  }

  const alfa1950Html = renderToStaticMarkup(
    React.createElement(TeamCollectibleCard, {
      team: alfa1950,
      season: 1950,
      series: "f1",
    }),
  )

  assert.match(alfa1950Html, /bg-transparent border-0 shadow-none ring-0 p-0/)
  assert.match(alfa1950Html, /F1 · 1950/)
  assert.match(alfa1950Html, /Alfa Romeo/)

  const williams1992: Team = {
    id: 3,
    name: "Williams",
    base_city: "Grove",
    base_country: "United Kingdom",
    engine_manufacturer: "Renault",
    founded_year: 1977,
    color_hex: "#1868DB",
  }

  const williams1992Html = renderToStaticMarkup(
    React.createElement(TeamCollectibleCard, {
      team: williams1992,
      season: 1992,
      series: "f1",
    }),
  )

  assert.match(williams1992Html, /F1 · 1992/)
  assert.match(
    williams1992Html,
    new RegExp(displayTeamName("Williams", 1992).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
  )
})

test("TeamCollectibleCard suporta F2/F3, prioridade de color_hex e ausência de temporada", () => {
  const customF2Team: Team & { color_hex?: string | null } = {
    id: 999,
    name: "Campos Racing Test",
    base_city: "Alzira",
    base_country: "Spain",
    engine_manufacturer: "Mecachrome",
    founded_year: 1997,
    color_hex: "#0055FF",
  }

  const html = renderToStaticMarkup(
    React.createElement(TeamCollectibleCard, {
      team: customF2Team,
      season: 2026,
      series: "f2",
    }),
  )

  assert.match(html, /F2 · 2026/)
  assert.match(html, /Campos Racing Test/)
  assert.match(html, /CRT/)
  assert.match(html, /background-color:#0055FF/)
  assert.match(html, /Mecachrome/)
  assert.match(html, /1\.?997/)

  const noSeasonF3Html = renderToStaticMarkup(
    React.createElement(TeamCollectibleCard, {
      team: { ...customF2Team, color_hex: null },
      series: "f3",
    }),
  )

  assert.match(noSeasonF3Html, />F3</)
  assert.doesNotMatch(noSeasonF3Html, /F3 ·/)
  assert.match(noSeasonF3Html, /background-color:#E10600/)
})

test("TeamsPage inicia em Cartões, preserva alternância Cartões | Tabela e grid responsivo", () => {
  assert.match(teamsPageSource, /useState<"cards" \| "table">\("cards"\)/)
  assert.match(teamsPageSource, /Cartões/)
  assert.match(teamsPageSource, /Tabela/)
  assert.match(teamsPageSource, /grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4/)
  assert.match(teamsPageSource, /<TeamCollectibleCard/)
  assert.match(teamsPageSource, /<VirtualDataTable/)
  assert.match(teamsPageSource, /useAppStore/)
  assert.doesNotMatch(teamsPageSource, /<SeriesSelector/)
  assert.match(teamsPageSource, /<SeasonSelector/)
  assert.match(teamsPageSource, /getTeamStandingsOrder/)
})
