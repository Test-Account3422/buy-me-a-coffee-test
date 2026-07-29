import { Redis } from '@upstash/redis';

const kv = Redis.fromEnv();

const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
const MODE_KEY = 'payment_mode';

export default async function handler(req, res) {
  if (req.method === 'GET') {
    const mode = (await kv.get(MODE_KEY)) || 'sandbox';
    const clientId = mode === 'live' ? (process.env.PAYPAL_LIVE_CLIENT_ID || '') : 'sb';
    res.status(200).json({ mode, clientId });
    return;
  }

  if (req.method === 'POST') {
    const { password, mode } = req.body || {};

    if (!ADMIN_PASSWORD || password !== ADMIN_PASSWORD) {
      res.status(401).json({ error: 'Incorrect password' });
      return;
    }
    if (mode !== 'sandbox' && mode !== 'live') {
      res.status(400).json({ error: 'Invalid mode' });
      return;
    }
    if (mode === 'live' && !process.env.PAYPAL_LIVE_CLIENT_ID) {
      res.status(400).json({ error: 'No live PayPal Client ID configured yet' });
      return;
    }

    await kv.set(MODE_KEY, mode);
    res.status(200).json({ mode });
    return;
  }

  res.status(405).json({ error: 'Method not allowed' });
}
