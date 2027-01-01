function normalizeWords(value) {
  return String(value ?? '')
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

function meaningfulWords(value) {
  const ignored = new Set([
    'and',
    'at',
    'card',
    'credit',
    'debit',
    'from',
    'inc',
    'llc',
    'payment',
    'purchase',
    'store',
    'the',
    'to',
  ]);
  return normalizeWords(value).filter((word) => !ignored.has(word));
}

function isCategoryMatch(categoryName, text) {
  const categoryWords = meaningfulWords(categoryName);
  if (categoryWords.length === 0) return false;

  const textWords = new Set(meaningfulWords(text));
  return categoryWords.every((word) => textWords.has(word));
}

export function inferCategoryId({ description, merchantName, categories }) {
  const candidates = categories.filter((category) => category.parentId != null);
  const text = [merchantName, description].filter(Boolean).join(' ');

  const matches = candidates.filter((category) =>
    isCategoryMatch(category.name, text)
  );

  if (matches.length !== 1) return null;
  return matches[0].id;
}
