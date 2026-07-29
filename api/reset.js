import { Redis } from '@upstash/redis';

const kv = Redis.fromEnv();

const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
const SUPPORTERS_KEY = 'supporters';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const { password } = req.body || {};
  if (!ADMIN_PASSWORD || password !== ADMIN_PASSWORD) {
    res.status(401).json({ error: 'Incorrect password' });
    return;
  }

  await kv.set(SUPPORTERS_KEY, []);
  res.status(200).json({ ok: true });
}
