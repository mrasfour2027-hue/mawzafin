/**
 * The phone-level half of notifications. In a browser there is no bridge and every
 * call here does nothing, so the in-app bell keeps working on its own.
 */
type PushBridge = {
    version?: () => string;
    pushError?: () => string;
    pushToken?: () => string;
    notificationsAllowed?: () => boolean;
    askNotifications?: () => boolean;
    openNotificationSettings?: () => void;
    /** يشيل الإشعارات اللي على شاشة الموبايل بعد ما الشخص يفتح الحاجة اللي جات منه */
    clearNotifications?: () => void;
};

function bridge(): PushBridge | null {
    const candidate = (window as unknown as { MwNative?: PushBridge }).MwNative;
    return candidate && typeof candidate === 'object' ? candidate : null;
}

/**
 * True only when this really is the push-capable shell: it must be able to hand up a
 * token AND to ask for the permission. An older APK has a bridge without either, so
 * the row stays invisible there and the bell behaves exactly as before.
 */
export function pushSupported(): boolean {
    const api = bridge();
    if (!api) return false;
    return typeof api.askNotifications === 'function' && typeof api.pushToken === 'function';
}

/** The installed app's version name, or '' in a browser. */
export function nativeVersion(): string {
    const api = bridge();
    if (!api || typeof api.version !== 'function') return '';
    try {
        return String(api.version() || '');
    } catch (problem) {
        return '';
    }
}

/** Why the phone could not get a push token, for the owner's own log. */
export function nativePushError(): string {
    const api = bridge();
    if (!api || typeof api.pushError !== 'function') return '';
    try {
        return String(api.pushError() || '');
    } catch (problem) {
        return '';
    }
}

export function nativePushToken(): string {
    const api = bridge();
    if (!api || typeof api.pushToken !== 'function') return '';
    try {
        return String(api.pushToken() || '');
    } catch (problem) {
        return '';
    }
}

/** null when this is not the app: a browser cannot be asked for a permission. */
export function notificationsAllowed(): boolean | null {
    const api = bridge();
    if (!api || typeof api.notificationsAllowed !== 'function') return null;
    try {
        return Boolean(api.notificationsAllowed());
    } catch (problem) {
        return null;
    }
}

/** Only ever called from a tap on the notifications screen, never on load. */
export function askNotifications(): boolean {
    const api = bridge();
    if (!api || typeof api.askNotifications !== 'function') return false;
    try {
        return Boolean(api.askNotifications());
    } catch (problem) {
        return false;
    }
}

export function openNotificationSettings(): void {
    const api = bridge();
    if (!api || typeof api.openNotificationSettings !== 'function') return;
    try {
        api.openNotificationSettings();
    } catch (problem) {
        // nothing to open on this phone
    }
}

/**
 * يشيل الإشعارات من شريط الموبايل بعد ما الشخص يفتح الشات أو المحادثة اللي جات منه.
 * محتاج نسخة أبلكيشن فيها الأمر ده في الجسر؛ في المتصفح أو نسخة قديمة مبيعملش حاجة.
 */
export function clearPhoneNotifications(): void {
    const api = bridge();
    try {
        if (api && typeof api.clearNotifications === 'function') api.clearNotifications();
    } catch (problem) {
        /* الجسر مش موجود: مفيش إشعارات تتشال أصلاً */
    }
}
