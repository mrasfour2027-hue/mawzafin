import React, { useEffect, useRef, useState } from 'react';
import { Icon } from './icons';
import { telegramLink, adTelegramText, botAdLink } from './contact';
import { logContactTap } from './supabaseLayer';
import type { Ctx } from './store';
import { Btn, Field, Panel, TextInput } from './ui';
import { useOnce } from './once';
import { tap } from './supabaseLayer';
import { SeenCount } from './counts';
import { RegChatPanel } from './registrations';
import {
    MARKET_CATEGORIES, addMarketAd, askAboutAd, fetchMarketAds, fetchMyMarketAds, fetchRegChatBadge,
    marketPhotoUrl, removeMarketAd, updateMarketAd, uploadMarketPhoto,
    type MarketAd,
} from './supabaseLayer';

/**
 * «مستعمل»: سوق جوه التطبيق — بيع واشتري من ناس قريبة منك، والإعلان مجاني.
 *
 * نفس خصوصية السواقين والمدرسين بالظبط: رقم الموبايل مطلوب وقت النشر، ومش بيبان غير
 * لصاحب التطبيق (وصاحب الإعلان بيشوف رقمه هو)، والأسماء الحقيقية ليه هو بس.
 * اللي عايز حاجة بيكلّم من هنا، والرسالة بتروح لصندوقه، والخيط الخاص بينه وبين كل واحد.
 */

function whenLabel(iso: string): string {
    const at = new Date(iso);
    if (Number.isNaN(at.getTime())) return '';
    const minutes = Math.round((Date.now() - at.getTime()) / 60000);
    if (minutes < 1) return 'دلوقتي';
    if (minutes < 60) return `من ${minutes} دقيقة`;
    const hours = Math.round(minutes / 60);
    if (hours < 24) return `من ${hours} ساعة`;
    const days = Math.round(hours / 24);
    if (days < 7) return `من ${days} يوم`;
    return at.toLocaleDateString('ar-EG', { day: 'numeric', month: 'numeric' });
}

function priceLabel(price: string): string {
    const value = (price || '').trim();
    if (!value) return 'السعر بالكلام';
    if (/^[0-9٠-٩]+$/.test(value)) return `${value} جنيه`;
    return value;
}

function phoneOk(value: string): boolean {
    const digits = value.replace(/[^0-9]/g, '');
    return digits.length >= 8 && digits.length <= 15;
}
const PHONE_HINT = 'مطلوب · بيبان لصاحب التطبيق بس';

function AdCard({ ad, onOpen }: { ad: MarketAd; onOpen: () => void }) {
    return (
        <button type="button" className="mw-market-card"
            onClick={() => { tap('market', 'listing', ad.id, 'open', ad.title); onOpen(); }}>
            {ad.photo ? (
                <img className="mw-market-thumb" src={marketPhotoUrl(ad.photo)} alt={ad.title} loading="lazy" />
            ) : (
                <span className="mw-market-thumb is-empty"><Icon name="bag" size={20} /></span>
            )}
            <span className="mw-market-info">
                <b>{ad.title}</b>
                <SeenCount section="market" kind="listing" id={ad.id} name={ad.title} />
                <span className="mw-market-price">{priceLabel(ad.price)}</span>
                <span className="mw-market-meta">
                    {ad.area ? <span><Icon name="pin" size={11} /> {ad.area}</span> : null}
                    <span>{whenLabel(ad.created_at)}</span>
                </span>
            </span>
            {ad.status === 'sold' ? <span className="mw-market-sold">اتباع</span> : null}
        </button>
    );
}

export function MarketScreen({ ctx }: { ctx: Ctx }) {
    const [tab, setTab] = useState<'list' | 'mine' | 'chats'>('list');
    const [ads, setAds] = useState<MarketAd[] | null>(null);
    const [mine, setMine] = useState<MarketAd[] | null>(null);
    const [search, setSearch] = useState('');
    const [areaFilter, setAreaFilter] = useState('');
    const [category, setCategory] = useState('الكل');
    const [open, setOpen] = useState<MarketAd | null>(null);
    // أحدث طلب بحث هو اللي يظهر: طلب قديم رجع متأخر ما يلخبطش النتايج
    const searchSeq = useRef(0);
    const skipFirstSearchRun = useRef(true);
    const [form, setForm] = useState<{ mode: 'new' | 'edit'; id?: string } | null>(null);
    const [chat, setChat] = useState(false);
    const [unseen, setUnseen] = useState(0);
    const [error, setError] = useState('');
    const once = useOnce();

    const loadAds = async () => {
        const seq = ++searchSeq.current;
        const list = await fetchMarketAds(search.trim(), areaFilter.trim(), category === 'الكل' ? '' : category);
        if (seq !== searchSeq.current) return;
        if (list === null) { setError('مش قادرين نقرا الإعلانات دلوقتي، جرّب تاني.'); setAds([]); return; }
        setError('');
        setAds(list);
    };
    const loadMine = async () => setMine((await fetchMyMarketAds()) ?? []);
    const loadBadge = async () => setUnseen(await fetchRegChatBadge());

    useEffect(() => { void loadAds(); void loadBadge(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);
    // البحث والفلترة بيشتغلوا لوحدهم وإنت بتكتب (مهلة قصيرة) — وزرار «بحث» والـEnter لسه شغالين
    useEffect(() => {
        if (skipFirstSearchRun.current) { skipFirstSearchRun.current = false; return undefined; }
        const timer = window.setTimeout(() => { void loadAds(); }, 320);
        return () => window.clearTimeout(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [search, areaFilter, category]);
    useEffect(() => { if (tab === 'mine') void loadMine(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [tab]);

    return (
        <div className="mw-screen">
            <div className="mw-complaints-head">
                <span className="mw-market-logo"><Icon name="bag" size={20} /></span>
                <div className="mw-complaints-title">
                    <h2>مستعمل</h2>
                    <p>بيع واشتري من ناس قريبة منك — الإعلان مجاني</p>
                </div>
            </div>

            <div className="mw-reg-tabs">
                <button type="button" className={tab === 'list' ? 'mw-reg-tab is-amber is-on' : 'mw-reg-tab is-amber'} onClick={() => setTab('list')}>الإعلانات</button>
                <button type="button" className={tab === 'mine' ? 'mw-reg-tab is-amber is-on' : 'mw-reg-tab is-amber'} onClick={() => setTab('mine')}>إعلاناتي</button>
                <button type="button" className={tab === 'chats' ? 'mw-reg-tab is-amber is-on' : 'mw-reg-tab is-amber'} onClick={() => setTab('chats')}>
                    محادثات{unseen ? <span className="mw-chat-dot" /> : null}
                </button>
            </div>

            {form ? (
                <AdForm ctx={ctx} mode={form.mode} id={form.id}
                    onDone={() => { setForm(null); void loadAds(); void loadMine(); }} onCancel={() => setForm(null)} />
            ) : (
                <Btn full variant="soft" icon="plus" onClick={() => { setForm({ mode: 'new' }); setOpen(null); setTab('list'); }}>
                    أضف إعلان مجاني
                </Btn>
            )}

            {open ? (
                <AdDetail ctx={ctx} ad={open} onClose={() => setOpen(null)}
                    onEdit={() => { setForm({ mode: 'edit', id: open.id }); }}
                    onChanged={() => { setOpen(null); void loadAds(); void loadMine(); }}
                    onOpenChat={() => { setOpen(null); setTab('chats'); setChat(true); }} />
            ) : null}

            {tab === 'list' ? (
                <>
                    <div className="mw-market-search">
                        <Icon name="search" size={17} className="mw-search-icon" />
                        <input value={search} onChange={(event) => setSearch(event.target.value)}
                            onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); void loadAds(); (event.target as HTMLInputElement).blur(); } }}
                            placeholder="بتدور على إيه؟" aria-label="بحث في المستعمل" inputMode="search" enterKeyHint="search" />
                    </div>
                    <div className="mw-field-pair">
                        <Field label="المنطقة">
                            <TextInput value={areaFilter} onChange={setAreaFilter} placeholder="كل المناطق" />
                        </Field>
                        <Field label="القسم">
                            <select className="mw-market-select" value={category} onChange={(event) => setCategory(event.target.value)}>
                                <option value="الكل">كل الأقسام</option>
                                {MARKET_CATEGORIES.map((item) => <option key={item} value={item}>{item}</option>)}
                            </select>
                        </Field>
                    </div>
                    <Btn full small icon="search" onClick={once(() => { void loadAds(); })}>بحث</Btn>

                    {error ? <p className="mw-note">{error}</p> : null}
                    {ads === null ? <p className="mw-note">بنحمّل…</p> : null}
                    {ads && !ads.length ? <p className="mw-note">مفيش إعلانات هنا لسه. كن أول واحد ينشر.</p> : null}
                    {ads && ads.length ? (
                        <div className="mw-market-list">
                            {ads.map((ad) => <AdCard key={ad.id} ad={ad} onOpen={() => setOpen(ad)} />)}
                        </div>
                    ) : null}
                    <p className="mw-note mw-fine">أرقام الموبايل مش ظاهرة هنا. صاحب التطبيق هو اللي يوصّل الناس ببعض.</p>
                </>
            ) : null}

            {tab === 'mine' ? (
                <>
                    {mine === null ? <p className="mw-note">بنحمّل…</p> : null}
                    {mine && !mine.length ? <p className="mw-note">لسه منشرتش حاجة. اضغط «أضف إعلان مجاني».</p> : null}
                    {mine && mine.length ? (
                        <div className="mw-market-list">
                            {mine.map((ad) => (
                                <div key={ad.id} className="mw-market-row">
                                    <AdCard ad={ad} onOpen={() => setOpen(ad)} />
                                    <div className="mw-market-actions">
                                        <button type="button" className="mw-reg-call is-edit" onClick={() => setForm({ mode: 'edit', id: ad.id })}>تعديل</button>
                                        {ad.status === 'active' ? (
                                            <button type="button" className="mw-reg-call is-off" onClick={once(async () => {
                                                const ok = await updateMarketAd(ad.id, { ...ad, phone: ad.phone ?? '' }, 'sold');
                                                ctx.toast(ok ? 'علّمناه اتباع' : 'مقدرناش نحدّثه، جرّب تاني');
                                                if (ok) void loadMine();
                                            })}>اتباع</button>
                                        ) : null}
                                        <button type="button" className="mw-reg-call is-off" onClick={once(async () => {
                                            const ok = await removeMarketAd(ad.id);
                                            ctx.toast(ok ? 'اتمسح الإعلان' : 'مقدرناش نمسحه، جرّب تاني');
                                            if (ok) void loadMine();
                                        })}>امسح</button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : null}
                    <p className="mw-note mw-fine">رقمك في الإعلان بيبان لصاحب التطبيق بس.</p>
                </>
            ) : null}

            {tab === 'chats' ? (
                chat ? (
                    <RegChatPanel ctx={ctx} onClose={() => { setChat(false); void loadBadge(); }} />
                ) : (
                    <button type="button" className="mw-chat-open" onClick={() => setChat(true)}>
                        <Icon name="chat" size={16} />
                        <b>رسالة لصاحب التطبيق</b>
                        {unseen ? <span className="mw-chat-dot" /> : null}
                        <span className="mw-flip"><Icon name="chevron" size={14} /></span>
                    </button>
                )
            ) : null}
        </div>
    );
}

/** تفاصيل الإعلان: الصورة، السعر، المكان، والكلام كله، وزرار «كلّم». */
function AdDetail({ ctx, ad, onClose, onEdit, onChanged, onOpenChat }: {
    ctx: Ctx; ad: MarketAd; onClose: () => void; onEdit: () => void; onChanged: () => void; onOpenChat: () => void;
}) {
    const [ask, setAsk] = useState('');
    const [sent, setSent] = useState(false);
    const [busy, setBusy] = useState(false);
    const once = useOnce();
    const mine = Boolean(ad.mine);

    const send = async () => {
        const text = ask.trim();
        if (!text || busy) return;
        setBusy(true);
        const ok = await askAboutAd(ad.id, text);
        setBusy(false);
        if (!ok) { ctx.toast('الرسالة مااتبعتتش، جرّب تاني'); return; }
        setSent(true);
        setAsk('');
        ctx.toast('رسالتك وصلت لصاحب التطبيق');
    };

    return (
        <Panel title={ad.title} subtitle={`${ad.category}${ad.area ? ` · ${ad.area}` : ''} · ${whenLabel(ad.created_at)}`} onClose={onClose}>
            {ad.photo ? <img className="mw-market-photo" src={marketPhotoUrl(ad.photo)} alt={ad.title} /> : null}
            <p className="mw-market-detail-price">{priceLabel(ad.price)}</p>
            {ad.body ? <p className="mw-market-body">{ad.body}</p> : null}
            {ad.phone ? <p className="mw-note mw-fine">موبايل الناشر: {ad.phone}</p> : null}
            {ad.seller ? <p className="mw-note mw-fine">الناشر: {ad.seller}</p> : null}
            {mine ? null : (
                <a className="mw-btn mw-btn-soft mw-contact-tg" target="_blank" rel="noreferrer"
                    onClick={() => { tap('market', 'listing', ad.id, 'contact', ad.title); logContactTap('market', 'مستعمل', { title: ad.title, details: ad.body || '', price: ad.price ? `${ad.price} جنيه` : '', poster: ad.seller || '' }); }}
                    href={botAdLink('market', ad.id)}>تواصل معي على تليجرام</a>
            )}
            {mine ? (
                <div className="mw-row-btns">
                    <Btn variant="soft" small icon="edit" onClick={onEdit}>تعديل الإعلان</Btn>
                    <Btn variant="soft" small icon="trash" onClick={once(async () => {
                        const ok = await removeMarketAd(ad.id);
                        ctx.toast(ok ? 'اتمسح الإعلان' : 'مقدرناش نمسحه، جرّب تاني');
                        if (ok) onChanged();
                    })}>امسح</Btn>
                </div>
            ) : sent ? (
                <p className="mw-note mw-fine">رسالتك وصلت لصاحب التطبيق. هيتواصل معاك في خيطك الخاص.</p>
            ) : (
                <>
                    <Field label="عايز تسأل عن إيه؟" hint="رسالتك بتروح لصاحب التطبيق، وهو اللي يوصّلك بصاحب الإعلان">
                        <TextInput value={ask} onChange={setAsk} placeholder="مثال: لسه موجود؟ وآخر سعر كام؟" multiline />
                    </Field>
                    <Btn full small icon="send" disabled={busy || !ask.trim()} onClick={once(() => { void send(); })}>
                        {busy ? 'بنبعت…' : 'ابعت الرسالة'}
                    </Btn>
                    <button type="button" className="mw-chat-open" onClick={onOpenChat}>
                        <Icon name="chat" size={16} />
                        <b>أو كلّم صاحب التطبيق مباشرة</b>
                        <span className="mw-flip"><Icon name="chevron" size={14} /></span>
                    </button>
                </>
            )}
        </Panel>
    );
}

/** نشر أو تعديل إعلان: العنوان، السعر، القسم، المنطقة، الرقم، الكلام، وصورة واحدة من الموبايل. */
function AdForm({ ctx, mode, id, onDone, onCancel }: {
    ctx: Ctx; mode: 'new' | 'edit'; id?: string; onDone: () => void; onCancel: () => void;
}) {
    const [title, setTitle] = useState('');
    const [price, setPrice] = useState('');
    const [category, setCategory] = useState(MARKET_CATEGORIES[0]);
    const [area, setArea] = useState('');
    const [body, setBody] = useState('');
    const [phone, setPhone] = useState('');
    const [photo, setPhoto] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const [loaded, setLoaded] = useState(mode === 'new');
    const file = useRef<HTMLInputElement | null>(null);
    const once = useOnce();

    useEffect(() => {
        if (mode !== 'edit' || !id) return;
        void (async () => {
            const row = ((await fetchMyMarketAds()) ?? []).find((item) => item.id === id);
            if (row) {
                setTitle(row.title); setPrice(row.price); setCategory(row.category);
                setArea(row.area); setBody(row.body); setPhone(row.phone ?? ''); setPhoto(row.photo);
            }
            setLoaded(true);
        })();
        /* eslint-disable-next-line react-hooks/exhaustive-deps */
    }, []);

    const pickPhoto = async (picked: File | null | undefined) => {
        if (!picked) return;
        setBusy(true);
        try {
            setPhoto(await uploadMarketPhoto(picked));
            ctx.toast('الصورة اترفعت');
        } catch {
            ctx.toast('الصورة مااترفعتش، جرّب تاني');
        } finally {
            setBusy(false);
        }
    };

    const save = async () => {
        if (title.trim().length < 2) { ctx.toast('اكتب اسم الحاجة اللي بتبيعها'); return; }
        if (!phoneOk(phone)) { ctx.toast('رقم الموبايل مطلوب — اكتبه كامل'); return; }
        setBusy(true);
        const input = { title, price, category, area, body, phone, photo };
        const ok = mode === 'new' ? await addMarketAd(input) : await updateMarketAd(id as string, input, 'active');
        setBusy(false);
        if (!ok) { ctx.toast('الإعلان مااتنشرش، جرّب تاني'); return; }
        ctx.toast(mode === 'new' ? 'الإعلان اتنشر' : 'التعديل اتحفظ');
        onDone();
    };

    return (
        <Panel title={mode === 'new' ? 'إعلان مجاني' : 'تعديل الإعلان'}
            subtitle="الصورة اختيارية، ورقمك بيبان لصاحب التطبيق بس — مفيش أرقام على الشاشة"
            onClose={onCancel}>
            {!loaded ? <p className="mw-note">بنحمّل…</p> : (
                <>
                    <Field label="بتبيع إيه؟"><TextInput value={title} onChange={setTitle} placeholder="مثال: كرسي مكتب مستعمل" /></Field>
                    <Field label="السعر" hint="اكتب رقم، أو سيبها فاضية لو بالكلام">
                        <TextInput value={price} onChange={setPrice} placeholder="800" />
                    </Field>
                    <Field label="القسم">
                        <select className="mw-market-select" value={category} onChange={(event) => setCategory(event.target.value)}>
                            {MARKET_CATEGORIES.map((item) => <option key={item} value={item}>{item}</option>)}
                        </select>
                    </Field>
                    <Field label="المنطقة"><TextInput value={area} onChange={setArea} placeholder="مثال: الرابعة الناصرية" /></Field>
                    <Field label="رقم الموبايل" hint={PHONE_HINT}><TextInput value={phone} onChange={setPhone} placeholder="01xxxxxxxxx" /></Field>
                    <Field label="تفاصيل" hint="اختياري">
                        <TextInput value={body} onChange={setBody} placeholder="حالته، ومقاسه، وأي حاجة تفيد اللي بيشتري" multiline />
                    </Field>
                    <input ref={file} className="mw-hidden-file" type="file" accept="image/*"
                        onChange={(event) => { void pickPhoto(event.target.files?.[0]); event.target.value = ''; }} />
                    {photo ? <img className="mw-market-photo" src={marketPhotoUrl(photo)} alt="صورة الإعلان" /> : null}
                    <div className="mw-row-btns">
                        <Btn variant="soft" small icon="image" disabled={busy} onClick={() => file.current?.click()}>
                            {photo ? 'غيّر الصورة' : 'أضف صورة'}
                        </Btn>
                    </div>
                    <Btn full icon="check" disabled={busy} onClick={once(() => { void save(); })}>
                        {busy ? 'بنحفظ…' : mode === 'new' ? 'انشر الإعلان' : 'احفظ التعديل'}
                    </Btn>
                </>
            )}
        </Panel>
    );
}
