import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import {
  getTeamMetadata,
  getTeamEngine,
  formatTeamHeadquarters,
  displayTeamName,
  teamLogo,
  HISTORICAL_TEAM_METADATA,
} from "../src/lib/assets"
import { mapNameToTeamId } from "../src/lib/team-resolver"

test("OP-08.08H — Suíte de Testes de Metadados Históricos de Equipes (Temporada 1950 e Regressões)", async (t) => {
  // =========================================================================
  // 1. TEMPORADA 1950: RESOLUÇÃO DOS CONSTRUTORES HISTÓRICOS
  // =========================================================================

  await t.test("1.1 Alfa Romeo histórica (1950): Portello, Milão, 1910 e Motor Alfa Romeo", () => {
    const meta = getTeamMetadata("Alfa Romeo", 1950)
    assert.ok(meta, "Metadados de Alfa Romeo para 1950 devem existir")
    assert.equal(meta.city, "Portello, Milão")
    assert.equal(meta.country, "Itália")
    assert.equal(meta.founded, 1910)
    assert.equal(meta.engine, "Alfa Romeo")
    assert.equal(meta.competitionScope, "EUROPE")
    assert.ok(meta.foundationEntity?.includes("A.L.F.A."))
    assert.equal(getTeamEngine("Alfa Romeo", 1950), "Alfa Romeo")
    // Garantir que não há dados da Sauber
    assert.notEqual(meta.city, "Hinwil")
    assert.notEqual(meta.country, "Suíça")
    assert.notEqual(meta.engine, "Ferrari")
    assert.notEqual(meta.founded, 2018)
  })

  await t.test("1.2 Ferrari histórica (1950): Maranello, Modena, 1947 e Motor Ferrari", () => {
    const meta = getTeamMetadata("Ferrari", 1950)
    assert.ok(meta, "Metadados da Ferrari para 1950 devem existir")
    assert.equal(meta.city, "Maranello, Modena")
    assert.equal(meta.country, "Itália")
    assert.equal(meta.founded, 1947)
    assert.equal(meta.engine, "Ferrari")
    assert.ok(meta.foundationEntity?.includes("Auto Costruzioni Ferrari"))
    assert.equal(getTeamEngine("Ferrari", 1950), "Ferrari")
  })

  await t.test("1.3 Maserati histórica (1950): Escopo duplo comprovado (Europa e Indy 500)", () => {
    const meta = getTeamMetadata("Maserati", 1950)
    assert.ok(meta, "Metadados da Maserati para 1950 devem existir")
    assert.equal(meta.city, "Modena (Viale Ciro Menotti 322)")
    assert.equal(meta.country, "Itália")
    assert.equal(meta.founded, 1914)
    assert.equal(meta.competitionScope, "DUAL")
    assert.ok(meta.notes?.includes("Lou Rassey") || meta.notes?.includes("8CTF"))
    assert.equal(getTeamEngine("Maserati", 1950), "Maserati")
  })

  await t.test("1.4 Cooper (1950): Surbiton, 1946 e Motor JAP (NÃO Coventry Climax)", () => {
    const meta = getTeamMetadata("Cooper", 1950)
    assert.ok(meta, "Metadados da Cooper para 1950 devem existir")
    assert.equal(meta.city, "Surbiton, Surrey")
    assert.equal(meta.country, "Reino Unido")
    assert.equal(meta.founded, 1946)
    assert.equal(meta.engine, "JAP")
    assert.notEqual(meta.engine, "Coventry Climax")
    assert.notEqual(meta.engine, "Climax")
    assert.equal(getTeamEngine("Cooper", 1950), "JAP")
  })

  await t.test("1.5 Simca-Gordini (1950): Paris, 1946 e Motor Gordini", () => {
    const meta = getTeamMetadata("Simca", 1950)
    assert.ok(meta, "Metadados da Simca para 1950 devem existir")
    assert.equal(meta.city, "Paris (Boulevard Victor) / Nanterre")
    assert.equal(meta.country, "França")
    assert.equal(meta.founded, 1946)
    assert.equal(meta.engine, "Gordini")
    assert.equal(getTeamEngine("Simca", 1950), "Gordini")
  })

  await t.test("1.6 Kurtis Kraft (1950) e Documentação da Exceção Cummins", () => {
    const meta = getTeamMetadata("Kurtis Kraft", 1950)
    assert.ok(meta, "Metadados da Kurtis Kraft para 1950 devem existir")
    assert.equal(meta.city, "Glendale, Califórnia")
    assert.equal(meta.country, "Estados Unidos")
    assert.equal(meta.founded, 1938)
    assert.equal(meta.engine, "Offenhauser")
    assert.ok(meta.notes?.includes("Cummins Model JBS-600 Supercharged Diesel"))
    assert.ok(meta.notes?.includes("Carro #61"))
    assert.equal(getTeamEngine("Kurtis Kraft", 1950), "Offenhauser")
  })

  await t.test("1.7 Construtores Indy 500 sem motor documentado individualmente", () => {
    const indyConstructors = ["Adams", "Deidt", "Ewing", "Langley", "Lesovsky", "Marchese", "Moore", "Nichels", "Olson", "Rae", "Snowberger", "Stevens", "Watson", "Wetteroth"]
    for (const name of indyConstructors) {
      const meta = getTeamMetadata(name, 1950)
      assert.ok(meta, `Construtor Indy ${name} deve resolver em 1950`)
      assert.equal(meta.country, "Estados Unidos")
      assert.equal(meta.engine, "Offenhauser")
      assert.equal(meta.competitionScope, "INDY500")
      assert.ok(meta.founded > 1900, `Ano de fundação de ${name} deve ser válido`)
      assert.equal(getTeamEngine(name, 1950), "Offenhauser")
    }
  })

  await t.test("1.8 Resolução Exata e Única das 24 Entidades Canônicas de 1950", () => {
    const entities1950 = [
      "Adams", "Alfa Romeo", "Alta", "Cooper", "Deidt", "ERA", "Ewing", "Ferrari",
      "Kurtis Kraft", "Langley", "Lesovsky", "Marchese", "Maserati", "Milano",
      "Moore", "Nichels", "Olson", "Rae", "Simca", "Snowberger", "Stevens",
      "Talbot-Lago", "Watson", "Wetteroth"
    ]

    const resolved = new Set<string>()
    for (const name of entities1950) {
      const meta = getTeamMetadata(name, 1950)
      assert.ok(meta, `Entidade ${name} deve ser resolvida em 1950`)
      assert.ok(meta.city, `${name} deve ter sede definida`)
      assert.ok(meta.country, `${name} deve ter país definido`)
      assert.ok(meta.engine, `${name} deve ter motor definido`)
      assert.ok(meta.founded, `${name} deve ter ano de fundação definido`)
      resolved.add(meta.canonicalName || name)
    }

    assert.equal(resolved.size, 24, "Devem existir exatamente 24 entidades canônicas distintas sem duplicação")
  })

  // =========================================================================
  // 2. REGRESSÕES: ISOLAMENTO TEMPORAL DAS TEMPORADAS MODERNAS
  // =========================================================================

  await t.test("2.1 Alfa Romeo 2018–2023: Hinwil, Suíça, 2018 e Motor Ferrari (Sauber moderna)", () => {
    for (const season of [2018, 2019, 2021, 2023]) {
      const meta = getTeamMetadata("Alfa Romeo", season)
      assert.ok(meta, `Alfa Romeo deve resolver em ${season}`)
      assert.equal(meta.city, "Hinwil")
      assert.equal(meta.country, "Suíça")
      assert.equal(meta.engine, "Ferrari")
      assert.equal(meta.founded, 2018)
      assert.notEqual(meta.city, "Portello, Milão")
      assert.notEqual(meta.engine, "Alfa Romeo")
    }
  })

  await t.test("2.2 Ferrari 2020–2026: Maranello, Itália e Motor Ferrari", () => {
    for (const season of [2020, 2022, 2024, 2026]) {
      const meta = getTeamMetadata("Ferrari", season)
      assert.ok(meta, `Ferrari deve resolver em ${season}`)
      assert.equal(meta.city, "Maranello")
      assert.equal(meta.country, "Itália")
      assert.equal(meta.engine, "Ferrari")
      assert.equal(getTeamEngine("Ferrari", season), "Ferrari")
    }
  })

  await t.test("2.3 McLaren 1966–2026: Woking, Reino Unido, fundação 1963", () => {
    const meta2024 = getTeamMetadata("McLaren", 2024)
    assert.ok(meta2024, "McLaren deve resolver em 2024")
    assert.equal(meta2024.city, "Woking")
    assert.equal(meta2024.country, "Reino Unido")
    assert.equal(meta2024.founded, 1963)
    assert.equal(getTeamEngine("McLaren", 2024), "Mercedes")
    assert.equal(getTeamEngine("McLaren", 1988), "Honda")
    assert.equal(getTeamEngine("McLaren", 1982), "Ford Cosworth")
  })

  await t.test("2.4 Mercedes: Segmentação 1954–1955 (Stuttgart) vs 2010–2026 (Brackley)", () => {
    const meta1954 = getTeamMetadata("Mercedes", 1954)
    assert.ok(meta1954, "Mercedes 1954 deve resolver")
    assert.equal(meta1954.city, "Stuttgart")
    assert.equal(meta1954.founded, 1954)

    const meta2024 = getTeamMetadata("Mercedes", 2024)
    assert.ok(meta2024, "Mercedes 2024 deve resolver")
    assert.equal(meta2024.city, "Brackley")
    assert.equal(meta2024.founded, 2010)
  })

  await t.test("2.5 Alpine 2021–2026: Enstone, França, 2021 e Motor Renault", () => {
    const meta = getTeamMetadata("Alpine", 2024)
    assert.ok(meta, "Alpine deve resolver em 2024")
    assert.equal(meta.city, "Enstone")
    assert.equal(meta.country, "França")
    assert.equal(meta.founded, 2021)
    assert.equal(getTeamEngine("Alpine", 2024), "Renault")
  })

  await t.test("2.6 Audi 2026: Neuburg an der Donau, Alemanha, 2026 e Motor Audi", () => {
    const meta = getTeamMetadata("Audi", 2026)
    assert.ok(meta, "Audi deve resolver em 2026")
    assert.equal(meta.city, "Neuburg an der Donau")
    assert.equal(meta.country, "Alemanha")
    assert.equal(meta.founded, 2026)
    assert.equal(meta.engine, "Audi")
  })

  await t.test("2.7 Red Bull Racing: Milton Keynes, Reino Unido, fundação 2005", () => {
    const meta = getTeamMetadata("Red Bull Racing", 2024)
    assert.ok(meta, "Red Bull deve resolver em 2024")
    assert.equal(meta.city, "Milton Keynes")
    assert.equal(meta.country, "Reino Unido")
    assert.equal(meta.founded, 2005)
    assert.equal(getTeamEngine("Red Bull Racing", 2024), "Honda RBPT")
    assert.equal(getTeamEngine("Red Bull Racing", 2010), "Renault")
  })

  // =========================================================================
  // 3. QUALIDADE E RESILIÊNCIA A FALHAS / CASOS DE BORDA
  // =========================================================================

  await t.test("3.1 Temporada ausente (undefined): Retrocompatibilidade com fallback estático", () => {
    const meta = getTeamMetadata("Ferrari")
    assert.ok(meta, "Deve retornar fallback estático quando season é omitida")
    assert.equal(meta.city, "Maranello")
    assert.equal(meta.engine, "Ferrari")

    const metaAlfa = getTeamMetadata("Alfa Romeo")
    assert.ok(metaAlfa, "Alfa Romeo sem season deve retornar fallback estático")
    assert.equal(metaAlfa.city, "Hinwil")
  })

  await t.test("3.2 Resolução por nomes alternativos e variações de caixa", () => {
    const metaKurtis = getTeamMetadata("kurtis-kraft", 1950)
    assert.ok(metaKurtis, "kurtis-kraft em minúsculas com hífen deve resolver")
    assert.equal(metaKurtis.canonicalName, "Kurtis Kraft")

    const metaSimca = getTeamMetadata("simca-gordini", 1950)
    assert.ok(metaSimca, "simca-gordini deve resolver para Simca")
    assert.equal(metaSimca.canonicalName, "Simca")

    const metaTalbot = getTeamMetadata("Talbot Lago", 1950)
    assert.ok(metaTalbot, "Talbot Lago sem hífen deve resolver")
    assert.equal(metaTalbot.canonicalName, "Talbot-Lago")
  })

  await t.test("3.3 Entidade inexistente: Retorna null de forma limpa", () => {
    const meta = getTeamMetadata("Equipe Fantasma F1", 1950)
    assert.equal(meta, null)
    assert.equal(getTeamMetadata(null), null)
    assert.equal(getTeamMetadata(undefined), null)
    assert.equal(getTeamMetadata(""), null)
  })

  await t.test("3.4 Intervalo histórico inválido: Não inventa dados e não causa colisão", () => {
    // Adams correu apenas em 1950 no catálogo temporal desta operação
    const metaAdams1990 = getTeamMetadata("Adams", 1990)
    assert.equal(metaAdams1990, null, "Adams não deve resolver em 1990")

    // Cooper em 1950 usa JAP, em 1980 não usa JAP
    const engineCooper1980 = getTeamEngine("Cooper", 1980)
    assert.notEqual(engineCooper1980, "JAP", "Motor JAP não deve vazar para temporadas modernas")
  })

  await t.test("3.5 formatTeamHeadquarters utilitário: Formatação correta com e sem season", () => {
    const hqAlfa1950 = formatTeamHeadquarters(null, null, "Alfa Romeo", 1950)
    assert.equal(hqAlfa1950, "Portello, Milão, Itália")

    const hqAlfaModerna = formatTeamHeadquarters(null, null, "Alfa Romeo", 2021)
    assert.equal(hqAlfaModerna, "Hinwil, Suíça")

    const hqExplicit = formatTeamHeadquarters("Silverstone", "Reino Unido")
    assert.equal(hqExplicit, "Silverstone, Reino Unido")

    const hqNull = formatTeamHeadquarters(null, null, null)
    assert.equal(hqNull, "—")
  })

  await t.test("3.6 Mercedes: Denominações históricas por período (1954–2026), limites e preservação", () => {
    const expectedBySeason: Array<[number, string, string, number]> = [
      [1954, "Mercedes-Benz", "Stuttgart", 1954],
      [1955, "Mercedes-Benz", "Stuttgart", 1954],
      [2010, "Mercedes GP Petronas F1 Team", "Brackley", 2010],
      [2011, "Mercedes GP Petronas F1 Team", "Brackley", 2010],
      [2012, "Mercedes-AMG Petronas F1 Team", "Brackley", 2010],
      [2017, "Mercedes-AMG Petronas F1 Team", "Brackley", 2010],
      [2018, "Mercedes-AMG Petronas Motorsport", "Brackley", 2010],
      [2019, "Mercedes-AMG Petronas Motorsport", "Brackley", 2010],
      [2020, "Mercedes-AMG Petronas F1 Team", "Brackley", 2010],
      [2025, "Mercedes-AMG Petronas F1 Team", "Brackley", 2010],
      [2026, "Mercedes-AMG PETRONAS Formula One Team", "Brackley", 2010],
    ]

    for (const [season, expectedName, expectedCity, expectedFounded] of expectedBySeason) {
      assert.equal(displayTeamName("Mercedes", season), expectedName)
      const meta = getTeamMetadata("Mercedes", season)
      assert.ok(meta, `Mercedes ${season} deve resolver`)
      assert.equal(meta.canonicalName, "Mercedes")
      assert.equal(meta.displayName, expectedName)
      assert.equal(meta.city, expectedCity)
      assert.equal(meta.founded, expectedFounded)
    }

    // Variantes de entrada suportadas
    assert.equal(displayTeamName("Mercedes-Benz", 1954), "Mercedes-Benz")
    assert.equal(displayTeamName("Mercedes-AMG", 2018), "Mercedes-AMG Petronas Motorsport")
    assert.equal(displayTeamName("Mercedes-AMG Petronas", 2026), "Mercedes-AMG PETRONAS Formula One Team")
    assert.equal(displayTeamName("Mercedes-AMG Petronas F1 Team", 2011), "Mercedes GP Petronas F1 Team")

    // Temporadas fora dos intervalos definidos preservam o nome de entrada
    for (const outSeason of [1953, 1956, 2009, 2027]) {
      assert.equal(displayTeamName("Mercedes", outSeason), "Mercedes")
    }
    assert.equal(displayTeamName("Mercedes"), "Mercedes")

    // Preservação da linhagem Tyrrell / BAR / Honda / Brawn
    assert.equal(displayTeamName("Tyrrell", 1998), "Tyrrell Mild Seven")
    assert.equal(displayTeamName("BAR", 1999), "British American Racing")
    assert.equal(displayTeamName("BAR", 2005), "Lucky Strike BAR Honda")
    assert.equal(displayTeamName("Honda", 2008), "Honda Racing F1 Team")
    assert.equal(displayTeamName("Honda", 1988), "Honda")
    assert.equal(displayTeamName("Brawn", 2009), "Brawn GP Formula 1 Team")
    assert.equal(displayTeamName("brawn gp", 2009), "Brawn GP Formula 1 Team")
    assert.equal(displayTeamName("Brawn GP Formula One Team", 2009), "Brawn GP Formula 1 Team")
  })

  await t.test("3.7 F1 (excluindo Mercedes): Correções factuais de denominações históricas e patrocínios", () => {
    // McLaren
    assert.equal(displayTeamName("McLaren", 1970), "Bruce McLaren Motor Racing")
    assert.equal(displayTeamName("McLaren", 1974), "Marlboro Team Texaco")
    assert.equal(displayTeamName("McLaren", 1988), "Marlboro McLaren International")
    assert.equal(displayTeamName("McLaren", 2014), "McLaren Mercedes")
    assert.equal(displayTeamName("McLaren", 2016), "McLaren Honda")
    assert.equal(displayTeamName("mclaren", 2024), "McLaren F1 Team")
    assert.equal(displayTeamName("McLaren", 2026), "McLaren Mastercard F1 Team")

    // Red Bull, AlphaTauri & Racing Bulls (separação estrita)
    assert.equal(displayTeamName("Red Bull Racing", 2014), "Infiniti Red Bull Racing")
    assert.equal(displayTeamName("Red Bull Racing", 2019), "Aston Martin Red Bull Racing")
    assert.equal(displayTeamName("AlphaTauri", 2022), "Scuderia AlphaTauri")
    assert.equal(displayTeamName("RB", 2022), "Racing Bulls F1 Team")
    assert.equal(displayTeamName("RB", 2024), "Visa Cash App RB Formula One Team")
    assert.equal(displayTeamName("Racing Bulls", 2026), "Visa Cash App Racing Bulls F1 Team")

    // Renault & Ferrari
    assert.equal(displayTeamName("Renault", 1979), "Equipe Renault Elf")
    assert.equal(displayTeamName("Renault", 2017), "Renault Sport Formula One Team")
    assert.equal(displayTeamName("Renault", 2019), "Renault F1 Team")
    assert.equal(displayTeamName("Renault", 2020), "Renault DP World F1 Team")
    assert.equal(displayTeamName("Ferrari", 2010), "Scuderia Ferrari Marlboro")
    assert.equal(displayTeamName("Ferrari", 2011), "Scuderia Ferrari")
    assert.equal(displayTeamName("Ferrari", 2019), "Scuderia Ferrari Mission Winnow")

    // Williams, Sauber, Alfa Romeo, Aston Martin, Audi, Cadillac
    assert.equal(displayTeamName("Williams", 1976), "Frank Williams Racing Cars")
    assert.equal(displayTeamName("Williams", 1998), "Winfield Williams")
    assert.equal(displayTeamName("Williams", 2026), "Atlassian Williams F1 Team")
    assert.equal(displayTeamName("Sauber", 1998), "Sauber")
    assert.equal(displayTeamName("Sauber", 2010), "BMW Sauber F1 Team")
    assert.equal(displayTeamName("Sauber", 2018), "Alfa Romeo Sauber F1 Team")
    assert.equal(displayTeamName("Alfa Romeo", 1950), "Alfa Romeo")
    assert.equal(displayTeamName("Alfa Romeo", 1982), "Marlboro Team Alfa Romeo")
    assert.equal(displayTeamName("Aston Martin", 1959), "Aston Martin")
    assert.equal(displayTeamName("Audi", 2026), "Audi Revolut F1 Team")
    assert.equal(displayTeamName("Cadillac", 2026), "Cadillac Formula 1 Team")
  })

  await t.test("3.8 Onda 1: Colisão ATS, fallbacks Alfa Romeo/Haas, case-insensitivity e Brawn", () => {
    // ATS: 1963 (Automobili Turismo e Sport) vs 1977-1984 (ATS Wheels F1 Team) vs neutro
    assert.equal(displayTeamName("ATS", 1963), "Automobili Turismo e Sport")
    assert.equal(displayTeamName("ats", 1963), "Automobili Turismo e Sport")
    assert.equal(displayTeamName("ATS", 1978), "ATS Wheels F1 Team")
    assert.equal(displayTeamName("ats", 1984), "ATS Wheels F1 Team")
    assert.equal(displayTeamName("ATS", 1990), "ATS")
    assert.equal(displayTeamName("ATS"), "ATS")

    // Alfa Romeo: 1963-1965 e fallback neutro sem anacronismo, preservando 2019-2023
    assert.equal(displayTeamName("Alfa Romeo", 1963), "Alfa Romeo")
    assert.equal(displayTeamName("Alfa Romeo", 1965), "Alfa Romeo")
    assert.equal(displayTeamName("Alfa Romeo"), "Alfa Romeo")
    assert.equal(displayTeamName("Alfa Romeo", 2019), "Alfa Romeo Racing")
    assert.equal(displayTeamName("Alfa Romeo", 2021), "Alfa Romeo Racing ORLEN")
    assert.equal(displayTeamName("Alfa Romeo", 2022), "Alfa Romeo F1 Team ORLEN")
    assert.equal(displayTeamName("Alfa Romeo", 2023), "Alfa Romeo F1 Team Stake")

    // Haas: 2016-2018 e fallback neutro sem MoneyGram, preservando 2019-2026
    assert.equal(displayTeamName("Haas", 2016), "Haas F1 Team")
    assert.equal(displayTeamName("Haas", 2017), "Haas F1 Team")
    assert.equal(displayTeamName("Haas", 2018), "Haas F1 Team")
    assert.equal(displayTeamName("Haas"), "Haas F1 Team")
    assert.equal(displayTeamName("Haas", 2019), "Rich Energy Haas F1 Team")
    assert.equal(displayTeamName("Haas", 2021), "Uralkali Haas F1 Team")
    assert.equal(displayTeamName("Haas", 2023), "MoneyGram Haas F1 Team")
    assert.equal(displayTeamName("Haas", 2026), "MoneyGram Haas F1 Team")

    // Normalização case-insensitive e preservação de chaves não mapeadas
    assert.equal(displayTeamName("toro rosso", 2018), "Scuderia Toro Rosso")
    assert.equal(displayTeamName("tyrrell", 1998), "Tyrrell Mild Seven")
    assert.equal(displayTeamName("jordan", 1999), "Jordan Grand Prix Buzzin Hornets")
    assert.equal(displayTeamName("benetton", 1995), "Benetton Formula Mild Seven")
    assert.equal(displayTeamName("lotus", 2010), "Lotus Racing")
    assert.equal(displayTeamName("minardi", 2003), "Minardi European")
    assert.equal(displayTeamName("Equipe Inexistente", 1999), "Equipe Inexistente")
  })

  await t.test("3.9 Onda 2 (1950–1969): Matriz histórica, limites temporais, Indy 500 e sem vazamento pós-1969", () => {
    // 14 equipes prioritárias
    assert.equal(displayTeamName("Brabham", 1962), "Brabham Racing Organisation")
    assert.equal(displayTeamName("Brabham", 1968), "Brabham Racing Organisation")
    assert.equal(displayTeamName("Brabham", 1969), "Motor Racing Developments")
    assert.equal(displayTeamName("Brabham", 1993), "Brabham")
    assert.equal(displayTeamName("Brabham"), "Brabham")

    assert.equal(displayTeamName("BRM", 1951), "British Racing Motors")
    assert.equal(displayTeamName("BRM", 1953), "British Racing Motors")
    assert.equal(displayTeamName("BRM", 1954), "BRM")
    assert.equal(displayTeamName("BRM", 1955), "BRM")
    assert.equal(displayTeamName("BRM", 1956), "British Racing Motors")
    assert.equal(displayTeamName("BRM", 1969), "British Racing Motors")
    assert.equal(displayTeamName("BRM", 1978), "BRM")
    assert.equal(displayTeamName("BRM"), "BRM")

    assert.equal(displayTeamName("Cooper", 1950), "Cooper Car Company")
    assert.equal(displayTeamName("Cooper", 1969), "Cooper Car Company")
    assert.equal(displayTeamName("Cooper", 1970), "Cooper")
    assert.equal(displayTeamName("Cooper"), "Cooper")

    assert.equal(displayTeamName("Maserati", 1950), "Officine Alfieri Maserati")
    assert.equal(displayTeamName("Maserati", 1960), "Officine Alfieri Maserati")
    assert.equal(displayTeamName("Maserati", 1961), "Maserati")

    assert.equal(displayTeamName("Vanwall", 1954), "Vandervell Products")
    assert.equal(displayTeamName("Vanwall", 1960), "Vandervell Products")
    assert.equal(displayTeamName("Vanwall", 1961), "Vanwall")

    assert.equal(displayTeamName("Connaught", 1952), "Connaught Engineering")
    assert.equal(displayTeamName("Connaught", 1959), "Connaught Engineering")
    assert.equal(displayTeamName("Connaught", 1960), "Connaught")

    assert.equal(displayTeamName("Gordini", 1952), "Equipe Gordini")
    assert.equal(displayTeamName("Gordini", 1956), "Equipe Gordini")
    assert.equal(displayTeamName("Gordini", 1957), "Gordini")

    assert.equal(displayTeamName("Simca", 1950), "Simca-Gordini")
    assert.equal(displayTeamName("Simca", 1953), "Simca-Gordini")
    assert.equal(displayTeamName("Simca", 1954), "Simca")

    assert.equal(displayTeamName("Alta", 1950), "Alta Car and Engineering Co.")
    assert.equal(displayTeamName("Alta", 1952), "Alta Car and Engineering Co.")
    assert.equal(displayTeamName("Alta", 1953), "Alta")

    assert.equal(displayTeamName("ERA", 1950), "English Racing Automobiles")
    assert.equal(displayTeamName("ERA", 1952), "English Racing Automobiles")
    assert.equal(displayTeamName("ERA", 1953), "ERA")

    assert.equal(displayTeamName("Veritas", 1951), "Veritas")
    assert.equal(displayTeamName("Veritas", 1953), "Veritas")
    assert.equal(displayTeamName("AFM", 1952), "Alex von Falkenhausen Motorenbau")
    assert.equal(displayTeamName("AFM", 1954), "AFM")
    assert.equal(displayTeamName("BMW", 1952), "BMW")
    assert.equal(displayTeamName("BMW", 1953), "BMW")
    assert.equal(displayTeamName("Frazer Nash", 1952), "Frazer Nash")

    // Complementares 1950-1969 (case-insensitive, limites e sem vazamento)
    assert.equal(displayTeamName("Lotus", 1967), "Team Lotus")
    assert.equal(displayTeamName("Lotus", 1968), "Gold Leaf Team Lotus")
    assert.equal(displayTeamName("Lotus", 1969), "Gold Leaf Team Lotus")
    assert.equal(displayTeamName("Lotus", 1970), "Gold Leaf Team Lotus")
    assert.equal(displayTeamName("Lotus", 1991), "Team Lotus")

    assert.equal(displayTeamName("Matra", 1967), "Matra Sports")
    assert.equal(displayTeamName("Matra", 1968), "Matra International")
    assert.equal(displayTeamName("Matra", 1969), "Matra International")
    assert.equal(displayTeamName("Matra", 1973), "Matra")

    assert.equal(displayTeamName("talbot-lago", 1950), "Automobiles Talbot-Darracq SA")
    assert.equal(displayTeamName("Lancia", 1955), "Scuderia Lancia")
    assert.equal(displayTeamName("HWM", 1951), "Hersham and Walton Motors")
    assert.equal(displayTeamName("OSCA", 1954), "Officine Specializzate Costruzione Automobili")
    assert.equal(displayTeamName("Milano", 1950), "Scuderia Milano")
    assert.equal(displayTeamName("BRP", 1963), "British Racing Partnership")
    assert.equal(displayTeamName("EMW", 1953), "Eisenacher Motorenwerk")
    assert.equal(displayTeamName("Klenk", 1954), "Hans Klenk")

    assert.equal(displayTeamName("Porsche", 1960), "Porsche")
    assert.equal(displayTeamName("Porsche", 1961), "Porsche System Engineering")
    assert.equal(displayTeamName("Porsche", 1962), "Porsche System Engineering")
    assert.equal(displayTeamName("Porsche", 1963), "Porsche")

    assert.equal(displayTeamName("Eagle", 1967), "Anglo American Racers")
    assert.equal(displayTeamName("Eagle", 1968), "Anglo American Racers")
    assert.equal(displayTeamName("Eagle", 1969), "Eagle")

    // Indy 500 (1950-1960) e pontuais/híbridas: retorno neutro preservado
    for (const indyTeam of ["Kurtis Kraft", "Watson", "Epperly", "Kuzma", "Lesovsky", "Deidt", "Adams", "Wetteroth"]) {
      assert.equal(displayTeamName(indyTeam, 1950), indyTeam)
      assert.equal(displayTeamName(indyTeam, 1955), indyTeam)
    }
    assert.equal(displayTeamName("Bugatti", 1956), "Bugatti")
    assert.equal(displayTeamName("LDS-Alfa Romeo", 1965), "LDS-Alfa Romeo")
  })

  await t.test("3.10 Onda 3 (1970–1993): Denominações comerciais/oficiais, transições e limites temporais", () => {
    // Correções Tyrrell, Benetton, Lotus, McLaren, Jordan, Fittipaldi
    assert.equal(displayTeamName("Tyrrell", 1970), "Tyrrell Racing Organisation")
    assert.equal(displayTeamName("Tyrrell", 1975), "Elf Team Tyrrell")
    assert.equal(displayTeamName("Tyrrell", 1979), "Team Tyrrell")
    assert.equal(displayTeamName("Tyrrell", 1980), "Candy Team Tyrrell")
    assert.equal(displayTeamName("Tyrrell", 1981), "Tyrrell Racing Team")
    assert.equal(displayTeamName("Tyrrell", 1982), "Team Tyrrell")
    assert.equal(displayTeamName("Tyrrell", 1983), "Benetton Tyrrell Team")
    assert.equal(displayTeamName("Tyrrell", 1984), "Tyrrell Racing Organisation")
    assert.equal(displayTeamName("Tyrrell", 1985), "Tyrrell Team")
    assert.equal(displayTeamName("Tyrrell", 1986), "Data General Team Tyrrell")
    assert.equal(displayTeamName("Tyrrell", 1991), "Braun Tyrrell Honda")
    assert.equal(displayTeamName("Tyrrell", 1993), "Tyrrell Racing Organisation")
    assert.equal(displayTeamName("Tyrrell", 1994), "Tyrrell Mild Seven")

    assert.equal(displayTeamName("Benetton", 1990), "Benetton Formula United Colors of Benetton")
    assert.equal(displayTeamName("Benetton", 1991), "Camel Benetton Ford")
    assert.equal(displayTeamName("Benetton", 1993), "Camel Benetton Ford")
    assert.equal(displayTeamName("Benetton", 1994), "Benetton Formula Mild Seven")

    assert.equal(displayTeamName("Lotus", 1970), "Gold Leaf Team Lotus")
    assert.equal(displayTeamName("Lotus", 1975), "John Player Team Lotus")
    assert.equal(displayTeamName("Lotus", 1979), "Martini Racing Team Lotus")
    assert.equal(displayTeamName("Lotus", 1980), "Team Essex Lotus")
    assert.equal(displayTeamName("Lotus", 1985), "John Player Team Lotus")
    assert.equal(displayTeamName("Lotus", 1987), "Camel Team Lotus")
    assert.equal(displayTeamName("Lotus", 1991), "Team Lotus")

    assert.equal(displayTeamName("McLaren", 1971), "Bruce McLaren Motor Racing")
    assert.equal(displayTeamName("McLaren", 1972), "Yardley Team McLaren")
    assert.equal(displayTeamName("McLaren", 1974), "Marlboro Team Texaco")
    assert.equal(displayTeamName("McLaren", 1978), "Marlboro Team McLaren")
    assert.equal(displayTeamName("McLaren", 1981), "Marlboro McLaren International")

    assert.equal(displayTeamName("Jordan", 1991), "Team 7UP Jordan")
    assert.equal(displayTeamName("Jordan", 1992), "Sasol Jordan")
    assert.equal(displayTeamName("Jordan", 1994), "Jordan Grand Prix")

    assert.equal(displayTeamName("Fittipaldi", 1975), "Copersucar-Fittipaldi")
    assert.equal(displayTeamName("Fittipaldi", 1980), "Fittipaldi Automotive")

    // 12 equipes P1
    assert.equal(displayTeamName("Brabham", 1970), "Motor Racing Developments")
    assert.equal(displayTeamName("Brabham", 1976), "Martini Racing")
    assert.equal(displayTeamName("Brabham", 1981), "Parmalat Racing Team")
    assert.equal(displayTeamName("Brabham", 1983), "Fila Sport")
    assert.equal(displayTeamName("Brabham", 1984), "MRD International")
    assert.equal(displayTeamName("Brabham", 1986), "Motor Racing Developments Ltd.")
    assert.equal(displayTeamName("Brabham", 1990), "Motor Racing Developments")

    assert.equal(displayTeamName("BRM", 1970), "Yardley Team BRM")
    assert.equal(displayTeamName("BRM", 1972), "Marlboro BRM")
    assert.equal(displayTeamName("BRM", 1974), "Team Motul BRM")
    assert.equal(displayTeamName("BRM", 1976), "Stanley BRM")

    assert.equal(displayTeamName("Matra", 1970), "Equipe Matra Sports")
    assert.equal(displayTeamName("March", 1971), "March Engineering")
    assert.equal(displayTeamName("March", 1988), "Leyton House March Racing Team")
    assert.equal(displayTeamName("Leyton House", 1990), "Leyton House Racing")

    assert.equal(displayTeamName("Arrows", 1980), "Arrows Grand Prix International")
    assert.equal(displayTeamName("Arrows", 1998), "Arrows")
    assert.equal(displayTeamName("Footwork", 1992), "Arrows Footwork")

    assert.equal(displayTeamName("Surtees", 1974), "Surtees Racing Organisation")
    assert.equal(displayTeamName("Wolf", 1976), "Wolf")
    assert.equal(displayTeamName("Wolf", 1977), "Walter Wolf Racing")
    assert.equal(displayTeamName("Toleman", 1984), "Toleman Group Motorsport")
    assert.equal(displayTeamName("Hesketh", 1975), "Hesketh Racing")
    assert.equal(displayTeamName("Penske", 1975), "Penske Cars")

    assert.equal(displayTeamName("Alfa Romeo", 1979), "Autodelta")
    assert.equal(displayTeamName("Alfa Romeo", 1980), "Marlboro Team Alfa Romeo")
    assert.equal(displayTeamName("Alfa Romeo", 1984), "Benetton Team Alfa Romeo")
    assert.equal(displayTeamName("Alfa Romeo", 1986), "Alfa Romeo")

    assert.equal(displayTeamName("Sauber", 1993), "Team Sauber Formula 1")
    assert.equal(displayTeamName("Sauber", 1994), "Sauber")

    // P2 e neutros (Onyx 1990, Dallara 1988-1992, Lola, P3)
    assert.equal(displayTeamName("Osella", 1985), "Osella Squadra Corse")
    assert.equal(displayTeamName("Larrousse", 1990), "Equipe Larrousse")
    assert.equal(displayTeamName("Larrousse", 1994), "Larrousse")
    assert.equal(displayTeamName("AGS", 1989), "Automobiles Gonfaronnaises Sportives")
    assert.equal(displayTeamName("Zakspeed", 1987), "West Zakspeed Racing")
    assert.equal(displayTeamName("Coloni", 1988), "Coloni Racing")
    assert.equal(displayTeamName("Onyx", 1989), "Moneytron Onyx Formula One")
    assert.equal(displayTeamName("Onyx", 1990), "Onyx")
    assert.equal(displayTeamName("Rial", 1988), "Rial Racing")
    assert.equal(displayTeamName("Dallara", 1989), "BMS Scuderia Italia")
    assert.equal(displayTeamName("Dallara", 1993), "Dallara")

    assert.equal(displayTeamName("Lola", 1986), "Lola")
    assert.equal(displayTeamName("Parnelli", 1975), "Parnelli")
    assert.equal(displayTeamName("De Tomaso", 1970), "De Tomaso")
    assert.equal(displayTeamName("Rebaque", 1979), "Rebaque")
  })

  await t.test("3.10 OP-F1-TEAM-NAMES.01: Correções P0/P1, preservação de IDs/logos e consistência na UI", () => {
    // P0: Sauber / BMW Sauber (2006-2009) e Alfa Romeo (2019-2023)
    for (const yr of [2006, 2007, 2008, 2009, 2010]) {
      assert.equal(displayTeamName("Sauber", yr), "BMW Sauber F1 Team")
    }
    assert.equal(displayTeamName("Sauber", 2019), "Alfa Romeo Racing")
    assert.equal(displayTeamName("Sauber", 2020), "Alfa Romeo Racing ORLEN")
    assert.equal(displayTeamName("Sauber", 2021), "Alfa Romeo Racing ORLEN")
    assert.equal(displayTeamName("Sauber", 2022), "Alfa Romeo F1 Team ORLEN")
    assert.equal(displayTeamName("Sauber", 2023), "Alfa Romeo F1 Team Stake")
    assert.equal(displayTeamName("Sauber", 2024), "Stake F1 Team Kick Sauber")
    assert.equal(displayTeamName("Sauber"), "Kick Sauber F1 Team")

    // P1: Williams 1994-1997 e 2014-2018
    for (const yr of [1994, 1995, 1996, 1997]) {
      assert.equal(displayTeamName("Williams", yr), "Rothmans Williams Renault")
    }
    for (const yr of [2014, 2015, 2016, 2017, 2018]) {
      assert.equal(displayTeamName("Williams", yr), "Williams Martini Racing")
    }
    assert.equal(displayTeamName("Williams"), "Williams Racing")

    // P1: Aston Martin 2023 (com Cognizant) vs 2024+
    assert.equal(displayTeamName("Aston Martin", 2023), "Aston Martin Aramco Cognizant F1 Team")
    assert.equal(displayTeamName("Aston Martin", 2024), "Aston Martin Aramco F1 Team")
    assert.equal(displayTeamName("Aston Martin"), "Aston Martin Aramco F1 Team")

    // P1: Force India 2008-2011, 2012-2018 e pós-aquisição em 2018
    assert.equal(displayTeamName("Force India", 2010), "Force India F1 Team")
    assert.equal(displayTeamName("Force India", 2012), "Sahara Force India F1 Team")
    assert.equal(displayTeamName("Force India", 2018), "Sahara Force India F1 Team")
    assert.equal(displayTeamName("Racing Point Force India", 2018), "Racing Point Force India F1 Team")
    assert.equal(displayTeamName("Force India"), "Force India F1 Team")

    // Preservação de IDs internos e resolução de logos
    assert.equal(mapNameToTeamId("Sauber", 2008), "SAUBER")
    assert.equal(mapNameToTeamId("BMW Sauber", 2008), "BMW_SAUBER")
    assert.equal(mapNameToTeamId("Williams", 1996), "WILLIAMS")
    assert.equal(mapNameToTeamId("Aston Martin", 2023), "ASTON_MARTIN_MODERN")
    assert.equal(mapNameToTeamId("Force India", 2016), "FORCE_INDIA")
    assert.equal(teamLogo("Williams", 1996)?.url, "/teams/williams_classic.svg")
    assert.equal(teamLogo("Aston Martin", 2023)?.url, "/teams/astonmartin.svg")
    assert.equal(teamLogo("Force India", 2016)?.url, "/teams/forceindia.svg")

    // Componentes da UI utilizam displayTeamName
    const trackPanelSrc = fs.readFileSync(
      path.resolve(process.cwd(), "src/components/editorial/editorial-track-panel.tsx"),
      "utf8",
    )
    assert.match(trackPanelSrc, /displayTeamName\(team\.team_name, seasonLabel\)/)
    assert.match(trackPanelSrc, /displayTeamName\(driver\.team_name, seasonLabel\)/)

    const gallerySrc = fs.readFileSync(
      path.resolve(process.cwd(), "src/components/editorial/editorial-historical-gallery.tsx"),
      "utf8",
    )
    assert.match(gallerySrc, /displayTeamName\(teamName, displaySeason\)/)
    assert.match(gallerySrc, /resolveTeamLogoFromManifest\(manifest, seasonKey, teamName\)/)

    const driversPageSrc = fs.readFileSync(
      path.resolve(process.cwd(), "src/pages/drivers.tsx"),
      "utf8",
    )
    assert.match(driversPageSrc, /displayTeamName\(team\.name, seasonParam\)/)
  })
})
