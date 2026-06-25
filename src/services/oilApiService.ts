import axios from 'axios';

export interface OilPriceResult {
  cityState: string;
  petrolPrice: number;
  priceDate: string; // "YYYY-MM-DD HH:mm:ss"
  createdDate: string;
  petrolChange: number;
  dieselPrice: number;
  dieselChange: number;
  ID: number;
  type: string;
  isActive: number;
  seoname: string;
}

export interface OilApiResponse {
  results: OilPriceResult[];
}

export class OilApiService {
  private static readonly BASE_URL = 'https://mfapps.indiatimes.com/ET_Calculators/oilprice.htm';
  private static readonly TIMEOUT_MS = 5000;
  private static readonly MAX_RETRIES = 3;

  /**
   * Fetches all live and historical price logs returned from the Times of India API for a city.
   * Implements retry logic with exponential backoff.
   */
  static async fetchLivePricesAll(city: string): Promise<OilPriceResult[] | null> {
    const formattedCity = city.toLowerCase().trim();
    const url = `${this.BASE_URL}?citystate=${encodeURIComponent(formattedCity)}`;
    let attempt = 1;
    let delay = 1000; // 1 second initial delay

    while (attempt <= this.MAX_RETRIES) {
      try {
        console.log(`[OilApiService] Fetching price logs for '${formattedCity}' (Attempt ${attempt}/${this.MAX_RETRIES})...`);
        
        const response = await axios.get<OilApiResponse>(url, {
          timeout: this.TIMEOUT_MS,
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            'Accept': 'application/json',
          },
        });

        if (!response.data || !response.data.results || !Array.isArray(response.data.results)) {
          console.warn(`[OilApiService] Invalid API response format for city '${formattedCity}':`, response.data);
          return null;
        }

        const results = response.data.results;
        if (results.length === 0) {
          console.warn(`[OilApiService] No price data returned from API for city '${formattedCity}'`);
          return null;
        }

        // Map and clean all records
        return results.map(record => ({
          ...record,
          petrolPrice: Number(record.petrolPrice),
          dieselPrice: Number(record.dieselPrice),
          petrolChange: Number(record.petrolChange),
          dieselChange: Number(record.dieselChange),
        }));

      } catch (error: any) {
        console.error(`[OilApiService] Error fetching price for '${formattedCity}' on attempt ${attempt}:`, error.message);
        
        if (attempt === this.MAX_RETRIES) {
          console.error(`[OilApiService] Failed to fetch live price after ${this.MAX_RETRIES} attempts.`);
          return null;
        }

        // Wait before retrying
        await new Promise(resolve => setTimeout(resolve, delay));
        attempt++;
        delay *= 2; // Exponential backoff
      }
    }

    return null;
  }

  /**
   * Helper to fetch just the latest single active price log for today view.
   */
  static async fetchLivePrice(city: string): Promise<OilPriceResult | null> {
    const allPrices = await this.fetchLivePricesAll(city);
    if (!allPrices || allPrices.length === 0) return null;

    // Return the first active result, or fallback to the first element
    return allPrices.find(r => r.isActive === 1) || allPrices[0];
  }
}
