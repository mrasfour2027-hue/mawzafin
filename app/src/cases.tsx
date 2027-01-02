import React, { useEffect, useState } from 'react';
import { Icon, type IconName } from './icons';
import { Stars } from './ui';
import { newId, type Ctx } from './store';
import { deviceToken, runtime, timeAgo, uploadNeighborPhoto, neighborPhotoUrl } from './supabaseLayer';
import { SUPABASE_KEY, SUPABASE_SCHEMA, SUPABASE_URL } from './supabaseConfig';
import { openLink } from './contact';
import './cases.css';

/* ───────────── الأنواع والربط مع السيرفر ───────────── */

export type NbAlert = { id: string; kind: string; note: string; resolved: boolean; photo?: string | null; created_at: string; mine: boolean; name: string; comments_count?: number };
export type NbGroup = {
    id: string; shop: string; items: string; people: number; amount: number | null; note: string;
    photo?: string | null; status: string; created_at: string; mine: boolean; name: string; comments_count?: number;
    join_count: number; joined: boolean; joiners: string[];
};
export type NbTrip = {
    id: string; from: string; to: string; when: string; seats: number; note: string; contact: string;
    photo?: string | null; status: string; created_at: string; mine: boolean; name: string; comments_count?: number;
    join_count: number; joined: boolean; joiners: string[];
};
export type NbOffer = { id: string; craft: string; title: string; price: string; note: string; phone: string; photo?: string | null; created_at: string; mine: boolean; name: string; comments_count?: number };
export type NbQueueItem = { id: string; craftsman: string; craft: string; price: string; note: string; position: number; photo?: string | null; created_at: string; mine: boolean; name: string; comments_count?: number };
export type NbJob = { id: string; title: string; employer: string; details: string; pay: string; phone: string; photo?: string | null; created_at: string; mine: boolean; name: string; comments_count?: number };
export type NbLost = { id: string; lost_kind: string; title: string; details: string; place: string; contact: string; status: string; photo?: string | null; created_at: string; mine: boolean; name: string; comments_count?: number };
export type NbEvent = { id: string; event_kind: string; title: string; place: string; when: string; note: string; photo?: string | null; created_at: string; mine: boolean; name: string; comments_count?: number };
export type NbCare = {
    id: string; elder: string; address: string; request: string; contact: string; photo?: string | null; status: string;
    created_at: string; mine: boolean; name: string; comments_count?: number; helped: boolean; helps: { name: string; done: boolean }[];
};
export type NbList = {
    alerts: NbAlert[]; groups: NbGroup[]; trips: NbTrip[]; offers: NbOffer[];
    queue: NbQueueItem[]; jobs: NbJob[]; lost: NbLost[]; events: NbEvent[]; care: NbCare[];
};

export type NbComment = { id: string; author: string; body: string; created_at: string; mine: boolean; can_delete: boolean };

export type ReviewParty = {
    review_id: string; shop_id: string; shop: string; author: string; stars: number; body: string;
    created_at: string; customer_ok: boolean; shop_ok: boolean; verified: boolean; role: 'customer' | 'shop';
};
export type ReviewVerifiedItem = { review_id: string; shop_id: string; shop: string; author: string; stars: number; body: string; verified_at: string };
export type ReviewVerified = { party: ReviewParty[]; verified: ReviewVerifiedItem[] };

/** نداء RPC في schema mawzafin بنفس طريقة باقي التطبيق (p_token جلسة الجهاز). */
async function nbRpc<T>(name: string, body: Record<string, unknown> = {}): Promise<T> {
    const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
        method: 'POST',
        headers: {
            apikey: SUPABASE_KEY,
            'Content-Type': 'application/json',
            'Accept-Profile': SUPABASE_SCHEMA,
            'Content-Profile': SUPABASE_SCHEMA,
        },
        body: JSON.stringify({ p_token: deviceToken(), ...body }),
    });
    if (!response.ok) throw new Error(`rpc ${name} -> ${response.status}`);
    const value = await response.json() as unknown;
    return value as T;
}

export const nbList = () => nbRpc<NbList>('nb_list', { p_area: runtime.viewArea });
export const nbPost = (kind: string, id: string, data: Record<string, unknown>) =>
    nbRpc<{ ok: boolean; id: string }>('nb_post', { p_kind: kind, p_id: id, p_data: data });
export const nbAct = (kind: string, id: string, action: string, note = '') =>
    nbRpc<{ ok: boolean }>('nb_act', { p_kind: kind, p_id: id, p_action: action, p_note: note });
export const nbComment = (kind: string, itemId: string, body: string) =>
    nbRpc<{ ok: boolean; id: string }>('nb_comment', { p_kind: kind, p_item_id: itemId, p_body: body });
export const nbComments = (kind: string, itemId: string) =>
    nbRpc<{ comments: NbComment[] }>('nb_comments', { p_kind: kind, p_item_id: itemId, p_area: runtime.viewArea });
export const nbCommentDelete = (id: string) =>
    nbRpc<{ ok: boolean }>('nb_comment_del', { p_id: id });
export const reviewConfirm = (reviewId: string) =>
    nbRpc<{ ok: boolean; customer_ok: boolean; shop_ok: boolean; verified: boolean }>('review_confirm', { p_review_id: reviewId });
export const reviewVerified = () => nbRpc<ReviewVerified>('review_verified', { p_area: runtime.viewArea });

/* ───────────── الأقسام ───────────── */

type SectionId = 'alerts' | 'groups' | 'trips' | 'offers' | 'queue' | 'jobs' | 'lost' | 'events' | 'care';
type TabId = SectionId | 'verified';

type SectionDef = { id: SectionId; label: string; note: string; icon: IconName; group: string };

const GROUPS = ['لحظية', 'خدمات وأسعار', 'المجتمع', 'كبار السن'];

const SECTIONS: SectionDef[] = [
    { id: 'alerts', label: 'حالة المنطقة', note: 'كهرباء وميه ونت وزحمة', icon: 'warning', group: 'لحظية' },
    { id: 'groups', label: 'اطلب مع جيرانك', note: 'طلب جماعي وتوصيل متقسم', icon: 'cart', group: 'لحظية' },
    { id: 'trips', label: 'خدني معاك', note: 'مشوار وتوصيلة مع جار', icon: 'car', group: 'لحظية' },
    { id: 'offers', label: 'عروض الصنايعية', note: 'سعر وخدمة من صنايعي', icon: 'tool', group: 'خدمات وأسعار' },
    { id: 'queue', label: 'دور الصنايعي', note: 'طابور دور وتكلفة النوبة', icon: 'clock', group: 'خدمات وأسعار' },
    { id: 'jobs', label: 'فرص شغل قريبة', note: 'شغل بسيط في المنطقة', icon: 'bag', group: 'المجتمع' },
    { id: 'lost', label: 'مفقودات وموجودات', note: 'ضاعت حاجة أو لقيت حاجة', icon: 'search', group: 'المجتمع' },
    { id: 'events', label: 'مناسبات المنطقة', note: 'أفراح وعزاء ومناسبات', icon: 'megaphone', group: 'المجتمع' },
    { id: 'care', label: 'اطمن على أبوك', note: 'زيارة أو طلبية لكبير', icon: 'heart', group: 'كبار السن' },
];

const sectionById = (id: SectionId) => SECTIONS.find((item) => item.id === id) as SectionDef;

const ALERT_KINDS: { id: string; label: string }[] = [
    { id: 'power', label: 'كهرباء' },
    { id: 'water', label: 'ميه' },
    { id: 'net', label: 'نت' },
    { id: 'traffic', label: 'زحمة' },
    { id: 'other', label: 'حاجة تانية' },
];

const alertKindLabel = (kind: string) => ALERT_KINDS.find((item) => item.id === kind)?.label ?? 'تنبيه';

/* ───────────── قسم «خدمات الجيران» في الرئيسية ───────────── */

export function NeighborsSection({ ctx, prayer, compact }: { ctx: Ctx; prayer?: React.ReactNode; compact?: boolean }) {
    const [open, setOpen] = useState(false);
    const toggle = () => setOpen((value) => !value);
    return (
        <section className={[open ? 'nb-home is-open' : 'nb-home', prayer ? 'has-prayer' : '', compact ? 'is-compact' : ''].filter(Boolean).join(' ')} aria-label="خدمات الجيران">
            <header className="nb-home-head">
                <button type="button" className="nb-home-toggle" aria-expanded={open} aria-controls="nb-home-body" onClick={toggle}>
                    <span className="nb-home-ic"><Icon name="heart" size={17} /></span>
                    <span className="nb-home-title">
                        <b>خدمات الجيران</b>
                        <small>{open ? 'دوس عشان تقفل القائمة' : 'خدمات وأسعار ومشاوير مع جيرانك'}</small>
                    </span>
                    <span className="nb-home-chev" aria-hidden="true"><Icon name="chevron" size={16} /></span>
                </button>
                {prayer ? null : (
                    <button type="button" className="nb-home-more" aria-expanded={open} aria-controls="nb-home-body" onClick={toggle}>كل الخدمات</button>
                )}
            </header>
            {prayer ? (
                <div className="nb-home-prayer-row">
                    {prayer}
                    <button type="button" className="nb-home-more" aria-expanded={open} aria-controls="nb-home-body" onClick={toggle}>كل الخدمات</button>
                </div>
            ) : null}
            <div id="nb-home-body" className="nb-home-body" aria-hidden={!open}>
                <div className="nb-home-inner">
                    <div className="nb-home-groups">
                        {GROUPS.map((group) => (
                            <div key={group} className="nb-home-group">
                                <span className="nb-home-glabel">{group}</span>
                                <div className="nb-home-chips">
                                    {SECTIONS.filter((item) => item.group === group).map((item) => (
                                        <button key={item.id} type="button" className="nb-home-chip" onClick={() => ctx.go('cases', item.id)}>
                                            <span className="nb-home-chip-ic"><Icon name={item.icon} size={15} /></span>
                                            <span>{item.label}</span>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </section>
    );
}

/* ───────────── نماذج الإضافة ───────────── */

type FormField = { key: string; label: string; placeholder?: string; multiline?: boolean; numeric?: boolean };

function NbForm({ title, fields, extra, submitLabel, onSubmit, onClose }: {
    title: string;
    fields: FormField[];
    extra?: React.ReactNode;
    submitLabel: string;
    onSubmit: (values: Record<string, string>) => Promise<void>;
    onClose: () => void;
}) {
    const [values, setValues] = useState<Record<string, string>>({});
    const [busy, setBusy] = useState(false);
    const [photo, setPhoto] = useState('');
    const [photoBusy, setPhotoBusy] = useState(false);
    const [photoError, setPhotoError] = useState('');
    const set = (key: string, value: string) => setValues((old) => ({ ...old, [key]: value }));
    const pickPhoto = (file: File | null | undefined) => {
        if (!file || photoBusy) return;
        setPhotoBusy(true);
        setPhotoError('');
        uploadNeighborPhoto(file)
            .then((path) => setPhoto(path))
            .catch(() => setPhotoError('الصورة ما اترفعتش، جرّب تاني'))
            .finally(() => setPhotoBusy(false));
    };
    const submit = () => {
        if (busy || photoBusy) return;
        setBusy(true);
        let work: Promise<void>;
        try {
            work = onSubmit({ ...values, photo });
        } catch {
            setBusy(false);
            return;
        }
        void work.then(() => setBusy(false)).catch(() => setBusy(false));
    };
    return (
        <div className="nb-form">
            <header className="nb-form-head">
                <b>{title}</b>
                <button type="button" className="mw-icon-btn" onClick={onClose} aria-label="إلغاء"><Icon name="close" size={18} /></button>
            </header>
            {extra}
            <div className="nb-photo-pick">
                {photo ? (
                    <div className="nb-photo-prev-wrap">
                        <img className="nb-photo-prev" src={neighborPhotoUrl(photo)} alt="الصورة المرفقة" />
                        <button type="button" className="nb-photo-remove" aria-label="شيل الصورة" onClick={() => setPhoto('')}>
                            <Icon name="close" size={14} />
                        </button>
                    </div>
                ) : (
                    <label className={photoBusy ? 'nb-photo-add is-busy' : 'nb-photo-add'}>
                        <input type="file" accept="image/*" disabled={photoBusy}
                            onChange={(event) => { pickPhoto(event.target.files?.[0]); event.currentTarget.value = ''; }} />
                        <Icon name="image" size={16} />
                        <span>{photoBusy ? 'بيرفع الصورة…' : 'إرفاق صورة (اختياري)'}</span>
                    </label>
                )}
                {photoError ? <p className="nb-photo-err">{photoError}</p> : null}
            </div>
            {fields.map((field) => (
                <label key={field.key} className="mw-field">
                    <span className="mw-field-label">{field.label}</span>
                    {field.multiline ? (
                        <textarea className="mw-input mw-textarea" rows={3} value={values[field.key] ?? ''}
                            placeholder={field.placeholder} onChange={(event) => set(field.key, event.target.value)} />
                    ) : (
                        <input className="mw-input" inputMode={field.numeric ? 'numeric' : undefined} value={values[field.key] ?? ''}
                            placeholder={field.placeholder} onChange={(event) => set(field.key, event.target.value)} />
                    )}
                </label>
            ))}
            <button type="button" className="mw-btn mw-btn-primary is-full" disabled={busy} onClick={submit}>
                {busy ? 'بيتحفظ…' : submitLabel}
            </button>
        </div>
    );
}

function NbPhoto({ photo }: { photo?: string | null }) {
    const [open, setOpen] = useState(false);
    if (!photo) return null;
    const url = neighborPhotoUrl(photo);
    return (
        <>
            <button type="button" className="nb-photo-btn" aria-label="تكبير الصورة" onClick={() => setOpen(true)}>
                <img className="nb-photo" src={url} alt="" loading="lazy" />
            </button>
            {open ? (
                <div className="nb-photo-view" role="dialog" aria-label="الصورة" onClick={() => setOpen(false)}>
                    <img src={url} alt="" />
                    <span className="nb-photo-view-close"><Icon name="close" size={22} /></span>
                </div>
            ) : null}
        </>
    );
}

function NbComments({ kind, itemId, count, ctx, onChanged }: {
    kind: string;
    itemId: string;
    count: number;
    ctx: Ctx;
    onChanged: () => void;
}) {
    const [open, setOpen] = useState(false);
    const [items, setItems] = useState<NbComment[] | null>(null);
    const [text, setText] = useState('');
    const [loading, setLoading] = useState(false);
    const [sending, setSending] = useState(false);
    const [failed, setFailed] = useState(false);
    const [total, setTotal] = useState(count);

    useEffect(() => { setTotal(count); }, [count]);

    const fetchComments = () => {
        setLoading(true);
        nbComments(kind, itemId)
            .then((result) => {
                const list = result && Array.isArray(result.comments) ? result.comments : [];
                setItems(list);
                setTotal(list.length);
                setFailed(false);
            })
            .catch(() => setFailed(true))
            .finally(() => setLoading(false));
    };

    const toggle = () => {
        if (open) { setOpen(false); return; }
        setOpen(true);
        setItems(null);
        fetchComments();
    };

    const send = () => {
        const body = text.trim();
        if (!body || sending) return;
        setSending(true);
        nbComment(kind, itemId, body)
            .then(() => {
                setText('');
                fetchComments();
                onChanged();
            })
            .catch(() => ctx.toast('مش عارفين نبعت التعليق دلوقتي، جرّب تاني'))
            .finally(() => setSending(false));
    };

    const remove = (id: string) => {
        nbCommentDelete(id)
            .then(() => { fetchComments(); onChanged(); })
            .catch(() => ctx.toast('مش عارفين نمسح التعليق دلوقتي، جرّب تاني'));
    };

    return (
        <div className="nb-comments">
            <button type="button" className={open ? 'nb-comment-toggle is-open' : 'nb-comment-toggle'}
                aria-expanded={open} onClick={toggle}>
                <span>💬 تعليق{total > 0 ? ` (${total})` : ''}</span>
            </button>
            {open ? (
                <div className="nb-comment-box">
                    {loading && !items ? <p className="nb-comment-empty">بيلوّد التعليقات…</p> : null}
                    {failed && !items ? <p className="nb-comment-empty">مش عارفين نجيب التعليقات دلوقتي.</p> : null}
                    {items && items.length === 0 ? <p className="nb-comment-empty">لسه مفيش تعليقات. كن أول واحد يعلّق.</p> : null}
                    {items && items.length > 0 ? (
                        <ul className="nb-comment-list">
                            {items.map((comment) => (
                                <li key={comment.id}>
                                    <div className="nb-comment-head">
                                        <b>{comment.author}</b>
                                        <span className="nb-meta">{timeAgo(comment.created_at)}</span>
                                        {comment.can_delete ? (
                                            <button type="button" className="nb-comment-del" aria-label="امسح التعليق"
                                                onClick={() => remove(comment.id)}>
                                                <Icon name="trash" size={12} />
                                            </button>
                                        ) : null}
                                    </div>
                                    <p>{comment.body}</p>
                                </li>
                            ))}
                        </ul>
                    ) : null}
                    <div className="nb-comment-form">
                        <input className="mw-input nb-comment-input" value={text} maxLength={400}
                            placeholder="اكتب تعليق…" onChange={(event) => setText(event.target.value)}
                            onKeyDown={(event) => { if (event.key === 'Enter') send(); }} />
                        <button type="button" className="nb-btn is-primary" disabled={sending || !text.trim()} onClick={send}>
                            <Icon name="send" size={13} /><span>{sending ? 'بيبعت…' : 'يلا'}</span>
                        </button>
                    </div>
                </div>
            ) : null}
        </div>
    );
}

function CallBtn({ phone, label = 'اتصل' }: { phone: string; label?: string }) {
    if (!phone) return null;
    return (
        <button type="button" className="nb-btn is-soft" onClick={() => { void openLink(`tel:${phone}`); }}>
            <Icon name="phone" size={14} /><span>{label}</span>
        </button>
    );
}

/* ───────────── الشاشة الكبيرة ───────────── */

export function CasesScreen({ ctx, initial }: { ctx: Ctx; initial?: string | null }) {
    const startTab: TabId | null = initial === 'verified'
        ? 'verified'
        : (SECTIONS.some((item) => item.id === initial) ? initial as SectionId : null);
    const [tab, setTab] = useState<TabId | null>(startTab);
    const [data, setData] = useState<NbList | null>(null);
    const [verified, setVerified] = useState<ReviewVerified | null>(null);
    const [loading, setLoading] = useState(true);
    const [failed, setFailed] = useState(false);
    const [form, setForm] = useState<string | null>(null);
    const [alertKind, setAlertKind] = useState('power');
    const [lostKind, setLostKind] = useState('lost');
    const [eventKind, setEventKind] = useState('farah');
    const [busyId, setBusyId] = useState<string | null>(null);

    const load = () => {
        setLoading(true);
        Promise.all([nbList(), reviewVerified()])
            .then(([list, rev]) => {
                setData(list);
                setVerified(rev);
                setFailed(false);
            })
            .catch(() => setFailed(true))
            .finally(() => setLoading(false));
    };

    useEffect(() => { load(); }, []);

    /* تنفيذ حركة وبعدها تحديث القائمة */
    const act = (kind: string, id: string, action: string, note = '') => {
        if (busyId) return;
        setBusyId(id);
        nbAct(kind, id, action, note)
            .then((result) => {
                if (result && result.ok === false) ctx.toast('الحركة دي مش متاحة دلوقتي');
                load();
            })
            .catch(() => ctx.toast('مش عارفين نكمّل دلوقتي، جرّب تاني'))
            .finally(() => setBusyId(null));
    };

    const post = (kind: string, payload: Record<string, unknown>, idPrefix: string) =>
        nbPost(kind, newId(idPrefix), payload).then(() => {
            setForm(null);
            load();
        }).catch(() => {
            ctx.toast('مش عارفين نحفظ دلوقتي، جرّب تاني');
            throw new Error('failed');
        });

    const confirmReview = (reviewId: string) => {
        if (busyId) return;
        setBusyId(reviewId);
        reviewConfirm(reviewId)
            .then((result) => {
                ctx.toast(result && result.verified ? 'التقييم بقى موثّق ✓' : 'تم التأكيد، مستنيين الطرف التاني');
                load();
            })
            .catch(() => ctx.toast('مش عارفين نأكّد دلوقتي، جرّب تاني'))
            .finally(() => setBusyId(null));
    };

    const goBack = () => {
        if (form) { setForm(null); return; }
        if (tab) { setTab(null); setForm(null); return; }
        ctx.back();
    };

    const empty = (text: string) => <p className="nb-empty">{text}</p>;

    /* ── عرض كل قسم ── */

    const renderAlerts = () => {
        const items = data?.alerts ?? [];
        return (
            <>
                {form === 'alerts' ? (
                    <NbForm title="بلّغ الجيران" submitLabel="بلّغ" onClose={() => setForm(null)}
                        extra={(
                            <div className="nb-kinds">
                                {ALERT_KINDS.map((kind) => (
                                    <button key={kind.id} type="button"
                                        className={alertKind === kind.id ? 'nb-kind is-on' : 'nb-kind'}
                                        onClick={() => setAlertKind(kind.id)}>{kind.label}</button>
                                ))}
                            </div>
                        )}
                        fields={[{ key: 'note', label: 'إيه اللي حاصل؟', placeholder: 'مثال: الكهرباء قطعت من ساعة', multiline: true }]}
                        onSubmit={(values) => post('alert', { kind: alertKind, note: values.note ?? '', photo: values.photo ?? '' }, 'nba')} />
                ) : (
                    <button type="button" className="mw-btn mw-btn-primary is-full" onClick={() => setForm('alerts')}>
                        <Icon name="warning" size={17} /><span>بلّغ عن حاجة في المنطقة</span>
                    </button>
                )}
                {items.length ? (
                    <ul className="nb-list">
                        {items.map((item) => (
                            <li key={item.id} className="nb-card">
                                <div className="nb-card-top">
                                    <span className="nb-tag is-alert">{alertKindLabel(item.kind)}</span>
                                    <span className="nb-meta">{item.name} · {timeAgo(item.created_at)}</span>
                                </div>
                                <NbPhoto photo={item.photo} />
                                {item.note ? <p className="nb-card-text">{item.note}</p> : null}
                                {item.mine ? (
                                    <div className="nb-card-actions">
                                        <button type="button" className="nb-btn is-soft" disabled={busyId === item.id}
                                            onClick={() => act('alert', item.id, 'close')}>
                                            <Icon name="check" size={14} /><span>اتحلّت</span>
                                        </button>
                                    </div>
                                ) : null}
                                <NbComments kind="alert" itemId={item.id} count={item.comments_count ?? 0} ctx={ctx} onChanged={load} />
                            </li>
                        ))}
                    </ul>
                ) : empty('مفيش بلاغات في آخر ٤٨ ساعة. لو حصل حاجة في المنطقة بلّغ هنا.')}
            </>
        );
    };

    const renderGroups = () => {
        const items = data?.groups ?? [];
        return (
            <>
                {form === 'groups' ? (
                    <NbForm title="اطلب مع جيرانك" submitLabel="انشر الطلب" onClose={() => setForm(null)}
                        fields={[
                            { key: 'shop', label: 'المحل', placeholder: 'اسم المحل أو المكان' },
                            { key: 'items', label: 'الطلب', placeholder: 'مثال: سلة خضار أو ٢٠ كيلو أرز', multiline: true },
                            { key: 'people', label: 'الهدف عدد الناس', placeholder: 'مثال: 5', numeric: true },
                            { key: 'amount', label: 'أو الهدف بالمبلغ (جنيه)', placeholder: 'مثال: 300', numeric: true },
                            { key: 'note', label: 'ملاحظة (اختياري)', placeholder: 'تفاصيل التوصيل أو الميعاد' },
                        ]}
                        onSubmit={(values) => {
                            if (!(values.shop ?? '').trim()) { ctx.toast('اكتب اسم المحل'); throw new Error('shop'); }
                            return post('group', {
                                shop: values.shop, items: values.items ?? '', people: values.people ?? '',
                                amount: values.amount ?? '', note: values.note ?? '', photo: values.photo ?? '',
                            }, 'nbg');
                        }} />
                ) : (
                    <button type="button" className="mw-btn mw-btn-primary is-full" onClick={() => setForm('groups')}>
                        <Icon name="cart" size={17} /><span>ابدأ طلب جماعي</span>
                    </button>
                )}
                {items.length ? (
                    <ul className="nb-list">
                        {items.map((item) => (
                            <li key={item.id} className="nb-card">
                                <div className="nb-card-top">
                                    <b className="nb-card-title">{item.shop}</b>
                                    <span className="nb-meta">{timeAgo(item.created_at)}</span>
                                </div>
                                <NbPhoto photo={item.photo} />
                                {item.items ? <p className="nb-card-text">{item.items}</p> : null}
                                <p className="nb-progress">
                                    <span>الهدف: {item.people} نفر</span>
                                    {typeof item.amount === 'number' && item.amount > 0 ? <span>أو {item.amount} جنيه</span> : null}
                                    <span>انضم: {item.join_count}</span>
                                </p>
                                {item.joiners.length ? <p className="nb-people">{item.joiners.join(' · ')}</p> : null}
                                {item.note ? <p className="nb-note">{item.note}</p> : null}
                                <p className="nb-meta">صاحب الطلب: {item.name}</p>
                                <div className="nb-card-actions">
                                    {!item.mine ? (
                                        item.joined ? (
                                            <button type="button" className="nb-btn is-soft" disabled={busyId === item.id}
                                                onClick={() => act('group', item.id, 'leave')}>
                                                <Icon name="close" size={14} /><span>انسحب</span>
                                            </button>
                                        ) : (
                                            <button type="button" className="nb-btn is-primary" disabled={busyId === item.id}
                                                onClick={() => act('group', item.id, 'join')}>
                                                <Icon name="check" size={14} /><span>أنا معكم</span>
                                            </button>
                                        )
                                    ) : (
                                        <button type="button" className="nb-btn is-soft" disabled={busyId === item.id}
                                            onClick={() => act('group', item.id, 'close')}>
                                            <Icon name="check" size={14} /><span>تم الطلب</span>
                                        </button>
                                    )}
                                </div>
                                <NbComments kind="group" itemId={item.id} count={item.comments_count ?? 0} ctx={ctx} onChanged={load} />
                            </li>
                        ))}
                    </ul>
                ) : empty('مفيش طلبات جماعية مفتوحة. ابدأ طلب وخلّي جيرانك ينضموا.')}
            </>
        );
    };

    const renderTrips = () => {
        const items = data?.trips ?? [];
        return (
            <>
                {form === 'trips' ? (
                    <NbForm title="خدني معاك" submitLabel="انشر المشوار" onClose={() => setForm(null)}
                        fields={[
                            { key: 'from', label: 'من فين', placeholder: 'مثال: الموظفين' },
                            { key: 'to', label: 'لفين', placeholder: 'مثال: المنشية' },
                            { key: 'when', label: 'إمتى', placeholder: 'مثال: النهاردة ٦ المغرب' },
                            { key: 'seats', label: 'عدد الأماكن', placeholder: 'مثال: 2', numeric: true },
                            { key: 'note', label: 'ملاحظة (اختياري)', placeholder: 'تفاصيل تهم الجيران' },
                            { key: 'contact', label: 'رقم للتواصل (اختياري)', placeholder: '0xxxxxxxxx', numeric: true },
                        ]}
                        onSubmit={(values) => {
                            if (!(values.from ?? '').trim() || !(values.to ?? '').trim()) { ctx.toast('اكتب من فين لفين'); throw new Error('route'); }
                            return post('trip', {
                                from: values.from, to: values.to, when: values.when ?? '', seats: values.seats ?? '',
                                note: values.note ?? '', contact: values.contact ?? '', photo: values.photo ?? '',
                            }, 'nbt');
                        }} />
                ) : (
                    <button type="button" className="mw-btn mw-btn-primary is-full" onClick={() => setForm('trips')}>
                        <Icon name="car" size={17} /><span>عندي مشوار ومنزل مكان</span>
                    </button>
                )}
                {items.length ? (
                    <ul className="nb-list">
                        {items.map((item) => (
                            <li key={item.id} className="nb-card">
                                <div className="nb-card-top">
                                    <b className="nb-card-title">{item.from} ← {item.to}</b>
                                    <span className="nb-meta">{timeAgo(item.created_at)}</span>
                                </div>
                                <NbPhoto photo={item.photo} />
                                <p className="nb-progress">
                                    {item.when ? <span>الميعاد: {item.when}</span> : null}
                                    <span>أماكن: {item.seats}</span>
                                    <span>معاه: {item.join_count}</span>
                                </p>
                                {item.note ? <p className="nb-note">{item.note}</p> : null}
                                {item.joiners.length ? <p className="nb-people">{item.joiners.join(' · ')}</p> : null}
                                <p className="nb-meta">صاحب المشوار: {item.name}</p>
                                <div className="nb-card-actions">
                                    <CallBtn phone={item.contact} />
                                    {!item.mine ? (
                                        item.joined ? (
                                            <button type="button" className="nb-btn is-soft" disabled={busyId === item.id}
                                                onClick={() => act('trip', item.id, 'leave')}>
                                                <Icon name="close" size={14} /><span>مش جاي</span>
                                            </button>
                                        ) : (
                                            <button type="button" className="nb-btn is-primary" disabled={busyId === item.id}
                                                onClick={() => act('trip', item.id, 'join')}>
                                                <Icon name="check" size={14} /><span>خدني معاك</span>
                                            </button>
                                        )
                                    ) : (
                                        <button type="button" className="nb-btn is-soft" disabled={busyId === item.id}
                                            onClick={() => act('trip', item.id, 'close')}>
                                            <Icon name="check" size={14} /><span>المشوار خلص</span>
                                        </button>
                                    )}
                                </div>
                                <NbComments kind="trip" itemId={item.id} count={item.comments_count ?? 0} ctx={ctx} onChanged={load} />
                            </li>
                        ))}
                    </ul>
                ) : empty('مفيش مشاوير متاحة دلوقتي. لو خارج مشوار وعندك مكان قول للجيران.')}
            </>
        );
    };

    const renderOffers = () => {
        const items = data?.offers ?? [];
        return (
            <>
                {form === 'offers' ? (
                    <NbForm title="اعرض شغلك" submitLabel="انشر العرض" onClose={() => setForm(null)}
                        fields={[
                            { key: 'craft', label: 'الصنعة', placeholder: 'مثال: نجار، كهربائي، سباك' },
                            { key: 'title', label: 'الخدمة', placeholder: 'مثال: تركيب باب أو تصليح' },
                            { key: 'price', label: 'السعر', placeholder: 'مثال: من ٢٠٠ جنيه', numeric: true },
                            { key: 'note', label: 'تفاصيل (اختياري)', placeholder: 'شغلك إيه ومواعيدك', multiline: true },
                            { key: 'phone', label: 'رقم للتواصل', placeholder: '0xxxxxxxxx', numeric: true },
                        ]}
                        onSubmit={(values) => {
                            if (!(values.craft ?? '').trim()) { ctx.toast('اكتب الصنعة'); throw new Error('craft'); }
                            return post('offer', {
                                craft: values.craft, title: values.title ?? '', price: values.price ?? '',
                                note: values.note ?? '', phone: values.phone ?? '', photo: values.photo ?? '',
                            }, 'nbo');
                        }} />
                ) : (
                    <button type="button" className="mw-btn mw-btn-primary is-full" onClick={() => setForm('offers')}>
                        <Icon name="tool" size={17} /><span>اعرض سعرك أو خدمتك</span>
                    </button>
                )}
                {items.length ? (
                    <ul className="nb-list">
                        {items.map((item) => (
                            <li key={item.id} className="nb-card">
                                <div className="nb-card-top">
                                    <span className="nb-tag">{item.craft}</span>
                                    <span className="nb-meta">{timeAgo(item.created_at)}</span>
                                </div>
                                <NbPhoto photo={item.photo} />
                                {item.title ? <b className="nb-card-title">{item.title}</b> : null}
                                {item.price ? <p className="nb-price">{item.price}</p> : null}
                                {item.note ? <p className="nb-note">{item.note}</p> : null}
                                <p className="nb-meta">{item.name}</p>
                                <div className="nb-card-actions">
                                    <CallBtn phone={item.phone} />
                                    {item.mine ? (
                                        <button type="button" className="nb-btn is-soft" disabled={busyId === item.id}
                                            onClick={() => act('offer', item.id, 'close')}>
                                            <Icon name="trash" size={14} /><span>احذف العرض</span>
                                        </button>
                                    ) : null}
                                </div>
                                <NbComments kind="offer" itemId={item.id} count={item.comments_count ?? 0} ctx={ctx} onChanged={load} />
                            </li>
                        ))}
                    </ul>
                ) : empty('مفيش عروض صنايعية دلوقتي. الصنايعي يقول سعره هنا والجيران يشوفوا.')}
            </>
        );
    };

    const renderQueue = () => {
        const items = data?.queue ?? [];
        return (
            <>
                {form === 'queue' ? (
                    <NbForm title="خُد دور عند الصنايعي" submitLabel="خُد دور" onClose={() => setForm(null)}
                        fields={[
                            { key: 'craftsman', label: 'اسم الصنايعي', placeholder: 'مثال: عم محمود' },
                            { key: 'craft', label: 'الصنعة', placeholder: 'مثال: كهربائي' },
                            { key: 'price', label: 'تكلفة النوبة', placeholder: 'مثال: 120 جنيه', numeric: true },
                            { key: 'note', label: 'الشغلانة (اختياري)', placeholder: 'مثال: مفتاح النور علق' },
                        ]}
                        onSubmit={(values) => {
                            if (!(values.craftsman ?? '').trim()) { ctx.toast('اكتب اسم الصنايعي'); throw new Error('craftsman'); }
                            return post('queue', {
                                craftsman: values.craftsman, craft: values.craft ?? '', price: values.price ?? '', note: values.note ?? '', photo: values.photo ?? '',
                            }, 'nbq');
                        }} />
                ) : (
                    <button type="button" className="mw-btn mw-btn-primary is-full" onClick={() => setForm('queue')}>
                        <Icon name="clock" size={17} /><span>خُد دور في الطابور</span>
                    </button>
                )}
                {items.length ? (
                    <ul className="nb-list">
                        {items.map((item) => (
                            <li key={item.id} className="nb-card">
                                <div className="nb-card-top">
                                    <span className="nb-tag is-queue">الدور {item.position}</span>
                                    <b className="nb-card-title">{item.craftsman}{item.craft ? ` · ${item.craft}` : ''}</b>
                                    <span className="nb-meta">{timeAgo(item.created_at)}</span>
                                </div>
                                <NbPhoto photo={item.photo} />
                                {item.price ? <p className="nb-price">تكلفة النوبة: {item.price}</p> : null}
                                {item.note ? <p className="nb-note">{item.note}</p> : null}
                                <p className="nb-meta">{item.name}</p>
                                {item.mine ? (
                                    <div className="nb-card-actions">
                                        <button type="button" className="nb-btn is-primary" disabled={busyId === item.id}
                                            onClick={() => act('queue', item.id, 'done')}>
                                            <Icon name="check" size={14} /><span>خلصت دوري</span>
                                        </button>
                                        <button type="button" className="nb-btn is-soft" disabled={busyId === item.id}
                                            onClick={() => act('queue', item.id, 'leave')}>
                                            <Icon name="close" size={14} /><span>خرجت من الدور</span>
                                        </button>
                                    </div>
                                ) : null}
                                <NbComments kind="queue" itemId={item.id} count={item.comments_count ?? 0} ctx={ctx} onChanged={load} />
                            </li>
                        ))}
                    </ul>
                ) : empty('مفيش طابور دلوقتي. لو صنايعي بيشتغل بالدور، خُد رقمك هنا.')}
            </>
        );
    };

    const renderJobs = () => {
        const items = data?.jobs ?? [];
        return (
            <>
                {form === 'jobs' ? (
                    <NbForm title="فرصة شغل قريبة" submitLabel="انشر الفرصة" onClose={() => setForm(null)}
                        fields={[
                            { key: 'title', label: 'الشغل', placeholder: 'مثال: عامل محل أو مندوب' },
                            { key: 'employer', label: 'المكان (اختياري)', placeholder: 'اسم المحل أو الشارع' },
                            { key: 'pay', label: 'الأجر (اختياري)', placeholder: 'مثال: 200 جنيه يومي', numeric: true },
                            { key: 'details', label: 'التفاصيل', placeholder: 'المواعيد والمطلوب', multiline: true },
                            { key: 'phone', label: 'رقم للتواصل (اختياري)', placeholder: '0xxxxxxxxx', numeric: true },
                        ]}
                        onSubmit={(values) => {
                            if (!(values.title ?? '').trim()) { ctx.toast('اكتب الشغل المطلوب'); throw new Error('title'); }
                            return post('job', {
                                title: values.title, employer: values.employer ?? '', pay: values.pay ?? '',
                                details: values.details ?? '', phone: values.phone ?? '', photo: values.photo ?? '',
                            }, 'nbj');
                        }} />
                ) : (
                    <button type="button" className="mw-btn mw-btn-primary is-full" onClick={() => setForm('jobs')}>
                        <Icon name="bag" size={17} /><span>انشر فرصة شغل</span>
                    </button>
                )}
                {items.length ? (
                    <ul className="nb-list">
                        {items.map((item) => (
                            <li key={item.id} className="nb-card">
                                <div className="nb-card-top">
                                    <b className="nb-card-title">{item.title}</b>
                                    <span className="nb-meta">{timeAgo(item.created_at)}</span>
                                </div>
                                <NbPhoto photo={item.photo} />
                                {item.employer ? <p className="nb-note">{item.employer}</p> : null}
                                {item.pay ? <p className="nb-price">{item.pay}</p> : null}
                                {item.details ? <p className="nb-card-text">{item.details}</p> : null}
                                <p className="nb-meta">{item.name}</p>
                                <div className="nb-card-actions">
                                    <CallBtn phone={item.phone} />
                                    {item.mine ? (
                                        <button type="button" className="nb-btn is-soft" disabled={busyId === item.id}
                                            onClick={() => act('job', item.id, 'close')}>
                                            <Icon name="trash" size={14} /><span>احذف الإعلان</span>
                                        </button>
                                    ) : null}
                                </div>
                                <NbComments kind="job" itemId={item.id} count={item.comments_count ?? 0} ctx={ctx} onChanged={load} />
                            </li>
                        ))}
                    </ul>
                ) : empty('مفيش فرص شغل منشورة دلوقتي.')}
            </>
        );
    };

    const renderLost = () => {
        const items = data?.lost ?? [];
        return (
            <>
                {form === 'lost' ? (
                    <NbForm title="مفقودات وموجودات" submitLabel="انشر" onClose={() => setForm(null)}
                        extra={(
                            <div className="nb-kinds">
                                <button type="button" className={lostKind === 'lost' ? 'nb-kind is-on' : 'nb-kind'} onClick={() => setLostKind('lost')}>ضاعت مني حاجة</button>
                                <button type="button" className={lostKind === 'found' ? 'nb-kind is-on' : 'nb-kind'} onClick={() => setLostKind('found')}>لقيت حاجة</button>
                            </div>
                        )}
                        fields={[
                            { key: 'title', label: 'الحاجة', placeholder: 'مثال: محفظة أو مفاتيح' },
                            { key: 'details', label: 'التفاصيل', placeholder: 'اللون أو علامة مميزة', multiline: true },
                            { key: 'place', label: 'المكان (اختياري)', placeholder: 'مكان الضياع أو الوجود' },
                            { key: 'contact', label: 'رقم للتواصل (اختياري)', placeholder: '0xxxxxxxxx', numeric: true },
                        ]}
                        onSubmit={(values) => {
                            if (!(values.title ?? '').trim()) { ctx.toast('اكتب الحاجة اللي ضاعت أو اللي لقيتها'); throw new Error('title'); }
                            return post('lost', {
                                lost_kind: lostKind, title: values.title, details: values.details ?? '',
                                place: values.place ?? '', contact: values.contact ?? '', photo: values.photo ?? '',
                            }, 'nbl');
                        }} />
                ) : (
                    <button type="button" className="mw-btn mw-btn-primary is-full" onClick={() => setForm('lost')}>
                        <Icon name="search" size={17} /><span>ضاعت حاجة أو لقيت حاجة</span>
                    </button>
                )}
                {items.length ? (
                    <ul className="nb-list">
                        {items.map((item) => (
                            <li key={item.id} className="nb-card">
                                <div className="nb-card-top">
                                    <span className={item.lost_kind === 'found' ? 'nb-tag is-found' : 'nb-tag is-lost'}>
                                        {item.lost_kind === 'found' ? 'لقيت' : 'ضاع'}
                                    </span>
                                    <b className="nb-card-title">{item.title}</b>
                                    <span className="nb-meta">{timeAgo(item.created_at)}</span>
                                </div>
                                <NbPhoto photo={item.photo} />
                                {item.details ? <p className="nb-card-text">{item.details}</p> : null}
                                {item.place ? <p className="nb-note">المكان: {item.place}</p> : null}
                                <p className="nb-meta">{item.name}</p>
                                <div className="nb-card-actions">
                                    <CallBtn phone={item.contact} />
                                    {item.mine ? (
                                        <button type="button" className="nb-btn is-soft" disabled={busyId === item.id}
                                            onClick={() => act('lost', item.id, 'close')}>
                                            <Icon name="check" size={14} /><span>رجع خلاص</span>
                                        </button>
                                    ) : null}
                                </div>
                                <NbComments kind="lost" itemId={item.id} count={item.comments_count ?? 0} ctx={ctx} onChanged={load} />
                            </li>
                        ))}
                    </ul>
                ) : empty('مفيش حاجات مفقودة أو موجودة دلوقتي.')}
            </>
        );
    };

    const renderEvents = () => {
        const items = data?.events ?? [];
        const eventLabel = (kind: string) => (kind === 'farah' ? 'فرح' : kind === 'aza' ? 'عزاء' : 'مناسبة');
        return (
            <>
                {form === 'events' ? (
                    <NbForm title="مناسبة في المنطقة" submitLabel="انشر المناسبة" onClose={() => setForm(null)}
                        extra={(
                            <div className="nb-kinds">
                                <button type="button" className={eventKind === 'farah' ? 'nb-kind is-on' : 'nb-kind'} onClick={() => setEventKind('farah')}>فرح</button>
                                <button type="button" className={eventKind === 'aza' ? 'nb-kind is-on' : 'nb-kind'} onClick={() => setEventKind('aza')}>عزاء</button>
                                <button type="button" className={eventKind === 'other' ? 'nb-kind is-on' : 'nb-kind'} onClick={() => setEventKind('other')}>مناسبة تانية</button>
                            </div>
                        )}
                        fields={[
                            { key: 'title', label: 'المناسبة', placeholder: 'مثال: فرح ابن جارنا' },
                            { key: 'place', label: 'المكان', placeholder: 'مثال: قاعة الحي أو الخيمة' },
                            { key: 'when', label: 'إمتى', placeholder: 'مثال: الخميس بعد المغرب' },
                            { key: 'note', label: 'تفاصيل (اختياري)', placeholder: 'أي حاجة تحب الجيران يعرفوها', multiline: true },
                        ]}
                        onSubmit={(values) => {
                            if (!(values.title ?? '').trim()) { ctx.toast('اكتب المناسبة'); throw new Error('title'); }
                            return post('event', {
                                event_kind: eventKind, title: values.title, place: values.place ?? '',
                                when: values.when ?? '', note: values.note ?? '', photo: values.photo ?? '',
                            }, 'nbe');
                        }} />
                ) : (
                    <button type="button" className="mw-btn mw-btn-primary is-full" onClick={() => setForm('events')}>
                        <Icon name="megaphone" size={17} /><span>انشر مناسبة</span>
                    </button>
                )}
                {items.length ? (
                    <ul className="nb-list">
                        {items.map((item) => (
                            <li key={item.id} className="nb-card">
                                <div className="nb-card-top">
                                    <span className="nb-tag is-event">{eventLabel(item.event_kind)}</span>
                                    <b className="nb-card-title">{item.title}</b>
                                    <span className="nb-meta">{timeAgo(item.created_at)}</span>
                                </div>
                                <NbPhoto photo={item.photo} />
                                {item.place ? <p className="nb-note">المكان: {item.place}</p> : null}
                                {item.when ? <p className="nb-note">الميعاد: {item.when}</p> : null}
                                {item.note ? <p className="nb-card-text">{item.note}</p> : null}
                                <p className="nb-meta">{item.name}</p>
                                {item.mine ? (
                                    <div className="nb-card-actions">
                                        <button type="button" className="nb-btn is-soft" disabled={busyId === item.id}
                                            onClick={() => act('event', item.id, 'close')}>
                                            <Icon name="trash" size={14} /><span>احذف المناسبة</span>
                                        </button>
                                    </div>
                                ) : null}
                                <NbComments kind="event" itemId={item.id} count={item.comments_count ?? 0} ctx={ctx} onChanged={load} />
                            </li>
                        ))}
                    </ul>
                ) : empty('مفيش مناسبات منشورة دلوقتي.')}
            </>
        );
    };

    const renderCare = () => {
        const items = data?.care ?? [];
        return (
            <>
                {form === 'care' ? (
                    <NbForm title="اطمن على أبوك" submitLabel="اطلب من الجيران" onClose={() => setForm(null)}
                        fields={[
                            { key: 'elder', label: 'اسم الكبير', placeholder: 'مثال: الحاج محمد' },
                            { key: 'address', label: 'العنوان', placeholder: 'الشارع أو المكان في المنطقة' },
                            { key: 'request', label: 'محتاج إيه؟', placeholder: 'مثال: زيارة واطمن عليه أو توصيل طلبية', multiline: true },
                            { key: 'contact', label: 'رقم للتواصل (اختياري)', placeholder: '0xxxxxxxxx', numeric: true },
                        ]}
                        onSubmit={(values) => {
                            if (!(values.elder ?? '').trim()) { ctx.toast('اكتب اسم الكبير'); throw new Error('elder'); }
                            return post('care', {
                                elder: values.elder, address: values.address ?? '', request: values.request ?? '',
                                contact: values.contact ?? '', photo: values.photo ?? '',
                            }, 'nbc');
                        }} />
                ) : (
                    <button type="button" className="mw-btn mw-btn-primary is-full" onClick={() => setForm('care')}>
                        <Icon name="heart" size={17} /><span>اطلب حد يطمن على كبير في المنطقة</span>
                    </button>
                )}
                {items.length ? (
                    <ul className="nb-list">
                        {items.map((item) => (
                            <li key={item.id} className="nb-card">
                                <div className="nb-card-top">
                                    <b className="nb-card-title">{item.elder}</b>
                                    <span className="nb-meta">{timeAgo(item.created_at)}</span>
                                </div>
                                <NbPhoto photo={item.photo} />
                                {item.address ? <p className="nb-note">العنوان: {item.address}</p> : null}
                                {item.request ? <p className="nb-card-text">{item.request}</p> : null}
                                <p className="nb-meta">الطالب: {item.name}</p>
                                {item.helps.length ? (
                                    <ul className="nb-helps">
                                        {item.helps.map((help) => (
                                            <li key={help.name}>
                                                <span>{help.name}</span>
                                                <span className={help.done ? 'nb-help-done' : 'nb-help-wait'}>
                                                    {help.done ? 'زار واطمن ✓' : 'متطوع'}
                                                </span>
                                            </li>
                                        ))}
                                    </ul>
                                ) : null}
                                <div className="nb-card-actions">
                                    <CallBtn phone={item.contact} />
                                    {!item.mine ? (
                                        item.helped ? (
                                            <>
                                                <button type="button" className="nb-btn is-primary" disabled={busyId === item.id}
                                                    onClick={() => act('care', item.id, 'done')}>
                                                    <Icon name="check" size={14} /><span>زرته واطمنت عليه</span>
                                                </button>
                                                <button type="button" className="nb-btn is-soft" disabled={busyId === item.id}
                                                    onClick={() => act('care', item.id, 'leave')}>
                                                    <Icon name="close" size={14} /><span>مش هقدر</span>
                                                </button>
                                            </>
                                        ) : (
                                            <button type="button" className="nb-btn is-primary" disabled={busyId === item.id}
                                                onClick={() => act('care', item.id, 'join')}>
                                                <Icon name="heart" size={14} /><span>أنا هروح</span>
                                            </button>
                                        )
                                    ) : (
                                        <button type="button" className="nb-btn is-soft" disabled={busyId === item.id}
                                            onClick={() => act('care', item.id, 'close')}>
                                            <Icon name="check" size={14} /><span>تم • اقفل الطلب</span>
                                        </button>
                                    )}
                                </div>
                                <NbComments kind="care" itemId={item.id} count={item.comments_count ?? 0} ctx={ctx} onChanged={load} />
                            </li>
                        ))}
                    </ul>
                ) : empty('مفيش طلبات دلوقتي. لو فيه كبير في المنطقة محتاج زيارة أو طلبية اطلب من الجيران.')}
            </>
        );
    };

    const renderVerified = () => {
        const party = verified?.party ?? [];
        const all = verified?.verified ?? [];
        return (
            <>
                <div className="nb-verified-intro">
                    <span className="nb-verified-badge"><Icon name="shield" size={14} /><span>موثّق</span></span>
                    <p>التقييم بيتحسب «موثّق» لما الطرفين يأكدوا التعامل: صاحب التقييم يأكد، وصاحب المحل يأكد.</p>
                </div>
                {party.length ? (
                    <ul className="nb-list">
                        {party.map((item) => (
                            <li key={item.review_id} className="nb-card">
                                <div className="nb-card-top">
                                    <b className="nb-card-title">{item.shop || 'محل'}</b>
                                    {item.verified ? (
                                        <span className="nb-verified-badge"><Icon name="shield" size={13} /><span>موثّق</span></span>
                                    ) : (
                                        <span className="nb-tag is-wait">مستني تأكيد</span>
                                    )}
                                </div>
                                <Stars value={item.stars} />
                                {item.body ? <p className="nb-card-text">{item.body}</p> : null}
                                <p className="nb-meta">
                                    {item.role === 'customer' ? 'تقييمك للمحل' : 'تقييم عميل لمحلك'}
                                    {' · '}{item.author || 'عميل'} · {timeAgo(item.created_at)}
                                </p>
                                <p className="nb-progress">
                                    <span>العميل: {item.customer_ok ? 'أكّد ✓' : 'لسه'}</span>
                                    <span>المحل: {item.shop_ok ? 'أكّد ✓' : 'لسه'}</span>
                                </p>
                                {!item.verified ? (
                                    <div className="nb-card-actions">
                                        {item.role === 'customer' && !item.customer_ok ? (
                                            <button type="button" className="nb-btn is-primary" disabled={busyId === item.review_id}
                                                onClick={() => confirmReview(item.review_id)}>
                                                <Icon name="check" size={14} /><span>أكد إنك تعاملت مع المحل</span>
                                            </button>
                                        ) : null}
                                        {item.role === 'shop' && !item.shop_ok ? (
                                            <button type="button" className="nb-btn is-primary" disabled={busyId === item.review_id}
                                                onClick={() => confirmReview(item.review_id)}>
                                                <Icon name="check" size={14} /><span>أكد إن العميل ده تعامل معاك</span>
                                            </button>
                                        ) : null}
                                    </div>
                                ) : null}
                            </li>
                        ))}
                    </ul>
                ) : empty('لسه مفيش تقييمات ليك كعميل أو صاحب محل. أول ما تقيّم محل أو حد يقيّم محلك هيظهر هنا.')}

                <h3 className="nb-sub">تقييمات موثّقة</h3>
                {all.length ? (
                    <ul className="nb-list">
                        {all.map((item) => (
                            <li key={item.review_id} className="nb-card">
                                <div className="nb-card-top">
                                    <b className="nb-card-title">{item.shop || 'محل'}</b>
                                    <span className="nb-verified-badge"><Icon name="shield" size={13} /><span>موثّق</span></span>
                                </div>
                                <Stars value={item.stars} />
                                {item.body ? <p className="nb-card-text">{item.body}</p> : null}
                                <p className="nb-meta">{item.author || 'عميل'} · {timeAgo(item.verified_at)}</p>
                            </li>
                        ))}
                    </ul>
                ) : empty('لسه مفيش تقييمات موثّقة.')}
            </>
        );
    };

    const renderTab = () => {
        if (tab === 'verified') return renderVerified();
        if (tab === 'alerts') return renderAlerts();
        if (tab === 'groups') return renderGroups();
        if (tab === 'trips') return renderTrips();
        if (tab === 'offers') return renderOffers();
        if (tab === 'queue') return renderQueue();
        if (tab === 'jobs') return renderJobs();
        if (tab === 'lost') return renderLost();
        if (tab === 'events') return renderEvents();
        return renderCare();
    };

    const countOf = (id: SectionId): number => {
        if (!data) return 0;
        if (id === 'alerts') return data.alerts.length;
        if (id === 'groups') return data.groups.length;
        if (id === 'trips') return data.trips.length;
        if (id === 'offers') return data.offers.length;
        if (id === 'queue') return data.queue.length;
        if (id === 'jobs') return data.jobs.length;
        if (id === 'lost') return data.lost.length;
        if (id === 'events') return data.events.length;
        return data.care.length;
    };

    const headTitle = tab === null ? 'خدمات الجيران' : tab === 'verified' ? 'تقييم موثّق' : sectionById(tab).label;
    const headNote = tab === null ? 'كل حاجة بتهم أهل المنطقة في مكان واحد' : tab === 'verified' ? 'تأكيد التعامل من الطرفين' : sectionById(tab).note;

    return (
        <div className="mw-screen nb-screen">
            <header className="nb-head">
                <button type="button" className="mw-round is-plain" onClick={goBack} aria-label="رجوع">
                    <Icon name="back" size={20} className="mw-flip-x" />
                </button>
                <div className="nb-head-title">
                    <h2>{headTitle}</h2>
                    <p>{headNote}</p>
                </div>
                <button type="button" className="mw-icon-btn" onClick={load} aria-label="تحديث"><Icon name="refresh" size={18} /></button>
            </header>

            {failed && !data ? <p className="nb-empty">مش عارفين نجيب البيانات دلوقتي. جرّب تاني بعد شوية.</p> : null}
            {loading && !data ? <p className="nb-empty">بيلوّد دلوقتي…</p> : null}

            {tab === null ? (
                <>
                    {GROUPS.map((group) => (
                        <section key={group} className="nb-group">
                            <h3 className="nb-sub">{group}</h3>
                            <div className="nb-grid">
                                {SECTIONS.filter((item) => item.group === group).map((item) => (
                                    <button key={item.id} type="button" className="nb-tile" onClick={() => { setForm(null); setTab(item.id); }}>
                                        <span className="nb-tile-ic"><Icon name={item.icon} size={20} /></span>
                                        <span className="nb-tile-tx">
                                            <b>{item.label}</b>
                                            <small>{item.note}</small>
                                        </span>
                                        {countOf(item.id) > 0 ? <span className="nb-count">{countOf(item.id)}</span> : null}
                                    </button>
                                ))}
                            </div>
                        </section>
                    ))}
                    <section className="nb-group">
                        <h3 className="nb-sub">التقييم</h3>
                        <div className="nb-grid">
                            <button type="button" className="nb-tile" onClick={() => { setForm(null); setTab('verified'); }}>
                                <span className="nb-tile-ic"><Icon name="shield" size={20} /></span>
                                <span className="nb-tile-tx">
                                    <b>تقييم موثّق</b>
                                    <small>التأكيد من الطرفين قبل الشارة</small>
                                </span>
                                {(verified?.party.length ?? 0) > 0 ? <span className="nb-count">{verified?.party.length}</span> : null}
                            </button>
                        </div>
                    </section>
                    <p className="nb-fine">كل اللي بتنشره بيظهر لجيرانك في منطقة الموظفين بالاسم اللي اخترته في التطبيق. متكتبش أرقام أو تفاصيل مش عايز تظهر.</p>
                </>
            ) : null}

            {tab !== null ? renderTab() : null}
        </div>
    );
}
