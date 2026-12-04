import type { FixtureMapping, NormalizedFixture } from './types.ts';

export const FIXTURES_CACHE_KEY = 'huginn:fixtures:latest';
export const FIXTURE_MAPPING_PREFIX = 'huginn:fixture_map:';

export function normalizeTeamName(name: string): string {
  return name
    .toLowerCase()
    .replace(/\b(fc|cf|sc|ac|as|afc|fk|sk|cd|ca|ud|rc|sv|vfb|tsg|rb)\b/g, '')
    .replace(/[^a-z0-9]/g, '')
    .trim();
}

export function fixturesMatch(a: NormalizedFixture, b: NormalizedFixture): boolean {
  if (a.sport !== b.sport) return false;
  const kickoffDiffMs = Math.abs(Date.parse(a.kickoff) - Date.parse(b.kickoff));
  if (!Number.isFinite(kickoffDiffMs) || kickoffDiffMs > 15 * 60 * 1000) {
    return false;
  }
  return (
    normalizeTeamName(a.home) === normalizeTeamName(b.home) &&
    normalizeTeamName(a.away) === normalizeTeamName(b.away)
  );
}

export function buildFixtureMappings(
  footballDataFixtures: NormalizedFixture[],
  apiFootballFixtures: NormalizedFixture[]
): FixtureMapping[] {
  const mappings: FixtureMapping[] = [];

  for (const fd of footballDataFixtures) {
    const afMatch = apiFootballFixtures.find((af) => fixturesMatch(fd, af));
    mappings.push({
      canonicalId: fd.id,
      sport: fd.sport,
      home: fd.home,
      away: fd.away,
      kickoff: fd.kickoff,
      providers: {
        'football-data': fd.id,
        ...(afMatch ? { 'api-football': afMatch.id } : {}),
      },
    });
  }

  return mappings;
}
