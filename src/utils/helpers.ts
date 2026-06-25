/**
 * Formats a raw price value to a currency string.
 * e.g., 104.52 -> "₹104.52/L"
 */
export function formatPrice(price: number | string | null | undefined): string {
  if (price === null || price === undefined || price === '') return 'N/A';
  const num = typeof price === 'number' ? price : parseFloat(price);
  if (isNaN(num)) return 'N/A';
  return `₹${num.toFixed(2)}/L`;
}

/**
 * Formats a price change value with up/down arrows or neutral indicator.
 * e.g., 0.15 -> " (▲ +₹0.15)", -0.10 -> " (▼ -₹0.10)", 0 -> " (no change)"
 */
export function formatPriceChange(change: number | string | null | undefined): string {
  if (change === null || change === undefined || change === '') return '';
  const num = typeof change === 'number' ? change : parseFloat(change);
  if (isNaN(num)) return '';
  
  if (num > 0) {
    return ` 📈 (+₹${num.toFixed(2)})`;
  } else if (num < 0) {
    // num is negative, so we use absolute value for printing
    return ` 📉 (-₹${Math.abs(num).toFixed(2)})`;
  } else {
    return ' ➖ (no change)';
  }
}

/**
 * Formats a date string or Date object into a readable Indian Standard Date.
 * e.g., "2026-06-25 00:00:00.0" -> "25 Jun 2026"
 */
export function formatDate(dateVal: string | Date | null | undefined): string {
  if (!dateVal) return 'N/A';
  try {
    const d = typeof dateVal === 'string' ? new Date(dateVal.replace(/-/g, '/')) : dateVal;
    if (isNaN(d.getTime())) return 'N/A';
    return d.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch (e) {
    return 'N/A';
  }
}

/**
 * Parses a date range to check if end date is after or equal to start date.
 */
export function isValidDateRange(startDateStr: string, endDateStr: string): boolean {
  try {
    const start = new Date(startDateStr);
    const end = new Date(endDateStr);
    return end.getTime() >= start.getTime();
  } catch (e) {
    return false;
  }
}
