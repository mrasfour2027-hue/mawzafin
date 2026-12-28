/**
 * Arabic counts. A count is not "N + plural": one and two have their own words,
 * three to ten take the plural, eleven and up go back to the singular.
 */
export type CountForms = { zero?: string; one: string; two: string; few: string; many: string };

export function arabicCount(count: number, forms: CountForms): string {
    const n = Math.max(0, Math.round(count));
    if (n === 0) return forms.zero ?? forms.many.replace('{n}', '0');
    if (n === 1) return forms.one;
    if (n === 2) return forms.two;
    if (n <= 10) return forms.few.replace('{n}', String(n));
    return forms.many.replace('{n}', String(n));
}

export const shopsCount = (n: number) => arabicCount(n, {
    zero: 'مفيش محلات في منطقتنا',
    one: 'محل واحد في منطقتنا',
    two: 'محلين في منطقتنا',
    few: '{n} محلات في منطقتنا',
    many: '{n} محل في منطقتنا',
});

export const searchCount = (n: number) => arabicCount(n, {
    zero: 'مفيش نتائج للبحث',
    one: 'نتيجة واحدة للبحث',
    two: 'نتيجتين للبحث',
    few: '{n} نتائج للبحث',
    many: '{n} نتيجة للبحث',
});

export const activeCount = (n: number) => arabicCount(n, {
    zero: 'مفيش حد نشط دلوقتي',
    one: 'واحد نشط دلوقتي',
    two: 'اتنين نشطين دلوقتي',
    few: '{n} نشط دلوقتي',
    many: '{n} نشط دلوقتي',
});

export const offersCount = (n: number) => arabicCount(n, {
    zero: 'مفيش عروض شغّالة',
    one: 'عرض واحد شغّال',
    two: 'عرضين شغّالين',
    few: '{n} عروض شغّالة',
    many: '{n} عرض شغّال',
});

export const reviewsCount = (n: number) => arabicCount(n, {
    zero: 'لسه مفيش تقييم',
    one: 'تقييم واحد',
    two: 'تقييمين',
    few: '{n} تقييمات',
    many: '{n} تقييم',
});

export const reviewsCountParen = (n: number) => `(${reviewsCount(n)})`;

export const membersCount = (n: number) => arabicCount(n, {
    zero: 'مفيش مشاركين',
    one: 'مشارك واحد',
    two: 'مشاركين',
    few: '{n} مشاركين',
    many: '{n} مشارك',
});

/**
 * Search text the way people type it: same letters, different spelling.
 * أ إ آ ا are one letter, ى and ي are one letter, ة and ه are one letter,
 * the little marks above the letters are dropped, and Latin is lowercased.
 */
export function normalizeArabic(text: string): string {
    return (text || '')
        .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
        .replace(/[أإآٱ]/g, 'ا')
        .replace(/ى/g, 'ي')
        .replace(/ؤ/g, 'و')
        .replace(/ئ/g, 'ي')
        .replace(/ة/g, 'ه')
        .toLowerCase()
        .trim();
}

/** الأرقام العربية الهندية: ٢٥ بدل 25 */
const AR_DIGITS_MAP = '٠١٢٣٤٥٦٧٨٩';
export function arabicNumber(value: number): string {
    return String(Math.max(0, Math.round(value))).replace(/\d/g, (d) => AR_DIGITS_MAP[Number(d)]);
}
