import React, { useEffect, useRef, useState } from 'react';
import { Icon, type IconName } from './icons';
import { myAvatar } from './avatar';
import { registerPanel, unregisterPanel } from './panels';

export function Stars({ value, size = 13 }: { value: number; size?: number }) {
    const rounded = Math.round(value);
    return (
        <span className="mw-stars" aria-label={`${value} من 5`}>
            {[1, 2, 3, 4, 5].map((index) => (
                <Icon key={index} name="star" size={size} filled className={index <= rounded ? 'mw-star is-on' : 'mw-star'} />
            ))}
        </span>
    );
}

export function Chip({ active, onClick, children, color, icon }: { active?: boolean; onClick: () => void; children: React.ReactNode; color?: string; icon?: IconName }) {
    return (
        <button type="button" className={active ? 'mw-chip is-active' : 'mw-chip'} onClick={onClick} aria-pressed={Boolean(active)}>
            {icon ? <span className="mw-chip-dot" style={color ? { background: color } : undefined}><Icon name={icon} size={14} /></span> : null}
            <span>{children}</span>
        </button>
    );
}

export function Btn({ children, onClick, variant = 'primary', icon, full, small, disabled }: {
    children: React.ReactNode; onClick: () => void; variant?: 'primary' | 'soft' | 'outline' | 'ghost' | 'green' | 'danger' | 'violet';
    icon?: IconName; full?: boolean; small?: boolean; disabled?: boolean;
}) {
    return (
        <button type="button" disabled={disabled} onClick={onClick}
            className={`mw-btn mw-btn-${variant}${full ? ' is-full' : ''}${small ? ' is-small' : ''}`}>
            {icon ? <Icon name={icon} size={small ? 15 : 18} /> : null}
            <span>{children}</span>
        </button>
    );
}

export function Panel({ title, subtitle, onClose, children }: { title: string; subtitle?: string; onClose: () => void; children: React.ReactNode }) {
    // لوحة واحدة في المرة: فتح لوحة بيقفل اللي قبلها، والانتقال لشاشة تانية بيقفلها
    const closeRef = useRef(onClose);
    closeRef.current = onClose;
    const sectionRef = useRef<HTMLElement | null>(null);
    useEffect(() => {
        const close = () => closeRef.current();
        registerPanel(close);
        // اللوحة بتتفتح تحت زرارها في الصفحة: نطلّعها في الشاشة عشان ما تبانش ميتة على الموبايل
        // 'nearest' مش 'start': لو اللوحة ظاهرة خلاص مفيش قفزة صفحة، والقفزة دي كانت
        // بتلغى الدوسة على الموبايل (الصفحة بتتحرك بين ما الإصبع ينزل ويرفع).
        const jump = window.setTimeout(() => {
            const node = sectionRef.current;
            if (node && typeof node.scrollIntoView === 'function') node.scrollIntoView({ block: 'nearest' });
        }, 80);
        return () => { window.clearTimeout(jump); unregisterPanel(close); };
    }, []);
    return (
        <section className="mw-panel" ref={sectionRef} aria-label={title}>
            <header className="mw-panel-head">
                <div>
                    <h3>{title}</h3>
                    {subtitle ? <p>{subtitle}</p> : null}
                </div>
                <button type="button" className="mw-icon-btn" onClick={onClose} aria-label="إغلاق"><Icon name="close" size={18} /></button>
            </header>
            {children}
        </section>
    );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
    return (
        <label className="mw-field">
            <span className="mw-field-label">{label}</span>
            {children}
            {hint ? <span className="mw-field-hint">{hint}</span> : null}
        </label>
    );
}

export function TextInput({ value, onChange, placeholder, multiline }: { value: string; onChange: (value: string) => void; placeholder?: string; multiline?: boolean }) {
    if (multiline) {
        return <textarea className="mw-input mw-textarea" value={value} placeholder={placeholder} rows={3} onChange={(event) => onChange(event.target.value)} />;
    }
    return <input className="mw-input" value={value} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} />;
}

export function Avatar({ name, size = 36, muted, photo }: { name: string; size?: number; muted?: boolean; photo?: string | null }) {
    const letter = Array.from(name.trim()).find((ch) => /[\p{L}\p{N}]/u.test(ch)) || 'م';
    // صورتي أنا تظهر على أي أفاتار اسمه «أنت»، والباقي بيفضل الحرف الأول
    const url = photo !== undefined ? photo : (name.trim() === 'أنت' ? myAvatar.photo : '');
    if (url) {
        return (
            <span className="mw-avatar is-photo" style={{ width: size, height: size }} aria-hidden="true">
                <img src={url} alt="" loading="lazy" />
            </span>
        );
    }
    return (
        <span className={muted ? 'mw-avatar is-muted' : 'mw-avatar'} style={{ width: size, height: size, fontSize: Math.round(size * 0.42) }} aria-hidden="true">
            {letter}
        </span>
    );
}

export function Stat({ value, label }: { value: string | number; label: string }) {
    return (
        <div className="mw-stat">
            <b>{value}</b>
            <span>{label}</span>
        </div>
    );
}

export function Divider() {
    return <div className="mw-divider" />;
}

export function Toast({ message }: { message: string }) {
    return <div className="mw-toast" role="status"><Icon name="check" size={15} /><span>{message}</span></div>;
}

/**
 * عدّاد صغير جنب طلب المشوار: ٣٠:٠٠ نازل لحد ٠٠:٠٠.
 * بيرجع للصفر مرة واحدة بس، وبعدها بينادي onExpire عشان الطلب يتعلّم ملغي.
 */
const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
function arNum(value: number, pad = 2): string {
    return String(Math.max(0, value)).padStart(pad, '0').replace(/\d/g, (d) => AR_DIGITS[Number(d)]);
}

export function RideCountdown({ anchor, minutes = 30, onExpire, label }: {
    anchor?: string;
    minutes?: number;
    onExpire?: () => void;
    label?: string;
}) {
    const windowMs = minutes * 60 * 1000;
    const leftOf = (from?: string) => {
        const started = from ? Date.parse(from) : NaN;
        if (!Number.isFinite(started)) return windowMs;
        return Math.max(0, started + windowMs - Date.now());
    };
    const [left, setLeft] = useState(() => leftOf(anchor));
    const fired = useRef(false);
    useEffect(() => {
        fired.current = false;
        setLeft(leftOf(anchor));
        const id = window.setInterval(() => {
            const next = leftOf(anchor);
            setLeft(next);
            if (next <= 0 && !fired.current) {
                fired.current = true;
                onExpire?.();
            }
        }, 1000);
        return () => window.clearInterval(id);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [anchor, windowMs]);
    if (left <= 0) return <span className="mw-ride-count is-done">{label ?? 'خلص الوقت'}</span>;
    const total = Math.ceil(left / 1000);
    return (
        <span className="mw-ride-count" title={`الطلب بيتلغي لوحده بعد ${minutes} دقيقة`}>
            {label ? `${label} ` : ''}{arNum(Math.floor(total / 60))}:{arNum(total % 60)}
        </span>
    );
}
