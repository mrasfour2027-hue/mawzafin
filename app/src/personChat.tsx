import React, { useEffect, useState } from 'react';
import type { Ctx } from './store';
import { fetchOwnerThread, fetchPersonPage, deleteOwnerMessage, replyOwnerSupport, replyOwnerSupportPhoto, type OwnerChatMsg } from './supabaseLayer';
import { useOnce } from './once';
import { PhotoViewer } from './photoUI';
import { WaThread, WaComposer, PRIVACY, type WaMsg } from './chatsWA';

/** من فين اتفتح الشات — صفحة الشخص ولا صندوق الرسايل. زر الرجوع بيرجع لنفس المكان. */
let chatBack: 'person' | 'asks' = 'person';
export function setChatBack(from: 'person' | 'asks') { chatBack = from; }

/**
 * شات الشخص من صفحته: نفس خيط «الدعم» اللي بينه وبين صاحب التطبيق، بس مفتوح من صفحة الشخص
 * على طول — من غير ما يرجع لقايمة المحادثات يدوّر عليه. لو مفيش خيط، أول رسالة بتفتحه.
 * الشاشة دي لصاحب التطبيق وحده زي صفحة الشخص نفسها.
 */
export function PersonChatScreen({ ctx, personId }: { ctx: Ctx; personId: string }) {
    const [name, setName] = useState('');
    const [msgs, setMsgs] = useState<OwnerChatMsg[] | null>(null);
    const [failed, setFailed] = useState(false);
    const [draft, setDraft] = useState('');
    const [busy, setBusy] = useState(false);
    const [viewing, setViewing] = useState<string | null>(null);
    const once = useOnce();

    const load = async () => {
        try {
            setMsgs(await fetchOwnerThread('support', personId));
            setFailed(false);
        } catch {
            setMsgs((current) => current ?? []);
            setFailed(true);
        }
    };

    // الاسم من صفحة الشخص نفسها، عشان الهيدر يبان قبل ما الرسايل توصل
    useEffect(() => {
        let alive = true;
        void fetchPersonPage(personId).then((page) => {
            if (alive && page?.name) setName(page.name);
        }).catch(() => { /* الاسم هييجي مع الخيط */ });
        return () => { alive = false; };
    }, [personId]);

    useEffect(() => {
        void load();
        // نفس إيقاع خيط «الدعم»: بنقرا تاني كل شوية والشات مفتوح
        const timer = window.setInterval(() => { void load(); }, 6000);
        return () => window.clearInterval(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [personId]);

    const send = async () => {
        const text = draft.trim();
        if (!text || busy) return;
        setBusy(true);
        const ok = await replyOwnerSupport(personId, text);
        setBusy(false);
        if (!ok) { ctx.toast('الرسالة مااتبعتتش، جرّب تاني'); return; }
        setDraft('');
        await load();
    };

    const sendPhoto = async (file: File | null | undefined) => {
        if (!file || busy) return;
        setBusy(true);
        try {
            await replyOwnerSupportPhoto(personId, file);
            await load();
            ctx.toast('الصورة اتبعتت');
        } catch {
            ctx.toast('الصورة مااتبعتتش، جرّب تاني');
        } finally {
            setBusy(false);
        }
    };

    const remove = async (message: OwnerChatMsg) => {
        try {
            await deleteOwnerMessage('support', message.id);
            await load();
            ctx.toast('الرسالة اتمسحت');
        } catch {
            ctx.toast('مش قادرين نمسح الرسالة، جرّب تاني');
        }
    };

    const title = name || 'صفحة الشخص';
    const messages: WaMsg[] = (msgs ?? []).map((message) => ({
        id: message.id,
        mine: message.mine,
        body: message.body,
        photo: message.photo,
        time: message.when,
        onDelete: () => { void remove(message); },
    }));

    return (
        <>
            <WaThread
                name={title}
                status="شات خاص · إنت بترد عليه بنفسك"
                kind="support"
                privacy={PRIVACY.support}
                messages={messages}
                loading={msgs === null}
                empty={failed && msgs && msgs.length === 0
                    ? 'مش قادرين نفتح الشات دلوقتي. جرّب تاني.'
                    : 'لسه مفيش كلام بينك وبينه. اكتب أول رسالة تحت وهتوصل له على طول في «الدعم».'}
                onBack={() => { if (chatBack === 'asks') { ctx.go('asks'); return; } ctx.openPerson(personId); }}
                onPhoto={(url) => setViewing(url)}
                headAction={(
                    <button type="button" className="mz-icon" aria-label="صفحة الشخص" onClick={() => ctx.openPerson(personId)}>
                        <span style={{ fontSize: 13 }}>صفحة</span>
                    </button>
                )}
                composer={(
                    <WaComposer
                        value={draft}
                        onChange={setDraft}
                        onSend={once(() => { void send(); })}
                        disabled={!draft.trim()}
                        busy={busy}
                        placeholder="اكتب رسالتك…"
                        onPhoto={(file) => { void sendPhoto(file); }}
                    />
                )}
            />
            {viewing ? <PhotoViewer url={viewing} onClose={() => setViewing(null)} /> : null}
        </>
    );
}
