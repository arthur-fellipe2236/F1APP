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
const radioSource = fs.readFileSync(
  path.resolve(__dirname, "../src/components/radio-player.tsx"),
  "utf8",
)

test("Header mobile permite encolhimento da marca em 320px sem cortar botão do menu", () => {
  assert.doesNotMatch(layoutSource, /flex items-center gap-2 shrink-0 min-w-0/)
  assert.match(layoutSource, /min-w-0 flex-1/)
})

test("Drawer mobile acompanha altura dinâmica do header em vez de top-[54px] fixo", () => {
  assert.doesNotMatch(layoutSource, /top-\[54px\]/)
  assert.match(layoutSource, /top: `\$\{mobileDrawerTop\}px`/)
  assert.match(layoutSource, /Atalhos do Painel/)
})

test("RadioPlayer é ocultado em mobile quando o menu abre e respeita rodapé e altura máxima", () => {
  assert.match(layoutSource, /<RadioPlayer hideFloating=\{isMobileMenuOpen\} \/>/)
  assert.match(layoutSource, /<footer[^>]*pb-24 md:pb-8/)
  assert.match(radioSource, /hideFloating = false/)
  assert.match(radioSource, /hideFloating && "hidden md:block"/)
  assert.match(radioSource, /max-h-\[70dvh\]/)
})
