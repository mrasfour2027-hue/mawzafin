import React, { useEffect, useState } from 'react';
import { Icon } from './icons';
import { fetchDailyPrices, type DailyPrices, type PriceRow } from './supabaseLayer';
import type { Ctx } from './store';

/** التاريخ بتوقيت القاهرة، عشان «النهاردة» تبقى النهاردة عند الناس مش عند السيرفر. */
function cairoToday(): string {
    const now = new Date();
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
    return parts;
}

/** 2026-12-21 → 21/12 */
function shortDate(value?: string | null): string {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ''));
    return m ? `${m[3]}/${m[2]}` : '—';
}

function num(value: number): string {
    const rounded = Math.round(value * 100) / 100;
    return rounded.toLocaleString('en-US', { maximumFractionDigits: 2 });
}

function priceText(row: PriceRow): React.ReactNode {
    // الأرقام بتتكتب LTR عشان المدى ما يتقلبش في الواجهة العربي
    if (typeof row.min === 'number' && typeof row.max === 'number') {
        const body = row.min === row.max ? num(row.min) : `${num(row.min)} – ${num(row.max)}`;
        return <span className="mw-price-num"><span dir="ltr">{body}</span> جنيه</span>;
    }
    if (typeof row.single === 'number') return <span className="mw-price-num"><span dir="ltr">{num(row.single)}</span> جنيه</span>;
    return '—';
}

const SECTIONS: { id: PriceRow['section']; title: string; note: string }[] = [
    { id: 'gold', title: 'الذهب', note: 'سعر الجرام في مصر' },
    { id: 'fx', title: 'الدولار', note: 'الدولار الأمريكي مقابل الجنيه' },
    { id: 'food', title: 'الخضار والفراخ', note: 'أسعار جملة من نشرة سوق العبور' },
];

export function PricesScreen({ ctx }: { ctx: Ctx }) {
    const [data, setData] = useState<DailyPrices | null>(null);
    const [loading, setLoading] = useState(true);
    const [failed, setFailed] = useState(false);

    const load = () => {
        setLoading(true);
        void fetchDailyPrices().then((next) => {
            if (next) { setData(next); setFailed(false); } else { setFailed(true); }
            setLoading(false);
        });
    };

    useEffect(() => { load(); }, []);

    const today = data?.today || cairoToday();
    const rows = data?.rows || [];

    return (
        <div className="mw-screen mw-prices">
            <div className="mw-prices-head">
                <button type="button" className="mw-icon-btn" onClick={() => ctx.back()} aria-label="رجوع"><Icon name="back" size={20} className="mw-flip-x" /></button>
                <div className="mw-prices-title">
                    <b>أسعار النهاردة</b>
                    <small>أسعار استرشادية تتحدث من مصادر معلنة</small>
                </div>
                <button type="button" className="mw-icon-btn" onClick={load} aria-label="تحديث"><Icon name="refresh" size={18} /></button>
            </div>

            {loading && !rows.length ? <p className="mw-prices-empty">بنقرأ الأسعار دلوقتي…</p> : null}
            {failed && !rows.length ? <p className="mw-prices-empty">مش قادرين نجيب الأسعار دلوقتي. جرّب تاني بعد شوية.</p> : null}

            {SECTIONS.map((section) => {
                const items = rows.filter((row) => row.section === section.id);
                if (!items.length) return null;
                return (
                    <section key={section.id} className="mw-price-card">
                        <header>
                            <b>{section.title}</b>
                            <small>{section.note}</small>
                        </header>
                        <ul>
                            {items.map((row) => {
                                const fresh = row.source_date === today;
                                return (
                                    <li key={row.key} className={fresh ? '' : 'is-stale'}>
                                        <span className="mw-price-label">
                                            {row.label}
                                            {row.unit ? <em>{row.unit}</em> : null}
                                        </span>
                                        <span className="mw-price-value">
                                            {priceText(row)}
                                            <small>
                                                {fresh
                                                    ? `آخر تحديث ${row.source_at || ''}`
                                                    : `مش النهاردة — آخر رقم ${shortDate(row.source_date)}`}
                                            </small>
                                        </span>
                                    </li>
                                );
                            })}
                        </ul>
                    </section>
                );
            })}

            <p className="mw-prices-sources">
                المصادر: {Array.from(new Set(rows.map((row) => row.source_name).filter(Boolean))).join(' · ') || '—'}
                <br />
                أسعار الجملة للخضار من نشرة سوق العبور، وسعر الذهب من سعر مصر المعلن، والدولار سعر مرجعي يومي.
            </p>
            <p className="mw-prices-note">
                الأسعار دي للاسترشاد بس، ومش عرض سعر رسمي ولا تعهد بالبيع. سعر المحل أو الصاغة ممكن يختلف.
            </p>
        </div>
    );
}
