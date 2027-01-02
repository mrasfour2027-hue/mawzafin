import { useEffect, useRef, useState } from 'react';
import {
    photos, categories as seedCategories, reportStatus,
    type ChatMessage, type Offer, type Report, type Review, type Shop, type ShopPhoto, type Suggestion,
} from './data';
import type { AppState, AskMessage, AskThread, Notif, Ride, RideMessage } from './store';
import { SUPABASE_KEY, SUPABASE_SCHEMA, SUPABASE_URL } from './supabaseConfig';
import { resubscribeLive, startLive, stopLive } from './live';
import { setMyAvatar } from './avatar';

const base = `${SUPABASE_URL}/rest/v1/`;
const headers: Record<string, string> = {
    apikey: SUPABASE_KEY,
    'Accept-Profile': SUPABASE_SCHEMA,
    'Content-Profile': SUPABASE_SCHEMA,
    'Content-Type': 'application/json',
};

const photoByKey: Record<string, string> = {
    supermarket: photos.supermarketPhoto, bakery: photos.bakeryPhoto, pharmacy: photos.pharmacyPhoto,
    produce: photos.producePhoto, cafe: photos.cafePhoto, laundry: photos.laundryPhoto,
    clothes: photos.clothesPhoto, sweets: photos.sweetsPhoto, street: photos.streetPhoto,
    detergent: photos.detergentPhoto, detergent2: photos.detergentPhoto2,
    games: photos.gamesPhoto, games2: photos.gamesPhoto2, fruits: photos.fruitsPhoto, fruits2: photos.fruitsPhoto2,
};
const keyByPhoto: Record<string, string> = Object.fromEntries(Object.entries(photoByKey).map(([key, url]) => [url, key]));

export const runtime = {
    registered: 0, activeNow: 0, online: false, isOwner: false, refusal: '', notice: '', phoneMissing: false,
    /** منطقة الحساب: 'mawzafin' أو 'khorshid' — السيرفر هو اللي بيحددها */
    myArea: 'mawzafin',
    /** المناطق المتاحة، بتيجي من السيرفر عشان أي منطقة جديدة تظهر من غير تحديث */
    areas: [] as { id: string; label: string; logo?: string }[],
    /** لوجو التطبيق نفسه واسمه من السيرفر: يتغيّر من غير بيلد */
    appLogo: '',
    appName: '',
    /** اختار منطقته ولا لسه: شاشة الاختيار بتظهر مرة واحدة بس */
    areaChosen: true,
    /** تغيير المنطقة مفتوح للحساب ده؟ (صاحب التطبيق دايمًا، وغيره لما المفتاح يتفتح) */
    canSwitch: false,
    /** صاحب التطبيق: منطقة بيبص عليها، أو فاضي معناها الكل */
    viewArea: '',
};

/**
 * Things the person chose about themselves that the server does not hold:
 * the handle, the bio and whether their new reviews start masked.
 */
type Prefs = { handle: string; bio: string; anonymous: boolean };
// نفس النافذة اللي على السيرفر: mawzafin.ride_window() = interval '30 minutes'
const RIDE_WINDOW_MS = 30 * 60 * 1000;

const PREFS_KEY = 'mawzafin.prefs.v1';
let prefs: Prefs = { handle: '', bio: '', anonymous: true, ...(readLocal<Partial<Prefs>>(PREFS_KEY) ?? {}) };

export function profilePrefs(): Prefs { return prefs; }

export function saveProfilePrefs(next: Partial<Prefs>): void {
    prefs = { ...prefs, ...next };
    writeLocal(PREFS_KEY, prefs);
}

const TOKEN_KEY = 'mawzafin.session.v2';
let memoryToken = '';
let personName = '';
let hasSession = false;
const listeners = new Set<() => void>();

/**
 * The device token is the whole session. It is random, lives only on this device,
 * and the server keeps just its hash. Nothing the client sends ever names the author:
 * the database derives the author from this token on every write.
 */
function migrateLegacyStorage() {
    try {
        const legacy = readLocal<{ id?: string; name?: string }>('mawzafin.person');
        if (legacy && legacy.name && !personName) personName = legacy.name;
        window.localStorage.removeItem('mawzafin.person');
        window.localStorage.removeItem('mawzafin.state.v3');
        window.localStorage.removeItem('mawzafin.state.v4');
    } catch { /* sandboxed viewer: no storage */ }
}
migrateLegacyStorage();

export function deviceToken(): string {
    if (memoryToken) return memoryToken;
    const saved = readLocal<{ token?: string }>(TOKEN_KEY);
    if (saved && typeof saved.token === 'string' && saved.token.length >= 64) {
        memoryToken = saved.token;
        if (typeof saved === 'object' && (saved as { name?: string }).name) personName = String((saved as { name?: string }).name);
        return memoryToken;
    }
    // A token is this device's identity, so it has to come from a real CSPRNG. Math.random
    // is not one: a guessable token is a guessable account. No CSPRNG means no token, and
    // the sign-in path tells the person why instead of inventing a weak one.
    const cryptoObj = window.crypto ?? (window as unknown as { msCrypto?: Crypto }).msCrypto;
    if (!cryptoObj || typeof cryptoObj.getRandomValues !== 'function') throw new Error('NO_CSPRNG');
    const bytes = new Uint8Array(32);
    try { cryptoObj.getRandomValues(bytes); } catch { throw new Error('NO_CSPRNG'); }
    memoryToken = Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('');
    writeLocal(TOKEN_KEY, { token: memoryToken });
    return memoryToken;
}

function readLocal<T>(key: string): T | null {
    try { const raw = window.localStorage.getItem(key); return raw ? JSON.parse(raw) as T : null; } catch { return null; }
}
function writeLocal(key: string, value: unknown) {
    try { window.localStorage.setItem(key, JSON.stringify(value)); } catch { /* sandboxed viewer: no storage */ }
}

/** How long one request may hang before it counts as failed. A stalled request used to
 * freeze every later write, because the queue waits for the one in front of it. */
const REQUEST_TIMEOUT_MS = 20000;

async function req(path: string, init: RequestInit = {}): Promise<Response> {
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = controller ? window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS) : 0;
    try {
        return await fetch(`${base}${path}`, {
            ...init,
            signal: controller ? controller.signal : init.signal,
            headers: { ...headers, ...(init.headers as Record<string, string> | undefined) },
        });
    } finally {
        if (timer) window.clearTimeout(timer);
    }
}

async function get<T>(path: string): Promise<T[]> {
    const response = await req(path);
    if (!response.ok) throw new Error(`${path} -> ${response.status}`);
    return response.json() as Promise<T[]>;
}

async function upsert(table: string, rows: unknown[], onConflict?: string): Promise<void> {
    if (!rows.length) return;
    const query = onConflict ? `?on_conflict=${onConflict}` : '';
    const response = await req(`${table}${query}`, {
        method: 'POST',
        headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify(rows),
    });
    if (!response.ok) throw new Error(`${table} upsert -> ${response.status} ${await response.text()}`);
}

async function patch(table: string, id: string, row: unknown): Promise<void> {
    const response = await req(`${table}?id=eq.${encodeURIComponent(id)}`, {
        method: 'PATCH', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(row),
    });
    if (!response.ok) throw new Error(`${table} patch -> ${response.status}`);
}

async function del(table: string, ids: string[]): Promise<void> {
    if (!ids.length) return;
    const list = ids.map((id) => `"${id}"`).join(',');
    const response = await req(`${table}?id=in.(${list})`, { method: 'DELETE' });
    if (!response.ok) throw new Error(`${table} delete -> ${response.status}`);
}

export function timeAgo(iso: string | null): string {
    if (!iso) return 'الآن';
    const seconds = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
    if (seconds < 90) return 'الآن';
    const minutes = Math.round(seconds / 60);
    if (minutes < 60) return `منذ ${minutes} دقيقة`;
    const hours = Math.round(minutes / 60);
    if (hours < 24) return `منذ ${hours} ساعة`;
    const days = Math.round(hours / 24);
    if (days === 1) return 'أمس';
    if (days < 30) return `منذ ${days} يوم`;
    return `منذ ${Math.round(days / 30)} شهر`;
}

function maskedLabel(name: string, index: number): string {
    if (!name) return `مجهول ${index + 1}`;
    return 'مجهول الهوية';
}

// ---------- row -> app shapes ----------
type ShopRow = { id: string; name: string; category_id: string; photo_key: string; open: boolean; status_label: string; hours: string; closes_at: string; quote: string; quote_by: string; address: string; phone: string; about: string; verified: boolean; breakdown: number[]; lat: number | null; lon: number | null; mine?: boolean };

function toShop(row: ShopRow): Shop {
    return {
        id: row.id, name: row.name, categoryId: row.category_id, photo: photoByKey[row.photo_key] ?? photos.streetPhoto,
        open: row.open, statusLabel: row.status_label ?? '', hours: row.hours ?? '', closesAt: row.closes_at ?? '',
        offer: null, breakdown: Array.isArray(row.breakdown) ? row.breakdown : [0, 0, 0, 0, 0],
        quote: row.quote ?? '', quoteBy: row.quote_by ?? '', address: row.address ?? '', phone: row.phone ?? '',
        about: row.about ?? '', verified: Boolean(row.verified), mine: Boolean(row.mine),
        place: (typeof row.lat === 'number' && typeof row.lon === 'number') ? { lat: row.lat, lon: row.lon } : undefined,
    };
}

function shopRow(shop: Shop, fields: Partial<Shop> = {}) {
    const next = { ...shop, ...fields };
    return {
        id: next.id, name: next.name, category_id: next.categoryId, photo_key: keyByPhoto[next.photo] ?? 'street',
        open: next.open, status_label: next.statusLabel, hours: next.hours, closes_at: next.closesAt,
        quote: next.quote, quote_by: next.quoteBy, address: next.address, phone: next.phone,
        about: next.about, verified: next.verified, breakdown: next.breakdown,
        lat: next.place ? next.place.lat : null, lon: next.place ? next.place.lon : null,
    };
}

/**
 * True when the account behind this device was removed on the server. The server keeps
 * the token of every deleted person, so a deleted account cannot sign itself back in.
 */
let sessionRevoked = false;
export let lastRefusal = '';

function clearSession(): void {
    hasSession = false;
    personName = '';
    sessionRevoked = true;
    // Forget the token in memory too, otherwise every later attempt would keep
    // presenting the revoked one and this device could never sign in again.
    memoryToken = '';
    try {
        window.localStorage.removeItem(TOKEN_KEY);
    } catch (problem) {
        // nothing stored anyway
    }
    // The queue belongs to the account that queued it. Left behind, the next account on
    // this device would flush the previous person's messages as its own.
    outbox = [];
    sync.pending = 0;
    sync.failed = false;
    sync.message = '';
    sync.pendingIds = [];
    try {
        window.localStorage.removeItem(OUTBOX_KEY);
    } catch (problem) {
        // nothing stored anyway
    }
}

/**
 * One place that turns a server refusal into words the person can act on.
 * The server answers a refusal with HTTP 200 and {ok:false, reason}, so a caller
 * that only looks at response.ok would walk on and look signed in when it is not.
 */
function refuseByReason(reason: string): boolean {
    if (reason.indexOf('REVOKED') >= 0 || reason.indexOf('UNKNOWN_DEVICE') >= 0) {
        clearSession();
        return false;
    }
    if (reason.indexOf('BAD_PHONE') >= 0) {
        lastRefusal = 'رقم الموبايل مش مظبوط. اكتبه ١١ رقم يبدأ بـ 010 أو 011 أو 012 أو 015.';
        runtime.refusal = lastRefusal;
        return false;
    }
    if (reason.indexOf('BAD_NAME') >= 0 || reason.indexOf('TOO_MANY') >= 0 || reason.indexOf('APP_ONLY') >= 0) {
        sessionRevoked = false;
        lastRefusal = reason.indexOf('TOO_MANY') >= 0
            ? 'محاولات دخول كتير من الشبكة دي. جرّب تاني بعد شوية.'
            : 'الاسم ده مش مقبول. اكتب اسم حقيقي، حرفين على الأقل.';
        runtime.refusal = lastRefusal;
        return false;
    }
    if (reason.indexOf('NO_CSPRNG') >= 0) {
        lastRefusal = 'المتصفح ده مش بيدعم التشفير المطلوب للتسجيل. جرّب تحديث التطبيق أو متصفح تاني.';
        runtime.refusal = lastRefusal;
        return false;
    }
    // An answer we do not recognise is still not a yes.
    lastRefusal = 'مقدرناش نكمّل الدخول دلوقتي. جرّب تاني بعد شوية.';
    runtime.refusal = lastRefusal;
    return false;
}

async function ensurePerson(name: string, create: boolean, phone?: string, phoneOnly = false): Promise<boolean> {
    const trimmed = name.trim();
    if (!trimmed && !phoneOnly) return hasSession;
    let response: Response;
    try {
        response = await req('rpc/sign_in_v2', {
            method: 'POST',
            body: JSON.stringify({ p_token: deviceToken(), p_name: trimmed, p_create: create, p_client: 'app-1', p_phone: phone ?? null }),
        });
    } catch (problem) {
        lastRefusal = 'مفيش اتصال بالنت دلوقتي. جرّب تاني.';
        runtime.refusal = lastRefusal;
        return false;
    }
    if (!response.ok) {
        let reason = '';
        try { reason = await response.text(); } catch (problem) { reason = ''; }
        return refuseByReason(reason);
    }
    // The server decides the final name: a name another phone already uses comes
    // back with a number, and the person has to see that, not discover it later.
    const answer = await response.json().catch(() => null) as { ok?: boolean; reason?: string; name?: string; renamed?: boolean; name_taken?: boolean; phone_missing?: boolean; adopted?: boolean } | null;
    if (!answer || answer.ok !== true) {
        return refuseByReason(String(answer?.reason ?? ''));
    }
    hasSession = true;
    sessionRevoked = false;
    lastRefusal = '';
    runtime.refusal = '';
    runtime.phoneMissing = answer.phone_missing === true;
    const finalName = answer && typeof answer.name === 'string' && answer.name ? answer.name : trimmed;
    personName = finalName;
    writeLocal(TOKEN_KEY, { token: deviceToken(), name: finalName });
    runtime.notice = answer?.adopted
        ? `دخلت على حسابك القديم يا ${finalName} — نفس الحساب، مفيش حساب جديد.`
        : answer?.renamed
        ? `الاسم «${trimmed}» مستخدم على جهاز تاني، فسجلناك باسم «${finalName}». تقدر تغيّره من حسابي.`
        : (answer?.name_taken ? `الاسم ده مستخدم على جهاز تاني، فسبنا اسمك «${finalName}».` : '');
    return true;
}

/** Every write goes through one function; the author comes from the token, never from here. */
type OutOp = { id: string; table: string; rows: Record<string, unknown>[]; mode: 'upsert' | 'delete'; at: number; tries?: number };

const OUTBOX_KEY = 'mawzafin.outbox.v1';

function readOutbox(): OutOp[] {
    try {
        const raw = window.localStorage.getItem(OUTBOX_KEY);
        if (!raw) return [];
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed as OutOp[] : [];
    } catch (problem) {
        return [];
    }
}

let outbox: OutOp[] = readOutbox();
let flushing = false;

/**
 * What the app tells the person about saving: how many writes are still waiting,
 * whether the last one failed, and which rows on screen are not on the server yet.
 */
export const sync = { pending: 0, failed: false, message: '', pendingIds: [] as string[] };
const syncListeners = new Set<() => void>();

/**
 * بصمة البيلد اللي شغّالة دلوقتي: اسم ملف الجافاسكريبت اللي المتصفح حمّله.
 * بتتبعت مع فتح التطبيق، فبعد كده أي سؤال «ده كان على أنهي نسخة» ليه إجابة من الداتا.
 */
export function buildId(): string {
    try {
        const entry = document.querySelector('script[type="module"][src]') as HTMLScriptElement | null;
        const src = entry && entry.src ? entry.src : '';
        return src.split('/').pop() || '';
    } catch { return ''; }
}

export async function reportBuild(): Promise<void> {
    const build = buildId();
    if (!build) return;
    try {
        await req('rpc/app_build', { method: 'POST', body: JSON.stringify({ p_token: deviceToken(), p_build: build }) });
    } catch { /* البصمة مش أهم من الشاشة */ }
}

/**
 * «الكارت ظهر»: بيتسجل لما كارت «عندك رسالة من عميل» يظهر لصاحب محل عنده رسالة مش مقروءة.
 * سطر واحد في نفس صف الشخص، عشان نعرف بعد كده هل الكارت اتشاف ولا لأ.
 * مش بيتبعت لحد، ومش بيوقف الشاشة لو الشبكة وقعت.
 */
export function reportShopCardShown(unread: number): void {
    try {
        void req('rpc/app_card_shown', {
            method: 'POST',
            keepalive: true,
            body: JSON.stringify({ p_token: deviceToken(), p_count: Math.max(0, Math.trunc(unread)) }),
        }).catch(() => undefined);
    } catch { /* السطر مش أهم من الشاشة */ }
}

export function subscribeSync(listener: () => void): () => void {
    syncListeners.add(listener);
    return () => { syncListeners.delete(listener); };
}

/**
 * Chat messages that did not reach the server. A bubble that is only on this phone
 * says so on itself («مبعتتش») and can be retried by tapping it; the row is kept
 * here so a retry can send it again even after the queue gave up on it.
 */
export const chatFailures = new Set<string>();
const failedChatRows = new Map<string, Record<string, unknown>>();

export function retryChatMessage(id: string): void {
    const row = failedChatRows.get(id);
    if (!row) { void flushOutbox(); return; }
    void writeRows('chat_messages', [row]);
}


function notifySync(): void {
    sync.pending = outbox.length;
    const ids = new Set<string>();
    outbox.forEach((op) => op.rows.forEach((row) => {
        if (row && typeof row.id === 'string') ids.add(row.id);
    }));
    sync.pendingIds = [...ids];
    syncListeners.forEach((listener) => listener());
}

function saveOutbox(): void {
    try {
        window.localStorage.setItem(OUTBOX_KEY, JSON.stringify(outbox));
    } catch (problem) {
        // storage full or blocked: the queue still lives in memory for this session
    }
    notifySync();
}

async function sendRows(table: string, rows: Record<string, unknown>[], mode: 'upsert' | 'delete'): Promise<void> {
    const response = await req('rpc/write_rows', {
        method: 'POST',
        body: JSON.stringify({ p_token: deviceToken(), p_table: table, p_rows: rows, p_mode: mode }),
    });
    if (!response.ok) throw new Error(`${table} write -> ${response.status} ${await response.text()}`);
}

/**
 * Queue a write, try it straight away, and keep it queued until the server accepts it.
 * Rows carry their own ids and every write is an upsert, so a retry can never double a row.
 */
async function writeRows(table: string, rows: unknown[], mode: 'upsert' | 'delete' = 'upsert'): Promise<void> {
    if (!rows.length) return;
    outbox.push({
        id: `op-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        table, rows: rows as Record<string, unknown>[], mode, at: Date.now(),
    });
    saveOutbox();
    await flushOutbox();
}

/**
 * Send everything queued, oldest first. One bad write must never block the rest:
 * a failed op stays queued and is retried, and only after five tries is it dropped,
 * so a single rejected row cannot hold the whole app hostage or retry forever.
 */
export async function flushOutbox(): Promise<boolean> {
    if (flushing) return !sync.failed;
    flushing = true;
    let ok = true;
    let dropped = 0;
    try {
        for (const op of [...outbox]) {
            try {
                await sendRows(op.table, op.rows, op.mode);
                outbox = outbox.filter((item) => item.id !== op.id);
                if (op.table === 'chat_messages' && op.mode === 'upsert') {
                    op.rows.forEach((row) => {
                        const id = String((row as { id?: string }).id ?? '');
                        if (!id) return;
                        chatFailures.delete(id);
                        failedChatRows.delete(id);
                    });
                    notifySync();
                }
            } catch (error) {
                ok = false;
                sync.failed = true;
                sync.message = String(error).indexOf('NO_CSPRNG') >= 0
                    ? 'المتصفح ده مش بيدعم التشفير المطلوب للحفظ. جرّب تحديث التطبيق.'
                    : String(error);
                if (op.table === 'chat_messages' && op.mode === 'upsert') {
                    op.rows.forEach((row) => {
                        const id = String((row as { id?: string }).id ?? '');
                        if (!id) return;
                        chatFailures.add(id);
                        failedChatRows.set(id, row as Record<string, unknown>);
                    });
                    notifySync();
                }
                const tries = (op.tries ?? 0) + 1;
                if (tries >= 5) {
                    // Given up on this one. It is counted, so the app can say a write was
                    // lost instead of showing an empty queue and calling that success.
                    dropped += 1;
                    outbox = outbox.filter((item) => item.id !== op.id);
                } else {
                    outbox = outbox.map((item) => (item.id === op.id ? { ...item, tries } : item));
                }
            }
        }
        // An empty queue is only clean when nothing was given up on in this pass.
        if (dropped > 0) {
            ok = false;
            sync.failed = true;
            sync.message = `مقدرناش نحفظ ${dropped === 1 ? 'حاجة' : dropped + ' حاجات'} بعد ٥ محاولات. جرّب تاني.`;
        } else if (ok || outbox.length === 0) {
            sync.failed = false;
            sync.message = '';
        }
    } finally {
        flushing = false;
        saveOutbox();
    }
    return ok;
}

/** Wait until the queue is empty, so a screen can tell the truth about what was saved. */
export async function waitForSync(timeoutMs = 8000): Promise<boolean> {
    const started = Date.now();
    await new Promise((resolve) => { window.setTimeout(resolve, 300); });
    while (Date.now() - started < timeoutMs) {
        if (sync.failed) return false;
        if (!sync.pending) return true;
        await new Promise((resolve) => { window.setTimeout(resolve, 200); });
    }
    return !sync.failed;
}

/** Rows that are on the phone but not yet on the server, so they never look settled. */
function pendingShops(): Shop[] {
    const rows: Shop[] = [];
    outbox.forEach((op) => {
        if (op.table !== 'shops' || op.mode !== 'upsert') return;
        op.rows.forEach((row) => {
            try {
                rows.push({ ...toShop(row as unknown as ShopRow), offer: null, pending: true });
            } catch (problem) {
                // a half-written row is not worth showing
            }
        });
    });
    return rows;
}

/** One call answers both the list and the unread count. */
export async function fetchNotifications(): Promise<{ items: Notif[]; unread: number }> {
    // Nobody signed in on this device yet: the server would answer NO_SESSION, and a
    // logged-out visitor has no notifications of their own to see.
    if (!hasSession) return { items: [], unread: 0 };
    const response = await req('rpc/notifications', { method: 'POST', body: JSON.stringify({ p_token: deviceToken(), p_area: runtime.viewArea }) });
    if (!response.ok) return { items: [], unread: 0 };
    const data = await response.json() as { items?: { kind: string; ref: string | null; shop: string | null; at: string; title: string; unread: boolean }[]; unread?: number };
    const items: Notif[] = (data.items ?? []).map((row) => ({
        id: `${row.kind}-${row.ref ?? ''}-${row.at}`,
        kind: row.kind, title: row.title, when: timeAgo(row.at), at: row.at,
        unread: Boolean(row.unread), shopId: row.shop ?? undefined, ref: row.ref ?? undefined,
    }));
    return { items, unread: data.unread ?? items.filter((item) => item.unread).length };
}

/**
 * صندوق المحل: أسئلتي أنا، أسئلة العملاء على المحلات اللي أنا صاحبها،
 * وصاحب التطبيق عنده كمان كل محلات المنطقة (عشان أي محادثة توصله تفضل موجودة في قايمة).
 */
export async function fetchAskInbox(): Promise<{ mine: AskThread[]; shop: AskThread[]; admin: AskThread[] }> {
    if (!hasSession) return { mine: [], shop: [], admin: [] };
    const response = await req('rpc/ask_inbox', { method: 'POST', body: JSON.stringify({ p_token: deviceToken(), p_area: runtime.viewArea }) });
    if (!response.ok) return { mine: [], shop: [], admin: [] };
    const data = await response.json() as { mine?: RawAsk[]; shop?: RawAsk[]; admin?: RawAsk[] };
    const toThreads = (rows: RawAsk[] | undefined): AskThread[] => (rows ?? []).map((row) => ({
        id: row.id, shopId: row.shop_id, shopName: row.shop, person: row.person ?? undefined,
        last: row.last ?? '', when: timeAgo(row.at), unread: Number(row.unread ?? 0),
    }));
    return { mine: toThreads(data.mine), shop: toThreads(data.shop), admin: toThreads(data.admin) };
}

type RawAsk = { id: string; shop: string; shop_id: string; person?: string | null; last?: string | null; at: string; unread?: number };

/** Open (or start) the private thread with one shop. */
export async function askStart(shopId: string): Promise<string> {
    const response = await req('rpc/ask_start', { method: 'POST', body: JSON.stringify({ p_token: deviceToken(), p_shop_id: shopId }) });
    if (!response.ok) throw new Error(await response.text());
    const data = await response.json() as { thread?: string };
    return String(data.thread ?? '');
}

/** Read one thread. Only the customer and the shop's owner can. */
export async function askOpen(threadId: string): Promise<{ owner: boolean; admin: boolean; shopId: string; messages: AskMessage[] }> {
    const response = await req('rpc/ask_thread', { method: 'POST', body: JSON.stringify({ p_token: deviceToken(), p_thread_id: threadId }) });
    if (!response.ok) throw new Error(await response.text());
    const data = await response.json() as { owner?: boolean; admin?: boolean; shop?: string; messages?: { id: string; mine: boolean; owner: boolean; body: string; photo?: string | null; at: string }[] };
    return {
        owner: Boolean(data.owner), admin: Boolean(data.admin), shopId: String(data.shop ?? ''),
        messages: (data.messages ?? []).map((row) => ({
            id: row.id, mine: Boolean(row.mine), owner: Boolean(row.owner), text: row.body,
            photo: row.photo ? STORAGE_PUBLIC + row.photo : '', when: timeAgo(row.at),
        })),
    };
}

export async function askSend(threadId: string, body: string): Promise<void> {
    const response = await req('rpc/ask_send', { method: 'POST', body: JSON.stringify({ p_token: deviceToken(), p_thread_id: threadId, p_body: body }) });
    if (!response.ok) throw new Error(await response.text());
}

/** A picture in the private shop thread: squeezed on the phone, then sent as a message. */
export const ASK_PHOTO = { edge: 1200, bytes: 220 * 1024 };

/** كل محادثات المحلات — لصاحب التطبيق وحده. */
export type OwnerAskRow = { id: string; shop: string; shopId: string; category: string; person: string; last: string; when: string; unread: number };

export async function fetchAllShopAsks(): Promise<OwnerAskRow[]> {
    const response = await req('rpc/ask_all', { method: 'POST', body: JSON.stringify({ p_token: deviceToken() }) });
    if (!response.ok) throw new Error(await response.text());
    const data = await response.json() as { threads?: { id: string; shop: string; shop_id: string; category: string; person: string; at: string; last: string; unread: number }[] };
    return (data.threads ?? []).map((row) => ({
        id: row.id, shop: row.shop, shopId: row.shop_id, category: row.category,
        person: row.person, last: row.last, when: timeAgo(row.at), unread: Number(row.unread ?? 0),
    }));
}

/** كل المحادثات بين طرفين — لصاحب التطبيق وحده. */
export type OwnerChatRow = { kind: string; id: string; title: string; party: string; person?: string; last: string; when: string; mine: boolean; unread: number; canReply: boolean };
export type OwnerChatMsg = { id: string; name: string; person?: string; mine: boolean; body: string; photo?: string; when: string };

export async function fetchOwnerThreads(): Promise<OwnerChatRow[]> {
    const response = await req('rpc/owner_threads', { method: 'POST', body: JSON.stringify({ p_token: deviceToken() }) });
    if (!response.ok) throw new Error(await response.text());
    const data = await response.json() as { kind: string; id: string; title: string; party: string; person?: string | null; last: string; at: string; mine?: boolean; unread?: number; can_reply?: boolean }[];
    return (data ?? []).map((row) => ({
        kind: row.kind, id: row.id, title: row.title, party: row.party, person: row.person ?? undefined,
        last: row.last, when: timeAgo(row.at), mine: Boolean(row.mine), unread: Number(row.unread ?? 0),
        // السيرفر بيقول الخيط ده يترد عليه ولا لأ (مفيش رد على حد ماكتبش الأول)
        canReply: Boolean(row.can_reply),
    }));
}

export async function fetchOwnerThread(kind: string, id: string): Promise<OwnerChatMsg[]> {
    // خيط «الدعم» له دالته الخاصة لأنها هي اللي بترجّع الصور كمان
    if (kind === 'support') {
        const support = await fetchOwnerSupportThread(id);
        return support.messages.map((row) => ({
            id: row.id, name: row.from_owner ? 'أنت' : support.name, person: row.from_owner ? undefined : id, mine: row.from_owner, body: row.body,
            photo: row.photo || '', when: timeAgo(row.at),
        }));
    }
    const response = await req('rpc/owner_thread', { method: 'POST', body: JSON.stringify({ p_token: deviceToken(), p_kind: kind, p_id: id }) });
    if (!response.ok) throw new Error(await response.text());
    const rows = await response.json() as { id: string; name: string; person?: string | null; mine: boolean; body: string; photo?: string | null; at: string }[];
    return (rows ?? []).map((row) => ({
        id: row.id, name: row.name, person: row.person ?? undefined, mine: Boolean(row.mine), body: row.body,
        photo: row.photo ? STORAGE_PUBLIC + row.photo : '', when: timeAgo(row.at),
    }));
}

/** المسح حسب نوع المحادثة: كل نوع له دالته، وكلهم بنفس القاعدة (صاحب الرسالة أو صاحب التطبيق). */
export async function deleteOwnerMessage(kind: string, id: string): Promise<void> {
    const fn = kind === 'shop' ? 'ask_delete' : kind === 'dm' ? 'dm_delete' : kind === 'ride' ? 'ride_delete'
        : kind === 'reg' ? 'reg_delete' : kind === 'support' ? 'support_delete' : kind === 'ask' ? 'driver_ask_delete' : '';
    if (!fn) throw new Error('BAD_KIND');
    await callDelete(fn, id);
}

/** مسح رسالة: صاحبها بس، وصاحب التطبيق يقدر يمسح أي رسالة في أي مكان. */
async function callDelete(fn: string, messageId: string): Promise<void> {
    const response = await req(`rpc/${fn}`, { method: 'POST', body: JSON.stringify({ p_token: deviceToken(), p_message_id: messageId }) });
    if (!response.ok) throw new Error(await response.text());
}

/**
 * تسجيل دوسة «تواصل / تواصل معي» في أقسام البيع والشراء (سمسار ومستعمل) عشان الإعلان
 * يوصل لصاحب التطبيق على تليجرام لوحده. مش بيوقف فتح تليجرام لو الشبكة اتأخرت.
 */
export function logContactTap(kind: 'sell' | 'buy' | 'market', section: string, ad: { title: string; details?: string; price?: string; poster?: string }): void {
    try {
        void req('rpc/tg_log', {
            method: 'POST',
            keepalive: true,
            body: JSON.stringify({
                p_token: deviceToken(), p_kind: kind, p_section: section, p_title: ad.title,
                p_details: ad.details ?? '', p_price: ad.price ?? '', p_poster: ad.poster ?? '',
            }),
        }).catch(() => undefined);
    } catch (problem) {
        /* لو الجلسة مش جاهزة، تليجرام بيفتح عادي بالنص الجاهز */
    }
}

export const deleteDmMessage = (id: string) => callDelete('dm_delete', id);
export const deleteAskMessage = (id: string) => callDelete('ask_delete', id);
export const deleteSupportMessage = (id: string) => callDelete('support_delete', id);
export const deleteRegMessage = (id: string) => callDelete('reg_delete', id);

export async function askSendPhoto(threadId: string, file: File): Promise<void> {
    const shot = await compressPhoto(file, ASK_PHOTO.edge, ASK_PHOTO.bytes);
    const stamp = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const path = `ask/${threadId}/${stamp}.jpg`;
    await putObject(path, shot.blob);
    const response = await req('rpc/ask_send_photo', {
        method: 'POST',
        body: JSON.stringify({ p_token: deviceToken(), p_thread_id: threadId, p_photo: path }),
    });
    if (!response.ok) throw new Error(await response.text());
}

/** This phone's push token, so the server can reach it when the app is closed. */
export async function registerPush(fcmToken: string): Promise<void> {
    if (!hasSession || !fcmToken) return;
    await req('rpc/push_register', { method: 'POST', body: JSON.stringify({ p_token: deviceToken(), p_fcm: fcmToken }) });
}

/** «أنا سايق»: whether this person is taking ride requests, and on what. */
export async function fetchDriverState(): Promise<{ on: boolean; vehicle: string }> {
    if (!hasSession) return { on: false, vehicle: 'any' };
    const response = await req('rpc/driver_state', { method: 'POST', body: JSON.stringify({ p_token: deviceToken() }) });
    if (!response.ok) return { on: false, vehicle: 'any' };
    const data = await response.json() as { on?: boolean; vehicle?: string };
    return { on: Boolean(data.on), vehicle: String(data.vehicle ?? 'any') };
}

/** Turn it on or off, and change the vehicle, in one call. */
export async function setDriver(on: boolean, vehicle: string): Promise<void> {
    if (!hasSession) return;
    const response = await req('rpc/driver_set', {
        method: 'POST',
        body: JSON.stringify({ p_token: deviceToken(), p_on: on, p_vehicle: vehicle }),
    });
    if (!response.ok) throw new Error(await response.text());
}

/** Owner only: the message stays in place as «اتمسحت» for everyone. */
export async function deleteChatMessage(messageId: string): Promise<void> {
    if (!hasSession) throw new Error('NO_SESSION');
    const response = await req('rpc/chat_delete', {
        method: 'POST',
        body: JSON.stringify({ p_token: deviceToken(), p_message_id: messageId }),
    });
    if (!response.ok) throw new Error(await response.text());
}

/**
 * Push diagnosis: the app writes down what it saw, so a missing notification can be
 * traced from the database instead of guessed. It never throws and never blocks.
 */
export async function pushNote(note: string, detail: string): Promise<void> {
    if (!hasSession) return;
    try {
        await req('rpc/push_note', { method: 'POST', body: JSON.stringify({ p_token: deviceToken(), p_note: `${note}|${detail}` }) });
    } catch (problem) {
        // a diagnostic that fails must stay silent
    }
}

/** Opening the list marks everything seen; the count comes back to zero. */
export async function markNotificationsSeen(): Promise<void> {
    if (!hasSession) return;
    await req('rpc/notifications_seen', { method: 'POST', body: JSON.stringify({ p_token: deviceToken() }) });
}

/** Take an open request as the driver. The server decides whether it is still open. */
export async function takeRide(rideId: string): Promise<void> {
    const response = await req('rpc/ride_take', { method: 'POST', body: JSON.stringify({ p_token: deviceToken(), p_ride_id: rideId }) });
    if (!response.ok) throw new Error(await response.text());
}

/** «التسعيرة»: the driver writes what the ride costs, in pounds. Only the driver may. */
export async function setRideFare(rideId: string, fare: number): Promise<void> {
    const response = await req('rpc/ride_fare', { method: 'POST', body: JSON.stringify({ p_token: deviceToken(), p_ride_id: rideId, p_fare: fare }) });
    if (!response.ok) throw new Error('ride_fare failed');
}

/** The driver marks the ride finished. Only the driver may. */
export async function finishRide(rideId: string): Promise<void> {
    const response = await req('rpc/ride_done', { method: 'POST', body: JSON.stringify({ p_token: deviceToken(), p_ride_id: rideId }) });
    if (!response.ok) throw new Error(await response.text());
}

/** The person who asked cancels their own request. Nobody else may. */
export async function cancelMyRide(rideId: string): Promise<void> {
    const response = await req('rpc/ride_cancel', { method: 'POST', body: JSON.stringify({ p_token: deviceToken(), p_ride_id: rideId }) });
    if (!response.ok) throw new Error(await response.text());
}

/** Leave a ride this person joined: the server drops their membership row. */
export async function leaveRide(rideId: string): Promise<void> {
    await writeRows('ride_members', [{ ride_id: rideId }], 'delete');
}

/** Write one complaint straight away and surface any failure to the caller. */
export async function saveComplaint(row: { id: string; target: string; reason: string; body: string }): Promise<void> {
    await writeRows('complaints', [{ ...row, author: 'مجهول الهوية', status: 'open' }]);
}

/** Shop owner only: put the shop on the map. The server checks the shop belongs to the token. */
export async function saveShopPlace(shopId: string, point: { lat: number; lon: number }): Promise<boolean> {
    const response = await req('rpc/set_shop_place', {
        method: 'POST',
        body: JSON.stringify({ p_token: deviceToken(), p_shop_id: shopId, p_lat: point.lat, p_lon: point.lon }),
    });
    if (!response.ok) return false;
    await hydratePlaces();
    return true;
}

/**
 * صاحب المحل بيربط حسابه بمحله مرة واحدة، وبعد كده يقدر يظبط عروضه وبياناته بنفسه.
 * المحل اللي ليه صاحب بالفعل بيترفض، وصاحب التطبيق وحده يقدر ياخده من حد.
 */
export async function claimShop(shopId: string): Promise<'ok' | 'taken' | 'error'> {
    try {
        const response = await req('rpc/shop_claim', {
            method: 'POST',
            body: JSON.stringify({ p_token: deviceToken(), p_shop_id: shopId }),
        });
        if (response.ok) return 'ok';
        const reason = await response.text();
        return reason.includes('SHOP_TAKEN') ? 'taken' : 'error';
    } catch {
        return 'error';
    }
}

/** فكّ ربط المحل بحسابي — المحل بيرجع من غير صاحب، وبياناته بتفضل زي ما هي. */
export async function releaseShop(shopId: string): Promise<boolean> {
    try {
        const response = await req('rpc/shop_release', {
            method: 'POST',
            body: JSON.stringify({ p_token: deviceToken(), p_shop_id: shopId }),
        });
        return response.ok;
    } catch {
        return false;
    }
}

/**
 * Owner only: who actually wrote each anonymous message. The server refuses anyone
 * else outright, so a normal account never receives a name to hide in the page.
 */
async function fetchOwnerChatNames(): Promise<{ chat: Record<string, { name: string; joined: string; id?: string }>; ride: Record<string, { name: string; joined: string; id?: string }> }> {
    const empty = { chat: {}, ride: {} };
    const response = await req('rpc/owner_chat_names', { method: 'POST', body: JSON.stringify({ p_token: deviceToken() }) });
    if (!response.ok) return empty;
    const data = await response.json() as {
        chat?: { id: string; person?: string | null; name: string | null; joined: string | null }[];
        ride_messages?: { id: string; person?: string | null; name: string | null; joined: string | null }[];
    };
    const toMap = (rows: { id: string; person?: string | null; name: string | null; joined: string | null }[] | undefined) => {
        const out: Record<string, { name: string; joined: string; id?: string }> = {};
        (rows ?? []).forEach((row) => {
            if (row.name) out[row.id] = { name: row.name, joined: row.joined ?? '', id: row.person ?? undefined };
        });
        return out;
    };
    return { chat: toMap(data.chat), ride: toMap(data.ride_messages) };
}

/** Coordinates of every shop that has them; separate from app_state so a shop can move without a new read shape. */
async function hydratePlaces(): Promise<Record<string, { lat: number; lon: number }>> {
    const response = await req('rpc/shop_places', { method: 'POST', body: JSON.stringify({}) });
    if (!response.ok) return {};
    const rows = await response.json() as { id: string; lat: number | null; lon: number | null }[];
    const out: Record<string, { lat: number; lon: number }> = {};
    rows.forEach((row) => {
        if (typeof row.lat === 'number' && typeof row.lon === 'number') out[row.id] = { lat: row.lat, lon: row.lon };
    });
    return out;
}

export type RegisteredPerson = { id: string; name: string; created_at: string };
export type InboxItem = { id: string; kind: 'suggestion' | 'complaint'; name: string; mine?: boolean; body: string; reason?: string; created_at: string; reply: string | null; replied_at: string | null };

/** Owner only: every registered name, newest first. The server refuses anyone else. */
export async function fetchRegistered(): Promise<RegisteredPerson[]> {
    const response = await req('rpc/registered_people', {
        method: 'POST',
        body: JSON.stringify({ p_token: deviceToken(), p_area: runtime.viewArea }),
    });
    if (!response.ok) throw new Error(`registered -> ${response.status} ${await response.text()}`);
    return await response.json() as RegisteredPerson[];
}

/** Owner only: suggestions and complaints sent to him, with their replies. */
export async function fetchOwnerInbox(): Promise<{ suggestions: InboxItem[]; complaints: InboxItem[] }> {
    const response = await req('rpc/owner_inbox', {
        method: 'POST',
        body: JSON.stringify({ p_token: deviceToken() }),
    });
    if (!response.ok) throw new Error(`inbox -> ${response.status} ${await response.text()}`);
    return await response.json() as { suggestions: InboxItem[]; complaints: InboxItem[] };
}

/** Owner only: answer one submission. The sender sees it on their own submission. */
export async function ownerReply(kind: 'suggestion' | 'complaint', id: string, body: string): Promise<void> {
    const response = await req('rpc/owner_reply', {
        method: 'POST',
        body: JSON.stringify({ p_token: deviceToken(), p_kind: kind, p_id: id, p_body: body }),
    });
    if (!response.ok) throw new Error(`reply -> ${response.status} ${await response.text()}`);
}

// ---------- seed the shared tables once ----------
let seeded = false;
let seedInFlight: Promise<void> | null = null;

async function seedTable(table: string, rows: unknown[], onConflict: string): Promise<boolean> {
    try {
        const existing = await get<{ id: string }>(`${table}?select=id&limit=1`);
        if (existing.length) return true;
        await upsert(table, rows, onConflict);
        return true;
    } catch {
        return false;
    }
}

async function runSeed(): Promise<void> {
    const results: boolean[] = [];
    results.push(await seedTable('categories', seedCategories.map((category, index) => ({
        id: category.id, label: category.label, color: category.color, icon: category.icon, sort: index,
    })), 'id'));
    // Nothing else is seeded: shops, offers, reviews, complaints, suggestions and chat
    // are written by real people only, so a fresh load starts empty apart from categories.
    seeded = results.every(Boolean);
}

async function seedIfEmpty(): Promise<void> {
    if (seeded) return;
    if (!seedInFlight) seedInFlight = runSeed().finally(() => { seedInFlight = null; });
    await seedInFlight;
}

// ---------- load everything ----------
async function loadAll(profileName: string): Promise<AppState> {
    // المنطقة بتبعت على طول: الدردشة والمحلات بتتقرا من منطقة واحدة بس،
    // وصاحب التطبيق لما يختار منطقة من الهيدر يبقى هو ده اللي بيشوفه.
    const viewArea = runtime.viewArea || runtime.myArea;
    const response = viewArea
        ? await req('rpc/app_state_area', { method: 'POST', body: JSON.stringify({ p_token: deviceToken(), p_area: viewArea }) })
        : await req('rpc/app_state', { method: 'POST', body: JSON.stringify({ p_token: deviceToken() }) });
    if (!response.ok) throw new Error(`app_state -> ${response.status}`);
    const data = await response.json() as {
        stats?: { registered?: number; active_now?: number };
        is_owner?: boolean;
        my_area?: string;
        areas?: { id: string; label: string }[];
        follows?: string[];
        my_suggestions?: { id: string; body: string; created_at: string; reply: string | null; replied_at: string | null }[];
        shops?: ShopRow[];
        offers?: { id: string; shop_id: string; kind: string; title: string; terms: string | null; active: boolean }[];
        reviews?: { id: string; shop_id: string; author: string; masked: boolean; stars: number; body: string; reply: string | null; helpful: number; helpful_mine?: boolean; photo_key: string | null; mine: boolean; created_at: string }[];
        complaints?: { id: string; target: string; reason: string; body: string; author: string; status: string; mine: boolean; created_at: string }[];
        suggestions?: { id: string; author: string; body: string; likes: number; mine: boolean; created_at: string }[];
        chat?: { id: string; author: string; body: string; photo_key: string | null; lat: number | null; lon: number | null; mine: boolean; support?: boolean; created_at: string }[];
        rides?: { id: string; kind: string; from_place: string; to_place: string; status: string; mine: boolean; driver_mine?: boolean; members?: number; taken_at?: string | null; fare?: number | null; created_at: string }[];
        ride_messages?: { id: string; ride_id: string; author: string; body: string; lat: number | null; lon: number | null; mine: boolean; created_at: string }[];
        ride_members?: { ride_id: string; mine: boolean }[];
    };
    const shops = data.shops ?? [];
    const offers = data.offers ?? [];
    const reviews = data.reviews ?? [];
    const complaints = data.complaints ?? [];
    const suggestions = data.suggestions ?? [];
    const chat = data.chat ?? [];
    // «طلب المشوار يعيش نص ساعة بس»: السيرفر بيحذف المنتهي، وده حزام تاني هنا
    // عشان الطلب يختفي من الشاشة في نفس اللحظة حتى لو الحذف اتأخر ثانية.
    const rides = (data.rides ?? []).filter((row) => {
        if (row.status !== 'open' && row.status !== 'taken') return false;
        const anchor = row.status === 'taken' && row.taken_at ? row.taken_at : row.created_at;
        return Date.now() - Date.parse(anchor) < RIDE_WINDOW_MS;
    });
    const rideMessages = data.ride_messages ?? [];
    const rideMembers = data.ride_members ?? [];
    const nameById = new Map<string, string>();

    runtime.registered = data.stats?.registered ?? 0;
    runtime.isOwner = Boolean(data.is_owner);
    runtime.myArea = data.my_area || runtime.myArea;
    if (Array.isArray(data.areas) && data.areas.length) runtime.areas = data.areas;
    runtime.activeNow = data.stats?.active_now ?? 0;
    runtime.online = true;

    const offerByShop: Record<string, Offer> = {};
    // Only the live offer of a shop shows; an old one stays in the table but is retired.
    offers.filter((offer) => offer.active).forEach((offer) => {
        offerByShop[offer.shop_id] = { id: offer.id, kind: offer.kind as Offer['kind'], title: offer.title, terms: offer.terms ?? '' };
    });
    const places = await hydratePlaces();
    const photosByShop = await hydratePhotos();
    const shopList = shops.map((row) => ({
        ...toShop(row),
        offer: offerByShop[row.id] ?? null,
        place: places[row.id] ?? toShop(row).place,
        photos: photosByShop[row.id] ?? [],
    }));

    const reviewList: Review[] = reviews.map((row) => ({
        id: row.id, shopId: row.shop_id, author: row.author ?? 'مجهول الهوية', masked: Boolean(row.masked),
        stars: row.stars, text: row.body ?? '', when: timeAgo(row.created_at), reply: row.reply ?? undefined,
        helpful: row.helpful ?? 0, helpfulMine: Boolean(row.helpful_mine),
        photo: row.photo_key ? photoByKey[row.photo_key] : undefined,
        mine: Boolean(row.mine),
    }));

    const reportList: Report[] = complaints.map((row) => ({
        id: row.id, target: row.target ?? 'منطقتنا', reason: row.reason ?? '', text: row.body ?? '',
        when: timeAgo(row.created_at), by: row.mine ? 'أنت' : (row.author || 'مجهول الهوية'),
        mine: Boolean(row.mine),
        status: row.status === 'done' ? reportStatus.done : reportStatus.open,
    }));

    const mySuggestionList: Suggestion[] = (data.my_suggestions ?? []).map((row) => ({
        id: row.id, author: 'أنت', text: row.body, when: timeAgo(row.created_at), likes: 0, mine: true,
        reply: row.reply ?? undefined,
    }));

    const suggestionList: Suggestion[] = suggestions.map((row) => ({
        id: row.id, author: row.author ?? 'مجهول الهوية', text: row.body, when: timeAgo(row.created_at),
        likes: row.likes ?? 0, mine: Boolean(row.mine),
    }));

    // one call, once per refresh: the list and the count together
    const notif = await fetchNotifications();
    const asks = await fetchAskInbox();

    // الأسماء متتبعتش في الـpayload لأي حد. المالك وحده بيطلبها في نداء منفصل،
    // والسيرفر بيرفض أي حد تاني (NOT_OWNER) فمفيش اسم بيوصل لجهاز غير جهازه.
    const ownerNames = runtime.isOwner
        ? await fetchOwnerChatNames()
        : { chat: {}, ride: {} };
    const chatList: ChatMessage[] = chat.map((row) => {
        // رد المساعد الآلي: بيتعرف من سطر «(رد آلي)» اللي بيتكتب مع الرد نفسه
        const raw = String(row.body ?? '');
        const isBot = /\(\s*رد آلي\s*\)\s*$/.test(raw);
        // رسالة موعد الصلاة: بتتكتب من السيرفر من غير شخص، وبتتعرف من أول السطر
        const isPrayer = raw.startsWith('🕌');
        return {
        id: row.id, author: isBot ? 'مساعد الموظفين' : isPrayer ? 'منطقتي' : (row.support ? 'الدعم' : (row.mine ? 'أنت' : 'مجهول الهوية')),
        mine: Boolean(row.mine), support: Boolean(row.support), bot: isBot,
        text: isBot ? raw.replace(/\s*\(\s*رد آلي\s*\)\s*$/, '') : row.body, when: timeAgo(row.created_at), at: row.created_at, deleted: Boolean((row as { deleted?: boolean }).deleted),
        photo: row.photo_key ? (row.photo_key.includes('/') ? STORAGE_PUBLIC + row.photo_key : photoByKey[row.photo_key]) : undefined,
        place: (typeof row.lat === 'number' && typeof row.lon === 'number') ? { lat: row.lat, lon: row.lon } : undefined,
        sender: ownerNames.chat[row.id],
        };
    });

    const membersByRide: Record<string, string[]> = {};
    rideMembers.forEach((member) => {
        const label = member.mine ? 'أنت' : maskedLabel('', (membersByRide[member.ride_id] ?? []).length);
        membersByRide[member.ride_id] = [...(membersByRide[member.ride_id] ?? []), label];
    });

    const rideList: Ride[] = rides.map((row) => {
        const messages: RideMessage[] = rideMessages.filter((message) => message.ride_id === row.id).map((message) => ({
            id: message.id, author: message.mine ? 'أنت' : 'مجهول الهوية',
            mine: Boolean(message.mine),
            text: message.body, when: timeAgo(message.created_at), at: message.created_at,
            place: (typeof message.lat === 'number' && typeof message.lon === 'number') ? { lat: message.lat, lon: message.lon } : undefined,
            sender: ownerNames.ride[message.id],
        }));
        const statusLabel = row.status === 'open' ? 'مفتوح'
            : row.status === 'taken' ? 'حد خده'
                : row.status === 'done' ? 'خلص'
                    : row.status === 'cancelled' ? 'ملغي' : 'منتهي';
        return {
            id: row.id, kind: row.kind, from: row.from_place, to: row.to_place, when: timeAgo(row.created_at),
            status: statusLabel, statusCode: row.status,
            driver: '', members: membersByRide[row.id] ?? [], messages,
            mine: Boolean(row.mine), driverMine: Boolean(row.driver_mine),
            memberCount: typeof row.members === 'number' ? row.members : (membersByRide[row.id] ?? []).length,
            createdAt: row.created_at, takenAt: row.taken_at ?? undefined,
            fare: typeof row.fare === 'number' ? row.fare : null,
        };
    });

    return {
        // «تقييماتي» is this person's own reviews, never the neighbourhood's.
        favs: Array.isArray(data.follows) ? data.follows : [],
        myReviews: reviewList.filter((review) => review.mine),
        // the ratings and the shop pages need everybody's reviews, not only mine
        reviews: reviewList,
        helpful: reviewList.filter((review) => review.helpfulMine).map((review) => review.id),
        reportedReviews: [],
        addedShops: shopList, addedOffers: [],
        shopEdits: {}, chat: chatList, reports: reportList, complaintsSeen: reportList.length,
        rides: rideList, suggestions: suggestionList, mySuggestions: mySuggestionList,
        profile: { name: profileName, handle: prefs.handle, bio: prefs.bio, anonymous: prefs.anonymous, chatNotifs: true },
        // Only the shop this person created is theirs to edit.
        ownerShopId: shopList.find((shop) => shop.mine)?.id ?? '',
        notifications: notif.items,
        notifUnread: notif.unread,
        asks: asks.mine,
        shopAsks: asks.shop,
        adminAsks: asks.admin,
        readNotifications: true,
    };
}

// ---------- push local changes ----------
function diffById<T extends { id: string }>(previous: T[], next: T[]) {
    const previousMap = new Map(previous.map((row) => [row.id, row]));
    const nextIds = new Set(next.map((row) => row.id));
    const added: T[] = [];
    const changed: T[] = [];
    next.forEach((row) => {
        const before = previousMap.get(row.id);
        if (!before) added.push(row);
        else if (JSON.stringify(before) !== JSON.stringify(row)) changed.push(row);
    });
    const removed = previous.filter((row) => !nextIds.has(row.id)).map((row) => row.id);
    return { added, changed, removed };
}

async function push(previous: AppState, next: AppState): Promise<void> {
    if (!next.profile.name) return;
    await ensurePerson(next.profile.name, false);

    // What this person follows, and which reviews they found helpful.
    const followAdded = next.favs.filter((id) => !previous.favs.includes(id));
    const followRemoved = previous.favs.filter((id) => !next.favs.includes(id));
    await writeRows('follows', followAdded.map((shopId) => ({ shop_id: shopId })));
    await writeRows('follows', followRemoved.map((shopId) => ({ shop_id: shopId })), 'delete');

    const helpfulAdded = next.helpful.filter((id) => !previous.helpful.includes(id));
    const helpfulRemoved = previous.helpful.filter((id) => !next.helpful.includes(id));
    await writeRows('review_helpful', helpfulAdded.map((reviewId) => ({ review_id: reviewId })));
    await writeRows('review_helpful', helpfulRemoved.map((reviewId) => ({ review_id: reviewId })), 'delete');

    const reviewDiff = diffById(previous.myReviews, next.myReviews);
    await writeRows('reviews', [...reviewDiff.added, ...reviewDiff.changed].map((review) => ({
        id: review.id, shop_id: review.shopId, author: review.author, masked: review.masked,
        stars: review.stars, body: review.text, reply: review.reply ?? null, helpful: review.helpful,
    })));
    await writeRows('reviews', reviewDiff.removed.map((id) => ({ id })), 'delete');

    const reportDiff = diffById(previous.reports, next.reports);
    await writeRows('complaints', [...reportDiff.added, ...reportDiff.changed].map((report) => ({
        id: report.id, target: report.target, reason: report.reason, body: report.text, author: report.by,
        status: report.status === reportStatus.done ? 'done' : 'open',
    })));

    const suggestionDiff = diffById(previous.suggestions ?? [], next.suggestions ?? []);
    await writeRows('suggestions', suggestionDiff.added.map((item) => ({
        id: item.id, author: item.author, body: item.text, likes: item.likes,
    })));

    const chatDiff = diffById(previous.chat, next.chat);
    await writeRows('chat_messages', [...chatDiff.added, ...chatDiff.changed].map((message) => ({
        id: message.id, author: message.author, body: message.text,
        lat: message.place ? message.place.lat : null,
        lon: message.place ? message.place.lon : null,
    })));
    await writeRows('chat_messages', chatDiff.removed.map((id) => ({ id })), 'delete');

    const rideDiff = diffById(previous.rides, next.rides);
    for (const ride of [...rideDiff.added, ...rideDiff.changed]) {
        await writeRows('rides', [{
            id: ride.id, kind: ride.kind, from_place: ride.from, to_place: ride.to,
            status: ride.status === 'مفتوح' ? 'open' : 'closed',
        }]);
    }
    // Only the person who opened a ride is joined by opening it. Someone else joining
    // is their own act, and leaving must never be undone by the next save.
    for (const ride of rideDiff.added) {
        await writeRows('ride_members', [{ ride_id: ride.id }]);
    }
    await writeRows('rides', rideDiff.removed.map((id) => ({ id })), 'delete');

    const previousMessages = previous.rides.flatMap((ride) => ride.messages.map((message) => ({ ...message, rideId: ride.id })));
    const nextMessages = next.rides.flatMap((ride) => ride.messages.map((message) => ({ ...message, rideId: ride.id })));
    const messageDiff = diffById(previousMessages, nextMessages);
    await writeRows('ride_messages', [...messageDiff.added, ...messageDiff.changed].map((message) => ({
        id: message.id, ride_id: message.rideId, author: message.author, body: message.text,
        lat: message.place ? message.place.lat : null,
        lon: message.place ? message.place.lon : null,
    })));
    await writeRows('ride_messages', messageDiff.removed.map((id) => ({ id })), 'delete');

    const shopDiff = diffById(previous.addedShops, next.addedShops);
    await writeRows('shops', [...shopDiff.added, ...shopDiff.changed].map((shop) => shopRow(shop)));
    const edits = Object.entries(next.shopEdits).filter(([shopId, edit]) => JSON.stringify(previous.shopEdits[shopId] ?? {}) !== JSON.stringify(edit));
    for (const [shopId, edit] of edits) {
        const shop = next.addedShops.find((item) => item.id === shopId);
        if (!shop) continue;
        const { offer, ...rest } = edit;
        if (Object.keys(rest).length) await writeRows('shops', [shopRow(shop, rest)]);
        if (offer === null) await writeRows('offers', [{ shop_id: shopId }], 'delete');
    }

    const offerDiff = diffById(previous.addedOffers.map((entry) => ({ id: entry.offer.id, ...entry })), next.addedOffers.map((entry) => ({ id: entry.offer.id, ...entry })));
    await writeRows('offers', [...offerDiff.added, ...offerDiff.changed].map((entry) => ({
        id: entry.offer.id, shop_id: entry.shopId, kind: entry.offer.kind, title: entry.offer.title,
        terms: entry.offer.terms, active: true,
    })));
}

/** Owner view: every suggestion with the name each person registered with. The code is checked by the database. */
export async function loadAllSuggestions(code: string): Promise<Suggestion[] | null> {
    const response = await req('rpc/all_suggestions', { method: 'POST', body: JSON.stringify({ p_code: code }) });
    if (!response.ok) return null;
    const rows = await response.json() as { id: string; author: string; body: string; likes: number; created_at: string }[];
    return rows.map((row) => ({
        id: row.id, author: row.author || 'بدون اسم', text: row.body, when: timeAgo(row.created_at), likes: row.likes ?? 0,
    }));
}

// ---------- التسجيل: سواقين الدليفري / مدرسين / استمسار ----------

export type RegKind = 'driver' | 'teacher' | 'seek' | 'sell' | 'buy' | 'craft';
export type RegRow = { id: string; kind?: RegKind; person?: string; name: string; phone: string; data: Record<string, string>; available?: boolean; created_at: string };

/** سجّل بياناتك. بيرجع false لو السيرفر مااستلمهاش. */
export async function submitRegistration(kind: RegKind, name: string, phone: string, data: Record<string, string>): Promise<boolean> {
    try {
        const response = await req('rpc/reg_add', {
            method: 'POST',
            body: JSON.stringify({ p_token: deviceToken(), p_kind: kind, p_name: name, p_phone: phone, p_data: data }),
        });
        return response.ok;
    } catch {
        return false;
    }
}

/** صاحب التطبيق بس: اللي اتسجل. أي حد تاني السيرفر بيرفضه ويرجع null. */
export async function fetchRegistrations(kind: RegKind): Promise<RegRow[] | null> {
    try {
        const response = await req('rpc/reg_list', {
            method: 'POST',
            body: JSON.stringify({ p_token: deviceToken(), p_kind: kind, p_area: runtime.viewArea }),
        });
        if (!response.ok) return null;
        return await response.json() as RegRow[];
    } catch {
        return null;
    }
}

/** تسجيلي: التسجيلات اللي الشخص ده عملها هو بس. السيرفر بيرجّع صفوفه هو، مش صفوف حد تاني. */
export async function fetchMyRegistrations(): Promise<RegRow[] | null> {
    try {
        const response = await req('rpc/reg_mine', { method: 'POST', body: JSON.stringify({ p_token: deviceToken() }) });
        if (!response.ok) return null;
        return await response.json() as RegRow[];
    } catch {
        return null;
    }
}

/** صاحب الإعلان في «السمسار» بيعدّل إعلانه هو. السيرفر بيرفض أي صف مش بتاعه. */
export async function editMyRegistrationAd(id: string, name: string, phone: string, data: Record<string, string>, available: boolean): Promise<boolean> {
    try {
        const response = await req('rpc/reg_edit_ad', {
            method: 'POST',
            body: JSON.stringify({ p_token: deviceToken(), p_id: id, p_name: name, p_phone: phone, p_data: data, p_available: available }),
        });
        return response.ok;
    } catch {
        return false;
    }
}

/** يشيل إعلان «السمسار» بتاعه هو بس. */
export async function removeMyRegistrationAd(id: string): Promise<boolean> {
    try {
        const response = await req('rpc/reg_remove_ad', {
            method: 'POST',
            body: JSON.stringify({ p_token: deviceToken(), p_id: id }),
        });
        return response.ok;
    } catch {
        return false;
    }
}

/** تعديل الاسم والرقم في تسجيل الشخص نفسه. السيرفر بيرفض أي صف مش بتاعه. */
export async function updateMyRegistration(id: string, name: string, phone: string): Promise<boolean> {
    try {
        const response = await req('rpc/reg_update', {
            method: 'POST',
            body: JSON.stringify({ p_token: deviceToken(), p_id: id, p_name: name, p_phone: phone }),
        });
        return response.ok;
    } catch {
        return false;
    }
}

// ---------- عدّاد الضغطات ----------

export type TapSection = 'driver' | 'broker' | 'teacher' | 'market' | 'craft' | 'ad' | 'offers' | 'shop';
export type TapAction = 'tab' | 'open' | 'ask' | 'contact' | 'call' | 'details' | 'view';

/** ضغطة واحدة. مش بنستنى رد، ومش بنوقف الشاشة لو الشبكة وقعت. */
export function tap(section: TapSection, targetKind: 'tab' | 'reg' | 'listing' | 'ad' | 'shop', targetId: string, action: TapAction, name?: string): void {
    try {
        void req('rpc/tap_add', {
            method: 'POST',
            body: JSON.stringify({ p_token: deviceToken(), p_section: section, p_target_kind: targetKind, p_target_id: targetId, p_action: action, p_name: name ?? null }),
        }).catch(() => undefined);
    } catch {
        // الضغطة مش أهم من الشاشة
    }
}

export type TapStats = {
    window_days: number; total: number; today: number; calls: number; people: number;
    by_section: { section: string; n: number }[];
    by_action: { action: string; n: number }[];
    by_day: { day: string; n: number }[];
    top: { section: string; target_kind: string; target_id: string; name: string; action: string; n: number }[];
};

/** أرقام «عدد الظهور» لكل هدف في قسم: الظهور + 2 × الضغطات. */
export async function fetchTapCounts(section?: TapSection): Promise<{ section: string; target_id: string; views: number; taps: number; score: number }[] | null> {
    try {
        const response = await req('rpc/tap_counts', { method: 'POST', body: JSON.stringify({ p_section: section ?? null }) });
        if (!response.ok) return null;
        return await response.json() as { section: string; target_id: string; views: number; taps: number; score: number }[];
    } catch {
        return null;
    }
}

/** إحصائيات الضغطات — صاحب التطبيق بس. أي حد تاني السيرفر بيرفضه. */
export async function fetchTapStats(days = 7): Promise<TapStats | null> {
    try {
        const response = await req('rpc/tap_stats', { method: 'POST', body: JSON.stringify({ p_token: deviceToken(), p_days: days }) });
        if (!response.ok) return null;
        return await response.json() as TapStats;
    } catch {
        return null;
    }
}

// ---------- الصنايعية: عرض عام قسم قسم + تسجيل ----------

/** أقسام الصنايعية من الداتا، مش من الكود: مهنة جديدة = سطر في mawzafin.craft_trades. */
export async function fetchCraftTrades(): Promise<string[] | null> {
    try {
        const response = await req('rpc/craft_trades_list', { method: 'POST', body: '{}' });
        if (!response.ok) return null;
        const data = await response.json() as string[];
        return Array.isArray(data) && data.length ? data : null;
    } catch { return null; }
}

/** صانيعي زي ما الناس بتشوفه: من غير رقم موبايل. */
export type CraftRow = {
    id: string; name: string; trade: string; area: string; hours: string; note: string; available: boolean; created_at: string;
    rating_avg?: number; rating_count?: number; contacts?: number;
    /** رقم الصانيعي — ظاهر للناس كلها */
    phone?: string | null;
};

/** قايمة صنايعية قسم واحد (أو كل الأقسام لو مفيش قسم) — الفلترة على السيرفر. */
export async function fetchCraftPublic(trade?: string): Promise<CraftRow[] | null> {
    try {
        const response = await req('rpc/craft_public', {
            method: 'POST',
            body: JSON.stringify({ p_trade: trade && trade.length ? trade : null, p_token: deviceToken(), p_area: runtime.viewArea }),
        });
        if (!response.ok) return null;
        return await response.json() as CraftRow[];
    } catch {
        return null;
    }
}

/** سجّل صانيعي. بيرجع false لو السيرفر مااستلمهاش. */
export async function submitCraft(name: string, phone: string, trade: string, area: string, hours: string, note: string): Promise<boolean> {
    try {
        const response = await req('rpc/craft_add', {
            method: 'POST',
            body: JSON.stringify({ p_token: deviceToken(), p_name: name, p_phone: phone, p_trade: trade, p_area: area, p_hours: hours, p_note: note }),
        });
        return response.ok;
    } catch {
        return false;
    }
}

/** صاحب التطبيق بس: كل الصنايعية بأرقامهم. أي حد تاني السيرفر بيرفضه. */
export async function fetchCraftOwnerList(): Promise<RegRow[] | null> {
    try {
        const response = await req('rpc/craft_list', { method: 'POST', body: JSON.stringify({ p_token: deviceToken(), p_area: runtime.viewArea }) });
        if (!response.ok) return null;
        return await response.json() as RegRow[];
    } catch {
        return null;
    }
}

/** الصانيعي يعلّم نفسه متاح أو مش متاح. */
export async function setCraftAvailable(available: boolean): Promise<boolean> {
    try {
        const response = await req('rpc/craft_available', {
            method: 'POST',
            body: JSON.stringify({ p_token: deviceToken(), p_available: available }),
        });
        return response.ok;
    } catch {
        return false;
    }
}

// ---------- سواقين الدليفري: عرض عام + «اطلبني» ----------

export type PublicDriver = { id: string; name: string; vehicle: string; area: string; hours: string; available: boolean };
export type DriverAsk = { id: string; body: string; seen: boolean; created_at: string; kind?: string; driver: string; driver_phone: string; from_name: string; dm?: string | null };

/** قايمة السواقين لأي حد — من غير أرقام موبايل. */
export async function fetchPublicDrivers(): Promise<PublicDriver[] | null> {
    try {
        const response = await req('rpc/driver_public', { method: 'POST', body: JSON.stringify({ p_token: deviceToken(), p_area: runtime.viewArea }) });
        if (!response.ok) return null;
        return await response.json() as PublicDriver[];
    } catch {
        return null;
    }
}

/** السواق يعلّم نفسه متاح أو مش متاح. */
export async function setDriverAvailable(available: boolean): Promise<boolean> {
    try {
        const response = await req('rpc/reg_available', {
            method: 'POST',
            body: JSON.stringify({ p_token: deviceToken(), p_available: available }),
        });
        return response.ok;
    } catch {
        return false;
    }
}

/** «اطلبني»: الطلب بيروح لصاحب التطبيق بس. */
export async function sendDriverAsk(registrationId: string, body: string): Promise<'ok' | 'self' | 'fail'> {
    return await sendRegistrationAsk(registrationId, body);
}

/** صاحب التطبيق بس: طلبات السواقين. */
export async function fetchDriverInbox(): Promise<DriverAsk[] | null> {
    try {
        const response = await req('rpc/driver_inbox', { method: 'POST', body: JSON.stringify({ p_token: deviceToken(), p_area: runtime.viewArea }) });
        if (!response.ok) return null;
        return await response.json() as DriverAsk[];
    } catch {
        return null;
    }
}

export async function markDriverInboxSeen(): Promise<void> {
    try {
        await req('rpc/driver_inbox_seen', { method: 'POST', body: JSON.stringify({ p_token: deviceToken() }) });
    } catch {
        // مش مهم لو مااتعلمتش مقروء
    }
}

export type PublicListing = { id: string; name: string; kind: string; space: string; rooms: string; floor: string; finish: string; zone: string; price: string; note: string };

/** إعلانات السماسرة (ببيع) لأي حد — من غير أرقام موبايل. */
export async function fetchBrokerListings(): Promise<PublicListing[] | null> {
    try {
        const response = await req('rpc/broker_public', { method: 'POST', body: JSON.stringify({ p_token: deviceToken(), p_area: runtime.viewArea }) });
        if (!response.ok) return null;
        return await response.json() as PublicListing[];
    } catch {
        return null;
    }
}

/** «تواصل» أو «اطلبني»: الرسالة بتروح لصاحب التطبيق بس. */
export async function sendRegistrationAsk(registrationId: string, body: string): Promise<'ok' | 'self' | 'fail'> {
    try {
        const response = await req('rpc/reg_ask', {
            method: 'POST',
            body: JSON.stringify({ p_token: deviceToken(), p_registration_id: registrationId, p_body: body }),
        });
        if (response.ok) return 'ok';
        const why = await response.text().catch(() => '');
        return why.indexOf('SELF') >= 0 ? 'self' : 'fail';
    } catch {
        return 'fail';
    }
}

export type PublicRow = {
    id: string; kind: RegKind; name: string; available: boolean; data: Record<string, string>; created_at: string;
    /** أرقام حقيقية من mawzafin.reg_ratings — صفر معناها محدش قيّم لسه، مش تقييم وحش */
    rating_avg?: number; rating_count?: number;
    /** ضغطات «تواصل / اتصل» الحقيقية على الشخص ده من mawzafin.tap_events */
    contacts?: number;
    /** رقم السواق — ظاهر للناس كلها (سواقين بس، باقي الأقسام لأ) */
    phone?: string | null;
};

/** تقييم شخص جوه تاب من التابات الأربعة: نجمة من ١ لـ٥، مرة واحدة لكل شخص لكل إعلان. */
export async function rateReg(regId: string, stars: number): Promise<{ average: number; count: number } | 'self' | null> {
    try {
        const response = await req('rpc/reg_rate', {
            method: 'POST',
            body: JSON.stringify({ p_token: deviceToken(), p_reg_id: regId, p_stars: stars }),
        });
        if (!response.ok) {
            const text = await response.text();
            return text.includes('SELF') ? 'self' : null;
        }
        const data = await response.json() as { average?: number; count?: number };
        return { average: Number(data.average) || 0, count: Number(data.count) || 0 };
    } catch {
        return null;
    }
}

/** كل التسجيلات لأي حد — من غير أرقام موبايل. */
export async function fetchPublicRows(): Promise<PublicRow[] | null> {
    try {
        const response = await req('rpc/reg_public', { method: 'POST', body: JSON.stringify({ p_token: deviceToken(), p_area: runtime.viewArea }) });
        if (!response.ok) return null;
        return await response.json() as PublicRow[];
    } catch {
        return null;
    }
}

// ---------- الشات الخاص: بين صاحب التطبيق والشخص اللي سجّل بياناته — محدش تالت بيشوفه ----------

export type RegChatMessage = { id: string; body: string; at: string; mine: boolean };
export type RegChat = { name?: string; phone?: string; messages: RegChatMessage[] };
/** أسعار النهاردة: كل رقم جاي مع مصدره ووقت آخر تحديث، والتطبيق بيعرض الصدق مش تخمين. */
export type PriceRow = {
    key: string; section: 'gold' | 'fx' | 'food'; label: string; unit?: string | null;
    min?: number | null; max?: number | null; single?: number | null;
    source_name?: string | null; source_url?: string | null; source_date?: string | null; source_at?: string | null;
};
export type DailyPrices = { today: string; rows: PriceRow[] };

export async function fetchDailyPrices(): Promise<DailyPrices | null> {
    try {
        const response = await req('rpc/daily_prices', { method: 'POST', body: JSON.stringify({}) });
        if (!response.ok) return null;
        const data = await response.json() as DailyPrices;
        return { today: String(data.today || ''), rows: Array.isArray(data.rows) ? data.rows : [] };
    } catch {
        return null;
    }
}

export type OwnerRegThread = { person: string; name: string; phone: string; last: string; last_at: string; unseen: number };

/** خيط الشخص: بيرجّع رسايله هو بس، وأول ما يتفتح رسايل صاحب التطبيق بتتعلم مقروءة. */
export async function fetchRegChat(): Promise<RegChat | null> {
    try {
        const response = await req('rpc/reg_chat_thread', { method: 'POST', body: JSON.stringify({ p_token: deviceToken() }) });
        if (!response.ok) return null;
        const data = await response.json() as { messages?: { id: string; body: string; at: string; mine?: boolean }[] };
        return { messages: (data.messages ?? []).map((row) => ({ id: row.id, body: row.body, at: row.at, mine: Boolean(row.mine) })) };
    } catch {
        return null;
    }
}

/** الشخص بيبعت رسالة لصاحب التطبيق. */
export async function sendRegChat(body: string): Promise<boolean> {
    try {
        const response = await req('rpc/reg_chat_send', { method: 'POST', body: JSON.stringify({ p_token: deviceToken(), p_body: body }) });
        return response.ok;
    } catch {
        return false;
    }
}

/** كام رسالة جديدة من صاحب التطبيق — من غير ما تعلّم حاجة مقروءة. */
export async function fetchRegChatBadge(): Promise<number> {
    try {
        const response = await req('rpc/reg_chat_badge', { method: 'POST', body: JSON.stringify({ p_token: deviceToken() }) });
        if (!response.ok) return 0;
        const data = await response.json() as { new?: number };
        return Number(data.new ?? 0) || 0;
    } catch {
        return 0;
    }
}

/** صاحب التطبيق بس: كل الخيوط وآخر رسالة في كل واحد. */
export async function fetchOwnerRegChats(): Promise<OwnerRegThread[] | null> {
    try {
        const response = await req('rpc/owner_reg_chats', { method: 'POST', body: JSON.stringify({ p_token: deviceToken() }) });
        if (!response.ok) return null;
        return await response.json() as OwnerRegThread[];
    } catch {
        return null;
    }
}

/** صاحب التطبيق: خيط واحد مع شخص، وأول ما يفتحه رسايل الشخص بتتعلم مقروءة. */
export async function fetchOwnerRegThread(person: string): Promise<RegChat | null> {
    try {
        const response = await req('rpc/owner_reg_thread', { method: 'POST', body: JSON.stringify({ p_token: deviceToken(), p_person: person }) });
        if (!response.ok) return null;
        const data = await response.json() as { name?: string; phone?: string; messages?: { id: string; body: string; at: string; mine?: boolean }[] };
        return {
            name: data.name ?? '',
            phone: data.phone ?? '',
            messages: (data.messages ?? []).map((row) => ({ id: row.id, body: row.body, at: row.at, mine: Boolean(row.mine) })),
        };
    } catch {
        return null;
    }
}

/** صاحب التطبيق بيرد على الشخص. */
export async function sendOwnerRegChat(person: string, body: string): Promise<boolean> {
    try {
        const response = await req('rpc/owner_reg_send', { method: 'POST', body: JSON.stringify({ p_token: deviceToken(), p_person: person, p_body: body }) });
        return response.ok;
    } catch {
        return false;
    }
}

// ---------- «مستعمل»: سوق جوه التطبيق — إعلان مجاني، ورقم واسم لصاحب التطبيق بس ----------

export const MARKET_CATEGORIES = [
    'موبايلات', 'إلكترونيات', 'أثاث ومكتب', 'أجهزة منزلية', 'عربيات وموتوسيكلات',
    'ملابس', 'كتب ومكتبة', 'ألعاب', 'حاجات تانية',
];

export type MarketAd = {
    id: string; title: string; body: string; price: string; category: string; area: string;
    photo: string | null; status: string; created_at: string; mine: boolean;
    phone?: string | null; seller?: string | null;
};
export type MarketInput = { title: string; price: string; category: string; area: string; body: string; phone: string; photo?: string | null };

/** رابط الصورة: نفس خزنة صور المحلات، ومجلد market جواها. */
export function marketPhotoUrl(key: string | null | undefined): string {
    return key ? `${STORAGE_PUBLIC}${key}` : '';
}

/** صورة الإعلان: بنصغّرها على الموبايل الأول، وبعدين بترفع. بترجع مسارها في الخزنة. */
export async function uploadMarketPhoto(file: File): Promise<string> {
    const shot = await compressPhoto(file, 1000, 260 * 1024, 0.72);
    const stamp = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const path = `market/${stamp}.jpg`;
    await putObject(path, shot.blob);
    return path;
}

/** صورة خدمات الجيران: بنصغّرها على الموبايل الأول، وبعدين بترفع. بترجع مسارها في الخزنة. */
export async function uploadNeighborPhoto(file: File): Promise<string> {
    const shot = await compressPhoto(file, 1000, 260 * 1024, 0.72);
    const stamp = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const path = `neighbors/${stamp}.jpg`;
    await putObject(path, shot.blob);
    return path;
}

/** رابط صورة من مسارها في الخزنة. */
export function neighborPhotoUrl(key: string | null | undefined): string {
    return key ? `${STORAGE_PUBLIC}${key}` : '';
}

/** كل الإعلانات الشغالة، مع بحث ومنطقة وقسم. الرقم بيرجع لصاحب التطبيق بس. */
export async function fetchMarketAds(search: string, area: string, category: string): Promise<MarketAd[] | null> {
    try {
        const response = await req('rpc/market_list', {
            method: 'POST',
            body: JSON.stringify({ p_token: deviceToken(), p_search: search, p_area: area, p_category: category }),
        });
        if (!response.ok) return null;
        return await response.json() as MarketAd[];
    } catch {
        return null;
    }
}

/** إعلاناتي أنا. */
/** درشة الطلب: خيط خاص بين صاحب التطبيق واللي بعت الطلب. */
export type AskChatMessage = { id: number; body: string; at: string; mine: boolean };
export type AskChatThread = { request: { id: string; body: string; at: string }; messages: AskChatMessage[] };

export async function fetchAskThread(requestId: string): Promise<AskChatThread | null> {
    try {
        const response = await req('rpc/driver_ask_thread', {
            method: 'POST',
            body: JSON.stringify({ p_token: deviceToken(), p_request_id: requestId }),
        });
        if (!response.ok) return null;
        const data = await response.json() as AskChatThread & { ok: boolean };
        return { request: data.request, messages: data.messages ?? [] };
    } catch { return null; }
}

export async function sendAskMessage(requestId: string, body: string): Promise<boolean> {
    try {
        const response = await req('rpc/driver_ask_send', {
            method: 'POST',
            body: JSON.stringify({ p_token: deviceToken(), p_request_id: requestId, p_body: body }),
        });
        return response.ok;
    } catch { return false; }
}

export async function fetchAskBadge(): Promise<number> {
    try {
        const response = await req('rpc/driver_ask_badge', { method: 'POST', body: JSON.stringify({ p_token: deviceToken() }) });
        if (!response.ok) return 0;
        const data = await response.json() as { unseen?: number };
        return Number(data.unseen ?? 0);
    } catch { return 0; }
}

export async function fetchAskUnseen(): Promise<Record<string, number>> {
    try {
        const response = await req('rpc/driver_ask_unseen_map', { method: 'POST', body: JSON.stringify({ p_token: deviceToken() }) });
        if (!response.ok) return {};
        const data = await response.json() as { map?: Record<string, number> };
        return data.map ?? {};
    } catch { return {}; }
}

export type MyAsk = { id: string; body: string; at: string; unseen: number; last: string | null; dm?: string | null };

export async function fetchMyAsks(): Promise<MyAsk[] | null> {
    try {
        const response = await req('rpc/driver_ask_mine', { method: 'POST', body: JSON.stringify({ p_token: deviceToken() }) });
        if (!response.ok) return null;
        const data = await response.json() as { items?: MyAsk[] };
        return data.items ?? [];
    } catch { return null; }
}

export async function fetchMyMarketAds(): Promise<MarketAd[] | null> {
    try {
        const response = await req('rpc/market_mine', { method: 'POST', body: JSON.stringify({ p_token: deviceToken() }) });
        if (!response.ok) return null;
        return await response.json() as MarketAd[];
    } catch {
        return null;
    }
}

export async function addMarketAd(input: MarketInput): Promise<boolean> {
    try {
        const response = await req('rpc/market_add', {
            method: 'POST',
            body: JSON.stringify({
                p_token: deviceToken(), p_title: input.title, p_price: input.price, p_category: input.category,
                p_area: input.area, p_body: input.body, p_phone: input.phone, p_photo: input.photo ?? null,
            }),
        });
        return response.ok;
    } catch {
        return false;
    }
}

/** تعديل إعلاني أو تعليمه اتباع. */
export async function updateMarketAd(id: string, input: Partial<MarketInput>, status: 'active' | 'sold' = 'active'): Promise<boolean> {
    try {
        const response = await req('rpc/market_update', {
            method: 'POST',
            body: JSON.stringify({
                p_token: deviceToken(), p_id: id, p_title: input.title ?? '', p_price: input.price ?? '',
                p_category: input.category ?? '', p_area: input.area ?? '', p_body: input.body ?? '',
                p_phone: input.phone ?? '', p_photo: input.photo ?? null, p_status: status,
            }),
        });
        return response.ok;
    } catch {
        return false;
    }
}

export async function removeMarketAd(id: string): Promise<boolean> {
    try {
        const response = await req('rpc/market_remove', { method: 'POST', body: JSON.stringify({ p_token: deviceToken(), p_id: id }) });
        return response.ok;
    } catch {
        return false;
    }
}

/** «كلّم على الإعلان»: الرسالة بتروح لصندوق صاحب التطبيق بس. */
export async function askAboutAd(adId: string, body: string): Promise<boolean> {
    try {
        const response = await req('rpc/market_ask', { method: 'POST', body: JSON.stringify({ p_token: deviceToken(), p_ad: adId, p_body: body }) });
        return response.ok;
    } catch {
        return false;
    }
}

/**
 * صاحب التطبيق وحده: صفحة الشخص. السيرفر بيرفض أي حد تاني (NOT_OWNER)،
 * والرقم مش بيرجع في أي نداء تاني لأي حد.
 */
export type PersonPage = {
    id: string; name: string; phone: string | null; joined: string; last_seen: string; photo: boolean;
    shops: number; ads: number; asks: number; reviews: number; rides: number; regs: number; reports: number;
};

/** عنصر واحد من نشاط الشخص: محل، إعلان، طلب، تقييم، مشوار، أو تسجيل. */
export type PersonItem = { id: string; title: string; sub: string; at: string; shop?: string };

/** اللي ورا رقم في كارت «النشاط» — لصاحب التطبيق بس، والسيرفر بيرفض غير كده. */
export async function fetchPersonItems(person: string, kind: string): Promise<PersonItem[] | null> {
    try {
        const response = await req('rpc/owner_person_items', { method: 'POST', body: JSON.stringify({ p_token: deviceToken(), p_person: person, p_kind: kind }) });
        if (!response.ok) return null;
        const rows = await response.json();
        return Array.isArray(rows) ? rows as PersonItem[] : [];
    } catch {
        return null;
    }
}

export async function fetchPersonPage(id: string): Promise<PersonPage | null> {
    try {
        const response = await req('rpc/owner_person', { method: 'POST', body: JSON.stringify({ p_token: deviceToken(), p_person: id }) });
        if (!response.ok) return null;
        const row = await response.json() as PersonPage | null;
        return row && row.id ? row : null;
    } catch {
        return null;
    }
}

/** تسجيل أول مرة: الاسم والرقم مع بعض، والسيرفر هو اللي بيقرر الاسم النهائي. */
export async function registerPerson(name: string, phone: string): Promise<boolean> {
    return ensurePerson(name, true, phone);
}

/** دخول حساب قديم برقم الموبايل بس (من غير اسم) — الحساب لازم يكون موجود فعلًا ومش بيتعمل حساب جديد. */
export async function signInExistingPhone(phone: string): Promise<boolean> {
    return ensurePerson('', false, phone, true);
}

/** اسم صاحب الحساب اللي السيرفر رجّعه في آخر دخول. */
export function myName(): string {
    return personName;
}

/** اللي سجلوا قبل ما الرقم يبقى مطلوب: بيحطوا رقمهم مرة واحدة من الشاشة اللي بتظهرلهم. */
export async function saveMyPhone(phone: string): Promise<boolean> {
    try {
        const response = await req('rpc/person_phone_set', { method: 'POST', body: JSON.stringify({ p_token: deviceToken(), p_phone: phone }) });
        if (!response.ok) {
            const reason = await response.text().catch(() => '');
            if (reason.indexOf('BAD_PHONE') >= 0) {
                runtime.refusal = 'رقم الموبايل مش مظبوط. اكتبه ١١ رقم يبدأ بـ 010 أو 011 أو 012 أو 015.';
                return false;
            }
            runtime.refusal = 'مش قادرين نحفظ الرقم دلوقتي. جرّب تاني.';
            return false;
        }
        runtime.refusal = '';
        runtime.phoneMissing = false;
        return true;
    } catch {
        runtime.refusal = 'مفيش نت. جرّب تاني لما الشبكة ترجع.';
        return false;
    }
}

/**
 * إعادة قراءة الحالة كلها فورًا — نفس المسار اللي بيشتغل لما اللايف يقول فيه تغيير.
 * بتستعمل بعد خطوة على السيرفر (زي ربط المحل بالحساب) مش بتمر على اللايف.
 */
let refreshNowFn: (() => void) | null = null;
export function refreshNow(): void {
    try {
        refreshNowFn?.();
    } catch {
        // a screen that throws must not stop the caller
    }
}

/**
 * المنطقة: السيرفر بيرجع منطقة الحساب وهل اختارها قبل كده ولا لسه.
 * الشاشة اللي بتظهر أول مرة بتسأل الدالة دي، مش الحالة الكبيرة، عشان الاختيار يبان فورًا.
 */
export async function areaGet(): Promise<{ area: string; chosen: boolean; canSwitch: boolean; areas: { id: string; label: string }[] }> {
    const response = await req('rpc/area_get', { method: 'POST', body: JSON.stringify({ p_token: deviceToken() }) });
    if (!response.ok) throw new Error(`area_get -> ${response.status}`);
    const data = await response.json() as { area?: string; chosen?: boolean; can_switch?: boolean; areas?: { id: string; label: string }[] };
    runtime.myArea = data.area || runtime.myArea;
    runtime.areaChosen = Boolean(data.chosen);
    runtime.canSwitch = Boolean(data.can_switch);
    if (Array.isArray(data.areas) && data.areas.length) runtime.areas = data.areas;
    return { area: runtime.myArea, chosen: runtime.areaChosen, canSwitch: runtime.canSwitch, areas: runtime.areas };
}

/** المناطق المتاحة للعرض في شاشة الدخول قبل التسجيل (مفيش أي بيانات حساب). */
export async function areasPublic(): Promise<{ id: string; label: string }[]> {
    try {
        const response = await req('rpc/areas_public', { method: 'POST', body: '{}' });
        if (!response.ok) return runtime.areas;
        const data = await response.json() as { id?: string; label?: string; logo?: string }[] | { areas?: { id: string; label: string; logo?: string }[]; brand?: { name?: string; logo?: string } };
        const list = Array.isArray(data) ? data : (data.areas ?? []);
        if (!Array.isArray(data) && data.brand) {
            runtime.appLogo = data.brand.logo ? String(data.brand.logo) : '';
            runtime.appName = data.brand.name ? String(data.brand.name) : '';
        }
        const clean = list.filter((row) => row && row.id && row.label).map((row) => ({ id: String(row.id), label: String(row.label), logo: row.logo ? String(row.logo) : '' }));
        if (clean.length) runtime.areas = clean;
        return clean;
    } catch {
        return runtime.areas;
    }
}

/** فحص قبل الدخول: هل الرقم ده عليه حساب قديم؟ بيرجّع أول اسم بس، من غير أي بيانات تانية. */
export async function phoneCheck(phone: string): Promise<{ exists: boolean; name: string }> {
    try {
        const response = await req('rpc/phone_check', { method: 'POST', body: JSON.stringify({ p_phone: phone }) });
        if (!response.ok) return { exists: false, name: '' };
        const data = await response.json() as { exists?: boolean; name?: string };
        return { exists: data?.exists === true, name: typeof data?.name === 'string' ? data.name : '' };
    } catch {
        return { exists: false, name: '' };
    }
}

/**
 * التسجيل: المنطقة بتتحفظ مع الحساب أول مرة بس.
 * حساب قديم اختار قبل كده مش بيتغيّر بالاختيار اللي في شاشة الدخول.
 */
export async function saveAreaIfNew(area: string): Promise<void> {
    if (!area) return;
    try {
        const info = await areaGet();
        if (info.chosen) return;
        await areaSet(area);
    } catch {
        // التسجيل نفسه نجح؛ اختيار المنطقة مايوقفوش
    }
}

/** اختيار المنطقة (أول مرة أو تغيير بعدين). السيرفر بيرفض أي منطقة مش موجودة. */
export async function areaSet(area: string): Promise<void> {
    const response = await req('rpc/area_set', { method: 'POST', body: JSON.stringify({ p_token: deviceToken(), p_area: area }) });
    if (!response.ok) throw new Error(`area_set -> ${response.status} ${await response.text()}`);
    runtime.myArea = area;
    runtime.areaChosen = true;
    // الحالة كلها اتغيّرت (المحلات والدردشة والعروض)، فنعيد قراءتها كلها
    refreshNow();
}

// ---------- the hook the app uses ----------
export function useServerState<S extends AppState>(_key: string, initial: S): [S, (next: S) => void, { ready: boolean; message: string }] {
    const [state, setState] = useState<S>(initial);
    const [ready, setReady] = useState(false);
    const latest = useRef<S>(initial);
    const queue = useRef<Promise<void>>(Promise.resolve());
    const pending = useRef(0);
    const stored = useRef(readLocal<{ token?: string; name?: string }>('mawzafin.session.v2'));
    if (stored.current && stored.current.name) personName = stored.current.name;

    const hydrate = async (name: string, create = false) => {
        try {
            if (name) {
                const ok = await ensurePerson(name, create);
                if (!ok && !sessionRevoked) {
                    // Refused for a bad name or too many attempts: stay on the name screen.
                    latest.current = { ...latest.current, profile: { ...latest.current.profile, name: '' } } as S;
                    setState(latest.current);
                    listeners.forEach((listener) => listener());
                    return;
                }
                if (!ok && sessionRevoked) {
                    // The account was removed: back to the name screen, never a silent new row.
                    latest.current = { ...latest.current, profile: { ...latest.current.profile, name: '' } } as S;
                    setState(latest.current);
                    listeners.forEach((listener) => listener());
                    return;
                }
            }
            if (outbox.length) await flushOutbox();
            const loaded = await loadAll(name);
            const waiting = pendingShops();
            if (waiting.length) {
                const onServer = new Set(loaded.addedShops.map((shop) => shop.id));
                loaded.addedShops = [...waiting.filter((shop) => !onServer.has(shop.id)), ...loaded.addedShops];
            }
            latest.current = { ...loaded, profile: { ...loaded.profile, name: personName || name } } as S;
            setState(latest.current);
            listeners.forEach((listener) => listener());
        } catch {
            // أي عطل في التحميل (نت واقع، أو السيرفر رجّع حاجة مش متوقعة) مينفعش يطرد
            // صاحب الحساب برّه لشاشة التسجيل. الاسم اللي على الجهاز بيفضل، والشاشة
            // بتقول إن البيانات مش متزامنة، وبنجرّب تاني بعد شوية.
            runtime.online = false;
            const keepName = personName || name;
            if (keepName) {
                latest.current = { ...latest.current, profile: { ...latest.current.profile, name: keepName } } as S;
                setState(latest.current);
                listeners.forEach((listener) => listener());
                window.setTimeout(() => { if (!sessionRevoked) void hydrate(keepName); }, 2500);
            }
        } finally {
            setReady(true);
        }
    };

    useEffect(() => {
        const saved = stored.current?.name ?? personName;
        void hydrate(saved);
    }, []);

    // The refresh that every live signal and every poll runs through, kept in a ref
    // so the subscription below is made once and never re-made on a re-render.
    const refreshRef = useRef<() => void>(() => undefined);
    refreshRef.current = () => {
        const name = latest.current.profile.name;
        if (!name) return;
        // Never reload over an unsaved write: a refresh that lands mid-push used to
        // make a just-added shop or message disappear for a few seconds.
        if (pending.current > 0 || sync.failed) return;
        void hydrate(name);
    };

    refreshNowFn = () => refreshRef.current();

    useEffect(() => {
        const refresh = () => refreshRef.current();
        // Any change on the server lands here within a moment — no page reload.
        startLive(refresh);
        const onVisible = () => {
            if (document.visibilityState !== 'visible') return;
            // The socket can be dead after a phone sleeps: resubscribe, then catch up.
            resubscribeLive();
            refresh();
        };
        document.addEventListener('visibilitychange', onVisible);
        // Fallback only, and only while the app is actually on screen.
        // Realtime carries every change within a moment; this poll is only a safety net
        // for a socket that died without telling us. 60s keeps a phone on paid data from
        // re-downloading the whole state every 15 seconds.
        const timer = window.setInterval(() => {
            if (document.visibilityState !== 'visible') return;
            refresh();
        }, 60000);
        return () => {
            document.removeEventListener('visibilitychange', onVisible);
            window.clearInterval(timer);
            stopLive();
        };
    }, []);

    const set = (next: S) => {
        const previous = latest.current;
        latest.current = next;
        setState(next);
        if (!previous.profile.name && next.profile.name) {
            void hydrate(next.profile.name, true);
            return;
        }
        pending.current += 1;
        queue.current = queue.current
            .then(() => push(previous, next))
            .catch((error) => {
                // A write that failed is never allowed to look saved: the bar says so in Arabic.
                sync.failed = true;
                sync.message = String(error);
                notifySync();
            })
            .then(() => { pending.current = Math.max(0, pending.current - 1); });
    };

    return [state, set, { ready, message: ready ? 'متصل بقاعدة البيانات' : 'بيتصل بالسيرفر...' }];
}


// ---------- shop photos: one cover plus a few menu pictures ----------
/**
 * A shop can show up to 20 pictures: one cover plus 19 menu/work pictures.
 * Every picture is shrunk to at most 1200px on its long edge and re-encoded as JPEG
 * before it leaves the phone, so 20 pictures stay around 3 megabytes instead of 60.
 */
export const PHOTO_LIMITS = { coverEdge: 1200, coverBytes: 200 * 1024, menuEdge: 1200, menuBytes: 160 * 1024, menuMax: 19, thumbEdge: 420, thumbBytes: 60 * 1024 };

const STORAGE_PUBLIC = `${SUPABASE_URL}/storage/v1/object/public/mawzafin-shop-photos/`;
const AD_STORAGE_PUBLIC = `${SUPABASE_URL}/storage/v1/object/public/mawzafin-ads/`;

type PhotoRow = { id: string; shop_id: string; kind: string; path: string; thumb: string | null; width: number | null; height: number | null };

function toPhoto(row: PhotoRow): ShopPhoto {
    return {
        id: row.id, kind: row.kind === 'cover' ? 'cover' : 'menu',
        url: STORAGE_PUBLIC + row.path, thumb: STORAGE_PUBLIC + (row.thumb || row.path),
        width: row.width ?? 0, height: row.height ?? 0,
    };
}

async function photoRows(): Promise<PhotoRow[]> {
    const response = await req('rpc/shop_photos', { method: 'POST', body: '{}' });
    if (!response.ok) throw new Error(`shop_photos -> ${response.status}`);
    return await response.json() as PhotoRow[];
}

export async function fetchShopPhotos(shopId: string): Promise<ShopPhoto[]> {
    return (await photoRows()).filter((row) => row.shop_id === shopId).map(toPhoto);
}

async function hydratePhotos(): Promise<Record<string, ShopPhoto[]>> {
    try {
        const rows = await photoRows();
        const out: Record<string, ShopPhoto[]> = {};
        rows.forEach((row) => { out[row.shop_id] = [...(out[row.shop_id] ?? []), toPhoto(row)]; });
        return out;
    } catch (problem) {
        return {};
    }
}

/** Read the picked file, turn it into a JPEG that fits the cap, and hand back the bytes. */
async function compressPhoto(file: File, maxEdge: number, maxBytes: number, quality = 0.76): Promise<{ blob: Blob; width: number; height: number }> {
    let source: CanvasImageSource | null = null;
    let sourceWidth = 0;
    let sourceHeight = 0;
    let objectUrl = '';
    if (typeof createImageBitmap === 'function') {
        try {
            const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions);
            source = bitmap;
            sourceWidth = bitmap.width;
            sourceHeight = bitmap.height;
        } catch (problem) {
            source = null as unknown as CanvasImageSource;
        }
    }
    if (!source) {
        objectUrl = URL.createObjectURL(file);
        try {
            const image = await new Promise<HTMLImageElement>((resolve, reject) => {
                const element = new Image();
                element.onload = () => resolve(element);
                element.onerror = () => reject(new Error('BAD_IMAGE'));
                element.src = objectUrl;
            });
            source = image;
            sourceWidth = image.naturalWidth || image.width;
            sourceHeight = image.naturalHeight || image.height;
        } catch (problem) {
            // HEIC/HEIF من الآيفون: كروم مش بيفكها. بنقول السبب بدل ما الصورة تختفي.
            const name = (file.name || '').toLowerCase();
            const type = (file.type || '').toLowerCase();
            const heic = /heic|heif/.test(type) || /\.(heic|heif)$/.test(name);
            throw new Error(heic ? 'HEIC_UNSUPPORTED' : 'BAD_IMAGE');
        }
    }
    const scale = Math.min(1, maxEdge / Math.max(sourceWidth, sourceHeight));
    const width = Math.max(1, Math.round(sourceWidth * scale));
    const height = Math.max(1, Math.round(sourceHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('NO_CANVAS');
    // White behind the picture: a transparent PNG would otherwise go black as JPEG.
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, width, height);
    context.drawImage(source, 0, 0, width, height);
    const toBlob = (q: number) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', q));
    let used = quality;
    let blob = await toBlob(used);
    while (blob && blob.size > maxBytes && used > 0.4) {
        used -= 0.08;
        blob = await toBlob(used);
    }
    if (objectUrl) window.setTimeout(() => URL.revokeObjectURL(objectUrl), 4000);
    if (!blob) throw new Error('NO_JPEG');
    return { blob, width, height };
}

/** سبب الفشل بالعربي — كل صورة بتقول ليه مااترستش بدل رسالة عامة. */
export function photoProblemText(problem: unknown): string {
    const code = String((problem as { message?: string })?.message ?? problem ?? '');
    if (code.includes('HEIC_UNSUPPORTED')) return 'صورة الآيفون (HEIC) مش بتتفتح هنا. صوّرها من كاميرا التطبيق، أو من الآيفون: الإعدادات ← الكاميرا ← الصيغ ← «الأكثر توافقًا»، وبعدها جرّب تاني.';
    if (code.includes('BAD_IMAGE')) return 'الصورة دي مش مقروءة. جرّب صورة تانية أو صوّرها من الكاميرا.';
    if (code.includes('NO_CANVAS') || code.includes('NO_JPEG')) return 'الموبايل مش قادر يجهّز الصورة. اقفل التطبيقات التانية وجرّب تاني.';
    if (code.includes('PHOTO_LIMIT')) return `الحد الأقصى ${PHOTO_LIMITS.menuMax} صور منيو للمحل.`;
    if (code.includes('TOO_BIG')) return 'الصورة كبيرة على السيرفر. جرّب صورة أصغر.';
    if (code.includes('NOT_YOUR_SHOP')) return 'المحل ده مش متسجل باسم حسابك، فمش مسموح ترفع له صور.';
    if (code.includes('NO_SESSION')) return 'الجلسة انتهت. اقفل التطبيق وافتحه وجرّب تاني.';
    if (/UPLOAD_4\d\d/.test(code)) return 'السيرفر رفض الصورة. جرّب تاني بعد شوية.';
    if (/UPLOAD_5\d\d/.test(code) || code.includes('ADD_FAILED')) return 'الرفع ماكملش. اتأكد من النت وجرّب تاني.';
    return 'الصورة مااترستش. جرّب تاني.';
}

async function putObject(path: string, blob: Blob, contentType = 'image/jpeg', bucket = 'mawzafin-shop-photos'): Promise<void> {
    const response = await fetch(`${SUPABASE_URL}/storage/v1/object/${bucket}/${path}`, {
        method: 'POST',
        headers: {
            apikey: SUPABASE_KEY,
            Authorization: `Bearer ${SUPABASE_KEY}`,
            'Content-Type': contentType,
            'cache-control': 'public, max-age=31536000',
        },
        body: blob,
    });
    if (!response.ok) {
        const body = await response.text();
        throw new Error(`UPLOAD_${response.status} ${body.slice(0, 120)}`);
    }
}

/** Compress on the phone, upload the picture and its small copy, then register it for the shop. */
export async function addShopPhoto(shopId: string, kind: 'cover' | 'menu', file: File): Promise<{ url: string; thumb: string }> {
    const isCover = kind === 'cover';
    const main = await compressPhoto(file, isCover ? PHOTO_LIMITS.coverEdge : PHOTO_LIMITS.menuEdge, isCover ? PHOTO_LIMITS.coverBytes : PHOTO_LIMITS.menuBytes);
    const thumb = await compressPhoto(file, PHOTO_LIMITS.thumbEdge, PHOTO_LIMITS.thumbBytes, 0.62);
    const stamp = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const path = `${shopId}/${kind}-${stamp}.jpg`;
    const thumbPath = `${shopId}/${kind}-${stamp}-t.jpg`;
    await putObject(path, main.blob);
    await putObject(thumbPath, thumb.blob);
    const response = await req('rpc/shop_photo_add', {
        method: 'POST',
        body: JSON.stringify({
            p_token: deviceToken(), p_shop_id: shopId, p_kind: kind, p_path: path, p_thumb_path: thumbPath,
            p_width: main.width, p_height: main.height, p_bytes: main.blob.size,
        }),
    });
    if (!response.ok) {
        const reason = await response.text();
        const known = ['PHOTO_LIMIT', 'TOO_BIG', 'NOT_YOUR_SHOP', 'BAD_PATH', 'NO_SESSION', 'BAD_KIND'];
        const code = known.find((name) => reason.indexOf(name) >= 0);
        throw new Error(code || 'ADD_FAILED');
    }
    // The page shows the picture the moment it is up, without waiting for the next refresh.
    return { url: STORAGE_PUBLIC + path, thumb: STORAGE_PUBLIC + thumbPath };
}

/** Owner only, checked on the server: drop one picture from the shop. */
export async function removeShopPhoto(photoId: string): Promise<void> {
    const response = await req('rpc/shop_photo_remove', { method: 'POST', body: JSON.stringify({ p_token: deviceToken(), p_photo_id: photoId }) });
    if (!response.ok) throw new Error(`photo remove -> ${response.status}`);
}

// ---------- صورة البروفايل: اختيارية، مربعة، صغيرة، وبتفضل على السيرفر ----------
export const AVATAR_EDGE = 512;
export const AVATAR_BYTES = 300 * 1024;

/** قص مربع من نص الصورة وتصغيرها لـ٥١٢، وبعدين ضغط لحد ما تنزل تحت ٣٠٠ كيلو. */
async function compressAvatar(file: File): Promise<Blob> {
    let source: CanvasImageSource | null = null;
    let sourceWidth = 0;
    let sourceHeight = 0;
    let objectUrl = '';
    if (typeof createImageBitmap === 'function') {
        try {
            const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions);
            source = bitmap;
            sourceWidth = bitmap.width;
            sourceHeight = bitmap.height;
        } catch {
            source = null as unknown as CanvasImageSource;
        }
    }
    if (!source) {
        objectUrl = URL.createObjectURL(file);
        const image = await new Promise<HTMLImageElement>((resolve, reject) => {
            const element = new Image();
            element.onload = () => resolve(element);
            element.onerror = () => reject(new Error('BAD_IMAGE'));
            element.src = objectUrl;
        });
        source = image;
        sourceWidth = image.naturalWidth || image.width;
        sourceHeight = image.naturalHeight || image.height;
    }
    const side = Math.min(sourceWidth, sourceHeight);
    const offsetX = Math.round((sourceWidth - side) / 2);
    const offsetY = Math.round((sourceHeight - side) / 2);
    const edge = Math.min(AVATAR_EDGE, side);
    const canvas = document.createElement('canvas');
    canvas.width = edge;
    canvas.height = edge;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('NO_CANVAS');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, edge, edge);
    context.drawImage(source, offsetX, offsetY, side, side, 0, 0, edge, edge);
    const toBlob = (q: number) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', q));
    let used = 0.82;
    let blob = await toBlob(used);
    while (blob && blob.size > AVATAR_BYTES && used > 0.4) {
        used -= 0.08;
        blob = await toBlob(used);
    }
    if (objectUrl) window.setTimeout(() => URL.revokeObjectURL(objectUrl), 4000);
    if (!blob) throw new Error('NO_JPEG');
    return blob;
}

/** صورتي أنا زي ما هي محفوظة على السيرفر، بترجع مفتاح الصورة أو null. */
export async function fetchMyPhoto(): Promise<string | null> {
    try {
        const response = await req('rpc/profile_photo', { method: 'POST', body: JSON.stringify({ p_token: deviceToken() }) });
        if (!response.ok) return null;
        const data = await response.json() as { photo?: string | null };
        const key = data.photo ?? null;
        setMyAvatar(key, key ? STORAGE_PUBLIC + key : undefined);
        return key;
    } catch {
        return null;
    }
}

/** ترفع الصورة وتثبتها على حسابي. أي فشل بيرجع سبب بسيط للرسالة. */
/** صور وفيديو دردشة منطقتنا: صاحب التطبيق بس (السيرفر بيرفض أي حد تاني). */
export async function sendChatMedia(file: File): Promise<void> {
    const isVideo = (file.type || '').startsWith('video');
    const stamp = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    let path: string;
    let blob: Blob;
    let type: string;
    if (isVideo) {
        if (file.size > 25 * 1024 * 1024) throw new Error('TOO_BIG');
        path = `chat/${stamp}.mp4`;
        blob = file;
        type = file.type || 'video/mp4';
    } else {
        const packed = await compressPhoto(file, 1280, 900 * 1024);
        path = `chat/${stamp}.jpg`;
        blob = packed.blob;
        type = 'image/jpeg';
    }
    await putObject(path, blob, type);
    const response = await req('rpc/chat_media_send', { method: 'POST', body: JSON.stringify({ p_token: deviceToken(), p_path: path }) });
    if (!response.ok) throw new Error(`chat_media -> ${response.status} ${await response.text()}`);
}

export async function uploadMyPhoto(file: File): Promise<string> {
    let blob: Blob;
    try {
        blob = await compressAvatar(file);
    } catch {
        throw new Error('BAD_IMAGE');
    }
    const stamp = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const path = `avatars/${stamp}.jpg`;
    try {
        await putObject(path, blob);
    } catch {
        throw new Error('UPLOAD_FAILED');
    }
    const response = await req('rpc/profile_photo_set', { method: 'POST', body: JSON.stringify({ p_token: deviceToken(), p_path: path }) });
    if (!response.ok) throw new Error('SAVE_FAILED');
    setMyAvatar(path, STORAGE_PUBLIC + path);
    return path;
}

/** شيل الصورة: يرجع للحرف الأول. */
export async function clearMyPhoto(): Promise<void> {
    const response = await req('rpc/profile_photo_clear', { method: 'POST', body: JSON.stringify({ p_token: deviceToken() }) });
    if (!response.ok) throw new Error('CLEAR_FAILED');
    setMyAvatar(null);
}

// ---------- إعلان الرئيسية: the banner only the owner can fill ----------
/** A picture or a short silent video the owner uploads, shown at the top of the home screen. */
export type AdSlot = { title: string; subtitle: string; mediaKind: 'image' | 'video' | null; media: string | null; adId: string | null };

export const AD_VIDEO_MAX_BYTES = 8 * 1024 * 1024;
const AD_IMAGE_BYTES = 320 * 1024;

function readAd(data: { title?: string; subtitle?: string; media?: string | null; media_kind?: string | null; ad_id?: string | null }): AdSlot {
    return {
        title: (data.title || '').trim() || 'ضع إعلانك هنا',
        subtitle: (data.subtitle || '').trim(),
        mediaKind: data.media_kind === 'video' ? 'video' : data.media_kind === 'image' ? 'image' : null,
        media: data.media || null,
        adId: typeof data.ad_id === 'string' && data.ad_id.trim() ? data.ad_id.trim() : null,
    };
}

/** Everyone reads the ad of their own area; the server keeps the rows closed and answers through this one function. Null = no ad for this area (or an area ads never run in). */
export async function fetchAd(): Promise<AdSlot | null> {
    const response = await req('rpc/ad_read', { method: 'POST', body: JSON.stringify({ p_token: deviceToken(), p_area: runtime.viewArea || null }) });
    if (!response.ok) throw new Error(`ad -> ${response.status}`);
    const data = await response.json() as { title?: string; subtitle?: string; media?: string | null; media_kind?: string | null; ad_id?: string | null } | null;
    if (!data) return null;
    return readAd(data);
}

// ---------- عدّاد مشاهدات الإعلان: صاحب التطبيق بس اللي بيشوفه ----------
export type AdStats = { people: number; views: number; todayPeople: number; todayViews: number; homeViews: number; offersViews: number; adId: string | null };

/**
 * One real view: the server keeps one row per person per day per ad, and never counts the owner.
 * A repeat call on the same day does nothing.
 */
export async function adView(kind: 'home' | 'offers'): Promise<void> {
    try {
        await req('rpc/ad_view', { method: 'POST', body: JSON.stringify({ p_token: deviceToken(), p_kind: kind }) });
    } catch {
        /* an ad view is never worth an error on the screen */
    }
}

/** Owner only: the server answers null for everyone else, so no numbers ever reach their payload. */
export async function fetchAdStats(): Promise<AdStats | null> {
    try {
        const response = await req('rpc/ad_stats', { method: 'POST', body: JSON.stringify({ p_token: deviceToken(), p_area: runtime.viewArea || null }) });
        if (!response.ok) return null;
        const data = await response.json() as { people?: number; views?: number; today_people?: number; today_views?: number; home_views?: number; offers_views?: number; ad_id?: string | null } | null;
        if (!data || typeof data.views !== 'number') return null;
        return {
            people: Number(data.people) || 0, views: Number(data.views) || 0,
            todayPeople: Number(data.today_people) || 0, todayViews: Number(data.today_views) || 0,
            homeViews: Number(data.home_views) || 0, offersViews: Number(data.offers_views) || 0,
            adId: typeof data.ad_id === 'string' ? data.ad_id : null,
        };
    } catch {
        return null;
    }
}

/** Owner only, checked on the server: save the words and the uploaded file. */
export async function saveAd(title: string, subtitle: string, mediaKind: 'image' | 'video' | null, media: string | null): Promise<AdSlot> {
    const response = await req('rpc/ad_set', {
        method: 'POST',
        body: JSON.stringify({
            p_token: deviceToken(), p_title: title, p_subtitle: subtitle,
            p_media_kind: mediaKind, p_media: media, p_area: runtime.viewArea || null,
        }),
    });
    if (!response.ok) throw new Error(`ad save -> ${response.status} ${await response.text()}`);
    const saved = await response.json() as { title?: string; subtitle?: string; media?: string | null; media_kind?: string | null; ad_id?: string | null } | null;
    if (!saved) throw new Error('ad save -> empty');
    return readAd(saved);
}

/** Shrink a picture on the phone before it goes up; a video is uploaded as it is, up to the cap. */
export async function uploadAdMedia(file: File): Promise<{ mediaKind: 'image' | 'video'; media: string }> {
    const stamp = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    if (file.type.indexOf('video') === 0) {
        if (file.size > AD_VIDEO_MAX_BYTES) throw new Error('TOO_BIG');
        const path = `ads/ad-${stamp}.mp4`;
        await putObject(path, file, file.type || 'video/mp4', 'mawzafin-ads');
        return { mediaKind: 'video', media: AD_STORAGE_PUBLIC + path };
    }
    const shot = await compressPhoto(file, 1200, AD_IMAGE_BYTES, 0.82);
    const path = `ads/ad-${stamp}.jpg`;
    await putObject(path, shot.blob, 'image/jpeg', 'mawzafin-ads');
    return { mediaKind: 'image', media: AD_STORAGE_PUBLIC + path };
}

// ---------- طلبات: the owner writes what he wants changed, and reads the answer here ----------
export type OwnerRequest = { id: string; body: string; state: 'new' | 'doing' | 'done'; reply: string | null; replied_at: string | null; created_at: string };

export async function fetchMyRequests(): Promise<OwnerRequest[]> {
    const response = await req('rpc/request_mine', { method: 'POST', body: JSON.stringify({ p_token: deviceToken() }) });
    if (!response.ok) throw new Error(`request_mine -> ${response.status} ${await response.text()}`);
    const data = await response.json() as { requests?: OwnerRequest[] };
    return data.requests ?? [];
}

export async function sendRequest(body: string): Promise<void> {
    const response = await req('rpc/request_add', { method: 'POST', body: JSON.stringify({ p_token: deviceToken(), p_body: body }) });
    if (!response.ok) throw new Error(`request_add -> ${response.status} ${await response.text()}`);
}

/** «الدعم»: خيط خاص بين الشخص وصاحب التطبيق — مش رسالة في الدردشة العامة. */
/** صاحب التطبيق بس: كل خيوط الدعم في قايمة واحدة. */
export type SupportRow = { person: string; name: string; last: string; at: string; unread: number };

export async function fetchOwnerSupportThreads(): Promise<SupportRow[]> {
    const response = await req('rpc/owner_support_threads', { method: 'POST', body: JSON.stringify({ p_token: deviceToken() }) });
    if (!response.ok) throw new Error(await response.text());
    return await response.json() as SupportRow[];
}

export type OwnerSupportMsg = { id: string; body: string; from_owner: boolean; at: string; photo?: string };

export async function fetchOwnerSupportThread(person: string): Promise<{ name: string; messages: OwnerSupportMsg[] }> {
    const response = await req('rpc/owner_support_thread', { method: 'POST', body: JSON.stringify({ p_token: deviceToken(), p_person: person }) });
    if (!response.ok) throw new Error(await response.text());
    const data = await response.json() as { name?: string; messages?: { id: string; body: string; from_owner: boolean; at: string; photo?: string | null }[] };
    return {
        name: data.name ?? 'مجهول الهوية',
        messages: (data.messages ?? []).map((row) => ({ ...row, photo: row.photo ? STORAGE_PUBLIC + row.photo : undefined })),
    };
}

export async function replyOwnerSupport(person: string, body: string): Promise<boolean> {
    const response = await req('rpc/owner_support_reply', { method: 'POST', body: JSON.stringify({ p_token: deviceToken(), p_person: person, p_body: body }) });
    return response.ok;
}

/** رد مكتب المالك على «الخاص»: السيرفر بيرفض لو الطرف التاني ماكتبش الأول. */
export async function replyOwnerDm(dmId: string, body: string): Promise<boolean> {
    try {
        const response = await req('rpc/owner_dm_reply', { method: 'POST', body: JSON.stringify({ p_token: deviceToken(), p_dm: dmId, p_body: body }) });
        return response.ok;
    } catch { return false; }
}

export type SupportMessage = { id: string; text: string; mine: boolean; support: boolean; when: string; photo?: string };

export async function fetchSupportThread(): Promise<SupportMessage[]> {
    if (!hasSession) return [];
    const response = await req('rpc/support_thread', { method: 'POST', body: JSON.stringify({ p_token: deviceToken() }) });
    if (!response.ok) return [];
    const data = await response.json() as { messages?: { id: string; body: string; at: string; support?: boolean; mine?: boolean; photo?: string | null }[] };
    return (data.messages ?? []).map((row) => ({
        id: row.id, text: row.body, mine: Boolean(row.mine), support: Boolean(row.support), when: timeAgo(row.at),
        photo: row.photo ? STORAGE_PUBLIC + row.photo : undefined,
    }));
}

export async function sendSupport(body: string): Promise<void> {
    const response = await req('rpc/support_send', { method: 'POST', body: JSON.stringify({ p_token: deviceToken(), p_body: body }) });
    if (!response.ok) throw new Error(await response.text());
}

/** صورة في «الدعم»: بتترفع الأول، وبعدين الصف بيتسجل — والنجاح ما بيظهرش غير لما الاتنين يخلصوا. */
export async function sendSupportPhoto(file: File): Promise<void> {
    const packed = await compressPhoto(file, 1280, 900 * 1024);
    const stamp = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const path = `support/${stamp}.jpg`;
    await putObject(path, packed.blob);
    const response = await req('rpc/support_send_photo', { method: 'POST', body: JSON.stringify({ p_token: deviceToken(), p_path: path }) });
    if (!response.ok) throw new Error(`support_photo -> ${response.status} ${await response.text()}`);
}

/** صورة من صاحب التطبيق في خيط دعم شخص معيّن. */
export async function replyOwnerSupportPhoto(person: string, file: File): Promise<void> {
    const packed = await compressPhoto(file, 1280, 900 * 1024);
    const stamp = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const path = `support/${stamp}.jpg`;
    await putObject(path, packed.blob);
    const response = await req('rpc/owner_support_photo', { method: 'POST', body: JSON.stringify({ p_token: deviceToken(), p_person: person, p_path: path }) });
    if (!response.ok) throw new Error(`support_photo -> ${response.status} ${await response.text()}`);
}

/** الدرشة الخاصة: خيط بين شخصين بس، محدش تالت يقدر يفتحه أو يبعت فيه. */
export type DmMessage = { id: string; body: string; at: string; mine: boolean; seen?: boolean; photo?: string };
export type DmThread = { id: string; peer: string | null; peer_online: boolean; messages: DmMessage[] };

export async function openDmFromMessage(messageId: string): Promise<DmThread | null> {
    try {
        const response = await req('rpc/dm_open', {
            method: 'POST',
            body: JSON.stringify({ p_token: deviceToken(), p_message_id: messageId }),
        });
        if (!response.ok) return null;
        const data = await response.json() as { dm: { id: string; peer: string | null; peer_online: boolean }; messages: (DmMessage & { photo?: string | null })[] };
        if (!data || !data.dm) return null;
        return { ...data.dm, messages: (data.messages ?? []).map((m) => ({ ...m, photo: m.photo ? STORAGE_PUBLIC + m.photo : undefined })) };
    } catch { return null; }
}

export async function fetchDmThread(dmId: string): Promise<DmThread | null> {
    try {
        const response = await req('rpc/dm_thread', {
            method: 'POST',
            body: JSON.stringify({ p_token: deviceToken(), p_dm: dmId }),
        });
        if (!response.ok) return null;
        const data = await response.json() as { dm: { id: string; peer: string | null; peer_online: boolean }; messages: (DmMessage & { photo?: string | null })[] };
        if (!data || !data.dm) return null;
        return { ...data.dm, messages: (data.messages ?? []).map((m) => ({ ...m, photo: m.photo ? STORAGE_PUBLIC + m.photo : undefined })) };
    } catch { return null; }
}

/** صورة في الشات الخاص: بتترفع زي صور الدعم، والسيرفر بيتأكد إن اللي بيبعت طرف في الخيط. */
export async function sendDmPhoto(dmId: string, file: File): Promise<boolean> {
    try {
        const packed = await compressPhoto(file, 1280, 900 * 1024);
        const stamp = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
        const path = `dm/${stamp}.jpg`;
        await putObject(path, packed.blob);
        const response = await req('rpc/dm_send_photo', { method: 'POST', body: JSON.stringify({ p_token: deviceToken(), p_dm: dmId, p_path: path }) });
        return response.ok;
    } catch { return false; }
}

export async function sendDmMessage(dmId: string, body: string): Promise<boolean> {
    try {
        const response = await req('rpc/dm_send', {
            method: 'POST',
            body: JSON.stringify({ p_token: deviceToken(), p_dm: dmId, p_body: body }),
        });
        return response.ok;
    } catch { return false; }
}

export type DmSummary = { id: string; peer: string | null; last: string | null; last_at: string; unread: number; seen?: boolean | null };

export async function fetchDmList(): Promise<DmSummary[] | null> {
    try {
        const response = await req('rpc/dm_list', { method: 'POST', body: JSON.stringify({ p_token: deviceToken() }) });
        if (!response.ok) return null;
        const data = await response.json() as DmSummary[];
        return Array.isArray(data) ? data : [];
    } catch { return null; }
}

/**
 * صندوق الرسايل: صف دردشة منطقتنا + خيوط الرسايل الخاصة اللي الحساب ده طرف فيها بس.
 * السيرفر بيرجّع الاسم لصاحب التطبيق وحده، وغيره «مجهول الهوية».
 */
export type InboxRow = {
    kind: 'public' | 'dm' | 'shop' | 'support';
    id: string | null;
    peer: string | null;
    last: string | null;
    last_at: string;
    unread: number;
    seen?: boolean | null;
};

export type Inbox = { room: InboxRow | null; support: InboxRow | null; dms: InboxRow[]; shops: InboxRow[] };

export async function fetchInbox(): Promise<Inbox> {
    const response = await req('rpc/inbox_list', { method: 'POST', body: JSON.stringify({ p_token: deviceToken() }) });
    if (!response.ok) throw new Error(`inbox_list -> ${response.status}`);
    const data = await response.json() as Inbox;
    const dms = data && Array.isArray(data.dms) ? data.dms : [];
    const shops = data && Array.isArray(data.shops) ? data.shops : [];
    // dm_list بيرجّع الخيوط من غير «kind»، والصندوق بيفرّق بالحقل ده
    return {
        room: data && data.room ? data.room : null,
        support: data && data.support ? { ...data.support, kind: 'support' as const } : null,
        dms: dms.map((row) => ({ ...row, kind: 'dm' as const })),
        shops: shops.map((row) => ({ ...row, kind: 'shop' as const })),
    };
}

/** أسماء المتصلين — صاحب التطبيق بس؛ غيره بياخد null. */
export type OnlinePerson = { id?: string; name: string; at: string; owner: boolean };

/** صاحب التطبيق بس: يفتح (أو يعمل) شات خاص مع شخص من قايمة المتصلين. */
export async function openDmWithPerson(personId: string): Promise<string> {
    const response = await req('rpc/dm_open_person', { method: 'POST', body: JSON.stringify({ p_token: deviceToken(), p_person: personId }) });
    if (!response.ok) throw new Error(`dm_open_person -> ${response.status} ${await response.text()}`);
    const data = await response.json() as { id?: string };
    if (!data.id) throw new Error('NO_THREAD');
    return data.id;
}

export async function fetchOnlinePeople(): Promise<OnlinePerson[] | null> {
    try {
        const response = await req('rpc/online_people', { method: 'POST', body: JSON.stringify({ p_token: deviceToken(), p_area: runtime.viewArea }) });
        if (!response.ok) return null;
        const data = await response.json() as OnlinePerson[];
        return Array.isArray(data) ? data : [];
    } catch { return null; }
}

/** قراءة الرسايل و«بيكتب…»: خفيفة على السيرفر، بتتقرا بس والشاشة مفتوحة. */
export type ChatPresence = {
    reads: { at: string; name: string | null; owner: boolean }[];
    typing: { name: string | null; owner: boolean }[];
};

export async function markChatRead(): Promise<void> {
    try {
        await req('rpc/chat_mark_read', { method: 'POST', body: JSON.stringify({ p_token: deviceToken() }) });
    } catch { /* الحالة الخفيفة دي مش بتوقف الشاشة */ }
}

export async function setChatTyping(scope: string): Promise<void> {
    try {
        await req('rpc/chat_typing_set', { method: 'POST', body: JSON.stringify({ p_token: deviceToken(), p_scope: scope }) });
    } catch { /* مش مهم */ }
}

export async function fetchChatPresence(scope: string): Promise<ChatPresence | null> {
    try {
        const response = await req('rpc/chat_presence', { method: 'POST', body: JSON.stringify({ p_token: deviceToken(), p_scope: scope }) });
        if (!response.ok) return null;
        const data = await response.json() as ChatPresence;
        return { reads: data.reads ?? [], typing: data.typing ?? [] };
    } catch { return null; }
}

/* ---------- ربط الأجهزة بحساب واحد (من غير SMS) ----------
   الكود بيتعرض على جهاز داخل بالفعل، والجهاز الجديد بيكتبه،
   فالتوكن بتاعه بيتربط بنفس الشخص بدل ما يعمل حساب جديد. */

export type DeviceRow = { id: string; label: string | null; created_at: string; current: boolean };

/** كود من ٦ أرقام، صالح ١٠ دقايق، ولمرة واحدة. */
export async function deviceLinkStart(): Promise<string | null> {
    try {
        const response = await req('rpc/device_link_start', { method: 'POST', body: JSON.stringify({ p_token: deviceToken() }) });
        if (!response.ok) return null;
        const data = await response.json() as { ok?: boolean; code?: string } | null;
        return data?.ok && data.code ? String(data.code) : null;
    } catch { return null; }
}

/** الجهاز الجديد بيكتب الكود، ولو صح بيبقى داخل على نفس الحساب على طول. */
export async function deviceLinkClaim(code: string, label: string): Promise<{ ok: boolean; name?: string; reason?: string }> {
    let token = '';
    try { token = deviceToken(); } catch { return { ok: false, reason: 'NO_CSPRNG' }; }
    try {
        const response = await req('rpc/device_link_claim', {
            method: 'POST',
            body: JSON.stringify({ p_token: token, p_code: code, p_label: label }),
        });
        if (!response.ok) return { ok: false, reason: 'ERROR' };
        const data = await response.json().catch(() => null) as { ok?: boolean; name?: string; reason?: string } | null;
        if (data?.ok === true && typeof data.name === 'string' && data.name) {
            hasSession = true;
            sessionRevoked = false;
            lastRefusal = '';
            runtime.refusal = '';
            personName = data.name;
            writeLocal(TOKEN_KEY, { token, name: data.name });
            return { ok: true, name: data.name };
        }
        return { ok: false, reason: data?.reason ?? 'ERROR' };
    } catch {
        return { ok: false, reason: 'ERROR' };
    }
}

export async function fetchDevices(): Promise<DeviceRow[] | null> {
    try {
        const response = await req('rpc/device_list', { method: 'POST', body: JSON.stringify({ p_token: deviceToken() }) });
        if (!response.ok) return null;
        const data = await response.json() as { ok?: boolean; devices?: DeviceRow[] } | null;
        return data?.ok ? (data.devices ?? []) : null;
    } catch { return null; }
}

/** شيل جهاز من حسابي: الجهاز ده بيخرج، وباقي الأجهزة بتفضل زي ما هي. */
export async function revokeDevice(deviceId: string): Promise<boolean> {
    try {
        const response = await req('rpc/device_revoke', { method: 'POST', body: JSON.stringify({ p_token: deviceToken(), p_device: deviceId }) });
        if (!response.ok) return false;
        const data = await response.json().catch(() => null) as { ok?: boolean } | null;
        return data?.ok === true;
    } catch { return false; }
}
