import React, { useEffect, useState } from 'react';
import type { Ctx } from './store';
import { fetchDmThread, sendDmMessage, type DmThread } from './supabaseLayer';
import { useOnce } from './once';
import { PhotoViewer } from './photoUI';
import { WaThread, WaComposer, PRIVACY, waTime, type WaMsg } from './chatsWA';

/**
 * دردشة خاصة بين شخصين — بتفتح من «رسايلي» أو من صفحة الشخص.
 * كل واحد بيشوف اللي هو طرف فيه بس، والسيرفر بيرفض أي حد تالت.
 * الشكل: نفس محادثة «الشاتات» الجديدة (شبه واتساب).
 */
export function DmScreen({ ctx, dmId }: { ctx: Ctx; dmId: string }) {
    const [thread, setThread] = useState<DmThread | null>(null);
    const [failed, setFailed] = useState(false);
    const [draft, setDraft] = useState('');
    const [busy, setBusy] = useState(false);
    const [viewing, setViewing] = useState<string | null>(null);
    const once = useOnce();

    const load = async () => {
        try {
            setThread(await fetchDmThread(dmId));
            setFailed(false);
        } catch {
            setFailed(true);
        }
    };

    useEffect(() => {
        void load();
        const timer = window.setInterval(() => { void load(); }, 6000);
        return () => window.clearInterval(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [dmId]);

    const send = async () => {
        const text = draft.trim();
        if (!text || busy) return;
        setBusy(true);
        const ok = await sendDmMessage(dmId, text);
        setBusy(false);
        if (!ok) { ctx.toast('الرسالة مااتبعتتش، جرّب تاني'); return; }
        setDraft('');
        await load();
    };

    const messages: WaMsg[] = (thread?.messages ?? []).map((message) => ({
        id: message.id,
        mine: message.mine,
        body: message.body,
        photo: message.photo,
        time: waTime(message.at),
        read: Boolean(message.seen),
    }));

    return (
        <>
            <WaThread
                name={thread?.peer || 'دردشة خاصة'}
                status={thread?.peer_online ? 'متصل دلوقتي' : 'محادثة خاصة · محدش تالت بيشوفها'}
                kind="dm"
                privacy={PRIVACY.dm}
                messages={messages}
                loading={thread === null && !failed}
                empty={failed && !thread ? 'مش قادرين نفتح المحادثة دي دلوقتي.' : 'لسه مفيش رسايل في المحادثة دي.'}
                onBack={() => ctx.back()}
                onPhoto={(url) => setViewing(url)}
                composer={(
                    <WaComposer
                        value={draft}
                        onChange={setDraft}
                        onSend={once(() => { void send(); })}
                        disabled={!draft.trim()}
                        busy={busy}
                        placeholder="اكتب ردك…"
                    />
                )}
            />
            {viewing ? <PhotoViewer url={viewing} onClose={() => setViewing(null)} /> : null}
        </>
    );
}
