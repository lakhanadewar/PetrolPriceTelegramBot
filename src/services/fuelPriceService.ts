import { supabase } from './supabaseService';

export interface FuelPriceRecord {
  id?: number;
  city: string;
  price_date: string; // YYYY-MM-DD
  petrol_price: number;
  diesel_price: number;
  created_at?: string;
}

export class FuelPriceService {
  /**
   * Saves a single fuel price record. Ignores duplicates on conflict (city, price_date).
   */
  static async savePrice(record: FuelPriceRecord): Promise<void> {
    try {
      const formattedRecord = {
        city: record.city.toLowerCase().trim(),
        price_date: record.price_date,
        petrol_price: record.petrol_price,
        diesel_price: record.diesel_price,
      };

      const { error } = await supabase
        .from('fuel_prices')
        .upsert(formattedRecord, {
          onConflict: 'city,price_date',
          ignoreDuplicates: true, // ON CONFLICT DO NOTHING
        });

      if (error) {
        console.error(`[FuelPriceService] Error saving price for ${record.city} on ${record.price_date}:`, error.message);
        throw error;
      }
    } catch (error) {
      console.error('[FuelPriceService] Exception in savePrice:', error);
      throw error;
    }
  }

  /**
   * Saves a bulk list of fuel price records in chunks. Ignores duplicates on conflict (city, price_date).
   * Splitting into chunks (e.g., 100) prevents hitting request size limits.
   */
  static async savePricesBulk(records: FuelPriceRecord[]): Promise<{ successCount: number; errorCount: number }> {
    let successCount = 0;
    let errorCount = 0;
    const chunkSize = 100;

    const cleanRecords = records.map(r => ({
      city: r.city.toLowerCase().trim(),
      price_date: r.price_date.substring(0, 10), // Extract YYYY-MM-DD
      petrol_price: r.petrol_price,
      diesel_price: r.diesel_price,
    }));

    for (let i = 0; i < cleanRecords.length; i += chunkSize) {
      const chunk = cleanRecords.slice(i, i + chunkSize);
      try {
        const { error } = await supabase
          .from('fuel_prices')
          .upsert(chunk, {
            onConflict: 'city,price_date',
            ignoreDuplicates: true,
          });

        if (error) {
          console.error(`[FuelPriceService] Error in bulk upsert batch starting at index ${i}:`, error.message);
          errorCount += chunk.length;
        } else {
          successCount += chunk.length;
        }
      } catch (error) {
        console.error(`[FuelPriceService] Exception in bulk upsert batch starting at index ${i}:`, error);
        errorCount += chunk.length;
      }
    }

    return { successCount, errorCount };
  }

  /**
   * Fetches fuel prices for a city on a specific date.
   */
  static async getPriceForDate(city: string, date: string): Promise<FuelPriceRecord | null> {
    try {
      const formattedCity = city.toLowerCase().trim();
      const formattedDate = date.substring(0, 10); // Ensure YYYY-MM-DD

      const { data, error } = await supabase
        .from('fuel_prices')
        .select('*')
        .eq('city', formattedCity)
        .eq('price_date', formattedDate)
        .maybeSingle();

      if (error) {
        console.error(`[FuelPriceService] Error fetching price for ${formattedCity} on ${formattedDate}:`, error.message);
        throw error;
      }

      return data;
    } catch (error) {
      console.error(`[FuelPriceService] Exception in getPriceForDate:`, error);
      return null;
    }
  }

  /**
   * Fetches historical prices for a city going back a certain number of days.
   * Returns records sorted by date ascending.
   */
  static async getHistoricalPrices(city: string, daysLimit: number): Promise<FuelPriceRecord[]> {
    try {
      const formattedCity = city.toLowerCase().trim();
      
      // Calculate start date
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - daysLimit);
      const startDateString = startDate.toISOString().split('T')[0];

      const { data, error } = await supabase
        .from('fuel_prices')
        .select('*')
        .eq('city', formattedCity)
        .gte('price_date', startDateString)
        .order('price_date', { ascending: true });

      if (error) {
        console.error(`[FuelPriceService] Error fetching history for ${formattedCity} (last ${daysLimit} days):`, error.message);
        throw error;
      }

      return data || [];
    } catch (error) {
      console.error(`[FuelPriceService] Exception in getHistoricalPrices:`, error);
      return [];
    }
  }

  /**
   * Fetches historical prices for a city between start and end dates (inclusive).
   * Returns records sorted by date ascending.
   */
  static async getHistoricalPricesRange(city: string, startDate: string, endDate: string): Promise<FuelPriceRecord[]> {
    try {
      const formattedCity = city.toLowerCase().trim();
      const formattedStart = startDate.substring(0, 10);
      const formattedEnd = endDate.substring(0, 10);

      const { data, error } = await supabase
        .from('fuel_prices')
        .select('*')
        .eq('city', formattedCity)
        .gte('price_date', formattedStart)
        .lte('price_date', formattedEnd)
        .order('price_date', { ascending: true });

      if (error) {
        console.error(`[FuelPriceService] Error fetching range history for ${formattedCity} (${formattedStart} to ${formattedEnd}):`, error.message);
        throw error;
      }

      return data || [];
    } catch (error) {
      console.error(`[FuelPriceService] Exception in getHistoricalPricesRange:`, error);
      return [];
    }
  }
}
