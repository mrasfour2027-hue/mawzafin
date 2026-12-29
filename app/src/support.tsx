import { useStickToBottom } from './sticky';
import React, { useEffect, useState } from 'react';
import { Icon } from './icons';
import type { Ctx } from './store';
import { Panel } from './ui';
import { fetchSupportThread, sendSupport, sendSupportPhoto, deleteSupportMessage, runtime, type SupportMessage } from './supabaseLayer';
import { MsgDelete } from './msgDelete';
import { clearPhoneNotifications } from './push';

/**
 * «الدعم»: خيط خاص بين الشخص وصاحب التطبيق. مفيش أي رقم واتساب ولا لينك بره التطبيق،
 * والرسالة بتوصل لصندوق الدعم اللي بيتقرا، والرد بيرجع في نفس الخيط.
 */
export function SupportPanel({ ctx, onClose, note }: { ctx: Ctx; onClose: () => void; note?: string }) {
    const [draft, setDraft] = useState('');
    const [list, setList] = useState<SupportMessage[]>([]);
    const [busy, setBusy] = useState(false);
    const [failed, setFailed] = useState(false);
    const boxRef = useStickToBottom<HTMLDivElement>(list.length);

    const load = async () => {
        try {
            setList(await fetchSupportThread());
        } catch {
            // الخيط مش موجود لسه أو الشبكة وقعت: نسيب اللي في الإيد
        }
    };

    useEffect(() => {
        clearPhoneNotifications();
        void load();
        // البوت بيرد بعد ثانيتين تلاتة من الإرسال، فبنعيد القراءة كل شوية والشات مفتوح
        const timer = window.setInterval(() => { void load(); }, 6000);
        return () => window.clearInterval(timer);
    }, []);

    const send = async () => {
        const text = draft.trim();
        if (text.length < 2 || busy) return;
        setBusy(true);
        setFailed(false);
        try {
            await sendSupport(text);
            setDraft('');
            await load();
            ctx.toast('وصلت للدعم');
            // الرد الآلي بييجي بعد لحظة: نقراه تاني من غير ما الشخص يعمل حاجة
            window.setTimeout(() => { void load(); }, 4000);
            window.setTimeout(() => { void load(); }, 9000);
        } catch {
            setFailed(true);
        } finally {
            setBusy(false);
        }
    };

    /** صورة: بتترفع وبتتسجل الأول، والتوست بيظهر بعد ما الاتنين يخلصوا — وإلا رسالة عربي واضحة. */
    const pickPhoto = async (file: File | null | undefined) => {
        if (!file || busy) return;
        setBusy(true);
        setFailed(false);
        try {
            await sendSupportPhoto(file);
            await load();
            ctx.toast('الصورة وصلت للدعم');
        } catch (problem) {
            const reason = String(problem);
            ctx.toast(reason.includes('BAD_PATH') || reason.includes('NO_SESSION')
                ? 'مقدرناش نبعت الصورة، جرّب تاني'
                : 'الصورة مااتبعتتش، جرّب تاني');
        } finally {
            setBusy(false);
        }
    };

    return (
        <Panel title="الدعم" subtitle="شات بينك وبين صاحب التطبيق — وهو بيرد عليك هنا" onClose={onClose}>
            <div className="mw-support-list" ref={boxRef}>
                {list.length === 0 ? (
                    <p className="mw-note mw-fine">اكتب رسالتك تحت وهتوصل لصاحب التطبيق، وهيرد عليك في نفس الشات.</p>
                ) : null}
                {list.map((item) => (
                    <div key={item.id} className={item.support ? 'mw-support-msg is-support' : 'mw-support-msg'}>
                        <b>{item.support ? 'الدعم' : 'أنت'}</b>
                        {item.text ? <p>{item.text}</p> : null}
                        {item.photo ? <img className="mw-support-photo" src={item.photo} alt="صورة في الدعم" /> : null}
                        <span>{item.when}</span>
                        {runtime.isOwner || !item.support ? (
                            <MsgDelete onDelete={async () => {
                                try { await deleteSupportMessage(item.id); await load(); } catch { /* سيبه زي ما هو */ }
                            }} />
                        ) : null}
                    </div>
                ))}
            </div>
            {note ? <p className="mw-note mw-fine">{note}</p> : null}
            {failed ? <p className="mw-note">مش قادرين نبعت دلوقتي، جرّب تاني بعد شوية.</p> : null}
            <div className="mw-composer">
                <button type="button" className="mw-send" onClick={() => { void send(); }} disabled={draft.trim().length < 2 || busy} aria-label="إرسال"><Icon name="send" size={17} className="mw-flip-x" /></button>
                <label className="mw-photo-btn" aria-label="ابعت صورة">
                    <Icon name="image" size={17} />
                    <input type="file" accept="image/*" hidden onChange={(event) => { void pickPhoto(event.target.files?.[0]); event.target.value = ''; }} />
                </label>
                <input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="اكتب رسالتك…" aria-label="رسالة للدعم" />
            </div>
        </Panel>
    );
}


/** شاشة الدعم لوحدها: بتفتح من الإشعار، وزر الرجوع بيرجّع للي قبلها. */
export function SupportScreen({ ctx }: { ctx: Ctx }) {
    return (
        <div className="mw-screen">
            <SupportPanel ctx={ctx} onClose={() => ctx.back()} />
        </div>
    );
}
