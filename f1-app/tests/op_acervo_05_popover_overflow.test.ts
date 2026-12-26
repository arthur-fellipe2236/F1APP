import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { computeHistoricalBubbleDesktopPosition } from "../src/lib/historical-team-modal"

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

test("1024x768 com scrollbar (área útil 1009x753): 4ª coluna respeita margem mínima de 12px", () => {
  const pos = computeHistoricalBubbleDesktopPosition({
    anchorRect: { top: 350, left: 740, bottom: 416, width: 190, height: 66 },
    viewportWidth: 1009,
    viewportHeight: 753,
    measuredWidth: 360,
    measuredHeight: 286,
  })
  assert.equal(pos.width, 360)
  assert.ok(pos.left >= 12)
  assert.ok(pos.left + pos.width <= 1009 - 12, `right=${pos.left + pos.width} excedeu ${1009 - 12}`)
  assert.ok(pos.top >= 12)
  assert.ok(pos.top + 286 <= 753 - 12)
})

test("1024x768 (área útil 1009x753): 1ª, 2ª, 3ª e 4ª colunas permanecem dentro da área útil", () => {
  const columns = [
    { top: 350, left: 72, bottom: 416, width: 190, height: 66 },
    { top: 350, left: 295, bottom: 416, width: 190, height: 66 },
    { top: 350, left: 518, bottom: 416, width: 190, height: 66 },
    { top: 350, left: 740, bottom: 416, width: 190, height: 66 },
  ]
  for (const anchorRect of columns) {
    const pos = computeHistoricalBubbleDesktopPosition({
      anchorRect,
      viewportWidth: 1009,
      viewportHeight: 753,
      measuredWidth: 360,
      measuredHeight: 300,
    })
    assert.ok(pos.left >= 12)
    assert.ok(pos.left + pos.width <= 1009 - 12)
    assert.ok(pos.top >= 12)
    assert.ok(pos.top + 300 <= 753 - 12)
  }
})

test("Desktop 1440x900 (área útil 1425x900): posicionamento válido em todas as colunas", () => {
  const posFirst = computeHistoricalBubbleDesktopPosition({
    anchorRect: { top: 400, left: 90, bottom: 466, width: 220, height: 66 },
    viewportWidth: 1425,
    viewportHeight: 900,
    measuredWidth: 360,
    measuredHeight: 286,
  })
  assert.ok(posFirst.left >= 12)
  assert.ok(posFirst.left + posFirst.width <= 1425 - 12)

  const posLast = computeHistoricalBubbleDesktopPosition({
    anchorRect: { top: 400, left: 1110, bottom: 466, width: 220, height: 66 },
    viewportWidth: 1425,
    viewportHeight: 900,
    measuredWidth: 360,
    measuredHeight: 286,
  })
  assert.ok(posLast.left >= 12)
  assert.ok(posLast.left + posLast.width <= 1425 - 12)
})

test("Altura variável e conteúdo maior que a área disponível aplica maxHeight e clamp vertical", () => {
  const posTall = computeHistoricalBubbleDesktopPosition({
    anchorRect: { top: 600, left: 740, bottom: 666, width: 190, height: 66 },
    viewportWidth: 1009,
    viewportHeight: 753,
    measuredWidth: 360,
    measuredHeight: 920,
  })
  assert.equal(posTall.maxHeight, 753 - 24)
  assert.equal(posTall.top, 12)
})

test("Fallback antes da primeira medição e limitação de largura em viewport estreita", () => {
  const fallback = computeHistoricalBubbleDesktopPosition({
    anchorRect: { top: 350, left: 740, bottom: 416, width: 190, height: 66 },
    viewportWidth: 1009,
    viewportHeight: 753,
    measuredWidth: null,
    measuredHeight: null,
  })
  assert.equal(fallback.width, 360)
  assert.ok(fallback.left + fallback.width <= 1009 - 12)
  assert.ok(fallback.top >= 12)

  const narrow = computeHistoricalBubbleDesktopPosition({
    anchorRect: { top: 200, left: 16, bottom: 266, width: 150, height: 66 },
    viewportWidth: 360,
    viewportHeight: 640,
    measuredWidth: null,
    measuredHeight: null,
  })
  assert.equal(narrow.width, 336)
  assert.equal(narrow.left, 12)
})

test("Contrato do componente: usa clientWidth/clientHeight, useLayoutEffect e preserva mobile", () => {
  const gallerySrc = fs.readFileSync(
    path.resolve(__dirname, "../src/components/editorial/editorial-historical-gallery.tsx"),
    "utf8",
  )
  const helperSrc = fs.readFileSync(
    path.resolve(__dirname, "../src/lib/historical-team-modal.ts"),
    "utf8",
  )
  assert.match(helperSrc, /document\.documentElement/)
  assert.match(helperSrc, /docEl\.clientWidth/)
  assert.match(helperSrc, /docEl\.clientHeight/)
  assert.match(gallerySrc, /getEffectiveViewportSize/)
  assert.match(gallerySrc, /computeHistoricalBubbleDesktopPosition/)
  assert.match(gallerySrc, /useLayoutEffect/)
  assert.match(gallerySrc, /overflow-y-auto/)
  assert.match(gallerySrc, /bottom-20 max-h-\[72dvh\]/)
})
