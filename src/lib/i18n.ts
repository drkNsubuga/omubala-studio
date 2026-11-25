import i18nJson from '../../data/i18n.json';

export type Locale = 'en' | 'lg';
export type Dict = Record<Locale, Record<string, string>>;

// TODO(cultural-review): Luganda (lg) strings in data/i18n.json are TBC.
export const dictionary: Dict = { en: i18nJson.en, lg: i18nJson.lg };

/** Look up `key` in `locale`, falling back to `en`, then to the key itself. */
export function t(dict: Dict, locale: Locale, key: string): string {
  const own = dict[locale]?.[key];
  if (typeof own === 'string' && own.length > 0) return own;
  const en = dict.en?.[key];
  if (typeof en === 'string' && en.length > 0) return en;
  return key;
}
