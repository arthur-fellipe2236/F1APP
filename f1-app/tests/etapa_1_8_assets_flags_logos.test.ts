import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"

import {
  driverPhoto,
  flagFromCountry,
  flagFromNationality,
  formatNationality,
  teamLogo,
} from "../src/lib/assets"

const f1AppRoot = path.resolve(import.meta.dirname ?? path.dirname(new URL(import.meta.url).pathname), "..")
const publicDir = path.join(f1AppRoot, "public")
const srcDir = path.join(f1AppRoot, "src")

test("Gordini SVG e demais SVGs em public/teams possuem XML bem formado", () => {
  const teamsDir = path.join(publicDir, "teams")
  const svgs = fs.readdirSync(teamsDir).filter((f) => f.endsWith(".svg"))
  assert.ok(svgs.length > 50, "Deve haver SVGs de equipes em public/teams")

  const gordini = fs.readFileSync(path.join(teamsDir, "gordini.svg"), "utf8")
  assert.match(gordini, /TYPE 16 &amp; 32/, "gordini.svg deve escapar '&' como '&amp;'")

  for (const file of svgs) {
    const content = fs.readFileSync(path.join(teamsDir, file), "utf8")
    const withoutComments = content.replace(/<!--[\s\S]*?-->/g, "")
    assert.match(withoutComments, /<(?:[a-zA-Z0-9_-]+:)?svg[\s>]/, `${file} deve conter tag <svg>`)
    assert.match(withoutComments, /<\/(?:[a-zA-Z0-9_-]+:)?svg>\s*$/, `${file} deve fechar </svg>`)
    // Garante que não há '&' solto fora de comentários e entidades XML válidas
    assert.doesNotMatch(
      withoutComments,
      /&(?!(amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/,
      `${file} não pode conter '&' não escapado`,
    )
  }
})

test("flagFromNationality cobre nacionalidades históricas e atuais de F1/F2/F3", () => {
  const expected: Array<[string, string]> = [
    ["Rhodesian", "zw"],
    ["East German", "de"],
    ["Uruguayan", "uy"],
    ["Chilean", "cl"],
    ["Czech", "cz"],
    ["Liechtensteiner", "li"],
    ["Russian", "ru"],
    ["Britânico", "gb"],
    ["Italiano", "it"],
    ["Brasileiro", "br"],
  ]

  for (const [nat, iso] of expected) {
    assert.equal(
      flagFromNationality(nat),
      `https://flagcdn.com/w40/${iso}.png`,
      `Nacionalidade '${nat}' deve mapear para ISO '${iso}'`,
    )
  }

  assert.equal(flagFromNationality("N/A"), null)
  assert.equal(flagFromNationality(null), null)
})

test("flagFromCountry cobre países das equipes Jordan, Theodore e Amon", () => {
  assert.equal(flagFromCountry("Irlanda"), "https://flagcdn.com/w40/ie.png")
  assert.equal(flagFromCountry("Hong Kong"), "https://flagcdn.com/w40/hk.png")
  assert.equal(flagFromCountry("Nova Zelândia"), "https://flagcdn.com/w40/nz.png")
  assert.equal(flagFromCountry("Reino Unido"), "https://flagcdn.com/w40/gb.png")
})

test("formatNationality normaliza nacionalidades em inglês para português brasileiro", () => {
  assert.equal(formatNationality("Russian"), "Russo")
  assert.equal(formatNationality("Uruguayan"), "Uruguaio")
  assert.equal(formatNationality("East German"), "Alemão Oriental")
  assert.equal(formatNationality("Rhodesian"), "Rodesiano")
  assert.equal(formatNationality("Chilean"), "Chileno")
  assert.equal(formatNationality("Czech"), "Tcheco")
  assert.equal(formatNationality("Liechtensteiner"), "Liechtensteinense")
  assert.equal(formatNationality("Colombian"), "Colombiano")
  assert.equal(formatNationality("Portuguese"), "Português")
  assert.equal(formatNationality("Venezuelan"), "Venezuelano")
  assert.equal(formatNationality("Indian"), "Indiano")
  assert.equal(formatNationality("Hungarian"), "Húngaro")
  assert.equal(formatNationality("Indonesian"), "Indonésio")
  assert.equal(formatNationality("Malaysian"), "Malaio")

  // Preserva valores já em português e trata N/A/null
  assert.equal(formatNationality("Britânico"), "Britânico")
  assert.equal(formatNationality("Italiano"), "Italiano")
  assert.equal(formatNationality("N/A"), "")
  assert.equal(formatNationality(null), "")
})

test("Fallback de fotos históricas em driverPhoto e circuits.tsx sem avatar de Antonelli", () => {
  assert.equal(driverPhoto("Giuseppe Farina", undefined, null), "/drivers/farina.jpg")
  assert.equal(driverPhoto("Alberto Ascari", undefined, null), "/drivers/ascari.jpg")
  assert.equal(driverPhoto("Piloto Histórico Sem Foto", undefined, null), null)

  const circuitsSrc = fs.readFileSync(path.join(srcDir, "pages/circuits.tsx"), "utf8")
  assert.doesNotMatch(circuitsSrc, /FALLBACK_AVATAR/)
  assert.doesNotMatch(circuitsSrc, /ANDANT01/)
  assert.match(circuitsSrc, /driverPhoto\(/)
  assert.match(circuitsSrc, /WinnerAvatar/)
})

test("Todos os caminhos locais referenciados em assets.ts existem em public/", () => {
  const assetsSrc = fs.readFileSync(path.join(srcDir, "lib/assets.ts"), "utf8")
  const localPaths = [
    ...new Set(
      [...assetsSrc.matchAll(/["'](\/(?:teams|logos|drivers|engines|f2|f3|classic|backgrounds)\/[^"']+)["']/g)].map(
        (m) => m[1],
      ),
    ),
  ]
  assert.ok(localPaths.length > 200, "Deve extrair os caminhos locais de assets.ts")

  const missing = localPaths.filter((p) => !fs.existsSync(path.join(publicDir, p)))
  assert.deepEqual(missing, [], "Nenhum asset local referenciado em assets.ts pode estar ausente")

  assert.equal(teamLogo("Gordini")?.url, "/teams/gordini.svg")
})

test("Cobertura dos 11 pilotos pontuadores aprovados de 1950 e exclusão dos 5 sem retrato", () => {
  const expected1950: Array<[string, string]> = [
    ["Giuseppe Farina", "/drivers/1950/nino_farina_1950_editorial.jpg"],
    ["Nino Farina", "/drivers/1950/nino_farina_1950_editorial.jpg"],
    ["Juan Manuel Fangio", "/drivers/1950/juan_fangio_1950_editorial.jpg"],
    ["Juan Fangio", "/drivers/1950/juan_fangio_1950_editorial.jpg"],
    ["Luigi Fagioli", "/drivers/1950/luigi_fagioli_1950_editorial.jpg"],
    ["Louis Rosier", "/drivers/1950/louis_rosier_1950_editorial.jpg"],
    ["Alberto Ascari", "/drivers/1950/alberto_ascari_1950_editorial.jpg"],
    ["Prince Bira", "/drivers/1950/prince_bira_1950.jpg"],
    ["Louis Chiron", "/drivers/1950/louis_chiron_1950_cutout.png"],
    ["Reg Parnell", "/drivers/1950/reg_parnell_1950_cutout.png"],
    ["Yves Giraud-Cabantous", "/drivers/1950/yves_cabantous_1950_cutout.png"],
    ["Yves Cabantous", "/drivers/1950/yves_cabantous_1950_cutout.png"],
    ["Raymond Sommer", "/drivers/1950/raymond_sommer_1950_cutout.png"],
    ["Philippe Étancelin", "/drivers/1950/philippe_etancelin_1950.jpg"],
    ["Philippe Etancelin", "/drivers/1950/philippe_etancelin_1950.jpg"],
  ]

  const uniqueAssets = new Set(expected1950.map(([, p]) => p))
  assert.equal(uniqueAssets.size, 11)

  for (const [name, expectedPath] of expected1950) {
    assert.equal(driverPhoto(name, 1950, null, "f1"), expectedPath)
    assert.equal(fs.existsSync(path.join(publicDir, expectedPath)), true, `${expectedPath} deve existir`)
  }

  assert.equal(driverPhoto("Felice Bonetto", 1950, null, "f1"), null)
  assert.equal(driverPhoto("Peter Whitehead", 1950, null, "f1"), null)
  assert.equal(driverPhoto("Eugène Chaboud", 1950, null, "f1"), null)
  assert.equal(driverPhoto("Robert Manzon", 1950, null, "f1"), null)
  assert.equal(driverPhoto("Dorino Serafini", 1950, null, "f1"), null)
  assert.equal(driverPhoto("Consalvo Sanesi", 1950, null, "f1"), null)
  assert.equal(fs.existsSync(path.join(publicDir, "drivers/ATTRIBUTION_1950.md")), true)
})

test("Cobertura dos 8 pilotos pontuadores aprovados de 1951 e isolamento de 1950", () => {
  const expected1951: Array<[string, string]> = [
    ["Juan Manuel Fangio", "/drivers/1950/juan_fangio_1950_cutout.png"],
    ["Juan Fangio", "/drivers/1950/juan_fangio_1950_cutout.png"],
    ["José Froilán González", "/drivers/1951/jose_froilan_gonzalez_1951_cutout.png"],
    ["Jose Froilan Gonzalez", "/drivers/1951/jose_froilan_gonzalez_1951_cutout.png"],
    ["Reg Parnell", "/drivers/1950/reg_parnell_1950_cutout.png"],
    ["Louis Rosier", "/drivers/1951/louis_rosier_1951.jpg"],
    ["Yves Giraud-Cabantous", "/drivers/1950/yves_cabantous_1950_cutout.png"],
    ["Yves Cabantous", "/drivers/1950/yves_cabantous_1950_cutout.png"],
    ["Alberto Ascari", "/drivers/1950/alberto_ascari_1950_cutout.png"],
    ["Nino Farina", "/drivers/1950/nino_farina_1950_cutout.png"],
    ["Giuseppe Farina", "/drivers/1950/nino_farina_1950_cutout.png"],
    ["Luigi Fagioli", "/drivers/1950/luigi_fagioli_1950_cutout.png"],
  ]

  const uniqueAssets = new Set(expected1951.map(([, p]) => p))
  assert.equal(uniqueAssets.size, 8)

  for (const [name, expectedPath] of expected1951) {
    assert.equal(driverPhoto(name, 1951, null, "f1"), expectedPath)
    assert.equal(fs.existsSync(path.join(publicDir, expectedPath)), true, `${expectedPath} deve existir`)
  }

  // Não pontuadores ou sem retrato aprovado em 1951 permanecem sem imagem (Villoresi/Taruffi são de 1952)
  assert.equal(driverPhoto("Louis Chiron", 1951, null, "f1"), null)
  assert.equal(driverPhoto("Luigi Villoresi", 1951, null, "f1"), null)
  assert.equal(driverPhoto("Piero Taruffi", 1951, null, "f1"), null)
  assert.equal(driverPhoto("Felice Bonetto", 1951, null, "f1"), null)
  assert.equal(driverPhoto("Consalvo Sanesi", 1951, null, "f1"), null)
  assert.equal(driverPhoto("Toulo de Graffenried", 1951, null, "f1"), null)
  assert.equal(fs.existsSync(path.join(publicDir, "drivers/ATTRIBUTION_1951.md")), true)

  // 1950 preservado integralmente
  assert.equal(driverPhoto("Juan Manuel Fangio", 1950, null, "f1"), "/drivers/1950/juan_fangio_1950_editorial.jpg")
})

test("Cobertura dos 7 pilotos aprovados de 1952 e exclusão dos 9 pendentes/bloqueados", () => {
  const expected1952: Array<[string, string]> = [
    ["Alberto Ascari", "/drivers/1950/alberto_ascari_1950_cutout.png"],
    ["Nino Farina", "/drivers/1950/nino_farina_1950_cutout.png"],
    ["Giuseppe Farina", "/drivers/1950/nino_farina_1950_cutout.png"],
    ["José Froilán González", "/drivers/1951/jose_froilan_gonzalez_1951_cutout.png"],
    ["Jose Froilan Gonzalez", "/drivers/1951/jose_froilan_gonzalez_1951_cutout.png"],
    ["Piero Taruffi", "/drivers/1952/piero_taruffi_1952_cutout.png"],
    ["Luigi Villoresi", "/drivers/1952/luigi_villoresi_1952.jpg"],
    ["Maurice Trintignant", "/drivers/1952/maurice_trintignant_1952_cutout.png"],
    ["Jean Behra", "/drivers/1952/jean_behra_1952_cutout.png"],
  ]

  const uniqueAssets = new Set(expected1952.map(([, p]) => p))
  assert.equal(uniqueAssets.size, 7)

  for (const [name, expectedPath] of expected1952) {
    assert.equal(driverPhoto(name, 1952, null, "f1"), expectedPath)
    assert.equal(fs.existsSync(path.join(publicDir, expectedPath)), true, `${expectedPath} deve existir`)
  }

  // 9 pendentes/bloqueados + não elegíveis permanecem sem retrato em 1952
  for (const excluded of [
    "Mike Hawthorn",
    "Dennis Poore",
    "Ken Wharton",
    "Paul Frère",
    "Rudi Fischer",
    "Robert Manzon",
    "Alan Brown",
    "Felice Bonetto",
    "Eric Thompson",
    "Juan Manuel Fangio",
    "Troy Ruttman",
  ]) {
    assert.equal(driverPhoto(excluded, 1952, null, "f1"), null, `${excluded} deve permanecer sem retrato em 1952`)
  }

  assert.equal(fs.existsSync(path.join(publicDir, "drivers/ATTRIBUTION_1952.md")), true)

  // 1950 e 1951 preservados
  assert.equal(driverPhoto("Juan Manuel Fangio", 1950, null, "f1"), "/drivers/1950/juan_fangio_1950_editorial.jpg")
  assert.equal(driverPhoto("Juan Manuel Fangio", 1951, null, "f1"), "/drivers/1950/juan_fangio_1950_cutout.png")
})

test("Cobertura dos 9 pilotos aprovados de 1953 e exclusão dos 3 pendentes/bloqueados", () => {
  const expected1953: Array<[string, string]> = [
    ["Alberto Ascari", "/drivers/1950/alberto_ascari_1950_cutout.png"],
    ["Juan Fangio", "/drivers/1950/juan_fangio_1950_cutout.png"],
    ["Juan Manuel Fangio", "/drivers/1950/juan_fangio_1950_cutout.png"],
    ["Nino Farina", "/drivers/1950/nino_farina_1950_cutout.png"],
    ["Giuseppe Farina", "/drivers/1950/nino_farina_1950_cutout.png"],
    ["Luigi Villoresi", "/drivers/1952/luigi_villoresi_1952.jpg"],
    ["José Froilán González", "/drivers/1951/jose_froilan_gonzalez_1951_cutout.png"],
    ["Jose Froilan Gonzalez", "/drivers/1951/jose_froilan_gonzalez_1951_cutout.png"],
    ["Maurice Trintignant", "/drivers/1952/maurice_trintignant_1952_cutout.png"],
    ["Onofre Marimón", "/drivers/1953/onofre_marimon_1953_cutout.png"],
    ["Onofre Marimon", "/drivers/1953/onofre_marimon_1953_cutout.png"],
    ["Hermann Lang", "/drivers/1953/hermann_lang_1953_cutout.png"],
    ["Oscar Gálvez", "/drivers/1953/oscar_galvez_1953_cutout.png"],
    ["Oscar Alfredo Gálvez", "/drivers/1953/oscar_galvez_1953_cutout.png"],
  ]

  const uniqueAssets = new Set(expected1953.map(([, p]) => p))
  assert.equal(uniqueAssets.size, 9)

  for (const [name, expectedPath] of expected1953) {
    assert.equal(driverPhoto(name, 1953, null, "f1"), expectedPath)
    assert.equal(fs.existsSync(path.join(publicDir, expectedPath)), true, `${expectedPath} deve existir`)
  }

  // 3 pendentes/bloqueados + não elegíveis permanecem sem retrato em 1953
  for (const excluded of [
    "Mike Hawthorn",
    "Toulo de Graffenried",
    "Felice Bonetto",
    "Bill Vukovich",
    "Sam Hanks",
  ]) {
    assert.equal(driverPhoto(excluded, 1953, null, "f1"), null, `${excluded} deve permanecer sem retrato em 1953`)
  }

  assert.equal(fs.existsSync(path.join(publicDir, "drivers/ATTRIBUTION_1953.md")), true)

  // 1950, 1951 e 1952 preservados
  assert.equal(driverPhoto("Juan Manuel Fangio", 1950, null, "f1"), "/drivers/1950/juan_fangio_1950_editorial.jpg")
  assert.equal(driverPhoto("Juan Manuel Fangio", 1951, null, "f1"), "/drivers/1950/juan_fangio_1950_cutout.png")
  assert.equal(driverPhoto("Juan Manuel Fangio", 1952, null, "f1"), null)
})

test("Cobertura dos 12 pilotos aprovados de 1954 e exclusão dos 8 pendentes/bloqueados", () => {
  const expected1954: Array<[string, string]> = [
    ["Juan Fangio", "/drivers/1950/juan_fangio_1950_cutout.png"],
    ["Juan Manuel Fangio", "/drivers/1950/juan_fangio_1950_cutout.png"],
    ["José Froilán González", "/drivers/1951/jose_froilan_gonzalez_1951_cutout.png"],
    ["Maurice Trintignant", "/drivers/1952/maurice_trintignant_1952_cutout.png"],
    ["Nino Farina", "/drivers/1950/nino_farina_1950_cutout.png"],
    ["Onofre Marimón", "/drivers/1953/onofre_marimon_1953_cutout.png"],
    ["Prince Bira", "/drivers/1950/prince_bira_1950.jpg"],
    ["Luigi Villoresi", "/drivers/1952/luigi_villoresi_1952.jpg"],
    ["Alberto Ascari", "/drivers/1950/alberto_ascari_1950_cutout.png"],
    ["Jean Behra", "/drivers/1952/jean_behra_1952_cutout.png"],
    ["Karl Kling", "/drivers/1954/karl_kling_1954_cutout.png"],
    ["Roberto Mieres", "/drivers/1954/roberto_mieres_1954_cutout.png"],
    ["Stirling Moss", "/drivers/1954/stirling_moss_1954_cutout.png"],
  ]

  const uniqueAssets = new Set(expected1954.map(([, p]) => p))
  assert.equal(uniqueAssets.size, 12)

  for (const [name, expectedPath] of expected1954) {
    assert.equal(driverPhoto(name, 1954, null, "f1"), expectedPath)
    assert.equal(fs.existsSync(path.join(publicDir, expectedPath)), true, `${expectedPath} deve existir`)
  }

  // 8 pendentes/bloqueados + não elegíveis permanecem sem retrato em 1954
  for (const excluded of [
    "Mike Hawthorn",
    "Hans Herrmann",
    "Sergio Mantovani",
    "Robert Manzon",
    "Élie Bayol",
    "Luigi Musso",
    "Umberto Maglioli",
    "André Pilette",
    "Bill Vukovich",
    "Jimmy Bryan",
  ]) {
    assert.equal(driverPhoto(excluded, 1954, null, "f1"), null, `${excluded} deve permanecer sem retrato em 1954`)
  }

  const attr1954 = fs.readFileSync(path.join(publicDir, "drivers/ATTRIBUTION_1954.md"), "utf8")
  assert.match(attr1954, /1958-08-18/)
  assert.match(attr1954, /PD-Denmark50/)

  // 1950–1953 preservados
  assert.equal(driverPhoto("Juan Manuel Fangio", 1950, null, "f1"), "/drivers/1950/juan_fangio_1950_editorial.jpg")
  assert.equal(driverPhoto("Juan Manuel Fangio", 1951, null, "f1"), "/drivers/1950/juan_fangio_1950_cutout.png")
  assert.equal(driverPhoto("Juan Manuel Fangio", 1952, null, "f1"), null)
  assert.equal(driverPhoto("Hermann Lang", 1953, null, "f1"), "/drivers/1953/hermann_lang_1953_cutout.png")
})

test("Cobertura dos 11 pilotos aprovados de 1955 e exclusão dos 6 pendentes/bloqueados", () => {
  const expected1955: Array<[string, string]> = [
    ["Juan Fangio", "/drivers/1950/juan_fangio_1950_cutout.png"],
    ["Juan Manuel Fangio", "/drivers/1950/juan_fangio_1950_cutout.png"],
    ["Stirling Moss", "/drivers/1954/stirling_moss_1954_cutout.png"],
    ["Maurice Trintignant", "/drivers/1952/maurice_trintignant_1952_cutout.png"],
    ["Nino Farina", "/drivers/1950/nino_farina_1950_cutout.png"],
    ["Giuseppe Farina", "/drivers/1950/nino_farina_1950_cutout.png"],
    ["Piero Taruffi", "/drivers/1952/piero_taruffi_1952_cutout.png"],
    ["Roberto Mieres", "/drivers/1954/roberto_mieres_1954_cutout.png"],
    ["Jean Behra", "/drivers/1952/jean_behra_1952_cutout.png"],
    ["Karl Kling", "/drivers/1954/karl_kling_1954_cutout.png"],
    ["José Froilán González", "/drivers/1951/jose_froilan_gonzalez_1951_cutout.png"],
    ["Jose Froilan Gonzalez", "/drivers/1951/jose_froilan_gonzalez_1951_cutout.png"],
    ["Luigi Villoresi", "/drivers/1952/luigi_villoresi_1952.jpg"],
    ["Carlos Menditeguy", "/drivers/1955/carlos_menditeguy_1955_cutout.png"],
  ]

  const uniqueAssets = new Set(expected1955.map(([, p]) => p))
  assert.equal(uniqueAssets.size, 11)

  for (const [name, expectedPath] of expected1955) {
    assert.equal(driverPhoto(name, 1955, null, "f1"), expectedPath)
    assert.equal(fs.existsSync(path.join(publicDir, expectedPath)), true, `${expectedPath} deve existir`)
  }

  // 6 pendentes/bloqueados + excluídos de Indianápolis/não elegíveis permanecem sem retrato em 1955
  for (const excluded of [
    "Eugenio Castellotti",
    "Luigi Musso",
    "Paul Frère",
    "Cesare Perdisa",
    "Umberto Maglioli",
    "Hans Herrmann",
    "Bob Sweikert",
    "Jimmy Davies",
    "Tony Bettenhausen",
    "Paul Russo",
    "Johnny Thomson",
    "Bill Homeier",
    "Walt Faulkner",
    "Bill Vukovich",
  ]) {
    assert.equal(driverPhoto(excluded, 1955, null, "f1"), null, `${excluded} deve permanecer sem retrato em 1955`)
  }

  const attr1955 = fs.readFileSync(path.join(publicDir, "drivers/ATTRIBUTION_1955.md"), "utf8")
  assert.match(attr1955, /1954-03-12/)
  assert.match(attr1955, /1958-08-18/)
  assert.match(attr1955, /El Gráfico \(Edição nº 1805\)/)

  // 1950–1954 preservados
  assert.equal(driverPhoto("Juan Manuel Fangio", 1950, null, "f1"), "/drivers/1950/juan_fangio_1950_editorial.jpg")
  assert.equal(driverPhoto("Juan Manuel Fangio", 1951, null, "f1"), "/drivers/1950/juan_fangio_1950_cutout.png")
  assert.equal(driverPhoto("Juan Manuel Fangio", 1952, null, "f1"), null)
  assert.equal(driverPhoto("Hermann Lang", 1953, null, "f1"), "/drivers/1953/hermann_lang_1953_cutout.png")
  assert.equal(driverPhoto("Prince Bira", 1954, null, "f1"), "/drivers/1950/prince_bira_1950.jpg")
})

test("Cobertura dos 5 pilotos aprovados de 1956 e exclusão dos 16 pendentes/bloqueados", () => {
  const expected1956: Array<[string, string]> = [
    ["Juan Fangio", "/drivers/1950/juan_fangio_1950_cutout.png"],
    ["Juan Manuel Fangio", "/drivers/1950/juan_fangio_1950_cutout.png"],
    ["Stirling Moss", "/drivers/1954/stirling_moss_1954_cutout.png"],
    ["Jean Behra", "/drivers/1952/jean_behra_1952_cutout.png"],
    ["Louis Rosier", "/drivers/1950/louis_rosier_1950.jpg"],
    ["Luigi Villoresi", "/drivers/1952/luigi_villoresi_1952.jpg"],
  ]

  const uniqueAssets = new Set(expected1956.map(([, p]) => p))
  assert.equal(uniqueAssets.size, 5)

  for (const [name, expectedPath] of expected1956) {
    assert.equal(driverPhoto(name, 1956, null, "f1"), expectedPath)
    assert.equal(fs.existsSync(path.join(publicDir, expectedPath)), true, `${expectedPath} deve existir`)
  }

  // 14 pendentes + 2 bloqueados + 6 excluídos de Indianápolis permanecem sem retrato em 1956
  for (const excluded of [
    "Peter Collins",
    "Eugenio Castellotti",
    "Paul Frère",
    "Paco Godia",
    "Jack Fairman",
    "Luigi Musso",
    "Mike Hawthorn",
    "Ron Flockhart",
    "Alfonso de Portago",
    "Cesare Perdisa",
    "Harry Schell",
    "Horace Gould",
    "Hernando da Silva Ramos",
    "Olivier Gendebien",
    "Gerino Gerini",
    "Chico Landi",
    "Pat Flaherty",
    "Sam Hanks",
    "Don Freeland",
    "Johnnie Parsons",
    "Dick Rathmann",
    "Paul Russo",
  ]) {
    assert.equal(driverPhoto(excluded, 1956, null, "f1"), null, `${excluded} deve permanecer sem retrato em 1956`)
  }

  const attr1956 = fs.readFileSync(path.join(publicDir, "drivers/ATTRIBUTION_1956.md"), "utf8")
  assert.match(attr1956, /1958-08-18/)
  assert.match(attr1956, /1950-07-23/)
  assert.match(attr1956, /CC BY-SA 3\.0 nl/)

  // 1950–1955 preservados
  assert.equal(driverPhoto("Juan Manuel Fangio", 1950, null, "f1"), "/drivers/1950/juan_fangio_1950_editorial.jpg")
  assert.equal(driverPhoto("Juan Manuel Fangio", 1951, null, "f1"), "/drivers/1950/juan_fangio_1950_cutout.png")
  assert.equal(driverPhoto("Juan Manuel Fangio", 1952, null, "f1"), null)
  assert.equal(driverPhoto("Hermann Lang", 1953, null, "f1"), "/drivers/1953/hermann_lang_1953_cutout.png")
  assert.equal(driverPhoto("Prince Bira", 1954, null, "f1"), "/drivers/1950/prince_bira_1950.jpg")
  assert.equal(driverPhoto("Carlos Menditeguy", 1955, null, "f1"), "/drivers/1955/carlos_menditeguy_1955_cutout.png")
})

test("Cobertura dos 7 pilotos aprovados de 1957 e exclusão dos 10 pendentes/bloqueados", () => {
  const expected1957: Array<[string, string]> = [
    ["Juan Fangio", "/drivers/1950/juan_fangio_1950_cutout.png"],
    ["Juan Manuel Fangio", "/drivers/1950/juan_fangio_1950_cutout.png"],
    ["Stirling Moss", "/drivers/1954/stirling_moss_1954_cutout.png"],
    ["Jean Behra", "/drivers/1952/jean_behra_1952_cutout.png"],
    ["Maurice Trintignant", "/drivers/1952/maurice_trintignant_1952_cutout.png"],
    ["Carlos Menditeguy", "/drivers/1955/carlos_menditeguy_1955_cutout.png"],
    ["José Froilán González", "/drivers/1951/jose_froilan_gonzalez_1951_cutout.png"],
    ["Jose Froilan Gonzalez", "/drivers/1951/jose_froilan_gonzalez_1951_cutout.png"],
    ["Masten Gregory", "/drivers/1957/masten_gregory_1957_cutout.png"],
  ]

  const uniqueAssets = new Set(expected1957.map(([, p]) => p))
  assert.equal(uniqueAssets.size, 7)

  for (const [name, expectedPath] of expected1957) {
    assert.equal(driverPhoto(name, 1957, null, "f1"), expectedPath)
    assert.equal(fs.existsSync(path.join(publicDir, expectedPath)), true, `${expectedPath} deve existir`)
  }

  // 9 pendentes + 1 bloqueado + 5 excluídos de Indianápolis permanecem sem retrato em 1957
  for (const excluded of [
    "Luigi Musso",
    "Mike Hawthorn",
    "Tony Brooks",
    "Harry Schell",
    "Peter Collins",
    "Stuart Lewis-Evans",
    "Wolfgang von Trips",
    "Roy Salvadori",
    "Giorgio Scarlatti",
    "Alfonso de Portago",
    "Sam Hanks",
    "Jim Rathmann",
    "Jimmy Bryan",
    "Paul Russo",
    "Andy Linden",
  ]) {
    assert.equal(driverPhoto(excluded, 1957, null, "f1"), null, `${excluded} deve permanecer sem retrato em 1957`)
  }

  const attr1957 = fs.readFileSync(path.join(publicDir, "drivers/ATTRIBUTION_1957.md"), "utf8")
  assert.match(attr1957, /Lothar Spurzem/)
  assert.match(attr1957, /CC BY-SA 2\.0 DE/)
  assert.match(attr1957, /1965-08/)
  assert.match(attr1957, /1958-08-18/)

  // 1950–1956 preservados
  assert.equal(driverPhoto("Juan Manuel Fangio", 1950, null, "f1"), "/drivers/1950/juan_fangio_1950_editorial.jpg")
  assert.equal(driverPhoto("Juan Manuel Fangio", 1951, null, "f1"), "/drivers/1950/juan_fangio_1950_cutout.png")
  assert.equal(driverPhoto("Juan Manuel Fangio", 1952, null, "f1"), null)
  assert.equal(driverPhoto("Hermann Lang", 1953, null, "f1"), "/drivers/1953/hermann_lang_1953_cutout.png")
  assert.equal(driverPhoto("Prince Bira", 1954, null, "f1"), "/drivers/1950/prince_bira_1950.jpg")
  assert.equal(driverPhoto("Carlos Menditeguy", 1955, null, "f1"), "/drivers/1955/carlos_menditeguy_1955_cutout.png")
  assert.equal(driverPhoto("Louis Rosier", 1956, null, "f1"), "/drivers/1950/louis_rosier_1950.jpg")
})

test("Cobertura dos 6 pilotos aprovados de 1958 e exclusão dos 10 pendentes/bloqueados", () => {
  const expected1958: Array<[string, string]> = [
    ["Stirling Moss", "/drivers/1954/stirling_moss_1954_cutout.png"],
    ["Maurice Trintignant", "/drivers/1952/maurice_trintignant_1952_cutout.png"],
    ["Jean Behra", "/drivers/1952/jean_behra_1952_cutout.png"],
    ["Juan Fangio", "/drivers/1950/juan_fangio_1950_cutout.png"],
    ["Juan Manuel Fangio", "/drivers/1950/juan_fangio_1950_cutout.png"],
    ["Jack Brabham", "/drivers/1958/jack_brabham_1958_cutout.png"],
    ["Jo Bonnier", "/drivers/1958/jo_bonnier_1958_cutout.png"],
    ["Joakim Bonnier", "/drivers/1958/jo_bonnier_1958_cutout.png"],
  ]

  const uniqueAssets = new Set(expected1958.map(([, p]) => p))
  assert.equal(uniqueAssets.size, 6)

  for (const [name, expectedPath] of expected1958) {
    assert.equal(driverPhoto(name, 1958, null, "f1"), expectedPath)
    assert.equal(fs.existsSync(path.join(publicDir, expectedPath)), true, `${expectedPath} deve existir`)
  }

  // 9 pendentes + 1 bloqueado + 5 excluídos de Indianápolis permanecem sem retrato em 1958
  for (const excluded of [
    "Mike Hawthorn",
    "Tony Brooks",
    "Roy Salvadori",
    "Peter Collins",
    "Harry Schell",
    "Luigi Musso",
    "Stuart Lewis-Evans",
    "Phil Hill",
    "Wolfgang von Trips",
    "Cliff Allison",
    "Jimmy Bryan",
    "George Amick",
    "Johnny Boyd",
    "Tony Bettenhausen",
    "Jim Rathmann",
  ]) {
    assert.equal(driverPhoto(excluded, 1958, null, "f1"), null, `${excluded} deve permanecer sem retrato em 1958`)
  }

  const attr1958 = fs.readFileSync(path.join(publicDir, "drivers/ATTRIBUTION_1958.md"), "utf8")
  assert.match(attr1958, /Lothar Spurzem/)
  assert.match(attr1958, /CC BY-SA 2\.0 DE/)
  assert.match(attr1958, /1966/)
  assert.match(attr1958, /1958-08-18/)
  assert.match(attr1958, /official/)

  // 1950–1957 preservados
  assert.equal(driverPhoto("Juan Manuel Fangio", 1950, null, "f1"), "/drivers/1950/juan_fangio_1950_editorial.jpg")
  assert.equal(driverPhoto("Juan Manuel Fangio", 1951, null, "f1"), "/drivers/1950/juan_fangio_1950_cutout.png")
  assert.equal(driverPhoto("Juan Manuel Fangio", 1952, null, "f1"), null)
  assert.equal(driverPhoto("Hermann Lang", 1953, null, "f1"), "/drivers/1953/hermann_lang_1953_cutout.png")
  assert.equal(driverPhoto("Prince Bira", 1954, null, "f1"), "/drivers/1950/prince_bira_1950.jpg")
  assert.equal(driverPhoto("Carlos Menditeguy", 1955, null, "f1"), "/drivers/1955/carlos_menditeguy_1955_cutout.png")
  assert.equal(driverPhoto("Louis Rosier", 1956, null, "f1"), "/drivers/1950/louis_rosier_1950.jpg")
  assert.equal(driverPhoto("Masten Gregory", 1957, null, "f1"), "/drivers/1957/masten_gregory_1957_cutout.png")
})

test("Cobertura dos 9 pilotos aprovados de 1959 e exclusão dos 6 pendentes/bloqueados", () => {
  const expected1959: Array<[string, string]> = [
    ["Jack Brabham", "/drivers/1958/jack_brabham_1958_cutout.png"],
    ["Stirling Moss", "/drivers/1954/stirling_moss_1954_cutout.png"],
    ["Maurice Trintignant", "/drivers/1952/maurice_trintignant_1952_cutout.png"],
    ["Jo Bonnier", "/drivers/1958/jo_bonnier_1958_cutout.png"],
    ["Joakim Bonnier", "/drivers/1958/jo_bonnier_1958_cutout.png"],
    ["Masten Gregory", "/drivers/1957/masten_gregory_1957_cutout.png"],
    ["Jean Behra", "/drivers/1952/jean_behra_1952_cutout.png"],
    ["Bruce McLaren", "/drivers/1959/bruce_mclaren_1959_cutout.png"],
    ["Dan Gurney", "/drivers/1959/dan_gurney_1959_cutout.png"],
    ["Rodger Ward", "/drivers/1959/rodger_ward_1959.jpg"],
  ]

  const uniqueAssets = new Set(expected1959.map(([, p]) => p))
  assert.equal(uniqueAssets.size, 9)

  for (const [name, expectedPath] of expected1959) {
    assert.equal(driverPhoto(name, 1959, null, "f1"), expectedPath)
    assert.equal(fs.existsSync(path.join(publicDir, expectedPath)), true, `${expectedPath} deve existir`)
  }

  // 5 pendentes + 1 bloqueado + 4 excluídos de Indianápolis permanecem sem retrato em 1959
  for (const excluded of [
    "Tony Brooks",
    "Phil Hill",
    "Harry Schell",
    "Innes Ireland",
    "Olivier Gendebien",
    "Cliff Allison",
    "Jim Rathmann",
    "Johnny Thomson",
    "Tony Bettenhausen",
    "Paul Goldsmith",
  ]) {
    assert.equal(driverPhoto(excluded, 1959, null, "f1"), null, `${excluded} deve permanecer sem retrato em 1959`)
  }

  const attr1959 = fs.readFileSync(path.join(publicDir, "drivers/ATTRIBUTION_1959.md"), "utf8")
  assert.match(attr1959, /Lothar Spurzem/)
  assert.match(attr1959, /Joost Evers \/ Anefo/)
  assert.match(attr1959, /Los Angeles Daily News/)
  assert.match(attr1959, /CC BY-SA 2\.0 DE/)
  assert.match(attr1959, /CC BY-SA 3\.0/)
  assert.match(attr1959, /1970-06-21/)
  assert.match(attr1959, /1966/)

  // 1950–1958 preservados
  assert.equal(driverPhoto("Juan Manuel Fangio", 1950, null, "f1"), "/drivers/1950/juan_fangio_1950_editorial.jpg")
  assert.equal(driverPhoto("Juan Manuel Fangio", 1951, null, "f1"), "/drivers/1950/juan_fangio_1950_cutout.png")
  assert.equal(driverPhoto("Juan Manuel Fangio", 1952, null, "f1"), null)
  assert.equal(driverPhoto("Hermann Lang", 1953, null, "f1"), "/drivers/1953/hermann_lang_1953_cutout.png")
  assert.equal(driverPhoto("Prince Bira", 1954, null, "f1"), "/drivers/1950/prince_bira_1950.jpg")
  assert.equal(driverPhoto("Carlos Menditeguy", 1955, null, "f1"), "/drivers/1955/carlos_menditeguy_1955_cutout.png")
  assert.equal(driverPhoto("Louis Rosier", 1956, null, "f1"), "/drivers/1950/louis_rosier_1950.jpg")
  assert.equal(driverPhoto("Masten Gregory", 1957, null, "f1"), "/drivers/1957/masten_gregory_1957_cutout.png")
  assert.equal(driverPhoto("Jack Brabham", 1958, null, "f1"), "/drivers/1958/jack_brabham_1958_cutout.png")
  assert.equal(driverPhoto("Jo Bonnier", 1958, null, "f1"), "/drivers/1958/jo_bonnier_1958_cutout.png")
})

test("compare.tsx usa driverPhoto centralizado sem bypass direto de headshot_url", () => {
  const compareSrc = fs.readFileSync(path.join(srcDir, "pages/compare.tsx"), "utf8")
  assert.match(compareSrc, /driverPhoto\(/)
  assert.match(compareSrc, /getDriverInitials\(/)
  assert.doesNotMatch(compareSrc, /src=\{stats[AB]\.driver\.headshot_url/)
})
