import React, { useEffect, useState } from 'react';
import type { Ctx } from './store';
import { fetchInbox, fetchAskInbox, type InboxRow } from './supabaseLayer';
import { WaList, WaIcon, PRIVACY, waInitial, waTime, waTone, type WaRow } from './chatsWA';
import { readSeen } from './unread';

/**
 * «رسايلي» لكل حساب: قايمة محادثات ثابتة بتفضل موجودة بعد ما تقفل الشاشة.
 * صف دردشة منطقتنا، وتحته كل الخيوط اللي الحساب ده طرف فيها — نفس مصدر «كل المحادثات»
 * بس مفلتر على صاحبه. الأسماء لصاحب التطبيق وحده، وغيره بيشوف «مجهول الهوية».
 * الشكل: قايمة شبه واتساب (بحث + شيبس + صفوف)، والفتح بيروح لنفس الشاشات زي الأول.
 */
export function InboxScreen({ ctx }: { ctx: Ctx }) {
    const [room, setRoom] = useState<InboxRow | null>(null);
    const [dms, setDms] = useState<InboxRow[] | null>(null);
    // خيط الدعم: بيظهر في «رسايلي» عشان مايختفيش بعد ما الشخص يفتحه
    const [support, setSupport] = useState<InboxRow | null>(null);
    // خيوط محلاته هو: صاحب المحل يشوفها هنا، وغيره مبيشوفهاش خالص
    const [shops, setShops] = useState<InboxRow[]>([]);
    // خيوط المحلات اللي أنا سألت فيها: العميل يشوف هنا لما المحل يرد عليه،
    // مش بس لما يرجع يفتح صفحة المحل تاني.
    const [asks, setAsks] = useState<{ id: string; shopName: string; last: string; when: string; unread: number }[]>([]);
    const [failed, setFailed] = useState(false);
    const [loading, setLoading] = useState(true);

    const load = async () => {
        try {
            const data = await fetchInbox();
            try {
                const box = await fetchAskInbox();
                setAsks(box.mine.map((row) => ({ id: row.id, shopName: row.shopName, last: row.last, when: row.when, unread: row.unread })));
            } catch { /* المحلات لوحدها مش هتوقف الصندوق */ }
            setRoom(data.room);
            setSupport(data.support);
            setDms(data.dms);
            setShops(data.shops);
            setFailed(false);
        } catch {
            setFailed(true);
            setDms((current) => current ?? []);
        } finally {
            setLoading(false);
        }
    };

    // القايمة بتتقرا من السيرفر وهي مفتوحة، عشان الرد الجديد يبان من غير ما تقفل وتفتح
    useEffect(() => {
        void load();
        const timer = window.setInterval(() => { void load(); }, 15000);
        return () => window.clearInterval(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const rows: WaRow[] = [];
    // دردشة منطقتنا: عدّاد «الجديد» يبدأ من اللحظة اللي الشخص فتح فيها التطبيق أول مرة،
    // مش من أول تاريخ الرسايل — حساب جديد بيبدأ من صفر، وبعدها بيعد اللي وصل بعده بس.
    const seenAt = readSeen().chat;
    const roomFresh = Boolean(seenAt) && Boolean(room && room.last_at && room.last_at > seenAt);
    if (room) {
        rows.push({
            id: 'area', kind: 'area', name: 'دردشة منطقتنا', tag: 'عام', status: 'دردشة المنطقة',
            unread: roomFresh ? (room.unread || 0) : 0, time: waTime(room.last_at),
            snippet: room.last || 'لسه مفيش رسالة', tone: waTone('area'), group: true, privacy: PRIVACY.area, counted: false,
        });
    }
    // «الدعم»: خيط الشخص مع إدارة التطبيق — صف ثابت في «رسايلي» بآخر رسالة وعدّاد غير المقروء
    if (support) {
        rows.push({
            id: 'support', kind: 'support', name: 'الدعم', tag: 'إدارة التطبيق', status: 'شات الدعم',
            unread: support.unread || 0, time: waTime(support.last_at),
            snippet: support.last || 'ابعت رسالة لإدارة التطبيق', tone: waTone('support'),
            initial: 'د', privacy: PRIVACY.support,
        });
    }
    (dms ?? []).forEach((row) => {
        if (!row.id) return;
        rows.push({
            id: `dm:${row.id}`, kind: 'dm', name: row.peer || 'مجهول الهوية', tag: 'خاص', status: 'محادثة خاصة',
            unread: row.unread || 0, time: waTime(row.last_at),
            snippet: row.last || 'لسه مفيش رسالة في المحادثة دي', tone: waTone('dm'),
            initial: waInitial(row.peer || ''), privacy: PRIVACY.dm,
        });
    });
    asks.forEach((row) => {
        if (!row.id) return;
        rows.push({
            id: `ask:${row.id}`, kind: 'shop', name: row.shopName || 'محل', tag: 'محلي', status: 'محل',
            unread: row.unread || 0, time: row.when || '',
            snippet: row.last || 'لسه مفيش رسالة في المحادثة دي', tone: waTone('shop'),
            initial: waInitial(row.shopName || ''), privacy: PRIVACY.shop,
        });
    });
    shops.forEach((row) => {
        if (!row.id) return;
        rows.push({
            id: `shop:${row.id}`, kind: 'shop', name: row.peer || 'محل', tag: 'محلي', status: 'محل',
            unread: row.unread || 0, time: waTime(row.last_at),
            snippet: row.last || 'لسه مفيش رسالة في المحادثة دي', tone: waTone('shop'),
            initial: waInitial(row.peer || ''), privacy: PRIVACY.shop,
        });
    });

    const open = (row: WaRow) => {
        if (row.kind === 'area') { ctx.go('chat'); return; }
        if (row.kind === 'support') { ctx.go('support'); return; }
        if (row.id.startsWith('ask:')) { ctx.go('ask', row.id.slice(4)); return; }
        const id = row.id.replace(/^(dm|shop):/, '');
        if (!id) return;
        if (row.kind === 'shop') { ctx.go('ask', id); return; }
        ctx.openDm(id);
    };

    return (
        <WaList
            title="رسايلي"
            sub={(total) => (loading ? 'بنجيب الرسايل…' : (total ? `${total} رسالة جديدة` : 'محادثاتك مع الناس'))}
            rows={rows}
            onOpen={open}
            onBack={() => ctx.back()}
            headAction={(
                <button type="button" className="mz-icon" aria-label="تحديث" onClick={() => { setLoading(true); void load(); }}>
                    <WaIcon name="refresh" size={19} />
                </button>
            )}
            note={failed ? 'مش قادرين نجيب الرسايل دلوقتي. دوس تحديث وجرّب تاني.' : undefined}
            empty={dms !== null && (dms ?? []).length === 0 && shops.length === 0 && asks.length === 0 ? 'لسه مفيش رسايل. اسأل أي محل من صفحته وهتلاقي رده هنا.' : undefined}
            loading={loading && rows.length === 0}
        />
    );
}
