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
    assert.equal(teamLogo('Mercedes', y)?.url, '/teams/mercedes_amg_petronas.svg');
    assert.equal(teamLogo('Mercedes-AMG Petronas', y)?.url, '/teams/mercedes_amg_petronas.svg');
    assert.equal(teamLogo('Mercedes-AMG Petronas F1 Team', y)?.url, '/teams/mercedes_amg_petronas.svg');
    assert.equal(teamLogo('Mercedes-AMG PETRONAS Formula One Team', y)?.url, '/teams/mercedes_amg_petronas.svg');
  }

  assert.equal(teamLogo('Mercedes')?.url, '/teams/mercedes_amg_petronas.svg');
  assert.equal(teamLogo('Mercedes', 2020)?.url, teamLogo('Mercedes')?.url);
  assert.equal(teamLogo('Mercedes', 2026)?.url, teamLogo('Mercedes')?.url);
  assert.equal(teamLogo('Mercedes', 2027)?.url, teamLogo('Mercedes')?.url);

  // Redundant divergent keys removed from TEAM_SEASON_LOGOS
  assert.equal(TEAM_SEASON_LOGOS['Mercedes-AMG Petronas'], undefined);
  assert.equal(TEAM_SEASON_LOGOS['Mercedes-AMG Petronas F1 Team'], undefined);
});

test('MER-2020 manifest entry aligns with 2020-2027 and legacy SVGs and historical PNGs are preserved', () => {
  const mer2020 = HISTORICAL_REGISTRY.find((e) => e.logo_id === 'MER-2020');
  assert.ok(mer2020, 'MER-2020 manifest entry must exist');
  assert.equal(mer2020.season_start, 2020);
  assert.equal(mer2020.season_end, 2027);
  assert.equal(mer2020.asset_path, '/teams/mercedes_amg_petronas.svg');

  const teamId2027 = mapNameToTeamId('Mercedes', 2027);
  assert.equal(teamId2027, 'MERCEDES_MODERN');
  const resolved2027 = resolveTeamLogo(teamId2027, 2027);
  assert.equal(resolved2027.assetPath, '/teams/mercedes_amg_petronas.svg');

  const publicDir = path.resolve(process.cwd(), 'public', 'teams');
  assert.ok(fs.existsSync(path.join(publicDir, 'mercedes_1954.svg')));
  assert.ok(fs.existsSync(path.join(publicDir, 'mercedes_amg_petronas.svg')));
  assert.ok(fs.existsSync(path.join(publicDir, 'historical', '1954_mercedes.png')));
  assert.ok(fs.existsSync(path.join(publicDir, 'historical', '2010_mercedes.png')));
  assert.ok(fs.existsSync(path.join(publicDir, 'historical', '2012_mercedes.png')));
  assert.ok(fs.existsSync(path.join(publicDir, 'historical', '2020_mercedes.png')));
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
