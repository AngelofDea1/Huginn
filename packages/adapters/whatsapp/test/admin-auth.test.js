import assert from 'node:assert/strict';
import { test } from 'node:test';

import { requireBasicSecret, requireBearerSecret } from '../src/utils/admin-auth.js';

function createResponse() {
  return {
    statusCode: null,
    body: null,
    headers: {},
    status(statusCode) {
      this.statusCode = statusCode;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
    setHeader(name, value) {
      this.headers[name] = value;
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

test('QR basic auth fails closed without a secret and challenges without valid credentials', () => {
  const previous = process.env.RESET_SECRET;
  delete process.env.RESET_SECRET;

  try {
    const missingSecret = createResponse();
    assert.equal(requireBasicSecret({ headers: {} }, missingSecret, 'RESET_SECRET'), false);
    assert.equal(missingSecret.statusCode, 503);

    process.env.RESET_SECRET = 'test-secret';
    const unauthorized = createResponse();
    assert.equal(requireBasicSecret({ headers: {} }, unauthorized, 'RESET_SECRET'), false);
    assert.equal(unauthorized.statusCode, 401);
    assert.equal(
      unauthorized.headers['WWW-Authenticate'],
      'Basic realm="Huginn admin", charset="UTF-8"'
    );

    const authorized = createResponse();
    const credentials = Buffer.from('huginn:test-secret').toString('base64');
    assert.equal(
      requireBasicSecret(
        { headers: { authorization: `Basic ${credentials}` } },
        authorized,
        'RESET_SECRET'
      ),
      true
    );
    assert.equal(authorized.statusCode, null);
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

test('ADMIN_SECRET routes fail closed with 503 when unset and 401 without bearer', () => {
  const routes = ['/api/relink', '/api/logs', '/qr', '/api/qr-data', '/api/qr-status'];
  const previous = process.env.ADMIN_SECRET;

  try {
    delete process.env.ADMIN_SECRET;
    for (const route of routes) {
      const res = createResponse();
      assert.equal(requireBearerSecret({ url: route, headers: {} }, res, 'ADMIN_SECRET'), false);
      assert.equal(res.statusCode, 503, `${route} should return 503 when ADMIN_SECRET is unset`);
    }

    process.env.ADMIN_SECRET = 'admin-test-secret';
    for (const route of routes) {
      const res = createResponse();
      assert.equal(requireBearerSecret({ url: route, headers: {} }, res, 'ADMIN_SECRET'), false);
      assert.equal(res.statusCode, 401, `${route} should return 401 without bearer`);
    }
  } finally {
    if (previous === undefined) delete process.env.ADMIN_SECRET;
    else process.env.ADMIN_SECRET = previous;
  }
});
