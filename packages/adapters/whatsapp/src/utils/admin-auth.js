import { timingSafeEqual } from 'node:crypto';

export function requireBearerSecret(req, res, variableName) {
  const secret = process.env[variableName];
  if (!secret) {
    res.status(503).json({ error: `${variableName} is not configured` });
    return false;
  }

  if (req.headers.authorization !== `Bearer ${secret}`) {
    res.status(401).json({ error: 'Unauthorized' });
    return false;
  }

  return true;
}

export function requireBasicSecret(req, res, variableName) {
  const secret = process.env[variableName];
  if (!secret) {
    res.status(503).json({ error: `${variableName} is not configured` });
    return false;
  }

  const authorization = req.headers.authorization || '';
  const match = /^Basic\s+([A-Za-z0-9+/]+={0,2})$/i.exec(authorization);
  const credentials = match ? Buffer.from(match[1], 'base64').toString('utf8') : '';
  const separator = credentials.indexOf(':');
  const supplied = Buffer.from(separator < 0 ? '' : credentials.slice(separator + 1));
  const expected = Buffer.from(secret);

  if (
    separator < 0 ||
    supplied.length !== expected.length ||
    !timingSafeEqual(supplied, expected)
  ) {
    res.setHeader('WWW-Authenticate', 'Basic realm="Huginn admin", charset="UTF-8"');
    res.status(401).json({ error: 'Unauthorized' });
    return false;
  }

  return true;
}
