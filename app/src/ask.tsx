import { useStickToBottom } from './sticky';
import React, { useEffect, useRef, useState } from 'react';
import { Icon } from './icons';
import type { AskThread, Ctx } from './store';
import { askOpen, askSend, askSendPhoto, deleteAskMessage, fetchAllShopAsks, fetchAskInbox, fetchOwnerThreads, runtime, type OwnerAskRow, type OwnerChatRow } from './supabaseLayer';
import { PhotoViewer } from './photoUI';
import { MsgDelete } from './msgDelete';
import { Btn } from './ui';
import { MessageText } from './linkify';
import { useOnce } from './once';
import { clearPhoneNotifications } from './push';
import { categories } from './data';

type AskRow = { id: string; mine: boolean; owner: boolean; text: string; photo?: string; when: string };

/** The private thread between one customer and one shop. Nobody else can open it. */
export function AskScreen({ ctx, threadId }: { ctx: Ctx; threadId: string }) {
    const [draft, setDraft] = useState('');
    const [messages, setMessages] = useState<AskRow[]>([]);
    const [owner, setOwner] = useState(false);
    const [admin, setAdmin] = useState(false);
    const [shopTitle, setShopTitle] = useState('');
    const [loading, setLoading] = useState(true);
    const [picking, setPicking] = useState(false);
    const [sendingPhoto, setSendingPhoto] = useState(false);
    const [viewing, setViewing] = useState<string | null>(null);
    const cameraInput = useRef<HTMLInputElement | null>(null);
    const galleryInput = useRef<HTMLInputElement | null>(null);
    const once = useOnce();
    const thread: AskThread | undefined = [...(ctx.state.asks ?? []), ...(ctx.state.shopAsks ?? [])].find((item) => item.id === threadId);

    useEffect(() => { clearPhoneNotifications(); }, [threadId]);

    useEffect(() => {
        let alive = true;
        void askOpen(threadId)
            .then((data) => {
                if (!alive) return;
                setMessages(data.messages);
                setOwner(data.owner);
                setAdmin(data.admin);
                const found = (ctx.shops ?? []).find((shop: { id: string; name: string }) => shop.id === data.shopId);
                if (found) setShopTitle(found.name);
            })
            .catch(() => undefined)
            .finally(() => { if (alive) setLoading(false); });
        return () => { alive = false; };
    }, [threadId]);

    const boxRef = useStickToBottom<HTMLDivElement>(messages.length, loading);

    const reload = async () => {
        const data = await askOpen(threadId);
        setMessages(data.messages);
        setOwner(data.owner);
        setAdmin(data.admin);
    };

    // بـولينج خفيف كل ٦ ثواني: الرد بيوصل من الطرف التاني وإحنا فاتحين الشات
    useEffect(() => {
        const timer = window.setInterval(() => {
            void askOpen(threadId)
                .then((data) => {
                    setMessages(data.messages);
                    setOwner(data.owner);
                    setAdmin(data.admin);
                })
                .catch(() => undefined);
        }, 6000);
        return () => window.clearInterval(timer);
    }, [threadId]);

    const send = async () => {
        const text = draft.trim();
        if (!text) return;
        setDraft('');
        try {
            await askSend(threadId, text);
            await reload();
        } catch (problem) {
            ctx.toast('الرسالة مابعتتش، جرّب تاني');
        }
    };

    /** A picture from the camera or the gallery: compressed on the phone, then sent like a message. */
    const sendPhoto = async (files: FileList | null) => {
        const file = files && files[0];
        if (!file) return;
        setPicking(false);
        setSendingPhoto(true);
        try {
            await askSendPhoto(threadId, file);
            await reload();
        } catch (problem) {
            ctx.toast('الصورة مابعتتش، جرّب تاني');
        }
        setSendingPhoto(false);
    };

    const remove = async (id: string) => {
        try {
            await deleteAskMessage(id);
            await reload();
            ctx.toast('الرسالة اتمسحت');
        } catch (problem) {
            ctx.toast('مش قادرين نمسح الرسالة، جرّب تاني');
        }
    };

    // المحل شايف العميل باسم «جار» — والرسالة اللي جاية من المحل هي «أنت» عنده
    const shopSide = owner || admin;
    const bubbleMine = (message: AskRow) => (shopSide ? message.owner : message.mine);
    const whoLabel = (message: AskRow) => (shopSide
        ? (message.owner ? 'أنت' : 'جار')
        : (message.owner ? 'المحل' : 'أنت'));
    const canDelete = (message: AskRow) => runtime.isOwner || message.mine || (shopSide && message.owner);

    return (
        <div className="mw-screen mw-chat">
            <div className="mw-chat-head">
                <button type="button" className="mw-icon-btn" onClick={() => ctx.go(owner || runtime.isOwner ? 'asks' : 'home')} aria-label="رجوع"><Icon name="back" size={20} className="mw-flip-x" /></button>
                <div className="mw-chat-title">
                    <b>{thread ? thread.shopName : (shopTitle || 'سؤال للمحل')}</b>
                    <span className="mw-muted">{owner ? 'إنت صاحب المحل' : admin ? 'شايفها كصاحب التطبيق' : 'بينك وبين المحل بس'}</span>
                </div>
                <span className="mw-icon-btn" aria-hidden="true"><Icon name="shield" size={18} /></span>
            </div>

            <p className="mw-chat-banner"><Icon name="shield" size={15} />{shopSide
                ? 'الكلام ده بين المحل والعميل بس. العميل بيظهر باسم «جار» من غير رقم ولا اسم.'
                : 'الكلام ده بينك وبين المحل بس. مش بيظهر في دردشة منطقتنا ولا لأي حد تاني.'}</p>

            <div className="mw-messages" ref={boxRef}>
                {loading ? <p className="mw-note">لحظة…</p> : null}
                {!loading && messages.length === 0 ? (
                    <p className="mw-note">لسه مفيش كلام. اكتب سؤالك للمحل وهو يرد عليك هنا.</p>
                ) : null}
                {messages.map((message) => (
                    <div key={message.id} className={bubbleMine(message) ? 'mw-msg is-mine' : 'mw-msg'}>
                        <div className="mw-msg-body">
                            <span className="mw-msg-name">{whoLabel(message)}</span>
                            <div className="mw-bubble">
                                {message.photo ? (
                                    <button type="button" className="mw-bubble-photo" onClick={() => setViewing(message.photo ?? null)} aria-label="تكبير الصورة">
                                        <img src={message.photo} alt="صورة" loading="lazy" />
                                    </button>
                                ) : (
                                    <MessageText text={message.text} />
                                )}
                            </div>
                            <span className="mw-msg-time">{message.when}</span>
                            {canDelete(message) ? <MsgDelete onDelete={() => remove(message.id)} /> : null}
                        </div>
                    </div>
                ))}
            </div>

            {(
                <>
                    <input ref={cameraInput} className="mw-file-input" type="file" accept="image/*" capture="environment"
                        onChange={(event) => { void sendPhoto(event.target.files); event.currentTarget.value = ''; }} />
                    <input ref={galleryInput} className="mw-file-input" type="file" accept="image/*"
                        onChange={(event) => { void sendPhoto(event.target.files); event.currentTarget.value = ''; }} />

                    {sendingPhoto ? <p className="mw-photo-busy">بنضغط الصورة وبنرفعها…</p> : null}

                    {picking ? (
                        <div className="mw-photo-pick">
                            <button type="button" className="mw-btn mw-btn-soft is-small" onClick={() => cameraInput.current?.click()}>
                                <Icon name="plus" size={15} /><span>كاميرا</span>
                            </button>
                            <button type="button" className="mw-btn mw-btn-soft is-small" onClick={() => galleryInput.current?.click()}>
                                <Icon name="image" size={15} /><span>من المعرض</span>
                            </button>
                            <button type="button" className="mw-btn mw-btn-outline is-small" onClick={() => setPicking(false)} aria-label="إلغاء">
                                <Icon name="close" size={15} />
                            </button>
                        </div>
                    ) : null}

                    <div className="mw-composer">
                        <button type="button" className="mw-send" onClick={once(() => { void send(); })} disabled={!draft.trim() || sendingPhoto} aria-label="إرسال"><Icon name="send" size={17} className="mw-flip-x" /></button>
                        <input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder={shopSide ? 'اكتب ردك للعميل…' : 'اكتب سؤالك للمحل…'} aria-label="رسالة" />
                        <button type="button" className="mw-photo-btn" onClick={() => setPicking((open) => !open)} disabled={sendingPhoto} aria-label="إرسال صورة">
                            <Icon name="image" size={19} />
                        </button>
                    </div>
                </>
            )}

            {viewing ? <PhotoViewer url={viewing} onClose={() => setViewing(null)} /> : null}
        </div>
    );
}

/**
 * صندوق رسايل المحل — شاشة ثابتة صاحب المحل يقدر يفتحها في أي وقت.
 * كل محادثة جاتله من عميل بتفضل هنا: آخر رسالة، وقتها، وعدد اللي لسه مقروء.
 * صاحب التطبيق بيشوف فوقها محادثات كل محلات المنطقة، عشان أي رسالة توصله تفضل في قايمة.
 */
export function AskInboxScreen({ ctx }: { ctx: Ctx }) {
    const [loading, setLoading] = useState(true);
    const [failed, setFailed] = useState(false);
    // «رسايلي»: نفس قايمة «كل المحادثات» بس المفلتر منها اللي جاي لصاحب التطبيق نفسه
    const [mineThreads, setMineThreads] = useState<OwnerChatRow[] | null>(null);

    // القايمة بتتقرا من السيرفر كل مرة الشاشة تفتح — مش من حالة قديمة محفوظة من أول تشغيل
    useEffect(() => {
        let alive = true;
        setLoading(true);
        void fetchAskInbox()
            .then((fresh) => {
                if (!alive) return;
                ctx.update((current) => ({ ...current, asks: fresh.mine, shopAsks: fresh.shop, adminAsks: fresh.admin }));
                setFailed(false);
            })
            .catch(() => { if (alive) setFailed(true); })
            .finally(() => { if (alive) setLoading(false); });
        if (runtime.isOwner) {
            void fetchOwnerThreads()
                .then((rows) => { if (alive) setMineThreads(rows.filter((row) => row.mine)); })
                .catch(() => { if (alive) setMineThreads([]); });
        }
        return () => { alive = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // بـولينج خفيف كل ٦ ثواني: قايمة الرسايل تفضل حية والشاشة مفتوحة
    useEffect(() => {
        const timer = window.setInterval(() => {
            void fetchAskInbox()
                .then((fresh) => {
                    ctx.update((current) => ({ ...current, asks: fresh.mine, shopAsks: fresh.shop, adminAsks: fresh.admin }));
                    setFailed(false);
                })
                .catch(() => undefined);
            if (runtime.isOwner) {
                void fetchOwnerThreads()
                    .then((rows) => setMineThreads(rows.filter((row) => row.mine)))
                    .catch(() => undefined);
            }
        }, 6000);
        return () => window.clearInterval(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const shopThreads = ctx.state.shopAsks ?? [];
    const adminThreads = (ctx.state.adminAsks ?? []).filter((item) => !shopThreads.some((own) => own.id === item.id));
    const mineList = mineThreads ?? [];
    const total = [...shopThreads, ...adminThreads].reduce((sum, item) => sum + item.unread, 0)
        + mineList.reduce((sum, item) => sum + item.unread, 0);

    const row = (item: AskThread, withShop: boolean) => (
        <button type="button" key={item.id} className="mw-line-item mw-ask-thread" onClick={() => ctx.go('ask', item.id)}>
            <span className="mw-ask-avatar" aria-hidden="true"><Icon name="user" size={17} /></span>
            <div>
                <b>{item.person ?? 'جار'}{withShop ? <span className="mw-ask-cat">{item.shopName}</span> : null}</b>
                <p>{item.last || 'لسه مفيش رسالة'}</p>
                <span className="mw-muted">{item.when}</span>
            </div>
            {item.unread ? <span className="mw-ask-badge">{item.unread}</span> : null}
        </button>
    );

    return (
        <div className="mw-screen">
            <div className="mw-chat-head">
                <button type="button" className="mw-icon-btn" onClick={() => ctx.go('account')} aria-label="رجوع"><Icon name="back" size={20} className="mw-flip-x" /></button>
                <div className="mw-chat-title">
                    <b>رسايل محلي</b>
                    <span className="mw-muted">
                        {loading ? 'بنجيب الرسايل…' : (total ? `${total} رسالة جديدة` : `${shopThreads.length + adminThreads.length} محادثة`)}
                    </span>
                </div>
                <button type="button" className="mw-icon-btn" aria-label="تحديث" onClick={() => {
                    setLoading(true);
                    void fetchAskInbox().then((fresh) => {
                        ctx.update((current) => ({ ...current, asks: fresh.mine, shopAsks: fresh.shop, adminAsks: fresh.admin }));
                        setFailed(false);
                    }).catch(() => setFailed(true)).finally(() => setLoading(false));
                }}><Icon name="refresh" size={18} /></button>
            </div>
            <div className="mw-screen-pad">
                {failed ? <p className="mw-note">مش قادرين نجيب الرسايل دلوقتي. دوس تحديث وجرّب تاني.</p> : null}

                {runtime.isOwner ? (
                    <>
                        <p className="mw-ask-section">رسايلي</p>
                        {mineList.map((row) => (
                            <button type="button" key={row.kind + row.id} className="mw-line-item mw-ask-thread"
                                onClick={() => {
                                    if (row.kind === 'support' && row.person) { ctx.openPersonChat(row.person, 'asks'); return; }
                                    if (row.kind === 'dm') { ctx.openDm(row.id); return; }
                                    ctx.go('allchats');
                                }}>
                                <span className="mw-ask-avatar" aria-hidden="true"><Icon name="user" size={17} /></span>
                                <div>
                                    <b>{row.party}{row.kind === 'support' ? <span className="mw-ask-cat">الدعم</span> : null}</b>
                                    <p>{row.last || 'لسه مفيش رسالة'}</p>
                                    <span className="mw-muted">{row.when}</span>
                                </div>
                                {row.unread ? <span className="mw-ask-badge">{row.unread}</span> : null}
                            </button>
                        ))}
                        {mineThreads && mineList.length === 0 ? (
                            <p className="mw-note mw-fine">لسه محدش كلّمك على الخاص. أي حد يبعتلك، هتلاقيه هنا.</p>
                        ) : null}
                    </>
                ) : null}

                {shopThreads.length ? (
                    <>
                        <p className="mw-ask-section">محلي</p>
                        {shopThreads.map((item) => row(item, false))}
                    </>
                ) : null}

                {adminThreads.length ? (
                    <>
                        <p className="mw-ask-section">محلات المنطقة</p>
                        {adminThreads.map((item) => row(item, true))}
                    </>
                ) : null}

                {!loading && !failed && shopThreads.length === 0 && adminThreads.length === 0 ? (
                    <div className="mw-ask-empty">
                        <span className="mw-ask-empty-icon" aria-hidden="true"><Icon name="chat" size={26} /></span>
                        <b>لسه مفيش رسايل</b>
                        <p>أول ما حد يكلّم محلك، المحادثة هتظهر هنا وتفضل موجودة — مش إشعار بيطير.</p>
                    </div>
                ) : null}

                <p className="mw-note mw-fine">المحادثات دي خاصة: العميل بيظهر باسم «جار» بس، من غير رقم ولا اسم، والكلام مش بيظهر في دردشة منطقتنا.</p>
            </div>
        </div>
    );
}

/** صاحب التطبيق وحده: كل محادثة بين واحد ومحل، في كل الأقسام، الأحدث الأول. */
export function OwnerAsksScreen({ ctx }: { ctx: Ctx }) {
    const [rows, setRows] = useState<OwnerAskRow[] | null>(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        let alive = true;
        void fetchAllShopAsks()
            .then((list) => { if (alive) setRows(list); })
            .catch(() => { if (alive) { setRows([]); setFailed(true); } });
        return () => { alive = false; };
    }, []);

    // بـولينج خفيف كل ٦ ثواني: المحادثات الجديدة تبان من غير ما تفتح الشاشة من الأول
    useEffect(() => {
        const timer = window.setInterval(() => {
            void fetchAllShopAsks()
                .then((list) => setRows(list))
                .catch(() => undefined);
        }, 6000);
        return () => window.clearInterval(timer);
    }, []);

    const label = (id: string) => categories.find((item) => item.id === id)?.label ?? id;

    return (
        <div className="mw-screen">
            <div className="mw-chat-head">
                <button type="button" className="mw-icon-btn" onClick={() => ctx.go('account')} aria-label="رجوع"><Icon name="back" size={20} className="mw-flip-x" /></button>
                <div className="mw-chat-title">
                    <b>رسايل المحلات</b>
                    <span className="mw-muted">{rows ? `${rows.length} محادثة` : 'لحظة…'}</span>
                </div>
                <span className="mw-icon-btn" aria-hidden="true"><Icon name="chat" size={18} /></span>
            </div>
            <div className="mw-screen-pad">
                <p className="mw-note mw-fine">كل كلام الناس مع المحلات في كل الأقسام. الشاشة دي ليك لوحدك.</p>
                {failed ? <p className="mw-note">مش قادرين نجيب المحادثات دلوقتي. اسحب لتحت وجرّب تاني.</p> : null}
                {rows && rows.length === 0 && !failed ? (
                    <p className="mw-note">لسه مفيش أي حد كلّم أي محل.</p>
                ) : null}
                {rows ? rows.map((row) => (
                    <button type="button" key={row.id} className="mw-line-item mw-ask-row" onClick={() => ctx.go('ask', row.id)}>
                        <div>
                            <b>{row.person}</b>
                            <p>{row.shop} <span className="mw-ask-cat">{label(row.category)}</span></p>
                            <span className="mw-muted">{row.last ? row.last.slice(0, 70) : 'لسه مفيش رسالة'} · {row.when}</span>
                        </div>
                        <Icon name="chevron" size={16} className="mw-flip" />
                    </button>
                )) : null}
            </div>
        </div>
    );
}
