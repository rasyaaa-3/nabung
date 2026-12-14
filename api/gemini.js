export default async function handler(req, res) {
  // CORS / preflight (not strictly needed for same-origin, but harmless)
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const body = req.body && typeof req.body === 'object' ? req.body : {};

  // Prefer a fixed server-side key. Fall back to a user-provided key (legacy).
  const serverKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
  const userKey = typeof body.apiKey === 'string' ? body.apiKey.trim() : '';
  const apiKey = serverKey || userKey;

  if (!apiKey) {
    res.status(501).json({
      error: 'NO_SERVER_KEY',
      message: 'Gemini API key belum dikonfigurasi di server.',
    });
    return;
  }

  const action = body.action;

  try {
    if (action === 'listModels') {
      const upstream = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`
      );
      const text = await upstream.text();
      res.status(upstream.status);
      try {
        res.json(JSON.parse(text));
      } catch {
        res.send(text);
      }
      return;
    }

    if (action === 'generate') {
      const model = typeof body.model === 'string' ? body.model : '';
      if (!/^[a-zA-Z0-9._-]+$/.test(model)) {
        res.status(400).json({ error: 'Invalid model name.' });
        return;
      }

      const upstream = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body.payload ?? {}),
        }
      );

      const text = await upstream.text();
      res.status(upstream.status);
      try {
        res.json(JSON.parse(text));
      } catch {
        res.send(text);
      }
      return;
    }

    res.status(400).json({ error: 'Unknown action.' });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    res.status(502).json({ error: 'Upstream request failed', message });
  }
}
