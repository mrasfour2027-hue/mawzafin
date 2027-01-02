import React, { useEffect, useRef, useState } from 'react';
import { Icon } from './icons';
import { area } from './data';
import type { Ctx } from './store';
import { runtime, openDmWithPerson, sendChatMedia, deleteChatMessage, deleteDmMessage, openDmFromMessage, fetchDmThread, sendDmMessage, fetchDmList, fetchOnlinePeople, markChatRead, setChatTyping, fetchChatPresence, chatFailures, retryChatMessage, subscribeSync } from './supabaseLayer';
import type { ChatPresence } from './supabaseLayer';
import type { DmThread, DmSummary, OnlinePerson } from './supabaseLayer';
import { timeAgo } from './supabaseLayer';
import { useStickToBottom } from './sticky';
import { newId, registerInnerBack } from './store';
import { Avatar, Btn, Panel } from './ui';
import { markSeen, newestAt } from './unread';
import { MessageText } from './linkify';
import { activeCount } from './arabic';
import { useOnce } from './once';
import { MsgDelete } from './msgDelete';
import { clearPhoneNotifications } from './push';
import { pushSupported } from './push';
import { SupportPanel } from './support';
import { joinedLabel } from './location';
// نفس توكنز ورق الكرافت بتاع «رسايلي» + الشكل الجديد لسطح دردشة منطقتنا
import './chatsWA.css';
import './chatKraft.css';

const emojis = ['👍', '🙏', '😊', '❤️', '🔥', '😂', '☕', '🌙'];

export function ChatScreen({ ctx }: { ctx: Ctx }) {
    const [mediaBusy, setMediaBusy] = useState(false);
    const [draft, setDraft] = useState('');
    const [showEmoji, setShowEmoji] = useState(false);
    const [panel, setPanel] = useState<'settings' | null>(null);
    const [support, setSupport] = useState(false);
    const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
    // فتح الدرشة يعني إن الإشعارات اللي عليها اتشافت: تتشال من شريط الموبايل
    useEffect(() => { clearPhoneNotifications(); }, []);
    // درشة خاصة بين شخصين بس: بتتفتح من الضغط على اسم صاحب الرسالة
    const [dm, setDm] = useState<DmThread | null>(null);
    const [dmDraft, setDmDraft] = useState('');
    const [dmList, setDmList] = useState<DmSummary[] | null>(null);
    const [dmPanel, setDmPanel] = useState(false);
    const [online, setOnline] = useState<OnlinePerson[] | null>(null);
    const [onlinePanel, setOnlinePanel] = useState(false);
    // قراءة الرسايل و«بيكتب…» — بتتقرا بس والشاشة مفتوحة
    const [presence, setPresence] = useState<ChatPresence>({ reads: [], typing: [] });
    const [dmPresence, setDmPresence] = useState<ChatPresence>({ reads: [], typing: [] });
    const typingSent = useRef(0);
    // أي درشة خاصة تفتح على آخر رسالة
    const dmBox = useStickToBottom<HTMLDivElement>(dm?.messages.length ?? 0);

    const openDm = async (messageId: string) => {
        const thread = await openDmFromMessage(messageId);
        if (!thread) { ctx.toast('مش قادرين نفتح الدرشة الخاصة، جرّب تاني'); return; }
        setDm(thread);
        setDmPanel(false);
        setDmDraft('');
    };

    const sendDm = async () => {
        const text = dmDraft.trim();
        if (!text || !dm) return;
        setDmDraft('');
        const ok = await sendDmMessage(dm.id, text);
        if (!ok) { ctx.toast('الرسالة مابعتتش، جرّب تاني'); setDmDraft(text); return; }
        const fresh = await fetchDmThread(dm.id);
        if (fresh) setDm(fresh);
    };

    const openDmThread = async (dmId: string) => {
        const thread = await fetchDmThread(dmId);
        if (!thread) { ctx.toast('مش قادرين نفتح الدرشة الخاصة، جرّب تاني'); return; }
        setDm(thread);
        setDmPanel(false);
        setDmDraft('');
    };

    const showDmList = async () => {
        setDmList(await fetchDmList());
        setDmPanel(true);
    };

    const showOnline = async () => {
        const people = await fetchOnlinePeople();
        if (people === null) { ctx.toast('قايمة المتصلين لصاحب التطبيق بس'); return; }
        setOnline(people);
        setOnlinePanel(true);
    };

    // الدرشة العامة: بنعلّم إننا قرينا، ونسأل مين بيكتب ومين قرا
    useEffect(() => {
        if (dm) return;
        let alive = true;
        const tick = async () => {
            await markChatRead();
            const next = await fetchChatPresence('public');
            if (alive && next) setPresence(next);
        };
        void tick();
        const timer = window.setInterval(() => { void tick(); }, 6000);
        return () => { alive = false; window.clearInterval(timer); };
    }, [dm?.id]);

    // الخيط الخاص: نفس الحكاية بس على الخيط
    useEffect(() => {
        if (!dm) return;
        const id = dm.id;
        let alive = true;
        const tick = async () => {
            const next = await fetchChatPresence(id);
            if (alive && next) setDmPresence(next);
        };
        void tick();
        const timer = window.setInterval(() => { void tick(); }, 5000);
        return () => { alive = false; window.clearInterval(timer); };
    }, [dm?.id]);

    // زر الرجوع يقفل المحادثة الخاصة المفتوحة الأول، مش شاشة الدردشة كلها
    useEffect(() => {
        if (!dm) return;
        return registerInnerBack(() => {
            setDm(null);
            setDmDraft('');
            return true;
        });
    }, [dm?.id]);

    const typingNow = (list: { name: string | null; owner: boolean }[]) => {
        if (!list.length) return '';
        const first = list[0];
        // اسم مختصر عشان يبان في الهيدر الضيق
        const short = String(first.name || 'حد').trim().split(/\s+/).slice(0, 1).join(' ');
        if (runtime.isOwner) return `${short} بيكتب…`;
        return list.length > 1 ? `${list.length} بيكتبوا…` : 'حد بيكتب…';
    };

    // الخيط بيتحدّث لوحده وهو مفتوح، عشان الرد يظهر من غير ما تقفل وتفتح
    useEffect(() => {
        if (!dm) return;
        const id = dm.id;
        const timer = window.setInterval(() => {
            void fetchDmThread(id).then((fresh) => {
                if (fresh) setDm((current) => (current && current.id === fresh.id ? fresh : current));
            });
        }, 15000);
        return () => window.clearInterval(timer);
    }, [dm?.id]);
    const removeDmMessage = async (id: string) => {
        try {
            await deleteDmMessage(id);
            setDm((current) => current ? { ...current, messages: current.messages.filter((message) => message.id !== id) } : current);
            ctx.toast('الرسالة اتمسحت');
        } catch (problem) {
            ctx.toast('مش قادرين نمسح الرسالة، جرّب تاني');
        }
    };
    const removeMessage = async (id: string) => {
        setConfirmDelete(null);
        try {
            await deleteChatMessage(id);
            // Gone for good: the message leaves the thread for everyone, not just a «اتمسحت» line.
            ctx.update((state) => ({ ...state, chat: state.chat.filter((message) => message.id !== id) }));
            ctx.toast('الرسالة اتمسحت');
        } catch (problem) {
            const reason = String((problem as Error)?.message || '');
            const why = reason.includes('NO_SESSION') ? 'الجلسة انتهت، اقفل التطبيق وافتحه'
                : reason.includes('NOT_OWNER') ? 'الحساب ده مش صاحب التطبيق'
                    : reason.includes('NOT_FOUND') ? 'الرسالة مش موجودة'
                        : 'جرّب تاني';
            ctx.toast(`مش قادرين نمسح الرسالة (${why})`);
        }
    };
    // The thread opens on the newest message, and follows new ones only while the
    // person is already at the bottom: reading older messages is never interrupted.
    const bottom = useRef<HTMLDivElement | null>(null);
    const list = useRef<HTMLDivElement | null>(null);
    const atBottom = useRef(true);
    // «رسالة جديدة»: رسائل وصلت وإنت بتقرا فوق، من غير ما الشاشة تتخطف منك.
    const [fresh, setFresh] = useState(0);
    const seenCount = useRef(ctx.state.chat.length);
    // الشات مربع قصير دلوقتي، فالscroll جوّاه مش في الصفحة
    const toBottom = (smooth: boolean) => {
        const box = list.current;
        if (!box) return;
        try {
            box.scrollTo({ top: box.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
        } catch {
            box.scrollTop = box.scrollHeight;
        }
    };
    useEffect(() => {
        const box = list.current;
        if (!box) return;
        const look = () => {
            atBottom.current = box.scrollHeight - box.scrollTop - box.clientHeight < 90;
            if (atBottom.current) setFresh((count) => (count ? 0 : count));
            // التدرّج فوق الصندوق بيشتغل بس بعد ما تنزل من أول الخيط، فأول رسالة تفضل كاملة
            box.classList.toggle('is-scrolled', box.scrollTop > 6);
        };
        look();
        box.addEventListener('scroll', look, { passive: true });
        return () => box.removeEventListener('scroll', look);
    }, []);
    useEffect(() => {
        if (!atBottom.current) return;
        toBottom(false);
    }, [ctx.state.chat.length]);

    useEffect(() => {
        const grew = ctx.state.chat.length - seenCount.current;
        seenCount.current = ctx.state.chat.length;
        if (grew > 0 && !atBottom.current) setFresh((count) => count + grew);
    }, [ctx.state.chat.length]);

    const once = useOnce();

    // A bubble that never reached the server says so on itself, and a tap sends it again.
    const [unsent, setUnsent] = useState<string[]>(() => Array.from(chatFailures));
    useEffect(() => subscribeSync(() => setUnsent(Array.from(chatFailures))), []);


    // Inside the chat means caught up: the dot never shows while this screen is open.
    useEffect(() => {
        markSeen('chat', newestAt(ctx.state.chat));
    }, [ctx.state.chat]);

    // First paint of the thread: land on the newest message, not the top.
    useEffect(() => {
        const jump = () => toBottom(false);
        jump();
        const timer = window.setTimeout(jump, 120);
        return () => window.clearTimeout(timer);
    }, []);

    /** من قايمة المتصلين: يفتح الشات الخاص مع الشخص ده (أو يعمله أول مرة). */
    const openChatWith = async (person: OnlinePerson) => {
        if (!runtime.isOwner || !person.id) { ctx.toast('الشات الخاص لصاحب التطبيق بس'); return; }
        if (person.owner) { ctx.toast('ده حسابك إنت'); return; }
        try {
            const threadId = await openDmWithPerson(person.id);
            const thread = await fetchDmThread(threadId);
            if (!thread) throw new Error('NO_THREAD');
            setOnlinePanel(false);
            setDm(thread);
        } catch (problem) {
            ctx.toast('مش قادرين نفتح الشات دلوقتي، جرّب تاني');
        }
    };

    const pickMedia = async (file: File | null | undefined) => {
        if (!file || mediaBusy) return;
        setMediaBusy(true);
        try {
            await sendChatMedia(file);
            ctx.toast('اتبعتت');
        } catch (problem) {
            const reason = String(problem);
            ctx.toast(reason.includes('TOO_BIG') ? 'الفيديو كبير، جرّب واحد أقصر'
                : reason.includes('OWNER_ONLY') ? 'الصور والفيديو لصاحب التطبيق بس'
                    : 'مقدرناش نرفع الملف، جرّب تاني');
        } finally {
            setMediaBusy(false);
        }
    };

    const send = () => {
        const text = draft.trim();
        if (!text) return;
        ctx.update((state) => ({
            ...state,
            chat: [...state.chat, { id: newId('msg'), author: 'مجهول الهوية', mine: true, text, when: 'الآن' }],
        }));
        setDraft('');
        setShowEmoji(false);
    };

    const toggle = (key: 'anonymous' | 'chatNotifs') => {
        ctx.update((state) => ({ ...state, profile: { ...state.profile, [key]: !state.profile[key] } }));
    };

    // Pins are not part of the open neighbourhood chat any more: old pin-only
    // messages stop showing, and any pin on a text message is ignored.
    // a message the owner removed is gone for everyone, so it is filtered out here
    const visible = ctx.state.chat.filter((message) => !message.deleted && (message.text || message.photo));

    const clearMine = () => {
        ctx.update((state) => ({ ...state, chat: state.chat.filter((message) => !message.mine) }));
        setPanel(null);
        ctx.toast('اتمسحت رسائلك من الدردشة');
    };

    if (dm) {
        const peer = dm.peer || 'مجهول الهوية';
        return (
            <div className="mw-screen mw-chat">
                <div className="mw-chat-head">
                    <button type="button" className="mw-icon-btn" onClick={() => setDm(null)} aria-label="رجوع"><Icon name="back" size={20} className="mw-flip-x" /></button>
                    <div className="mw-chat-title">
                        <b>{peer}</b>
                        <span className="mw-live">{typingNow(dmPresence.typing) || (dm.peer_online ? 'متصل دلوقتي' : 'دردشة خاصة')}</span>
                    </div>
                </div>
                <p className="mw-chat-banner"><Icon name="shield" size={15} />دردشة خاصة بينك وبين {peer} · محدش تالت بيشوفها</p>
                <div className="mw-messages" ref={dmBox}>
                    {dm.messages.length === 0 ? (
                        <div className="mw-empty">
                            <Icon name="chat" size={22} />
                            <b>لسه مفيش رسايل</b>
                            <p>اكتب أول رسالة، وهي توصل لـ{peer} لوحده.</p>
                        </div>
                    ) : dm.messages.map((message) => (
                        <div key={message.id} className={message.mine ? 'mw-msg is-mine' : 'mw-msg'}>
                            <Avatar name={message.mine ? 'أنت' : peer} size={30} muted={!message.mine} />
                            <div className="mw-msg-body">
                                <span className="mw-msg-name">{message.mine ? 'أنت' : peer}</span>
                                <div className="mw-bubble"><MessageText text={message.body} /></div>
                                <span className="mw-msg-time">{timeAgo(message.at)}{message.mine ? (message.seen ? ' · اتقرت' : ' · وصلت') : ''}</span>
                                {message.mine ? <MsgDelete onDelete={() => removeDmMessage(message.id)} /> : null}
                            </div>
                        </div>
                    ))}
                </div>
                <div className="mw-composer">
                    <button type="button" className="mw-send" onClick={() => { void sendDm(); }} disabled={!dmDraft.trim()} aria-label="إرسال"><Icon name="send" size={17} className="mw-flip-x" /></button>
                    <input value={dmDraft} onChange={(event) => {
                        setDmDraft(event.target.value);
                        const now = Date.now();
                        if (event.target.value.trim() && now - typingSent.current > 3500) {
                            typingSent.current = now;
                            void setChatTyping(dm.id);
                        }
                    }}
                        onKeyDown={(event) => { if (event.key === 'Enter') void sendDm(); }}
                        placeholder="اكتب رسالة خاصة..." aria-label="رسالة خاصة" />
                </div>
            </div>
        );
    }

    return (
        <div className="mw-screen mw-chat">
            <div className="mw-chat-head">
                <button type="button" className="mw-icon-btn" onClick={() => setPanel(panel === 'settings' ? null : 'settings')} aria-label="إعدادات الدردشة">
                    <Icon name="gear" size={19} />
                </button>
                <div className="mw-chat-title">
                    <b>دردشة منطقتنا</b>
                    {presence.typing.length ? (
                        <span className="mw-live mw-typing">{typingNow(presence.typing)}</span>
                    ) : runtime.isOwner ? (
                        <button type="button" className="mw-live mw-live-btn" onClick={() => { void showOnline(); }} aria-label="مين متصل دلوقتي">
                            <span />{activeCount(runtime.activeNow || area.activeNow)}
                        </button>
                    ) : (
                        <span className="mw-live"><span />{activeCount(runtime.activeNow || area.activeNow)}</span>
                    )}
                </div>
                <button type="button" className="mw-icon-btn" onClick={() => { void showDmList(); }} aria-label="الرسايل الخاصة"><Icon name="chat" size={19} /></button>
                <button type="button" className="mw-icon-btn" onClick={() => setSupport(true)} aria-label="الدعم"><Icon name="mail" size={19} /></button>
                <button type="button" className="mw-icon-btn" onClick={() => ctx.go('home')} aria-label="رجوع"><Icon name="back" size={20} className="mw-flip-x" /></button>
            </div>

            {panel === 'settings' ? (
                <Panel title="إعدادات الدردشة" subtitle="الخصوصية والإشعارات" onClose={() => setPanel(null)}>
                    <button type="button" className="mw-toggle-row" onClick={() => toggle('anonymous')}>
                        <span><b>أظهرني كمجهول</b><em>اسمك مش بيظهر لأي حد في الدردشة</em></span>
                        <span className={ctx.state.profile.anonymous ? 'mw-switch is-on' : 'mw-switch'}><span /></span>
                    </button>
                    {pushSupported() ? (
                        <button type="button" className="mw-toggle-row" onClick={() => toggle('chatNotifs')}>
                            <span><b>إشعارات الدردشة</b><em>إشعار لما حد يرد في دردشة منطقتنا</em></span>
                            <span className={ctx.state.profile.chatNotifs ? 'mw-switch is-on' : 'mw-switch'}><span /></span>
                        </button>
                    ) : (
                        <div className="mw-toggle-row">
                            <span><b>إشعارات الدردشة</b><em>الإشعارات في تطبيق الأندرويد بس. نزّل التطبيق من mrasfour2027-hue.github.io/mawzafin/download/.</em></span>
                            <a className="mw-btn mw-btn-soft is-small" href="https://mrasfour2027-hue.github.io/mawzafin/download/" target="_blank" rel="noreferrer">
                                <Icon name="phone" size={15} /><span>نزّل التطبيق</span>
                            </a>
                        </div>
                    )}
                    <button type="button" className="mw-toggle-row" onClick={() => { setPanel(null); setSupport(true); }}>
                        <span><b>تواصل معنا</b><em>ابعت لصاحب التطبيق من جوّه التطبيق، وهو بيرد عليك هنا</em></span>
                        <Icon name="mail" size={18} />
                    </button>
                    <Btn variant="outline" small icon="trash" onClick={clearMine}>امسح رسائلي</Btn>
                </Panel>
            ) : null}


            {support ? <SupportPanel ctx={ctx} onClose={() => setSupport(false)} /> : null}

            {onlinePanel ? (
                <Panel title="مين متصل دلوقتي" subtitle="آخر ١٥ دقيقة · لصاحب التطبيق بس" onClose={() => setOnlinePanel(false)}>
                    {online === null ? <p className="mw-chat-intro-line">بنجيب القايمة...</p>
                        : online.length === 0 ? <p className="mw-chat-intro-line">مفيش حد متصل دلوقتي.</p>
                            : online.map((person) => (
                                <div key={person.name} className="mw-toggle-row mw-online-row">
                                    <button type="button" className="mw-online-main" onClick={() => { void openChatWith(person); }}>
                                        <span><b>{person.name}{person.owner ? ' (صاحب التطبيق)' : ''} <span className="mw-online-chip">متصل</span></b><em>آخر ظهور {timeAgo(person.at)}</em></span>
                                        <Icon name="chat" size={16} />
                                    </button>
                                    {person.id ? (
                                        <button type="button" className="mw-icon-btn" aria-label="صفحة الشخص" onClick={() => ctx.openPerson(person.id as string)}>
                                            <Icon name="user" size={16} />
                                        </button>
                                    ) : null}
                                </div>
                            ))}
                </Panel>
            ) : null}

            {dmPanel ? (
                <Panel title="الرسايل الخاصة" subtitle="بينك وبين شخص واحد بس" onClose={() => setDmPanel(false)}>
                    {dmList === null ? <p className="mw-chat-intro-line">بنجيب الرسايل...</p>
                        : dmList.length === 0 ? <p className="mw-chat-intro-line">لسه مفيش رسايل خاصة. دوس على اسم حد في الدردشة وابدأ تكلمه لوحده.</p>
                            : dmList.map((thread) => (
                                <button key={thread.id} type="button" className="mw-toggle-row" onClick={() => { void openDmThread(thread.id); }}>
                                    <span>
                                        <b>{thread.peer || 'مجهول الهوية'}{thread.unread > 0 ? ` · ${thread.unread} جديد` : ''}</b>
                                        <em>{thread.last || 'لسه مفيش رسايل'}</em>
                                    </span>
                                    <Icon name="back" size={15} className="mw-flip-x" />
                                </button>
                            ))}
                </Panel>
            ) : null}

            <p className="mw-chat-banner"><Icon name="shield" size={15} />دردشة جماعية مجهولة - تواصل بحرية واحترام</p>

            <div className="mw-messages" ref={list}>
                {visible.length === 0 ? (
                    <>
                        <p className="mw-chat-intro-line">اسأل جيرانك واعرف اللي حاصل في الحي.</p>
                        <p className="mw-chat-intro-fine">متكتبش أرقام تليفونات ولا عناوين بيوت في الشات المفتوح.</p>
                        <div className="mw-empty">
                            <Icon name="chat" size={22} />
                            <b>لسه مفيش رسائل في دردشة منطقتنا</b>
                            <p>ابدأ إنت أول رسالة، وكل اللي في منطقتنا يشوفها من غير أسماء.</p>
                        </div>
                    </>
                ) : (
                    <p className="mw-chat-pin">اسأل جيرانك واعرف اللي حاصل في الحي · متكتبش أرقام ولا عناوين بيوت هنا</p>
                )}
                {visible.map((message) => (
                    <div key={message.id} className={message.bot || message.author === 'منطقتي' ? 'mw-msg is-bot' : message.support ? 'mw-msg is-support' : (message.mine ? 'mw-msg is-mine' : 'mw-msg')}>
                        <Avatar name={message.support ? 'الدعم' : (message.mine ? 'أنت' : (runtime.isOwner && message.sender ? message.sender.name : message.author))} size={30} muted={!message.mine} />
                        <div className="mw-msg-body">
                            <span className="mw-msg-name">
                                {message.bot ? <span className="mw-bot-tag"><Icon name="bulb" size={12} />مساعد الموظفين · رد آلي</span>
                                    : message.author === 'منطقتي' ? <span className="mw-bot-tag"><Icon name="moon" size={12} />منطقتي · موعد الصلاة</span>
                                    : message.support ? <span className="mw-support-tag"><Icon name="shield" size={12} />الدعم</span>
                                    : message.mine ? 'أنت'
                                        : runtime.isOwner && message.sender
                                            ? <button type="button" className="mw-msg-who mw-msg-who-btn" onClick={() => { if (message.sender?.id && runtime.isOwner) { ctx.openPerson(message.sender.id); return; } void openDm(message.id); }}>{message.sender.name}{joinedLabel(message.sender.joined) ? <em>{joinedLabel(message.sender.joined)}</em> : null}</button>
                                            : <button type="button" className="mw-msg-who mw-msg-who-btn" onClick={() => { void openDm(message.id); }}>مجهول الهوية<em>خاص</em></button>}
                            </span>
                            <div className={message.bot || message.author === 'منطقتي' ? 'mw-bubble is-bot' : message.support ? 'mw-bubble is-support' : 'mw-bubble'}>
                                {message.text ? <MessageText text={message.text} /> : null}
                                {message.photo ? (message.photo.endsWith('.mp4')
                                    ? <video src={message.photo} controls playsInline preload="metadata" />
                                    : <img src={message.photo} alt="صورة من منطقتنا" />) : null}
                            </div>
                            <div className="mw-msg-foot">
                                {message.mine && unsent.includes(message.id) ? (
                                    <button type="button" className="mw-msg-unsent" aria-label="إعادة إرسال الرسالة"
                                        onClick={() => { retryChatMessage(message.id); }}>
                                        مبعتتش · اضغط للإعادة
                                    </button>
                                ) : null}
                                <span className="mw-msg-time">{message.when}{message.mine && message.at ? (() => {
                                    const seen = presence.reads.filter((entry) => entry.at >= String(message.at)).length;
                                    if (!seen) return ' · لسه محدش قراها';
                                    return runtime.isOwner ? ` · قراها ${seen}` : ' · مقروءة';
                                })() : ''}</span>
                                {runtime.isOwner ? (
                                    confirmDelete === message.id ? (
                                        <div className="mw-msg-actions">
                                            <button type="button" className="mw-del-yes" onClick={() => { void removeMessage(message.id); }}>امسح الرسالة</button>
                                            <button type="button" className="mw-del-no" onClick={() => setConfirmDelete(null)}>إلغاء</button>
                                        </div>
                                    ) : (
                                        <button type="button" className="mw-msg-del" aria-label="امسح الرسالة"
                                            onClick={() => setConfirmDelete(message.id)}>
                                            <Icon name="trash" size={12} />امسح
                                        </button>
                                    )
                                ) : null}
                            </div>
                        </div>
                    </div>
                ))}
                <div ref={bottom} />
            </div>

            {showEmoji ? (
                <div className="mw-emoji-row">
                    {emojis.map((emoji) => (
                        <button key={emoji} type="button" onClick={() => setDraft(draft + emoji)} aria-label={`إضافة ${emoji}`}>{emoji}</button>
                    ))}
                </div>
            ) : null}

            {fresh > 0 ? (
                <button type="button" className="mw-new-bar" onClick={() => { toBottom(true); setFresh(0); }}>
                    <Icon name="chevron" size={13} />{fresh === 1 ? 'رسالة جديدة' : `${fresh} رسائل جديدة`}
                </button>
            ) : null}

            <div className="mw-composer">
                <button type="button" className="mw-send" onClick={once(send)} disabled={!draft.trim()} aria-label="إرسال"><Icon name="send" size={17} className="mw-flip-x" /></button>
                <input value={draft} onChange={(event) => setDraft(event.target.value)}
                    onKeyDown={(event) => { if (event.key === 'Enter') send(); }}
                    placeholder="اكتب رسالة مجهولة..." aria-label="رسالة" />
                {runtime.isOwner ? (
                    <label className={mediaBusy ? 'mw-icon-btn is-busy' : 'mw-icon-btn'} aria-label="صورة أو فيديو">
                        <input type="file" accept="image/*,video/*" disabled={mediaBusy} style={{ display: 'none' }}
                            onChange={(event) => { void pickMedia(event.target.files && event.target.files[0]); event.currentTarget.value = ''; }} />
                        <Icon name="image" size={20} />
                    </label>
                ) : null}
                <button type="button" className="mw-icon-btn" onClick={() => setShowEmoji(!showEmoji)} aria-label="رموز تعبيرية"><Icon name="smile" size={20} /></button>
            </div>
        </div>
    );
}
