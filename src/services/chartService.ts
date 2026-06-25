import axios from 'axios';
import { FuelPriceRecord } from './fuelPriceService';
import { CityService } from './cityService';

export type FuelType = 'petrol' | 'diesel' | 'both';

export class ChartService {
  private static readonly CHART_WIDTH = 800;
  private static readonly CHART_HEIGHT = 450;
  private static readonly QUICKCHART_URL = 'https://quickchart.io/chart';

  /**
   * Generates a high-quality price trend chart for a city and returns the image as a Buffer.
   * Leverages QuickChart.io API to render standard Chart.js configurations in a completely
   * serverless-friendly, binary-free manner.
   */
  static async generateChart(
    city: string,
    records: FuelPriceRecord[],
    fuelType: FuelType
  ): Promise<Buffer> {
    const cityName = CityService.toDisplayName(city);
    
    // 1. Prepare standard Chart.js labels (dates) in "DD MMM" format
    const labels = records.map(r => {
      const d = new Date(r.price_date);
      return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
    });

    const datasets: any[] = [];

    // 2. Add Petrol Dataset
    if (fuelType === 'petrol' || fuelType === 'both') {
      datasets.push({
        label: 'Petrol (₹/L)',
        data: records.map(r => r.petrol_price),
        borderColor: '#00d2ff', // Electric Teal/Blue
        backgroundColor: 'rgba(0, 210, 255, 0.08)',
        fill: true,
        tension: 0.3,
        borderWidth: 3,
        pointRadius: 4,
        pointBackgroundColor: '#00d2ff',
        pointBorderColor: '#ffffff',
        pointBorderWidth: 1,
      });
    }

    // 3. Add Diesel Dataset
    if (fuelType === 'diesel' || fuelType === 'both') {
      datasets.push({
        label: 'Diesel (₹/L)',
        data: records.map(r => r.diesel_price),
        borderColor: '#ff9f40', // Vivid Orange
        backgroundColor: 'rgba(255, 159, 64, 0.08)',
        fill: true,
        tension: 0.3,
        borderWidth: 3,
        pointRadius: 4,
        pointBackgroundColor: '#ff9f40',
        pointBorderColor: '#ffffff',
        pointBorderWidth: 1,
      });
    }

    // 4. Build standard Chart.js configuration
    const chartConfig = {
      type: 'line',
      data: { labels, datasets },
      options: {
        responsive: false,
        devicePixelRatio: 2, // High-resolution output
        plugins: {
          title: {
            display: true,
            text: `Fuel Price Trend in ${cityName}`,
            fontColor: '#1e293b', // Slate 800
            fontSize: 18,
            fontStyle: 'bold',
            fontFamily: "'Helvetica Neue', 'Helvetica', 'Arial', sans-serif",
            padding: 15,
          },
          legend: {
            display: true,
            position: 'bottom',
            labels: {
              boxWidth: 15,
              fontColor: '#475569', // Slate 600
              fontSize: 12,
              fontFamily: "'Helvetica Neue', 'Helvetica', 'Arial', sans-serif",
              padding: 15,
            },
          },
        },
        scales: {
          xAxes: [{
            gridLines: {
              color: '#f1f5f9', // Slate 100
              drawBorder: false,
            },
            ticks: {
              fontColor: '#64748b', // Slate 500
              fontSize: 10,
              maxRotation: 45,
              autoSkip: true,
              maxTicksLimit: 12,
            },
          }],
          yAxes: [{
            gridLines: {
              color: '#e2e8f0', // Slate 200
              drawBorder: false,
            },
            ticks: {
              fontColor: '#64748b', // Slate 500
              fontSize: 11,
              callback: (value: any) => `₹${Number(value).toFixed(1)}`,
            },
          }],
        },
        layout: {
          padding: {
            left: 15,
            right: 15,
            top: 10,
            bottom: 10,
          },
        },
      },
    };

    // 5. Query QuickChart API to render the chart
    try {
      console.log(`[ChartService] Requesting chart rendering from QuickChart API for '${cityName}'...`);
      
      const response = await axios.post(
        this.QUICKCHART_URL,
        {
          width: this.CHART_WIDTH,
          height: this.CHART_HEIGHT,
          backgroundColor: '#ffffff',
          format: 'png',
          chart: chartConfig,
        },
        {
          responseType: 'arraybuffer',
          timeout: 10000, // 10 seconds timeout
          headers: {
            'Content-Type': 'application/json',
          },
        }
      );

      console.log('[ChartService] Chart rendering succeeded.');
      return Buffer.from(response.data);

    } catch (error: any) {
      console.error('[ChartService] Error rendering chart via QuickChart API:', error.message);
      throw new Error(`Failed to generate price trend chart: ${error.message}`);
    }
  }
}
