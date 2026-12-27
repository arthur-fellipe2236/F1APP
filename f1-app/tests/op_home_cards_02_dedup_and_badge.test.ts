import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { api, clearApiRequestCache } from "../src/lib/api"

async function test(name: string, fn: () => Promise<void> | void) {
  try {
    await fn()
    console.log(`PASS: ${name}`)
  } catch (err) {
    console.error(`FAIL: ${name}`)
    console.error(err)
    process.exitCode = 1
  }
}

async function run() {
  await test("Deduplicação in-flight e cache curto de GET eliminam chamadas redundantes da Home", async () => {
    clearApiRequestCache()
    const origFetch = globalThis.fetch
    const calledUrls: string[] = []

    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = typeof input === "string" ? input : input.toString()
      calledUrls.push(url)
      await new Promise((r) => setTimeout(r, 15))
      if (url.includes("/health")) {
        return new Response(JSON.stringify({ status: "ok", service: "f1-api" }), { status: 200 })
      }
      if (url.includes("/seasons")) {
        return new Response(JSON.stringify({ data: [2026, 2025] }), { status: 200 })
      }
      return new Response(
        JSON.stringify({ data: [{ id: 1 }], meta: { page: 1, per_page: 50, total: 1, pages: 1 } }),
        { status: 200 },
      )
    }) as typeof fetch

    try {
      const [h1, h2, h3] = await Promise.all([api.health(), api.health(), api.health()])
      assert.equal(h1.status, "ok")
      assert.equal(h2.status, "ok")
      assert.equal(h3.status, "ok")
      assert.equal(calledUrls.filter((u) => u.includes("/health")).length, 1)

      // Sequential health call still hits network (preserves real latency measurement)
      await api.health()
      assert.equal(calledUrls.filter((u) => u.includes("/health")).length, 2)

      await Promise.all([api.seasons("f1"), api.seasons("f1"), api.seasons("f1")])
      assert.equal(calledUrls.filter((u) => u.includes("/seasons")).length, 1)

      await Promise.all([
        api.driverStandings(2026, "f1"),
        api.driverStandings(2026, "f1"),
        api.teamStandings(2026, "f1"),
        api.teamStandings(2026, "f1"),
      ])
      assert.equal(calledUrls.filter((u) => u.includes("/standings/drivers")).length, 1)
      assert.equal(calledUrls.filter((u) => u.includes("/standings/teams")).length, 1)

      // Param order & implicit page=1 on /races canonicalize to 1 request
      await Promise.all([
        api.races({ page: 1, per_page: 50, season: 2026, series: "f1" }),
        api.races({ season: 2026, series: "f1", per_page: 50 }),
      ])
      assert.equal(calledUrls.filter((u) => u.includes("/races")).length, 1)
    } finally {
      globalThis.fetch = origFetch
      clearApiRequestCache()
    }
  })

  await test("Isolamento por categoria (F1/F2/F3) e temporada é preservado", async () => {
    clearApiRequestCache()
    const origFetch = globalThis.fetch
    const calledUrls: string[] = []

    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = typeof input === "string" ? input : input.toString()
      calledUrls.push(url)
      return new Response(JSON.stringify({ data: [{ url }], season: 2026 }), { status: 200 })
    }) as typeof fetch

    try {
      const [f1, f2, f3, f1Old] = await Promise.all([
        api.driverStandings(2026, "f1"),
        api.driverStandings(2026, "f2"),
        api.driverStandings(2026, "f3"),
        api.driverStandings(2025, "f1"),
      ])
      assert.equal(calledUrls.length, 4)
      assert.notEqual(JSON.stringify(f1), JSON.stringify(f2))
      assert.notEqual(JSON.stringify(f2), JSON.stringify(f3))
      assert.notEqual(JSON.stringify(f1), JSON.stringify(f1Old))
    } finally {
      globalThis.fetch = origFetch
      clearApiRequestCache()
    }
  })

  await test("Contrato TeamBadge fallback e ausência de pontuação nos cards de liderança", () => {
    const dashboardSrc = fs.readFileSync(
      path.resolve(__dirname, "../src/pages/dashboard.tsx"),
      "utf8",
    )
    assert.match(dashboardSrc, /data-team-badge-fallback="true"/)
    assert.match(
      dashboardSrc,
      /data-team-badge-fallback="true"[\s\S]*h-\[68px\] w-\[132px\] sm:h-\[84px\] sm:w-\[168px\] md:h-\[96px\] md:w-\[188px\]/,
    )
    assert.match(dashboardSrc, /useEffect\(\(\) => \{\s*setBroken\(false\)\s*\}, \[name, season\]\)/)
    assert.doesNotMatch(dashboardSrc, /\+\$\{.*\} pts P2/)
  })
}

void run()
