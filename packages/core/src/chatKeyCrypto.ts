import crypto from 'node:crypto';

function deriveKey(secret: string): Buffer {
  if (!secret || secret.length < 16) {
    throw new Error('CHAT_KEY_ENCRYPTION_SECRET must be at least 16 characters');
  }
  return crypto.createHash('sha256').update(secret).digest();
}

export function encryptChatKey(plaintextSecretKey: string, serverSecret: string): string {
  const key = deriveKey(serverSecret);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintextSecretKey, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64')}.${tag.toString('base64')}.${encrypted.toString('base64')}`;
}

export function decryptChatKey(payload: string, serverSecret: string): string {
  const [ivB64, tagB64, dataB64] = payload.split('.');
  if (!ivB64 || !tagB64 || !dataB64) {
    throw new Error('Invalid encrypted chat key format');
  }
  const key = deriveKey(serverSecret);
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivB64, 'base64'));
  decipher.setAuthTag(Buffer.from(tagB64, 'base64'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataB64, 'base64')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}
