import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Icon, type IconName } from './icons';
import { areaLogo, areaLabel } from './areaBrand';
import { area, reportStatus } from './data';
import { allReviews, mergedShops, newComplaints, ratingOf, tryInnerBack, useAppState, type Ctx, type Notif, type Screen } from './store';
import { HomeScreen } from './home';
import { CasesScreen } from './cases';
import { OffersScreen } from './offers';
import { PricesScreen } from './prices';
import { MarketScreen } from './market';
import { AddScreen } from './add';
import { ChatScreen } from './chat';
import { AccountScreen } from './account';
import { ShopScreen } from './shop';
import { ComplaintsScreen } from './complaints';
import { readTheme, saveTheme, type Theme } from './theme';
import { SuggestionsScreen } from './suggestions';
import { IdeasScreen } from './ideas';
import { AskInboxScreen, AskScreen, OwnerAsksScreen } from './ask';
import { PersonScreen } from './person';
import { PersonChatScreen, setChatBack } from './personChat';
import { DmScreen } from './dm';
import { InboxScreen } from './inbox';
import { PhoneGate } from './phoneGate';
import { AllChatsScreen } from './allchats';
import { RequestsScreen } from './requests';
import { BrokerRegisterScreen, CraftRegisterScreen, DriverInboxScreen, DriverRegisterScreen, MyRegsScreen, OwnerRegsScreen, TeacherRegisterScreen, MyAsksScreen } from './registrations';
import { LoginScreen } from './login';
import { dataLayer } from './dataLayer';
import { runtime, sync, subscribeSync, flushOutbox, markNotificationsSeen, registerPush, pushNote, fetchInbox, fetchAskInbox, reportBuild, areaGet, areaSet, refreshNow } from './supabaseLayer';
import { askNotifications, nativePushError, nativePushToken, nativeVersion, notificationsAllowed, openNotificationSettings, pushSupported } from './push';
import { OwnerPanel, OwnerStrip } from './owner';
import { closeAllPanels } from './panels';
import { Btn, Panel, Toast } from './ui';
import { SupportScreen } from './support';
import { clearPhoneNotifications } from './push';
import { checkForUpdate, SITE_URL, type UpdateState } from './update';
import { openExternal, openLink } from './contact';
import { readSeen, hasNewerFromOthers, hasMarker, markSeen, newestAt, SEEN_EVENT } from './unread';
import { offersCount } from './arabic';
import { tap } from './supabaseLayer';
import logoUrl from './assets/logo.png';

const navItems: { id: Screen; label: string; icon: IconName }[] = [
    { id: 'home', label: 'الرئيسية', icon: 'home' },
    { id: 'offers', label: 'العروض', icon: 'gift' },
    { id: 'market', label: 'مستعمل', icon: 'bag' },
    { id: 'add', label: 'إضافة', icon: 'plus' },
    { id: 'chat', label: 'الشات', icon: 'chat' },
    { id: 'account', label: 'حسابي', icon: 'user' },
];

const screens: Screen[] = ['home', 'offers', 'market', 'add', 'chat', 'account', 'shop', 'complaints', 'suggestions', 'requests', 'regdriver', 'regteacher', 'regbroker', 'regcraft', 'regs', 'myregs', 'driverasks', 'myasks', 'ideas', 'ownerasks', 'allchats', 'prices', 'person', 'personchat', 'dm', 'inbox', 'cases', 'support'];



function startScreen(): { screen: Screen; shopId: string | null } {
    const candidates: string[] = [];
    try { candidates.push(window.location.hash.replace(/^#\/?/, '')); } catch { /* no hash here */ }
    try {
        const route = (window as unknown as { instinctFile?: { initialRoute?: string } }).instinctFile?.initialRoute;
        if (route) candidates.push(route.replace(/^\/?/, ''));
    } catch { /* no route here */ }
    for (const candidate of candidates) {
        const [name, id] = candidate.split('/');
        if (screens.includes(name as Screen)) return { screen: name as Screen, shopId: id || null };
    }
    return { screen: 'home', shopId: null };
}

type NavEntry = { screen: Screen; shopId: string | null; key: string; pushed: boolean };
let navSeq = 0;
const navKey = () => `nav-${++navSeq}`;

/**
 * الشاشة اللي جاية من إشعار أو لينك مالهاش تاريخ، فبنسيب تحتها الشاشة اللي هي جاية منها
 * عشان زر الرجوع ينزّل خطوة واحدة ومايطلعش بره التطبيق.
 */
function seedStack(start: { screen: Screen; shopId: string | null }): NavEntry[] {
    const root: NavEntry = { screen: 'home', shopId: null, key: navKey(), pushed: false };
    if (start.screen === 'home') return [root];
    const parent: Screen | null = start.screen === 'dm' ? 'inbox'
        : start.screen === 'personchat' ? 'asks'
            : start.screen === 'person' ? 'chat'
                : start.screen === 'support' ? 'account'
                    : null;
    const chain: NavEntry[] = parent ? [root, { screen: parent, shopId: null, key: navKey(), pushed: false }] : [root];
    return [...chain, { screen: start.screen, shopId: start.shopId, key: navKey(), pushed: false }];
}

export function App() {
    const [theme, setTheme] = useState<Theme>(() => readTheme());
    const { state, update } = useAppState();
    // كل لينك برّه التطبيق بيمشي على مسار واحد: الجسر بتاع الأبلكيشن لو إحنا جواه،
    // أو تاب جديد في المتصفح. من غير القاعدة دي، <a target="_blank"> جوه الـWebView
    // كان بيضيع بين الصفحة والشِل، واللي بيدوس عليه مبيحصلش حاجة.
    useEffect(() => {
        const onLink = (event: MouseEvent) => {
            const node = event.target as Element | null;
            const anchor = node && typeof (node as Element).closest === 'function'
                ? (node as Element).closest('a[href]') as HTMLAnchorElement | null
                : null;
            if (!anchor) return;
            // اللينكات اللي بتفتح نفسها بنفسها (زرار واتساب الإعلان مثلاً) مبتتلمسش هنا
            if (anchor.getAttribute('data-native-link') === '1') return;
            const href = (anchor.getAttribute('href') || '').trim();
            if (!/^(https?:|tel:|mailto:|sms:|whatsapp:|tg:)/i.test(href)) return;
            if (href.indexOf(window.location.origin + '/') === 0) return;
            event.preventDefault();
            event.stopPropagation();
            void openExternal(href);
        };
        document.addEventListener('click', onLink, true);
        return () => document.removeEventListener('click', onLink, true);
    }, []);
    // «فيه نسخة جديدة»: بيتشاف كل مرة التطبيق يفتح أو يرجع للمقدمة
    const [appUpdate, setAppUpdate] = useState<UpdateState>(null);
    const [updateHidden, setUpdateHidden] = useState(false);
    useEffect(() => {
        let alive = true;
        const look = async () => {
            const found = await checkForUpdate();
            if (alive) setAppUpdate(found);
        };
        void look();
        const onShow = () => { if (document.visibilityState === 'visible') void look(); };
        document.addEventListener('visibilitychange', onShow);
        return () => { alive = false; document.removeEventListener('visibilitychange', onShow); };
    }, []);
    const start = startScreen();
    // تاريخ حقيقي: كل شاشة بتتضاف فوق اللي قبلها، والرجوع بينزّل خطوة واحدة
    const [stack, setStack] = useState<NavEntry[]>(() => seedStack(start));
    const stackRef = useRef(stack);
    stackRef.current = stack;
    const top = stack[stack.length - 1];
    const screen = top.screen;
    const shopId = top.shopId;
    const popOne = () => setStack((current) => (current.length > 1 ? current.slice(0, -1) : current));
    const [toast, setToast] = useState('');
    const [ownerOpen, setOwnerOpen] = useState(false);
    const [headerPanel, setHeaderPanel] = useState<'notifs' | 'area' | null>(null);
    const [areaSwitch, setAreaSwitch] = useState(false);
    // شاشة اختيار المنطقة: بتظهر مرة واحدة للحساب، وبعدها من زرار «منطقتنا» في الهيدر
    const [areaPick, setAreaPick] = useState(false);
    // عدّاد «رسايلي»: الرسايل الخاصة اللي لسه حد مفتحهاش. الباقي على الجرس.
    const [inboxUnread, setInboxUnread] = useState(0);
    // كارت صاحب المحل فوق الرئيسية: عدد رسايل العملاء اللي لسه مقروءتش في محله هو بس
    const [shopAlert, setShopAlert] = useState<{ count: number; thread: string | null }>({ count: 0, thread: null });
    const [seen, setSeen] = useState(readSeen());
    const [saveState, setSaveState] = useState({ pending: sync.pending, failed: sync.failed });
    const [notice, setNotice] = useState('');
    // الرقم بقى مطلوب: الشاشة بتظهر لكل حساب من غير رقم وبتفضل قدامه لحد ما يحفظه
    const [phoneGate, setPhoneGate] = useState(false);

    // The server can give the person a different name than the one they typed, and
    // they have to see that once, in their own language, instead of wondering.
    useEffect(() => {
        const timer = window.setInterval(() => {
            if (runtime.notice) {
                const text = runtime.notice;
                runtime.notice = '';
                let dismissed = '';
                try { dismissed = localStorage.getItem('mawzafin.notice.dismissed') || ''; } catch { /* storage blocked */ }
                if (text !== dismissed) setNotice(text);
            }
            if (runtime.phoneMissing && state.profile.name) setPhoneGate(true);
        }, 700);
        return () => window.clearInterval(timer);
    }, [state.profile.name]);

    useEffect(() => subscribeSync(() => setSaveState({ pending: sync.pending, failed: sync.failed })), []);

    useEffect(() => {
        const reread = () => setSeen(readSeen());
        window.addEventListener(SEEN_EVENT, reread);
        return () => window.removeEventListener(SEEN_EVENT, reread);
    }, []);

    // First run on this device: whatever is already in the chat counts as read, so the
    // dot only ever means a message that arrived while this person had the app closed.
    useEffect(() => {
        if (!state.profile.name || hasMarker()) return;
        markSeen('chat', newestAt(state.chat));
        markSeen('ride', newestAt(state.rides.flatMap((ride) => ride.messages)));
    }, [state.profile.name]);

    // A ride counts only for someone who is in it, and only for other people's messages.
    const rideUnread = state.rides.some((ride) => ride.members.includes('أنت') && hasNewerFromOthers(ride.messages, seen.ride));
    const chatUnread = hasNewerFromOthers(state.chat, seen.chat) || rideUnread;

    const shops = useMemo(() => mergedShops(state), [state]);
    const reviews = useMemo(() => allReviews(state), [state]);

    useEffect(() => {
        const onPop = () => {
            // لو فيه محادثة مفتوحة جوّه الشاشة، الرجوع يقفلها الأول ويخلّي الشاشة زي ما هي
            if (tryInnerBack()) {
                try { window.history.pushState({ mawzafin: true }, ''); } catch { /* no history here */ }
                return;
            }
            popOne();
            setHeaderPanel(null);
            setOwnerOpen(false);
            closeAllPanels();
        };
        window.addEventListener('popstate', onPop);
        return () => window.removeEventListener('popstate', onPop);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        if (!toast) return;
        const timer = window.setTimeout(() => setToast(''), 2600);
        return () => window.clearTimeout(timer);
    }, [toast]);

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

    // السكرول بيتصفّر بس لما الشاشة تزيد (شاشة جديدة)، مش لما نرجع لشاشة كانت مفتوحة
    const depth = stack.length;
    const lastDepth = useRef(depth);
    useEffect(() => {
        if (depth <= lastDepth.current) { lastDepth.current = depth; return; }
        lastDepth.current = depth;
        try { window.scrollTo(0, 0); } catch { /* the viewer owns scrolling */ }
        try { (window.parent as Window).scrollTo(0, 0); } catch { /* cross-origin viewer frame */ }
    }, [depth, screen, shopId]);

    const closeOverlays = () => {
        setHeaderPanel(null);
        setOwnerOpen(false);
        closeAllPanels();
    };

    /** اختيار المنطقة: بيتحفظ على السيرفر، وبعده الحالة كلها بتتقرا من جديد */
    const pickArea = (id: string) => {
        setAreaPick(false);
        const label = areaLabel(id);
        areaSet(id)
            .then(() => setToast(`بقيت في ${label}`))
            .catch(() => setToast('مش عارفين ننقلك دلوقتي، جرّب تاني'));
    };

    /** المنطقتين اللي الحساب العادي بيتنقل بينهم — خورشيد مش من ضمنهم */
    const switchList = runtime.areas.filter((item) => item.id === 'mawzafin' || item.id === 'sakina');

    /** قفل شاشة الاختيار من غير تغيير: المنطقة اللي هو فيها تتسجل إنه شافها */
    const keepArea = () => {
        setAreaPick(false);
        void areaSet(runtime.myArea).catch(() => undefined);
    };

    /** الهيدر بيعرض المنطقة اللي الحساب فيها، وصاحب التطبيق لما يختار منطقة بيشوف اسمها ولوجوها */
    const shownArea = runtime.viewArea || runtime.myArea;

    /** صاحب التطبيق: يبص على منطقة واحدة لوحده، أو على الكل */
    const viewArea = (id: string) => {
        runtime.viewArea = id;
        setHeaderPanel(null);
        refreshNow();
    };

    /** شاشة جديدة فوق اللي احنا فيها — الرجوع بيرجع للشاشة دي زي ما هي. */
    const go = (next: Screen, id?: string) => {
        const sid = id ?? null;
        const cur = stackRef.current[stackRef.current.length - 1];
        closeOverlays();
        if (cur.screen === next && cur.shopId === sid) return;
        try { window.history.pushState({ mawzafin: next }, ''); } catch { /* no history here */ }
        setStack((current) => {
            const grown = [...current, { screen: next, shopId: sid, key: navKey(), pushed: true }];
            // مش محتاجين نحتفظ بتاريخ أطول من 8 شاشات
            return grown.length > 8 ? [grown[0], ...grown.slice(-7)] : grown;
        });
    };

    /** أقسام الشريط السفلي: قسم جديد من الأول، مش فوق الشاشة الحالية. */
    const goRoot = (next: Screen) => {
        const cur = stackRef.current[stackRef.current.length - 1];
        closeOverlays();
        if (cur.screen === next && !cur.shopId) return;
        try { window.history.pushState({ mawzafin: next }, ''); } catch { /* no history here */ }
        setStack((current) => [current[0], { screen: next, shopId: null, key: navKey(), pushed: true }]);
    };

    /** خطوة واحدة لورا. على أول شاشة بس ده اللي بيطلّع بره التطبيق. */
    const back = () => {
        closeOverlays();
        const cur = stackRef.current[stackRef.current.length - 1];
        if (stackRef.current.length <= 1) {
            try { window.history.back(); } catch { /* مفيش تاريخ: الشاشة الأولى */ }
            return;
        }
        if (cur.pushed) {
            try { window.history.back(); return; } catch { /* مفيش تاريخ: ننزّل الاستاك بإيدينا */ }
        }
        popOne();
    };

    const ctx: Ctx = {
        state,
        update,
        shops,
        reviewsFor: (id: string) => reviews.filter((review) => review.shopId === id),
        ratingOf: (shop) => ratingOf(state, shop),
        shopById: (id: string) => shops.find((shop) => shop.id === id),
        screen,
        shopId,
        go,
        openPerson: (personId: string) => go('person', personId),
        openPersonChat: (personId: string, from: 'person' | 'asks' = 'person') => { setChatBack(from); go('personchat', personId); },
        openDm: (dmId: string) => go('dm', dmId),
        openInbox: () => go('inbox'),
        shopAlert,
        clearShopAlert: () => setShopAlert({ count: 0, thread: null }),
        back,
        toast: setToast,
    };

    // A push carries the screen it is about: read it once, then drop it from the address.
    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const route = params.get('go');
        if (!route) return;
        try {
            window.history.replaceState(null, '', window.location.pathname);
        } catch (problem) {
            // an embedded viewer without history: the address just stays as it is
        }
        if (route === 'chat') { go('chat'); return; }
        if (route === 'inbox') { go('inbox'); return; }
        if (route === 'support') { go('support'); return; }
        if (route.indexOf('dm:') === 0) { go('dm', route.slice(3)); return; }
        if (route.indexOf('shop:') === 0) { go('shop', route.slice(5)); return; }
        if (route.indexOf('ride:') === 0) {
            update((current) => ({ ...current, uiRidePanel: true }));
            go('home');
            return;
        }
        go('home');
    }, []);

    // The phone's push token goes up once a person is signed in, so the server can reach them.
    useEffect(() => {
        if (!state.profile.name) return;
        void registerPushNow('login');
    }, [state.profile.name]);

    // بصمة البيلد تطلع مرة مع كل فتح، عشان أي حساب نعرف شغّال على أنهي نسخة
    useEffect(() => {
        if (!state.profile.name) return;
        void reportBuild();
    }, [state.profile.name]);

    // أيقونة التطبيق (المفضلة + أيقونة الشاشة الرئيسية) بتتبع منطقة الحساب
    useEffect(() => {
        if (!runtime.myArea) return;
        const icon = areaLogo(runtime.myArea) || runtime.appLogo;
        if (!icon) return;
        try {
            document.querySelectorAll<HTMLLinkElement>('link[rel="apple-touch-icon"], link[rel="icon"]').forEach((link) => {
                link.href = icon;
            });
        } catch { /* متصفح قديم */ }
    }, [state.profile.name]);

    // مين مسموح له يغيّر منطقته: صاحب التطبيق دايمًا، والحساب العادي لما المفتاح يتفتح من السيرفر
    useEffect(() => {
        if (!state.profile.name) return;
        let alive = true;
        void areaGet().then(() => undefined).catch(() => undefined);
        return () => { alive = false; };
    }, [state.profile.name]);

    // صندوق الرسايل: عدّاد صغير بيتحدّث وهو مفتوح، عشان الرسالة الخاصة تبان من غير ما تفتح الشاشة
    useEffect(() => {
        if (!state.profile.name) return;
        let alive = true;
        const look = async () => {
            try {
                const data = await fetchInbox();
                if (!alive) return;
                // خيوط المحلات اللي أنا سألت فيها: رد المحل بيعدّ في «رسايلي» برضه
                let myAsks = 0;
                try {
                    const box = await fetchAskInbox();
                    myAsks = box.mine.reduce((sum, row) => sum + (row.unread || 0), 0);
                } catch { /* المحلات لوحدها مش هتوقف العدّاد */ }
                setInboxUnread(data.dms.reduce((sum, row) => sum + (row.unread || 0), 0)
                    + data.shops.reduce((sum, row) => sum + (row.unread || 0), 0) + myAsks
                    + ((data.support && data.support.unread) || 0));
                // خيوط محلاته هو بس اللي بترجع من السيرفر، فالعدّاد ده بيخص محله ومش بيخلط محل تاني
                const shopCount = data.shops.reduce((sum, row) => sum + (row.unread || 0), 0);
                const firstShop = data.shops.find((row) => (row.unread || 0) > 0) ?? null;
                setShopAlert({ count: shopCount, thread: firstShop ? firstShop.id : null });
            } catch { /* الشبكة فصلت: بيفضل العدّاد اللي كان */ }
        };
        void look();
        const timer = window.setInterval(() => {
            if (document.visibilityState === 'visible') void look();
        }, 30000);
        const onShow = () => { if (document.visibilityState === 'visible') void look(); };
        document.addEventListener('visibilitychange', onShow);
        return () => { alive = false; window.clearInterval(timer); document.removeEventListener('visibilitychange', onShow); };
    }, [state.profile.name]);

    /** A notification opens the screen it is about, not a generic list. */
    const openNotification = (item: Notif) => {
        setHeaderPanel(null);
        clearPhoneNotifications();
        if (item.kind === 'chat') { go('chat'); return; }
        if (item.kind === 'support') { go('support'); return; }
        if (item.kind === 'ask_new' || item.kind === 'ask_reply' || item.kind === 'ask_any') {
            if (item.ref) { go('ask', item.ref); return; }
            go('home');
            return;
        }
        if (item.kind === 'shop_review' || item.kind === 'review_reply') {
            if (item.shopId) { go('shop', item.shopId); return; }
            go('home');
            return;
        }
        if (item.kind === 'ride_new') {
            update((current) => ({ ...current, uiRideList: true }));
            go('home');
            return;
        }
        if (item.kind === 'ride_message') {
            update((current) => ({ ...current, uiRidePanel: true }));
            go('home');
            return;
        }
        // أي إشعار تاني: بنفتح الرئيسية بس، من غير ما نفتح أي حاجة لوحدنا
        go('home');
    };

    // the bell must always have a list to draw, even if a reply came back odd
    const serverNotifs = Array.isArray(state.notifications) ? state.notifications : [];
    // آخر رسالة في الدرشة العامة لها مكان في الجرس: أي إشعار درشة يبقى له صف جوه التطبيق،
    // حتى لو صاحب الرسالة مش موجود أو الرسالة نفسها اتمسحت بعد كده.
    const lastOtherChat = [...state.chat].reverse().find((message) => !message.mine && !message.support && !message.deleted && message.at);
    const chatNotif: Notif | null = lastOtherChat && lastOtherChat.at && lastOtherChat.at > seen.chat
        ? { id: `chat-${lastOtherChat.id}`, kind: 'chat', title: 'رسالة جديدة في دردشة منطقتنا', when: lastOtherChat.when, at: lastOtherChat.at, unread: true }
        : null;
    const notifList = chatNotif ? [chatNotif, ...serverNotifs] : serverNotifs;
    const notifBadge = state.notifUnread + (chatNotif ? 1 : 0);

    // «فعّل الإشعارات»: one flow, used by the bell and by the home banner.
    const [notifOn, setNotifOn] = useState<boolean>(() => {
        try { return notificationsAllowed() === true; } catch { return false; }
    });
    const [bannerHidden, setBannerHidden] = useState(false);
    const [canPush] = useState<boolean>(() => {
        try { return pushSupported(); } catch { return false; }
    });

    const enableNotifications = () => {
        let granted = false;
        try { granted = askNotifications(); } catch { granted = false; }
        if (granted) {
            setNotifOn(true);
            void registerPushNow('tap').then((done) => { if (done) setToast('الإشعارات اتفعّلت'); });
            return;
        }
        // The system dialog is on screen now: look again once it is answered.
        window.setTimeout(() => {
            let ok = false;
            try { ok = notificationsAllowed() === true; } catch { ok = false; }
            if (ok) {
                setNotifOn(true);
                void pushNote('permission', 'granted');
                void registerPushNow('granted').then((done) => { if (done) setToast('الإشعارات اتفعّلت'); });
                return;
            }
            void pushNote('permission', 'denied');
            try { openNotificationSettings(); } catch { /* nothing to open here */ }
        }, 1800);
    };

    // Coming back from the phone's settings: the banner should already be gone.
    useEffect(() => {
        const look = () => {
            try { if (notificationsAllowed() === true) setNotifOn(true); } catch { /* not the app */ }
        };
        document.addEventListener('visibilitychange', look);
        return () => document.removeEventListener('visibilitychange', look);
    }, []);

    /**
     * Firebase hands the token up a moment after it is asked, so try a few times
     * instead of giving up after one empty answer.
     */
    const pushTries = useRef<{ at: number; n: number }>({ at: 0, n: 0 });
    const pushGaveUp = useRef(false);

    const registerPushNow = async (why = 'start'): Promise<boolean> => {
        // سقف المحاولات: ٣ في ١٠ دقايق. بعدها بنسيب المحاولة ونقولها مرة واحدة بدل ما نفضل نحاول
        const now = Date.now();
        if (now - pushTries.current.at > 10 * 60 * 1000) pushTries.current = { at: now, n: 0 };
        if (pushTries.current.n >= 3) {
            if (!pushGaveUp.current) {
                pushGaveUp.current = true;
                setToast('الإشعارات في المتصفح مش مدعومة');
            }
            return false;
        }
        pushTries.current.n += 1;
        const shell = (() => { try { return nativeVersion(); } catch { return ''; } })();
        let supported = false;
        try { supported = pushSupported(); } catch { supported = false; }
        if (!supported) {
            void pushNote('no_bridge', `${why}|${shell}`);
            return false;
        }
        for (let attempt = 0; attempt < 4; attempt += 1) {
            const token = nativePushToken();
            if (token && token.length > 20) {
                try {
                    await registerPush(token);
                    void pushNote('register_ok', `${why}|${shell}|${token.slice(0, 14)}`);
                    return true;
                } catch (problem) {
                    void pushNote('register_failed', `${why}|${shell}|${String((problem as Error)?.message || '').slice(0, 80)}`);
                    return false;
                }
            }
            await new Promise((resolve) => window.setTimeout(resolve, 1200));
        }
        const trouble = (() => { try { return nativePushError(); } catch { return ''; } })();
        void pushNote('no_token', `${why}|${shell}|${trouble}`);
        return false;
    };

    /** شاشة واحدة من الاستاك. اللي ورا بيفضل متحمّل، فالرجوع بيلاقيه زي ما سابه. */
    const renderScreen = (entry: NavEntry) => {
        const id = entry.shopId;
        switch (entry.screen) {
            case 'home': return <HomeScreen ctx={ctx} />;
            case 'cases': return <CasesScreen ctx={ctx} initial={id} />;
            case 'offers': return <OffersScreen ctx={ctx} />;
            case 'market': return <MarketScreen ctx={ctx} />;
            case 'add': return <AddScreen ctx={ctx} />;
            case 'chat': return <div className="mw-chat-wrap mw-chat-wrap-paper"><ChatScreen ctx={ctx} /></div>;
            case 'account': return <AccountScreen ctx={ctx} />;
            case 'support': return <SupportScreen ctx={ctx} />;
            case 'prices': return <PricesScreen ctx={ctx} />;
            case 'shop': return id ? <ShopScreen ctx={ctx} shopId={id} /> : null;
            case 'complaints': return <ComplaintsScreen ctx={ctx} />;
            case 'suggestions': return <SuggestionsScreen ctx={ctx} />;
            case 'ideas': return <IdeasScreen ctx={ctx} />;
            case 'requests': return <RequestsScreen ctx={ctx} />;
            case 'regdriver': return <DriverRegisterScreen ctx={ctx} />;
            case 'regteacher': return <TeacherRegisterScreen ctx={ctx} />;
            case 'regbroker': return <BrokerRegisterScreen ctx={ctx} />;
            case 'regcraft': return <CraftRegisterScreen ctx={ctx} />;
            case 'regs': return runtime.isOwner ? <OwnerRegsScreen ctx={ctx} /> : null;
            case 'myregs': return <MyRegsScreen ctx={ctx} />;
            case 'driverasks': return runtime.isOwner ? <DriverInboxScreen ctx={ctx} /> : null;
            case 'myasks': return <MyAsksScreen ctx={ctx} />;
            case 'ask': return id ? <AskScreen ctx={ctx} threadId={id} /> : null;
            case 'asks': return <AskInboxScreen ctx={ctx} />;
            case 'ownerasks': return runtime.isOwner ? <OwnerAsksScreen ctx={ctx} /> : null;
            case 'allchats': return runtime.isOwner ? <AllChatsScreen ctx={ctx} /> : null;
            case 'person': return runtime.isOwner && id ? <PersonScreen ctx={ctx} personId={id} /> : null;
            case 'personchat': return runtime.isOwner && id ? <div className="mw-chat-wrap mw-chat-wrap-paper"><PersonChatScreen ctx={ctx} personId={id} /></div> : null;
            case 'inbox': return <InboxScreen ctx={ctx} />;
            case 'dm': return id ? <DmScreen ctx={ctx} dmId={id} /> : null;
            default: return null;
        }
    };

    const mainTab = screen === 'home' || screen === 'offers' || screen === 'market' || screen === 'add' || screen === 'account';
    // شاشات الشات بتاخد طول الشاشة بالظبط عشان الكومبوزر يفضل فوق شريط التنقل
    const fullScreen = screen === 'chat' || screen === 'personchat' || screen === 'dm' || screen === 'ask' || screen === 'inbox' || screen === 'allchats';
    const newCount = newComplaints(state);

    if (!state.profile.name) {
        return (
            <div className="mw-root" dir="rtl" lang="ar">
                <div className="mw-app">
                    <LoginScreen ctx={ctx} />
                    {saveState.failed ? (
                    <div className="mw-save-bar is-failed">
                        <span>مش قادرين نحفظ آخر حاجة على السيرفر. اللي كتبته محفوظ على الموبايل.</span>
                        <button type="button" onClick={() => { void flushOutbox(); }}>جرّب تاني</button>
                    </div>
                ) : saveState.pending ? (
                    <div className="mw-save-bar"><span>بيترفع على السيرفر...</span></div>
                ) : null}

                <p className="mw-fine-print">{dataLayer.storageLabel}.</p>
                </div>
            </div>
        );
    }

    return (
        <div className="mw-root" dir="rtl" lang="ar">
            <div className={fullScreen ? 'mw-app is-fullscreen' : 'mw-app'}>
                {appUpdate && !updateHidden ? (
                    <div className="mw-update-bar">
                        <span>
                            فيه نسخة جديدة من التطبيق{appUpdate.latest ? ` (${appUpdate.latest})` : ''} — نزّلها عشان كل حاجة تشتغل صح
                            <a className="mw-update-link" href={SITE_URL} target="_blank" rel="noreferrer" dir="ltr">{SITE_URL}</a>
                        </span>
                        <button type="button" className="mw-update-now"
                            onClick={() => { void openLink(SITE_URL + 'download/'); }}>
                            حدّث دلوقتي
                        </button>
                        <button type="button" className="mw-update-later" aria-label="بعدين" onClick={() => setUpdateHidden(true)}>
                            بعدين
                        </button>
                    </div>
                ) : null}
                {mainTab ? (
                    <header className="mw-head">
                        <img className="mw-brand-logo" src={areaLogo(shownArea) || runtime.appLogo || logoUrl} alt={areaLabel(shownArea)} />
                        <button type="button" className="mw-icon-btn mw-area-btn" aria-label={`المنطقة: ${areaLabel(shownArea)} — دوس تغيّرها`}
                            onClick={() => {
                                if (!runtime.isOwner && runtime.canSwitch) {
                                    setHeaderPanel(null);
                                    setAreaSwitch(true);
                                } else {
                                    setHeaderPanel(headerPanel === 'area' ? null : 'area');
                                }
                            }}>
                            <Icon name="pin" size={21} />
                        </button>
                        <div className="mw-head-title">
                            <h1>
                                <span className="mw-head-word">{areaLabel(shownArea)}</span>
                                {runtime.isOwner && runtime.viewArea ? <span className="mw-user-chip">بصّ من بره</span> : null}
                                {state.profile.name ? <span className="mw-user-chip">{state.profile.name}</span> : null}
                            </h1>
                            <p>دليل وعروض منطقتنا</p>
                        </div>
                        <button type="button" className="mw-icon-btn mw-idea-btn" aria-label="اقتراحات للتطبيق"
                            onClick={() => go('ideas')}>
                            <Icon name="bulb" size={19} />
                        </button>
                        <button type="button" className="mw-icon-btn mw-inbox-btn" aria-label={`رسايلي${inboxUnread ? `، ${inboxUnread} رسالة جديدة` : ''}`}
                            onClick={() => go('inbox')}>
                            <Icon name="mail" size={20} />
                            {inboxUnread > 0 ? <span className="mw-badge">{inboxUnread > 9 ? '9+' : inboxUnread}</span> : null}
                        </button>
                        <button type="button" className="mw-icon-btn mw-bell" aria-label={`الإشعارات${notifBadge ? `، ${notifBadge} جديد` : ''}`}
                            onClick={() => {
                                const opening = headerPanel !== 'notifs';
                                setHeaderPanel(opening ? 'notifs' : null);
                                if (!opening) return;
                                // opening the list is what marks it read, and the count follows at once
                                markNotificationsSeen().catch(() => undefined);
                                // فتح الجرس يعني إن اللي في الدرشة اتشاف كمان
                                markSeen('chat', newestAt(state.chat));
                                update((current) => ({
                                    ...current,
                                    notifUnread: 0,
                                    notifications: (Array.isArray(current.notifications) ? current.notifications : []).map((item) => ({ ...item, unread: false })),
                                }));
                            }}>
                            <Icon name="bell" size={20} />
                            {notifBadge > 0 ? <span className="mw-badge">{notifBadge > 9 ? '9+' : notifBadge}</span> : null}
                        </button>
                    </header>
                ) : null}

                {mainTab && canPush && !notifOn && !bannerHidden ? (
                    <div className="mw-notif-banner">
                        <button type="button" className="mw-nb-close" aria-label="إخفاء" onClick={() => setBannerHidden(true)}>
                            <Icon name="close" size={14} />
                        </button>
                        <p>فعّل الإشعارات عشان طلبات المشوار والعروض توصلك أول ما تنزل.</p>
                        <button type="button" className="mw-nb-btn" onClick={enableNotifications}>فعّل الإشعارات</button>
                    </div>
                ) : null}

                {mainTab ? (
                    <div className={runtime.isOwner ? 'mw-strip' : 'mw-strip is-solo'}>
                        {runtime.isOwner ? <OwnerStrip count={runtime.registered} onOpen={() => setOwnerOpen(true)} /> : null}
                        <button type="button" className="mw-theme-btn"
                            aria-label={theme === 'dark' ? 'المود الفاتح' : 'المود الداكن'}
                            onClick={() => {
                                const next = theme === 'dark' ? 'light' : 'dark';
                                setTheme(next);
                                saveTheme(next);
                            }}>
                            <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={14} />
                            <span>{theme === 'dark' ? 'فاتح' : 'داكن'}</span>
                        </button>
                    </div>
                ) : null}

                {ownerOpen ? (
                    <OwnerPanel
                        onClose={() => setOwnerOpen(false)}
                        onPerson={(id) => { setOwnerOpen(false); ctx.openPerson(id); }}
                    />
                ) : null}

                {headerPanel === 'notifs' ? (
                    <div className="mw-screen-pad">
                        <Panel title="الإشعارات" subtitle="آخر التحديثات في منطقتنا" onClose={() => setHeaderPanel(null)}>
                            {(() => {
                                let canPush = false;
                                try { canPush = pushSupported(); } catch { canPush = false; }
                                if (!canPush) {
                                    return (
                                        <div className="mw-push-row">
                                            <b>الإشعارات في تطبيق الأندرويد بس</b>
                                            <p className="mw-note mw-fine">المتصفح مش بيوصّل إشعارات. نزّل التطبيق وهتوصلك طلبات المشوار والعروض أول ما تنزل.</p>
                                            <a className="mw-btn mw-btn-soft is-small" href="https://mrasfour2027-hue.github.io/mawzafin/download/" target="_blank" rel="noreferrer">
                                                <Icon name="phone" size={15} /><span>نزّل التطبيق</span>
                                            </a>
                                        </div>
                                    );
                                }
                                let allowed: boolean | null = null;
                                try { allowed = notificationsAllowed(); } catch { allowed = null; }
                                if (allowed) {
                                    return (
                                        <div className="mw-push-row">
                                            <p className="mw-note mw-fine">إشعارات الموبايل مفعّلة، وهيوصلك كل جديد حتى لو التطبيق مقفول.</p>
                                        </div>
                                    );
                                }
                                return (
                                    <div className="mw-push-row">
                                        <b>عايزين نبعتهالك على الموبايل؟</b>
                                        <p className="mw-note mw-fine">محتاجين إذن منك، وبنستخدمه للإشعارات بس.</p>
                                        <Btn variant="soft" small icon="bell" onClick={enableNotifications}>فعّل الإشعارات</Btn>
                                    </div>
                                );
                            })()}
                            {notifList.length ? (
                                <ul className="mw-list">
                                    {notifList.map((item) => (
                                        <li key={item.id}>
                                            <button type="button" className={item.unread ? 'mw-notif is-unread' : 'mw-notif'} onClick={() => openNotification(item)}>
                                                <b>{item.title}</b>
                                                <span className="mw-muted">{item.when}</span>
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            ) : (
                                <p className="mw-note">مفيش إشعارات لسه. أول ما يجيلك طلب مشوار أو رسالة أو تقييم على محلك هيظهر هنا.</p>
                            )}
                        </Panel>
                    </div>
                ) : null}

                {headerPanel === 'area' ? (
                    <div className="mw-screen-pad">
                        <Panel title={areaLabel(runtime.myArea)} subtitle={`${area.city} - ${runtime.activeNow} جار نشط في الدردشة`} onClose={() => setHeaderPanel(null)}>
                            <p className="mw-note">{shops.length} محل مسجل في الدليل. البلاغات بتوصل لمشرفي منطقتنا، وبيتم مراجعتها.</p>
                            {!runtime.isOwner && runtime.canSwitch ? (
                                <div className="mw-row-btns">
                                    <Btn variant="soft" small icon="pin" onClick={() => { setHeaderPanel(null); setAreaSwitch(true); }}>غيّر منطقتي</Btn>
                                </div>
                            ) : null}
                            {runtime.isOwner ? (
                                <>
                                    <p className="mw-note mw-fine">إنت صاحب التطبيق، فبتشوف كل المناطق. اختار منطقة عشان تبص على اللي فيها لوحدها.</p>
                                    <div className="mw-row-btns">
                                        <Btn variant={runtime.viewArea ? 'outline' : 'primary'} small onClick={() => viewArea('')}>الكل</Btn>
                                        {runtime.areas.map((item) => (
                                            <Btn key={item.id} variant={runtime.viewArea === item.id ? 'primary' : 'outline'} small onClick={() => viewArea(item.id)}>{item.label}</Btn>
                                        ))}
                                    </div>
                                </>
                            ) : null}
                        </Panel>
                    </div>
                ) : null}

                {areaSwitch ? (
                    <div className="mw-screen-pad">
                        <Panel title="غيّر المنطقة" subtitle="بتنقل بين منطقة الموظفين وسكينة. في اللي تختارها تقدر تتفرج وتطلب وتكتب وتنشر زي منطقتك." onClose={() => setAreaSwitch(false)}>
                            <ul className="mw-list">
                                {switchList.map((item) => (
                                    <li key={item.id}>
                                        <button type="button" className={runtime.myArea === item.id ? 'mw-notif is-unread' : 'mw-notif'}
                                            onClick={() => { setAreaSwitch(false); pickArea(item.id); }}>
                                            <b>{item.label}</b>
                                            <span className="mw-muted">{runtime.myArea === item.id ? 'إنت هنا دلوقتي' : 'انقلني هنا'}</span>
                                        </button>
                                    </li>
                                ))}
                            </ul>
                            <p className="mw-note mw-fine">النقل بيتحفظ على حسابك، وترجع لأي منطقة منهم وقت ما تحب.</p>
                        </Panel>
                    </div>
                ) : null}

                {areaPick ? (
                    <div className="mw-screen-pad">
                        <Panel title="إنت في أنهي منطقة؟" subtitle="هتشوف محلات ودردشة وعروض منطقتك بس، وتقدر تغيّرها بعدين من هنا." onClose={keepArea}>
                            <ul className="mw-list">
                                {runtime.areas.map((item) => (
                                    <li key={item.id}>
                                        <button type="button" className={runtime.myArea === item.id ? 'mw-notif is-unread' : 'mw-notif'} onClick={() => pickArea(item.id)}>
                                            <b>{item.label}</b>
                                            <span className="mw-muted">{item.id === 'mawzafin' ? 'المنطقة الافتراضية' : 'منطقة تانية جوه نفس التطبيق'}</span>
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        </Panel>
                    </div>
                ) : null}

                {toast ? <div className="mw-screen-pad"><Toast message={toast} /></div> : null}

                {notice ? (
                    <div className="mw-screen-pad">
                        <div className="mw-save-bar is-failed">
                            <span>{notice}</span>
                            <button type="button" onClick={() => {
                                try { localStorage.setItem('mawzafin.notice.dismissed', notice); } catch { /* storage blocked */ }
                                setNotice('');
                            }}>تمام</button>
                        </div>
                    </div>
                ) : null}

                {/* A write that did not reach the server says so here, on every screen. */}
                {saveState.failed ? (
                    <div className="mw-save-bar is-failed">
                        <span>مش قادرين نحفظ آخر حاجة على السيرفر. اللي كتبته لسه على الموبايل.</span>
                        <button type="button" onClick={() => { void flushOutbox(); }}>جرّب تاني</button>
                    </div>
                ) : saveState.pending ? (
                    <div className="mw-save-bar"><span>بيترفع على السيرفر...</span></div>
                ) : null}

                {stack.map((entry, index) => (
                    <div key={entry.key} className={index === stack.length - 1 ? 'mw-page' : 'mw-page is-hidden'}>
                        {renderScreen(entry)}
                    </div>
                ))}

                <nav className="mw-nav" ref={navRef} aria-label="أقسام التطبيق">
                    {navItems.map((item) => {
                        const active = screen === item.id || (item.id === 'home' && screen === 'shop');
                        return (
                            <button key={item.id} type="button"
                                className={`mw-nav-item${item.id === 'add' ? ' is-add' : ''}${active ? ' is-active' : ''}`}
                                onClick={() => {
                                    if (item.id === 'market') tap('market', 'tab', 'market', 'tab');
                                    if (item.id === 'offers') tap('offers', 'tab', 'offers', 'tab');
                                    goRoot(item.id);
                                }} aria-current={active ? 'page' : undefined}>
                                <span className="mw-nav-icon">
                                    <Icon name={item.icon} size={22} />
                                    {item.id === 'chat' && chatUnread ? <span className="mw-nav-dot" aria-label="فيه رسايل جديدة" /> : null}
                                </span>
                                <span>{item.label}</span>
                            </button>
                        );
                    })}
                </nav>

                {phoneGate && state.profile.name ? (
                    <PhoneGate ctx={ctx} onDone={() => { setPhoneGate(false); }} />
                ) : null}

                {screen === 'chat' ? null : (
                    <p className="mw-fine-print">
                        المحلات والعروض والتقييمات والشكاوي والاقتراحات وعدد المسجلين كلها من قاعدة بيانات منطقتنا وبيكتبها الناس بنفسها، ومفيش أي حجز أو دفع من الصفحة. {dataLayer.storageLabel}.
                    </p>
                )}
            </div>
        </div>
    );
}
