import React, { useEffect, useState } from 'react';
import { Icon } from './icons';
import type { Ctx } from './store';
import { fetchPersonPage, type PersonPage } from './supabaseLayer';

/** 2026-12-22T14:12:31+00:00 → 22/12/2026 */
function day(value?: string | null): string {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value || ''));
    return m ? `${m[3]}/${m[2]}/${m[1]}` : '—';
}

/** «من ٣ ساعات» من وقت السيرفر، من غير أي مكتبة. */
function since(value?: string | null): string {
    if (!value) return '—';
    const then = new Date(value).getTime();
    if (!then) return '—';
    const minutes = Math.max(0, Math.round((Date.now() - then) / 60000));
    if (minutes < 1) return 'دلوقتي';
    if (minutes < 60) return `من ${minutes} دقيقة`;
    const hours = Math.round(minutes / 60);
    if (hours < 24) return `من ${hours} ساعة`;
    const days = Math.round(hours / 24);
    if (days < 30) return `من ${days} يوم`;
    return `من ${Math.round(days / 30)} شهر`;
}

const COUNT_LABEL: { key: keyof PersonPage; label: string }[] = [
    { key: 'ads', label: 'إعلان' },
    { key: 'asks', label: 'طلب' },
    { key: 'shops', label: 'محل' },
    { key: 'reviews', label: 'تقييم' },
    { key: 'rides', label: 'مشوار' },
    { key: 'regs', label: 'تسجيل' },
];

/**
 * صفحة الشخص — لصاحب التطبيق بس. فيها رقم الموبايل اللي كل واحد سجّل بيه،
 * وده الرقم مش بيوصل لأي حد تاني: السيرفر بيرفض النداء نفسه لأي حساب مش صاحب التطبيق.
 */
export function PersonScreen({ ctx, personId }: { ctx: Ctx; personId: string }) {
    const [page, setPage] = useState<PersonPage | null>(null);
    const [failed, setFailed] = useState(false);
    const [loading, setLoading] = useState(true);

    const load = () => {
        setLoading(true);
        void fetchPersonPage(personId).then((next) => {
            setPage(next);
            setFailed(!next);
            setLoading(false);
        });
    };

    useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [personId]);

    return (
        <div className="mw-screen mw-prices">
            <div className="mw-prices-head">
                <button type="button" className="mw-icon-btn" onClick={() => ctx.back()} aria-label="رجوع"><Icon name="back" size={20} className="mw-flip-x" /></button>
                <div className="mw-prices-title">
                    <b>صفحة الشخص</b>
                    <small>الرقم بيبان لك وحدك</small>
                </div>
                <button type="button" className="mw-icon-btn" onClick={load} aria-label="تحديث"><Icon name="refresh" size={18} /></button>
            </div>

            {loading && !page ? <p className="mw-prices-empty">بنجيب بيانات الشخص…</p> : null}
            {failed && !page ? <p className="mw-prices-empty">مش قادرين نفتح الصفحة دي دلوقتي.</p> : null}

            {page ? (
                <>
                    <section className="mw-price-card">
                        <header>
                            <b>{page.name}</b>
                            <small>{page.id ? `من ${day(page.joined)} · آخر ظهور ${since(page.last_seen)}` : ''}</small>
                        </header>
                        <div className="mw-person-phone">
                            {page.phone ? (
                                <a className="mw-person-call" href={`tel:${page.phone}`} aria-label="اتصل"><Icon name="phone" size={18} /></a>
                            ) : (
                                <span className="mw-person-call is-off"><Icon name="phone" size={18} /></span>
                            )}
                            <div className="mw-person-num">
                                <b dir="ltr">{page.phone || 'لسه ماسجلش رقم'}</b>
                                <em>{page.phone ? 'دوس على الرقم تتصل' : 'مفيش رقم على الحساب ده'}</em>
                            </div>
                            <button type="button" className="mw-person-chat" onClick={() => ctx.openPersonChat(page.id || personId)} aria-label={`كلّم ${page.name} على الخاص`} title="شات خاص">
                                <Icon name="chat" size={20} />
                            </button>
                        </div>
                    </section>

                    <section className="mw-price-card">
                        <header>
                            <b>النشاط</b>
                            <small>اللي الشخص ده عمله في المنطقة</small>
                        </header>
                        <div className="mw-stats">
                            {COUNT_LABEL.map((item) => (
                                <div className="mw-stat" key={item.key}>
                                    <b>{Number(page[item.key] ?? 0)}</b>
                                    <span>{item.label}</span>
                                </div>
                            ))}
                        </div>
                        {page.reports > 0 ? <p className="mw-note mw-fine">عنده {page.reports} شكوى/اقتراح مكتوب.</p> : null}
                    </section>
                </>
            ) : null}
        </div>
    );
}
