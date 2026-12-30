import assert from "node:assert/strict"
import test from "node:test"
import { resolveDriverCardNumber } from "../src/lib/driver-card-overrides"

test("Bearman 2025 F1 exibe #87 e preserva #50 em 2024 e isolamento F2/F3/2026", () => {
  assert.equal(resolveDriverCardNumber("Oliver Bearman", 2025, "f1", 50, null), 87)
  assert.equal(resolveDriverCardNumber("Oliver Bearman", 2024, "f1", 50, null), 50)
  assert.equal(resolveDriverCardNumber("Oliver Bearman", 2026, "f1", 87, null), 87)
  assert.equal(resolveDriverCardNumber("Oliver Bearman", 2025, "f2", 3, null), 3)

  // Regressao demais overrides de 2025 vs outras temporadas
  assert.equal(resolveDriverCardNumber("Lando Norris", 2025, "f1", 1, null), 4)
  assert.equal(resolveDriverCardNumber("Lando Norris", 2026, "f1", 1, null), 1)
  assert.equal(resolveDriverCardNumber("Jack Doohan", 2025, "f1", 20, null), 7)
  assert.equal(resolveDriverCardNumber("Jack Doohan", 2024, "f1", 61, null), 61)
  assert.equal(resolveDriverCardNumber("Max Verstappen", 2025, "f1", 33, null), 1)
  assert.equal(resolveDriverCardNumber("Max Verstappen", 2026, "f1", 33, null), 33)
  assert.equal(resolveDriverCardNumber("Oscar Piastri", 2025, "f1", 81, null), 81)
  assert.equal(resolveDriverCardNumber("Charles Leclerc", 2025, "f1", 16, null), 16)
})
