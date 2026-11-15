// Legacy saves may contain numeric strings. Canonicalize before any addition;
// arrays, booleans, fractional/negative values are not attribute allocations.
export function canonicalAttributes(input = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const result = {};
  for (const key of ['str', 'dex', 'vit', 'eng']) {
    const value = input[key] === undefined ? 0 : input[key];
    if (typeof value !== 'number' && !(typeof value === 'string' && value.trim())) return null;
    const number = Number(value);
    if (!Number.isSafeInteger(number) || number < 0) return null;
    result[key] = number;
  }
  return result;
}
