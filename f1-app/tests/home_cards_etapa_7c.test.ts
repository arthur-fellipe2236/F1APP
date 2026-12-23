import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"

import {
  buildHallOfChampionsTable,
  formatTitleYears,
} from "../src/lib/champions"

const hallPath = path.resolve(
  __dirname,
  "../src/components/editorial/hall-of-champions.tsx",
)
const hallSource = fs.readFileSync(hallPath, "utf8")

test("formatTitleYears agrupa sequências consecutivas e preserva anos esparsos", () => {
  assert.equal(
    formatTitleYears([1999, 2000, 2001, 2002, 2003, 2004]),
    "1999–2004",
  )
  assert.equal(
    formatTitleYears([1985, 1986, 1989, 1993]),
    "1985–1986, 1989, 1993",
  )
  assert.equal(formatTitleYears([2026]), "2026")
})

test("formatTitleYears trata lista vazia, valores inválidos e duplicados", () => {
  assert.equal(formatTitleYears([]), null)
  assert.equal(formatTitleYears(null), null)
  assert.equal(formatTitleYears(undefined), null)
  assert.equal(
    formatTitleYears([Number.NaN, 1949, 2008, 2008, 2014, 2015, 2015.5]),
    "2008, 2014–2015",
  )
})

test("Ferrari, Hamilton e Fangio exibem anos oficiais corretos sem mesclar pilotos e equipes", () => {
  const summary = buildHallOfChampionsTable()

  const hamilton = summary.rows.find(
    (r) => r.category === "Piloto" && r.champion === "Lewis Hamilton",
  )
  const fangio = summary.rows.find(
    (r) => r.category === "Piloto" && r.champion === "Juan Manuel Fangio",
  )
  const ferrariTeam = summary.rows.find(
    (r) => r.category === "Equipe" && r.champion === "Ferrari",
  )

  assert.ok(hamilton)
  assert.ok(fangio)
  assert.ok(ferrariTeam)

  assert.equal(formatTitleYears(hamilton.titleYears), "2008, 2014–2015, 2017–2020")
  assert.equal(formatTitleYears(fangio.titleYears), "1951, 1954–1957")
  assert.equal(
    formatTitleYears(ferrariTeam.titleYears),
    "1961, 1964, 1975–1977, 1979, 1982–1983, 1999–2004, 2007–2008",
  )

  const teamRows = summary.rows.filter((r) => r.category === "Equipe")
  for (const team of teamRows) {
    assert.ok(
      team.titleYears.every((year) => year >= 1958),
      `Equipe ${team.champion} não deve possuir título anterior a 1958`,
    )
  }
})

test("HallOfChampions preserva três colunas e usa min-w-0 break-words para evitar overflow em 320px", () => {
  assert.match(hallSource, /formatTitleYears\(row\.titleYears\)/)
  assert.match(hallSource, /yearsLabel \?/)
  assert.match(hallSource, /className="min-w-0 px-3 py-2/)
  assert.match(hallSource, /break-words/)
  assert.equal((hallSource.match(/<th scope="col"/g) ?? []).length, 3)
})
