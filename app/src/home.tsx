import React, { useEffect, useRef, useState } from 'react';
import { Icon } from './icons';
import { categories, reportReasons, reportStatus, area } from './data';
import type { Ctx } from './store';
import { rankByRating } from './store';
import { newId } from './store';
import { ShopCard } from './cards';
import { Btn, Chip, Field, Panel, TextInput, Avatar, RideCountdown } from './ui';
import { useOnce } from './once';
import { LocationButton, LocationCard, LocationPickerPanel, LocationViewer, LocateNote, useLocationPicker, useLocationSend, joinedLabel, type Point } from './location';
import { runtime, saveComplaint, leaveRide, takeRide, finishRide, cancelMyRide, setRideFare, fetchAd, type AdSlot, reportShopCardShown } from './supabaseLayer';
import { AdBanner } from './adBanner';
import { PREVIEW_AD, PreviewAdBanner } from './previewAd';
import { fetchDailyPrices, type PriceRow } from './supabaseLayer';
import { RegisterStrip } from './registrations';
import { NeighborsSection } from './cases';
import { NextPrayerCard, NextPrayerChip } from './prayerUI';
import { InstallPrompt } from './install';
import { markSeen, newestAt } from './unread';
import { MessageText } from './linkify';
import { shopsCount, searchCount, membersCount, normalizeArabic, arabicNumber } from './arabic';
import { ridePlaceIssue, ridePlaceMessage, ridePlaceLooksLikeName, RIDE_NAME_WARNING } from './ridePlace';

export function HomeScreen({ ctx }: { ctx: Ctx }) {
    // شكل خانة الصلاة: «inline» جوه شريط خدمات الجيران (الافتراضي)، أو «card» كارت جنبه، أو «none» من غيرها.
    // بيتحدد من اللينك (?prayer=card / ?prayer=none) عشان نقدر نجرب الشكلين ونقيس الارتفاع الأصلي.
    const [prayerMode] = useState<'inline' | 'card' | 'none'>(() => {
        const mode = new URLSearchParams(window.location.search).get('prayer');
        return mode === 'card' ? 'card' : mode === 'none' ? 'none' : 'inline';
    });
    // «الكارت ظهر»: سطر واحد لما كارت «عندك رسالة من عميل» يبان فعلاً لصاحب محل عنده رسالة مش مقروءة
    const cardLine = useRef(0);
    useEffect(() => {
        const unread = ctx.shopAlert.count;
        if (unread <= 0 || cardLine.current === unread) return;
        cardLine.current = unread;
        reportShopCardShown(unread);
    }, [ctx.shopAlert.count]);
    const [query, setQuery] = useState('');
    const [category, setCategory] = useState('all');
    const [onlyOpen, setOnlyOpen] = useState(false);
    const [withOffers, setWithOffers] = useState(false);
    const [panel, setPanel] = useState<'report' | 'filters' | null>(null);
    // The owner's banner sits at the top of the home screen. It is read fresh on every visit,
    // so whatever he uploads from his account shows up the next time anyone opens الرئيسية.
    const [ad, setAd] = useState<AdSlot | null>(null);
    useEffect(() => {
        let alive = true;
        const load = () => { void fetchAd().then((next) => { if (alive) setAd(next); }).catch(() => undefined); };
        load();
        const onVisible = () => { if (document.visibilityState === 'visible') load(); };
        document.addEventListener('visibilitychange', onVisible);
        window.addEventListener('focus', load);
        return () => {
            alive = false;
            document.removeEventListener('visibilitychange', onVisible);
            window.removeEventListener('focus', load);
        };
    }, [runtime.viewArea]);
    // أهم رقم في «أسعار النهاردة» بيظهر على الكارت نفسه، ومعاه وقته — من غير ما حد يفتح.
    const [gold, setGold] = useState<PriceRow | null>(null);
    const [dollar, setDollar] = useState<PriceRow | null>(null);
    const [goldToday, setGoldToday] = useState('');
    useEffect(() => {
        let alive = true;
        void fetchDailyPrices().then((data) => {
            if (!alive || !data) return;
            setGoldToday(data.today);
            setGold(data.rows.find((row) => row.key === 'gold_21') ?? null);
            setDollar(data.rows.find((row) => row.key === 'usd_egp') ?? null);
        }).catch(() => undefined);
        return () => { alive = false; };
    }, []);

    const [reason, setReason] = useState(reportReasons[0]);
    const [details, setDetails] = useState('');
    const [sent, setSent] = useState(false);
    const [failed, setFailed] = useState(false);
    const [showAll, setShowAll] = useState(false);
    const [ridePanel, setRidePanel] = useState(false);
    const [rideFrom, setRideFrom] = useState('');
    const [rideTo, setRideTo] = useState('');
    // «مكاني الحالي» بيحط النقطة نصًّا في خانة الركوب، ولو الإذن مرفوض بيقول للشخص يكتب المكان بنفسه
    const rideLocator = useLocationPicker((point) => {
        setRideFrom(`مكاني الحالي (${point.lat.toFixed(5)}, ${point.lon.toFixed(5)})`);
    });
    // مكان صح: ٣ حروف على الأقل، ومش رقم موبايل (عربي أو إنجليزي)، ومش اسم شخص
    const rideFromIssue = ridePlaceIssue(rideFrom);
    const rideToIssue = ridePlaceIssue(rideTo);
    // اسم شخص = تحذير بس، الزر بيفضل شغال: فيه شوارع باسم ناس
    const rideNameWarning = !rideFromIssue && !rideToIssue
        && (ridePlaceLooksLikeName(rideFrom) || ridePlaceLooksLikeName(rideTo));
    const rideReady = Boolean(rideFrom.trim()) && Boolean(rideTo.trim()) && !rideFromIssue && !rideToIssue;
    const [rideKind, setRideKind] = useState('توكتوك');
    const [rideText, setRideText] = useState('');
    // Only this person's own request, or the ride they took to drive, belongs on the card.
    // Someone else's open request used to be shown to everybody, which blocked the form.
    const myRide = ctx.state.rides.find((item) => item.mine && (item.statusCode === 'open' || item.statusCode === 'taken')) ?? null;
    const myDrive = ctx.state.rides.find((item) => item.driverMine && item.statusCode === 'taken') ?? null;
    const ride = myRide ?? myDrive ?? null;
    // What a driver can pick up: every open request that is not his own.
    const openRequests = ctx.state.rides.filter((item) => item.statusCode === 'open' && !item.mine);
    const [driverList, setDriverList] = useState(false);
    // A request that ran out of its 30 minutes: it shows as cancelled until he asks again.
    const [rideExpired, setRideExpired] = useState(false);
    // «التسعيرة»: what the driver is typing for the person riding with him
    const [fareText, setFareText] = useState('');

    // A notification tap asks for one of the ride panels to be open when we land here.
    useEffect(() => {
        if (ctx.state.uiRideList) {
            setDriverList(true);
            ctx.update((state) => ({ ...state, uiRideList: false }));
            return;
        }
        if (ctx.state.uiRidePanel) {
            setRidePanel(true);
            ctx.update((state) => ({ ...state, uiRidePanel: false }));
        }
    }, [ctx.state.uiRideList, ctx.state.uiRidePanel]);
    const threadRef = useRef<HTMLDivElement | null>(null);
    const once = useOnce();
    const [viewing, setViewing] = useState<Point | null>(null);
    const [who, setWho] = useState<{ name: string; joined: string; id?: string } | null>(null);

    useEffect(() => {
        const node = threadRef.current;
        if (node) node.scrollTop = node.scrollHeight;
    }, [ride?.messages.length, ridePanel]);

    // Open ride chat means caught up on the ride thread.
    useEffect(() => {
        if (!ridePanel || !ride) return;
        markSeen('ride', newestAt(ride.messages));
    }, [ridePanel, ride?.messages.length]);

    const term = normalizeArabic(query);
    const visible = rankByRating(ctx.shops.filter((shop) => {
        const inCategory = category === 'all' || shop.categoryId === category;
        const inStatus = !onlyOpen || shop.open;
        const inOffer = !withOffers || Boolean(shop.offer);
        const categoryLabel = categories.find((item) => item.id === shop.categoryId)?.label ?? '';
        // Same letters typed differently still find the shop: أحمد and احمد are one word.
        const haystack = normalizeArabic(`${shop.name} ${shop.address} ${shop.quote} ${categoryLabel} ${shop.offer ? shop.offer.title : ''}`);
        return inCategory && inStatus && inOffer && (!term || haystack.includes(term));
    }), (shop) => ctx.ratingOf(shop));

    const submitReport = async () => {
        const report = { id: newId('rep'), target: 'الرئيسية', reason, text: details.trim(), when: 'الآن', by: 'مجهول الهوية', mine: true, status: reportStatus.open };
        setFailed(false);
        try {
            await saveComplaint({ id: report.id, target: report.target, reason: report.reason, body: report.text });
            ctx.update((state) => ({
                ...state,
                reports: [report, ...state.reports],
                complaintsSeen: state.reports.length + 1,
            }));
            setSent(true);
            setDetails('');
            ctx.toast('تم إرسال البلاغ، ظاهر في شكاوي منطقتنا');
        } catch {
            setFailed(true);
        }
    };

    const requestRide = () => {
        if (!rideFrom.trim() || !rideTo.trim()) return;
        if (ridePlaceIssue(rideFrom) || ridePlaceIssue(rideTo)) { ctx.toast(ridePlaceMessage(ridePlaceIssue(rideFrom) || ridePlaceIssue(rideTo))); return; }
        const from = rideFrom.trim();
        const to = rideTo.trim();
        ctx.update((state) => ({
            ...state,
            rides: [
                {
                    // statusCode لازم يكون موجود: الشاشة بتعرف «طلبي» بيه، من غيره
                    // الطلب بيتحفظ على السيرفر والشاشة تفضل فاضية كأن مفيش حاجة حصلت.
                    id: newId('ride'), kind: rideKind, from, to, when: 'الآن', status: 'مفتوح', statusCode: 'open', driver: '',
                    members: ['أنت'], mine: true, createdAt: new Date().toISOString(),
                    messages: [
                        { id: newId('rm'), author: 'مجهول الهوية', mine: true, text: `طلب مشوار: ${rideKind} من ${from} لـ ${to}`, when: 'الآن' },
                    ],
                },
                ...state.rides,
            ],
        }));
        setRideFrom('');
        setRideTo('');
        setRideExpired(false);
        // يفتح الكارت على طول عشان يشوف «طلبك ... مستني» بدل ما يفضل قاعد على الفورم الفاضي.
        setRidePanel(true);
        ctx.toast('تم الطلب — مستني حد يستلم المشوار');
    };

    const sendRideMessage = () => {
        if (!ride || !rideText.trim()) return;
        const text = rideText.trim();
        ctx.update((state) => ({
            ...state,
            rides: state.rides.map((item) => item.id === ride.id
                ? { ...item, messages: [...item.messages, { id: newId('rm'), author: 'مجهول الهوية', mine: true, text, when: 'الآن' }] }
                : item),
        }));
        setRideText('');
    };

    const ridePlace = useLocationSend((point) => {
        if (!ride) return;
        ctx.update((state) => ({
            ...state,
            rides: state.rides.map((item) => item.id === ride.id
                ? { ...item, messages: [...item.messages, { id: newId('rm'), author: 'مجهول الهوية', mine: true, text: '', when: 'الآن', place: point }] }
                : item),
        }));
        ctx.toast('مكان الركوب اتبعت في الشات');
    });

    const lastRidePin = ride ? [...ride.messages].reverse().find((message) => message.place)?.place ?? null : null;

    /**
     * الـ٣٠ دقيقة خلصت ومحدش استلم: السيرفر كمان بيلغي الطلب (rides_expire)،
     * وهنا بنعلّمه ملغي على طول عشان يبان ويقدر يطلب تاني من غير ما يستنى حاجة.
     */
    const rideRanOut = () => {
        setRideExpired(true);
        // الشاشة تفضل مفتوحة والفورم تحت النص على طول، عشان يطلب تاني في ثانية
        setRidePanel(true);
        const id = myRide?.id;
        ctx.update((state) => ({
            ...state,
            rides: state.rides.map((item) => item.id === id ? { ...item, status: 'ملغي', statusCode: 'expired' } : item),
        }));
        ctx.toast('الوقت خلص والطلب اتلغى — تقدر تطلب تاني');
        if (id) { void cancelMyRide(id).catch(() => undefined); }
    };

    /** The person who asked ends their own request. The server checks it is theirs. */
    const cancelRide = async () => {
        if (!ride) return;
        try {
            await cancelMyRide(ride.id);
            ctx.update((state) => ({
                ...state,
                rides: state.rides.map((item) => item.id === ride.id ? { ...item, status: 'ملغي', statusCode: 'cancelled' } : item),
            }));
            setRidePanel(false);
            ctx.toast('الطلب اتلغى');
        } catch {
            ctx.toast('مقدرناش نلغي الطلب، جرّب تاني');
        }
    };

    /** A driver takes an open request. The server refuses a ride that is already taken. */
    const takeRequest = async (rideId: string) => {
        try {
            await takeRide(rideId);
            ctx.update((state) => ({
                ...state,
                rides: state.rides.map((item) => item.id === rideId
                    ? { ...item, status: 'حد استلمه', statusCode: 'taken', driverMine: true, memberCount: (item.memberCount ?? 0) + 1 }
                    : item),
            }));
            setDriverList(false);
            setRidePanel(true);
            ctx.toast('استلمت المشوار. افتح الشات واتفق مع اللي طلبه');
        } catch (error) {
            const reason = String(error);
            ctx.toast(reason.includes('ALREADY_TAKEN') ? 'حد تاني استلم المشوار قبلك' : 'مقدرناش نستلم المشوار، جرّب تاني');
        }
    };

    /** السواق بيكتب التسعيرة للزبون: رقم بالجنيه، وبعدها بتفضل محفوظة على الطلب. */
    const saveFare = async () => {
        if (!ride) return;
        const value = Number(fareText.replace(/[^0-9]/g, ''));
        if (!Number.isFinite(value) || value < 1 || value > 1000) {
            ctx.toast('اكتب التسعيرة بالأرقام، من ١ لـ١٠٠٠ جنيه');
            return;
        }
        try {
            await setRideFare(ride.id, value);
            ctx.update((state) => ({
                ...state,
                rides: state.rides.map((item) => item.id === ride.id ? { ...item, fare: value } : item),
            }));
            setFareText('');
            ctx.toast(`التسعيرة اتسجلت: ${arabicNumber(value)} جنيه`);
        } catch {
            ctx.toast('مقدرناش نسجل التسعيرة، جرّب تاني');
        }
    };

    /** The driver marks it finished. The person who asked sees the same chat closed. */
    const finishDrive = async () => {
        if (!ride) return;
        try {
            await finishRide(ride.id);
            ctx.update((state) => ({
                ...state,
                rides: state.rides.map((item) => item.id === ride.id ? { ...item, status: 'خلص', statusCode: 'done' } : item),
            }));
            setRidePanel(false);
            ctx.toast('تمام، المشوار خلص');
        } catch {
            ctx.toast('مقدرناش نسجل إن المشوار خلص، جرّب تاني');
        }
    };

    /** Leave a ride this person joined, without cancelling it for everyone else. */
    const leaveCurrentRide = async () => {
        if (!ride) return;
        try {
            await leaveRide(ride.id);
            ctx.update((state) => ({
                ...state,
                rides: state.rides.map((item) => item.id === ride.id
                    ? { ...item, members: item.members.filter((member) => member !== 'أنت') }
                    : item),
            }));
            setRidePanel(false);
            ctx.toast('سيبت المشوار، ولسه شغال لباقي الناس');
        } catch {
            ctx.toast('مقدرناش نسيب المشوار دلوقتي، جرّب تاني');
        }
    };

    return (
        <div className="mw-screen">
            {viewing ? <LocationViewer point={viewing} onClose={() => setViewing(null)} /> : null}
            <InstallPrompt />
            {ctx.shopAlert.count > 0 ? (
                <button type="button" className="mw-shop-alert" onClick={() => {
                    const thread = ctx.shopAlert.thread;
                    ctx.clearShopAlert();
                    if (thread) ctx.go('ask', thread);
                    else ctx.openInbox();
                }}>
                    <span className="mw-shop-alert-icon" aria-hidden="true"><Icon name="store" size={18} /></span>
                    <span className="mw-shop-alert-text">
                        <b>عندك رسالة من عميل</b>
                        <small>{ctx.shopAlert.count > 1 ? `${arabicNumber(ctx.shopAlert.count)} رسايل مستنية ردك` : 'دوس تفتحها وتشوف العميل عايز إيه'}</small>
                    </span>
                    <span className="mw-shop-alert-count">{ctx.shopAlert.count > 9 ? '9+' : ctx.shopAlert.count}</span>
                </button>
            ) : null}
            <div className="mw-search">
                <Icon name="search" size={19} className="mw-search-icon" />
                <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="ابحث عن محلات، خدمات، أو عروض..." aria-label="بحث" />
                <button type="button" className={onlyOpen || withOffers ? 'mw-search-filter is-on' : 'mw-search-filter'} aria-label="تصفية"
                    onClick={() => setPanel(panel === 'filters' ? null : 'filters')}>
                    <Icon name="sliders" size={18} />
                </button>
            </div>

            {PREVIEW_AD ? <PreviewAdBanner /> : ad ? <AdBanner ad={ad} /> : null}

            <button type="button" className="mw-prices-entry" onClick={() => ctx.go('prices')}>
                <span className="mw-prices-entry-glow" aria-hidden="true" />
                <span className="mw-prices-entry-top">
                    <span className="mw-prices-entry-icon"><Icon name="tag" size={16} /></span>
                    <b>أسعار النهاردة</b>
                    <span className="mw-prices-live"><i aria-hidden="true" />مباشر</span>
                    {gold && typeof gold.single === 'number' ? (
                        <span className="mw-prices-inline">
                            <span className="mw-prices-chip">
                                <small>ذهب 21</small>
                                <strong dir="ltr">{gold.single.toLocaleString('en-US', { maximumFractionDigits: 2 })}</strong>
                            </span>
                            {dollar && typeof dollar.single === 'number' ? (
                                <span className="mw-prices-chip">
                                    <small>دولار</small>
                                    <strong dir="ltr">{dollar.single.toLocaleString('en-US', { maximumFractionDigits: 2 })}</strong>
                                </span>
                            ) : null}
                        </span>
                    ) : null}
                </span>
                <span className="mw-prices-entry-more">
                    {gold && typeof gold.single === 'number' ? (
                        <em>{gold.source_date === goldToday ? `آخر تحديث ${gold.source_at || ''}` : 'مش النهاردة'}</em>
                    ) : (
                        <em>الذهب والدولار والخضار</em>
                    )}
                    <span>شوف الدولار والخضار</span>
                    <Icon name="chevron" size={14} className="mw-prices-entry-go" />
                </span>
            </button>

            <RegisterStrip ctx={ctx} />
            {prayerMode === 'card' ? (
                <div className="mw-prayer-row">
                    <NeighborsSection ctx={ctx} compact />
                    <NextPrayerCard />
                </div>
            ) : prayerMode === 'none' ? (
                <NeighborsSection ctx={ctx} />
            ) : (
                <NeighborsSection ctx={ctx} prayer={<NextPrayerChip />} />
            )}

            {panel === 'filters' ? (
                <Panel title="منطقتنا والفلاتر" subtitle={`${area.name}، ${area.city}`} onClose={() => setPanel(null)}>
                    <div className="mw-chip-row">
                        <Chip active={onlyOpen} onClick={() => setOnlyOpen(!onlyOpen)}>مفتوح الآن</Chip>
                        <Chip active={withOffers} onClick={() => setWithOffers(!withOffers)}>عروض فقط</Chip>
                        {(onlyOpen || withOffers) ? <Chip onClick={() => { setOnlyOpen(false); setWithOffers(false); }}>مسح الفلاتر</Chip> : null}
                    </div>
                    <p className="mw-note">المحلات المسجلة في منطقتنا: {ctx.shops.length}. البلاغات بتوصل لمشرفي منطقتنا.</p>
                </Panel>
            ) : null}

            <section className={ridePanel ? 'mw-fold is-violet is-open' : 'mw-fold is-violet'}>
                <button type="button" className="mw-fold-head" onClick={() => setRidePanel(!ridePanel)}>
                    <span className="mw-fold-ic"><Icon name="car" size={22} /></span>
                    <span className="mw-fold-tx">
                        <b>اطلب توكتوك أو عربية</b>
                        <em>{myRide
                            ? (myRide.statusCode === 'taken'
                                ? (myRide.fare ? `حد من الجيران استلم مشوارك · التسعيرة ${arabicNumber(myRide.fare)} جنيه` : 'حد من الجيران استلم مشوارك · افتح الشات')
                                : `طلبك ${myRide.kind} مستني · شات مجهول`)
                            : myDrive
                                ? `إنت مستلم مشوار ${myDrive.kind} · افتح الشات`
                                : rideExpired
                                    ? 'طلبك اتلغى بعد ٣٠ دقيقة · اطلب تاني'
                                    : 'قول رايح فين، والشات يفتح مفتوح ومجهول'}
                            {myRide && myRide.statusCode === 'open' ? <> <RideCountdown anchor={myRide.createdAt} onExpire={rideRanOut} /></> : null}</em>
                    </span>
                    <Icon name="chevron" size={16} className="mw-flip" />
                </button>

                {ridePanel ? (
                    <div className="mw-fold-body">
                    {ride ? (
                        <>
                            <div className="mw-ride-status">
                                <span className="mw-status-pill is-open">{ride.status}</span>
                                {ride.mine && ride.statusCode === 'open'
                                    ? <RideCountdown anchor={ride.createdAt} label="فاضل" onExpire={rideRanOut} />
                                    : null}
                                <span className="mw-muted">{membersCount(ride.members.length)} · كلهم مجهولين</span>
                            </div>
                            {lastRidePin ? (
                                <button type="button" className="mw-ride-pickup" onClick={() => setViewing(lastRidePin)}>
                                    <Icon name="pin" size={16} />
                                    <span><b>مكان الركوب</b><em>اضغط تشوفه على الخريطة</em></span>
                                </button>
                            ) : null}
                            {ride.statusCode === 'taken' ? (
                                ride.driverMine && (ride.fare === null || ride.fare === undefined) ? (
                                    <div className="mw-ride-fare is-driver">
                                        <b>اكتب التسعيرة للزبون (بالجنيه)</b>
                                        <div className="mw-ride-fare-row">
                                            <input className="mw-input" inputMode="numeric" value={fareText} aria-label="التسعيرة بالجنيه"
                                                onChange={(event) => setFareText(event.target.value.replace(/[^0-9]/g, '').slice(0, 4))}
                                                placeholder="مثال: ٢٥" />
                                            <Btn small onClick={once(() => { void saveFare(); })} disabled={!fareText.trim()}>أكد التسعيرة</Btn>
                                        </div>
                                    </div>
                                ) : (
                                    <div className={ride.fare ? 'mw-ride-fare' : 'mw-ride-fare is-empty'}>
                                        {ride.fare ? (
                                            <><b>التسعيرة: {arabicNumber(ride.fare)} جنيه</b><span>السواق كتبها، وهي محفوظة على الطلب.</span></>
                                        ) : (
                                            <><b>السواق لسه مكتبش التسعيرة</b><span>أول ما يكتبها هتظهر هنا على طول.</span></>
                                        )}
                                    </div>
                                )
                            ) : null}
                            <p className="mw-chat-banner mw-ride-banner"><Icon name="shield" size={15} />شات مفتوح ومجهول: أي حد في منطقتنا يقدر يقرأ ويشارك</p>
                            <div className="mw-ride-members">
                                <span className="mw-ride-avatars">
                                    {ride.members.map((member) => (
                                        <Avatar key={member} name={member} size={24} muted={member !== 'أنت'} />
                                    ))}
                                </span>
                                <span className="mw-ride-members-label">{ride.members.join(' · ')}</span>
                            </div>
                            <div className="mw-ride-thread" ref={threadRef}>
                                {ride.messages.map((message) => (
                                    <div key={message.id} className={message.mine ? 'mw-msg is-mine' : 'mw-msg'}>
                                        <Avatar name={message.mine ? 'أنت' : message.author} size={28} muted={!message.mine} />
                                        <div className="mw-msg-body">
                                            <span className="mw-msg-name">
                                                {message.mine ? 'أنت' : message.sender ? (
                                                    <button type="button" className="mw-sender-tag" onClick={() => { if (message.sender?.id) { ctx.openPerson(message.sender.id); return; } setWho(message.sender!); }}>
                                                        {message.sender.name}
                                                    </button>
                                                ) : message.author}
                                            </span>
                                            <span className="mw-bubble">
                                                {message.text ? <MessageText text={message.text} /> : null}
                                                {message.place ? (
                                                    <LocationCard point={message.place} caption="مكان الركوب" onOpen={() => setViewing(message.place!)} />
                                                ) : null}
                                            </span>
                                            <span className="mw-msg-name">{message.when}</span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                            <div className="mw-ride-composer">
                                <input className="mw-input" value={rideText} onChange={(event) => setRideText(event.target.value)} placeholder="اكتب في الشات الجماعي..." aria-label="رسالة في شات الطلب" />
                                <LocationButton send={ridePlace} label="ابعت مكان الركوب" />
                                <Btn onClick={once(sendRideMessage)} icon="send" disabled={!rideText.trim()}>إرسال</Btn>
                            </div>
                            <div className="mw-row-btns">
                                {ride.members.includes('أنت') && !ride.mine && !ride.driverMine ? (
                                    <Btn variant="outline" small icon="user" onClick={once(() => { void leaveCurrentRide(); })}>سيب المشوار</Btn>
                                ) : null}
                            </div>
                            <LocationPickerPanel send={ridePlace} caption="ابعت مكان الركوب" />
                            <LocateNote state={ridePlace.locator.state} onRetry={ridePlace.locator.ask} onDismiss={ridePlace.locator.reset} />
                            {who ? (
                                <Panel title="كاتب الرسالة" subtitle="بيبانلك إنت بس" onClose={() => setWho(null)}>
                                    <div className="mw-who-card">
                                        <Avatar name={who.name} size={40} />
                                        <div>
                                            <b>{who.name}</b>
                                            <p>{who.joined ? `مسجل من ${joinedLabel(who.joined)}` : 'تاريخ التسجيل مش متاح'}</p>
                                        </div>
                                    </div>
                                    <p className="mw-note mw-fine">الأسماء دي بتظهر لك إنت بس، وكل الناس التانية شايفة «مجهول الهوية».</p>
                                </Panel>
                            ) : null}
                            <p className="mw-note mw-fine">الشات مفتوح ومجهول: أي حد في منطقتنا يقدر يدخل يقرأ ويشارك، وكل الناس بتظهر بأسماء مستعارة.</p>
                            {ride.mine ? <Btn variant="ghost" small onClick={once(() => { void cancelRide(); })}>إلغاء الطلب</Btn> : null}
                            {ride.driverMine && ride.statusCode === 'taken' ? <Btn variant="soft" small icon="check" onClick={once(() => { void finishDrive(); })}>خلصت المشوار</Btn> : null}
                        </>
                    ) : (
                        <>
                            {rideExpired ? (
                                <p className="mw-note mw-ride-expired">الطلب اللي فات اتلغى لوحده بعد ٣٠ دقيقة من غير ما حد استلمه. اطلب تاني تحت في ثانية.</p>
                            ) : null}
                            <div className="mw-chip-row">
                                <Chip active={rideKind === 'توكتوك'} onClick={() => setRideKind('توكتوك')}>توكتوك</Chip>
                                <Chip active={rideKind === 'عربية'} onClick={() => setRideKind('عربية')}>عربية</Chip>
                            </div>
                            <Field label="مكانك فين؟" hint="اكتب اسم الشارع أو المكان"><TextInput value={rideFrom} onChange={setRideFrom} placeholder="مثال: شارع ٦، عند المسجد" /></Field>
                            <div className="mw-ride-locate">
                                <Btn small variant="soft" icon="pin" onClick={rideLocator.ask} disabled={rideLocator.state === 'asking'}>
                                    {rideLocator.state === 'asking' ? 'بنجيب موقعك…' : 'مكاني الحالي'}
                                </Btn>
                                {rideLocator.state === 'denied' || rideLocator.state === 'error'
                                    ? <span className="mw-ride-locate-note">مش قادرين نوصل لموقعك — اكتب المكان بنفسك</span>
                                    : null}
                            </div>
                            <Field label="رايح فين؟" hint="اكتب اسم الشارع أو المكان"><TextInput value={rideTo} onChange={setRideTo} placeholder="مثال: المستشفى العام" /></Field>
                            {rideFromIssue || rideToIssue
                                ? <p className="mw-ride-warn">{ridePlaceMessage(rideFromIssue || rideToIssue)}</p>
                                : rideNameWarning ? <p className="mw-ride-hint">{RIDE_NAME_WARNING}</p> : null}
                            <Btn full onClick={once(requestRide)} icon="send" disabled={!rideReady}>اطلب المشوار</Btn>
                        </>
                    )}
                    </div>
                ) : null}
            </section>

            <section className={driverList ? 'mw-fold is-blue is-open' : 'mw-fold is-blue'}>
                <button type="button" className="mw-fold-head" onClick={() => setDriverList(!driverList)}>
                    <span className="mw-fold-ic"><Icon name="car" size={22} /></span>
                    <span className="mw-fold-tx">
                        <b>طلبات المشاوير في منطقتنا</b>
                        <em>{openRequests.length ? `${openRequests.length} طلب مستني حد يستلمه · تقدر تستلم واحد` : 'مفيش طلبات مستنية دلوقتي'}</em>
                    </span>
                    <Icon name="chevron" size={16} className="mw-flip" />
                </button>
                {driverList ? (
                    <div className="mw-fold-body">
                    {openRequests.length ? openRequests.map((item) => (
                        <div key={item.id} className="mw-line-item is-static">
                            <div>
                                <b>{item.kind}: من {item.from} لـ {item.to}</b>
                                <p>{item.when} · {item.memberCount ?? item.members.length} في الطلب</p>
                            </div>
                            <Btn variant="soft" small icon="car" onClick={once(() => { void takeRequest(item.id); })}>هستلم</Btn>
                        </div>
                    )) : <p className="mw-note">مفيش طلبات مفتوحة دلوقتي. أول ما حد يطلب مشوار هيظهر هنا.</p>}
                        <p className="mw-note mw-fine">مفيش أسماء ولا أرقام هنا: اللي بيظهر هو نوع المشوار ومن فين لفين. الكلام بينك وبين اللي طلب في الشات المجهول.</p>
                    </div>
                ) : null}
            </section>


            <div className="mw-chip-row mw-chip-scroll">
                {categories.map((item) => (
                    <Chip key={item.id} active={category === item.id} onClick={() => setCategory(item.id)} color={item.color} icon={item.icon}>
                        {item.label}
                    </Chip>
                ))}
            </div>

            <p className="mw-count">{term ? searchCount(visible.length) : shopsCount(visible.length)}</p>

            {visible.length ? (
                <>
                    {(showAll ? visible : visible.slice(0, 4)).map((shop) => (
                        <ShopCard key={shop.id} shop={shop} ctx={ctx} onMap={(item) => setViewing(item.place ?? null)} />
                    ))}
                    {visible.length > 4 ? (
                        <Btn variant="soft" full onClick={() => setShowAll(!showAll)}>
                            {showAll ? 'أقل' : `عرض باقي المحلات (${visible.length - 4})`}
                        </Btn>
                    ) : null}
                </>
            ) : term ? (
                <div className="mw-empty">
                    <Icon name="search" size={22} />
                    <b>مفيش نتائج</b>
                    <p>مفيش محل فيه «{term}». جرّب كلمة تانية.</p>
                    <Btn variant="soft" onClick={() => setQuery('')}>مسح البحث</Btn>
                </div>
            ) : category !== 'all' ? (
                <div className="mw-empty">
                    <Icon name="tag" size={22} />
                    <b>مفيش محلات في {categories.find((item) => item.id === category)?.label ?? 'القسم ده'} لسه</b>
                    <p>القسم فاضي دلوقتي. ضيف محل فيه، أو جرّب قسم تاني.</p>
                    <Btn variant="soft" onClick={() => { setCategory('all'); setOnlyOpen(false); setWithOffers(false); }}>كل المحلات</Btn>
                </div>
            ) : ctx.shops.length === 0 ? (
                <div className="mw-empty">
                    <Icon name="store" size={22} />
                    <b>لسه مفيش محلات في منطقتنا</b>
                    <p>ابدأ إنت: ضيف أول محل في منطقتنا، وبعدها العروض والتقييمات تيجي لوحدها.</p>
                    <Btn variant="soft" onClick={() => ctx.go('add')}>إضافة محل</Btn>
                </div>
            ) : (
                <div className="mw-empty">
                    <Icon name="search" size={22} />
                    <b>مفيش محلات بالمواصفات دي</b>
                    <p>جرّب تشيل الفلاتر.</p>
                    <Btn variant="soft" onClick={() => { setQuery(''); setCategory('all'); setOnlyOpen(false); setWithOffers(false); }}>مسح البحث والفلاتر</Btn>
                </div>
            )}
        </div>
    );
}
