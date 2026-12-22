import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

import type { Team } from "../src/lib/api"
import {
  createHistoricalNarrativeStore,
  findNarrativeForTeam,
  resolveHistoricalIdentity,
  validateNarrativesIndex,
  validateSeasonNarrativesFile,
  validateTeamSeasonNarrative,
} from "../src/lib/historical-narratives"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PUBLIC_HISTORY_DIR = path.resolve(__dirname, "../public/history")

async function runTests() {
  // 1. Real index.json + pilot files (1954, 2004, 2009) must pass strict schema validation
  const rawIndex = JSON.parse(
    fs.readFileSync(path.join(PUBLIC_HISTORY_DIR, "index.json"), "utf8"),
  )
  const index = validateNarrativesIndex(rawIndex)
  assert.ok(index, "index.json must validate")
  assert.deepEqual(index.available_seasons, [1954, 2004, 2009])

  for (const season of index.available_seasons) {
    const rawSeason = JSON.parse(
      fs.readFileSync(path.join(PUBLIC_HISTORY_DIR, "seasons", `${season}.json`), "utf8"),
    )
    const seasonFile = validateSeasonNarrativesFile(rawSeason)
    assert.ok(seasonFile, `seasons/${season}.json must validate`)
    for (const narrative of Object.values(seasonFile.teams)) {
      assert.ok(narrative.sources.length >= 1, `${season}/${narrative.team_key} needs sources`)
      assert.deepEqual(narrative.photos ?? [], [], "pilot entries must not ship unverified photos")
    }
  }

  // 2. Schema rejects missing sources or photos without license/credit
  const invalidNoSources = validateTeamSeasonNarrative({
    team_key: "Mercedes",
    season: 1954,
    status: "published",
    headline: "Resumo",
    sections: {
      context: "ctx",
      technical: "tec",
      drivers_and_episodes: "drv",
      legacy: "leg",
    },
    sources: [],
  })
  assert.equal(invalidNoSources, null)

  const invalidPhotoLicense = validateTeamSeasonNarrative({
    team_key: "Mercedes",
    season: 1954,
    status: "published",
    headline: "Resumo",
    sections: {
      context: "ctx",
      technical: "tec",
      drivers_and_episodes: "drv",
      legacy: "leg",
    },
    photos: [
      {
        url: "https://example.com/photo.jpg",
        alt: "W196",
        caption: "W196 em Reims",
        credit: "Arquivo",
        license: "",
        source_url: "https://example.com",
      },
    ],
    sources: [
      {
        title: "F1",
        publisher: "Formula 1",
        url: "https://www.formula1.com",
        accessed_at: "2026-12-22",
      },
    ],
  })
  assert.equal(invalidPhotoLicense, null)

  // 3. Loader caches season, deduplicates concurrent requests, and skips unindexed seasons
  const calls: string[] = []
  const store = createHistoricalNarrativeStore(async (reqPath) => {
    calls.push(reqPath)
    if (reqPath === "/history/index.json") {
      return { ok: true, status: 200, json: async () => rawIndex }
    }
    if (reqPath === "/history/seasons/1954.json") {
      const data = JSON.parse(
        fs.readFileSync(path.join(PUBLIC_HISTORY_DIR, "seasons/1954.json"), "utf8"),
      )
      return { ok: true, status: 200, json: async () => data }
    }
    return { ok: false, status: 404, json: async () => ({}) }
  })

  const [p1, p2] = await Promise.all([store.loadSeason(1954), store.loadSeason(1954)])
  assert.ok(p1 && p2)
  assert.equal(
    calls.filter((c) => c === "/history/seasons/1954.json").length,
    1,
    "concurrent requests for 1954 should deduplicate",
  )

  await store.loadSeason(1954)
  assert.equal(
    calls.filter((c) => c === "/history/seasons/1954.json").length,
    1,
    "cached 1954 should not refetch",
  )

  const unindexed = await store.loadSeason(1988)
  assert.equal(unindexed, null)
  assert.equal(
    calls.filter((c) => c === "/history/seasons/1988.json").length,
    0,
    "unindexed season should not trigger season JSON fetch",
  )

  // 4. Historical identity override and anachronism guard
  const modernMercedes: Team = {
    id: 1,
    name: "Mercedes",
    base_city: "Brackley",
    base_country: "Alemanha",
    engine_manufacturer: "Mercedes",
    founded_year: 2010,
  } as Team

  const merc1954Narrative = findNarrativeForTeam(p1, "Mercedes", 1954)
  assert.ok(merc1954Narrative)

  const merc1954Identity = resolveHistoricalIdentity(modernMercedes, 1954, merc1954Narrative)
  assert.equal(merc1954Identity.officialName, "Daimler-Benz AG (Mercedes-Benz)")
  assert.equal(merc1954Identity.base, "Stuttgart, Alemanha")
  assert.equal(merc1954Identity.chassis, "Mercedes-Benz W196")
  assert.ok(!merc1954Identity.base.includes("Brackley"))
  assert.ok(!merc1954Identity.founded.includes("2010"))

  const merc1955Unpublished = resolveHistoricalIdentity(modernMercedes, 1955, null)
  assert.equal(merc1955Unpublished.anachronismPrevented, true)
  assert.equal(merc1955Unpublished.base, "Não cadastrado para 1955")
  assert.equal(merc1955Unpublished.founded, "Não cadastrado para 1955")

  // 5. UI contract check on EditorialHistoricalGallery
  const gallerySrc = fs.readFileSync(
    path.resolve(__dirname, "../src/components/editorial/editorial-historical-gallery.tsx"),
    "utf8",
  )
  assert.ok(gallerySrc.includes("História"))
  assert.ok(gallerySrc.includes("Campanha"))
  assert.ok(gallerySrc.includes("Números &amp; Fontes"))
  assert.ok(gallerySrc.includes("resolveHistoricalIdentity"))
  assert.ok(gallerySrc.includes("narrativeGateRef"))

  console.log("acervo_historico_narratives.test.ts: 5/5 PASS")
}

void runTests()
