import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { resolveRosterEmptyMessage } from "../src/lib/roster-status"

const run = () => {
  // 1. Mensagem explícita do backend prevalece
  assert.equal(
    resolveRosterEmptyMessage(
      { roster_status: "pending", roster_message: "Elenco oficial de F2 2028 aguardando publicação oficial." },
      "Fallback",
    ),
    "Elenco oficial de F2 2028 aguardando publicação oficial.",
  )

  // 2. Estados padronizados sem roster_message
  assert.match(
    resolveRosterEmptyMessage({ roster_status: "pending" }, "Fallback"),
    /aguardando publicação/i,
  )
  assert.match(
    resolveRosterEmptyMessage({ roster_status: "waiting_t30" }, "Fallback"),
    /aguardando publicação/i,
  )
  assert.match(
    resolveRosterEmptyMessage({ roster_status: "incomplete" }, "Fallback"),
    /em atualização/i,
  )
  assert.match(
    resolveRosterEmptyMessage({ roster_status: "unavailable" }, "Fallback"),
    /indisponível/i,
  )

  // 3. Fallback padrão quando não há roster_status
  assert.equal(resolveRosterEmptyMessage(undefined, "Nenhum piloto encontrado."), "Nenhum piloto encontrado.")

  // 4. Seletores compartilhados preservados em Pilotos, Equipes e Calendário
  const root = path.resolve(import.meta.dirname, "..")
  for (const rel of ["src/pages/drivers.tsx", "src/pages/teams.tsx", "src/pages/races.tsx"]) {
    const content = fs.readFileSync(path.join(root, rel), "utf8")
    assert.ok(content.includes("<SeasonSelector"), `${rel} deve preservar <SeasonSelector`)
  }
  const racesContent = fs.readFileSync(path.join(root, "src/pages/races.tsx"), "utf8")
  assert.ok(
    racesContent.includes("Calendário oficial desta temporada ainda não publicado."),
    "races.tsx deve comunicar calendário futuro não publicado",
  )

  console.log("PASS: op_season_auto_03_frontend_integration")
}

run()
