import { Redis } from '@upstash/redis';

const kv = Redis.fromEnv();

const SUPPORTERS_KEY = 'supporters';

export default async function handler(req, res) {
  if (req.method === 'GET') {
    const list = (await kv.get(SUPPORTERS_KEY)) || [];
    res.status(200).json({ supporters: list });
    return;
  }

  if (req.method === 'POST') {
    const entry = req.body || {};
    const usdAmount = Number(entry.usdAmount);

    if (!usdAmount || usdAmount <= 0 || !entry.orderId) {
      res.status(400).json({ error: 'Invalid entry' });
      return;
    }

    const safeEntry = {
      name: String(entry.name || '').slice(0, 40),
      message: String(entry.message || '').slice(0, 200),
      nativeAmount: Number(entry.nativeAmount) || usdAmount,
      nativeCurrency: String(entry.nativeCurrency || 'USD').slice(0, 5),
      usdAmount,
      orderId: String(entry.orderId).slice(0, 40),
      ts: Date.now()
    };

    const list = (await kv.get(SUPPORTERS_KEY)) || [];
    list.push(safeEntry);
    await kv.set(SUPPORTERS_KEY, list);
    res.status(200).json({ ok: true });
    return;
  }

  res.status(405).json({ error: 'Method not allowed' });
}
