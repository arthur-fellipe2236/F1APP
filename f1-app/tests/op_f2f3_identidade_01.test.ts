import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import {
  displayTeamName,
  driverPhoto,
  getF2F3ActiveSeason,
  getTeamEngine,
  getTeamMetadata,
  registerF2F3RosterTeams,
  resetF2F3ActiveSeasons,
  setF2F3ActiveSeason,
  teamLogo,
} from "../src/lib/assets"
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

test("teamLogo isola estritamente F1, F2 e F3 sem vazamento entre categorias", () => {
  resetF2F3ActiveSeasons()
  setF2F3ActiveSeason("f2", 2026)
  setF2F3ActiveSeason("f3", 2026)

  // F1 não resolve equipes F2/F3
  for (const f2OnlyOrShared of [
    "Campos Racing",
    "Invicta Racing",
    "PREMA Racing",
    "Prema Racing",
    "TRIDENT",
    "Hitech Pulse-Eight",
    "Rodin Motorsport",
    "MP Motorsport",
    "DAMS Lucas Oil",
    "ART Grand Prix",
    "Van Amersfoort Racing",
    "AIX Racing",
  ]) {
    assert.equal(teamLogo(f2OnlyOrShared, 2026, "f1"), null)
    assert.equal(teamLogo(f2OnlyOrShared, 2026), null)
  }

  // F2 e F3 não resolvem equipes F1
  for (const f1Team of [
    "Ferrari",
    "McLaren",
    "Mercedes",
    "Red Bull Racing",
    "Williams",
    "Alpine",
    "Aston Martin",
    "Haas",
    "Audi",
    "Cadillac",
    "Racing Bulls",
  ]) {
    assert.equal(teamLogo(f1Team, 2026, "f2"), null)
    assert.equal(teamLogo(f1Team, 2026, "f3"), null)
    assert.ok(teamLogo(f1Team, 2026, "f1")?.url)
  }

  // Invicta Racing é exclusiva da F2 e não resolve na F3
  assert.ok(teamLogo("Invicta Racing", 2026, "f2")?.url)
  assert.equal(teamLogo("Invicta Racing", 2026, "f3"), null)

  // Equipes extintas/fora do roster atual retornam null (fallback por iniciais)
  assert.equal(teamLogo("Jenzer Motorsport", 2026, "f3"), null)
  assert.equal(teamLogo("PHM AIX Racing", 2026, "f2"), null)
  resetF2F3ActiveSeasons()
})

test("teamLogo F2/F3 acompanha temporada confirmada pelo backend (2026 -> 2027), isola F2 vs F3 e bloqueia temporadas antigas/não confirmadas", () => {
  // 1. Ausência de temporada confirmada: retorna null (iniciais), sem reutilizar logos antigos
  resetF2F3ActiveSeasons()
  assert.equal(getF2F3ActiveSeason("f2"), null)
  assert.equal(getF2F3ActiveSeason("f3"), null)
  assert.equal(teamLogo("Campos Racing", 2026, "f2"), null)
  assert.equal(teamLogo("PREMA Racing", 2026, "f3"), null)
  assert.equal(teamLogo("Campos Racing", undefined, "f2"), null)

  // 2. Temporada 2026 confirmada pelo backend
  setF2F3ActiveSeason("f2", 2026)
  setF2F3ActiveSeason("f3", 2026)
  assert.ok(teamLogo("Campos Racing", 2026, "f2")?.url)
  assert.ok(teamLogo("PREMA Racing", 2026, "f3")?.url)
  // Prevenção de logos para temporadas anteriores
  assert.equal(teamLogo("Campos Racing", 2025, "f2"), null)
  assert.equal(teamLogo("PREMA Racing", 2024, "f3"), null)

  // 3. Mudança de F2 para 2027 sem confirmação de logos não reutiliza URLs de 2026
  setF2F3ActiveSeason("f2", 2027)
  assert.equal(getF2F3ActiveSeason("f2"), 2027)
  assert.equal(teamLogo("Campos Racing", 2027, "f2"), null)
  assert.equal(teamLogo("Campos Racing", 2026, "f2"), null)

  // 4. Confirmação do roster 2027 na F2 mantendo F3 em 2026 (temporadas diferentes entre categorias)
  // Equipes sem logo_url em 2027 não reutilizam catálogo estático de 2026 (retornam null para fallback por iniciais)
  registerF2F3RosterTeams("f2", 2027, [
    {
      name: "Campos Racing",
      logo_url: "https://res.cloudinary.com/prod-f2f3/q_auto/v1770000000/common/f2/2027/camposracing/2027camposracinglogowhite.svg",
      color: "#F58220",
    },
    {
      name: "Invicta Racing",
      color: "#FFD700",
    },
  ])
  assert.equal(getF2F3ActiveSeason("f2"), 2027)
  assert.equal(getF2F3ActiveSeason("f3"), 2026)

  // F2 em 2027 resolve logo confirmado; equipe sem logo_url retorna null; F2 em 2026 (antiga) retorna null
  const campos2027 = teamLogo("Campos Racing", 2027, "f2")
  assert.equal(
    campos2027?.url,
    "https://res.cloudinary.com/prod-f2f3/q_auto/v1770000000/common/f2/2027/camposracing/2027camposracinglogowhite.svg",
  )
  assert.equal(teamLogo("Invicta Racing", 2027, "f2"), null)
  assert.equal(teamLogo("Campos Racing", 2026, "f2"), null)

  // Roster 2027 inteiro sem logo_url não registra assets de 2026
  registerF2F3RosterTeams("f3", 2027, [
    { name: "PREMA Racing", color: "#E30613" },
  ])
  assert.equal(getF2F3ActiveSeason("f3"), 2027)
  assert.equal(teamLogo("PREMA Racing", 2027, "f3"), null)

  // Retorno a 2026 mantém os logos estáticos válidos e isolamento F2/F3
  registerF2F3RosterTeams("f3", 2026, [
    { name: "PREMA Racing", color: "#E30613" },
  ])
  assert.ok(teamLogo("PREMA Racing", 2026, "f3")?.url)
  assert.equal(teamLogo("PREMA Racing", 2027, "f3"), null)
  assert.equal(teamLogo("Invicta Racing", 2026, "f3"), null)

  // F1 histórica permanece intacta independente do estado F2/F3
  assert.ok(teamLogo("Ferrari", 1950, "f1")?.url)
  assert.ok(teamLogo("Ferrari", 2026, "f1")?.url)
  resetF2F3ActiveSeasons()
})

test("displayTeamName aplica nomes oficiais em F2/F3 sem colisão com regras F1", () => {
  assert.equal(displayTeamName("prema", 2026, "f2"), "PREMA Racing")
  assert.equal(displayTeamName("Prema Racing", 2026, "f3"), "PREMA Racing")
  assert.equal(displayTeamName("trident", 2026, "f3"), "TRIDENT")
  assert.equal(displayTeamName("Hitech TGR", 2026, "f3"), "Hitech Pulse-Eight")
  assert.equal(displayTeamName("campos", 2026, "f2"), "Campos Racing")

  // Nomes F1 não sofrem reescrita de patrocinador quando consultados fora de F1
  assert.equal(displayTeamName("Williams", 2026, "f2"), "Williams")
  assert.equal(displayTeamName("Williams", 2026, "f1"), "Atlassian Williams F1 Team")
})

test("driverPhoto prioriza headshots do backend em F2/F3 e evita colisões históricas F1", () => {
  const f2Headshot =
    "https://res.cloudinary.com/prod-f2f3/q_auto/v1770000000/common/f2/2026/invictaracing/rafcam01/2026invictaracingrafcam01right.webp"
  assert.equal(driverPhoto("Rafael Câmara", 2026, f2Headshot, "f2"), f2Headshot)

  // Sem headshot confiável em F2/F3 -> null (fallback por iniciais), nunca foto histórica F1
  assert.equal(driverPhoto("Emerson Fittipaldi Jr.", 2026, null, "f2"), null)
  assert.equal(driverPhoto("Emerson Fittipaldi Jr.", 2026, "   ", "f2"), null)
  assert.equal(driverPhoto("Emerson Fittipaldi Jr.", 2026, null), null)
  assert.equal(driverPhoto("Ugo Ugochukwu", 2026, null, "f3"), null)

  // F1 histórica preservada
  assert.equal(driverPhoto("Emerson Fittipaldi", 1974, null, "f1"), "/drivers/fittipaldi.jpg")
})

test("getTeamMetadata e getTeamEngine não vazam metadados F1 para F2/F3", () => {
  assert.equal(getTeamMetadata("PREMA Racing", 2026, "f3"), null)
  assert.equal(getTeamMetadata("Ferrari", 2026, "f2"), null)
  assert.equal(getTeamEngine("PREMA Racing", 2026, "Mecachrome", "f3"), "Mecachrome")
  assert.equal(getTeamEngine("PREMA Racing", 2026, null, "f3"), "—")
  assert.ok(getTeamMetadata("Ferrari", 2026, "f1"))
})

test("Consumidores principais propagam series para resolução de assets", () => {
  for (const relPath of [
    "../src/components/team-name.tsx",
    "../src/components/driver-collectible-card.tsx",
    "../src/components/team-collectible-card.tsx",
    "../src/components/top5-standings.tsx",
    "../src/components/world-standings-enriched.tsx",
    "../src/components/next-race-card.tsx",
    "../src/pages/drivers.tsx",
    "../src/pages/teams.tsx",
    "../src/pages/dashboard.tsx",
  ]) {
    const src = fs.readFileSync(path.resolve(__dirname, relPath), "utf8")
    assert.match(src, /series/, `${relPath} deve propagar series para resolução de assets`)
  }
})
