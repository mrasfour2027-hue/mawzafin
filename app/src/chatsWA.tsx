import React, { useMemo, useState } from 'react';
import './chatsWA.css';
import { MessageText } from './linkify';

/**
 * شكل «الشاتات» الجديد: قايمة محادثات + محادثة مفتوحة، على أسلوب واتساب.
 * ده الجزء الشكلي بس — كل البيانات والصلاحيات بتيجي من الشاشات اللي بتستعمله،
 * والأسماء بتوصل من السيرفر زي ما هي (صاحب التطبيق بس بيشوف الأسماء الحقيقية).
 */

export type WaKind = 'area' | 'shop' | 'dm' | 'support' | 'ride';
export type WaTone = 'green' | 'blue' | 'violet' | 'coral';

export type WaRow = {
    /** المفتاح اللي بيتفتح بيه الخيط: نفس اللي الشاشة بتفتحه النهاردة */
    id: string;
    kind: WaKind;
    name: string;
    /** الشيب الصغير في الصف */
    tag: string;
    /** السطر التاني في هيدر المحادثة */
    status: string;
    unread: number;
    time: string;
    snippet: string;
    tone: WaTone;
    initial?: string;
    group?: boolean;
    privacy: string;
    note?: string;
    /** يدخل في مجموع «الجديد» اللي في الهيدر ولا لأ (دردشة المنطقة مش بتتحسب) */
    counted?: boolean;
};

export type WaMsg = {
    id: string;
    mine: boolean;
    /** اسم اللي كتب — بيتعرض في دردشة المنطقة بس */
    who?: string;
    whoId?: string;
    body?: string;
    photo?: string;
    time: string;
    read?: boolean;
    map?: { title: string; sub: string };
    onDelete?: () => void;
};

const KINDS: Record<WaKind, { label: string; icon: 'shop' | 'person' | 'shield' | 'car' | 'group' }> = {
    area: { label: 'عام', icon: 'group' },
    shop: { label: 'محل', icon: 'shop' },
    dm: { label: 'خاص', icon: 'person' },
    support: { label: 'من جوه التطبيق', icon: 'shield' },
    ride: { label: 'مشوار', icon: 'car' },
};

const TONES: Record<WaTone, { bg: string; fg: string }> = {
    green: { bg: '#1b3a33', fg: '#3fd0a0' },
    blue: { bg: '#1a2a44', fg: '#7f9dff' },
    violet: { bg: '#2a2440', fg: '#b79bff' },
    coral: { bg: '#3a2418', fg: '#ff9a6b' },
};

/** نفس صيغة البانر المتفق عليها في الموك أب. */
export const PRIVACY: Record<WaKind, string> = {
    area: 'إنت شايف الأسماء الحقيقية · الباقي بيشوف «مجهول الهوية»',
    shop: 'بينك وبين المحل · رقمك مش ظاهر وصاحب المحل بيشوفك «جار»',
    dm: 'محادثة خاصة بينك وبينه · رقمك مش بيظهر لحد',
    support: 'الدعم بيوصل لصاحب التطبيق · مفيش أرقام بتتبعت',
    ride: 'شات المشوار بينك وبين السواق · الخريطة عشان تلاقوا بعض',
};

const KIND_TONE: Record<WaKind, WaTone> = { area: 'green', shop: 'blue', dm: 'violet', support: 'coral', ride: 'green' };

export function waTone(kind: WaKind): WaTone {
    return KIND_TONE[kind];
}

export function waInitial(name: string): string {
    const clean = (name || '').replace(/[^\u0621-\u064A\u0660-\u0669A-Za-z0-9 ]/g, '').trim();
    return clean ? clean[0] : '؟';
}

/** 11:42 ص — أرقام لاتينية، وبعد يوم «أمس» وبعده التاريخ. */
export function waTime(iso?: string | null): string {
    if (!iso) return '';
    const at = new Date(iso);
    if (Number.isNaN(at.getTime())) return '';
    const now = new Date();
    const hour = at.getHours();
    const clock = `${hour % 12 === 0 ? 12 : hour % 12}:${String(at.getMinutes()).padStart(2, '0')} ${hour < 12 ? 'ص' : 'م'}`;
    if (at.toDateString() === now.toDateString()) return clock;
    const yesterday = new Date(now.getTime() - 86400000);
    if (at.toDateString() === yesterday.toDateString()) return `أمس ${clock}`;
    return `${at.getDate()}/${at.getMonth() + 1}`;
}

export function WaIcon({ name, size = 20, color = 'currentColor' }: { name: string; size?: number; color?: string }) {
    const common = { fill: 'none', stroke: color, strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
    switch (name) {
        case 'search':
            return <svg width={size} height={size} viewBox="0 0 24 24" {...common}><circle cx="11" cy="11" r="7" /><path d="M16.5 16.5 21 21" /></svg>;
        case 'more':
            return <svg width={size} height={size} viewBox="0 0 24 24" fill={color}><circle cx="12" cy="5" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="12" cy="19" r="2" /></svg>;
        case 'back':
            return <svg width={size} height={size} viewBox="0 0 24 24" {...common}><path d="M9 5l7 7-7 7" /></svg>;
        case 'shop':
            return <svg width={size} height={size} viewBox="0 0 24 24" {...common}><path d="M4 9h16l-1 11H5L4 9z" /><path d="M3 9l1.8-4h14.4L21 9" /><path d="M9 13h6" /></svg>;
        case 'person':
            return <svg width={size} height={size} viewBox="0 0 24 24" {...common}><circle cx="12" cy="8" r="3.4" /><path d="M5 20c0-3.9 3.1-6 7-6s7 2.1 7 6" /></svg>;
        case 'shield':
            return <svg width={size} height={size} viewBox="0 0 24 24" {...common}><path d="M12 3l7 3v5c0 4.4-3 8.2-7 9.4C8 19.2 5 15.4 5 11V6l7-3z" /><path d="M9 12l2 2 4-4" /></svg>;
        case 'car':
            return <svg width={size} height={size} viewBox="0 0 24 24" {...common}><path d="M4 15v-3l2-4h12l2 4v3" /><path d="M3 15h18v3h-3v-2H6v2H3z" /></svg>;
        case 'group':
            return <svg width={size} height={size} viewBox="0 0 24 24" {...common}><circle cx="9" cy="8" r="3.2" /><path d="M3 19c0-3.3 2.7-5 6-5s6 1.7 6 5" /><circle cx="17.5" cy="9" r="2.4" /><path d="M16 14.2c3 .2 5 1.9 5 4.8" /></svg>;
        case 'compose':
            return <svg width={size} height={size} viewBox="0 0 24 24" {...common}><path d="M20 11.5a7.5 7.5 0 0 1-10.9 6.7L4 20l1.8-5A7.5 7.5 0 1 1 20 11.5z" /><path d="M12 8.5v6M9 11.5h6" /></svg>;
        case 'plus':
            return <svg width={size} height={size} viewBox="0 0 24 24" {...common}><path d="M12 5v14M5 12h14" /></svg>;
        case 'refresh':
            return <svg width={size} height={size} viewBox="0 0 24 24" {...common}><path d="M20 11a8 8 0 1 0-2.3 6.3" /><path d="M20 5v6h-6" /></svg>;
        case 'image':
            return <svg width={size} height={size} viewBox="0 0 24 24" {...common}><rect x="3" y="5" width="18" height="14" rx="3" /><circle cx="9" cy="10" r="1.6" /><path d="M4 17l5-4 4 3 3-2 4 3" /></svg>;
        case 'send':
            return <svg width={size} height={size} viewBox="0 0 24 24" {...common}><path d="M20 12L4 4l3 8-3 8z" /><path d="M7 12h13" /></svg>;
        case 'ticks':
            return <svg width={size} height={size} viewBox="0 0 30 22" fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round"><path d="M2 12l5 5 9-11" /><path d="M13 16l1 1 11-13" /></svg>;
        default:
            return null;
    }
}

function MapCard({ title, sub }: { title: string; sub: string }) {
    return <div className="mz-map">
        <svg viewBox="0 0 520 230" preserveAspectRatio="none" aria-hidden="true">
            <rect width="520" height="230" fill="#101820" />
            <g stroke="#1b2836" strokeWidth="14" strokeLinecap="round">
                <path d="M-10 70 L530 40" /><path d="M-10 165 L530 190" /><path d="M120 -10 L90 240" /><path d="M330 -10 L360 240" />
            </g>
            <g stroke="#16222e" strokeWidth="7">
                <path d="M-10 115 L530 105" /><path d="M215 -10 L205 240" />
            </g>
            <circle cx="238" cy="104" r="34" fill="#2fb98b" opacity="0.16" />
            <circle cx="238" cy="104" r="17" fill="#2fb98b" />
            <circle cx="238" cy="104" r="6" fill="#07120e" />
        </svg>
        <b>{title}</b>
        <em>{sub}</em>
    </div>;
}

/** قايمة المحادثات: بحث + شيبس + صفوف. بتاخد الصفوف جاهزة من الشاشة. */
export function WaList({ title, sub, rows, onOpen, onBack, headAction, note, empty, loading }: {
    title: string;
    /** سطر تحت العنوان، أو دالة بتاخد مجموع البادجات الظاهرة دلوقتي */
    sub?: string | ((total: number) => string);
    rows: WaRow[];
    onOpen: (row: WaRow) => void;
    onBack: () => void;
    headAction?: React.ReactNode;
    note?: string;
    empty?: string;
    loading?: boolean;
}) {
    const [query, setQuery] = useState('');
    const [chip, setChip] = useState<'all' | 'unread' | 'shop' | 'dm'>('all');
    const [cleared, setCleared] = useState<Record<string, boolean>>({});

    const unreadOf = (row: WaRow) => (cleared[row.id] ? 0 : row.unread);

    const visible = useMemo(() => {
        const q = query.trim();
        return rows.filter((row) => {
            if (chip === 'unread' && !unreadOf(row)) return false;
            if (chip === 'shop' && row.kind !== 'shop') return false;
            if (chip === 'dm' && row.kind !== 'dm') return false;
            if (!q) return true;
            return `${row.name} ${row.snippet}`.includes(q);
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [rows, chip, query, cleared]);

    const total = rows.filter((row) => row.counted !== false).reduce((sum, row) => sum + unreadOf(row), 0);

    const open = (row: WaRow) => {
        setCleared((current) => ({ ...current, [row.id]: true }));
        onOpen(row);
    };

    return <div className="mz-shell mz-screen-fill">
        <div className="mz-list-screen">
            <div className="mz-appbar">
                <button type="button" className="mz-icon" aria-label="رجوع" onClick={onBack}><WaIcon name="back" size={22} /></button>
                <h1>{title}</h1>
                {headAction}
            </div>
            {sub ? <p className="mz-list-note">{typeof sub === 'function' ? sub(total) : sub}</p> : null}

            <div className="mz-search">
                <WaIcon name="search" size={17} color="#78828f" />
                <input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="ابحث بالاسم أو في الرسايل"
                    aria-label="ابحث في المحادثات"
                    type="search"
                />
                {query ? <button type="button" className="mz-clear" onClick={() => setQuery('')} aria-label="مسح البحث">×</button> : null}
            </div>

            <div className="mz-chips">
                <button type="button" className={chip === 'all' ? 'mz-chip is-on' : 'mz-chip'} onClick={() => setChip('all')}>الكل</button>
                <button type="button" className={chip === 'unread' ? 'mz-chip is-on' : 'mz-chip'} onClick={() => setChip('unread')}>غير مقروء</button>
                <button type="button" className={chip === 'shop' ? 'mz-chip is-on' : 'mz-chip'} onClick={() => setChip('shop')}>محلاتي</button>
                <button type="button" className={chip === 'dm' ? 'mz-chip is-on' : 'mz-chip'} onClick={() => setChip('dm')}>خاص</button>
            </div>

            {note ? <p className="mz-list-note">{note}</p> : null}

            <div className="mz-rows">
                {loading ? <p className="mz-empty">لحظة…</p> : null}
                {!loading && visible.length === 0 ? <p className="mz-empty">{empty || 'مفيش محادثة بالاسم أو الكلمة دي.'}</p> : null}
                {visible.map((row) => (
                    <button type="button" key={row.id} className={unreadOf(row) ? 'mz-row is-unread' : 'mz-row'} onClick={() => open(row)}>
                        <span className="mz-av" style={{ background: TONES[row.tone].bg, color: TONES[row.tone].fg }}>
                            {row.group ? <WaIcon name="group" size={22} color={TONES[row.tone].fg} /> : (row.initial || waInitial(row.name))}
                            <span className="mz-kind"><WaIcon name={KINDS[row.kind].icon} size={11} color={TONES[row.tone].fg} /></span>
                        </span>
                        <span className="mz-txt">
                            <span className="mz-l1"><b>{row.name}</b><i>{row.tag || KINDS[row.kind].label}</i></span>
                            <span className="mz-snip">{row.snippet}</span>
                        </span>
                        <span className="mz-meta">
                            <span className="mz-time">{row.time}</span>
                            {unreadOf(row) ? <span className="mz-badge">{unreadOf(row) > 9 ? '9+' : unreadOf(row)}</span> : null}
                        </span>
                    </button>
                ))}
            </div>
        </div>
    </div>;
}

/** محادثة مفتوحة: هيدر + بانر الخصوصية + الرسايل + الكومبوزر (لو الشاشة سمحت). */
export function WaThread({ name, status, kind, privacy, banner, note, messages, onBack, headAction, composer, onPhoto, onOpenWho, loading, empty }: {
    name: string;
    status: string;
    kind: WaKind;
    privacy?: string;
    banner?: React.ReactNode;
    note?: string;
    messages: WaMsg[];
    onBack: () => void;
    headAction?: React.ReactNode;
    composer?: React.ReactNode;
    onPhoto?: (url: string) => void;
    onOpenWho?: (personId: string) => void;
    loading?: boolean;
    empty?: string;
}) {
    const tone = TONES[waTone(kind)];
    const [privacyOpen, setPrivacyOpen] = useState(false);
    const boxRef = React.useRef<HTMLDivElement | null>(null);
    React.useEffect(() => {
        const jump = () => { const box = boxRef.current; if (box) box.scrollTop = box.scrollHeight; };
        jump();
        const timer = window.setTimeout(jump, 120);
        return () => window.clearTimeout(timer);
    }, [messages.length]);

    return <div className="mz-shell mz-screen-fill">
        <div className="mz-thread-screen">
            <div className="mz-chathead">
                <button type="button" className="mz-icon" aria-label="رجوع" onClick={onBack}><WaIcon name="back" size={22} /></button>
                <span className="mz-av mz-av-sm" style={{ background: tone.bg, color: tone.fg }}>
                    {kind === 'area' ? <WaIcon name="group" size={19} color={tone.fg} /> : waInitial(name)}
                </span>
                <span className="mz-who">
                    <b>{name}</b>
                    <em>{status}</em>
                </span>
                {headAction}
            </div>

            <button
                type="button"
                className={privacyOpen ? 'mz-privacy is-open' : 'mz-privacy'}
                onClick={() => setPrivacyOpen((open) => !open)}
                aria-expanded={privacyOpen}
                title={privacy || PRIVACY[kind]}
            >
                <WaIcon name="shield" size={14} color="#5b6ef5" />
                <span>{privacy || PRIVACY[kind]}</span>
            </button>
            {banner ? <p className="mz-banner">{banner}</p> : null}

            <div className="mz-thread" ref={boxRef}>
                {loading ? <p className="mz-empty">لحظة…</p> : null}
                {!loading && messages.length === 0 ? <p className="mz-empty">{empty || 'لسه مفيش رسايل في المحادثة دي.'}</p> : null}
                {messages.length ? <span className="mz-day">النهاردة</span> : null}
                {messages.map((message) => (
                    <div className={message.mine ? 'mz-bubble out' : 'mz-bubble in'} key={message.id}>
                        {message.who && !message.mine ? (
                            message.whoId && onOpenWho
                                ? <button type="button" className="mz-who-line" onClick={() => onOpenWho(message.whoId as string)}>{message.who}</button>
                                : <span className="mz-who-line">{message.who}</span>
                        ) : null}
                        {message.map ? <MapCard title={message.map.title} sub={message.map.sub} /> : null}
                        {message.photo ? (
                            <button type="button" className="mz-bubble-photo" onClick={() => onPhoto && onPhoto(message.photo as string)} aria-label="تكبير الصورة">
                                <img src={message.photo} alt="صورة" loading="lazy" />
                            </button>
                        ) : null}
                        {message.body ? <span className="mz-body"><MessageText text={message.body} /></span> : null}
                        <span className="mz-meta-line">
                            {message.time}
                            {message.mine ? <WaIcon name="ticks" size={13} color={message.read ? '#3fd0a0' : '#5d6b66'} /> : null}
                        </span>
                        {message.onDelete ? <button type="button" className="mz-del" onClick={message.onDelete}>امسح</button> : null}
                    </div>
                ))}
                {note ? <p className="mz-thread-note">{note}</p> : null}
            </div>

            {composer}
        </div>
    </div>;
}

/** الكومبوزر: نفس سلوك التطبيق، بشكل واتساب. */
export function WaComposer({ value, onChange, onSend, disabled, placeholder, onPhoto, photoLabel, busy }: {
    value: string;
    onChange: (text: string) => void;
    onSend: () => void;
    disabled?: boolean;
    placeholder: string;
    onPhoto?: (file: File | null | undefined) => void;
    photoLabel?: string;
    busy?: boolean;
}) {
    return <div className="mz-composer">
        {onPhoto ? (
            <label className="mz-attach" aria-label={photoLabel || 'ابعت صورة'}>
                <WaIcon name="image" size={19} color="#a3adba" />
                <input type="file" accept="image/*" hidden onChange={(event) => { onPhoto(event.target.files?.[0]); event.target.value = ''; }} />
            </label>
        ) : null}
        <input
            className="mz-input"
            value={value}
            onChange={(event) => onChange(event.target.value)}
            onKeyDown={(event) => { if (event.key === 'Enter') onSend(); }}
            placeholder={placeholder}
            aria-label={placeholder}
        />
        <button type="button" className="mz-send" aria-label="إرسال" onClick={onSend} disabled={disabled || !value.trim() || busy}>
            <WaIcon name="send" size={21} color="#07120e" />
        </button>
    </div>;
}
