import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AlertDispatcher } from '../src/alerts/dispatcher.ts';
import type { WalletPreferences } from '../src/preferences.ts';

const basePrefs: WalletPreferences = {
  wallet: '8VZJukbbpg7edF85NiW4pMBCVSSTDFZiAqpCFudHZ5aQ',
  favouriteTeams: ['Nigeria'],
  alertTypes: ['goals', 'result'],
  quietHours: { startHourUtc: 23, endHourUtc: 6 },
  language: 'en',
  operatorAlerts: { 'huginn-anchor': true },
};

test('AlertDispatcher deduplicates events and respects quiet hours', () => {
  const dispatcher = new AlertDispatcher();
  const goalEvent = {
    fixtureId: 1002,
    operatorId: 'huginn-anchor',
    type: 'goal' as const,
    minute: 42,
    player: 'Osimhen',
    homeTeam: 'Nigeria',
    awayTeam: 'Spain',
    summary: '42m Goal - Osimhen (Nigeria)',
  };

  // Duplicate event in same batch produces exactly 1 delivery
  const deliveries = dispatcher.dispatch([goalEvent, goalEvent], [basePrefs], 14);
  assert.equal(deliveries.length, 1);

  // Quiet hour (02:00 UTC) suppresses delivery
  const quietDeliveries = dispatcher.dispatch(
    [{ ...goalEvent, minute: 75 }],
    [basePrefs],
    2
  );
  assert.equal(quietDeliveries.length, 0);
});
