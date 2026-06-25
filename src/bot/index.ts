import { Telegraf, Context, Markup } from 'telegraf';
import dotenv from 'dotenv';
import { UserService } from '../services/userService';
import { CityService } from '../services/cityService';
import { OilApiService } from '../services/oilApiService';
import { FuelPriceService, FuelPriceRecord } from '../services/fuelPriceService';
import { ChartService, FuelType } from '../services/chartService';
import { InlineKeyboards } from '../keyboards/inlineKeyboards';
import { formatDate, formatPrice, formatPriceChange, isValidDateRange } from '../utils/helpers';

dotenv.config();

const token = process.env.BOT_TOKEN;
if (!token) {
  throw new Error('BOT_TOKEN is required in the environment variables.');
}

export const bot = new Telegraf(token);

// ============================================================================
// Error Handler
// ============================================================================
bot.catch((err: any, ctx) => {
  console.error(`[Bot Error] Error for update type ${ctx.updateType}:`, err);
  ctx.reply('❌ An unexpected error occurred. Please try again later. If the issue persists, contact the administrator.').catch(null);
});

// ============================================================================
// Command Handlers
// ============================================================================

// Help text helper
const getHelpText = () => {
  return `🤖 *Oil Price Bot Help*

Here are the commands you can use:

🗺 /start - Start the bot & register
⛽ /today - View today's petrol & diesel prices
📅 /history - View historical prices via calendar
📈 /graph - View visual price trends and graphs
🔄 /city - Change your selected city
ℹ️ /help - Show this help message

💡 *Tip*: You can change your city at any time by simply typing its name!`;
};

// Help command
bot.command('help', async (ctx) => {
  await ctx.replyWithMarkdown(getHelpText(), InlineKeyboards.mainMenu());
});

// Start command
bot.command('start', async (ctx) => {
  const telegramId = ctx.from.id;
  const username = ctx.from.first_name || 'there';

  try {
    let user = await UserService.getUserByTelegramId(telegramId);
    if (!user) {
      user = await UserService.createUser(telegramId, ctx.from.language_code || 'en');
      await ctx.replyWithMarkdown(
        `👋 *Welcome to Oil Price Bot, ${username}!*\n\n` +
        `I can help you track petrol and diesel prices in India.\n\n` +
        `📈 *Today's Prices & Historical Trends*\n` +
        `📉 *Visual Price Graphs*\n\n` +
        `📍 *To get started, please type your city name (e.g., Ahmedabad, Bangalore, Agra):*`
      );
    } else if (!user.city) {
      await ctx.replyWithMarkdown(
        `👋 *Welcome back, ${username}!*\n\n` +
        `📍 *Please type your city name to get started:*`
      );
    } else {
      const displayCity = CityService.toDisplayName(user.city);
      await ctx.replyWithMarkdown(
        `👋 *Welcome back, ${username}!*\n\n` +
        `📍 Your selected city is *${displayCity}*.\n\n` +
        `What would you like to check today?`,
        InlineKeyboards.mainMenu()
      );
    }
  } catch (error) {
    console.error('[Bot Start] Error:', error);
    await ctx.reply('❌ Error starting the bot. Please try again.');
  }
});

// City command
bot.command('city', async (ctx) => {
  await ctx.replyWithMarkdown('📍 *Please type your new city name (e.g., Mumbai, Pune, Chennai):*');
});

// Today command
bot.command('today', async (ctx) => {
  const telegramId = ctx.from.id;
  try {
    const user = await UserService.getUserByTelegramId(telegramId);
    if (!user || !user.city) {
      return ctx.replyWithMarkdown('⚠️ You haven\'t selected a city yet. Please type your city name first.');
    }
    await sendTodayPrice(ctx, user.city);
  } catch (error) {
    console.error('[Bot Today] Error:', error);
    await ctx.reply('❌ Error fetching today\'s price.');
  }
});

// History command
bot.command('history', async (ctx) => {
  const telegramId = ctx.from.id;
  try {
    const user = await UserService.getUserByTelegramId(telegramId);
    if (!user || !user.city) {
      return ctx.replyWithMarkdown('⚠️ You haven\'t selected a city yet. Please type your city name first.');
    }
    
    const now = new Date();
    const displayCity = CityService.toDisplayName(user.city);
    await ctx.replyWithMarkdown(
      `📍 Selected City: *${displayCity}*\n\n` +
      `📅 *Select a date to view historical prices:*`,
      InlineKeyboards.createCalendar(now.getFullYear(), now.getMonth() + 1, 'cal')
    );
  } catch (error) {
    console.error('[Bot History] Error:', error);
    await ctx.reply('❌ Error opening calendar.');
  }
});

// Graph command
bot.command('graph', async (ctx) => {
  const telegramId = ctx.from.id;
  try {
    const user = await UserService.getUserByTelegramId(telegramId);
    if (!user || !user.city) {
      return ctx.replyWithMarkdown('⚠️ You haven\'t selected a city yet. Please type your city name first.');
    }
    const displayCity = CityService.toDisplayName(user.city);
    await ctx.replyWithMarkdown(
      `📍 Selected City: *${displayCity}*\n\n` +
      `📈 *What fuel type would you like to view the trend for?*`,
      InlineKeyboards.graphFuelType()
    );
  } catch (error) {
    console.error('[Bot Graph] Error:', error);
    await ctx.reply('❌ Error opening graph menu.');
  }
});

// ============================================================================
// Text Message Handler (City Input & Search)
// ============================================================================
bot.on('text', async (ctx) => {
  const text = ctx.message.text.trim();
  if (text.startsWith('/')) return; // Ignore other commands

  const telegramId = ctx.from.id;
  console.log(`[Bot Text] User ${telegramId} searched for city: '${text}'`);

  try {
    // Search the city
    const searchResult = CityService.searchCity(text);

    if (searchResult.exactMatch && searchResult.city) {
      // Update user preference
      const updatedUser = await UserService.updateUserCity(telegramId, searchResult.city);
      const displayCity = CityService.toDisplayName(searchResult.city);
      
      await ctx.replyWithMarkdown(
        `✅ *City set to ${displayCity}!*\n\n` +
        `What would you like to do next?`,
        InlineKeyboards.mainMenu()
      );
    } else if (searchResult.suggestions.length > 0) {
      // Show fuzzy suggestions
      let suggestionText = `🔍 I couldn't find an exact match for *"${text}"*.\n\nDid you mean:\n`;
      searchResult.suggestions.forEach(city => {
        suggestionText += `📍 *${CityService.toDisplayName(city)}*\n`;
      });
      suggestionText += `\nPlease select one of the options below:`;

      await ctx.replyWithMarkdown(
        suggestionText,
        InlineKeyboards.citySuggestions(searchResult.suggestions)
      );
    } else {
      // No match at all
      await ctx.replyWithMarkdown(
        `❌ *City "${text}" not found.*\n\n` +
        `Please ensure it is an Indian city and check the spelling. Type your city name again (e.g., Delhi, Jaipur, Kochi):`
      );
    }
  } catch (error) {
    console.error('[Bot Text Handler] Error:', error);
    await ctx.reply('❌ An error occurred while searching for the city. Please try again.');
  }
});

// ============================================================================
// Callback Query Actions
// ============================================================================

// ============================================================================
// Callback Query Actions
// ============================================================================

/**
 * Safe helper to either edit the current message (if it is a text message)
 * or delete the current message and send a new one (if it is a photo/media message).
 * This prevents the "there is no text in the message to edit" Telegram Error.
 */
async function safeEditOrReply(ctx: Context, text: string, keyboard: any) {
  const message = ctx.callbackQuery?.message;
  if (message && 'photo' in message) {
    // Media message: delete the photo and send a fresh text message
    await ctx.deleteMessage().catch(() => {});
    return ctx.replyWithMarkdown(text, keyboard);
  } else {
    // Text message: edit in place
    return ctx.editMessageText(text, { parse_mode: 'Markdown', ...keyboard }).catch(async () => {
      // Fallback in case of edit failure
      return ctx.replyWithMarkdown(text, keyboard);
    });
  }
}

bot.on('callback_query', async (ctx) => {
  const data = (ctx.callbackQuery as any).data;
  const telegramId = ctx.from.id;

  if (!data) return ctx.answerCbQuery().catch(null);
  console.log(`[Bot Callback] User ${telegramId} clicked: '${data}'`);

  try {
    // 1. Main Menu Routing
    if (data.startsWith('menu:')) {
      await ctx.answerCbQuery().catch(null);
      const action = data.split(':')[1];
      const user = await UserService.getUserByTelegramId(telegramId);
      
      if (!user || !user.city) {
        return ctx.replyWithMarkdown('⚠️ You haven\'t selected a city yet. Please type your city name first.');
      }

      if (action === 'main') {
        const displayCity = CityService.toDisplayName(user.city);
        await safeEditOrReply(
          ctx,
          `📍 Selected City: *${displayCity}*\n\nWhat would you like to check today?`,
          InlineKeyboards.mainMenu()
        );
      } else if (action === 'today') {
        await sendTodayPrice(ctx, user.city);
      } else if (action === 'history') {
        const now = new Date();
        const displayCity = CityService.toDisplayName(user.city);
        await safeEditOrReply(
          ctx,
          `📍 Selected City: *${displayCity}*\n\n📅 *Select a date to view historical prices:*`,
          InlineKeyboards.createCalendar(now.getFullYear(), now.getMonth() + 1, 'cal')
        );
      } else if (action === 'graph') {
        const displayCity = CityService.toDisplayName(user.city);
        await safeEditOrReply(
          ctx,
          `📍 Selected City: *${displayCity}*\n\n📈 *What fuel type would you like to view the trend for?*`,
          InlineKeyboards.graphFuelType()
        );
      } else if (action === 'change_city') {
        await ctx.replyWithMarkdown('📍 *Please type your new city name (e.g., Kolkata, Bangalore, Patna):*');
      } else if (action === 'help') {
        await safeEditOrReply(ctx, getHelpText(), InlineKeyboards.mainMenu());
      }
      return;
    }

    // 2. Set City Callback (from Suggestions Keyboard)
    if (data.startsWith('setcity:')) {
      await ctx.answerCbQuery().catch(null);
      const selectedCity = data.split(':')[1];

      if (selectedCity === 'none') {
        await ctx.replyWithMarkdown('📍 *Please type your city name again. I will search for it:*');
      } else {
        const updatedUser = await UserService.updateUserCity(telegramId, selectedCity);
        const displayCity = CityService.toDisplayName(selectedCity);
        
        await ctx.replyWithMarkdown(
          `✅ *City set to ${displayCity}!*\n\n` +
          `What would you like to check today?`,
          InlineKeyboards.mainMenu()
        );
      }
      return;
    }

    // 3. Calendar Navigation (Historical Prices)
    if (data.startsWith('cal:nav:')) {
      await ctx.answerCbQuery().catch(null);
      const [yearStr, monthStr] = data.split(':')[2].split('-');
      const year = parseInt(yearStr);
      const month = parseInt(monthStr);
      const user = await UserService.getUserByTelegramId(telegramId);
      if (user && user.city) {
        const displayCity = CityService.toDisplayName(user.city);
        await safeEditOrReply(
          ctx,
          `📍 Selected City: *${displayCity}*\n\n📅 *Select a date to view historical prices:*`,
          InlineKeyboards.createCalendar(year, month, 'cal')
        );
      }
      return;
    }

    // 4. Calendar Selection (Historical Prices)
    if (data.startsWith('cal:sel:')) {
      await ctx.answerCbQuery().catch(null);
      const dateStr = data.split(':')[2];
      const user = await UserService.getUserByTelegramId(telegramId);
      
      if (!user || !user.city) {
        return ctx.reply('⚠️ Please set your city first.');
      }

      const displayCity = CityService.toDisplayName(user.city);
      const formattedSelectedDate = formatDate(dateStr);

      // Query database for historical price
      const priceRecord = await FuelPriceService.getPriceForDate(user.city, dateStr);

      if (priceRecord) {
        await ctx.replyWithMarkdown(
          `📍 *${displayCity}*\n` +
          `📅 *${formattedSelectedDate}*\n\n` +
          `⛽ *Petrol*: ${formatPrice(priceRecord.petrol_price)}\n` +
          `🛢 *Diesel*: ${formatPrice(priceRecord.diesel_price)}`,
          InlineKeyboards.mainMenu()
        );
      } else {
        await ctx.replyWithMarkdown(
          `❌ *No price data available* for date *${formattedSelectedDate}* in *${displayCity}*.\n\n` +
          `💡 _Note: We only store prices daily once they are queried or updated via our automated systems._`,
          InlineKeyboards.mainMenu()
        );
      }
      return;
    }

    // 5. Graph Fuel Type selected (gt:petrol, gt:diesel, gt:both)
    if (data.startsWith('gt:')) {
      await ctx.answerCbQuery().catch(null);
      const fuelType = data.split(':')[1];
      const user = await UserService.getUserByTelegramId(telegramId);
      if (user && user.city) {
        const displayCity = CityService.toDisplayName(user.city);
        await safeEditOrReply(
          ctx,
          `📍 Selected City: *${displayCity}*\n` +
          `⛽ Fuel Type: *${fuelType.toUpperCase()}*\n\n` +
          `📈 *Please select a time range for the price trend graph:*`,
          InlineKeyboards.graphRange(fuelType)
        );
      }
      return;
    }

    // 6. Graph Time Range selected (gr:fuelType:range)
    if (data.startsWith('gr:')) {
      const [_, fuelType, range] = data.split(':');
      const user = await UserService.getUserByTelegramId(telegramId);
      
      if (!user || !user.city) {
        await ctx.answerCbQuery().catch(null);
        return ctx.reply('⚠️ Please set your city first.');
      }

      if (range === 'custom') {
        await ctx.answerCbQuery().catch(null);
        const now = new Date();
        const displayCity = CityService.toDisplayName(user.city);
        // Show calendar to select start date
        await safeEditOrReply(
          ctx,
          `📍 Selected City: *${displayCity}*\n\n` +
          `📅 *Step 1: Select the START DATE for your custom trend graph:*`,
          InlineKeyboards.createCalendar(now.getFullYear(), now.getMonth() + 1, 'gc_start', fuelType)
        );
      } else {
        // Standard range (7, 30, 90 days)
        await ctx.answerCbQuery('🔄 Generating your graph...', { show_alert: false }).catch(null);
        const days = parseInt(range);
        await handleGenerateAndSendGraph(ctx, user.city, fuelType as FuelType, days);
      }
      return;
    }

    // 7. Custom Graph Calendar - Start Date Navigation
    if (data.startsWith('gc_start:nav:')) {
      await ctx.answerCbQuery().catch(null);
      const [yearStr, monthStr] = data.split(':')[2].split('-');
      const fuelType = data.split(':')[3];
      const year = parseInt(yearStr);
      const month = parseInt(monthStr);
      const user = await UserService.getUserByTelegramId(telegramId);
      if (user && user.city) {
        const displayCity = CityService.toDisplayName(user.city);
        await safeEditOrReply(
          ctx,
          `📍 Selected City: *${displayCity}*\n\n` +
          `📅 *Step 1: Select the START DATE for your custom trend graph:*`,
          InlineKeyboards.createCalendar(year, month, 'gc_start', fuelType)
        );
      }
      return;
    }

    // 8. Custom Graph Calendar - Start Date Selection
    if (data.startsWith('gc_start:sel:')) {
      await ctx.answerCbQuery().catch(null);
      const startDateStr = data.split(':')[2];
      const fuelType = data.split(':')[3];
      
      const user = await UserService.getUserByTelegramId(telegramId);
      if (user && user.city) {
        const now = new Date();
        const displayCity = CityService.toDisplayName(user.city);
        // Show calendar to select end date, encoding the selected start date in the extra data
        await safeEditOrReply(
          ctx,
          `📍 Selected City: *${displayCity}*\n` +
          `📅 Start Date: *${formatDate(startDateStr)}*\n\n` +
          `📅 *Step 2: Select the END DATE for your custom trend graph:*`,
          InlineKeyboards.createCalendar(
            now.getFullYear(),
            now.getMonth() + 1,
            'gc_end',
            `${fuelType}:${startDateStr}`
          )
        );
      }
      return;
    }

    // 9. Custom Graph Calendar - End Date Navigation
    if (data.startsWith('gc_end:nav:')) {
      await ctx.answerCbQuery().catch(null);
      const [yearStr, monthStr] = data.split(':')[2].split('-');
      const fuelType = data.split(':')[3];
      const startDateStr = data.split(':')[4];
      const year = parseInt(yearStr);
      const month = parseInt(monthStr);
      const user = await UserService.getUserByTelegramId(telegramId);
      if (user && user.city) {
        const displayCity = CityService.toDisplayName(user.city);
        await safeEditOrReply(
          ctx,
          `📍 Selected City: *${displayCity}*\n` +
          `📅 Start Date: *${formatDate(startDateStr)}*\n\n` +
          `📅 *Step 2: Select the END DATE for your custom trend graph:*`,
          InlineKeyboards.createCalendar(
            year,
            month,
            'gc_end',
            `${fuelType}:${startDateStr}`
          )
        );
      }
      return;
    }

    // 10. Custom Graph Calendar - End Date Selection & Execution!
    if (data.startsWith('gc_end:sel:')) {
      const endDateStr = data.split(':')[2];
      const fuelType = data.split(':')[3];
      const startDateStr = data.split(':')[4];

      // Validate date order
      if (!isValidDateRange(startDateStr, endDateStr)) {
        // Show an alert pop-up to the user
        return ctx.answerCbQuery('⚠️ End date cannot be before start date! Please select again.', { show_alert: true });
      }

      await ctx.answerCbQuery('🔄 Generating your custom graph...', { show_alert: false }).catch(null);
      const user = await UserService.getUserByTelegramId(telegramId);
      if (user && user.city) {
        await handleGenerateAndSendGraphRange(ctx, user.city, fuelType as FuelType, startDateStr, endDateStr);
      }
      return;
    }

    // Ignore placeholder clicks
    if (data === 'cal:ignore') {
      await ctx.answerCbQuery().catch(null);
      return;
    }

  } catch (error) {
    console.error('[Bot Callback Router] Error:', error);
    await ctx.answerCbQuery('❌ Error processing request.').catch(null);
    await ctx.reply('❌ An error occurred while processing your selection. Please try again.').catch(null);
  }
});

// ============================================================================
// Helper Core Bot Functions
// ============================================================================

/**
 * Fetches today's prices and replies to the user.
 * Implements local DB fallback.
 */
async function sendTodayPrice(ctx: Context, city: string) {
  const displayCity = CityService.toDisplayName(city);
  const todayString = new Date().toISOString().split('T')[0];

  try {
    // 1. Call oil API to get all available historical revisions
    const livePrices = await OilApiService.fetchLivePricesAll(city);

    if (livePrices && livePrices.length > 0) {
      // Get the active price for display
      const livePrice = livePrices.find(r => r.isActive === 1) || livePrices[0];
      const formattedDate = formatDate(livePrice.priceDate);

      // Reply with live prices
      await ctx.replyWithMarkdown(
        `📍 *${displayCity}*\n\n` +
        `⛽ *Petrol*: ${formatPrice(livePrice.petrolPrice)}${formatPriceChange(livePrice.petrolChange)}\n` +
        `🛢 *Diesel*: ${formatPrice(livePrice.dieselPrice)}${formatPriceChange(livePrice.dieselChange)}\n` +
        `📅 *Date*: ${formattedDate}`,
        InlineKeyboards.mainMenu()
      );

      // Map all API results (up to 15 days of historical revisions) to DB records
      const recordsToSave: FuelPriceRecord[] = livePrices.map(p => ({
        city,
        price_date: p.priceDate.split(' ')[0], // Format: YYYY-MM-DD
        petrol_price: p.petrolPrice,
        diesel_price: p.dieselPrice,
      }));

      // Save all retrieved prices in bulk asynchronously in the background
      FuelPriceService.savePricesBulk(recordsToSave)
        .then(({ successCount }) => {
          console.log(`[Background Save] Successfully backfilled ${successCount} historical prices for '${city}'.`);
        })
        .catch(err => console.error(`[Background Save] Failed to bulk save prices for '${city}':`, err));


    } else {
      // 2. Fallback to Local DB if API fails
      console.warn(`[Bot Today] Live fetch failed for '${city}'. Falling back to local database...`);
      const localRecord = await FuelPriceService.getPriceForDate(city, todayString);

      if (localRecord) {
        await ctx.replyWithMarkdown(
          `📍 *${displayCity}*\n` +
          `⚠️ _(Times of India API is offline. Showing cached price)_ \n\n` +
          `⛽ *Petrol*: ${formatPrice(localRecord.petrol_price)}\n` +
          `🛢 *Diesel*: ${formatPrice(localRecord.diesel_price)}\n` +
          `📅 *Date*: ${formatDate(localRecord.price_date)}`,
          InlineKeyboards.mainMenu()
        );
      } else {
        // Check if we have *any* latest price in the DB
        const history = await FuelPriceService.getHistoricalPrices(city, 5);
        if (history.length > 0) {
          const latest = history[history.length - 1];
          await ctx.replyWithMarkdown(
            `📍 *${displayCity}*\n` +
            `⚠️ _(API offline. Showing latest available cached price)_ \n\n` +
            `⛽ *Petrol*: ${formatPrice(latest.petrol_price)}\n` +
            `🛢 *Diesel*: ${formatPrice(latest.diesel_price)}\n` +
            `📅 *Date*: ${formatDate(latest.price_date)}`,
            InlineKeyboards.mainMenu()
          );
        } else {
          await ctx.reply(
            `❌ Connection to the live oil price service failed, and no cached price is available for ${displayCity}.\n\n` +
            `Please try again later.`,
            InlineKeyboards.mainMenu()
          );
        }
      }
    }
  } catch (error) {
    console.error(`[sendTodayPrice] Exception for city '${city}':`, error);
    await ctx.reply('❌ Error fetching today\'s fuel price. Please try again later.');
  }
}

/**
 * Handles standard range graph generation and sending.
 */
async function handleGenerateAndSendGraph(
  ctx: Context,
  city: string,
  fuelType: FuelType,
  days: number
) {
  const displayCity = CityService.toDisplayName(city);
  
  try {
    // Retrieve historical data
    const records = await FuelPriceService.getHistoricalPrices(city, days);
    
    if (records.length < 2) {
      return ctx.replyWithMarkdown(
        `❌ *Insufficient data to generate graph.*\n\n` +
        `We found ${records.length} records in our local database for *${displayCity}* in the last ${days} days.\n` +
        `At least *2 days of price data* are required to plot a trend. Check back after some days as our system collects prices daily.`,
        InlineKeyboards.mainMenu()
      );
    }

    // Generate chart buffer
    const chartBuffer = await ChartService.generateChart(city, records, fuelType);

    // Send photo
    await ctx.replyWithPhoto(
      { source: chartBuffer },
      {
        caption: `📈 *${displayCity}* - ${fuelType.toUpperCase()} Trend\n📅 Last *${days} days* (${formatDate(records[0].price_date)} to ${formatDate(records[records.length - 1].price_date)})`,
        parse_mode: 'Markdown',
        ...InlineKeyboards.mainMenu()
      }
    );

  } catch (error) {
    console.error(`[handleGenerateAndSendGraph] Error:`, error);
    await ctx.reply('❌ Failed to generate or send price graph. Please try again later.', InlineKeyboards.mainMenu());
  }
}

/**
 * Handles custom range graph generation and sending.
 */
async function handleGenerateAndSendGraphRange(
  ctx: Context,
  city: string,
  fuelType: FuelType,
  startDate: string,
  endDate: string
) {
  const displayCity = CityService.toDisplayName(city);
  
  try {
    // Retrieve historical data
    const records = await FuelPriceService.getHistoricalPricesRange(city, startDate, endDate);
    
    if (records.length < 2) {
      return ctx.replyWithMarkdown(
        `❌ *Insufficient data to generate graph.*\n\n` +
        `We found ${records.length} records between *${formatDate(startDate)}* and *${formatDate(endDate)}* for *${displayCity}*.\n` +
        `At least *2 days of price data* are required to plot a trend.`,
        InlineKeyboards.mainMenu()
      );
    }

    // Generate chart buffer
    const chartBuffer = await ChartService.generateChart(city, records, fuelType);

    // Send photo
    await ctx.replyWithPhoto(
      { source: chartBuffer },
      {
        caption: `📈 *${displayCity}* - ${fuelType.toUpperCase()} Trend\n📅 Range: *${formatDate(startDate)}* to *${formatDate(endDate)}*`,
        parse_mode: 'Markdown',
        ...InlineKeyboards.mainMenu()
      }
    );

  } catch (error) {
    console.error(`[handleGenerateAndSendGraphRange] Error:`, error);
    await ctx.reply('❌ Failed to generate or send custom price graph. Please try again later.', InlineKeyboards.mainMenu());
  }
}
