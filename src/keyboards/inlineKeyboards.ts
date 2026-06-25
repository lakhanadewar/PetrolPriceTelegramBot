import { Markup } from 'telegraf';
import { CityService } from '../services/cityService';

export class InlineKeyboards {
  /**
   * Generates the main menu keyboard.
   */
  static mainMenu() {
    return Markup.inlineKeyboard([
      [
        Markup.button.callback('⛽ Today\'s Price', 'menu:today'),
        Markup.button.callback('📅 Historical Price', 'menu:history'),
      ],
      [
        Markup.button.callback('📈 Price Graph', 'menu:graph'),
        Markup.button.callback('🔄 Change City', 'menu:change_city'),
      ],
      [
        Markup.button.callback('ℹ️ Help', 'menu:help')
      ]
    ]);
  }

  /**
   * Generates suggestions buttons for fuzzy matching.
   */
  static citySuggestions(suggestions: string[]) {
    const buttons = suggestions.map(city => [
      Markup.button.callback(`✅ ${CityService.toDisplayName(city)}`, `setcity:${city}`)
    ]);
    
    // Add "None of these" button at the end
    buttons.push([
      Markup.button.callback('❌ None of these', 'setcity:none')
    ]);

    return Markup.inlineKeyboard(buttons);
  }

  /**
   * Generates fuel type selection buttons for price graphs.
   */
  static graphFuelType() {
    return Markup.inlineKeyboard([
      [
        Markup.button.callback('⛽ Petrol', 'gt:petrol'),
        Markup.button.callback('🛢 Diesel', 'gt:diesel'),
        Markup.button.callback('⛽🛢 Both', 'gt:both')
      ],
      [
        Markup.button.callback('⬅️ Back to Menu', 'menu:main')
      ]
    ]);
  }

  /**
   * Generates time range selection buttons for graphs, carrying the fuel type.
   */
  static graphRange(fuelType: string) {
    return Markup.inlineKeyboard([
      [
        Markup.button.callback('Last 7 Days', `gr:${fuelType}:7`),
        Markup.button.callback('Last 30 Days', `gr:${fuelType}:30`)
      ],
      [
        Markup.button.callback('Last 90 Days', `gr:${fuelType}:90`),
        Markup.button.callback('Custom Range', `gr:${fuelType}:custom`)
      ],
      [
        Markup.button.callback('⬅️ Back', 'menu:graph')
      ]
    ]);
  }

  /**
   * Reusable, stateless Inline Calendar Builder.
   * Generates a monthly calendar grid.
   * @param year The year (e.g. 2026)
   * @param month The month (1-12)
   * @param prefix The callback prefix (e.g. "cal:nav", "gc_start", "gc_end")
   * @param extraData Optional extra string to embed (keeps under 64 bytes total)
   */
  static createCalendar(year: number, month: number, prefix: string, extraData = '') {
    const monthsList = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ];

    // Build header row: [<] [Month Year] [>]
    // Prev month/year
    let prevMonth = month - 1;
    let prevYear = year;
    if (prevMonth < 1) {
      prevMonth = 12;
      prevYear -= 1;
    }

    // Next month/year
    let nextMonth = month + 1;
    let nextYear = year;
    if (nextMonth > 12) {
      nextMonth = 1;
      nextYear += 1;
    }

    // Format extra data prefix if present
    const dataSuffix = extraData ? `:${extraData}` : '';
    
    // Callback query paths:
    // Navigation: prefix:nav:YEAR-MONTH (e.g., cal:nav:2026-06)
    // Selection: prefix:sel:YEAR-MONTH-DAY (e.g., cal:sel:2026-06-15)
    const keyboardRows: any[] = [
      [
        Markup.button.callback('◀️', `${prefix}:nav:${prevYear}-${String(prevMonth).padStart(2, '0')}${dataSuffix}`),
        Markup.button.callback(`${monthsList[month - 1]} ${year}`, 'cal:ignore'),
        Markup.button.callback('▶️', `${prefix}:nav:${nextYear}-${String(nextMonth).padStart(2, '0')}${dataSuffix}`)
      ],
      // Days of the week header
      ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(day => Markup.button.callback(day, 'cal:ignore'))
    ];

    // Grid of days
    const firstDay = new Date(year, month - 1, 1);
    const startDayOfWeek = firstDay.getDay(); // 0 = Sunday, 1 = Monday...
    const totalDays = new Date(year, month, 0).getDate(); // Total days in this month

    let currentWeek: any[] = [];
    
    // Add empty padding for days before the 1st of the month
    for (let i = 0; i < startDayOfWeek; i++) {
      currentWeek.push(Markup.button.callback(' ', 'cal:ignore'));
    }

    // Add day buttons
    for (let day = 1; day <= totalDays; day++) {
      const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      currentWeek.push(Markup.button.callback(String(day), `${prefix}:sel:${dateStr}${dataSuffix}`));

      if (currentWeek.length === 7) {
        keyboardRows.push(currentWeek);
        currentWeek = [];
      }
    }

    // Pad the remaining days of the last week
    if (currentWeek.length > 0) {
      while (currentWeek.length < 7) {
        currentWeek.push(Markup.button.callback(' ', 'cal:ignore'));
      }
      keyboardRows.push(currentWeek);
    }

    // Add Back to Menu button
    keyboardRows.push([
      Markup.button.callback('⬅️ Back to Menu', 'menu:main')
    ]);

    return Markup.inlineKeyboard(keyboardRows);
  }
}
