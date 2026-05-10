import assert from 'node:assert/strict';

import { parseTreasureValue } from './lock-helper.js';

const validCases = [
  ['42', 42],
  [' 17 ', 17],
  ['0', 0],
];

validCases.forEach(([input, expected]) => {
  assert.equal(parseTreasureValue(input), expected, `${input} should parse as ${expected}`);
});

const invalidCases = ['', '   ', '12abc', '12.5', '0x10', '1e2', null, undefined];

invalidCases.forEach((input) => {
  assert.equal(parseTreasureValue(input), null, `${String(input)} should be rejected`);
});

console.log('treasure-value parser rejects partial numeric inputs');
