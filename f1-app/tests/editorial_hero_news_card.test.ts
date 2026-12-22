import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"

function test(name: string, fn: () => void) {
  try {
    fn()
    console.log(`PASS: ${name}`)
  } catch (err) {
    console.error(`FAIL: ${name}`)
    console.error(err)
    process.exitCode = 1
  }
}

const heroPath = path.resolve(__dirname, "../src/components/editorial/editorial-hero.tsx")
const heroSource = fs.readFileSync(heroPath, "utf8")

test("EditorialHero remove temperatura de pista (trackTemp / Pista {trackTemp})", () => {
  assert.doesNotMatch(heroSource, /\btrackTemp\b/)
  assert.doesNotMatch(heroSource, /track_temperature/)
  assert.doesNotMatch(heroSource, /Pista\s*\{/)
  assert.doesNotMatch(heroSource, /°C/)
})

test("EditorialHero preserva imagem, kicker, manchete, resumo e indicador de volta ao vivo", () => {
  assert.match(heroSource, /src=\{photoSrc\}/)
  assert.match(heroSource, /className="editorial-hero-kicker"/)
  assert.match(heroSource, /\{kickerLabel\}/)
  assert.match(heroSource, /className="editorial-hero-headline"/)
  assert.match(heroSource, /\{headlineNode\}/)
  assert.match(heroSource, /headlineNews\?\.meta_description/)
  assert.match(heroSource, /\{isLive && currentLap != null && \(/)
  assert.match(heroSource, />Volta \{currentLap\}</)
})
