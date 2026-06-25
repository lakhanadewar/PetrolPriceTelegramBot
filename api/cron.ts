import { VercelRequest, VercelResponse } from '@vercel/node';
import { runDailyPriceCollection } from '../cron/fetchPrices';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  console.log(`[Cron Endpoint] Received trigger: ${req.method} /api/cron`);

  // 1. Security Check: Validate Vercel's internal Cron Secret to prevent unauthorized triggers
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = req.headers.authorization;
  
  // In production, always enforce authorization if CRON_SECRET is defined
  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    console.warn('[Cron Endpoint Warning] Unauthorized request: Authorization header missing or invalid.');
    return res.status(401).json({ error: 'Unauthorized. Cron secret mismatch.' });
  }

  // 2. Execute the price collection worker
  try {
    const result = await runDailyPriceCollection();
    
    return res.status(200).json({
      success: true,
      message: 'Daily price collection executed successfully.',
      data: result,
    });

  } catch (error: any) {
    console.error('[Cron Endpoint Error] Execution failed:', error);
    
    return res.status(500).json({
      success: false,
      error: error.message || 'Internal Server Error during price collection.',
    });
  }
}
