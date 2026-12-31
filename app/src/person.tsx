import React, { useEffect, useState } from 'react';
import { Icon } from './icons';
import type { Ctx } from './store';
import { fetchPersonItems, fetchPersonPage, type PersonItem, type PersonPage } from './supabaseLayer';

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

const COUNT_LABEL: { key: keyof PersonPage; label: string; many: string }[] = [
    { key: 'ads', label: 'إعلان', many: 'إعلاناته' },
    { key: 'asks', label: 'طلب', many: 'طلباته' },
    { key: 'shops', label: 'محل', many: 'محلاته' },
    { key: 'reviews', label: 'تقييم', many: 'تقييماته' },
    { key: 'rides', label: 'مشوار', many: 'مشاويره' },
    { key: 'regs', label: 'تسجيل', many: 'تسجيلاته' },
];

/**
 * صفحة الشخص — لصاحب التطبيق بس. فيها رقم الموبايل اللي كل واحد سجّل بيه،
 * وده الرقم مش بيوصل لأي حد تاني: السيرفر بيرفض النداء نفسه لأي حساب مش صاحب التطبيق.
 */
export function PersonScreen({ ctx, personId }: { ctx: Ctx; personId: string }) {
    const [page, setPage] = useState<PersonPage | null>(null);
    const [failed, setFailed] = useState(false);
    const [loading, setLoading] = useState(true);
    // كارت «النشاط»: كل رقم بيتدس ويفتح اللي وراه
    const [openKind, setOpenKind] = useState<string | null>(null);
    const [items, setItems] = useState<Record<string, PersonItem[] | null>>({});
    const [busyKind, setBusyKind] = useState<string | null>(null);

    const openActivity = (key: string) => {
        if (openKind === key) { setOpenKind(null); return; }
        setOpenKind(key);
        if (items[key] !== undefined) return;
        setBusyKind(key);
        void fetchPersonItems(personId, key).then((rows) => {
            setItems((current) => ({ ...current, [key]: rows }));
            setBusyKind((current) => (current === key ? null : current));
        });
    };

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
                            {COUNT_LABEL.map((item) => {
                                const count = Number(page[item.key] ?? 0);
                                const isOpen = openKind === item.key;
                                return (
                                    <button
                                        type="button"
                                        className={isOpen ? 'mw-stat is-link is-open' : 'mw-stat is-link'}
                                        key={item.key}
                                        onClick={() => openActivity(item.key)}
                                        aria-expanded={isOpen}
                                        aria-label={`${item.many} (${count})`}
                                        title={`دوس تشوف ${item.many}`}
                                    >
                                        <b>{count}</b>
                                        <span>{item.label}</span>
                                    </button>
                                );
                            })}
                        </div>
                        <p className="mw-note mw-fine">دوس على أي رقم تشوف اللي وراه.</p>
                        {openKind ? (() => {
                            const row = COUNT_LABEL.find((item) => item.key === openKind);
                            const list = items[openKind];
                            const busy = busyKind === openKind;
                            return (
                                <div className="mw-panel mw-person-activity">
                                    <div className="mw-panel-head">
                                        <div>
                                            <h3>{row?.many || 'النشاط'}</h3>
                                            <p>{list ? `${list.length} عنصر` : 'بنجيب القايمة…'}</p>
                                        </div>
                                        <button type="button" className="mw-icon-btn" onClick={() => setOpenKind(null)} aria-label="اقفل"><Icon name="close" size={16} /></button>
                                    </div>
                                    {busy ? <p className="mw-note mw-fine">لحظة…</p> : null}
                                    {!busy && list === null ? <p className="mw-note mw-fine">مش قادرين نجيب القايمة دلوقتي. جرّب تاني.</p> : null}
                                    {!busy && list && list.length === 0 ? (
                                        <p className="mw-note mw-fine">مفيش {row?.many?.replace(/ه$/, '') || 'حاجة'} لسه — الرقم صفر فعلًا.</p>
                                    ) : null}
                                    {!busy && list && list.length > 0 ? (
                                        <div className="mw-person-activity-list">
                                            {list.map((entry) => {
                                                const target = entry.shop;
                                                const body = (
                                                    <>
                                                        <div>
                                                            <b>{entry.title || 'بدون عنوان'}</b>
                                                            {entry.sub ? <p>{entry.sub}</p> : null}
                                                        </div>
                                                        <span className="mw-person-activity-day">{day(entry.at)}</span>
                                                    </>
                                                );
                                                return target
                                                    ? <button type="button" key={entry.id} className="mw-line-item" onClick={() => ctx.go('shop', target)}>{body}</button>
                                                    : <div key={entry.id} className="mw-line-item is-static">{body}</div>;
                                            })}
                                        </div>
                                    ) : null}
                                </div>
                            );
                        })() : null}
                        {page.reports > 0 ? <p className="mw-note mw-fine">عنده {page.reports} شكوى/اقتراح مكتوب.</p> : null}
                    </section>
                </>
            ) : null}
        </div>
    );
}
