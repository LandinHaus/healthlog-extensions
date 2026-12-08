import assert from 'node:assert/strict';
import { test } from 'node:test';
import { healthResponse } from '@ownpulse/schemas';
import { buildApp } from './app.ts';

test('GET /health answers ok', async () => {
  const response = await buildApp().inject('/health');
  assert.equal(response.statusCode, 200);
  assert.deepEqual(healthResponse.parse(response.json()), { status: 'ok' });
});
