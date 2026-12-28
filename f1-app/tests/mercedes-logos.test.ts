import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { teamLogo, TEAM_SEASON_LOGOS } from '../src/lib/assets';
import { HISTORICAL_REGISTRY, mapNameToTeamId, resolveTeamLogo } from '../src/lib/team-resolver';

test('Mercedes historical logos resolve consistently across 1954-1955, 2010-2011, 2012-2019, 2020-2025, and 2026-2027', () => {
  assert.equal(teamLogo('Mercedes', 1954)?.url, '/teams/historical/1954_mercedes.png');
  assert.equal(teamLogo('Mercedes-Benz', 1955)?.url, '/teams/historical/1954_mercedes.png');

  assert.equal(teamLogo('Mercedes', 2010)?.url, '/teams/historical/2010_mercedes.png');
  assert.equal(teamLogo('Mercedes GP Petronas F1 Team', 2011)?.url, '/teams/historical/2010_mercedes.png');

  for (let y = 2012; y <= 2019; y++) {
    assert.equal(teamLogo('Mercedes', y)?.url, '/teams/historical/2012_mercedes.png');
    assert.equal(teamLogo('Mercedes-AMG Petronas F1 Team', y)?.url, '/teams/historical/2012_mercedes.png');
  }

  for (let y = 2020; y <= 2025; y++) {
    assert.equal(teamLogo('Mercedes', y)?.url, '/teams/historical/2020_2025_mercedes.png');
    assert.equal(teamLogo('Mercedes-AMG Petronas', y)?.url, '/teams/historical/2020_2025_mercedes.png');
    assert.equal(teamLogo('Mercedes-AMG Petronas F1 Team', y)?.url, '/teams/historical/2020_2025_mercedes.png');
    assert.equal(teamLogo('Mercedes-AMG PETRONAS Formula One Team', y)?.url, '/teams/historical/2020_2025_mercedes.png');
  }

  for (let y = 2026; y <= 2027; y++) {
    assert.equal(teamLogo('Mercedes', y)?.url, '/teams/historical/2026_mercedes.png');
    assert.equal(teamLogo('Mercedes-AMG Petronas', y)?.url, '/teams/historical/2026_mercedes.png');
    assert.equal(teamLogo('Mercedes-AMG Petronas F1 Team', y)?.url, '/teams/historical/2026_mercedes.png');
    assert.equal(teamLogo('Mercedes-AMG PETRONAS Formula One Team', y)?.url, '/teams/historical/2026_mercedes.png');
  }

  assert.equal(teamLogo('Mercedes')?.url, '/teams/mercedes_amg_petronas.svg');
  assert.notEqual(teamLogo('Mercedes', 2025)?.url, teamLogo('Mercedes', 2026)?.url);

  // Redundant divergent keys removed from TEAM_SEASON_LOGOS
  assert.equal(TEAM_SEASON_LOGOS['Mercedes-AMG Petronas'], undefined);
  assert.equal(TEAM_SEASON_LOGOS['Mercedes-AMG Petronas F1 Team'], undefined);
});

test('MER-2020 and MER-2026 manifest entries are non-overlapping and legacy SVGs and historical PNGs are preserved', () => {
  const mer2020 = HISTORICAL_REGISTRY.find((e) => e.logo_id === 'MER-2020');
  assert.ok(mer2020, 'MER-2020 manifest entry must exist');
  assert.equal(mer2020.season_start, 2020);
  assert.equal(mer2020.season_end, 2025);
  assert.equal(mer2020.asset_path, '/teams/historical/2020_2025_mercedes.png');
  assert.equal(mer2020.rights_class, 'Classe B');
  assert.equal(mer2020.verification_status, 'EM_REVISAO');
  assert.equal(mer2020.fallback_allowed, false);

  const mer2026 = HISTORICAL_REGISTRY.find((e) => e.logo_id === 'MER-2026');
  assert.ok(mer2026, 'MER-2026 manifest entry must exist');
  assert.equal(mer2026.season_start, 2026);
  assert.equal(mer2026.season_end, 2027);
  assert.equal(mer2026.asset_path, '/teams/historical/2026_mercedes.png');
  assert.equal(mer2026.rights_class, 'Classe B');
  assert.equal(mer2026.verification_status, 'EM_REVISAO');
  assert.equal(mer2026.fallback_allowed, false);

  const teamId2025 = mapNameToTeamId('Mercedes', 2025);
  assert.equal(teamId2025, 'MERCEDES_MODERN');
  const resolved2025 = resolveTeamLogo(teamId2025, 2025);
  assert.equal(resolved2025.assetPath, '/teams/historical/2020_2025_mercedes.png');

  const teamId2027 = mapNameToTeamId('Mercedes', 2027);
  assert.equal(teamId2027, 'MERCEDES_MODERN');
  const resolved2027 = resolveTeamLogo(teamId2027, 2027);
  assert.equal(resolved2027.assetPath, '/teams/historical/2026_mercedes.png');

  const publicDir = path.resolve(process.cwd(), 'public', 'teams');
  assert.ok(fs.existsSync(path.join(publicDir, 'mercedes_1954.svg')));
  assert.ok(fs.existsSync(path.join(publicDir, 'mercedes_amg_petronas.svg')));
  assert.ok(fs.existsSync(path.join(publicDir, 'historical', '1954_mercedes.png')));
  assert.ok(fs.existsSync(path.join(publicDir, 'historical', '2010_mercedes.png')));
  assert.ok(fs.existsSync(path.join(publicDir, 'historical', '2012_mercedes.png')));
  assert.ok(fs.existsSync(path.join(publicDir, 'historical', '2020_mercedes.png')));
  assert.ok(fs.existsSync(path.join(publicDir, 'historical', '2020_2025_mercedes.png')));
  assert.ok(fs.existsSync(path.join(publicDir, 'historical', '2026_mercedes.png')));
});

test('TeamLogoSlot and TeamBadge preserve reference dimensions, object-contain, and standardized p-0.5 padding', () => {
  const teamNameSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src', 'components', 'team-name.tsx'),
    'utf8'
  );
  assert.match(teamNameSource, /h-10 w-10/);
  assert.match(teamNameSource, /object-contain/);
  assert.match(teamNameSource, /logo\.className \|\| "p-0\.5"/);
  assert.doesNotMatch(teamNameSource, /bg-transparent border-0 shadow-none ring-0 p-0/);

  const dashboardSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src', 'pages', 'dashboard.tsx'),
    'utf8'
  );
  assert.match(dashboardSource, /function TeamBadge/);
  assert.match(dashboardSource, /h-\[68px\] w-\[132px\] sm:h-\[84px\] sm:w-\[168px\] md:h-\[96px\] md:w-\[188px\]/);
  assert.match(dashboardSource, /p-0\.5 bg-transparent border-0 shadow-none ring-0/);
  assert.match(dashboardSource, /object-contain filter-none/);
});
