import { bot } from './index';
import dotenv from 'dotenv';

dotenv.config();

console.log('⚡ Starting Telegram Oil Price Bot in Local Long-Polling Mode...');

bot.launch().then(() => {
  console.log('🤖 Bot is online and listening for messages!');
}).catch((err) => {
  console.error('❌ Failed to launch bot:', err);
  process.exit(1);
});

// Enable graceful stop
process.once('SIGINT', () => {
  console.log('Stopping bot (SIGINT)...');
  bot.stop('SIGINT');
});
process.once('SIGTERM', () => {
  console.log('Stopping bot (SIGTERM)...');
  bot.stop('SIGTERM');
});
