import assert from 'node:assert/strict';
import { test } from 'node:test';

import { requireBearerSecret } from '../src/utils/admin-auth.js';

function createResponse() {
  return {
    statusCode: null,
    body: null,
    status(statusCode) {
      this.statusCode = statusCode;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

test('admin endpoints fail closed when a secret is missing', () => {
  const previous = process.env.RESET_SECRET;
  delete process.env.RESET_SECRET;

  try {
    const response = createResponse();
    assert.equal(
      requireBearerSecret({ headers: {} }, response, 'RESET_SECRET'),
      false
    );
    assert.equal(response.statusCode, 503);
  } finally {
    if (previous === undefined) delete process.env.RESET_SECRET;
    else process.env.RESET_SECRET = previous;
  }
});

test('admin endpoints require the configured bearer secret', () => {
  const previous = process.env.RESET_SECRET;
  process.env.RESET_SECRET = 'test-secret';

  try {
    const denied = createResponse();
    assert.equal(
      requireBearerSecret({ headers: { authorization: 'Bearer wrong' } }, denied, 'RESET_SECRET'),
      false
    );
    assert.equal(denied.statusCode, 401);

    const allowed = createResponse();
    assert.equal(
      requireBearerSecret({ headers: { authorization: 'Bearer test-secret' } }, allowed, 'RESET_SECRET'),
      true
    );
    assert.equal(allowed.statusCode, null);
  } finally {
    if (previous === undefined) delete process.env.RESET_SECRET;
    else process.env.RESET_SECRET = previous;
  }
});
