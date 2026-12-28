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
  assert.deepEqual(index.available_seasons, Array.from({ length: 77 }, (_, index) => 1950 + index))

  for (const season of index.available_seasons) {
    const rawSeason = JSON.parse(
      fs.readFileSync(path.join(PUBLIC_HISTORY_DIR, "seasons", `${season}.json`), "utf8"),
    )
    const seasonFile = validateSeasonNarrativesFile(rawSeason)
    assert.ok(seasonFile, `seasons/${season}.json must validate`)
    for (const narrative of Object.values(seasonFile.teams)) {
      assert.ok(narrative.sources.length >= 2, `${season}/${narrative.team_key} needs >= 2 verified sources`)
      for (const src of narrative.sources) {
        assert.ok(src.url.startsWith("https://"), `source must use https: ${src.url}`)
        assert.ok(
          !src.url.includes("statsf1.com") && !src.url.includes("mercedes-benz-publicarchive.com"),
          `unverified/error-page source must not be present: ${src.url}`,
        )
      }
      assert.deepEqual(narrative.photos ?? [], [], "pilot entries must not ship unverified photos")
    }
  }

  // 1a. Cobertura 2006–2008: todas as equipes de teamStandings, inclusive zero pontos e exclusão.
  const expectedTeams: Record<number, string[]> = {
    2006: ["Renault", "Ferrari", "McLaren", "Honda", "BMW Sauber", "Toyota", "Red Bull Racing", "Williams", "Toro Rosso", "MF1", "Super Aguri", "Spyker MF1"],
    2007: ["Ferrari", "BMW Sauber", "Renault", "Williams", "Red Bull Racing", "Toyota", "Toro Rosso", "Honda", "Super Aguri", "Spyker", "McLaren"],
    2008: ["Ferrari", "McLaren", "BMW Sauber", "Renault", "Toyota", "Toro Rosso", "Red Bull Racing", "Williams", "Honda", "Force India", "Super Aguri"],
  }
  for (const [seasonKey, names] of Object.entries(expectedTeams)) {
    const season = Number(seasonKey)
    const file = validateSeasonNarrativesFile(
      JSON.parse(fs.readFileSync(path.join(PUBLIC_HISTORY_DIR, "seasons", `${season}.json`), "utf8")),
    )
    assert.ok(file, `season ${season} must validate`)
    assert.deepEqual(Object.keys(file.teams), names, `season ${season} must include every team in teamStandings`)
    for (const name of names) {
      assert.ok(file.teams[name], `${season}/${name} narrative must exist`)
      assert.equal(file.teams[name].status, "partial")
      assert.equal(file.teams[name].sources.length, 2)
    }
  }
  const mclaren2007 = JSON.parse(
    fs.readFileSync(path.join(PUBLIC_HISTORY_DIR, "seasons", "2007.json"), "utf8"),
  ).teams.McLaren
  assert.match(mclaren2007.sections.context, /excluída do Campeonato Mundial de Construtores/)
  assert.match(mclaren2007.sections.context, /8 vitórias e 24 pódios/)

  // 1b. Specific Wave 1 + Wave 2 (1950) checks: 9 teams, omitted founded, Talbot/Simca/Alfa/Milano rules, fallback for others
  const season1950 = validateSeasonNarrativesFile(
    JSON.parse(fs.readFileSync(path.join(PUBLIC_HISTORY_DIR, "seasons", "1950.json"), "utf8")),
  )
  assert.ok(season1950)
  assert.deepEqual(Object.keys(season1950.teams).sort(), [
    "Alfa Romeo",
    "Alta",
    "Cooper",
    "ERA",
    "Ferrari",
    "Maserati",
    "Milano",
    "Simca",
    "Talbot-Lago",
  ])
  for (const entry of Object.values(season1950.teams)) {
    assert.equal(entry.identity_override?.founded, undefined, `${entry.team_key} 1950 must omit founded`)
  }
  assert.equal(season1950.teams["Talbot-Lago"].identity_override?.official_name, "Automobiles Talbot-Darracq SA")
  assert.ok(!season1950.teams["Simca"].identity_override?.engine?.includes("15C"))
  assert.ok(!season1950.teams["Simca"].identity_override?.engine?.includes("T15SC"))
  assert.ok(season1950.teams["Simca"].editorial_notes?.includes("Gordini 15C"))
  assert.ok(season1950.teams["Simca"].editorial_notes?.includes("T15SC"))
  assert.ok(season1950.teams["Milano"].editorial_notes?.includes("Maserati 4CLT-48 [1611]"))

  const modernAlfa: Team = {
    id: 13,
    name: "Alfa Romeo",
    base_city: "Hinwil",
    base_country: "Suíça",
    engine_manufacturer: "Ferrari",
    founded_year: 2018,
  } as Team
  const alfa1950 = findNarrativeForTeam(season1950, "Alfa Romeo", 1950)
  assert.ok(alfa1950)
  const alfaIdentity = resolveHistoricalIdentity(modernAlfa, 1950, alfa1950)
  assert.equal(alfaIdentity.base, "Portello, Milão, Itália")
  assert.ok(!alfaIdentity.base.includes("Hinwil"))

  assert.equal(findNarrativeForTeam(season1950, "Kurtis Kraft", 1950), null)
  const uncurated1950 = resolveHistoricalIdentity(
    { id: 130, name: "Kurtis Kraft", base_country: "Estados Unidos", engine_manufacturer: null, founded_year: null } as Team,
    1950,
    null,
  )
  assert.equal(uncurated1950.anachronismPrevented, true)
  assert.equal(uncurated1950.base, "Não cadastrado para 1950")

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

  // 3. Loader caches season, deduplicates concurrent requests, skips unindexed, and retries after transient errors
  const calls: string[] = []
  let failOnce = true
  const store = createHistoricalNarrativeStore(async (reqPath) => {
    calls.push(reqPath)
    if (reqPath === "/history/index.json") {
      return { ok: true, status: 200, json: async () => rawIndex }
    }
    if (reqPath === "/history/seasons/1954.json") {
      if (failOnce) {
        failOnce = false
        return { ok: false, status: 503, json: async () => ({}) }
      }
      const data = JSON.parse(
        fs.readFileSync(path.join(PUBLIC_HISTORY_DIR, "seasons/1954.json"), "utf8"),
      )
      return { ok: true, status: 200, json: async () => data }
    }
    return { ok: false, status: 404, json: async () => ({}) }
  })

  await assert.rejects(
    () => store.loadSeason(1954),
    /Falha transitória/,
    "503 should reject instead of caching null",
  )

  const [p1, p2] = await Promise.all([store.loadSeason(1954), store.loadSeason(1954)])
  assert.ok(p1 && p2)
  assert.equal(
    calls.filter((c) => c === "/history/seasons/1954.json").length,
    2,
    "retry after transient error should succeed and deduplicate concurrent requests",
  )

  await store.loadSeason(1954)
  assert.equal(
    calls.filter((c) => c === "/history/seasons/1954.json").length,
    2,
    "cached 1954 should not refetch",
  )

  const unindexed = await store.loadSeason(2027)
  assert.equal(unindexed, null)
  assert.equal(
    calls.filter((c) => c === "/history/seasons/2027.json").length,
    0,
    "unindexed season should not trigger season JSON fetch",
  )

  // Definitive 404 on season JSON caches null without retrying
  let calls404 = 0
  const store404 = createHistoricalNarrativeStore(async (reqPath) => {
    if (reqPath === "/history/index.json") {
      return {
        ok: true,
        status: 200,
        json: async () => ({ ...rawIndex, available_seasons: [1954, 1999] }),
      }
    }
    calls404 += 1
    return { ok: false, status: 404, json: async () => ({}) }
  })
  assert.equal(await store404.loadSeason(1999), null)
  assert.equal(await store404.loadSeason(1999), null)
  assert.equal(calls404, 1, "definitive 404 should be cached")

  // Network rejection on index does not poison indexCache
  let indexFail = true
  const storeNetErr = createHistoricalNarrativeStore(async (reqPath) => {
    if (reqPath === "/history/index.json") {
      if (indexFail) {
        indexFail = false
        throw new Error("Network timeout")
      }
      return { ok: true, status: 200, json: async () => rawIndex }
    }
    const data = JSON.parse(
      fs.readFileSync(path.join(PUBLIC_HISTORY_DIR, "seasons/1954.json"), "utf8"),
    )
    return { ok: true, status: 200, json: async () => data }
  })
  await assert.rejects(() => storeNetErr.loadSeason(1954), /Network timeout/)
  const recovered = await storeNetErr.loadSeason(1954)
  assert.ok(recovered, "store should recover after transient index network error")

  // 4. Historical identity override and strict anachronism guard (even when founded_year <= season)
  const modernMercedes: Team = {
    id: 1,
    name: "Mercedes",
    base_city: "Brackley",
    base_country: "Alemanha",
    engine_manufacturer: "Mercedes",
    founded_year: 2010,
  } as Team

  const modernFerrari: Team = {
    id: 2,
    name: "Ferrari",
    base_city: "Maranello",
    base_country: "Itália",
    engine_manufacturer: "Ferrari V6 Turbo Hybrid",
    founded_year: 1950,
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
  assert.equal(merc1955Unpublished.engine, "Não cadastrado para 1955")
  assert.equal(merc1955Unpublished.founded, "Não cadastrado para 1955")

  const ferrari1950Unpublished = resolveHistoricalIdentity(modernFerrari, 1950, null)
  assert.equal(ferrari1950Unpublished.anachronismPrevented, true)
  assert.equal(ferrari1950Unpublished.engine, "Não cadastrado para 1950")
  assert.ok(!ferrari1950Unpublished.engine.includes("V6 Turbo Hybrid"))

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
