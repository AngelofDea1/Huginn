import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mapProgramError } from '../src/server.ts';

test('mapProgramError translates Anchor errors into user-facing messages', () => {
  assert.equal(mapProgramError(new Error('MarketClosed')), 'Betting is closed for this match.');
  assert.equal(mapProgramError(new Error('BetTooSmall')), 'Minimum bet is 1 USDC.');
  assert.equal(mapProgramError(new Error('ExceedsCap')), 'Bet exceeds your chat key limit.');
  assert.equal(
    mapProgramError(new Error('InsufficientBalance')),
    'Insufficient vault balance. Deposit test USDC on the Portfolio page.'
  );
  assert.equal(
    mapProgramError(new Error('KeyExpired')),
    'Chat key expired or revoked. Set a new one on the Portfolio page.'
  );
});
