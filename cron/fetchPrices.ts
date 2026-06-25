import { CityService } from '../src/services/cityService';
import { OilApiService } from '../src/services/oilApiService';
import { FuelPriceService, FuelPriceRecord } from '../src/services/fuelPriceService';
import dotenv from 'dotenv';

dotenv.config();

/**
 * Main cron function to fetch prices for all 709 cities and save them.
 */
export async function runDailyPriceCollection() {
  const startTime = Date.now();
  console.log('[Cron Job] Starting daily oil price collection...');

  const cities = CityService.getAllCities();
  console.log(`[Cron Job] Total cities to fetch: ${cities.length}`);

  const successfulRecords: FuelPriceRecord[] = [];
  let failedCount = 0;

  // Configuration for parallel execution
  const CONCURRENCY = 25; // Fetch 25 cities in parallel at a time
  const totalCities = cities.length;

  for (let i = 0; i < totalCities; i += CONCURRENCY) {
    const chunk = cities.slice(i, i + CONCURRENCY);
    console.log(`[Cron Job] Fetching batch ${Math.floor(i / CONCURRENCY) + 1}/${Math.ceil(totalCities / CONCURRENCY)} (Cities ${i + 1} to ${Math.min(i + CONCURRENCY, totalCities)})...`);

    const fetchPromises = chunk.map(async (city) => {
      try {
        const livePrices = await OilApiService.fetchLivePricesAll(city);
        if (livePrices && livePrices.length > 0) {
          return livePrices.map(p => ({
            city: city,
            price_date: p.priceDate.split(' ')[0], // YYYY-MM-DD
            petrol_price: p.petrolPrice,
            diesel_price: p.dieselPrice,
          }));
        }
      } catch (err: any) {
        console.error(`[Cron Job] Failed to fetch price logs for ${city}:`, err.message);
      }
      return null;
    });

    const results = await Promise.all(fetchPromises);
    
    // Collect successful records
    for (const res of results) {
      if (res && res.length > 0) {
        successfulRecords.push(...res);
      } else {
        failedCount++;
      }
    }
  }

  const fetchEndTime = Date.now();
  console.log(`[Cron Job] Finished fetching. Success: ${successfulRecords.length}, Failed: ${failedCount}. Time taken: ${((fetchEndTime - startTime) / 1000).toFixed(2)}s`);

  // Save to database in bulk
  if (successfulRecords.length > 0) {
    console.log(`[Cron Job] Writing ${successfulRecords.length} records to Supabase in bulk...`);
    const writeStartTime = Date.now();
    
    const { successCount, errorCount } = await FuelPriceService.savePricesBulk(successfulRecords);
    
    const writeEndTime = Date.now();
    console.log(`[Cron Job] Database write completed. Success batches size: ${successCount}, Failed batches size: ${errorCount}. Time taken: ${((writeEndTime - writeStartTime) / 1000).toFixed(2)}s`);
  } else {
    console.warn('[Cron Job] No successful records were fetched to write.');
  }

  const totalTime = Date.now() - startTime;
  console.log(`[Cron Job] Daily price collection completed in ${((totalTime) / 1000).toFixed(2)}s.`);
  
  return {
    totalFetched: totalCities,
    success: successfulRecords.length,
    failed: failedCount,
    timeTakenSeconds: totalTime / 1000,
  };
}

// Allow running this script directly from the CLI (e.g. npm run cron:local)
if (require.main === module) {
  runDailyPriceCollection()
    .then((result) => {
      console.log('[Cron CLI] Success:', result);
      process.exit(0);
    })
    .catch((err) => {
      console.error('[Cron CLI] Fatal error:', err);
      process.exit(1);
    });
}
