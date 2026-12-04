import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HuginnAnchorConnector } from '../src/connectors/huginnAnchor.ts';
import { MockExternalConnector } from '../src/connectors/mockExternal.ts';
import {
  groupPortfolioByOperator,
  resolveActiveOperator,
  switchActiveOperator,
} from '../src/huginnId.ts';
import { validatePreferences } from '../src/preferences.ts';

test('connectors list markets, quote, and build transactions', async () => {
  const huginn = new HuginnAnchorConnector([
    {
      operatorId: 'huginn-anchor',
      operatorName: 'Huginn',
      marketId: '1001',
      fixtureId: 1001,
      title: 'Argentina vs Brazil',
      kickoffAt: 2_000_000_000,
      status: 'OPEN',
      pools: { HOME: 100, DRAW: 50, AWAY: 50 },
    },
  ]);
  const mock = new MockExternalConnector();

  assert.equal((await huginn.listMarkets()).length, 1);
  assert.equal((await mock.listMarkets()).length, 1);

  const quote = await huginn.quote('1001', 'HOME', 50);
  assert.ok(quote.impliedOdds > 1);
  const tx = await huginn.buildBetTx('8VZJukbbpg7edF85NiW4pMBCVSSTDFZiAqpCFudHZ5aQ', '1001', 'HOME', 50);
  assert.ok(tx.serializedTxBase64.length > 0);
});

test('active operator resolution respects group binding and DM switching', () => {
  const profile = {
    wallet: '8VZJukbbpg7edF85NiW4pMBCVSSTDFZiAqpCFudHZ5aQ',
    identities: { telegram: '12345' },
    activeOperatorId: 'huginn-anchor',
  };

  assert.equal(
    resolveActiveOperator(profile, {
      platform: 'telegram',
      chatId: 'group-1',
      isGroup: true,
      boundOperatorId: 'mock-external',
    }),
    'mock-external'
  );

  const switched = switchActiveOperator(profile, 'mock-external');
  assert.equal(
    resolveActiveOperator(switched, {
      platform: 'telegram',
      chatId: 'dm-1',
      isGroup: false,
    }),
    'mock-external'
  );
});

test('portfolio groups positions by operator name', () => {
  const grouped = groupPortfolioByOperator([
    {
      operatorId: 'huginn-anchor',
      operatorName: 'Huginn',
      marketId: '1001',
      title: 'Argentina vs Brazil',
      stakes: { HOME: 10, DRAW: 0, AWAY: 0 },
      settled: false,
    },
    {
      operatorId: 'mock-external',
      operatorName: 'Mock External Market',
      marketId: 'ext-1',
      title: 'Mock: Spain vs Germany',
      stakes: { HOME: 0, DRAW: 0, AWAY: 20 },
      settled: false,
    },
  ]);

  assert.equal(Object.keys(grouped).length, 2);
  assert.equal(grouped['Huginn'].length, 1);
  assert.equal(grouped['Mock External Market'].length, 1);
});

test('preferences validation rejects invalid quiet hours and alert types', () => {
  const valid = validatePreferences({
    wallet: '8VZJukbbpg7edF85NiW4pMBCVSSTDFZiAqpCFudHZ5aQ',
    favouriteTeams: [' Nigeria ', 'Spain'],
    alertTypes: ['goals', 'result'],
    quietHours: { startHourUtc: 23, endHourUtc: 6 },
    language: 'en',
    operatorAlerts: { 'huginn-anchor': true },
  });
  assert.deepEqual(valid.favouriteTeams, ['Nigeria', 'Spain']);

  assert.throws(() =>
    validatePreferences({
      wallet: '8VZJukbbpg7edF85NiW4pMBCVSSTDFZiAqpCFudHZ5aQ',
      favouriteTeams: [],
      alertTypes: ['goals'],
      quietHours: { startHourUtc: 25, endHourUtc: 6 },
      language: 'en',
      operatorAlerts: {},
    })
  );
});
