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

const layoutSource = fs.readFileSync(
  path.resolve(__dirname, "../src/components/layout.tsx"),
  "utf8",
)
const cssSource = fs.readFileSync(
  path.resolve(__dirname, "../src/index.css"),
  "utf8",
)

test("Containers desktop expandem progressivamente de max-w-6xl até 1440px", () => {
  const matches = layoutSource.match(/max-w-6xl min-\[1440px\]:max-w-\[1320px\] 2xl:max-w-\[1440px\]/g) || []
  assert.equal(matches.length, 4)
})

test("Escala tipográfica desktop é isolada em media queries >= 1280px sem alterar html global", () => {
  assert.doesNotMatch(cssSource, /html\s*\{[^}]*font-size/)
  assert.match(cssSource, /@media \(min-width: 1280px\)/)
  assert.match(cssSource, /@media \(min-width: 1536px\)/)
  assert.match(cssSource, /main table th/)
  assert.match(cssSource, /main table td/)
})
