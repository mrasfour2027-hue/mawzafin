/**
 * «فيه نسخة جديدة»: كل مرة التطبيق يفتح بيسأل version.json على السيرفر،
 * ويقارن آخر إصدار منزّل على الموقع بالنسخة اللي متسطّبة على الموبايل.
 * لو اللي على الموبايل أقدم، بيطلع شريط فوق كل الشاشات بيوديه على صفحة التنزيل.
 */
const VERSION_URL = 'https://mrasfour2027-hue.github.io/mawzafin/version.json';
export const SITE_URL = 'https://mrasfour2027-hue.github.io/mawzafin/';

export type UpdateState = { latest: string; installed: string } | null;

/** آخر إصدار شافه التطبيق على الموقع، عشان شاشة «حسابي» توري رقم النسخة الحقيقي مش تاريخ البيلد. */
let latestSeen = '';

export function latestVersion(): string {
    return latestSeen;
}

/** النسخة المتسطّبة، من الجسر بتاع الأبلكيشن. فاضي لو إحنا في المتصفح. */
export function installedVersion(): string {
    const bridge = (window as unknown as { MwNative?: { version?: () => string } }).MwNative;
    if (!bridge || typeof bridge.version !== 'function') return '';
    try {
        return String(bridge.version() || '').trim();
    } catch {
        return '';
    }
}

export function hasShell(): boolean {
    const bridge = (window as unknown as { MwNative?: unknown }).MwNative;
    if (bridge && typeof bridge === 'object') return true;
    // أبلكيشن أندرويد قديم جدًا ومفيهوش جسر: الويب فيو بيعرّف نفسه بـ«wv» في الـUA
    return /; wv\)/.test(navigator.userAgent || '');
}

/** 1.27 → 1027، عشان المقارنة تبقى بالأرقام مش بالنص. */
function score(version: string): number {
    const parts = String(version).match(/\d+/g);
    if (!parts || !parts.length) return 0;
    return parts.slice(0, 3).reduce((total, part) => total * 1000 + Number(part), 0);
}

/** بيرجع حالة التحديث لو فيه إصدار أحدث على الموقع، وإلا null. */
export async function checkForUpdate(): Promise<UpdateState> {
    if (!hasShell()) return null;
    let latest = '';
    try {
        const response = await fetch(`${VERSION_URL}?t=${Date.now()}`, { cache: 'no-store' });
        if (!response.ok) return null;
        const info = await response.json() as { versionName?: string; versionCode?: number };
        latest = String(info.versionName || (info.versionCode ? String(info.versionCode) : '')).trim();
    } catch {
        return null;
    }
    if (!latest) return null;
    latestSeen = latest;
    const installed = installedVersion();
    // جسر قديم مش بيرجّع نسخة خالص: ده يعني أبلكيشن أقدم من اللي فيه version()، فهو محتاج تحديث
    if (!installed) return { latest, installed: '' };
    return score(installed) < score(latest) ? { latest, installed } : null;
}
