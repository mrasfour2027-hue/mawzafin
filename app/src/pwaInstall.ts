/**
 * «ثبّت التطبيق»: تثبيت حقيقي على الشاشة الرئيسية من المتصفح نفسه.
 * - كروم وأندرويد: بنمسك حدث beforeinstallprompt وبنفتحه بزرار المستخدم.
 * - آيفون/سفاري: مفيش حدث، فبنوري الخطوات (مشاركة ← إضافة إلى الشاشة الرئيسية).
 * - لو التطبيق متثبت خلاص أو المتصفح مش بيدعم: الزرار مابيظهرش.
 */
type PromptEvent = Event & {
    prompt: () => Promise<void>;
    userChoice?: Promise<{ outcome: 'accepted' | 'dismissed'; platform?: string }>;
};

type Snapshot = {
    /** المتصفح عرض التثبيت فعلاً (كروم/أندرويد) */
    ready: boolean;
    /** التطبيق مفتوح من الشاشة الرئيسية دلوقتي */
    installed: boolean;
    /** آيفون أو آيباد: التثبيت يدوي من قائمة المشاركة */
    ios: boolean;
};

let deferred: PromptEvent | null = null;
let installedNow = false;
const listeners = new Set<() => void>();
let snapshot: Snapshot = { ready: false, installed: false, ios: false };

function isStandalone(): boolean {
    try {
        if (window.matchMedia('(display-mode: standalone)').matches) return true;
        if (window.matchMedia('(display-mode: minimal-ui)').matches) return true;
    } catch (problem) {
        /* ignore */
    }
    return Boolean((navigator as unknown as { standalone?: boolean }).standalone);
}

function isIosDevice(): boolean {
    const ua = navigator.userAgent || '';
    const ios = /iPad|iPhone|iPod/.test(ua);
    // آيباد حديث بيتعرف كـ Mac، وبنفرقه باللمس
    const touchMac = /Macintosh/.test(ua) && (navigator.maxTouchPoints || 0) > 1;
    return ios || touchMac;
}

function publish(): void {
    snapshot = { ready: Boolean(deferred), installed: installedNow || isStandalone(), ios: isIosDevice() };
    listeners.forEach((run) => {
        try { run(); } catch (problem) { /* ignore */ }
    });
}

function wire(): void {
    if (typeof window === 'undefined') return;
    window.addEventListener('beforeinstallprompt', (event) => {
        // بنمسكه بنفسنا عشان الزرار هو اللي يفتح نافذة التثبيت
        event.preventDefault();
        deferred = event as PromptEvent;
        publish();
    });
    window.addEventListener('appinstalled', () => {
        deferred = null;
        installedNow = true;
        publish();
    });
    try {
        const media = window.matchMedia('(display-mode: standalone)');
        if (media && typeof media.addEventListener === 'function') media.addEventListener('change', publish);
    } catch (problem) {
        /* ignore */
    }
    publish();
}

wire();

export function subscribeInstall(run: () => void): () => void {
    listeners.add(run);
    return () => { listeners.delete(run); };
}

export function installSnapshot(): Snapshot {
    return snapshot;
}

export type InstallOutcome = 'accepted' | 'dismissed' | 'unavailable' | 'error';

/** أي وعد بيسيبش الزرار معلّق للأبد لو المتصفح ماردّش. */
function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
    return Promise.race([promise, new Promise<null>((resolve) => { setTimeout(() => resolve(null), ms); })]);
}

export async function promptInstall(): Promise<InstallOutcome> {
    const event = deferred;
    if (!event) return 'unavailable';
    try {
        await withTimeout(event.prompt(), 15000);
        const choice = event.userChoice ? await withTimeout(event.userChoice, 15000) : null;
        // الحدث بيتستخدم مرة واحدة بس، فبنشيله بعد ما نعرض النافذة
        deferred = null;
        if (choice && choice.outcome === 'accepted') {
            installedNow = true;
            publish();
            return 'accepted';
        }
        publish();
        return 'dismissed';
    } catch (problem) {
        publish();
        return 'error';
    }
}
