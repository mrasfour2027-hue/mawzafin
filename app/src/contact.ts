/**
 * التواصل: جروب الدعم على واتساب.
 * رقم صاحب التطبيق مش موجود في التطبيق خالص — لا في الكود ولا في أي لينك.
 */

import { latestVersion } from './update';

export const CONTACT = {
    /** لينك جروب الدعم على واتساب، نضيف من غير باراميترات التتبع */
    group: 'https://chat.whatsapp.com/KMvVCTMvrRC0e1L7FkNMRU',
    /** نفس الجروب باللينك اللي صاحب التطبيق بعته بالحرف لزرار «كلّمنا على واتساب» */
    groupShare: 'https://chat.whatsapp.com/KMvVCTMvrRC0e1L7FkNMRU?s=cl&p=a&iam=2',
    /** اللي بيتعرض على الزرار */
    label: 'جروب الدعم',
    /** تليجرام صاحب التطبيق نفسه — مش بوت. اللي بيدوس «كلّمنا» يوصل له هو */
    telegram: 'https://t.me/MrAhhmed',
};

export function contactLink(): string {
    return CONTACT.group;
}

/**
 * لينك تليجرام من جوه التطبيق = حساب صاحب التطبيق، مش بوت.
 * الحساب الشخصي مش بياخد ?start ولا ?text، والسياق بيوصل عبر رسالة التطبيق نفسها.
 */
export function telegramLink(_text?: string): string {
    return CONTACT.telegram;
}

/** أزرار «تواصل» في السمسار ومستعمل بتفتح محادثة صاحب التطبيق على تليجرام. */
export const BOT = { url: 'https://t.me/MrAhhmed' };

/**
 * لينك التواصل مع الإعلان: بنفتح محادثة صاحب التطبيق على طول.
 * الحساب الشخصي مش بياخد ?start، وتفاصيل الإعلان بتوصل له من رسالة tg_log نفسها.
 */
export function botAdLink(_kind: 'sell' | 'market', _id: string): string {
    return BOT.url;
}

/** صيغة الإعلان اللي بتوصل لصاحب التطبيق على تليجرام لما حد يدوس «تواصل معي». */
export function adTelegramText(lines: { section: string; title: string; details?: string; price?: string; by?: string; when?: string; link?: string }): string {
    const rows = [
        'أنا من تطبيق الموظفين',
        `القسم: ${lines.section}`,
        `الإعلان: ${lines.title}`,
    ];
    if (lines.details) rows.push(`التفاصيل: ${lines.details}`);
    if (lines.price) rows.push(`السعر: ${lines.price}`);
    if (lines.by) rows.push(`الناشر: ${lines.by}`);
    if (lines.when) rows.push(`وقت النشر: ${lines.when}`);
    if (lines.link) rows.push(`اللينك: ${lines.link}`);
    return rows.join('\n');
}

/** نفس فتح لينك الجروب، بس لأي لينك برّه التطبيق. */
export function openLink(link: string, fallbacks: string[] = []): Promise<boolean> {
    const bridge = nativeBridge();
    if (bridge && typeof bridge.open === 'function') {
        for (const candidate of [link, ...fallbacks]) {
            try {
                if (bridge.open(candidate) === true) return Promise.resolve(true);
            } catch {
                /* try the next one */
            }
        }
        return Promise.resolve(false);
    }
    const opened = window.open(link, '_blank', 'noopener');
    return Promise.resolve(Boolean(opened));
}

/**
 * Opens a link on the phone and answers whether anything took it.
 *
 * Inside the APK the bridge answers true only when the link really went somewhere, so a caller
 * can hand it the app's own scheme as a fallback: the https invite first, then the app scheme.
 * In a browser it is a plain new tab.
 */
export function openExternal(link: string, fallbacks: string[] = []): Promise<boolean> {
    const bridge = nativeBridge();
    if (bridge && typeof bridge.open === 'function') {
        for (const candidate of [link, ...fallbacks]) {
            try {
                if (bridge.open(candidate) === true) return Promise.resolve(true);
            } catch {
                /* try the next one */
            }
        }
        return Promise.resolve(false);
    }
    const opened = window.open(link, '_blank', 'noopener');
    return Promise.resolve(Boolean(opened));
}

/** يوزر صاحب التطبيق على واتساب — بيتفتح على شات خاص، ومفيش رقمه في أي حتة. */
export const WHATSAPP_USERNAME = 'MrAhmed922';

/**
 * لينك واتساب على يوزر صاحب التطبيق، وفيه رسالة جاهزة في الخانة:
 * تلات سطور بالحرف — «انا من ابلكيشن الموظفين» / «عايز استفسر عن العرض» / كود العرض.
 * الكود بييجي من الكارت اللي اتفتح منه اللينك، مش ثابت.
 */
/** صفحة التحويل اللي على نطاق تاني — الشِل القديم بيبعتها للمتصفح، والمتصفح بيكمّل لوحده. */
export const GO_HOST = 'https://mawzafin-go.surge.sh';

/**
 * لينك زرار واتساب: بيفتح صفحة التحويل بتاعتنا (نطاق مختلف عن التطبيق، فالشِل بيطلّعها للمتصفح)،
 * والصفحة دي بتحوّل لواتساب على يوزر صاحب التطبيق بالرسالة الجاهزة وكود العرض.
 */
export function waOfferLink(code: string): string {
    return `${GO_HOST}/wa${code}`;
}

/** نفس الرسالة الجاهزة، للاختبار ومن غير تحويل. */
export function waOfferText(code: string): string {
    return ['انا من ابلكيشن الموظفين', 'عايز استفسر عن العرض', `#${code}`].join('\n');
}

/** رابط مجموعة واتساب: الكود اللي في آخر اللينك بيفتح الجروب جوه التطبيق نفسه. */
export const WHATSAPP_GROUP_CODE = 'KMvVCTMvrRC0e1L7FkNMRU';
export const WHATSAPP_APP_LINK = 'whatsapp://chat?code=' + WHATSAPP_GROUP_CODE;

type Bridge = { open?: (link: string) => boolean; version?: () => string };

function nativeBridge(): Bridge | null {
    const candidate = (window as unknown as { MwNative?: Bridge }).MwNative;
    return candidate && typeof candidate === 'object' ? candidate : null;
}

/** يفتح لينك الجروب. بيرجع false لو مفيش حاجة على الجهاز تقدر تفتحه. */
export function openContact(): Promise<boolean> {
    const link = contactLink();
    const bridge = nativeBridge();
    if (bridge && typeof bridge.open === 'function') {
        try {
            return Promise.resolve(bridge.open(link) === true);
        } catch (problem) {
            return Promise.resolve(false);
        }
    }
    const opened = window.open(link, '_blank', 'noopener');
    return Promise.resolve(Boolean(opened));
}

declare const __BUILD_DATE__: string | undefined;

/** تاريخ البيلد نفسه، بيتحط وقت الـ build (يوم-شهر-سنة) */
export const WEB_BUILD = typeof __BUILD_DATE__ === 'string' && __BUILD_DATE__ ? __BUILD_DATE__ : '20-12-2026';

export function appVersionLabel(): string {
    const bridge = nativeBridge();
    if (bridge && typeof bridge.version === 'function') {
        try {
            const version = bridge.version();
            if (version) return version;
        } catch (problem) {
            // fall through to the web build
        }
    }
    return latestVersion() || WEB_BUILD;
}
