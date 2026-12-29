# -*- coding: utf-8 -*-
"""One-off edits for the mawzafin app (phase 1). Runs from the repo root."""
import io, os, sys, traceback

ROOT = os.environ.get("REPO_ROOT", ".")
ERR_FILE = os.path.join(ROOT, ".tmp-edit-error.txt")

def path(rel):
    return os.path.join(ROOT, rel)

def read(rel):
    with io.open(path(rel), "r", encoding="utf-8") as f:
        return f.read()

def write(rel, text):
    with io.open(path(rel), "w", encoding="utf-8", newline="") as f:
        f.write(text)

def sub_once(text, old, new, label):
    n = text.count(old)
    if n != 1:
        raise AssertionError("%s: expected 1 match, found %d" % (label, n))
    return text.replace(old, new, 1)

def run():
    changes = {}

    # ---------- 1) icons.tsx: 4D PNG icons for 9 names ----------
    s = read("app/src/icons.tsx")
    imports = (
        "import artHome from './icons4d/home.png';\n"
        "import artOffers from './icons4d/offers.png';\n"
        "import artMarket from './icons4d/market.png';\n"
        "import artChat from './icons4d/chat.png';\n"
        "import artProfile from './icons4d/profile.png';\n"
        "import artStore from './icons4d/store.png';\n"
        "import artPharmacy from './icons4d/pharmacy.png';\n"
        "import artCar from './icons4d/car.png';\n"
        "import artTools from './icons4d/tools.png';\n"
    )
    s = sub_once(s, "import React from 'react';\n", "import React from 'react';\n" + imports, "icons imports")
    old_icon = (
        "export function Icon({ name, size = 22, filled = false, className }: { name: IconName; size?: number; filled?: boolean; className?: string }) {\n"
        "    return (\n"
        "        <svg viewBox=\"0 0 24 24\""
    )
    new_icon = (
        "const artIcons: Partial<Record<IconName, string>> = {\n"
        "    home: artHome,\n"
        "    gift: artOffers,\n"
        "    bag: artMarket,\n"
        "    chat: artChat,\n"
        "    user: artProfile,\n"
        "    store: artStore,\n"
        "    pill: artPharmacy,\n"
        "    car: artCar,\n"
        "    tool: artTools,\n"
        "};\n"
        "\n"
        "export function Icon({ name, size = 22, filled = false, className }: { name: IconName; size?: number; filled?: boolean; className?: string }) {\n"
        "    const art = artIcons[name];\n"
        "    if (art) {\n"
        "        return (\n"
        "            <img src={art} width={size} height={size} className={className} alt=\"\" aria-hidden=\"true\" draggable={false}\n"
        "                style={{ width: size, height: size, objectFit: 'contain', display: 'inline-block', verticalAlign: 'middle', flex: 'none' }} />\n"
        "        );\n"
        "    }\n"
        "    return (\n"
        "        <svg viewBox=\"0 0 24 24\""
    )
    s = sub_once(s, old_icon, new_icon, "icons component")
    changes["app/src/icons.tsx"] = s

    # ---------- 2) shop.tsx: non-empty complaint bodies ----------
    s = read("app/src/shop.tsx")
    s = sub_once(
        s,
        "reason: 'تقييم مخالف', text: '', when: 'الآن'",
        "reason: 'تقييم مخالف', text: 'بلاغ عن تقييم', when: 'الآن'",
        "shop reportReview body",
    )
    s = sub_once(
        s,
        "reason: reportReason || 'سبب آخر', text: '', when: 'الآن'",
        "reason: reportReason || 'سبب آخر', text: 'بلاغ عن محل', when: 'الآن'",
        "shop submitShopReport body",
    )
    changes["app/src/shop.tsx"] = s

    # ---------- 3) ask.tsx: light 6s polling ----------
    s = read("app/src/ask.tsx")
    anchor_reload = (
        "    const reload = async () => {\n"
        "        const data = await askOpen(threadId);\n"
        "        setMessages(data.messages);\n"
        "        setOwner(data.owner);\n"
        "        setAdmin(data.admin);\n"
        "    };\n"
    )
    poll_ask = (
        "\n"
        "    // بـولينج خفيف كل ٦ ثواني: الرد بيوصل من الطرف التاني وإحنا فاتحين الشات\n"
        "    useEffect(() => {\n"
        "        const timer = window.setInterval(() => {\n"
        "            void askOpen(threadId)\n"
        "                .then((data) => {\n"
        "                    setMessages(data.messages);\n"
        "                    setOwner(data.owner);\n"
        "                    setAdmin(data.admin);\n"
        "                })\n"
        "                .catch(() => undefined);\n"
        "        }, 6000);\n"
        "        return () => window.clearInterval(timer);\n"
        "    }, [threadId]);\n"
    )
    s = sub_once(s, anchor_reload, anchor_reload + poll_ask, "ask screen reload anchor")

    anchor_inbox = (
        "        return () => { alive = false; };\n"
        "        // eslint-disable-next-line react-hooks/exhaustive-deps\n"
        "    }, []);\n"
    )
    poll_inbox = (
        "\n"
        "    // بـولينج خفيف كل ٦ ثواني: قايمة الرسايل تفضل حية والشاشة مفتوحة\n"
        "    useEffect(() => {\n"
        "        const timer = window.setInterval(() => {\n"
        "            void fetchAskInbox()\n"
        "                .then((fresh) => {\n"
        "                    ctx.update((current) => ({ ...current, asks: fresh.mine, shopAsks: fresh.shop, adminAsks: fresh.admin }));\n"
        "                    setFailed(false);\n"
        "                })\n"
        "                .catch(() => undefined);\n"
        "            if (runtime.isOwner) {\n"
        "                void fetchOwnerThreads()\n"
        "                    .then((rows) => setMineThreads(rows.filter((row) => row.mine)))\n"
        "                    .catch(() => undefined);\n"
        "            }\n"
        "        }, 6000);\n"
        "        return () => window.clearInterval(timer);\n"
        "        // eslint-disable-next-line react-hooks/exhaustive-deps\n"
        "    }, []);\n"
    )
    s = sub_once(s, anchor_inbox, anchor_inbox + poll_inbox, "ask inbox anchor")

    anchor_owner = (
        "        void fetchAllShopAsks()\n"
        "            .then((list) => { if (alive) setRows(list); })\n"
        "            .catch(() => { if (alive) { setRows([]); setFailed(true); } });\n"
        "        return () => { alive = false; };\n"
        "    }, []);\n"
    )
    poll_owner = (
        "\n"
        "    // بـولينج خفيف كل ٦ ثواني: المحادثات الجديدة تبان من غير ما تفتح الشاشة من الأول\n"
        "    useEffect(() => {\n"
        "        const timer = window.setInterval(() => {\n"
        "            void fetchAllShopAsks()\n"
        "                .then((list) => setRows(list))\n"
        "                .catch(() => undefined);\n"
        "        }, 6000);\n"
        "        return () => window.clearInterval(timer);\n"
        "    }, []);\n"
    )
    s = sub_once(s, anchor_owner, anchor_owner + poll_owner, "owner asks anchor")
    changes["app/src/ask.tsx"] = s

    # ---------- 4) registrations.tsx: light 6s polling in the 3 chat panels ----------
    s = read("app/src/registrations.tsx")
    old_fx = "    useEffect(() => { void load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);\n"
    new_fx = (
        "    useEffect(() => {\n"
        "        void load().catch(() => undefined);\n"
        "        // بـولينج خفيف كل ٦ ثواني: الرسايل الجديدة تيجي لوحدها والشات مفتوح\n"
        "        const timer = window.setInterval(() => { void load().catch(() => undefined); }, 6000);\n"
        "        return () => window.clearInterval(timer);\n"
        "        /* eslint-disable-next-line react-hooks/exhaustive-deps */\n"
        "    }, []);\n"
    )
    a_ask = (
        "        setRequestBody(data.request?.body ?? '');\n"
        "    };\n"
        "\n"
        + old_fx
    )
    s = sub_once(s, a_ask, a_ask[: len(a_ask) - len(old_fx)] + new_fx, "AskChatPanel polling")
    a_dm = (
        "        setPeer(data.peer ?? 'صاحب الإعلان');\n"
        "        setList(data.messages);\n"
        "    };\n"
        "\n"
        + old_fx
    )
    s = sub_once(s, a_dm, a_dm[: len(a_dm) - len(old_fx)] + new_fx, "DmChatPanel polling")
    a_pair = (
        "    const load = async () => {\n"
        "        try { setList(await fetchOwnerThread('dm', dm)); } catch { setList([]); }\n"
        "    };\n"
        "\n"
        + old_fx
    )
    s = sub_once(s, a_pair, a_pair[: len(a_pair) - len(old_fx)] + new_fx, "PairThreadPanel polling")
    changes["app/src/registrations.tsx"] = s

    # ---------- 5) home.tsx: remove the weekly numbers card ----------
    s = read("app/src/home.tsx")
    s = sub_once(
        s,
        "import { fetchWeeklyNumbers, type WeeklyNumbers } from './supabaseLayer';\n",
        "",
        "home weekly import",
    )
    s = sub_once(
        s,
        "            <RegisterStrip ctx={ctx} />\n\n            <WeeklyNumbersCard />\n\n\n\n",
        "            <RegisterStrip ctx={ctx} />\n\n",
        "home weekly card usage",
    )
    marker = "/**\n * «أرقام الأسبوع»: أرقام المنطقة في آخر ٧ أيام"
    i = s.find(marker)
    if i < 0:
        raise AssertionError("home weekly card component not found")
    s = s[:i].rstrip() + "\n"
    if "WeeklyNumbersCard" in s or "fetchWeeklyNumbers" in s or "weekly_numbers" in s:
        raise AssertionError("home still references weekly numbers")
    changes["app/src/home.tsx"] = s

    # ---------- 6) supabaseLayer.ts: remove fetchWeeklyNumbers + type ----------
    s = read("app/src/supabaseLayer.ts")
    old_block = (
        "/** «أرقام الأسبوع»: مجاميع آخر ٧ أيام من السيرفر — أرقام بس، مفيش أسماء. */\n"
        "export type WeeklyNumbers = {\n"
        "    people: number; offers: number; reviews: number; messages: number;\n"
        "    shop_msgs: number; rides: number; done: number; replies: number;\n"
        "    shops_total: number; people_total: number;\n"
        "};\n"
        "\n"
        "export async function fetchWeeklyNumbers(): Promise<WeeklyNumbers | null> {\n"
        "    try {\n"
        "        const response = await req('rpc/weekly_numbers', { method: 'POST', body: '{}' });\n"
        "        if (!response.ok) return null;\n"
        "        const data = await response.json() as WeeklyNumbers;\n"
        "        if (!data || typeof data.people_total !== 'number') return null;\n"
        "        return data;\n"
        "    } catch { return null; }\n"
        "}\n"
        "\n"
    )
    s = sub_once(s, old_block, "", "supabaseLayer weekly block")
    if "weekly_numbers" in s or "WeeklyNumbers" in s:
        raise AssertionError("supabaseLayer still references weekly numbers")
    changes["app/src/supabaseLayer.ts"] = s

    # ---------- 7) style.css: remove the weekly card styles ----------
    s = read("app/src/style.css")
    old_css = (
        "/* كارت «أرقام الأسبوع»: أرقام المنطقة في آخر ٧ أيام */\n"
        ".mw-week {\n"
        "    margin: 12px 0;\n"
        "    padding: 14px;\n"
        "    border: 1px solid var(--mw-line);\n"
        "    border-radius: 16px;\n"
        "    background: var(--mw-card);\n"
        "}\n"
        ".mw-week-head { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; }\n"
        ".mw-week-ic {\n"
        "    display: inline-flex; align-items: center; justify-content: center;\n"
        "    width: 34px; height: 34px; border-radius: 11px;\n"
        "    background: var(--mw-coral-soft); color: var(--mw-coral);\n"
        "}\n"
        ".mw-week-head b { display: block; font-size: 14px; color: var(--mw-ink); }\n"
        ".mw-week-head em { display: block; font-size: 11px; font-style: normal; color: var(--mw-ink-2); margin-top: 2px; }\n"
        ".mw-week-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }\n"
        ".mw-week-cell {\n"
        "    display: flex; flex-direction: column; align-items: center; gap: 2px;\n"
        "    padding: 8px 4px; border-radius: 12px; background: var(--mw-bg);\n"
        "}\n"
        ".mw-week-cell b { font-size: 16px; color: var(--mw-ink); }\n"
        ".mw-week-cell span { font-size: 10px; color: var(--mw-ink-2); text-align: center; }\n"
    )
    s = sub_once(s, old_css, "", "style.css weekly block")
    if "mw-week" in s:
        raise AssertionError("style.css still has mw-week")
    changes["app/src/style.css"] = s

    # ---------- write everything only after all checks pass ----------
    for rel, text in changes.items():
        write(rel, text)
    print("OK edited:", ", ".join(sorted(changes)))


try:
    run()
except Exception:
    with io.open(ERR_FILE, 'w', encoding='utf-8') as f:
        f.write(traceback.format_exc())
    print(traceback.format_exc())
