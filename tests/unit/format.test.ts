import { expect, test } from 'vitest';
import { formatCost, formatDelta, formatDuration, formatNumber, formatPercent, formatRate } from '../../src/core/format';

test.each([
  [0, '0'], [30, '30'], [9999.9, '9,999'], [10_000, '10.0K'], [12_345, '12.3K'], [999_999, '999K'], [1e6, '1.00M'],
  [4_567_000, '4.56M'], [7.89e9, '7.89B'], [1.239e12, '1.23T'], [1e15, '1.00aa'], [1e18, '1.00ab'], [1e93, '1.00ba'], [NaN, '0'],
])('%d is shown as %s', (value, text) => expect(formatNumber(value)).toBe(text));

test('costs round up, rates keep small decimals, and changes are signed', () => {
  expect(formatCost(17.25)).toBe('18');
  expect([1, 1.25, 99.96, 250, 0].map(formatRate)).toEqual(['1', '1.3', '100', '250', '0']);
  expect([1234, -30, 0.01, 12_000].map(formatDelta)).toEqual(['+1,234/s', '−30/s', '±0', '+12.0K/s']);
  expect([0.25, -0.25, 0].map(formatPercent)).toEqual(['+25%', '−25%', '0%']);
  expect([45, 60, 1500, 3600, 9000].map(formatDuration)).toEqual(['45 seconds', '1 minute', '25 minutes', '1 hour', '2 hours 30 min']);
});
