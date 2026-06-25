import { CityService } from '../src/services/cityService';
import { OilApiService } from '../src/services/oilApiService';
import { UserService } from '../src/services/userService';
import { FuelPriceService } from '../src/services/fuelPriceService';
import axios from 'axios';

// Mock axios for API tests
jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

// Mock Supabase service
jest.mock('../src/services/supabaseService', () => {
  const mockSingle = jest.fn().mockResolvedValue({ data: null, error: null });
  const mockMaybeSingle = jest.fn().mockResolvedValue({ data: null, error: null });
  const mockSelect = jest.fn().mockReturnValue({
    eq: jest.fn().mockReturnValue({
      eq: jest.fn().mockReturnValue({
        order: jest.fn().mockResolvedValue({ data: [], error: null })
      }),
      maybeSingle: mockMaybeSingle
    }),
    maybeSingle: mockMaybeSingle,
    single: mockSingle
  });

  return {
    supabase: {
      from: jest.fn().mockReturnValue({
        select: mockSelect,
        insert: jest.fn().mockReturnValue({
          select: jest.fn().mockReturnValue({
            single: mockSingle
          })
        }),
        upsert: jest.fn().mockReturnValue({
          select: jest.fn().mockReturnValue({
            single: mockSingle
          })
        })
      })
    }
  };
});

describe('1. CityService Tests', () => {
  test('toDisplayName should format slug-style city names correctly', () => {
    expect(CityService.toDisplayName('ahmedabad')).toBe('Ahmedabad');
    expect(CityService.toDisplayName('new-delhi')).toBe('New Delhi');
    expect(CityService.toDisplayName('amethi-csm-nagar')).toBe('Amethi CSM Nagar');
  });

  test('searchCity should find an exact match case-insensitively', () => {
    const result = CityService.searchCity('ahmedabad');
    expect(result.exactMatch).toBe(true);
    expect(result.city).toBe('ahmedabad');
    expect(result.suggestions).toHaveLength(0);
  });

  test('searchCity should find soft matches (spacing/hyphens variations)', () => {
    const result = CityService.searchCity('New Delhi');
    expect(result.exactMatch).toBe(true);
    expect(result.city).toBe('new-delhi');
  });

  test('searchCity should suggest close matches for typos', () => {
    const result = CityService.searchCity('Ahemdabad');
    expect(result.exactMatch).toBe(false);
    expect(result.city).toBeNull();
    expect(result.suggestions).toContain('ahmedabad');
  });

  test('searchCity should return top suggestions for completely misspelled queries', () => {
    const result = CityService.searchCity('Agraa');
    expect(result.exactMatch).toBe(false);
    expect(result.suggestions).toContain('agra');
  });
});

describe('2. OilApiService Tests (Mocked)', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  test('fetchLivePrice should return parsed prices on successful API call', async () => {
    const mockApiResponse = {
      results: [
        {
          cityState: 'zunheboto',
          petrolPrice: 105.84,
          priceDate: '2026-06-25 00:00:00.0',
          createdDate: '2026-06-25 07:00:54.0',
          petrolChange: 0.1,
          dieselPrice: 97.38,
          dieselChange: -0.05,
          ID: 661068,
          type: 'city',
          isActive: 1,
          seoname: 'zunheboto'
        }
      ]
    };

    mockedAxios.get.mockResolvedValueOnce({ data: mockApiResponse });

    const result = await OilApiService.fetchLivePrice('zunheboto');

    expect(result).not.toBeNull();
    expect(result?.petrolPrice).toBe(105.84);
    expect(result?.dieselPrice).toBe(97.38);
    expect(result?.petrolChange).toBe(0.1);
    expect(result?.dieselChange).toBe(-0.05);
    expect(result?.priceDate).toBe('2026-06-25 00:00:00.0');
  });

  test('fetchLivePrice should retry and succeed on second attempt', async () => {
    const mockApiResponse = {
      results: [
        {
          cityState: 'ahmedabad',
          petrolPrice: 104.52,
          priceDate: '2026-06-25 00:00:00.0',
          createdDate: '2026-06-25 07:00:54.0',
          petrolChange: 0,
          dieselPrice: 90.17,
          dieselChange: 0,
          ID: 12345,
          type: 'city',
          isActive: 1,
          seoname: 'ahmedabad'
        }
      ]
    };

    // Fail first, succeed second
    mockedAxios.get
      .mockRejectedValueOnce(new Error('Network Timeout'))
      .mockResolvedValueOnce({ data: mockApiResponse });

    // Mock setTimeout so we don't actually wait during tests
    const setTimeoutSpy = jest.spyOn(global, 'setTimeout');
    // @ts-ignore
    setTimeoutSpy.mockImplementation((fn) => fn());

    const result = await OilApiService.fetchLivePrice('ahmedabad');

    expect(mockedAxios.get).toHaveBeenCalledTimes(2);
    expect(result).not.toBeNull();
    expect(result?.petrolPrice).toBe(104.52);
    
    setTimeoutSpy.mockRestore();
  });
});
