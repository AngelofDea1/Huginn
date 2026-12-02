import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decryptChatKey, encryptChatKey } from '../src/chatKeyCrypto.ts';

test('encryptChatKey and decryptChatKey round-trip with AES-256-GCM', () => {
  const secret = 'super-secret-server-key-1234';
  const plaintext = '[1,2,3,4,5,6,7,8]';
  const encrypted = encryptChatKey(plaintext, secret);
  assert.notEqual(encrypted, plaintext);
  assert.equal(decryptChatKey(encrypted, secret), plaintext);
});

test('decryptChatKey rejects tampered payload or wrong secret', () => {
  const encrypted = encryptChatKey('secret-key', 'super-secret-server-key-1234');
  assert.throws(() => decryptChatKey(encrypted, 'wrong-secret-server-key-1234'));
});
