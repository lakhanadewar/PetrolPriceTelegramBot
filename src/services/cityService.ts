import Fuse from 'fuse.js';
import cities from '../../data/cities.json';

export interface CitySearchResult {
  exactMatch: boolean;
  city: string | null;
  suggestions: string[];
}

export class CityService {
  private static fuseInstance: Fuse<string> | null = null;

  /**
   * Helper to format city names nicely for display (e.g. "new-delhi" -> "New Delhi")
   */
  static toDisplayName(city: string): string {
    if (!city) return '';
    return city
      .split('-')
      .map(word => {
        // Special case handling for minor words or abbreviations if any, otherwise standard capitalize
        if (word === 'csm') return 'CSM';
        if (word === 'and') return 'and';
        return word.charAt(0).toUpperCase() + word.slice(1);
      })
      .join(' ');
  }

  /**
   * Initializes the Fuse.js search instance lazily.
   */
  private static getFuse(): Fuse<string> {
    if (!this.fuseInstance) {
      this.fuseInstance = new Fuse(cities, {
        includeScore: true,
        threshold: 0.4, // Levenshtein-based fuzzy threshold
        distance: 100,  // Determines how close the match must be
        minMatchCharLength: 2,
      });
    }
    return this.fuseInstance;
  }

  /**
   * Searches for a city.
   * 1. Checks for an exact case-insensitive match.
   * 2. If not found, runs fuzzy search and returns suggestions.
   */
  static searchCity(query: string): CitySearchResult {
    const cleanQuery = query.toLowerCase().trim().replace(/\s+/g, '-');
    
    // 1. Exact case-insensitive match
    if (cities.includes(cleanQuery)) {
      return {
        exactMatch: true,
        city: cleanQuery,
        suggestions: [],
      };
    }

    // Try a soft exact match (e.g., removing spaces/hyphens or checking if query is inside the city name)
    const softMatch = cities.find(c => c.replace(/-/g, '') === cleanQuery.replace(/-/g, ''));
    if (softMatch) {
      return {
        exactMatch: true,
        city: softMatch,
        suggestions: [],
      };
    }

    // 2. Fuzzy search using Fuse.js
    const fuse = this.getFuse();
    const results = fuse.search(query.trim());

    // Filter and map suggestions (take top 3 matches)
    const suggestions = results
      .slice(0, 3)
      .map(result => result.item);

    return {
      exactMatch: false,
      city: null,
      suggestions,
    };
  }

  /**
   * Check if a city is in our master list.
   */
  static isValidCity(city: string): boolean {
    return cities.includes(city.toLowerCase().trim());
  }

  /**
   * Get all available cities.
   */
  static getAllCities(): string[] {
    return cities;
  }
}
