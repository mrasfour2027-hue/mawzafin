import React, { useEffect, useState } from 'react';
import { registerInnerBack, type Ctx } from './store';
import { fetchOwnerThreads, fetchOwnerThread, deleteOwnerMessage, replyOwnerSupport, replyOwnerSupportPhoto, replyOwnerDm, type OwnerChatRow, type OwnerChatMsg } from './supabaseLayer';
import { useOnce } from './once';
import { PhotoViewer } from './photoUI';
import { WaList, WaThread, WaComposer, PRIVACY, waInitial, waTone, type WaKind, type WaMsg, type WaRow } from './chatsWA';

const KIND_LABEL: Record<string, string> = {
    shop: 'محل', dm: 'خاص', ride: 'مشوار', reg: 'طلب', support: 'الدعم', ask: 'طلب مشوار',
};

/** خيوط «الدعم» و«الخاص» هي اللي بيكتب فيها صاحب التطبيق بنفسه؛ الباقي قراءة بس. */
const writable = (kind: string) => kind === 'support' || kind === 'dm';

/** نوع الخيط في الشكل الجديد: ask/reg بيروحوا لـ«الدعم»، وأي حاجة غريبة تبقى «خاص». */
const waKindOf = (kind: string): WaKind => {
    if (kind === 'shop' || kind === 'dm' || kind === 'ride') return kind;
    if (kind === 'support' || kind === 'ask' || kind === 'reg') return 'support';
    return 'dm';
};

const OWNER_PRIVACY = 'إنت شايف الأسماء الحقيقية هنا. أي حد تاني في التطبيق بيشوف «مجهول الهوية».';

/**
 * صاحب التطبيق وحده: كل محادثة بين أي طرفين في التطبيق — المحلات، الخاص، المشاوير،
 * الطلبات والدعم — الأحدث الأول. يفتحها ويقدر يمسح أي رسالة،
 * وبيرد بنفسه في «الدعم» وفي «الخاص».
 */
export function AllChatsScreen({ ctx }: { ctx: Ctx }) {
    const [rows, setRows] = useState<OwnerChatRow[] | null>(null);
    const [failed, setFailed] = useState(false);
    const [open, setOpen] = useState<OwnerChatRow | null>(null);
    const [msgs, setMsgs] = useState<OwnerChatMsg[] | null>(null);
    const [viewing, setViewing] = useState<string | null>(null);
    const [draft, setDraft] = useState('');
    const [busy, setBusy] = useState(false);
    const once = useOnce();
    // الجارد: مفيش رد على حد ماكتبش الأول — السيرفر بيقول (can_reply)، والرسايل الواردة بترجّع نفس الحكم
    const hasIncoming = (msgs ?? []).some((message) => !message.mine);
    const canReply = Boolean(open) && writable(open!.kind) && (Boolean(open!.canReply) || hasIncoming);

    const loadList = async () => {
        try {
            setRows(await fetchOwnerThreads());
            setFailed(false);
        } catch (problem) {
            setRows([]);
            setFailed(true);
        }
    };

    useEffect(() => { void loadList(); }, []);

    // زر الرجوع يقفل الخيط المفتوح الأول ويرجّع للقائمة
    useEffect(() => {
        if (!open) return;
        return registerInnerBack(() => {
            setOpen(null);
            void loadList();
            return true;
        });
    }, [open?.kind, open?.id]);

    const openThread = async (row: OwnerChatRow) => {
        setOpen(row);
        setMsgs(null);
        setDraft('');
        try {
            setMsgs(await fetchOwnerThread(row.kind, row.id));
        } catch (problem) {
            setMsgs([]);
            ctx.toast('مش قادرين نفتح المحادثة دي');
        }
    };

    const remove = async (message: OwnerChatMsg) => {
        if (!open) return;
        try {
            await deleteOwnerMessage(open.kind, message.id);
            setMsgs(await fetchOwnerThread(open.kind, open.id));
            ctx.toast('الرسالة اتمسحت');
        } catch (problem) {
            ctx.toast('مش قادرين نمسح الرسالة، جرّب تاني');
        }
    };

    const send = async () => {
        const text = draft.trim();
        if (!text || busy || !open || !canReply) return;
        setBusy(true);
        const ok = open.kind === 'dm'
            ? await replyOwnerDm(open.id, text)
            : await replyOwnerSupport(open.id, text);
        setBusy(false);
        if (!ok) { ctx.toast('الرد مااتبعتش، جرّب تاني'); return; }
        setDraft('');
        try { setMsgs(await fetchOwnerThread(open.kind, open.id)); } catch { /* سيبه زي ما هو */ }
    };

    /** صورة من صاحب التطبيق في خيط الدعم: نفس قاعدة الصدق — توست بعد ما الملف والصف يخلصوا. */
    const sendPhoto = async (file: File | null | undefined) => {
        if (!file || busy || !open || open.kind !== 'support') return;
        setBusy(true);
        try {
            await replyOwnerSupportPhoto(open.id, file);
            setMsgs(await fetchOwnerThread(open.kind, open.id));
            ctx.toast('الصورة اتبعتت');
        } catch {
            ctx.toast('الصورة مااتبعتتش، جرّب تاني');
        } finally {
            setBusy(false);
        }
    };

    if (open) {
        const kind = waKindOf(open.kind);
        const thread: WaMsg[] = (msgs ?? []).map((message) => ({
            id: message.id,
            mine: message.mine,
            who: message.name,
            whoId: message.person,
            body: message.body,
            photo: message.photo,
            time: message.when,
            onDelete: () => { void remove(message); },
        }));
        return (
            <>
                <WaThread
                    name={open.party || open.title}
                    status={`${KIND_LABEL[open.kind] ?? open.kind} · ${canReply ? 'إنت بترد عليه بنفسك' : 'إنت بتقرا بس'}`}
                    kind={kind}
                    privacy={OWNER_PRIVACY}
                    banner={!writable(open.kind)
                        ? 'إنت شايف المحادثة دي كصاحب التطبيق. تقدر تمسح أي رسالة، بس مش بتقدر ترد.'
                        : (canReply ? undefined : 'مفيش رسالة من الطرف التاني هنا، فالرد مقفول لحد ما يكتب. عايز تكلمه؟ من «حسابي» ← «تواصل معنا».')}
                    messages={thread}
                    loading={msgs === null}
                    empty="مفيش رسايل في المحادثة دي."
                    onBack={() => { setOpen(null); void loadList(); }}
                    onPhoto={(url) => setViewing(url)}
                    onOpenWho={(personId) => ctx.openPerson(personId)}
                    headAction={open.person ? (
                        <button type="button" className="mz-icon" aria-label="صفحة الشخص" onClick={() => ctx.openPerson(open.person as string)}>
                            <span style={{ fontSize: 13 }}>صفحة</span>
                        </button>
                    ) : undefined}
                    composer={canReply && msgs !== null ? (
                        <WaComposer
                            value={draft}
                            onChange={setDraft}
                            onSend={once(() => { void send(); })}
                            disabled={!draft.trim()}
                            busy={busy}
                            placeholder="اكتب ردك…"
                            onPhoto={open.kind === 'support' ? (file) => { void sendPhoto(file); } : undefined}
                            photoLabel="ابعت صورة في الدعم"
                        />
                    ) : undefined}
                />
                {viewing ? <PhotoViewer url={viewing} onClose={() => setViewing(null)} /> : null}
            </>
        );
    }

    const list: WaRow[] = (rows ?? []).map((row) => ({
        id: `${row.kind}:${row.id}`,
        kind: waKindOf(row.kind),
        name: row.party || row.title || 'محادثة',
        tag: KIND_LABEL[row.kind] ?? row.kind,
        status: `${KIND_LABEL[row.kind] ?? row.kind}`,
        unread: row.unread || 0,
        time: row.when,
        snippet: row.last ? row.last.slice(0, 70) : 'لسه مفيش رسالة',
        tone: waTone(waKindOf(row.kind)),
        initial: waInitial(row.party || row.title || ''),
        privacy: OWNER_PRIVACY,
    }));

    const pick = (picked: WaRow) => {
        const row = (rows ?? []).find((item) => `${item.kind}:${item.id}` === picked.id);
        if (row) void openThread(row);
    };

    return (
        <WaList
            title="كل المحادثات"
            sub={(total) => (rows ? `${rows.length} محادثة${total ? ` · ${total} جديد` : ''}` : 'لحظة…')}
            rows={list}
            onOpen={pick}
            onBack={() => ctx.go('account')}
            headAction={(
                <button type="button" className="mz-icon" aria-label="صفحة الشخص" onClick={() => ctx.go('account')}>
                    <span style={{ fontSize: 12 }}>الحساب</span>
                </button>
            )}
            note={failed
                ? 'مش قادرين نجيب المحادثات دلوقتي. جرّب تاني.'
                : 'كل الكلام بين أي طرفين في التطبيق: المحلات، الخاص، المشاوير، الطلبات والدعم. الشاشة دي ليك لوحدك — وتقدر ترد في خيوط «الدعم» و«خاص».'}
            empty={rows && rows.length === 0 && !failed ? 'لسه مفيش أي محادثة بين طرفين.' : undefined}
            loading={rows === null}
        />
    );
}
