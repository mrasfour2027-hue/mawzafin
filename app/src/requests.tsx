import React, { useEffect, useState } from 'react';
import { Icon } from './icons';
import type { Ctx } from './store';
import { fetchMyRequests, sendRequest, type OwnerRequest } from './supabaseLayer';
import { useStickToBottom } from './sticky';

/** حالة كل طلب: مستني رد، شغال عليه، تم. */
const stateLabel: Record<OwnerRequest['state'], string> = { new: 'مستني', doing: 'شغال عليه', done: 'تم' };
const stateClass: Record<OwnerRequest['state'], string> = { new: 'is-amber', doing: 'is-blue', done: 'is-green' };

function whenLabel(iso: string | null): string {
    if (!iso) return '';
    const at = new Date(iso);
    if (Number.isNaN(at.getTime())) return '';
    const minutes = Math.round((Date.now() - at.getTime()) / 60000);
    if (minutes < 1) return 'دلوقتي';
    if (minutes < 60) return `من ${minutes} دقيقة`;
    const hours = Math.round(minutes / 60);
    if (hours < 24) return `من ${hours} ساعة`;
    const days = Math.round(hours / 24);
    if (days < 30) return `من ${days} يوم`;
    return at.toLocaleDateString('ar-EG', { day: 'numeric', month: 'long' });
}

/**
 * طلبات: شات بين صاحب التطبيق والمطوّر. كل طلب بيكتبه بيظهر في الخيط،
 * والرد بيرجع في نفس المكان، والحالة (مستني / شغال عليه / تم) ظاهرة على الطلب.
 * السيرفر بيرفض أي حد غير صاحب التطبيق، فالحساب العادي مش شايف حاجة.
 */
export function RequestsScreen({ ctx }: { ctx: Ctx }) {
    const [items, setItems] = useState<OwnerRequest[] | null>(null);
    const [text, setText] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const boxRef = useStickToBottom<HTMLDivElement>((items ?? []).length, items === null);

    const load = async () => {
        try {
            setItems(await fetchMyRequests());
            setError('');
        } catch (problem) {
            setItems((current) => current ?? []);
            setError('مش قادرين نجيب الطلبات دلوقتي. جرّب تاني.');
        }
    };

    useEffect(() => {
        void load();
        // تحديث هادي والصفحة مفتوحة، عشان الرد يظهر من غير ما يعمل ريفريش
        const timer = window.setInterval(() => { void load(); }, 15000);
        return () => window.clearInterval(timer);
    }, []);

    const submit = async () => {
        const body = text.trim();
        if (body.length < 2 || busy) return;
        setBusy(true);
        setError('');
        try {
            await sendRequest(body);
            setText('');
            await load();
            ctx.toast('وصل للمطوّر');
        } catch (problem) {
            setError('الرسالة مابعتتش. اتأكد من النت وجرّب تاني.');
        } finally {
            setBusy(false);
        }
    };

    // الشات من الأقدم للأحدث: آخر رسالة تحت، مش فوق
    const ordered = (items ?? []).slice().sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
    const waiting = ordered.filter((item) => !item.reply).length;

    return (
        <div className="mw-chat-wrap">
            <div className="mw-screen mw-chat">
                <div className="mw-chat-head">
                    <button type="button" className="mw-icon-btn" onClick={() => ctx.back()} aria-label="رجوع"><Icon name="back" size={20} className="mw-flip-x" /></button>
                    <div className="mw-chat-title">
                        <b>طلبات</b>
                        <span className="mw-muted">{waiting ? `${waiting} مستني رد` : 'شات بينك وبين المطوّر'}</span>
                    </div>
                    <span className="mw-icon-btn" aria-hidden="true"><Icon name="mail" size={18} /></span>
                </div>

                <div className="mw-messages" ref={boxRef}>
                    {items === null ? <p className="mw-note">لحظة…</p> : null}
                    {items && !ordered.length ? (
                        <p className="mw-note mw-fine">اكتب تحت أي حاجة عايز تتغير في التطبيق، وهتيجيلك هنا في نفس الشات.</p>
                    ) : null}
                    {ordered.map((item) => (
                        <React.Fragment key={item.id}>
                            <div className="mw-msg is-mine">
                                <div className="mw-msg-body">
                                    <span className="mw-msg-name">أنت</span>
                                    <div className="mw-bubble"><p>{item.body}</p></div>
                                    <span className="mw-msg-time">
                                        <span className={`mw-pill ${stateClass[item.state]}`}>{stateLabel[item.state]}</span>
                                        {' · '}{whenLabel(item.created_at)}
                                    </span>
                                </div>
                            </div>
                            {item.reply ? (
                                <div className="mw-msg">
                                    <div className="mw-msg-body">
                                        <span className="mw-msg-name">المطوّر</span>
                                        <div className="mw-bubble"><p>{item.reply}</p></div>
                                        <span className="mw-msg-time">
                                            <span className={`mw-pill ${stateClass[item.state]}`}>{stateLabel[item.state]}</span>
                                            {' · '}{whenLabel(item.replied_at)}
                                        </span>
                                    </div>
                                </div>
                            ) : (
                                <p className="mw-note mw-fine">مستني رد المطوّر…</p>
                            )}
                        </React.Fragment>
                    ))}
                </div>

                {error ? <p className="mw-note">{error}</p> : null}
                <div className="mw-composer">
                    <button type="button" className="mw-send" onClick={() => { void submit(); }} disabled={text.trim().length < 2 || busy} aria-label="إرسال"><Icon name="send" size={17} className="mw-flip-x" /></button>
                    <input value={text} onChange={(event) => setText(event.target.value)} placeholder="اكتب اللي عايز تغييره…" aria-label="طلب جديد" />
                </div>
            </div>
        </div>
    );
}
