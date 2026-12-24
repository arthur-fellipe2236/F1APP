import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { teamLogo, TEAM_SEASON_LOGOS } from '../src/lib/assets';
import { HISTORICAL_REGISTRY, mapNameToTeamId, resolveTeamLogo } from '../src/lib/team-resolver';

test('Mercedes historical logos resolve consistently across 1954-1955, 2010-2011, 2012-2019, and 2020-2027', () => {
  assert.equal(teamLogo('Mercedes', 1954)?.url, '/teams/historical/1954_mercedes.png');
  assert.equal(teamLogo('Mercedes-Benz', 1955)?.url, '/teams/historical/1954_mercedes.png');

  assert.equal(teamLogo('Mercedes', 2010)?.url, '/teams/historical/2010_mercedes.png');
  assert.equal(teamLogo('Mercedes GP Petronas F1 Team', 2011)?.url, '/teams/historical/2010_mercedes.png');

  for (let y = 2012; y <= 2019; y++) {
    assert.equal(teamLogo('Mercedes', y)?.url, '/teams/historical/2012_mercedes.png');
    assert.equal(teamLogo('Mercedes-AMG Petronas F1 Team', y)?.url, '/teams/historical/2012_mercedes.png');
  }

  for (let y = 2020; y <= 2027; y++) {
    assert.equal(teamLogo('Mercedes', y)?.url, '/teams/historical/2020_mercedes.png');
    assert.equal(teamLogo('Mercedes-AMG Petronas', y)?.url, '/teams/historical/2020_mercedes.png');
    assert.equal(teamLogo('Mercedes-AMG Petronas F1 Team', y)?.url, '/teams/historical/2020_mercedes.png');
    assert.equal(teamLogo('Mercedes-AMG PETRONAS Formula One Team', y)?.url, '/teams/historical/2020_mercedes.png');
  }

  // Redundant divergent keys removed from TEAM_SEASON_LOGOS
  assert.equal(TEAM_SEASON_LOGOS['Mercedes-AMG Petronas'], undefined);
  assert.equal(TEAM_SEASON_LOGOS['Mercedes-AMG Petronas F1 Team'], undefined);
});

test('MER-2020 manifest entry aligns with 2020-2027 and legacy SVGs are preserved', () => {
  const mer2020 = HISTORICAL_REGISTRY.find((e) => e.logo_id === 'MER-2020');
  assert.ok(mer2020, 'MER-2020 manifest entry must exist');
  assert.equal(mer2020.season_start, 2020);
  assert.equal(mer2020.season_end, 2027);
  assert.equal(mer2020.asset_path, '/teams/historical/2020_mercedes.png');

  const teamId2027 = mapNameToTeamId('Mercedes', 2027);
  assert.equal(teamId2027, 'MERCEDES_MODERN');
  const resolved2027 = resolveTeamLogo(teamId2027, 2027);
  assert.equal(resolved2027.assetPath, '/teams/historical/2020_mercedes.png');

  const publicDir = path.resolve(process.cwd(), 'public', 'teams');
  assert.ok(fs.existsSync(path.join(publicDir, 'mercedes_1954.svg')));
  assert.ok(fs.existsSync(path.join(publicDir, 'mercedes_amg_petronas.svg')));
});
