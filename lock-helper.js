const diacriticPattern = /\p{Diacritic}/gu;

export const ALL_WORDS = [
  'Arbre',
  'Nazareth',
  'Nodal',
  'Alea',
  'Ymagier',
  'Anchor',
  'Pencil',
  'Heater',
  'Moon',
  'Siella',
  'Lingerie',
  'Western',
];

export const TARGET_SEQUENCE = ['Arbre', 'Nazareth', 'Alea', 'Nodal', 'Ymagier', 'Anchor'];

export function normalizeWord(value) {
  const stringValue = typeof value === 'string' ? value : String(value ?? '');
  return stringValue
    .normalize('NFD')
    .replace(diacriticPattern, '')
    .trim()
    .toLowerCase();
}

export function parseTreasureValue(value) {
  if (typeof value !== 'string') {
    return null;
  }
  const normalizedValue = value.trim();
  if (!/^\d+$/.test(normalizedValue)) {
    return null;
  }
  return Number.parseInt(normalizedValue, 10);
}
