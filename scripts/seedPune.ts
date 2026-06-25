import { FuelPriceService, FuelPriceRecord } from '../src/services/fuelPriceService';
import dotenv from 'dotenv';

dotenv.config();

const puneHistoryData: FuelPriceRecord[] = [
  { city: 'pune', price_date: '2026-06-25', petrol_price: 111.65, diesel_price: 98.30 },
  { city: 'pune', price_date: '2026-06-24', petrol_price: 111.65, diesel_price: 98.30 },
  { city: 'pune', price_date: '2026-06-23', petrol_price: 111.71, diesel_price: 98.37 },
  { city: 'pune', price_date: '2026-06-22', petrol_price: 111.71, diesel_price: 98.37 },
  { city: 'pune', price_date: '2026-06-21', petrol_price: 111.71, diesel_price: 98.37 },
  { city: 'pune', price_date: '2026-06-20', petrol_price: 111.71, diesel_price: 98.37 },
  { city: 'pune', price_date: '2026-06-19', petrol_price: 111.49, diesel_price: 98.37 },
  { city: 'pune', price_date: '2026-06-17', petrol_price: 111.49, diesel_price: 98.15 },
  { city: 'pune', price_date: '2026-06-16', petrol_price: 111.49, diesel_price: 98.15 },
  { city: 'pune', price_date: '2026-06-15', petrol_price: 111.49, diesel_price: 98.15 },
  { city: 'pune', price_date: '2026-06-14', petrol_price: 111.49, diesel_price: 98.15 },
  { city: 'pune', price_date: '2026-06-13', petrol_price: 111.49, diesel_price: 98.15 },
  { city: 'pune', price_date: '2026-06-12', petrol_price: 111.49, diesel_price: 98.15 },
  { city: 'pune', price_date: '2026-06-11', petrol_price: 111.49, diesel_price: 98.15 },
  { city: 'pune', price_date: '2026-06-10', petrol_price: 111.78, diesel_price: 98.44 }
];

async function seed() {
  console.log('🌱 Starting database seeding for Pune historical prices...');
  try {
    const { successCount, errorCount } = await FuelPriceService.savePricesBulk(puneHistoryData);
    console.log(`✅ Seeding complete. Successfully inserted/updated ${successCount} records for Pune.`);
    if (errorCount > 0) {
      console.warn(`⚠️ Warning: ${errorCount} records encountered errors during seeding.`);
    }
  } catch (error) {
    console.error('❌ Seeding failed with fatal error:', error);
    process.exit(1);
  }
}

seed().then(() => process.exit(0));
