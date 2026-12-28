import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { mediaUrl, upgradeCloudinaryWidth } from "../src/lib/media"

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

test("upgradeCloudinaryWidth substitui w_40 em URLs F2/F3 respeitando width", () => {
  const f2Url =
    "https://res.cloudinary.com/prod-f2f3/c_lfill,w_40/q_auto/d_common:f2:2026:fallback:driver:2026fallbackdriverright.webp/v1770000000/common/f2/2026/invictaracing/fresla01/2026invictaracingfresla01right.webp"
  const f3Url =
    "https://res.cloudinary.com/prod-f2f3/c_lfill,w_40/q_auto/d_common:f3:2026:fallback:driver:2026fallbackdriverright.webp/v1770000000/common/f3/2026/camposracing/thenae01/2026camposracingthenae01right.webp"

  assert.match(upgradeCloudinaryWidth(f2Url, 960), /\/c_lfill,w_640\//)
  assert.match(upgradeCloudinaryWidth(f3Url, 320), /\/c_lfill,w_320\//)

  const proxied = mediaUrl(f2Url, 960)
  assert.ok(proxied && proxied.includes("w_640"))

  const f1Url =
    "https://media.formula1.com/image/upload/v1740000001/common/f1/2026/mclaren/lannor01/2026mclarenlannor01right.webp"
  assert.equal(upgradeCloudinaryWidth(f1Url, 960), f1Url)
  assert.equal(mediaUrl("/drivers/senna.jpg", 960), "/drivers/senna.jpg")
})

test("DriverCollectibleCard aplica enquadramento de busto para recortes F2 e F3", () => {
  const src = fs.readFileSync(
    path.resolve(__dirname, "../src/components/driver-collectible-card.tsx"),
    "utf8",
  )
  assert.match(src, /\/common\/f2\//)
  assert.match(src, /\/common\/f3\//)
  assert.match(src, /mediaUrl\(rawPhoto, 960\)/)
})

test("TeamCollectibleCard e TeamsPage exibem ano de fundação sem separador de milhar", () => {
  const cardSrc = fs.readFileSync(
    path.resolve(__dirname, "../src/components/team-collectible-card.tsx"),
    "utf8",
  )
  const pageSrc = fs.readFileSync(
    path.resolve(__dirname, "../src/pages/teams.tsx"),
    "utf8",
  )
  assert.doesNotMatch(cardSrc, /formatNumber\(founded\)/)
  assert.doesNotMatch(pageSrc, /formatNumber\(year\)/)
  assert.match(cardSrc, /String\(founded\)/)
  assert.match(pageSrc, /String\(year\)/)
})
