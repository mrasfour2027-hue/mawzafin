# -*- coding: utf-8 -*-
import io, sys


def patch(path, pairs, append=None, append_marker=None):
    text = io.open(path, encoding='utf-8').read()
    changed = False
    for old, new in pairs:
        if new in text:
            continue
        if old not in text:
            print('MISSING in', path, ':', repr(old[:120]))
            sys.exit(1)
        text = text.replace(old, new, 1)
        changed = True
    if append and (append_marker is None or append_marker not in text):
        text = text.rstrip('\n') + '\n' + append
        changed = True
    if changed:
        io.open(path, 'w', encoding='utf-8').write(text)
        print('patched', path)
    else:
        print('already patched', path)


# ---------- App.tsx ----------
app_old_toast = """    useEffect(() => {
        if (!toast) return;
        const timer = window.setTimeout(() => setToast(''), 2600);
        return () => window.clearTimeout(timer);
    }, [toast]);
"""

app_nav_hook = """
    // شريط التنقل بيتقاس ارتفاعه الحقيقي (بيختلف مع السيف-أريا وحجم الخط)،
    // عشان شاشات الشات تاخد المساحة الفاضلة بالظبط وتفضل خانة الكتابة فوقه.
    const navRef = useRef<HTMLElement | null>(null);
    useEffect(() => {
        const nav = navRef.current;
        if (!nav) return;
        const apply = () => {
            const height = Math.round(nav.getBoundingClientRect().height);
            if (height > 0) document.documentElement.style.setProperty('--mw-nav-h', `${height}px`);
        };
        apply();
        let observer: ResizeObserver | null = null;
        try {
            observer = new ResizeObserver(apply);
            observer.observe(nav);
        } catch { /* webview قديم */ }
        window.addEventListener('resize', apply);
        const timer = window.setTimeout(apply, 300);
        return () => {
            if (observer) observer.disconnect();
            window.removeEventListener('resize', apply);
            window.clearTimeout(timer);
        };
    }, [state.profile.name]);
"""

app_old_main_tab = "    const mainTab = screen === 'home' || screen === 'offers' || screen === 'market' || screen === 'add' || screen === 'account';\n"
app_new_main_tab = app_old_main_tab + "    // شاشات الشات بتاخد طول الشاشة بالظبط عشان الكومبوزر يفضل فوق شريط التنقل\n    const fullScreen = screen === 'chat' || screen === 'personchat' || screen === 'dm' || screen === 'ask' || screen === 'inbox' || screen === 'allchats';\n"

app_old_return = """        <div className="mw-root" dir="rtl" lang="ar">
            <div className="mw-app">
                {appUpdate && !updateHidden ? (
"""
app_new_return = """        <div className="mw-root" dir="rtl" lang="ar">
            <div className={fullScreen ? 'mw-app is-fullscreen' : 'mw-app'}>
                {appUpdate && !updateHidden ? (
"""

patch('app/src/App.tsx', [
    (app_old_toast, app_old_toast + app_nav_hook),
    (app_old_main_tab, app_new_main_tab),
    (app_old_return, app_new_return),
    ('<nav className="mw-nav" aria-label="أقسام التطبيق">', '<nav className="mw-nav" ref={navRef} aria-label="أقسام التطبيق">'),
])


# ---------- style.css ----------
style_root_old = """    --mw-blue: #5b6ef5;
    --mw-shadow: 0 6px 18px rgba(28, 39, 64, 0.06);
}
"""
style_root_new = """    --mw-blue: #5b6ef5;
    --mw-shadow: 0 6px 18px rgba(28, 39, 64, 0.06);
    --mw-nav-h: 66px;
}
"""

style_fullscreen = """
/* ---------- شاشات الشات: الأب يقفل على قد الشاشة ----------
   الصفحة بتاخد المساحة الفاضلة بالظبط بين أي حاجة فوق (شريط التحديث/توست/تحذير حفظ)
   وشريط التنقل تحت، فالكومبوزر يفضل ظاهر كامل فوق البار مهما كان ارتفاع اللي فوق أو السيف-أريا. */
.mw-app.is-fullscreen {
    height: 100vh;
    height: 100dvh;
    min-height: 0;
    overflow: hidden;
    padding-bottom: var(--mw-nav-h);
}
.mw-app.is-fullscreen .mw-page:not(.is-hidden) {
    display: flex;
    flex-direction: column;
    flex: 1 1 auto;
    min-height: 0;
    overflow: hidden;
}
.mw-app.is-fullscreen .mw-page.is-hidden { display: none; }
.mw-app.is-fullscreen .mw-fine-print { display: none; }
.mw-app.is-fullscreen .mw-chat-wrap {
    flex: 1 1 auto;
    min-height: 0;
    max-height: none;
    padding: 4px 0 6px;
    align-items: stretch;
}
.mw-app.is-fullscreen .mw-chat-wrap.mw-chat-wrap-paper {
    flex-direction: column;
    padding: 4px 0 6px;
}
.mw-app.is-fullscreen .mw-chat-wrap.mw-chat-wrap-paper > .mw-screen.mw-chat {
    flex: 0 1 auto;
    height: min(100%, 640px);
    min-height: 0;
    max-height: 100%;
}
.mw-app.is-fullscreen .mw-page > .mw-screen.mw-chat {
    flex: 1 1 auto;
    height: auto;
    min-height: 0;
}
.mw-app.is-fullscreen .mw-page .mz-shell.mz-screen-fill {
    flex: 1 1 auto;
    min-height: 0;
    height: auto;
    max-height: none;
    width: 100%;
}
@media (min-width: 700px) {
    .mw-app.is-fullscreen {
        height: calc(100vh - 48px);
        height: calc(100dvh - 48px);
        padding-bottom: 0;
    }
}
"""

patch('app/src/style.css', [
    (style_root_old, style_root_new),
    ('padding: 5px 5px 6px; margin-top: auto; position: fixed;', 'padding: 5px 5px calc(6px + env(safe-area-inset-bottom, 0px)); margin-top: auto; position: fixed;'),
], append=style_fullscreen, append_marker='.mw-app.is-fullscreen {')


# ---------- chatsWA.tsx ----------
privacy_old = """export const PRIVACY: Record<WaKind, string> = {
    area: 'إنت شايف الأسماء الحقيقية هنا. أي حد تاني في دردشة منطقتنا بيشوف «مجهول الهوية».',
    shop: 'المحادثة بينك وبين المحل. صاحب المحل بيشوفك «جار» بس، ورقمك مش ظاهر.',
    dm: 'محادثة خاصة بينك وبين الشخص ده. رقمك مش بيظهر لحد.',
    support: 'الدعم بيوصل لصاحب التطبيق. مفيش أرقام بتتبعت في الشات ده.',
    ride: 'شات المشوار بينك وبين السواق، وفيه الخريطة عشان تلاقوا بعض.',
};
"""
privacy_new = """export const PRIVACY: Record<WaKind, string> = {
    area: 'إنت شايف الأسماء الحقيقية · الباقي بيشوف «مجهول الهوية»',
    shop: 'بينك وبين المحل · رقمك مش ظاهر وصاحب المحل بيشوفك «جار»',
    dm: 'محادثة خاصة بينك وبينه · رقمك مش بيظهر لحد',
    support: 'الدعم بيوصل لصاحب التطبيق · مفيش أرقام بتتبعت',
    ride: 'شات المشوار بينك وبين السواق · الخريطة عشان تلاقوا بعض',
};
"""

privacy_ref_old = """    const tone = TONES[waTone(kind)];
    const boxRef = React.useRef<HTMLDivElement | null>(null);
"""
privacy_ref_new = """    const tone = TONES[waTone(kind)];
    const [privacyOpen, setPrivacyOpen] = useState(false);
    const boxRef = React.useRef<HTMLDivElement | null>(null);
"""

privacy_jsx_old = '            <p className="mz-privacy"><WaIcon name="shield" size={15} color="#5b6ef5" /> {privacy || PRIVACY[kind]}</p>\n'
privacy_jsx_new = """            <button
                type="button"
                className={privacyOpen ? 'mz-privacy is-open' : 'mz-privacy'}
                onClick={() => setPrivacyOpen((open) => !open)}
                aria-expanded={privacyOpen}
                title={privacy || PRIVACY[kind]}
            >
                <WaIcon name="shield" size={14} color="#5b6ef5" />
                <span>{privacy || PRIVACY[kind]}</span>
            </button>
"""

patch('app/src/chatsWA.tsx', [
    (privacy_old, privacy_new),
    (privacy_ref_old, privacy_ref_new),
    (privacy_jsx_old, privacy_jsx_new),
])


# ---------- chatsWA.css ----------
css_privacy_old = """.mz-privacy {
    margin: 8px 10px 0;
    padding: 7px 9px;
    border-radius: 11px;
    background: var(--mz-card-2);
    border: 1px solid var(--mz-line-paper);
    font-size: 10.5px;
    line-height: 1.55;
    color: var(--mz-ink-soft);
    display: flex;
    gap: 6px;
    align-items: flex-start;
}
"""
css_privacy_new = """.mz-privacy {
    flex: 0 0 auto;
    margin: 5px 10px 0;
    padding: 4px 8px;
    border-radius: 9px;
    background: var(--mz-card-2);
    border: 1px solid var(--mz-line-paper);
    font-family: inherit;
    font-size: 10px;
    line-height: 1.45;
    color: var(--mz-ink-soft);
    display: flex;
    gap: 5px;
    align-items: center;
    text-align: start;
    width: calc(100% - 20px);
    cursor: pointer;
}
.mz-privacy svg { flex: 0 0 auto; }
.mz-privacy span { flex: 1 1 auto; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.mz-privacy.is-open { align-items: flex-start; }
.mz-privacy.is-open span { white-space: normal; overflow: visible; }
"""

patch('app/src/chatsWA.css', [
    (css_privacy_old, css_privacy_new),
    ('.mz-banner {\n    margin: 8px 10px 0;', '.mz-banner {\n    flex: 0 0 auto;\n    margin: 8px 10px 0;'),
])


# ---------- allchats.tsx ----------
old_owner_privacy = "const OWNER_PRIVACY = 'إنت شايف الأسماء الحقيقية هنا. أي حد تاني في التطبيق بيشوف «مجهول الهوية».';"
new_owner_privacy = "const OWNER_PRIVACY = 'إنت شايف الأسماء الحقيقية · الباقي بيشوف «مجهول الهوية»';"

patch('app/src/allchats.tsx', [
    (old_owner_privacy, new_owner_privacy),
])

print('v77 layout patch done')
