// Scheme and engine text fields are stored bilingually as { en, hi } objects.
// These helpers pick the right language with a safe fallback.
export const pickLang = (value, lang = 'hi') => {
  if (value == null) return '';
  if (typeof value === 'object' && !Array.isArray(value)) {
    return value[lang] ?? value.en ?? value.hi ?? '';
  }
  return String(value);
};

export const pickList = (list, lang = 'hi') =>
  Array.isArray(list) ? list.map((v) => pickLang(v, lang)).filter(Boolean) : [];
