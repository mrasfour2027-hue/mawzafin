import pathlib


def patch(path, pairs):
    p = pathlib.Path(path)
    s = p.read_text(encoding='utf-8')
    for old, new in pairs:
        if old not in s:
            raise SystemExit(f'anchor not found in {path}: {old[:80]!r}')
        s = s.replace(old, new, 1)
    p.write_text(s, encoding='utf-8')
    print('patched', path)


# 1) supabaseLayer.ts: inbox_list returns a 'support' object too
patch('app/src/supabaseLayer.ts', [
    (
        "    kind: 'public' | 'dm' | 'shop';",
        "    kind: 'public' | 'dm' | 'shop' | 'support';",
    ),
    (
        "export type Inbox = { room: InboxRow | null; dms: InboxRow[]; shops: InboxRow[] };",
        "export type Inbox = { room: InboxRow | null; support: InboxRow | null; dms: InboxRow[]; shops: InboxRow[] };",
    ),
    (
        "    return {\n"
        "        room: data && data.room ? data.room : null,\n"
        "        dms: dms.map((row) => ({ ...row, kind: 'dm' as const })),\n"
        "        shops: shops.map((row) => ({ ...row, kind: 'shop' as const })),\n"
        "    };",
        "    return {\n"
        "        room: data && data.room ? data.room : null,\n"
        "        support: data && data.support ? { ...data.support, kind: 'support' as const } : null,\n"
        "        dms: dms.map((row) => ({ ...row, kind: 'dm' as const })),\n"
        "        shops: shops.map((row) => ({ ...row, kind: 'shop' as const })),\n"
        "    };",
    ),
])

# 2) inbox.tsx: show the support thread row in «رسايلي»
patch('app/src/inbox.tsx', [
    (
        "    const [dms, setDms] = useState<InboxRow[] | null>(null);",
        "    const [dms, setDms] = useState<InboxRow[] | null>(null);\n"
        "    // خيط الدعم: بيظهر في «رسايلي» عشان مايختفيش بعد ما الشخص يفتحه\n"
        "    const [support, setSupport] = useState<InboxRow | null>(null);",
    ),
    (
        "            setRoom(data.room);\n"
        "            setDms(data.dms);\n"
        "            setShops(data.shops);",
        "            setRoom(data.room);\n"
        "            setSupport(data.support);\n"
        "            setDms(data.dms);\n"
        "            setShops(data.shops);",
    ),
    (
        "    (dms ?? []).forEach((row) => {",
        "    // «الدعم»: خيط الشخص مع إدارة التطبيق — صف ثابت في «رسايلي» بآخر رسالة وعدّاد غير المقروء\n"
        "    if (support) {\n"
        "        rows.push({\n"
        "            id: 'support', kind: 'support', name: 'الدعم', tag: 'إدارة التطبيق', status: 'شات الدعم',\n"
        "            unread: support.unread || 0, time: waTime(support.last_at),\n"
        "            snippet: support.last || 'ابعت رسالة لإدارة التطبيق', tone: waTone('support'),\n"
        "            initial: 'د', privacy: PRIVACY.support,\n"
        "        });\n"
        "    }\n"
        "    (dms ?? []).forEach((row) => {",
    ),
    (
        "        if (row.kind === 'area') { ctx.go('chat'); return; }",
        "        if (row.kind === 'area') { ctx.go('chat'); return; }\n"
        "        if (row.kind === 'support') { ctx.go('support'); return; }",
    ),
    (
        "dms !== null && rows.length <= 1",
        "dms !== null && (dms ?? []).length === 0 && shops.length === 0 && asks.length === 0",
    ),
])

# 3) App.tsx: the inbox badge counts unseen support replies too
patch('app/src/App.tsx', [
    (
        "                setInboxUnread(data.dms.reduce((sum, row) => sum + (row.unread || 0), 0)\n"
        "                    + data.shops.reduce((sum, row) => sum + (row.unread || 0), 0) + myAsks);",
        "                setInboxUnread(data.dms.reduce((sum, row) => sum + (row.unread || 0), 0)\n"
        "                    + data.shops.reduce((sum, row) => sum + (row.unread || 0), 0) + myAsks\n"
        "                    + ((data.support && data.support.unread) || 0));",
    ),
    (
        "aria-label={`رسايلي${inboxUnread ? `، ${inboxUnread} رسالة خاصة جديدة` : ''}`}",
        "aria-label={`رسايلي${inboxUnread ? `، ${inboxUnread} رسالة جديدة` : ''}`}",
    ),
])
