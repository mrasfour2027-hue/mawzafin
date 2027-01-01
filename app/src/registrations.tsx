import { useStickToBottom } from './sticky';
import React, { useEffect, useState } from 'react';
import { Icon } from './icons';
import { SupportPanel } from './support';
import type { Ctx } from './store';
import { Btn, Field, Panel, Stars, TextInput } from './ui';
import { reviewsCountParen } from './arabic';
import { useOnce } from './once';
import {
    fetchDriverInbox, fetchMyRegistrations, fetchPublicRows, fetchRegistrations, markDriverInboxSeen,
    sendRegistrationAsk, setDriverAvailable, submitRegistration, updateMyRegistration,
    editMyRegistrationAd, removeMyRegistrationAd,
    fetchRegChat, sendRegChat, fetchRegChatBadge, fetchOwnerRegChats, fetchOwnerRegThread, sendOwnerRegChat,
    fetchAskThread, sendAskMessage, fetchAskUnseen, fetchMyAsks, deleteRegMessage, logContactTap,
    fetchDmThread, sendDmMessage, fetchOwnerThread, deleteOwnerMessage, type OwnerChatMsg,
    fetchCraftPublic, submitCraft, fetchCraftOwnerList, setCraftAvailable, type CraftRow,
    type AskChatMessage, type DriverAsk, type MyAsk, type PublicRow, type RegChatMessage, type RegKind, type RegRow,
} from './supabaseLayer';
import { telegramLink, adTelegramText, botAdLink } from './contact';
import { fetchCraftTrades, tap, rateReg } from './supabaseLayer';
import { SeenCount } from './counts';
import { MsgDelete } from './msgDelete';

/** الرقم بقى شرط في كل تسجيل: من غير رقم موبايل البيانات مااتحفظتش. */
function phoneOk(value: string): boolean {
    const digits = value.replace(/[^0-9]/g, '');
    return digits.length >= 8 && digits.length <= 15;
}
const PHONE_HINT = 'مطلوب · بيبان لصاحب التطبيق بس';
const PHONE_MISSING = 'رقم الموبايل مطلوب — اكتبه كامل';
/** سواقين وصنايعية: رقمهم بقى ظاهر لكل الناس — السطر ده شرط قبل ما التسجيل يخلص. */
const PHONE_PUBLIC_HINT = 'مطلوب · بيبان لكل مستخدمي التطبيق';
const PHONE_PUBLIC_CONSENT = 'رقمي هيبان لكل مستخدمي التطبيق، وأي حد يقدر يكلمني عليه. موافق.';
const PHONE_CONSENT_MISSING = 'لازم توافق على ظهور رقمك لكل الناس الأول';

/** موافقة صريحة على ظهور الرقم — من غيرها التسجيل مايكملش. */
function PhoneConsent({ checked, onChange }: { checked: boolean; onChange: (value: boolean) => void }) {
    return (
        <label className="mw-consent">
            <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
            <span>{PHONE_PUBLIC_CONSENT}</span>
        </label>
    );
}

/**
 * تقييم الشخص وعدّاد التواصل — أرقام حقيقية بس.
 * محدش قيّم لسه؟ بنقول «لسه مفيش تقييم»، مش خمس نجوم فاضية.
 * والعدّاد بيعدّ ضغطات «تواصل / اتصل» الحقيقية على الشخص ده.
 */
function PersonRating({ ctx, id, name, average, count, contacts }: {
    ctx: Ctx; id: string; name: string; average: number; count: number; contacts: number;
}) {
    const [now, setNow] = useState<{ average: number; count: number } | null>(null);
    const [pick, setPick] = useState(false);
    const [busy, setBusy] = useState(false);
    const [done, setDone] = useState(0);
    const once = useOnce();

    const value = now ? now.average : average;
    const total = now ? now.count : count;

    const rate = async (stars: number) => {
        if (busy) return;
        setBusy(true);
        const result = await rateReg(id, stars);
        setBusy(false);
        if (result === 'self') { ctx.toast('ده إعلانك إنت — مش ممكن تقييم نفسك'); setPick(false); return; }
        if (!result) { ctx.toast('التقييم مااتحفظش، جرّب تاني'); return; }
        setNow(result);
        setDone(stars);
        setPick(false);
        ctx.toast('تم تقييمك');
    };

    return (
        <span className="mw-reg-rate">
            {total ? (
                <span className="mw-reg-stars-line">
                    <Stars value={value} size={11} />
                    <b>{value.toFixed(1)}</b>
                    <span className="mw-muted">{reviewsCountParen(total)}</span>
                </span>
            ) : <span className="mw-reg-norate">لسه مفيش تقييم</span>}
            <span className="mw-reg-contacts">{contacts ? `${contacts.toLocaleString('ar-EG')} تواصل` : 'محدش طلب تواصل لسه'}</span>
            {done ? <span className="mw-reg-mine">قيّمت {done} من ٥</span> : (
                <button type="button" className="mw-reg-rate-btn" onClick={() => setPick(pick ? false : true)}>قيّم</button>
            )}
            {pick ? (
                <span className="mw-stars-pick is-inline">
                    {[1, 2, 3, 4, 5].map((star) => (
                        <button key={star} type="button" className="mw-star-btn" disabled={busy}
                            aria-label={`${star} نجوم لـ${name}`} onClick={once(() => { void rate(star); })}>
                            <Icon name="star" size={18} filled className={star <= done ? 'mw-star is-on' : 'mw-star'} />
                        </button>
                    ))}
                </span>
            ) : null}
        </span>
    );
}

/**
 * «رسالة»: خيط واحد بين الشخص وصاحب التطبيق، محدش تالت بيشوفه.
 * نفس الشكل في الحالتين: الشخص بيفتح خيطه، وصاحب التطبيق بيفتح خيط الشخص اللي اختاره.
 */
export function RegChatPanel({ ctx, person, onClose }: { ctx: Ctx; person?: string; onClose: () => void }) {
    const owner = Boolean(person);
    const [list, setList] = useState<RegChatMessage[] | null>(null);
    const [name, setName] = useState('');
    const [phone, setPhone] = useState('');
    const [draft, setDraft] = useState('');
    const [busy, setBusy] = useState(false);
    const once = useOnce();

    const load = async () => {
        const data = owner ? await fetchOwnerRegThread(person as string) : await fetchRegChat();
        if (!data) { setList([]); return; }
        setList(data.messages);
        if (data.name) setName(data.name);
        if (data.phone) setPhone(data.phone);
    };

    useEffect(() => { void load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);
    const boxRef = useStickToBottom<HTMLDivElement>(list?.length ?? 0);

    const send = async () => {
        const text = draft.trim();
        if (text.length < 1 || busy) return;
        setBusy(true);
        const ok = owner ? await sendOwnerRegChat(person as string, text) : await sendRegChat(text);
        setBusy(false);
        if (!ok) { ctx.toast('الرسالة مااتبعتتش، جرّب تاني'); return; }
        setDraft('');
        await load();
    };

    return (
        <Panel title={owner ? (name || 'رسالة') : 'رسالة لصاحب التطبيق'}
            subtitle={owner ? (phone ? `موبايله: ${phone}` : 'خيط بينك وبينه — محدش تاني بيشوفه') : 'بينك وبين صاحب التطبيق — محدش تاني بيشوفها'}
            onClose={onClose}>
            {list === null ? <p className="mw-note">بنحمّل…</p> : null}
            {list && !list.length ? (
                <p className="mw-note mw-fine">{owner ? 'لسه مفيش رسايل. اكتب إنت الأول وهتوصله هنا.' : 'اكتب رسالتك لصاحب التطبيق، وهو هيرد عليك هنا.'}</p>
            ) : null}
            {list && list.length ? (
                <div className="mw-support-list" ref={boxRef}>
                    {list.map((item) => (
                        <div key={item.id} className={item.mine ? 'mw-support-msg is-mine' : 'mw-support-msg is-support'}>
                            <b>{item.mine ? (owner ? 'أنت' : 'أنت') : (owner ? (name || 'الشخص') : 'صاحب التطبيق')}</b>
                            <p>{item.body}</p>
                            <span>{new Date(item.at).toLocaleString('ar-EG', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                            {owner || item.mine ? (
                                <MsgDelete onDelete={async () => {
                                    try { await deleteRegMessage(item.id); await load(); } catch { /* سيبه زي ما هو */ }
                                }} />
                            ) : null}
                        </div>
                    ))}
                </div>
            ) : null}
            <Field label="رسالتك">
                <TextInput value={draft} onChange={setDraft} placeholder="اكتب رسالتك" multiline />
            </Field>
            <Btn full small icon="send" disabled={busy || !draft.trim()} onClick={once(() => { void send(); })}>
                {busy ? 'بنبعت…' : 'ابعت'}
            </Btn>
        </Panel>
    );
}

/** الشريط الأربعة اللي تحت بانر الإعلان: سواقين الدليفري / السمسار / مدرسين المنطقة / الصنايعية */
export function RegisterStrip({ ctx }: { ctx: Ctx }) {
    return (
        <div className="mw-reg-strip is-four">
            <button type="button" className="mw-reg-seg is-green" onClick={() => { tap('driver', 'tab', 'driver', 'tab'); ctx.go('regdriver'); }}>
                <span className="mw-reg-ic"><Icon name="bag" size={14} /></span>
                <span className="mw-reg-tx"><b>سواقين الدليفري</b><i>سجّل نفسك</i></span>
            </button>
            <button type="button" className="mw-reg-seg is-violet" onClick={() => { tap('broker', 'tab', 'broker', 'tab'); ctx.go('regbroker'); }}>
                <span className="mw-reg-ic"><Icon name="key" size={14} /></span>
                <span className="mw-reg-tx"><b>السمسار</b><i>ببيع أو بشتري</i></span>
            </button>
            <button type="button" className="mw-reg-seg is-blue" onClick={() => { tap('teacher', 'tab', 'teacher', 'tab'); ctx.go('regteacher'); }}>
                <span className="mw-reg-ic"><Icon name="cap" size={14} /></span>
                <span className="mw-reg-tx"><b>مدرسين المنطقة</b><i>أنا مدرس أو بدور</i></span>
            </button>
            <button type="button" className="mw-reg-seg is-amber" onClick={() => { tap('craft', 'tab', 'craft', 'tab'); ctx.go('regcraft'); }}>
                <span className="mw-reg-ic"><Icon name="tool" size={14} /></span>
                <span className="mw-reg-tx"><b>الصنايعية</b><i>صنايعي أو بدور</i></span>
            </button>
        </div>
    );
}

function RegHead({ ctx, title, sub }: { ctx: Ctx; title: string; sub: string }) {
    return (
        <div className="mw-complaints-head">
            <button type="button" className="mw-round is-plain" onClick={() => ctx.back()} aria-label="رجوع">
                <Icon name="back" size={20} className="mw-flip-x" />
            </button>
            <div className="mw-complaints-title"><h2>{title}</h2><p>{sub}</p></div>
        </div>
    );
}

function Chips({ options, value, onChange }: { options: string[]; value: string; onChange: (next: string) => void }) {
    return (
        <div className="mw-chip-row mw-chip-wrap">
            {options.map((option) => (
                <button key={option} type="button" className={value === option ? 'mw-chip is-active' : 'mw-chip'} onClick={() => onChange(option)}>{option}</button>
            ))}
        </div>
    );
}

/** أزرار ملوّنة: كل اختيار لونه، والمختار بيتعلّم عليه صح وبيبان أغمق */
const VEHICLES: { label: string; tone: string }[] = [
    { label: 'موتوسيكل', tone: 'is-green' },
    { label: 'توك توك', tone: 'is-amber' },
    { label: 'عربية', tone: 'is-blue' },
    { label: 'على رجلي', tone: 'is-violet' },
];

function ColorChips({ options, value, onChange }: { options: { label: string; tone: string }[]; value: string; onChange: (next: string) => void }) {
    return (
        <div className="mw-color-chips">
            {options.map((option) => (
                <button key={option.label} type="button"
                    className={`mw-color-chip ${option.tone}${value === option.label ? ' is-on' : ''}`}
                    onClick={() => onChange(option.label)}>
                    {value === option.label ? <Icon name="check" size={13} /> : null}
                    <span>{option.label}</span>
                </button>
            ))}
        </div>
    );
}

function RegDone({ ctx, onAgain }: { ctx: Ctx; onAgain: () => void }) {
    return (
        <>
            <div className="mw-success">
                <Icon name="check" size={18} />
                <div>
                    <b>وصلت بياناتك لصاحب التطبيق</b>
                    <p>هو اللي هيشوفها ويتواصل معاك. مش بتظهر لأي حد تاني في التطبيق.</p>
                </div>
            </div>
            <div className="mw-row-btns">
                <Btn variant="soft" small icon="plus" onClick={onAgain}>سجّل تاني</Btn>
                <Btn variant="soft" small icon="home" onClick={() => ctx.go('home')}>الرئيسية</Btn>
            </div>
        </>
    );
}

/** فورم سواق الدليفري */
export function DriverRegisterScreen({ ctx }: { ctx: Ctx }) {
    const [tab, setTab] = useState<'list' | 'form'>('list');
    const [name, setName] = useState(ctx.state.profile.name || '');
    const [vehicle, setVehicle] = useState('موتوسيكل');
    const [area, setArea] = useState('');
    const [hours, setHours] = useState('طول اليوم');
    const [phone, setPhone] = useState('');
    const [note, setNote] = useState('');
    const [busy, setBusy] = useState(false);
    const [done, setDone] = useState(false);
    const [consent, setConsent] = useState(false);
    const once = useOnce();

    const send = async () => {
        if (!phoneOk(phone)) { ctx.toast(PHONE_MISSING); return; }
        if (!consent) { ctx.toast(PHONE_CONSENT_MISSING); return; }
        setBusy(true);
        const ok = await submitRegistration('driver', name, phone, { vehicle, area: area.trim(), hours, note: note.trim() });
        setBusy(false);
        if (!ok) { ctx.toast('البيانات مااتحفظتش، جرّب تاني'); return; }
        setDone(true);
        ctx.toast('اتسجلت، ووصلت لصاحب التطبيق');
    };

    return (
        <div className="mw-screen">
            <RegHead ctx={ctx} title="سواقين الدليفري" sub="الموجود في منطقتنا، أو سجّل نفسك سواق" />
            <SectionTabs tab={tab} onChange={setTab} tone="green" />
            {tab === 'list' ? <PublicList ctx={ctx} kinds={['driver']} tone="green" cta="اطلبني" /> : done ? <RegDone ctx={ctx} onAgain={() => { setDone(false); setName(''); setArea(''); setPhone(''); setNote(''); setConsent(false); }} /> : (
                <div className="mw-panel mw-reg-form is-green">
                    <Field label="الاسم"><TextInput value={name} onChange={setName} placeholder="اسمك" /></Field>
                    <Field label="هتوصل بإيه"><ColorChips options={VEHICLES} value={vehicle} onChange={setVehicle} /></Field>
                    <Field label="المنطقة اللي بتشتغل فيها"><TextInput value={area} onChange={setArea} placeholder="مثال: الرابعة الناصرية" /></Field>
                    <Field label="مواعيد الشغل"><Chips options={['من ٢ الظهر', 'من ٦ المغرب', 'طول اليوم']} value={hours} onChange={setHours} /></Field>
                    <Field label="رقم الموبايل" hint={PHONE_PUBLIC_HINT}><TextInput value={phone} onChange={setPhone} placeholder="01xxxxxxxxx" /></Field>
                    <Field label="ملاحظة" hint="اختياري"><TextInput value={note} onChange={setNote} placeholder="أي حاجة تحب تضيفها" multiline /></Field>
                    <PhoneConsent checked={consent} onChange={setConsent} />
                    <Btn full icon="check" disabled={busy} onClick={once(send)}>{busy ? 'بنحفظ…' : 'سجّل'}</Btn>
                </div>
            )}
        </div>
    );
}

/** أقسام الصنايعية: اللي طلبه صاحب التطبيق، وبعده اللي طبيعي من مهن المعمار. */
export const CRAFT_TRADES = ['ثلاجات وبوتاجازات وغسالات', 'كهربائي', 'سباك', 'محارة', 'حداد', 'عمال اليومية', 'نجار', 'نقاش', 'سيراميك وبلاط', 'جبس بورد', 'ألوميتال', 'ترزي'];

const CRAFT_HOURS = ['طول اليوم', 'من ٨ الصبح', 'من ٢ الظهر', 'بالميعاد'];

/** الصنايعية: قسم قسم، قايمة من غير أرقام + فورم تسجيل صانيعي */
export function CraftRegisterScreen({ ctx }: { ctx: Ctx }) {
    const [tab, setTab] = useState<'list' | 'form'>('list');
    // الأقسام بتيجي من الداتا، واللي في الكود ده احتياطي لو الشبكة فصلت
    const [trades, setTrades] = useState<string[]>(CRAFT_TRADES);
    const [trade, setTrade] = useState<string>(CRAFT_TRADES[0]);
    const [rows, setRows] = useState<CraftRow[] | null>(null);
    const [latest, setLatest] = useState<CraftRow[]>([]);
    const [asking, setAsking] = useState<string | null>(null);
    const [text, setText] = useState('');
    const [busy, setBusy] = useState(false);
    const [sentTo, setSentTo] = useState<string | null>(null);
    // فورم التسجيل
    const [name, setName] = useState(ctx.state.profile.name || '');
    const [phone, setPhone] = useState('');
    const [myTrade, setMyTrade] = useState<string>(CRAFT_TRADES[0]);
    useEffect(() => {
        let alive = true;
        void fetchCraftTrades().then((list) => {
            if (!alive || !list) return;
            setTrades(list);
            setTrade((current) => (list.includes(current) ? current : list[0]));
            setMyTrade((current) => (list.includes(current) ? current : list[0]));
        });
        return () => { alive = false; };
    }, []);
    const [area, setArea] = useState('');
    const [hours, setHours] = useState('طول اليوم');
    const [note, setNote] = useState('');
    const [saving, setSaving] = useState(false);
    const [done, setDone] = useState(false);
    const [consent, setConsent] = useState(false);
    const once = useOnce();

    useEffect(() => {
        let alive = true;
        setRows(null);
        void (async () => {
            const list = await fetchCraftPublic(trade);
            if (!alive) return;
            setRows(list ?? []);
            if (list && list.length) { setLatest([]); return; }
            // القسم فاضي: نجيب أحدث الصنايعية من باقي الأقسام بدل ما الشاشة تبقى فراغ
            const all = await fetchCraftPublic();
            if (!alive) return;
            setLatest((all ?? []).filter((row) => row.trade !== trade).slice(0, 4));
        })();
        return () => { alive = false; };
    }, [trade, tab]);

    const ask = async (row: CraftRow) => {
        setBusy(true);
        const result = await sendRegistrationAsk(row.id, text);
        setBusy(false);
        if (result === 'self') { ctx.toast('ده إعلانك إنت — مش ممكن تبعت طلب على إعلانك'); return; }
        if (result !== 'ok') { ctx.toast('الرسالة مااتبعتتش، جرّب تاني'); return; }
        setSentTo(row.id);
        setText('');
        setAsking(null);
        ctx.toast('رسالتك وصلت لصاحب التطبيق');
    };

    /** صف صانيعي واحد — نفس الشكل في قسمه وفي «أحدث الصنايعية» */
    const craftRow = (row: CraftRow) => (
        <div key={row.id} className="mw-driver-row">
            <span className="mw-reg-av is-amber">{(row.name || '؟').trim().slice(0, 1)}</span>
            <span className="mw-reg-info">
                <b>
                    {row.name}
                    <span className={row.available ? 'mw-drv-badge is-on' : 'mw-drv-badge'}>{row.available ? 'متاح' : 'مش متاح'}</span>
                </b>
                <SeenCount section="craft" kind="reg" id={row.id} name={row.name} />
                <PersonRating ctx={ctx} id={row.id} name={row.name} average={row.rating_avg ?? 0} count={row.rating_count ?? 0} contacts={row.contacts ?? 0} />
                <span>{[row.trade, row.area, row.hours].filter(Boolean).join(' · ') || 'بدون تفاصيل'}</span>
                {row.note ? <span>{row.note}</span> : null}
                {row.phone ? <span className="mw-reg-phone">{row.phone}</span> : null}
            </span>
            <span className="mw-reg-row-btns">
                {row.phone ? (
                    <a className="mw-reg-call is-call" href={`tel:${row.phone.replace(/[^0-9+]/g, '')}`}
                        onClick={() => { tap('craft', 'reg', row.id, 'call', row.name); }}>اتصل</a>
                ) : null}
                {row.available ? (
                    <button type="button" className="mw-reg-call is-craft"
                        onClick={() => { tap('craft', 'reg', row.id, 'ask', row.name); setAsking(asking === row.id ? null : row.id); setSentTo(null); setText(''); }}>اطلبني</button>
                ) : null}
            </span>
            {asking === row.id ? (
                <div className="mw-ask-box is-amber">
                    <Field label="اكتب اللي إنت عايزه" hint="رسالتك تروح لصاحب التطبيق الأول، وهو اللي يوصّلك بالصانيعي.">
                        <TextInput value={text} onChange={setText} placeholder="مثال: محتاج سباك بكرة الصبح" multiline />
                    </Field>
                    <Btn full small icon="send" disabled={busy || !text.trim()} onClick={once(() => { void ask(row); })}>
                        {busy ? 'بنبعت…' : 'ابعت الرسالة'}
                    </Btn>
                </div>
            ) : null}
            {sentTo === row.id ? <p className="mw-note mw-fine">رسالتك وصلت. صاحب التطبيق هيتواصل معاك.</p> : null}
        </div>
    );

    const send = async () => {
        if (!phoneOk(phone)) { ctx.toast(PHONE_MISSING); return; }
        if (!consent) { ctx.toast(PHONE_CONSENT_MISSING); return; }
        setSaving(true);
        const ok = await submitCraft(name, phone, myTrade, area.trim(), hours, note.trim());
        setSaving(false);
        if (!ok) { ctx.toast('البيانات مااتحفظتش، جرّب تاني'); return; }
        setDone(true);
        ctx.toast('اتسجلت، ووصلت لصاحب التطبيق');
    };

    return (
        <div className="mw-screen">
            <RegHead ctx={ctx} title="الصنايعية" sub="صنايعية منطقتنا قسم قسم، أو سجّل نفسك صانيعي" />
            <SectionTabs tab={tab} onChange={setTab} tone="amber" />
            {tab === 'list' ? (
                <>
                    <div className="mw-trade-grid">
                        {trades.map((item) => (
                            <button key={item} type="button" className={trade === item ? 'mw-trade-chip is-on' : 'mw-trade-chip'}
                                onClick={() => setTrade(item)}>{item}</button>
                        ))}
                    </div>
                    {rows === null ? <p className="mw-note">بنحمّل…</p> : null}
                    {rows && !rows.length ? (
                        <div className="mw-craft-empty">
                            <div className="mw-craft-empty-top">
                                <span className="mw-craft-empty-ic"><Icon name="tool" size={18} /></span>
                                <div>
                                    <b>إنت صانيعي؟ سجّل نفسك</b>
                                    <p>لسه مفيش حد مسجل في «{trade}». سجّل نفسك وهتلاقي اسمك هنا، ورقمك هيبان لكل الناس عشان يقدروا يكلموك.</p>
                                </div>
                            </div>
                            <Btn full icon="plus" onClick={once(() => { setMyTrade(trade); setDone(false); setTab('form'); })}>سجّل نفسك صانيعي</Btn>
                        </div>
                    ) : null}
                    {rows && rows.length ? (
                        <div className="mw-panel mw-reg-list">
                            {rows.map(craftRow)}
                            <p className="mw-note mw-fine">أرقام الصنايعية ظاهرة، وأي حد يقدر يكلم الصانيعي على طول.</p>
                        </div>
                    ) : null}
                    {rows && !rows.length && latest.length ? (
                        <>
                            <p className="mw-note mw-fine">أحدث الصنايعية في المنطقة</p>
                            <div className="mw-panel mw-reg-list">
                                {latest.map(craftRow)}
                            </div>
                        </>
                    ) : null}
                </>
            ) : done ? (
                <RegDone ctx={ctx} onAgain={() => { setDone(false); setArea(''); setPhone(''); setNote(''); }} />
            ) : (
                <div className="mw-panel mw-reg-form is-amber">
                    <Field label="إنت صانيعي إيه">
                        <div className="mw-trade-grid is-in-form">
                            {trades.map((item) => (
                                <button key={item} type="button" className={myTrade === item ? 'mw-trade-chip is-on' : 'mw-trade-chip'}
                                    onClick={() => setMyTrade(item)}>{item}</button>
                            ))}
                        </div>
                    </Field>
                    <Field label="المنطقة اللي بتشتغل فيها"><TextInput value={area} onChange={setArea} placeholder="مثال: الرابعة الناصرية" /></Field>
                    <Field label="مواعيد الشغل"><Chips options={CRAFT_HOURS} value={hours} onChange={setHours} /></Field>
                    <Field label="اسمك"><TextInput value={name} onChange={setName} placeholder="اسمك" /></Field>
                    <Field label="رقم الموبايل" hint={PHONE_PUBLIC_HINT}><TextInput value={phone} onChange={setPhone} placeholder="01xxxxxxxxx" /></Field>
                    <Field label="ملاحظة" hint="اختياري"><TextInput value={note} onChange={setNote} placeholder="مثال: شغل يومية أو بالمتر" multiline /></Field>
                    <PhoneConsent checked={consent} onChange={setConsent} />
                    <Btn full icon="check" disabled={saving} onClick={once(send)}>{saving ? 'بنحفظ…' : 'سجّل'}</Btn>
                </div>
            )}
        </div>
    );
}

/** مدرسين المنطقة: أنا مدرس أو بدور على مدرس */
export function TeacherRegisterScreen({ ctx }: { ctx: Ctx }) {
    const [tab, setTab] = useState<'list' | 'form'>('list');
    const [side, setSide] = useState<'teach' | 'seek'>('teach');
    const [name, setName] = useState(ctx.state.profile.name || '');
    const [phone, setPhone] = useState('');
    const [subject, setSubject] = useState('رياضيات');
    const [stage, setStage] = useState('ابتدائي');
    const [area, setArea] = useState('');
    const [price, setPrice] = useState('');
    const [note, setNote] = useState('');
    const [busy, setBusy] = useState(false);
    const [done, setDone] = useState(false);
    const once = useOnce();

    const send = async () => {
        if (!phoneOk(phone)) { ctx.toast(PHONE_MISSING); return; }
        setBusy(true);
        const data: Record<string, string> = side === 'teach'
            ? { subject, stage, area: area.trim(), price: price.trim() }
            : { subject, stage, area: area.trim(), note: note.trim() };
        const ok = await submitRegistration(side === 'teach' ? 'teacher' : 'seek', name, phone, data);
        setBusy(false);
        if (!ok) { ctx.toast('البيانات مااتحفظتش، جرّب تاني'); return; }
        setDone(true);
        ctx.toast('اتسجلت، ووصلت لصاحب التطبيق');
    };

    return (
        <div className="mw-screen">
            <RegHead ctx={ctx} title="مدرسين المنطقة" sub="الموجود في منطقتنا، أو سجّل نفسك" />
            <SectionTabs tab={tab} onChange={setTab} tone="blue" />
            {tab === 'list' ? <PublicList ctx={ctx} kinds={['teacher', 'seek']} tone="blue" cta="تواصل" /> : done ? <RegDone ctx={ctx} onAgain={() => { setDone(false); setArea(''); setPrice(''); setNote(''); setPhone(''); }} /> : (
                <>
                    <div className="mw-reg-side is-blue">
                        <button type="button" className={side === 'teach' ? 'mw-reg-side-btn is-on' : 'mw-reg-side-btn'} onClick={() => setSide('teach')}>
                            <b>أنا مدرس</b><i>بياناتك إنت</i>
                        </button>
                        <button type="button" className={side === 'seek' ? 'mw-reg-side-btn is-on' : 'mw-reg-side-btn'} onClick={() => setSide('seek')}>
                            <b>بدور على مدرس</b><i>اللي بتدوّر عليه</i>
                        </button>
                    </div>

                    <div className="mw-panel mw-reg-form is-blue">
                        <Field label={side === 'teach' ? 'المادة' : 'المادة اللي بتدوّر عليها'}>
                            <Chips options={['رياضيات', 'عربي', 'إنجليزي', 'علوم', 'فيزياء وكيمياء', 'دراسات']} value={subject} onChange={setSubject} />
                        </Field>
                        <Field label="المرحلة"><Chips options={['ابتدائي', 'إعدادي', 'ثانوي']} value={stage} onChange={setStage} /></Field>
                        <Field label={side === 'teach' ? 'المنطقة' : 'المنطقة اللي بتدوّر فيها'}>
                            <TextInput value={area} onChange={setArea} placeholder={side === 'teach' ? 'مثال: شارع ٦، عند المسجد' : 'مثال: الناصرية أو المدينة المنورة'} />
                        </Field>
                        {side === 'teach' ? (
                            <Field label="الحصة بكام" hint="اختياري"><TextInput value={price} onChange={setPrice} placeholder="مثال: ٨٠ جنيه / ساعة" /></Field>
                        ) : (
                            <Field label="تفاصيل زيادة" hint="اختياري"><TextInput value={note} onChange={setNote} placeholder="مثال: محتاج حصص بعد المغرب" multiline /></Field>
                        )}
                        <Field label="اسمك"><TextInput value={name} onChange={setName} placeholder="اسمك" /></Field>
                        <Field label="رقم الموبايل" hint={PHONE_HINT}><TextInput value={phone} onChange={setPhone} placeholder="01xxxxxxxxx" /></Field>
                        <Btn full icon="check" disabled={busy} onClick={once(send)}>{busy ? 'بنحفظ…' : 'سجّل'}</Btn>
                    </div>
                </>
            )}
        </div>
    );
}

const PROPERTY = ['شقة', 'محل', 'أرض', 'مكتب'];

/** تعديل إعلان السمسار: نفس خانات النشر، متعبّية من الإعلان، واللي بيحفظ هو صاحبه بس. */
function BrokerEditPanel({ ctx, row, onClose, onSaved }: { ctx: Ctx; row: RegRow; onClose: () => void; onSaved: () => void }) {
    const buy = row.kind === 'buy';
    const [name, setName] = useState(row.name || '');
    const [phone, setPhone] = useState(row.phone || '');
    const [kind, setKind] = useState(String(row.data.kind ?? 'شقة'));
    const [space, setSpace] = useState(String(row.data.space ?? ''));
    const [rooms, setRooms] = useState(String(row.data.rooms ?? ''));
    const [floor, setFloor] = useState(String(row.data.floor ?? ''));
    const [finish, setFinish] = useState(String(row.data.finish ?? ''));
    const [zone, setZone] = useState(String(row.data.zone ?? ''));
    const [price, setPrice] = useState(String(row.data.price ?? ''));
    const [note, setNote] = useState(String(row.data.note ?? ''));
    const [spaceFrom, setSpaceFrom] = useState(String(row.data.spaceFrom ?? ''));
    const [spaceTo, setSpaceTo] = useState(String(row.data.spaceTo ?? ''));
    const [roomsWanted, setRoomsWanted] = useState(String(row.data.rooms ?? '٣'));
    const [areas, setAreas] = useState(String(row.data.areas ?? ''));
    const [budgetFrom, setBudgetFrom] = useState(String(row.data.budgetFrom ?? ''));
    const [budgetTo, setBudgetTo] = useState(String(row.data.budgetTo ?? ''));
    const [payment, setPayment] = useState(String(row.data.payment ?? 'كاش'));
    const [stillOn, setStillOn] = useState(row.available !== false);
    const [busy, setBusy] = useState(false);

    const save = async () => {
        if (!phoneOk(phone)) { ctx.toast(PHONE_MISSING); return; }
        const data: Record<string, string> = buy
            ? { kind, spaceFrom: spaceFrom.trim(), spaceTo: spaceTo.trim(), rooms: roomsWanted, areas: areas.trim(), budgetFrom: budgetFrom.trim(), budgetTo: budgetTo.trim(), payment }
            : { kind, space: space.trim(), rooms: rooms.trim(), floor: floor.trim(), finish: finish.trim(), zone: zone.trim(), price: price.trim(), note: note.trim() };
        setBusy(true);
        const ok = await editMyRegistrationAd(row.id, name, phone, data, stillOn);
        setBusy(false);
        if (!ok) { ctx.toast('التعديل مااتحفظش، جرّب تاني'); return; }
        ctx.toast('التعديل اتحفظ');
        onSaved();
    };

    return (
        <div className="mw-panel mw-reg-form is-violet">
            <div className="mw-panel-head">
                <div>
                    <h3>تعديل إعلاني</h3>
                    <p>{buy ? 'اللي بتدوّر عليه' : 'اللي بتبيعه'} · التعديل ليك إنت بس</p>
                </div>
                <button type="button" className="mw-icon-btn" onClick={onClose} aria-label="إغلاق"><Icon name="close" size={18} /></button>
            </div>
            <Field label={buy ? 'بتدوّر على إيه' : 'بتبيع إيه'}><Chips options={PROPERTY} value={kind} onChange={setKind} /></Field>
            {buy ? (
                <>
                    <div className="mw-field-pair">
                        <Field label="المساحة من (متر)"><TextInput value={spaceFrom} onChange={setSpaceFrom} placeholder="100" /></Field>
                        <Field label="لحد (متر)"><TextInput value={spaceTo} onChange={setSpaceTo} placeholder="150" /></Field>
                    </div>
                    <Field label="الأوض المطلوبة"><Chips options={['٢', '٣', '٤ أو أكتر']} value={roomsWanted} onChange={setRoomsWanted} /></Field>
                    <Field label="مناطق تفضّلها" hint="اختياري"><TextInput value={areas} onChange={setAreas} placeholder="الناصرية، أو المدينة المنورة" /></Field>
                    <div className="mw-field-pair">
                        <Field label="الميزانية من"><TextInput value={budgetFrom} onChange={setBudgetFrom} placeholder="900 ألف" /></Field>
                        <Field label="لحد"><TextInput value={budgetTo} onChange={setBudgetTo} placeholder="1.3 مليون" /></Field>
                    </div>
                    <Field label="الدفع"><Chips options={['كاش', 'تقسيط', 'مش مهم']} value={payment} onChange={setPayment} /></Field>
                </>
            ) : (
                <>
                    <div className="mw-field-pair">
                        <Field label="المساحة (متر)"><TextInput value={space} onChange={setSpace} placeholder="120" /></Field>
                        <Field label="الأوض / الغرف"><TextInput value={rooms} onChange={setRooms} placeholder="3" /></Field>
                    </div>
                    <div className="mw-field-pair">
                        <Field label="الدور"><TextInput value={floor} onChange={setFloor} placeholder="التالت" /></Field>
                        <Field label="التشطيب"><TextInput value={finish} onChange={setFinish} placeholder="سوبر لوكس" /></Field>
                    </div>
                    <Field label="المنطقة والشارع"><TextInput value={zone} onChange={setZone} placeholder="الرابعة الناصرية، شارع ٦" /></Field>
                    <Field label="السعر المطلوب"><TextInput value={price} onChange={setPrice} placeholder="1.2 مليون جنيه" /></Field>
                    <Field label="تفاصيل زيادة" hint="اختياري"><TextInput value={note} onChange={setNote} placeholder="مثال: فيها جراج" multiline /></Field>
                </>
            )}
            <Field label="اسمك"><TextInput value={name} onChange={setName} placeholder="اسمك" /></Field>
            <Field label="رقم الموبايل" hint={PHONE_HINT}><TextInput value={phone} onChange={setPhone} placeholder="01xxxxxxxxx" /></Field>
            <label className="mw-consent">
                <input type="checkbox" checked={stillOn} onChange={(e) => setStillOn(e.target.checked)} />
                <span>الإعلان لسه معروض (شيل العلامة لو اتباع أو خلص)</span>
            </label>
            <Btn full icon="check" disabled={busy} onClick={() => { void save(); }}>{busy ? 'بنحفظ…' : 'احفظ التعديل'}</Btn>
        </div>
    );
}

/** السمسار: ببيع أو بشتري، وكل واحد فورم مختلف */
export function BrokerRegisterScreen({ ctx }: { ctx: Ctx }) {
    const [tab, setTab] = useState<'list' | 'form'>('list');
    // إعلاناتي: عشان كل واحد يشوف «إعلاني» على صفّه هو بس ويقدر يعدّله
    const [mine, setMine] = useState<RegRow[]>([]);
    const [editing, setEditing] = useState<RegRow | null>(null);
    const loadMine = async () => {
        const rows = await fetchMyRegistrations();
        setMine((rows ?? []).filter((row) => row.kind === 'sell' || row.kind === 'buy'));
    };
    useEffect(() => { void loadMine(); }, []);
    const mineIds = new Set(mine.map((row) => row.id));
    // بعد أي تعديل أو حذف بنعيد تحميل القايمة، عشان الصف ما يفضلش شايل بيانات قديمة
    const [refresh, setRefresh] = useState(0);
    const removeMine = async (row: PublicRow) => {
        const ok = await removeMyRegistrationAd(row.id);
        ctx.toast(ok ? 'الإعلان اتشال' : 'مش قادرين نشيله، جرّب تاني');
        if (ok) { void loadMine(); setRefresh((n) => n + 1); }
    };
    const [side, setSide] = useState<'sell' | 'buy'>('sell');
    const [done, setDone] = useState(false);
    const [busy, setBusy] = useState(false);
    const once = useOnce();

    // ببيع
    const [name, setName] = useState(ctx.state.profile.name || '');
    const [phone, setPhone] = useState('');
    const [kind, setKind] = useState('شقة');
    const [space, setSpace] = useState('');
    const [rooms, setRooms] = useState('');
    const [floor, setFloor] = useState('');
    const [finish, setFinish] = useState('');
    const [zone, setZone] = useState('');
    const [price, setPrice] = useState('');
    const [note, setNote] = useState('');
    // بشتري
    const [spaceFrom, setSpaceFrom] = useState('');
    const [spaceTo, setSpaceTo] = useState('');
    const [roomsWanted, setRoomsWanted] = useState('٣');
    const [areas, setAreas] = useState('');
    const [budgetFrom, setBudgetFrom] = useState('');
    const [budgetTo, setBudgetTo] = useState('');
    const [payment, setPayment] = useState('كاش');

    const send = async () => {
        if (!phoneOk(phone)) { ctx.toast(PHONE_MISSING); return; }
        setBusy(true);
        const data: Record<string, string> = side === 'sell'
            ? { kind, space: space.trim(), rooms: rooms.trim(), floor: floor.trim(), finish: finish.trim(), zone: zone.trim(), price: price.trim(), note: note.trim() }
            : { kind, spaceFrom: spaceFrom.trim(), spaceTo: spaceTo.trim(), rooms: roomsWanted, areas: areas.trim(), budgetFrom: budgetFrom.trim(), budgetTo: budgetTo.trim(), payment };
        const ok = await submitRegistration(side, name, phone, data);
        setBusy(false);
        if (!ok) { ctx.toast('البيانات مااتحفظتش، جرّب تاني'); return; }
        setDone(true);
        ctx.toast('اتسجلت، ووصلت لصاحب التطبيق');
    };

    return (
        <div className="mw-screen">
            <RegHead ctx={ctx} title="السمسار" sub="المعروض في منطقتنا، أو اعرض/اطلب إنت" />
            <SectionTabs tab={tab} onChange={setTab} tone="purple" />
            {tab === 'list' && editing ? (
                <BrokerEditPanel ctx={ctx} row={editing}
                    onClose={() => setEditing(null)}
                    onSaved={() => { setEditing(null); void loadMine(); setRefresh((n) => n + 1); }} />
            ) : tab === 'list' ? (
                <PublicList ctx={ctx} kinds={['sell', 'buy']} tone="purple" cta="تواصل"
                    mineIds={mineIds}
                    onEdit={(row) => { const full = mine.find((item) => item.id === row.id); if (full) setEditing(full); }}
                    onRemove={(row) => { void removeMine(row); }}
                    refreshKey={refresh} />
            ) : done ? <RegDone ctx={ctx} onAgain={() => { setDone(false); setZone(''); setPrice(''); setAreas(''); setBudgetFrom(''); setBudgetTo(''); setPhone(''); }} /> : (
                <>
                    <div className="mw-reg-side">
                        <button type="button" className={side === 'sell' ? 'mw-reg-side-btn is-on' : 'mw-reg-side-btn'} onClick={() => setSide('sell')}>
                            <b>ببيع</b><i>بيانات اللي بتبيعه</i>
                        </button>
                        <button type="button" className={side === 'buy' ? 'mw-reg-side-btn is-on' : 'mw-reg-side-btn'} onClick={() => setSide('buy')}>
                            <b>بشتري</b><i>اللي بتدوّر عليه</i>
                        </button>
                    </div>

                    <div className="mw-panel mw-reg-form is-violet">
                        {side === 'sell' ? (
                            <>
                                <Field label="بتبيع إيه"><Chips options={PROPERTY} value={kind} onChange={setKind} /></Field>
                                <div className="mw-field-pair">
                                    <Field label="المساحة (متر)"><TextInput value={space} onChange={setSpace} placeholder="120" /></Field>
                                    <Field label="الأوض / الغرف"><TextInput value={rooms} onChange={setRooms} placeholder="3" /></Field>
                                </div>
                                <div className="mw-field-pair">
                                    <Field label="الدور"><TextInput value={floor} onChange={setFloor} placeholder="التالت" /></Field>
                                    <Field label="التشطيب"><TextInput value={finish} onChange={setFinish} placeholder="سوبر لوكس" /></Field>
                                </div>
                                <Field label="المنطقة والشارع"><TextInput value={zone} onChange={setZone} placeholder="الرابعة الناصرية، شارع ٦" /></Field>
                                <Field label="السعر المطلوب"><TextInput value={price} onChange={setPrice} placeholder="1.2 مليون جنيه" /></Field>
                                <Field label="تفاصيل زيادة" hint="اختياري"><TextInput value={note} onChange={setNote} placeholder="مثال: فيها جراج" multiline /></Field>
                            </>
                        ) : (
                            <>
                                <Field label="بتدوّر على إيه"><Chips options={PROPERTY} value={kind} onChange={setKind} /></Field>
                                <div className="mw-field-pair">
                                    <Field label="المساحة من (متر)"><TextInput value={spaceFrom} onChange={setSpaceFrom} placeholder="100" /></Field>
                                    <Field label="لحد (متر)"><TextInput value={spaceTo} onChange={setSpaceTo} placeholder="150" /></Field>
                                </div>
                                <Field label="الأوض المطلوبة"><Chips options={['٢', '٣', '٤ أو أكتر']} value={roomsWanted} onChange={setRoomsWanted} /></Field>
                                <Field label="مناطق تفضّلها" hint="اختياري"><TextInput value={areas} onChange={setAreas} placeholder="الناصرية، أو المدينة المنورة" /></Field>
                                <div className="mw-field-pair">
                                    <Field label="الميزانية من"><TextInput value={budgetFrom} onChange={setBudgetFrom} placeholder="900 ألف" /></Field>
                                    <Field label="لحد"><TextInput value={budgetTo} onChange={setBudgetTo} placeholder="1.3 مليون" /></Field>
                                </div>
                                <Field label="الدفع"><Chips options={['كاش', 'تقسيط', 'مش مهم']} value={payment} onChange={setPayment} /></Field>
                            </>
                        )}
                        <Field label="اسمك"><TextInput value={name} onChange={setName} placeholder="اسمك" /></Field>
                        <Field label="رقم الموبايل" hint={PHONE_HINT}><TextInput value={phone} onChange={setPhone} placeholder="01xxxxxxxxx" /></Field>
                        <Btn full icon="check" disabled={busy} onClick={once(send)}>{busy ? 'بنحفظ…' : 'سجّل'}</Btn>
                    </div>
                </>
            )}
        </div>
    );
}

// ---------- القايمة عند صاحب التطبيق بس ----------

const SUMMARY: Record<RegKind, (row: RegRow) => string> = {
    driver: (row) => [row.data.vehicle, row.data.area, row.data.hours, row.data.note].filter(Boolean).join(' · '),
    teacher: (row) => [row.data.subject, row.data.stage, row.data.area, row.data.price].filter(Boolean).join(' · '),
    seek: (row) => [row.data.subject, row.data.stage, row.data.area, row.data.note].filter(Boolean).join(' · '),
    sell: (row) => [row.data.kind, row.data.space ? `${row.data.space} متر` : '', row.data.rooms ? `${row.data.rooms} أوض` : '', row.data.floor, row.data.finish, row.data.price].filter(Boolean).join(' · '),
    buy: (row) => [row.data.kind, row.data.spaceFrom || row.data.spaceTo ? `${row.data.spaceFrom || '?'}–${row.data.spaceTo || '?'} متر` : '', row.data.rooms ? `${row.data.rooms} أوض` : '', row.data.budgetFrom || row.data.budgetTo ? `ميزانية ${row.data.budgetFrom || '?'} – ${row.data.budgetTo || '?'}` : '', row.data.payment].filter(Boolean).join(' · '),
    craft: (row) => [row.data.trade, row.data.area, row.data.hours, row.data.note].filter(Boolean).join(' · '),
};

const SECOND: Record<RegKind, (row: RegRow) => string> = {
    driver: () => '',
    teacher: () => '',
    seek: () => '',
    sell: (row) => String(row.data.zone ?? ''),
    buy: (row) => String(row.data.areas ?? ''),
    craft: () => '',
};

function RegRowView({ row, kind, onChat, unseen }: { row: RegRow; kind: RegKind; onChat?: () => void; unseen?: number }) {
    const phone = row.phone.replace(/[^0-9+]/g, '');
    return (
        <div className="mw-reg-row">
            <span className="mw-reg-av">{(row.name || '؟').trim().slice(0, 1)}</span>
            <span className="mw-reg-info">
                <b>{row.name}</b>
                <span>{SUMMARY[kind](row) || 'بدون تفاصيل'}</span>
                {SECOND[kind](row) ? <span>{SECOND[kind](row)}</span> : null}
                <span className="mw-reg-phone">{row.phone}</span>
            </span>
            <span className="mw-reg-actions">
                <a className="mw-reg-call" href={`tel:${phone}`}>اتصل</a>
                {onChat ? (
                    <button type="button" className="mw-reg-call is-edit" onClick={onChat}>
                        رسالة{unseen ? <span className="mw-chat-dot" /> : null}
                    </button>
                ) : null}
            </span>
        </div>
    );
}

export function OwnerRegsScreen({ ctx }: { ctx: Ctx }) {
    const [tab, setTab] = useState<'driver' | 'teacher' | 'broker' | 'craft'>('driver');
    const [side, setSide] = useState<'sell' | 'buy'>('sell');
    const [teacherSide, setTeacherSide] = useState<'teach' | 'seek'>('teach');
    const [rows, setRows] = useState<Record<RegKind, RegRow[]>>({ driver: [], teacher: [], seek: [], sell: [], buy: [], craft: [] });
    const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
    // «رسالة»: خيط خاص مع كل شخص، وعلامة حمرا على اللي لسه مااتقريش
    const [chatPerson, setChatPerson] = useState<string | null>(null);
    const [unseenBy, setUnseenBy] = useState<Record<string, number>>({});

    const loadChats = async () => {
        const threads = await fetchOwnerRegChats();
        if (!threads) return;
        const map: Record<string, number> = {};
        threads.forEach((thread) => { if (thread.unseen) map[thread.person] = thread.unseen; });
        setUnseenBy(map);
    };

    useEffect(() => { void loadChats(); }, []);

    useEffect(() => {
        let alive = true;
        setState('loading');
        void (async () => {
            const [driver, teacher, seek, sell, buy, craft] = await Promise.all([
                fetchRegistrations('driver'), fetchRegistrations('teacher'), fetchRegistrations('seek'),
                fetchRegistrations('sell'), fetchRegistrations('buy'), fetchCraftOwnerList(),
            ]);
            if (!alive) return;
            if (driver === null || teacher === null || seek === null || sell === null || buy === null || craft === null) { setState('failed'); return; }
            setRows({ driver, teacher, seek, sell, buy, craft });
            setState('ready');
        })();
        return () => { alive = false; };
    }, []);

    const kind: RegKind = tab === 'craft' ? 'craft' : tab === 'broker' ? side : tab === 'teacher' ? (teacherSide === 'teach' ? 'teacher' : 'seek') : 'driver';
    const list = rows[kind];
    const counts = { driver: rows.driver.length, teacher: rows.teacher.length + rows.seek.length, broker: rows.sell.length + rows.buy.length, craft: rows.craft.length };

    return (
        <div className="mw-screen">
            <RegHead ctx={ctx} title="التسجيلات" sub="بيبان لك إنت بس — أرقام الناس وبياناتها" />

            <div className="mw-reg-tabs">
                <button type="button" className={tab === 'driver' ? 'mw-reg-tab is-green is-on' : 'mw-reg-tab is-green'} onClick={() => setTab('driver')}>
                    سواقين الدليفري <span>{counts.driver}</span>
                </button>
                <button type="button" className={tab === 'teacher' ? 'mw-reg-tab is-blue is-on' : 'mw-reg-tab is-blue'} onClick={() => setTab('teacher')}>
                    مدرسين <span>{counts.teacher}</span>
                </button>
                <button type="button" className={tab === 'broker' ? 'mw-reg-tab is-violet is-on' : 'mw-reg-tab is-violet'} onClick={() => setTab('broker')}>
                    السمسار <span>{counts.broker}</span>
                </button>
                <button type="button" className={tab === 'craft' ? 'mw-reg-tab is-amber is-on' : 'mw-reg-tab is-amber'} onClick={() => setTab('craft')}>
                    الصنايعية <span>{counts.craft}</span>
                </button>
            </div>

            {tab === 'teacher' ? (
                <div className="mw-reg-subtabs is-blue">
                    <button type="button" className={teacherSide === 'teach' ? 'mw-reg-subtab is-on' : 'mw-reg-subtab'} onClick={() => setTeacherSide('teach')}>اللي بيدرّس {rows.teacher.length}</button>
                    <button type="button" className={teacherSide === 'seek' ? 'mw-reg-subtab is-on' : 'mw-reg-subtab'} onClick={() => setTeacherSide('seek')}>اللي بيدوّر {rows.seek.length}</button>
                </div>
            ) : null}

            {tab === 'broker' ? (
                <div className="mw-reg-subtabs">
                    <button type="button" className={side === 'sell' ? 'mw-reg-subtab is-on' : 'mw-reg-subtab'} onClick={() => setSide('sell')}>ببيع {rows.sell.length}</button>
                    <button type="button" className={side === 'buy' ? 'mw-reg-subtab is-on' : 'mw-reg-subtab'} onClick={() => setSide('buy')}>بشتري {rows.buy.length}</button>
                </div>
            ) : null}

            {state === 'loading' ? <p className="mw-note">بنحمّل…</p> : null}
            {state === 'failed' ? <p className="mw-note">مش قادرين نقرا التسجيلات دلوقتي. جرّب تفتح الشاشة تاني.</p> : null}
            {state === 'ready' && !list.length ? <p className="mw-note">مفيش تسجيلات هنا لسه.</p> : null}
            {state === 'ready' && list.length ? (
                <div className="mw-panel mw-reg-list">
                    {list.map((row) => (
                        <RegRowView key={row.id} row={row} kind={kind} unseen={row.person ? unseenBy[row.person] : 0}
                            onChat={row.person ? () => setChatPerson(row.person as string) : undefined} />
                    ))}
                </div>
            ) : null}
            {chatPerson ? (
                <RegChatPanel ctx={ctx} person={chatPerson} onClose={() => { setChatPerson(null); void loadChats(); }} />
            ) : null}
        </div>
    );
}


// ---------- «تسجيلي»: كل واحد يشوف تسجيله هو بس ----------

const KIND_LABEL: Record<RegKind, string> = {
    driver: 'سواق دليفري',
    teacher: 'مدرس',
    seek: 'بدور على مدرس',
    sell: 'سمسار · ببيع',
    buy: 'سمسار · بشتري',
    craft: 'صانيعي',
};

export function MyRegsScreen({ ctx }: { ctx: Ctx }) {
    const [rows, setRows] = useState<RegRow[] | null>(null);
    const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
    const [editing, setEditing] = useState<string | null>(null);
    const [name, setName] = useState('');
    const [phone, setPhone] = useState('');
    const [busy, setBusy] = useState(false);
    const [chat, setChat] = useState(false);
    const [unseen, setUnseen] = useState(0);
    const once = useOnce();

    const load = async () => {
        const list = await fetchMyRegistrations();
        if (list === null) { setState('failed'); return; }
        setRows(list);
        setState('ready');
    };

    useEffect(() => {
        void load();
        void (async () => setUnseen(await fetchRegChatBadge()))();
        /* eslint-disable-next-line react-hooks/exhaustive-deps */
    }, []);

    const startEdit = (row: RegRow) => {
        setEditing(row.id);
        setName(row.name);
        setPhone(row.phone);
    };

    const toggleAvailable = async (row: RegRow) => {
        const next = row.available === false;
        setBusy(true);
        const ok = row.kind === 'craft' ? await setCraftAvailable(next) : await setDriverAvailable(next);
        setBusy(false);
        if (!ok) { ctx.toast('الحالة مااتحفظتش، جرّب تاني'); return; }
        setRows((current) => (current ?? []).map((item) => (item.id === row.id ? { ...item, available: next } : item)));
        ctx.toast(next ? 'بقيت متاح — الناس هتشوفك' : 'بقيت مش متاح — الناس مش هتشوف زرار «اطلبني»');
    };

    const save = async (id: string) => {
        if (!phoneOk(phone)) { ctx.toast(PHONE_MISSING); return; }
        setBusy(true);
        const ok = await updateMyRegistration(id, name, phone);
        setBusy(false);
        if (!ok) { ctx.toast('التعديل مااتحفظش، جرّب تاني'); return; }
        setEditing(null);
        ctx.toast('اتحفظ التعديل');
        void load();
    };

    return (
        <div className="mw-screen">
            <RegHead ctx={ctx} title="تسجيلي" sub="اللي سجلته إنت — يبان لك إنت بس" />
            <button type="button" className="mw-chat-open" onClick={() => setChat(true)}>
                <Icon name="chat" size={16} />
                <b>رسالة لصاحب التطبيق</b>
                {unseen ? <span className="mw-chat-dot" /> : null}
                <span className="mw-flip"><Icon name="chevron" size={14} /></span>
            </button>
            {chat ? <RegChatPanel ctx={ctx} onClose={() => { setChat(false); void (async () => setUnseen(await fetchRegChatBadge()))(); }} /> : null}
            {state === 'loading' ? <p className="mw-note">بنحمّل…</p> : null}
            {state === 'failed' ? <p className="mw-note">مش قادرين نقرا تسجيلك دلوقتي. جرّب تفتح الشاشة تاني.</p> : null}
            {state === 'ready' && rows && !rows.length ? (
                <p className="mw-note">لسه مسجلتش حاجة. سجّل من الشريط اللي فوق في الرئيسية، وهتلاقي تسجيلك هنا.</p>
            ) : null}
            {state === 'ready' && rows && rows.length ? (
                <div className="mw-panel mw-reg-list">
                    {rows.map((row) => {
                        const kind = row.kind as RegKind;
                        const open = editing === row.id;
                        return (
                            <div key={row.id} className="mw-reg-row is-mine">
                                <span className="mw-reg-av">{(row.name || '؟').trim().slice(0, 1)}</span>
                                <span className="mw-reg-info">
                                    <b>{KIND_LABEL[kind] ?? 'تسجيل'}</b>
                                    <span>{SUMMARY[kind](row) || 'بدون تفاصيل'}</span>
                                    <span className="mw-reg-phone">{row.name} · {row.phone}</span>
                                    {open ? (
                                        <span className="mw-reg-edit">
                                            <TextInput value={name} onChange={setName} placeholder="الاسم" />
                                            <TextInput value={phone} onChange={setPhone} placeholder="رقم الموبايل — مطلوب" />
                                            <Btn full small icon="check" disabled={busy} onClick={once(() => { void save(row.id); })}>حفظ التعديل</Btn>
                                        </span>
                                    ) : null}
                                </span>
                                {open ? null : (
                                    <span className="mw-reg-actions">
                                        {kind === 'driver' || kind === 'craft' ? (
                                            <button type="button" className={row.available === false ? 'mw-reg-call is-off' : 'mw-reg-call is-on'}
                                                onClick={once(() => { void toggleAvailable(row); })}>
                                                {row.available === false ? 'علّمني مش متاح' : 'متاح ✓'}
                                            </button>
                                        ) : null}
                                        <button type="button" className="mw-reg-call is-edit" onClick={() => startEdit(row)}>تعديل</button>
                                    </span>
                                )}
                            </div>
                        );
                    })}
                </div>
            ) : null}
            <p className="mw-note mw-fine">اللي بيسجل بيشوف تسجيله هو بس. مفيش حد تاني بيشوف أرقامك أو بياناتك — صاحب التطبيق هو اللي بيوصّل الناس ببعض.</p>
        </div>
    );
}


/**
 * «درشة الطلب»: خيط خاص لكل طلب بين صاحب التطبيق واللي بعته.
 * صاحب التطبيق بيفتحها من صف الطلب في صندوق الطلبات، واللي بعت بيفتحها من «رسائلي».
 */
export function AskChatPanel({ ctx, requestId, who, onClose }: { ctx: Ctx; requestId: string; who: string; onClose: () => void }) {
    const [list, setList] = useState<AskChatMessage[] | null>(null);
    const [requestBody, setRequestBody] = useState('');
    const [draft, setDraft] = useState('');
    const [busy, setBusy] = useState(false);
    const once = useOnce();
    const boxRef = useStickToBottom<HTMLDivElement>(list?.length ?? 0);

    const load = async () => {
        const data = await fetchAskThread(requestId);
        if (!data) { setList([]); return; }
        setList(data.messages);
        setRequestBody(data.request?.body ?? '');
    };

    useEffect(() => {
        void load().catch(() => undefined);
        // بـولينج خفيف كل ٦ ثواني: الرسايل الجديدة تيجي لوحدها والشات مفتوح
        const timer = window.setInterval(() => { void load().catch(() => undefined); }, 6000);
        return () => window.clearInterval(timer);
        /* eslint-disable-next-line react-hooks/exhaustive-deps */
    }, []);

    const send = async () => {
        const text = draft.trim();
        if (!text || busy) return;
        setBusy(true);
        const ok = await sendAskMessage(requestId, text);
        setBusy(false);
        if (!ok) { ctx.toast('الرسالة مااتبعتتش، جرّب تاني'); return; }
        setDraft('');
        await load();
    };

    return (
        <Panel title={`درشة · ${who}`} subtitle="بينك وبين اللي بعت الطلب — محدش تاني بيشوفها" onClose={onClose}>
            {requestBody ? <p className="mw-note mw-fine">الطلب: {requestBody}</p> : null}
            {list === null ? <p className="mw-note">بنحمّل…</p> : null}
            {list && !list.length ? <p className="mw-note mw-fine">لسه مفيش رسايل. اكتب الأول وهتوصله هنا.</p> : null}
            {list && list.length ? (
                <div className="mw-support-list" ref={boxRef}>
                    {list.map((item) => (
                        <div key={item.id} className={item.mine ? 'mw-support-msg is-mine' : 'mw-support-msg is-support'}>
                            <b>{item.mine ? 'أنت' : who}</b>
                            <p>{item.body}</p>
                            <span>{new Date(item.at).toLocaleString('ar-EG', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                        </div>
                    ))}
                </div>
            ) : null}
            <Field label="رسالتك">
                <TextInput value={draft} onChange={setDraft} placeholder="اكتب رسالتك" multiline />
            </Field>
            <Btn full small icon="send" disabled={busy || !draft.trim()} onClick={once(() => { void send(); })}>
                {busy ? 'بنبعت…' : 'ابعت'}
            </Btn>
        </Panel>
    );
}

/** درشة الطلب بين الطرفين: اللي بعت الطلب وصاحب الإعلان — بيكتب فيها صاحبها بس. */
function DmChatPanel({ ctx, dm, onClose }: { ctx: Ctx; dm: string; onClose: () => void }) {
    const [list, setList] = useState<{ id: string; body: string; at: string; mine: boolean }[] | null>(null);
    const [peer, setPeer] = useState('');
    const [draft, setDraft] = useState('');
    const [busy, setBusy] = useState(false);
    const boxRef = useStickToBottom<HTMLDivElement>(list?.length ?? 0, list === null);
    const once = useOnce();

    const load = async () => {
        const data = await fetchDmThread(dm);
        if (!data) { setList([]); return; }
        setPeer(data.peer ?? 'صاحب الإعلان');
        setList(data.messages);
    };

    useEffect(() => {
        void load().catch(() => undefined);
        // بـولينج خفيف كل ٦ ثواني: الرسايل الجديدة تيجي لوحدها والشات مفتوح
        const timer = window.setInterval(() => { void load().catch(() => undefined); }, 6000);
        return () => window.clearInterval(timer);
        /* eslint-disable-next-line react-hooks/exhaustive-deps */
    }, []);

    const send = async () => {
        const text = draft.trim();
        if (!text || busy) return;
        setBusy(true);
        const ok = await sendDmMessage(dm, text);
        setBusy(false);
        if (!ok) { ctx.toast('الرسالة مااتبعتتش، جرّب تاني'); return; }
        setDraft('');
        await load();
    };

    return (
        <Panel title={`درشة · ${peer || 'صاحب الإعلان'}`} subtitle="بينك وبين صاحب الإعلان — محدش تاني بيشوفها" onClose={onClose}>
            {list === null ? <p className="mw-note">بنحمّل…</p> : null}
            {list && !list.length ? <p className="mw-note mw-fine">لسه مفيش رسايل. اكتب الأول وهتوصله هنا.</p> : null}
            {list && list.length ? (
                <div className="mw-support-list" ref={boxRef}>
                    {list.map((item) => (
                        <div key={item.id} className={item.mine ? 'mw-support-msg is-mine' : 'mw-support-msg is-support'}>
                            <b>{item.mine ? 'أنت' : (peer || 'صاحب الإعلان')}</b>
                            <p>{item.body}</p>
                            <span>{new Date(item.at).toLocaleString('ar-EG', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                        </div>
                    ))}
                </div>
            ) : null}
            <Field label="رسالتك">
                <TextInput value={draft} onChange={setDraft} placeholder="اكتب رسالتك" multiline />
            </Field>
            <Btn full small icon="send" disabled={busy || !draft.trim()} onClick={once(() => { void send(); })}>
                {busy ? 'بنبعت…' : 'ابعت'}
            </Btn>
        </Panel>
    );
}

/** صاحب التطبيق بيقرا محادثة الطلب بين الطرفين — من غير ما يكتب فيها. */
function PairThreadPanel({ ctx, dm, who, onClose }: { ctx: Ctx; dm: string; who: string; onClose: () => void }) {
    const [list, setList] = useState<OwnerChatMsg[] | null>(null);
    const boxRef = useStickToBottom<HTMLDivElement>(list?.length ?? 0, list === null);

    const load = async () => {
        try { setList(await fetchOwnerThread('dm', dm)); } catch { setList([]); }
    };

    useEffect(() => {
        void load().catch(() => undefined);
        // بـولينج خفيف كل ٦ ثواني: الرسايل الجديدة تيجي لوحدها والشات مفتوح
        const timer = window.setInterval(() => { void load().catch(() => undefined); }, 6000);
        return () => window.clearInterval(timer);
        /* eslint-disable-next-line react-hooks/exhaustive-deps */
    }, []);

    const remove = async (id: string) => {
        try {
            await deleteOwnerMessage('dm', id);
            await load();
            ctx.toast('الرسالة اتمسحت');
        } catch { ctx.toast('مش قادرين نمسح الرسالة، جرّب تاني'); }
    };

    return (
        <Panel title={`درشة · ${who}`} subtitle="إنت شايف المحادثة دي كصاحب التطبيق — تقرا وتمسح، مش بترد" onClose={onClose}>
            {list === null ? <p className="mw-note">بنحمّل…</p> : null}
            {list && !list.length ? <p className="mw-note mw-fine">لسه مفيش رسايل بينهم.</p> : null}
            {list && list.length ? (
                <div className="mw-support-list" ref={boxRef}>
                    {list.map((item) => (
                        <div key={item.id} className="mw-support-msg is-support">
                            <b>{item.name}</b>
                            <p>{item.body}</p>
                            <span>{item.when}</span>
                            <MsgDelete onDelete={() => { void remove(item.id); }} />
                        </div>
                    ))}
                </div>
            ) : null}
        </Panel>
    );
}

/** «رسائلي»: الطلبات اللي بعتها، وكل واحد منها له درشة مع صاحب التطبيق. */
export function MyAsksScreen({ ctx }: { ctx: Ctx }) {
    const [rows, setRows] = useState<MyAsk[] | null>(null);
    const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
    const [chatFor, setChatFor] = useState<MyAsk | null>(null);

    const load = async () => {
        const list = await fetchMyAsks();
        if (list === null) { setState('failed'); return; }
        setRows(list);
        setState('ready');
    };

    useEffect(() => { void load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

    return (
        <div className="mw-screen">
            <RegHead ctx={ctx} title="رسائلي" sub="الطلبات اللي بعتها، والدرشة مع صاحب التطبيق في كل واحد" />
            {state === 'loading' ? <p className="mw-note">بنحمّل…</p> : null}
            {state === 'failed' ? <p className="mw-note">مش قادرين نقرا رسايلك دلوقتي. جرّب تفتح الشاشة تاني.</p> : null}
            {state === 'ready' && rows && !rows.length ? (
                <p className="mw-note">لسه مفيش طلبات. لما تبعت طلب من أي قسم، هتلاقيه هنا مع الرد.</p>
            ) : null}
            {state === 'ready' && rows && rows.length ? (
                <div className="mw-panel mw-reg-list">
                    {rows.map((row) => (
                        <div key={row.id} className="mw-reg-row is-mine">
                            <span className="mw-reg-info">
                                <b>{row.body}</b>
                                {row.last ? <span>{row.last}</span> : null}
                                <span className="mw-reg-phone">{new Date(row.at).toLocaleString('ar-EG', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                            </span>
                            <span className="mw-reg-actions">
                                <button type="button" className="mw-reg-call is-edit" onClick={() => setChatFor(row)}>
                                    درشة{row.dm || row.unseen ? <span className="mw-chat-dot" /> : null}
                                </button>
                            </span>
                        </div>
                    ))}
                </div>
            ) : null}
            {chatFor ? (
                chatFor.dm
                    ? <DmChatPanel ctx={ctx} dm={chatFor.dm} onClose={() => { setChatFor(null); void load(); }} />
                    : <AskChatPanel ctx={ctx} requestId={chatFor.id} who="صاحب التطبيق" onClose={() => { setChatFor(null); void load(); }} />
            ) : null}
            <p className="mw-note mw-fine">الدرشة بتروح لصاحب الإعلان نفسه — ومش بتظهر لأي حد تاني.</p>
        </div>
    );
}

// ---------- عرض عام: السواقين / السماسرة / المدرسين — من غير أرقام ----------

type Tone = 'green' | 'purple' | 'blue' | 'amber';

export function SectionTabs({ tab, onChange, tone }: { tab: 'list' | 'form'; onChange: (next: 'list' | 'form') => void; tone: Tone }) {
    return (
        <div className={`mw-sec-tabs is-${tone}`}>
            <button type="button" className={tab === 'list' ? 'mw-sec-tab is-on' : 'mw-sec-tab'} onClick={() => onChange('list')}>الموجود</button>
            <button type="button" className={tab === 'form' ? 'mw-sec-tab is-on' : 'mw-sec-tab'} onClick={() => onChange('form')}>التسجيل</button>
        </div>
    );
}

export function PublicList({ ctx, kinds, tone, cta, mineIds, onEdit, onRemove, refreshKey }: {
    ctx: Ctx; kinds: RegKind[]; tone: Tone; cta: string;
    /** بيتغيّر بعد أي تعديل أو حذف، عشان القايمة تجيب البيانات الجديدة بدل ما تفضل قديمة */
    refreshKey?: number;
    /** إعلانات الشخص ده نفسه — بيتعرف عليها من reg_mine، والسيرفر بيرفض أي تعديل على غيرها */
    mineIds?: Set<string>;
    onEdit?: (row: PublicRow) => void;
    onRemove?: (row: PublicRow) => void;
}) {
    const [rows, setRows] = useState<PublicRow[] | null>(null);
    const [asking, setAsking] = useState<string | null>(null);
    const [text, setText] = useState('');
    const [busy, setBusy] = useState(false);
    const [sentTo, setSentTo] = useState<string | null>(null);
    const [support, setSupport] = useState(false);
    // «شيله» بيسأل مرة قبل الحذف — مفيش رجوع بعدها
    const [removing, setRemoving] = useState<string | null>(null);
    const once = useOnce();

    useEffect(() => {
        let alive = true;
        void (async () => {
            const list = await fetchPublicRows();
            if (!alive) return;
            setRows(list === null ? null : list.filter((row) => kinds.includes(row.kind)));
        })();
        return () => { alive = false; };
    }, [refreshKey]);

    const ask = async (row: PublicRow) => {
        setBusy(true);
        const result = await sendRegistrationAsk(row.id, text);
        setBusy(false);
        if (result === 'self') { ctx.toast('ده إعلانك إنت — مش ممكن تبعت طلب على إعلانك'); return; }
        if (result !== 'ok') { ctx.toast('الرسالة مااتبعتتش، جرّب تاني'); return; }
        setSentTo(row.id);
        setText('');
        setAsking(null);
        ctx.toast('رسالتك وصلت لصاحب التطبيق');
    };

    if (rows === null) return <p className="mw-note">بنحمّل…</p>;
    if (!rows.length) return <p className="mw-note">لسه مفيش حد سجل هنا. سجّل نفسك من تاب «التسجيل».</p>;

    return (
        <div className="mw-panel mw-reg-list">
            {rows.map((row) => (
                <div key={row.id} className="mw-driver-row">
                    <span className={`mw-reg-av${tone === 'purple' ? ' is-violet' : tone === 'blue' ? ' is-blue' : ''}`}>{(row.name || '؟').trim().slice(0, 1)}</span>
                    <span className="mw-reg-info">
                        <b>
                            {row.name}
                            {row.kind === 'driver' ? <span className={row.available ? 'mw-drv-badge is-on' : 'mw-drv-badge'}>{row.available ? 'متاح' : 'مش متاح'}</span> : null}
                        </b>
                        <SeenCount section={row.kind === 'craft' ? 'craft' : row.kind === 'driver' ? 'driver' : row.kind === 'sell' || row.kind === 'buy' ? 'broker' : 'teacher'} kind="reg" id={row.id} name={row.name} />
                        <PersonRating ctx={ctx} id={row.id} name={row.name} average={row.rating_avg ?? 0} count={row.rating_count ?? 0} contacts={row.contacts ?? 0} />
                        <span>{SUMMARY[row.kind](row as unknown as RegRow) || 'بدون تفاصيل'}</span>
                        {SECOND[row.kind](row as unknown as RegRow) ? <span>{SECOND[row.kind](row as unknown as RegRow)}</span> : null}
                        {row.kind === 'driver' && row.phone ? <span className="mw-reg-phone">{row.phone}</span> : null}
                    </span>
                    <span className="mw-reg-row-btns">
                        {mineIds?.has(row.id) ? (
                            <>
                                <span className="mw-reg-mine">إعلاني</span>
                                {onEdit ? (
                                    <button type="button" className="mw-reg-call is-edit" onClick={() => onEdit(row)}>تعديل</button>
                                ) : null}
                                {onRemove ? (
                                    removing === row.id ? (
                                        <button type="button" className="mw-reg-call is-remove" onClick={() => { setRemoving(null); onRemove(row); }}>أيوة شيله</button>
                                    ) : (
                                        <button type="button" className="mw-reg-call is-remove-soft" onClick={() => setRemoving(row.id)}>شيله</button>
                                    )
                                ) : null}
                            </>
                        ) : null}
                        {row.kind === 'driver' && row.phone ? (
                            <a className="mw-reg-call is-call" href={`tel:${row.phone.replace(/[^0-9+]/g, '')}`}
                                onClick={() => { tap('driver', 'reg', row.id, 'call', row.name); }}>اتصل</a>
                        ) : null}
                        {mineIds?.has(row.id) ? null : cta === 'تواصل' ? (
                            <button type="button" className={`mw-reg-call is-${tone === 'purple' ? 'contact' : 'contact-blue'}`}
                                onClick={() => { tap('broker', 'reg', row.id, 'contact', row.name); if (row.kind === 'sell' || row.kind === 'buy') logContactTap(row.kind, 'سمسار', { title: row.name, details: [SUMMARY[row.kind](row as unknown as RegRow), SECOND[row.kind](row as unknown as RegRow)].filter(Boolean).join(' — '), price: String(row.data.price ?? ''), poster: row.name }); setSupport(true); }}>تواصل معي</button>
                        ) : row.kind === 'driver' && !row.available ? null : (
                            <button type="button" className={`mw-reg-call is-${tone === 'purple' ? 'contact' : tone === 'blue' ? 'contact-blue' : 'ask'}${row.kind === 'driver' && row.phone ? ' is-soft' : ''}`}
                                onClick={() => {
                                    tap(row.kind === 'craft' ? 'craft' : row.kind === 'driver' ? 'driver' : row.kind === 'sell' || row.kind === 'buy' ? 'broker' : 'teacher',
                                        'reg', row.id, cta === 'تواصل' ? 'contact' : 'ask', row.name);
                                    setAsking(asking === row.id ? null : row.id); setSentTo(null); setText('');
                                }}>{cta}</button>
                        )}
                    </span>
                    {asking === row.id ? (
                        <div className={`mw-ask-box${tone === 'purple' ? ' is-violet' : tone === 'blue' ? ' is-blue' : ''}`}>
                            <Field label="اكتب اللي إنت عايزه" hint="رسالتك تروح لصاحب التطبيق الأول، وهو اللي يوصّلك بالطرف التاني.">
                                <TextInput value={text} onChange={setText} placeholder="مثال: عايز أعرف تفاصيل أكتر" multiline />
                            </Field>
                            <Btn full small icon="send" disabled={busy || !text.trim()} onClick={once(() => { void ask(row); })}>
                                {busy ? 'بنبعت…' : 'ابعت الرسالة'}
                            </Btn>
                            <a className="mw-ask-tg" href={telegramLink()} target="_blank" rel="noreferrer">
                                <Icon name="send" size={14} /> أو كلّمنا على تليجرام
                            </a>
                        </div>
                    ) : null}
                    {sentTo === row.id ? <p className="mw-note mw-fine">رسالتك وصلت. صاحب التطبيق هيتواصل معاك.</p> : null}
                </div>
            ))}
            <p className="mw-note mw-fine">{kinds.includes('driver') ? 'أرقام السواقين ظاهرة، وأي حد يقدر يكلم السواق على طول.' : 'أرقام الموبايل مش ظاهرة هنا. صاحب التطبيق هو اللي يوصّل الناس ببعض.'}</p>
            {support ? <SupportPanel ctx={ctx} onClose={() => setSupport(false)} note="في السمسار بيتم أخذ نسبة صغيرة (مبلغ رمزي) لدعم الجروب مقابل السمسرة." /> : null}
        </div>
    );
}

// ---------- صندوق طلبات السواقين عند صاحب التطبيق ----------

/** تاج القسم: من كل قسم لونه، عشان تعرف الطلب جاي منين من أول نظرة. */
const SECTION_TAGS: Record<string, { label: string; tone: string }> = {
    market: { label: 'مستعمل', tone: 'is-amber' },
    driver: { label: 'سواقين', tone: 'is-green' },
    teacher: { label: 'مدرسين', tone: 'is-blue' },
    seek: { label: 'مدرسين', tone: 'is-blue' },
    sell: { label: 'سمسار', tone: 'is-violet' },
    buy: { label: 'سمسار', tone: 'is-violet' },
    craft: { label: 'صنايعية', tone: 'is-amber' },
};
function sectionTag(kind?: string) {
    return SECTION_TAGS[kind ?? ''] ?? { label: 'إعلانات', tone: 'is-amber' };
}

export function DriverInboxScreen({ ctx }: { ctx: Ctx }) {
    const [rows, setRows] = useState<DriverAsk[] | null>(null);
    const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
    const [chatFor, setChatFor] = useState<{ id: string; name: string } | null>(null);
    const [pairFor, setPairFor] = useState<{ dm: string; who: string } | null>(null);
    const [unseen, setUnseen] = useState<Record<string, number>>({});

    const loadUnseen = async () => { setUnseen(await fetchAskUnseen()); };

    useEffect(() => {
        let alive = true;
        void (async () => {
            const list = await fetchDriverInbox();
            if (!alive) return;
            if (list === null) { setState('failed'); return; }
            setRows(list);
            setState('ready');
            void markDriverInboxSeen();
            void loadUnseen();
        })();
        return () => { alive = false; };
    }, []);

    return (
        <div className="mw-screen">
            <RegHead ctx={ctx} title="صندوق الطلبات" sub="كل اللي الناس بعتته من السواقين والسماسرة والمدرسين — بيبان لك إنت بس" />
            {state === 'loading' ? <p className="mw-note">بنحمّل…</p> : null}
            {state === 'failed' ? <p className="mw-note">مش قادرين نقرا الطلبات دلوقتي.</p> : null}
            {state === 'ready' && rows && !rows.length ? <p className="mw-note">مفيش طلبات لسه.</p> : null}
            {state === 'ready' && rows && rows.length ? (
                <div className="mw-panel mw-reg-list">
                    {rows.map((row) => (
                        <div key={row.id} className="mw-reg-row is-mine">
                            <span className="mw-reg-av">{(row.from_name || '؟').trim().slice(0, 1)}</span>
                            <span className="mw-reg-info">
                                <span className={`mw-reg-tag ${sectionTag(row.kind).tone}`}>{sectionTag(row.kind).label}</span>
                                <b>{row.from_name} · {row.kind === 'market' ? `على إعلان ${row.driver}`
                                    : row.kind === 'sell' ? `على إعلان ${row.driver}`
                                    : row.kind === 'buy' ? `على طلب شراء ${row.driver}`
                                    : row.kind === 'teacher' ? `للمدرس ${row.driver}`
                                    : row.kind === 'seek' ? `على طلب مدرس ${row.driver}`
                                    : `للسواق ${row.driver}`}</b>
                                <span>{row.body}</span>
                                <span className="mw-reg-phone">{new Date(row.created_at).toLocaleString('ar-EG', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })}</span>
                            </span>
                            <span className="mw-reg-actions">
                                <button type="button" className="mw-reg-call is-edit"
                                    onClick={() => {
                                        if (row.dm) setPairFor({ dm: row.dm, who: `${row.from_name || 'مجهول'} ↔ ${row.driver || 'مجهول'}` });
                                        else setChatFor({ id: row.id, name: row.from_name || 'اللي بعت' });
                                    }}>
                                    درشة{unseen[row.id] ? <span className="mw-chat-dot" /> : null}
                                </button>
                                <a className="mw-reg-call" href={`tel:${row.driver_phone.replace(/[^0-9+]/g, '')}`}>اتصل</a>
                            </span>
                        </div>
                    ))}
                </div>
            ) : null}
            {chatFor ? (
                <AskChatPanel ctx={ctx} requestId={chatFor.id} who={chatFor.name}
                    onClose={() => { setChatFor(null); void loadUnseen(); }} />
            ) : null}
            {pairFor ? (
                <PairThreadPanel ctx={ctx} dm={pairFor.dm} who={pairFor.who} onClose={() => { setPairFor(null); void loadUnseen(); }} />
            ) : null}
            <p className="mw-note mw-fine">الطلب ده جالك إنت بس — ومحادثة الطلب بين الطرفين، إنت بتقراها بس.</p>
        </div>
    );
}
