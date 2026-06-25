import { VercelRequest, VercelResponse } from '@vercel/node';
import { bot } from '../src/bot/index';

const webhookSecret = process.env.WEBHOOK_SECRET;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  console.log(`[Webhook] Received request: ${req.method} /api/webhook`);

  // 1. Security check: Validate the Telegram secret token to prevent spoofing
  if (webhookSecret) {
    const telegramTokenHeader = req.headers['x-telegram-bot-api-secret-token'];
    if (telegramTokenHeader !== webhookSecret) {
      console.warn('[Webhook Warning] Unauthorized access attempt: Secret token mismatch.');
      return res.status(403).json({ error: 'Unauthorized. Secret token mismatch.' });
    }
  }

  // 2. Ensure request is POST
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: `Method ${req.method} not allowed. Webhooks must be POST requests.` });
  }

  // 3. Process update
  try {
    // Telegraf's webhookCallback returns a standard node request/response handler
    // We pass the webhook path as configured in the setup
    const handleUpdate = bot.webhookCallback('/api/webhook');
    
    // Execute Telegraf handler
    await handleUpdate(req, res);
    
  } catch (error: any) {
    console.error('[Webhook Error] Error processing Telegram update:', error);
    
    // Critical Telegram Best Practice: Always return a 200 OK to Telegram even on errors.
    // If we return a 5xx error, Telegram will continuously retry sending the same failing
    // update, which can flood our serverless functions and deplete resources.
    if (!res.writableEnded) {
      res.status(200).send('OK (Handled with internal error)');
    }
  }
}
