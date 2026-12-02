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
