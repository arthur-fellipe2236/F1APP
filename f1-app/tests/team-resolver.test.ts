import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveTeamLogo, getTeamHistoricalBounds, getAllCatalogedTeamIds, HISTORICAL_REGISTRY, mapNameToTeamId } from '../src/lib/team-resolver';
import { teamLogo, TEAM_SEASON_LOGOS } from '../src/lib/assets';

test('1. Temporadas Canônicas Representativas (1950, 1970, 1990, 2010, 2026)', (t) => {
  // 1950: Maserati
  const maserati1950 = resolveTeamLogo('MASERATI', 1950);
  assert.equal(maserati1950.status, 'FOUND');
  assert.equal(maserati1950.selectedEntry?.logo_id, 'MAS-1950');
  assert.equal(maserati1950.assetPath, '/teams/historical/1950_maserati.png');

  // 1970: March
  const march1970 = resolveTeamLogo('MARCH', 1970);
  assert.equal(march1970.status, 'FOUND');
  assert.equal(march1970.selectedEntry?.logo_id, 'MAR-1970');
  assert.equal(march1970.assetPath, '/classic/march.svg');

  // 1990: Minardi
  const minardi1990 = resolveTeamLogo('MINARDI', 1990);
  assert.equal(minardi1990.status, 'FOUND');
  assert.equal(minardi1990.selectedEntry?.logo_id, 'MIN-1985');
  assert.equal(minardi1990.assetPath, '/teams/minardi.svg');

  // 2010: Red Bull
  const rbr2010 = resolveTeamLogo('RED_BULL_RACING', 2010);
  assert.equal(rbr2010.status, 'FOUND');
  assert.equal(rbr2010.selectedEntry?.logo_id, 'RBR-2005');

  // 2026: Audi e Cadillac
  const audi2026 = resolveTeamLogo('AUDI_WORKS', 2026);
  assert.equal(audi2026.status, 'FOUND');
  assert.equal(audi2026.selectedEntry?.logo_id, 'AUDI-2026');

  const cadillac2026 = resolveTeamLogo('CADILLAC_WORKS', 2026);
  assert.equal(cadillac2026.status, 'FOUND');
  assert.equal(cadillac2026.selectedEntry?.logo_id, 'CAD-2026');
});

test('2. Transição Temporal de Eras da Ferrari', (t) => {
  const f1950 = resolveTeamLogo('FERRARI', 1950);
  assert.equal(f1950.status, 'FOUND');
  assert.equal(f1950.selectedEntry?.logo_id, 'FER-1950');

  const f2004 = resolveTeamLogo('FERRARI', 2004);
  assert.equal(f2004.status, 'FOUND');
  assert.equal(f2004.selectedEntry?.logo_id, 'FER-1997');

  const f2024 = resolveTeamLogo('FERRARI', 2024);
  assert.equal(f2024.status, 'FOUND');
  assert.equal(f2024.selectedEntry?.logo_id, 'FER-2020');
});

test('3. Transição Temporal de Eras da McLaren', (t) => {
  const m1974 = resolveTeamLogo('MCLAREN', 1974);
  assert.equal(m1974.status, 'FOUND');
  assert.equal(m1974.selectedEntry?.logo_id, 'MCL-1967');

  const m1988 = resolveTeamLogo('MCLAREN', 1988);
  assert.equal(m1988.status, 'FOUND');
  assert.equal(m1988.selectedEntry?.logo_id, 'MCL-1981');

  const m2008 = resolveTeamLogo('MCLAREN', 2008);
  assert.equal(m2008.status, 'FOUND');
  assert.equal(m2008.selectedEntry?.logo_id, 'MCL-1997');

  const m2024 = resolveTeamLogo('MCLAREN', 2024);
  assert.equal(m2024.status, 'FOUND');
  assert.equal(m2024.selectedEntry?.logo_id, 'MCL-2017');
});

test('4. Discriminação Rigorosa de Homônimos', (t) => {
  // Team Lotus (Chapman 1958-1994) vs Lotus F1 Team (Enstone 2012-2015)
  const lotusChapman = resolveTeamLogo('LOTUS_CLASSIC', 1972);
  const lotusEnstone = resolveTeamLogo('LOTUS_ENSTONE', 2012);
  assert.equal(lotusChapman.status, 'FOUND');
  assert.equal(lotusEnstone.status, 'FOUND');
  assert.notEqual(lotusChapman.selectedEntry?.lineage_id, lotusEnstone.selectedEntry?.lineage_id);
  assert.equal(lotusChapman.selectedEntry?.lineage_id, 'INDEP-LOTUS');
  assert.equal(lotusEnstone.selectedEntry?.lineage_id, 'LIN-ENSTONE');

  // Alfa Romeo fábrica 1950 vs Alfa Romeo Sauber 2019
  const alfa1950 = resolveTeamLogo('ALFA_ROMEO_WORKS1', 1950);
  const alfa2019 = resolveTeamLogo('ALFA_ROMEO_SAUBER', 2019);
  assert.equal(alfa1950.status, 'FOUND');
  assert.equal(alfa2019.status, 'FOUND');
  assert.notEqual(alfa1950.selectedEntry?.lineage_id, alfa2019.selectedEntry?.lineage_id);
  assert.equal(alfa1950.selectedEntry?.lineage_id, 'PIONEER-ALFA');
  assert.equal(alfa2019.selectedEntry?.lineage_id, 'LIN-HINWIL');
});

test('5. Isolamento de Linhagem Industrial (Tyrrell vs Mercedes)', (t) => {
  const tyrrell1971 = resolveTeamLogo('TYRRELL', 1971);
  const mercedes2014 = resolveTeamLogo('MERCEDES_MODERN', 2014);
  assert.equal(tyrrell1971.status, 'FOUND');
  assert.equal(mercedes2014.status, 'FOUND');
  assert.equal(tyrrell1971.selectedEntry?.lineage_id, 'LIN-BRACKLEY');
  assert.equal(mercedes2014.selectedEntry?.lineage_id, 'LIN-BRACKLEY');
  assert.equal(tyrrell1971.selectedEntry?.constructor_name, 'Tyrrell');
  assert.equal(mercedes2014.selectedEntry?.constructor_name, 'Mercedes');
  assert.notEqual(tyrrell1971.assetPath, mercedes2014.assetPath);
});

test('6. Validação de Fronteiras Cronológicas (BEFORE_ORIGIN e AFTER_DECEASE)', (t) => {
  // Red Bull antes de 2005
  const rbr1995 = resolveTeamLogo('RED_BULL_RACING', 1995);
  assert.equal(rbr1995.status, 'BEFORE_ORIGIN');
  assert.equal(rbr1995.matched, false);
  assert.equal(rbr1995.selectedEntry, null);

  // Williams antes de 1977
  const wil1970 = resolveTeamLogo('WILLIAMS', 1970);
  assert.equal(wil1970.status, 'BEFORE_ORIGIN');

  // Tyrrell após 1998
  const tyr2005 = resolveTeamLogo('TYRRELL', 2005);
  assert.equal(tyr2005.status, 'AFTER_DECEASE');

  // Brawn GP após 2009
  const brawn2010 = resolveTeamLogo('BRAWN', 2010);
  assert.equal(brawn2010.status, 'AFTER_DECEASE');
});

test('7. Temporadas Exatamente nas Bordas do Intervalo (Inclusive Bounds)', (t) => {
  // Brawn GP iniciou e terminou em 2009
  const brawnExact = resolveTeamLogo('BRAWN', 2009);
  assert.equal(brawnExact.status, 'FOUND');
  assert.equal(brawnExact.selectedEntry?.logo_id, 'BRAWN-2009');

  // Minardi: início em 1985 e fim em 2005
  const minardiStart = resolveTeamLogo('MINARDI', 1985);
  assert.equal(minardiStart.status, 'FOUND');

  const minardiEnd = resolveTeamLogo('MINARDI', 2005);
  assert.equal(minardiEnd.status, 'FOUND');
});

test('8. Equipe Inexistente', (t) => {
  const fake = resolveTeamLogo('EQUIPE_FANTASMA_123', 2024);
  assert.equal(fake.status, 'TEAM_NOT_FOUND');
  assert.equal(fake.matched, false);
  assert.equal(fake.reasonCode, 'ERR_UNKNOWN_TEAM');
});

test('9. Quarentena e Rejeição de Ativos Inconsistentes', (t) => {
  // Gordini tem sintaxe XML inconsistente no arquivo original (& não escapado) — preservado em GOR-1950 (1950-1951)
  const gordini = resolveTeamLogo('GORDINI', 1950);
  assert.equal(gordini.status, 'QUARANTINED_OR_INVALID');
  assert.equal(gordini.matched, false);
  assert.equal(gordini.reasonCode, 'SEC_RIGHTS_OR_CORRUPT_ASSET');

  // Com allowQuarantined: true, deve retornar o registro para inspeção
  const gordiniAllowed = resolveTeamLogo('GORDINI', 1950, { allowQuarantined: true });
  assert.equal(gordiniAllowed.status, 'FOUND');
  assert.equal(gordiniAllowed.selectedEntry?.logo_id, 'GOR-1950');
});

test('10. Ausência de Fallback Automático Anacrônico', (t) => {
  // Consulta de temporada pós-morte não deve retornar a logo moderna da sucessora
  const tolemanModern = resolveTeamLogo('TOLEMAN', 2024);
  assert.equal(tolemanModern.status, 'AFTER_DECEASE');
  assert.equal(tolemanModern.assetPath, null);
  assert.equal(tolemanModern.matched, false);
});

test('11. Determinismo de Variantes e Prioridade', (t) => {
  const f2024 = resolveTeamLogo('FERRARI', 2024, { variantPreference: 'primary_official' });
  assert.equal(f2024.status, 'FOUND');
  assert.equal(f2024.selectedVariant, 'primary_official');
});

test('12. Utilitários Auxiliares de Consulta', (t) => {
  const bounds = getTeamHistoricalBounds('FERRARI');
  assert.ok(bounds);
  assert.equal(bounds.minSeason, 1950);
  assert.equal(bounds.maxSeason, 2026);

  const allTeams = getAllCatalogedTeamIds();
  assert.ok(allTeams.length >= 30);
  assert.ok(allTeams.includes('FERRARI'));
  assert.ok(allTeams.includes('WILLIAMS'));
  assert.ok(allTeams.includes('MCLAREN'));
});


// ============================================================================
// OP-08.06B-T1: VALIDAÇÕES ESPECÍFICAS DOS OITO REAPONTAMENTOS TIER 1
// ============================================================================

test('13. Kick Sauber: 2024-2025 resolve para kicksauber.svg e limites temporais', (t) => {
  const ks2024 = resolveTeamLogo('KICK_SAUBER', 2024);
  assert.equal(ks2024.status, 'FOUND');
  assert.equal(ks2024.assetPath, '/teams/kicksauber.svg');
  assert.equal(ks2024.selectedEntry?.logo_id, 'KICK-2024');

  const ks2025 = resolveTeamLogo('KICK_SAUBER', 2025);
  assert.equal(ks2025.status, 'FOUND');
  assert.equal(ks2025.assetPath, '/teams/kicksauber.svg');

  // Fora do intervalo (2023 é Alfa Romeo / pós 2025 é Audi)
  const ks2023 = resolveTeamLogo('KICK_SAUBER', 2023);
  assert.equal(ks2023.status, 'BEFORE_ORIGIN');
  assert.equal(ks2023.assetPath, null);

  const ks2026 = resolveTeamLogo('KICK_SAUBER', 2026);
  assert.equal(ks2026.status, 'AFTER_DECEASE');
  assert.equal(ks2026.assetPath, null);
});

test('14. Red Bull Racing: Segmentação 2005-2021 (clássica) vs 2022-2026 (Oracle)', (t) => {
  // Clássica sem Oracle
  const rbr2005 = resolveTeamLogo('RED_BULL_RACING', 2005);
  assert.equal(rbr2005.status, 'FOUND');
  assert.equal(rbr2005.assetPath, '/teams/red_bull_racing_classic.svg');
  assert.ok(!rbr2005.assetPath?.includes('oracle'));

  const rbr2010 = resolveTeamLogo('RED_BULL_RACING', 2010);
  assert.equal(rbr2010.status, 'FOUND');
  assert.equal(rbr2010.assetPath, '/teams/red_bull_racing_classic.svg');

  const rbr2021 = resolveTeamLogo('RED_BULL_RACING', 2021);
  assert.equal(rbr2021.status, 'FOUND');
  assert.equal(rbr2021.assetPath, '/teams/red_bull_racing_classic.svg');
  assert.equal(rbr2021.selectedEntry?.logo_id, 'RBR-2005');

  // Contemporânea com Oracle
  const rbr2022 = resolveTeamLogo('RED_BULL_RACING', 2022);
  assert.equal(rbr2022.status, 'FOUND');
  assert.equal(rbr2022.assetPath, '/teams/oracle_red_bull_racing.svg');
  assert.equal(rbr2022.selectedEntry?.logo_id, 'RBR-2022');

  const rbr2024 = resolveTeamLogo('RED_BULL_RACING', 2024);
  assert.equal(rbr2024.status, 'FOUND');
  assert.equal(rbr2024.assetPath, '/teams/oracle_red_bull_racing.svg');

  const rbr2026 = resolveTeamLogo('RED_BULL_RACING', 2026);
  assert.equal(rbr2026.status, 'FOUND');
  assert.equal(rbr2026.assetPath, '/teams/oracle_red_bull_racing.svg');
});

test('15. Lotus: Team Lotus Chapman (1958-1994) vs Lotus Enstone (2012-2015)', (t) => {
  // Colin Chapman
  const cl1958 = resolveTeamLogo('LOTUS_CLASSIC', 1958);
  assert.equal(cl1958.status, 'FOUND');
  assert.equal(cl1958.assetPath, '/teams/teamlotus.svg');
  assert.equal(cl1958.selectedEntry?.logo_id, 'LOT-1958');

  const cl1972 = resolveTeamLogo('LOTUS_CLASSIC', 1972);
  assert.equal(cl1972.status, 'FOUND');
  assert.equal(cl1972.assetPath, '/teams/teamlotus.svg');

  const cl1994 = resolveTeamLogo('LOTUS_CLASSIC', 1994);
  assert.equal(cl1994.status, 'FOUND');
  assert.equal(cl1994.assetPath, '/teams/teamlotus.svg');

  // Enstone
  const en2012 = resolveTeamLogo('LOTUS_ENSTONE', 2012);
  assert.equal(en2012.status, 'FOUND');
  assert.equal(en2012.assetPath, '/teams/lotusf1.svg');
  assert.equal(en2012.selectedEntry?.logo_id, 'LOT-2012');

  const en2015 = resolveTeamLogo('LOTUS_ENSTONE', 2015);
  assert.equal(en2015.status, 'FOUND');
  assert.equal(en2015.assetPath, '/teams/lotusf1.svg');

  assert.notEqual(cl1972.assetPath, en2012.assetPath);
});

test('16. Midland 2006 e Spyker 2007: Isolamento rigoroso de identidades', (t) => {
  const mid2006 = resolveTeamLogo('MIDLAND', 2006);
  assert.equal(mid2006.status, 'FOUND');
  assert.equal(mid2006.assetPath, '/teams/mf1_racing.svg');
  assert.equal(mid2006.selectedEntry?.logo_id, 'MID-2006');

  const spy2007 = resolveTeamLogo('SPYKER', 2007);
  assert.equal(spy2007.status, 'FOUND');
  assert.equal(spy2007.assetPath, '/teams/spyker_f1.svg');
  assert.equal(spy2007.selectedEntry?.logo_id, 'SPY-2007');

  assert.notEqual(mid2006.assetPath, spy2007.assetPath);

  // Não ocorre substituição entre anos
  assert.equal(resolveTeamLogo('MIDLAND', 2007).status, 'AFTER_DECEASE');
  assert.equal(resolveTeamLogo('SPYKER', 2006).status, 'BEFORE_ORIGIN');
});

test('17. Stewart Grand Prix: Segmentação 1997 vs 1998-1999', (t) => {
  const stw1997 = resolveTeamLogo('STEWART', 1997);
  assert.equal(stw1997.status, 'FOUND');
  assert.equal(stw1997.assetPath, '/teams/stewart_1997.svg');
  assert.equal(stw1997.selectedEntry?.logo_id, 'STW-1997');

  const stw1998 = resolveTeamLogo('STEWART', 1998);
  assert.equal(stw1998.status, 'FOUND');
  assert.equal(stw1998.assetPath, '/teams/stewart_1998.svg');
  assert.equal(stw1998.selectedEntry?.logo_id, 'STW-1998');

  const stw1999 = resolveTeamLogo('STEWART', 1999);
  assert.equal(stw1999.status, 'FOUND');
  assert.equal(stw1999.assetPath, '/teams/stewart_1998.svg');

  assert.notEqual(stw1997.assetPath, stw1998.assetPath);
});

test('18. Arrows / Footwork: 1978-1990 e 1997-2002 válidos; Lacuna Footwork 1991-1996 protegida', (t) => {
  // Fase Arrows 1
  const arr1978 = resolveTeamLogo('ARROWS_FOOTWORK', 1978);
  assert.equal(arr1978.status, 'FOUND');
  assert.equal(arr1978.assetPath, '/teams/arrows_classic.svg');

  const arr1990 = resolveTeamLogo('ARROWS_FOOTWORK', 1990);
  assert.equal(arr1990.status, 'FOUND');
  assert.equal(arr1990.assetPath, '/teams/arrows_classic.svg');

  // Fase Footwork (1991-1996) -> HISTORICAL_GAP sem fallback anacrônico
  const arr1991 = resolveTeamLogo('ARROWS_FOOTWORK', 1991);
  assert.equal(arr1991.status, 'HISTORICAL_GAP');
  assert.equal(arr1991.matched, false);
  assert.equal(arr1991.assetPath, null);

  const arr1994 = resolveTeamLogo('ARROWS_FOOTWORK', 1994);
  assert.equal(arr1994.status, 'HISTORICAL_GAP');
  assert.equal(arr1994.matched, false);
  assert.equal(arr1994.assetPath, null);

  const arr1996 = resolveTeamLogo('ARROWS_FOOTWORK', 1996);
  assert.equal(arr1996.status, 'HISTORICAL_GAP');
  assert.equal(arr1996.matched, false);
  assert.equal(arr1996.assetPath, null);

  // Fase Arrows 2
  const arr1997 = resolveTeamLogo('ARROWS_FOOTWORK', 1997);
  assert.equal(arr1997.status, 'FOUND');
  assert.equal(arr1997.assetPath, '/teams/arrows_classic.svg');

  const arr2002 = resolveTeamLogo('ARROWS_FOOTWORK', 2002);
  assert.equal(arr2002.status, 'FOUND');
  assert.equal(arr2002.assetPath, '/teams/arrows_classic.svg');
});

test('19. OP-08.06D2: Homologação dos Dez Ativos Históricos Promovidos (T2, T3 e T4)', (t) => {
  // Ferrari: 1950-1964 (PNG histórico), 1965 (ferrari_1950.svg), 2004 (clássico), 2024 (moderno)
  const f1950 = resolveTeamLogo('FERRARI', 1950);
  assert.equal(f1950.status, 'FOUND');
  assert.equal(f1950.assetPath, '/teams/historical/1950_ferrari.png');
  assert.equal(f1950.selectedEntry?.logo_id, 'FER-1950');

  const f1964 = resolveTeamLogo('FERRARI', 1964);
  assert.equal(f1964.status, 'FOUND');
  assert.equal(f1964.assetPath, '/teams/historical/1950_ferrari.png');
  assert.equal(f1964.selectedEntry?.logo_id, 'FER-1950');

  const f1965 = resolveTeamLogo('FERRARI', 1965);
  assert.equal(f1965.status, 'FOUND');
  assert.equal(f1965.assetPath, '/teams/ferrari_1950.svg');
  assert.equal(f1965.selectedEntry?.logo_id, 'FER-1965');

  const f2004 = resolveTeamLogo('FERRARI', 2004);
  assert.equal(f2004.status, 'FOUND');
  assert.equal(f2004.assetPath, '/teams/ferrari_classic.svg');
  assert.equal(f2004.selectedEntry?.logo_id, 'FER-1997');

  const f2024 = resolveTeamLogo('FERRARI', 2024);
  assert.equal(f2024.status, 'FOUND');
  assert.equal(f2024.assetPath, '/teams/ferrari_modern.svg');
  assert.equal(f2024.selectedEntry?.logo_id, 'FER-2020');

  // McLaren: 1974 (Kiwi), 1988 (Marlboro preservado), 2008 (Speedmark), 2024 (Papaya)
  const m1974 = resolveTeamLogo('MCLAREN', 1974);
  assert.equal(m1974.status, 'FOUND');
  assert.equal(m1974.assetPath, '/teams/mclaren_kiwi.svg');
  assert.equal(m1974.selectedEntry?.logo_id, 'MCL-1967');

  const m1988 = resolveTeamLogo('MCLAREN', 1988);
  assert.equal(m1988.status, 'FOUND');
  assert.equal(m1988.assetPath, '/teams/mclaren_classic.svg');
  assert.equal(m1988.selectedEntry?.logo_id, 'MCL-1981');

  const m2008 = resolveTeamLogo('MCLAREN', 2008);
  assert.equal(m2008.status, 'FOUND');
  assert.equal(m2008.assetPath, '/teams/mclaren_speedmark.svg');
  assert.equal(m2008.selectedEntry?.logo_id, 'MCL-1997');

  const m2024 = resolveTeamLogo('MCLAREN', 2024);
  assert.equal(m2024.status, 'FOUND');
  assert.equal(m2024.assetPath, '/teams/mclaren_papaya.svg');
  assert.equal(m2024.selectedEntry?.logo_id, 'MCL-2017');

  // Mercedes: 1954-1955 (Mercedes-Benz clássico) vs 2014 (AMG moderna) e ausência em 1953/1956
  const merc1954 = resolveTeamLogo('MERCEDES_CLASSIC', 1954);
  assert.equal(merc1954.status, 'FOUND');
  assert.equal(merc1954.assetPath, '/teams/historical/1954_mercedes.png');
  assert.equal(merc1954.selectedEntry?.logo_id, 'MER-1954');
  assert.equal(merc1954.selectedEntry?.rights_class, 'Classe B');
  assert.equal(merc1954.selectedEntry?.verification_status, 'EM_REVISAO');
  assert.equal(merc1954.selectedEntry?.fallback_allowed, false);

  const merc1955 = resolveTeamLogo('MERCEDES_CLASSIC', 1955);
  assert.equal(merc1955.status, 'FOUND');
  assert.equal(merc1955.assetPath, '/teams/historical/1954_mercedes.png');
  assert.equal(merc1955.selectedEntry?.logo_id, 'MER-1954');

  const merc1953 = resolveTeamLogo('MERCEDES_CLASSIC', 1953);
  assert.equal(merc1953.status, 'BEFORE_ORIGIN');
  assert.equal(merc1953.assetPath, null);

  const merc1956 = resolveTeamLogo('MERCEDES_CLASSIC', 1956);
  assert.equal(merc1956.status, 'AFTER_DECEASE');
  assert.equal(merc1956.assetPath, null);

  const merc2010 = resolveTeamLogo('MERCEDES_MODERN', 2010);
  assert.equal(merc2010.status, 'FOUND');
  assert.equal(merc2010.assetPath, '/teams/historical/2010_mercedes.png');
  assert.equal(merc2010.selectedEntry?.logo_id, 'MER-2010');
  assert.equal(merc2010.selectedEntry?.rights_class, 'Classe B');
  assert.equal(merc2010.selectedEntry?.verification_status, 'EM_REVISAO');
  assert.equal(merc2010.selectedEntry?.fallback_allowed, false);

  const merc2011 = resolveTeamLogo('MERCEDES_MODERN', 2011);
  assert.equal(merc2011.status, 'FOUND');
  assert.equal(merc2011.assetPath, '/teams/historical/2010_mercedes.png');
  assert.equal(merc2011.selectedEntry?.logo_id, 'MER-2010');

  const merc2012 = resolveTeamLogo('MERCEDES_MODERN', 2012);
  assert.equal(merc2012.status, 'FOUND');
  assert.equal(merc2012.assetPath, '/teams/historical/2012_mercedes.png');
  assert.equal(merc2012.selectedEntry?.logo_id, 'MER-2012');
  assert.equal(merc2012.selectedEntry?.rights_class, 'Classe B');
  assert.equal(merc2012.selectedEntry?.verification_status, 'EM_REVISAO');
  assert.equal(merc2012.selectedEntry?.fallback_allowed, false);

  const merc2014 = resolveTeamLogo('MERCEDES_MODERN', 2014);
  assert.equal(merc2014.status, 'FOUND');
  assert.equal(merc2014.assetPath, '/teams/historical/2012_mercedes.png');
  assert.equal(merc2014.selectedEntry?.logo_id, 'MER-2012');

  const merc2019 = resolveTeamLogo('MERCEDES_MODERN', 2019);
  assert.equal(merc2019.status, 'FOUND');
  assert.equal(merc2019.assetPath, '/teams/historical/2012_mercedes.png');

  const merc2020 = resolveTeamLogo('MERCEDES_MODERN', 2020);
  assert.equal(merc2020.status, 'FOUND');
  assert.equal(merc2020.assetPath, '/teams/historical/2020_2025_mercedes.png');
  assert.equal(merc2020.selectedEntry?.logo_id, 'MER-2020');
  assert.equal(merc2020.selectedEntry?.rights_class, 'Classe B');
  assert.equal(merc2020.selectedEntry?.verification_status, 'EM_REVISAO');
  assert.equal(merc2020.selectedEntry?.fallback_allowed, false);

  const merc2024 = resolveTeamLogo('MERCEDES_MODERN', 2024);
  assert.equal(merc2024.status, 'FOUND');
  assert.equal(merc2024.assetPath, '/teams/historical/2020_2025_mercedes.png');

  const merc2026 = resolveTeamLogo('MERCEDES_MODERN', 2026);
  assert.equal(merc2026.status, 'FOUND');
  assert.equal(merc2026.assetPath, '/teams/historical/2026_mercedes.png');
  assert.equal(merc2026.selectedEntry?.logo_id, 'MER-2026');
  assert.equal(merc2026.selectedEntry?.rights_class, 'Classe B');
  assert.equal(merc2026.selectedEntry?.verification_status, 'EM_REVISAO');
  assert.equal(merc2026.selectedEntry?.fallback_allowed, false);

  assert.notEqual(merc1954.assetPath, merc2014.assetPath);
  assert.notEqual(merc2010.assetPath, merc2012.assetPath);
  assert.notEqual(merc2019.assetPath, merc2020.assetPath);
  assert.notEqual(merc2024.assetPath, merc2026.assetPath);

  const brawn2009 = resolveTeamLogo('BRAWN', 2009);
  assert.equal(brawn2009.status, 'FOUND');
  assert.equal(brawn2009.assetPath, '/teams/brawn.svg');

  // Alfa Romeo: 1950-1951 com PNG histórico
  const alfa1950 = resolveTeamLogo('ALFA_ROMEO_WORKS1', 1950);
  assert.equal(alfa1950.status, 'FOUND');
  assert.equal(alfa1950.assetPath, '/teams/historical/1950_alfa_romeo.png');
  assert.equal(alfa1950.selectedVariant, 'secondary_sports');
  assert.equal(alfa1950.selectedEntry?.logo_id, 'ALF-1950');

  const alfa1951 = resolveTeamLogo('ALFA_ROMEO_WORKS1', 1951);
  assert.equal(alfa1951.status, 'FOUND');
  assert.equal(alfa1951.assetPath, '/teams/historical/1950_alfa_romeo.png');
  assert.equal(alfa1951.selectedEntry?.logo_id, 'ALF-1950');

  // Alpine: 2021 a 2026 unificado
  const alp2021 = resolveTeamLogo('ALPINE', 2021);
  assert.equal(alp2021.status, 'FOUND');
  assert.equal(alp2021.assetPath, '/teams/alpine_2021.svg');
  assert.equal(alp2021.selectedEntry?.logo_id, 'ALP-2021');

  // Audi: 2026 em diante
  const audi2026 = resolveTeamLogo('AUDI_WORKS', 2026);
  assert.equal(audi2026.status, 'FOUND');
  assert.equal(audi2026.assetPath, '/teams/audi_2026.svg');
  assert.equal(audi2026.selectedEntry?.logo_id, 'AUDI-2026');

  // Gordini: preserva quarentena em GOR-1950 (1950-1951) e aponta para o arquivo corrigido; 1952-1956 usa GOR-1952
  const gor = resolveTeamLogo('GORDINI', 1950);
  assert.equal(gor.status, 'QUARANTINED_OR_INVALID');
  const gorAllowed = resolveTeamLogo('GORDINI', 1950, { allowQuarantined: true });
  assert.equal(gorAllowed.status, 'FOUND');
  assert.equal(gorAllowed.assetPath, '/teams/gordini.svg');
  assert.equal(gorAllowed.selectedEntry?.logo_id, 'GOR-1950');

  // Talbot-Lago: 1950-1951 regularizado com criação própria autorizada (Classe A / VERIFICADO).
  for (const season of [1950, 1951]) {
    const talbot = resolveTeamLogo('TALBOT_LAGO', season);
    assert.equal(talbot.status, 'FOUND');
    assert.equal(talbot.matched, true);
    assert.equal(talbot.assetPath, '/teams/historical/1950_talbot_lago.png');
    assert.equal(talbot.selectedEntry?.logo_id, 'TAL-1950-HIST');
    assert.equal(talbot.rightsStatus.rightsClass, 'Classe A');
    assert.equal(talbot.rightsStatus.verificationStatus, 'VERIFICADO');
  }
  const tal1952 = resolveTeamLogo('TALBOT_LAGO', 1952);
  assert.equal(tal1952.status, 'AFTER_DECEASE');
  assert.equal(tal1952.assetPath, null);

  // Veritas: 1951-1953 com PNG aprovado e ausência em 1950 e 1954
  assert.equal(mapNameToTeamId('Veritas'), 'VERITAS');
  for (const season of [1951, 1952, 1953]) {
    const ver = resolveTeamLogo('VERITAS', season);
    assert.equal(ver.status, 'FOUND');
    assert.equal(ver.matched, true);
    assert.equal(ver.assetPath, '/teams/historical/1951_veritas.png');
    assert.equal(ver.selectedEntry?.logo_id, 'VER-1951');
    assert.notEqual(ver.rightsStatus.rightsClass, 'Classe A');
    assert.notEqual(ver.rightsStatus.verificationStatus, 'VERIFICADO');
  }
  const ver1950 = resolveTeamLogo('VERITAS', 1950);
  assert.equal(ver1950.status, 'BEFORE_ORIGIN');
  assert.equal(ver1950.assetPath, null);
  const ver1954 = resolveTeamLogo('VERITAS', 1954);
  assert.equal(ver1954.status, 'AFTER_DECEASE');
  assert.equal(ver1954.assetPath, null);

  // OSCA: 1951-1958 com PNG aprovado; 1950 BEFORE_ORIGIN; 1959 AFTER_DECEASE; preservação de Cooper-OSCA e De Tomaso-Osca
  assert.equal(mapNameToTeamId('OSCA'), 'OSCA');
  assert.equal(mapNameToTeamId('Cooper-OSCA', 1959), 'COOPER');
  assert.equal(mapNameToTeamId('De Tomaso-Osca', 1961), null);
  for (const season of [1951, 1952, 1953, 1954, 1955, 1956, 1957, 1958]) {
    const osca = resolveTeamLogo('OSCA', season);
    assert.equal(osca.status, 'FOUND');
    assert.equal(osca.matched, true);
    assert.equal(osca.assetPath, '/teams/historical/1951_osca.png');
    assert.equal(osca.selectedEntry?.logo_id, 'OSC-1951');
    assert.equal(osca.rightsStatus.rightsClass, 'Classe B');
    assert.equal(osca.rightsStatus.verificationStatus, 'EM_REVISAO');
  }
  const osca1950 = resolveTeamLogo('OSCA', 1950);
  assert.equal(osca1950.status, 'BEFORE_ORIGIN');
  assert.equal(osca1950.assetPath, null);
  const osca1959 = resolveTeamLogo('OSCA', 1959);
  assert.equal(osca1959.status, 'AFTER_DECEASE');
  assert.equal(osca1959.assetPath, null);

  // BRM: 1951-1953 com PNG histórico; 1954-1977 e BRM-Ford 1969 preservados no SVG; fallback de assets.ts consistente
  for (const season of [1951, 1952, 1953]) {
    const brm = resolveTeamLogo('BRM', season);
    assert.equal(brm.status, 'FOUND');
    assert.equal(brm.assetPath, '/teams/historical/1951_brm.png');
    assert.equal(brm.selectedEntry?.logo_id, 'BRM-1951');
    assert.equal(teamLogo('BRM', season)?.url, '/teams/historical/1951_brm.png');
    assert.equal(teamLogo('British Racing Motors', season)?.url, '/teams/historical/1951_brm.png');
  }
  for (const season of [1954, 1956, 1962, 1977]) {
    const brmLater = resolveTeamLogo('BRM', season);
    assert.equal(brmLater.status, 'FOUND');
    assert.equal(brmLater.assetPath, '/classic/brm.svg');
    assert.equal(brmLater.selectedEntry?.logo_id, 'BRM-1954');
    assert.equal(teamLogo('BRM', season)?.url, '/classic/brm.svg');
  }
  assert.equal(teamLogo('BRM-Ford', 1969)?.url, '/classic/brm.svg');

  // HWM: 1951-1954 com PNG histórico; 1950 BEFORE_ORIGIN e 1955 AFTER_DECEASE
  assert.equal(mapNameToTeamId('HWM'), 'HWM');
  for (const season of [1951, 1952, 1953, 1954]) {
    const hwm = resolveTeamLogo('HWM', season);
    assert.equal(hwm.status, 'FOUND');
    assert.equal(hwm.matched, true);
    assert.equal(hwm.assetPath, '/teams/historical/1951_hwm.png');
    assert.equal(hwm.selectedEntry?.logo_id, 'HWM-1951');
    assert.equal(hwm.rightsStatus.rightsClass, 'Classe B');
    assert.equal(hwm.rightsStatus.verificationStatus, 'EM_REVISAO');
    assert.equal(teamLogo('HWM', season)?.url, '/teams/historical/1951_hwm.png');
  }
  const hwm1950 = resolveTeamLogo('HWM', 1950);
  assert.equal(hwm1950.status, 'BEFORE_ORIGIN');
  assert.equal(hwm1950.assetPath, null);
  const hwm1955 = resolveTeamLogo('HWM', 1955);
  assert.equal(hwm1955.status, 'AFTER_DECEASE');
  assert.equal(hwm1955.assetPath, null);

  // SIMCA: 1950-1951 preserva SIMCA_GORDINI; 1952-1953 usa 1952_simca.png (Classe B / EM_REVISAO); 1954-1958 sem associação
  assert.equal(mapNameToTeamId('Simca', 1950), 'SIMCA_GORDINI');
  assert.equal(mapNameToTeamId('Simca', 1951), 'SIMCA_GORDINI');
  assert.equal(mapNameToTeamId('Simca', 1952), 'SIMCA');
  assert.equal(mapNameToTeamId('Simca', 1953), 'SIMCA');
  assert.equal(mapNameToTeamId('Simca'), 'SIMCA');

  for (const season of [1950, 1951]) {
    const sg = resolveTeamLogo('SIMCA_GORDINI', season);
    assert.equal(sg.status, 'FOUND');
    assert.equal(sg.assetPath, '/teams/historical/1950_simca_gordini.png');
    assert.equal(sg.selectedEntry?.logo_id, 'SG-1950-HIST');
    assert.equal(teamLogo('Simca', season)?.url, '/teams/historical/1950_simca_gordini.png');
  }

  const simca1951 = resolveTeamLogo('SIMCA', 1951);
  assert.equal(simca1951.status, 'BEFORE_ORIGIN');
  assert.equal(simca1951.assetPath, null);

  for (const season of [1952, 1953]) {
    const simca = resolveTeamLogo('SIMCA', season);
    assert.equal(simca.status, 'FOUND');
    assert.equal(simca.matched, true);
    assert.equal(simca.assetPath, '/teams/historical/1952_simca.png');
    assert.equal(simca.selectedEntry?.logo_id, 'SIMCA-1952');
    assert.equal(simca.rightsStatus.rightsClass, 'Classe B');
    assert.equal(simca.rightsStatus.verificationStatus, 'EM_REVISAO');
    assert.equal(simca.selectedEntry?.fallback_allowed, false);
    assert.equal(teamLogo('Simca', season)?.url, '/teams/historical/1952_simca.png');
  }

  for (const season of [1954, 1955, 1956, 1957, 1958]) {
    const simcaAfter = resolveTeamLogo('SIMCA', season);
    assert.equal(simcaAfter.status, 'AFTER_DECEASE');
    assert.equal(simcaAfter.assetPath, null);
  }

  // BMW_HISTORIC: 1952 (1952_bmw.png) e 1953 (1953_bmw.png), ambos Classe B / EM_REVISAO; sem fallback sintético sem temporada; preservação de BMW_SAUBER e EMW 1953
  assert.equal(mapNameToTeamId('BMW', 1952), 'BMW_HISTORIC');
  assert.equal(mapNameToTeamId('BMW', 1953), 'BMW_HISTORIC');
  assert.equal(mapNameToTeamId('BMW Sauber', 2006), 'BMW_SAUBER');
  assert.equal(mapNameToTeamId('BMW'), 'BMW_SAUBER');

  const bmw1951 = resolveTeamLogo('BMW_HISTORIC', 1951);
  assert.equal(bmw1951.status, 'BEFORE_ORIGIN');
  assert.equal(bmw1951.assetPath, null);

  const bmw1952 = resolveTeamLogo('BMW_HISTORIC', 1952);
  assert.equal(bmw1952.status, 'FOUND');
  assert.equal(bmw1952.matched, true);
  assert.equal(bmw1952.assetPath, '/teams/historical/1952_bmw.png');
  assert.equal(bmw1952.selectedEntry?.logo_id, 'BMW-1952');
  assert.equal(bmw1952.rightsStatus.rightsClass, 'Classe B');
  assert.equal(bmw1952.rightsStatus.verificationStatus, 'EM_REVISAO');
  assert.equal(bmw1952.selectedEntry?.fallback_allowed, false);
  assert.equal(teamLogo('BMW', 1952)?.url, '/teams/historical/1952_bmw.png');

  const bmw1953 = resolveTeamLogo('BMW_HISTORIC', 1953);
  assert.equal(bmw1953.status, 'FOUND');
  assert.equal(bmw1953.matched, true);
  assert.equal(bmw1953.assetPath, '/teams/historical/1953_bmw.png');
  assert.equal(bmw1953.selectedEntry?.logo_id, 'BMW-1953');
  assert.equal(bmw1953.rightsStatus.rightsClass, 'Classe B');
  assert.equal(bmw1953.rightsStatus.verificationStatus, 'EM_REVISAO');
  assert.equal(bmw1953.selectedEntry?.fallback_allowed, false);
  assert.equal(teamLogo('BMW', 1953)?.url, '/teams/historical/1953_bmw.png');
  assert.equal(TEAM_SEASON_LOGOS['BMW'][1953]?.url, '/teams/historical/1953_bmw.png');

  const bmw1954 = resolveTeamLogo('BMW_HISTORIC', 1954);
  assert.equal(bmw1954.status, 'AFTER_DECEASE');
  assert.equal(bmw1954.assetPath, null);
  assert.equal(teamLogo('BMW', 1954), null);
  assert.equal(teamLogo('BMW'), null);

  for (const s of [2006, 2007, 2008, 2009]) {
    const bmwSauber = resolveTeamLogo('BMW_SAUBER', s);
    assert.equal(bmwSauber.status, 'FOUND');
    assert.equal(bmwSauber.assetPath, '/teams/bmw_sauber.svg');
  }
  assert.equal(teamLogo('EMW', 1953)?.url, '/teams/historical/1953_emw.png');

  // AFM: exclusivamente 1952-1953 (Classe B / EM_REVISAO) e fallback legado preservado
  assert.equal(mapNameToTeamId('AFM', 1952), 'AFM');
  assert.equal(mapNameToTeamId('Alex von Falkenhausen Motorenbau', 1953), 'AFM');

  const afm1951 = resolveTeamLogo('AFM', 1951);
  assert.equal(afm1951.status, 'BEFORE_ORIGIN');
  assert.equal(afm1951.assetPath, null);

  for (const season of [1952, 1953]) {
    const afm = resolveTeamLogo('AFM', season);
    assert.equal(afm.status, 'FOUND');
    assert.equal(afm.matched, true);
    assert.equal(afm.assetPath, '/teams/historical/1952_afm.png');
    assert.equal(afm.selectedEntry?.logo_id, 'AFM-1952');
    assert.equal(afm.rightsStatus.rightsClass, 'Classe B');
    assert.equal(afm.rightsStatus.verificationStatus, 'EM_REVISAO');
    assert.equal(afm.selectedEntry?.fallback_allowed, false);
    assert.equal(teamLogo('AFM', season)?.url, '/teams/historical/1952_afm.png');
  }

  const afm1954 = resolveTeamLogo('AFM', 1954);
  assert.equal(afm1954.status, 'AFTER_DECEASE');
  assert.equal(afm1954.assetPath, null);

  assert.equal(teamLogo('AFM')?.url, '/teams/afm.svg');

  // Frazer Nash: exclusivamente 1952 (Classe B / EM_REVISAO) e fallback legado preservado
  assert.equal(mapNameToTeamId('Frazer Nash', 1952), 'FRAZER_NASH');
  assert.equal(mapNameToTeamId('frazer-nash', 1952), 'FRAZER_NASH');

  const fn1951 = resolveTeamLogo('FRAZER_NASH', 1951);
  assert.equal(fn1951.status, 'BEFORE_ORIGIN');
  assert.equal(fn1951.assetPath, null);

  const fn1952 = resolveTeamLogo('FRAZER_NASH', 1952);
  assert.equal(fn1952.status, 'FOUND');
  assert.equal(fn1952.matched, true);
  assert.equal(fn1952.assetPath, '/teams/historical/1952_frazer_nash.png');
  assert.equal(fn1952.selectedEntry?.logo_id, 'FRAZER-NASH-1952');
  assert.equal(fn1952.rightsStatus.rightsClass, 'Classe B');
  assert.equal(fn1952.rightsStatus.verificationStatus, 'EM_REVISAO');
  assert.equal(fn1952.selectedEntry?.fallback_allowed, false);
  assert.equal(teamLogo('Frazer Nash', 1952)?.url, '/teams/historical/1952_frazer_nash.png');

  const fn1953 = resolveTeamLogo('FRAZER_NASH', 1953);
  assert.equal(fn1953.status, 'AFTER_DECEASE');
  assert.equal(fn1953.assetPath, null);

  assert.equal(teamLogo('Frazer Nash')?.url, '/teams/frazer_nash.svg');

  // Connaught: segmentação 1952-1954 (PNG histórico Classe B/EM_REVISAO) vs 1955-1959 (SVG Classe A/VERIFICADO)
  assert.equal(mapNameToTeamId('Connaught', 1952), 'CONNAUGHT');
  assert.equal(mapNameToTeamId('Connaught Engineering', 1955), 'CONNAUGHT');

  const con1951 = resolveTeamLogo('CONNAUGHT', 1951);
  assert.equal(con1951.status, 'BEFORE_ORIGIN');
  assert.equal(con1951.assetPath, null);

  for (const season of [1952, 1953, 1954]) {
    const con = resolveTeamLogo('CONNAUGHT', season);
    assert.equal(con.status, 'FOUND');
    assert.equal(con.matched, true);
    assert.equal(con.assetPath, '/teams/historical/1952_connaught.png');
    assert.equal(con.selectedEntry?.logo_id, 'CON-1952');
    assert.equal(con.rightsStatus.rightsClass, 'Classe B');
    assert.equal(con.rightsStatus.verificationStatus, 'EM_REVISAO');
    assert.equal(con.selectedEntry?.fallback_allowed, false);
    assert.equal(teamLogo('Connaught', season)?.url, '/teams/historical/1952_connaught.png');
  }

  for (const season of [1955, 1956, 1957, 1958, 1959]) {
    const con = resolveTeamLogo('CONNAUGHT', season);
    assert.equal(con.status, 'FOUND');
    assert.equal(con.matched, true);
    assert.equal(con.assetPath, '/teams/connaught.svg');
    assert.equal(con.selectedEntry?.logo_id, 'CON-1955');
    assert.equal(con.rightsStatus.rightsClass, 'Classe A');
    assert.equal(con.rightsStatus.verificationStatus, 'VERIFICADO');
    assert.equal(teamLogo('Connaught', season)?.url, '/teams/connaught.svg');
  }

  const con1960 = resolveTeamLogo('CONNAUGHT', 1960);
  assert.equal(con1960.status, 'AFTER_DECEASE');
  assert.equal(con1960.assetPath, null);

  assert.equal(teamLogo('Connaught')?.url, '/teams/connaught.svg');
});

test('20. Gordini 1952-1956 historical logo resolution and Simca-Gordini preservation', () => {
  assert.equal(mapNameToTeamId('Gordini', 1952), 'GORDINI');
  assert.equal(mapNameToTeamId('Equipe Gordini', 1956), 'GORDINI');
  assert.equal(mapNameToTeamId('Simca-Gordini', 1950), 'SIMCA_GORDINI');
  assert.equal(mapNameToTeamId('Simca-Gordini', 1951), 'SIMCA_GORDINI');

  for (const season of [1952, 1953, 1954, 1955, 1956]) {
    const res = resolveTeamLogo('GORDINI', season);
    assert.equal(res.status, 'FOUND');
    assert.equal(res.assetPath, '/teams/historical/1952_gordini.png');
    assert.equal(res.selectedEntry?.logo_id, 'GOR-1952');
    assert.equal(res.rightsStatus.rightsClass, 'Classe B');
    assert.equal(res.rightsStatus.verificationStatus, 'EM_REVISAO');
    assert.equal(res.selectedEntry?.fallback_allowed, false);
    assert.equal(teamLogo('Gordini', season)?.url, '/teams/historical/1952_gordini.png');
  }

  const gor1951 = resolveTeamLogo('GORDINI', 1951);
  assert.equal(gor1951.status, 'QUARANTINED_OR_INVALID');
  assert.equal(gor1951.assetPath, null);

  const gor1957 = resolveTeamLogo('GORDINI', 1957);
  assert.equal(gor1957.status, 'AFTER_DECEASE');
  assert.equal(gor1957.assetPath, null);
});

test('21. EMW 1953 historical logo resolution, no emw.svg fallback, and BMW/Gordini preservation', () => {
  assert.equal(mapNameToTeamId('EMW', 1953), 'EMW');
  assert.equal(mapNameToTeamId('Eisenacher Motorenwerk', 1953), 'EMW');

  const emw1953 = resolveTeamLogo('EMW', 1953);
  assert.equal(emw1953.status, 'FOUND');
  assert.equal(emw1953.assetPath, '/teams/historical/1953_emw.png');
  assert.equal(emw1953.selectedEntry?.logo_id, 'EMW-1953');
  assert.equal(emw1953.rightsStatus.rightsClass, 'Classe B');
  assert.equal(emw1953.rightsStatus.verificationStatus, 'EM_REVISAO');
  assert.equal(emw1953.selectedEntry?.fallback_allowed, false);
  assert.equal(teamLogo('EMW', 1953)?.url, '/teams/historical/1953_emw.png');
  assert.equal(teamLogo('Eisenacher Motorenwerk', 1953)?.url, '/teams/historical/1953_emw.png');

  // Sem fallback para emw.svg fora da temporada ou sem temporada
  assert.equal(resolveTeamLogo('EMW', 1952).status, 'BEFORE_ORIGIN');
  assert.equal(resolveTeamLogo('EMW', 1952).assetPath, null);
  assert.equal(teamLogo('EMW', 1952), null);
  assert.equal(resolveTeamLogo('EMW', 1954).status, 'AFTER_DECEASE');
  assert.equal(resolveTeamLogo('EMW', 1954).assetPath, null);
  assert.equal(teamLogo('EMW', 1954), null);
  assert.equal(teamLogo('EMW'), null);

  // BMW 1953 sem associação indevida com EMW; BMW-Sauber sem conflito
  assert.notEqual(mapNameToTeamId('BMW', 1953), 'EMW');
  assert.equal(mapNameToTeamId('BMW Sauber', 2006), 'BMW_SAUBER');
  assert.equal(resolveTeamLogo('BMW_SAUBER', 2006).assetPath, '/teams/bmw_sauber.svg');

  // GOR-1950 continua em quarentena; GOR-1952 e Simca-Gordini preservadas
  assert.equal(resolveTeamLogo('GORDINI', 1950).status, 'QUARANTINED_OR_INVALID');
  assert.equal(resolveTeamLogo('GORDINI', 1952).assetPath, '/teams/historical/1952_gordini.png');
  assert.equal(mapNameToTeamId('Simca-Gordini', 1950), 'SIMCA_GORDINI');
  assert.equal(resolveTeamLogo('SIMCA_GORDINI', 1950).assetPath, '/teams/historical/1950_simca_gordini.png');
});

test('22. Lancia 1954-1955 historical logo resolution, no lancia.svg fallback, and team preservation', () => {
  assert.equal(mapNameToTeamId('Lancia', 1954), 'LANCIA');
  assert.equal(mapNameToTeamId('Scuderia Lancia', 1955), 'LANCIA');

  const lan1953 = resolveTeamLogo('LANCIA', 1953);
  assert.equal(lan1953.status, 'BEFORE_ORIGIN');
  assert.equal(lan1953.assetPath, null);
  assert.equal(teamLogo('Lancia', 1953), null);

  for (const season of [1954, 1955]) {
    const res = resolveTeamLogo('LANCIA', season);
    assert.equal(res.status, 'FOUND');
    assert.equal(res.assetPath, '/teams/historical/1954_lancia.png');
    assert.equal(res.selectedEntry?.logo_id, 'LAN-1954');
    assert.equal(res.rightsStatus.rightsClass, 'Classe B');
    assert.equal(res.rightsStatus.verificationStatus, 'EM_REVISAO');
    assert.equal(res.selectedEntry?.fallback_allowed, false);
    assert.equal(teamLogo('Lancia', season)?.url, '/teams/historical/1954_lancia.png');
    assert.equal(TEAM_SEASON_LOGOS['Lancia'][season]?.url, '/teams/historical/1954_lancia.png');
  }

  const lan1956 = resolveTeamLogo('LANCIA', 1956);
  assert.equal(lan1956.status, 'AFTER_DECEASE');
  assert.equal(lan1956.assetPath, null);
  assert.equal(teamLogo('Lancia', 1956), null);
  assert.equal(teamLogo('Lancia'), null);

  // Preservação de outras equipes
  assert.equal(teamLogo('BMW', 1953)?.url, '/teams/historical/1953_bmw.png');
  assert.equal(teamLogo('EMW', 1953)?.url, '/teams/historical/1953_emw.png');
  assert.equal(teamLogo('Gordini', 1954)?.url, '/teams/historical/1952_gordini.png');
});

test('23. Klenk 1954 historical logo resolution, no klenk.svg fallback, and team preservation', () => {
  assert.equal(mapNameToTeamId('Klenk', 1954), 'KLENK');
  assert.equal(mapNameToTeamId('Hans Klenk', 1954), 'KLENK');

  for (const season of [1952, 1953]) {
    const res = resolveTeamLogo('KLENK', season);
    assert.equal(res.status, 'BEFORE_ORIGIN');
    assert.equal(res.assetPath, null);
    assert.equal(teamLogo('Klenk', season), null);
  }

  const klenk1954 = resolveTeamLogo('KLENK', 1954);
  assert.equal(klenk1954.status, 'FOUND');
  assert.equal(klenk1954.assetPath, '/teams/historical/1954_klenk.png');
  assert.equal(klenk1954.selectedEntry?.logo_id, 'KLENK-1954');
  assert.equal(klenk1954.rightsStatus.rightsClass, 'Classe B');
  assert.equal(klenk1954.rightsStatus.verificationStatus, 'EM_REVISAO');
  assert.equal(klenk1954.selectedEntry?.fallback_allowed, false);
  assert.equal(teamLogo('Klenk', 1954)?.url, '/teams/historical/1954_klenk.png');
  assert.equal(TEAM_SEASON_LOGOS['Klenk'][1954]?.url, '/teams/historical/1954_klenk.png');

  const klenk1955 = resolveTeamLogo('KLENK', 1955);
  assert.equal(klenk1955.status, 'AFTER_DECEASE');
  assert.equal(klenk1955.assetPath, null);
  assert.equal(teamLogo('Klenk', 1955), null);
  assert.equal(teamLogo('Klenk'), null);

  // Preservação de outras equipes
  assert.equal(teamLogo('BMW', 1953)?.url, '/teams/historical/1953_bmw.png');
  assert.equal(teamLogo('EMW', 1953)?.url, '/teams/historical/1953_emw.png');
  assert.equal(teamLogo('Gordini', 1954)?.url, '/teams/historical/1952_gordini.png');
  assert.equal(teamLogo('Lancia', 1954)?.url, '/teams/historical/1954_lancia.png');
  assert.equal(teamLogo('Lancia', 1955)?.url, '/teams/historical/1954_lancia.png');
});

test('24. Vanwall 1954-1960 historical logo resolution, no vanwall.svg fallback, and team preservation', () => {
  assert.equal(mapNameToTeamId('Vanwall', 1954), 'VANWALL');
  assert.equal(mapNameToTeamId('Vanwall', 1958), 'VANWALL');

  const van1953 = resolveTeamLogo('VANWALL', 1953);
  assert.equal(van1953.status, 'BEFORE_ORIGIN');
  assert.equal(van1953.assetPath, null);
  assert.equal(teamLogo('Vanwall', 1953), null);

  for (const season of [1954, 1955, 1956, 1957, 1958, 1959, 1960]) {
    const res = resolveTeamLogo('VANWALL', season);
    assert.equal(res.status, 'FOUND');
    assert.equal(res.assetPath, '/teams/historical/1954_vanwall.png');
    assert.equal(res.selectedEntry?.logo_id, 'VAN-1954');
    assert.equal(res.rightsStatus.rightsClass, 'Classe B');
    assert.equal(res.rightsStatus.verificationStatus, 'EM_REVISAO');
    assert.equal(res.selectedEntry?.fallback_allowed, false);
    assert.equal(teamLogo('Vanwall', season)?.url, '/teams/historical/1954_vanwall.png');
    assert.equal(TEAM_SEASON_LOGOS['Vanwall'][season]?.url, '/teams/historical/1954_vanwall.png');
  }

  const van1961 = resolveTeamLogo('VANWALL', 1961);
  assert.equal(van1961.status, 'AFTER_DECEASE');
  assert.equal(van1961.assetPath, null);
  assert.equal(teamLogo('Vanwall', 1961), null);
  assert.equal(teamLogo('Vanwall'), null);

  // Preservação de outras equipes
  assert.equal(teamLogo('BMW', 1953)?.url, '/teams/historical/1953_bmw.png');
  assert.equal(teamLogo('EMW', 1953)?.url, '/teams/historical/1953_emw.png');
  assert.equal(teamLogo('Gordini', 1954)?.url, '/teams/historical/1952_gordini.png');
  assert.equal(teamLogo('Lancia', 1954)?.url, '/teams/historical/1954_lancia.png');
  assert.equal(teamLogo('Klenk', 1954)?.url, '/teams/historical/1954_klenk.png');
});
