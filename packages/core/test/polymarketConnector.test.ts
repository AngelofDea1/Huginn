import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PolymarketConnector } from '../src/connectors/polymarket.ts';

test('PolymarketConnector normalizes live Gamma API markets', async () => {
  const connector = new PolymarketConnector(async () =>
    Response.json([
      {
        id: '512345',
        question: 'Will BTC exceed $120k in 2026?',
        endDate: '2026-12-31T23:59:59Z',
        outcomePrices: '["0.62","0.38"]',
        volumeNum: 10000,
      },
    ])
  );

  const markets = await connector.listMarkets();
  assert.equal(markets.length, 1);
  assert.equal(markets[0].operatorName, 'Polymarket');
  assert.equal(markets[0].title, 'Will BTC exceed $120k in 2026?');
  assert.equal(markets[0].pools.HOME, 6200);
  assert.equal(markets[0].pools.AWAY, 3800);
});
