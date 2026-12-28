/**
 * One place that turns whatever a shop owner typed into links that actually work.
 * «012 82220001», «٠١٢٨٢٢٢٠٠٠١» and «+20 128 222 0001» all end up as the same
 * international number, and a value that cannot be salvaged gets no link at all.
 */
const ARABIC = '٠١٢٣٤٥٦٧٨٩';
const PERSIAN = '۰۱۲۳۴۵۶۷۸۹';

export type PhoneLinks = {
    /** true only when the number came out as a usable Egyptian international number */
    ok: boolean;
    /** what to show on screen: the international form, or what he typed if it is unusable */
    display: string;
    /** international form with a plus, for tel: */
    tel: string;
    /** digits only, for wa.me */
    wa: string;
};

export function phoneLinks(raw: string): PhoneLinks {
    const text = (raw || '').trim();
    const latin = text
        .replace(/[٠-٩]/g, (digit) => String(ARABIC.indexOf(digit)))
        .replace(/[۰-۹]/g, (digit) => String(PERSIAN.indexOf(digit)));
    let digits = latin.replace(/[^0-9]/g, '');
    if (digits.startsWith('00')) digits = digits.slice(2);
    if (!digits.startsWith('20')) {
        if (digits.startsWith('0')) digits = '20' + digits.slice(1);
        else if (digits.length === 10 && digits.startsWith('1')) digits = '20' + digits;
    }
    const ok = /^20[0-9]{9,10}$/.test(digits);
    if (!ok) return { ok: false, display: text, tel: '', wa: '' };
    return { ok: true, display: '+' + digits, tel: 'tel:+' + digits, wa: 'https://wa.me/' + digits };
}

/** WhatsApp link that opens a chat with this number, with the shop's line ready to send. */
export function whatsappTo(links: PhoneLinks, text: string): string {
    if (!links.ok) return '';
    return links.wa + '?text=' + encodeURIComponent(text);
}
