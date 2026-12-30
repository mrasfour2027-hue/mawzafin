import React, { useEffect, useRef, useState } from 'react';
import { Icon } from './icons';
import type { Ctx } from './store';
import { newId, myReports } from './store';
import { Avatar, Btn, Chip, Field, Panel, Stars, Stat, TextInput } from './ui';
import { useOnce } from './once';
import { appVersionLabel, contactLink, telegramLink, openContact, openLink } from './contact';
import { SupportPanel } from './support';
import { InstallCard } from './pwaInstallUI';
import { runtime, saveShopPlace, saveProfilePrefs, setDriver, fetchDriverState, waitForSync, fetchAd, saveAd, uploadAdMedia, fetchDriverInbox, fetchMyPhoto, uploadMyPhoto, clearMyPhoto, claimShop, releaseShop, refreshNow, deviceLinkStart, fetchDevices, revokeDevice, timeAgo, type AdSlot, type DeviceRow } from './supabaseLayer';
import { arabicNumber } from './arabic';
import { myAvatar } from './avatar';
import type { DriverVehicle } from './store';
import type { OfferKind } from './data';
import { ShopPhotosEditor } from './photoUI';
import { MapCanvas, LocationThumb, LocateNote, useLocationPicker, type Point } from './location';

export function AccountScreen({ ctx }: { ctx: Ctx }) {
    const [tab, setTab] = useState<'me' | 'shop'>('me');
    const [copied, setCopied] = useState(false);
    const [support, setSupport] = useState(false);
    // «صورة البروفايل»: optional, square, small, and kept on the server.
    const [photo, setPhotoState] = useState(myAvatar.photo);
    const [photoBusy, setPhotoBusy] = useState(false);
    useEffect(() => {
        let alive = true;
        void fetchMyPhoto().then((key) => { if (alive) setPhotoState(key ? myAvatar.photo : ''); });
        return () => { alive = false; };
    }, []);
    // «الأجهزة اللي داخلة»: كود بيربط جهاز تاني بنفس الحساب، من غير SMS
    const [devices, setDevices] = useState<DeviceRow[] | null>(null);
    const [linkCode, setLinkCode] = useState('');
    const [linkBusy, setLinkBusy] = useState(false);
    useEffect(() => {
        let alive = true;
        void fetchDevices().then((rows) => { if (alive) setDevices(rows); });
        return () => { alive = false; };
    }, []);
    const makeLinkCode = async () => {
        setLinkBusy(true);
        const code = await deviceLinkStart();
        setLinkBusy(false);
        if (!code) { ctx.toast('مقدرناش نعمل الكود، جرّب تاني'); return; }
        setLinkCode(code);
    };
    const dropDevice = async (id: string) => {
        const done = await revokeDevice(id);
        if (!done) { ctx.toast('مقدرناش نشيل الجهاز، جرّب تاني'); return; }
        setDevices((current) => (current ? current.filter((device) => device.id !== id) : current));
        ctx.toast('الجهاز اتشال من حسابك');
    };

    const pickPhoto = async (file: File | null | undefined) => {
        if (!file) return;
        setPhotoBusy(true);
        try {
            await uploadMyPhoto(file);
            setPhotoState(myAvatar.photo);
            ctx.toast('صورتك اتحفظت');
        } catch (problem) {
            const reason = String(problem);
            ctx.toast(reason.includes('BAD_IMAGE') ? 'الملف ده مش صورة واضحة، جرّب صورة تانية'
                : reason.includes('UPLOAD_FAILED') ? 'مقدرناش نرفع الصورة، جرّب تاني'
                    : 'مقدرناش نحفظ الصورة، جرّب تاني');
        } finally {
            setPhotoBusy(false);
        }
    };
    const dropPhoto = async () => {
        setPhotoBusy(true);
        try {
            await clearMyPhoto();
            setPhotoState('');
            ctx.toast('شيلنا الصورة، رجعنا للحرف الأول');
        } catch {
            ctx.toast('مقدرناش نشيل الصورة، جرّب تاني');
        } finally {
            setPhotoBusy(false);
        }
    };
    // «رسائلي»: how many requests are sitting in صندوق الطلبات, and how many are still new.
    const [inbox, setInbox] = useState<{ total: number; unseen: number } | null>(null);
    useEffect(() => {
        if (!runtime.isOwner) return;
        let alive = true;
        const load = async () => {
            const rows = await fetchDriverInbox();
            if (!alive || !rows) return;
            setInbox({ total: rows.length, unseen: rows.filter((row) => !row.seen).length });
        };
        void load();
        const timer = window.setInterval(() => { void load(); }, 30000);
        return () => { alive = false; window.clearInterval(timer); };
    }, []);
    // «أنا سايق» is the server's answer, held here so a background sync cannot blank it.
    const [driver, setDriverState] = useState<{ on: boolean; vehicle: DriverVehicle }>({ on: false, vehicle: 'any' });
    useEffect(() => {
        let alive = true;
        void (async () => {
            const info = await fetchDriverState();
            if (alive) setDriverState({ on: info.on, vehicle: (info.vehicle as DriverVehicle) || 'any' });
        })();
        return () => { alive = false; };
    }, []);
    const saveDriver = async (on: boolean, vehicle: DriverVehicle) => {
        const before = driver;
        setDriverState({ on, vehicle });
        try {
            await setDriver(on, vehicle);
            ctx.toast(on ? 'تمام، طلبات المشاوير هتوصلك' : 'قفلنا إشعارات المشاوير');
        } catch (problem) {
            setDriverState(before);
            ctx.toast('مش قادرين نحفظ الاختيار، جرّب تاني');
        }
    };
    // «إعلان الرئيسية»: the owner's own picture or video on the home banner. Nobody else sees this panel.
    const adArea = runtime.viewArea || runtime.myArea;
    const adAreaAllowed = adArea === 'mawzafin' || adArea === 'sakina';
    const [ad, setAdState] = useState<AdSlot | null>(null);
    const [adTitle, setAdTitle] = useState('');
    const [adSubtitle, setAdSubtitle] = useState('');
    const [adBusy, setAdBusy] = useState(false);
    const adFile = useRef<HTMLInputElement | null>(null);
    useEffect(() => {
        if (!runtime.isOwner) return;
        let alive = true;
        void (async () => {
            try {
                const info = await fetchAd();
                if (!alive) return;
                if (info) {
                    setAdState(info);
                    setAdTitle(info.title);
                    setAdSubtitle(info.subtitle);
                } else {
                    setAdState(null);
                    setAdTitle('');
                    setAdSubtitle('');
                }
            } catch {
                // the banner keeps its default design; the panel just shows empty fields
            }
        })();
        return () => { alive = false; };
    }, [runtime.viewArea]);
    const applyAd = (saved: AdSlot) => {
        setAdState(saved);
        setAdTitle(saved.title);
        setAdSubtitle(saved.subtitle);
    };
    const pickAdFile = async (file: File | null | undefined) => {
        if (!file || adBusy) return;
        setAdBusy(true);
        try {
            const picked = await uploadAdMedia(file);
            applyAd(await saveAd(adTitle, adSubtitle, picked.mediaKind, picked.media));
            ctx.toast('اترفع، وبقى باين فوق في الرئيسية');
        } catch (problem) {
            const message = problem instanceof Error ? problem.message : '';
            ctx.toast(message === 'TOO_BIG' ? 'الفيديو كبير — خليه أقل من ٨ ميجا' : 'الرفع ما كملش، جرّب تاني');
        } finally {
            setAdBusy(false);
            if (adFile.current) adFile.current.value = '';
        }
    };
    const saveAdWords = async (clearMedia = false) => {
        if (adBusy) return;
        setAdBusy(true);
        try {
            const kind = clearMedia || !ad || !ad.media ? null : ad.mediaKind;
            const media = clearMedia || !ad ? null : ad.media;
            applyAd(await saveAd(adTitle, adSubtitle, kind, media));
            ctx.toast(clearMedia ? 'شلنا الإعلان، رجع التصميم الافتراضي' : 'اتحفظ');
        } catch {
            ctx.toast('مش قادرين نحفظ، جرّب تاني');
        } finally {
            setAdBusy(false);
        }
    };
    const [panel, setPanel] = useState<'profile' | 'offer' | 'place' | 'install' | 'ad' | null>(null);
    const [name, setName] = useState(ctx.state.profile.name);
    const [handle, setHandle] = useState(ctx.state.profile.handle);
    const [bio, setBio] = useState(ctx.state.profile.bio);
    const [offerTitle, setOfferTitle] = useState('');
    const [offerTerms, setOfferTerms] = useState('');
    const [offerKind, setOfferKind] = useState<OfferKind>('today');
    // ربط المحل بالحساب: صاحب المحل بيدوّر على اسمه ويأكّد إنه محله
    const [claimQuery, setClaimQuery] = useState('');
    const [claimBusy, setClaimBusy] = useState('');
    const [confirmRelease, setConfirmRelease] = useState(false);
    const once = useOnce();

    const shop = ctx.shopById(ctx.state.ownerShopId);
    const mine = myReports(ctx.state);
    const [hours, setHours] = useState(shop ? shop.hours : '');
    const [address, setAddress] = useState(shop ? shop.address : '');
    const [phone, setPhone] = useState(shop ? shop.phone : '');
    const [about, setAbout] = useState(shop ? shop.about : '');
    const [shopPoint, setShopPoint] = useState<Point | null>(shop && shop.place ? shop.place : null);
    const locator = useLocationPicker((point) => { setShopPoint(point); openPanel('place'); });

    /**
     * Open a panel and bring it into view. Before this, pressing «تعديل بياناتي» did open
     * the form, but it rendered two screens further down, so from the phone it looked dead.
     */
    const openPanel = (next: 'profile' | 'offer' | 'place' | 'install' | 'ad') => {
        const closing = panel === next;
        setPanel(closing ? null : next);
        if (closing) return;
        window.setTimeout(() => {
            const node = document.querySelector('.mw-panel');
            if (node) node.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 80);
    };

    const myReviews = ctx.state.myReviews;
    const favourites = ctx.shops.filter((item) => ctx.state.favs.includes(item.id));
    // صاحب المحل بيدوّر باسمه في قائمة محلات المنطقة، مش بيكتب id
    const claimWord = claimQuery.trim();
    const claimMatches = (claimWord
        ? ctx.shops.filter((item) => item.name.includes(claimWord) || item.address.includes(claimWord))
        : ctx.shops).slice(0, 8);

    const signOut = () => {
        ctx.update((state) => ({ ...state, profile: { ...state.profile, name: '' } }));
    };

    const saveProfile = async () => {
        const nextHandle = handle.trim();
        const nextBio = bio.trim();
        ctx.update((state) => ({ ...state, profile: { ...state.profile, name: name.trim() || state.profile.name, handle: nextHandle, bio: nextBio } }));
        // The handle and the bio are this device's own; the name is the server's.
        saveProfilePrefs({ handle: nextHandle, bio: nextBio });
        setPanel(null);
        const saved = await waitForSync();
        ctx.toast(saved ? 'تم حفظ بياناتك' : 'البيانات لسه على الموبايل، مش قادرين نرفعها للسيرفر. جرّب تاني.');
    };

    const saveShop = async () => {
        if (!shop) return;
        ctx.update((state) => ({
            ...state,
            shopEdits: { ...state.shopEdits, [shop.id]: { ...(state.shopEdits[shop.id] ?? {}), hours, address, phone, about } },
        }));
        const saved = await waitForSync();
        ctx.toast(saved ? 'تم حفظ بيانات المحل، وظاهرة لكل سكان منطقتنا' : 'تعديلات المحل لسه مش مرفوعة. جرّب تاني من فوق.');
    };

    const savePlace = async () => {
        if (!shop || !shopPoint) return;
        const point = shopPoint;
        const saved = await saveShopPlace(shop.id, point);
        if (!saved) {
            ctx.toast('مكان المحل مااتحفظش، جرّب تاني');
            return;
        }
        ctx.update((state) => ({
            ...state,
            shopEdits: { ...state.shopEdits, [shop.id]: { ...(state.shopEdits[shop.id] ?? {}), place: point } },
        }));
        setPanel(null);
        ctx.toast('مكان المحل اتحفظ، وظاهر على الخريطة');
    };

    const toggleOpen = async () => {
        if (!shop) return;
        const open = !shop.open;
        ctx.update((state) => ({
            ...state,
            shopEdits: {
                ...state.shopEdits,
                [shop.id]: { ...(state.shopEdits[shop.id] ?? {}), open, statusLabel: open ? 'مفتوح الآن' : 'مقفول' },
            },
        }));
        const saved = await waitForSync();
        if (!saved) { ctx.toast('الحالة مااتحفظتش على السيرفر. جرّب تاني.'); return; }
        ctx.toast(open ? 'المحل ظاهر كمفتوح' : 'المحل ظاهر كمقفول');
    };

    /** بيفتح لوحة العرض وفيه العرض الحالي جاهز للتعديل، مش فاضي. */
    const openOfferPanel = () => {
        const current = shop?.offer ?? null;
        setOfferTitle(current ? current.title : '');
        setOfferTerms(current ? current.terms : '');
        setOfferKind(current ? current.kind : 'today');
        openPanel('offer');
    };

    /** العرض بيتكتب بنفس الشكل سواء جديد أو تعديل: العرض الشغّال بيتبدل باللي كتبته. */
    const saveOffer = async () => {
        if (!shop || !offerTitle.trim()) return;
        const kind = offerKind;
        const title = offerTitle.trim();
        const terms = offerTerms.trim() || 'العرض ساري حتى إشعار آخر.';
        const editing = Boolean(shop.offer);
        ctx.update((state) => ({
            ...state,
            addedOffers: [{ shopId: shop.id, offer: { id: newId('off'), kind, title, terms } }, ...state.addedOffers],
        }));
        setOfferTitle('');
        setOfferTerms('');
        setPanel(null);
        const saved = await waitForSync();
        ctx.toast(saved
            ? (editing ? 'العرض اتعدّل وظاهر لكل الناس' : 'العرض ظهر في صفحة المحل وفي تبويب العروض')
            : 'العرض لسه مش مرفوع للسيرفر. جرّب تاني.');
    };

    const removeOffer = async () => {
        if (!shop) return;
        ctx.update((state) => ({
            ...state,
            shopEdits: { ...state.shopEdits, [shop.id]: { ...(state.shopEdits[shop.id] ?? {}), offer: null } },
        }));
        setPanel(null);
        const saved = await waitForSync();
        ctx.toast(saved ? 'اتشال العرض من صفحة المحل' : 'مسح العرض لسه مش مرفوع للسيرفر. جرّب تاني.');
    };

    /** صاحب المحل بيربط محله بحسابه: أول واحد بياخده، وصاحب التطبيق يقدر يغيّره بعدين. */
    const doClaim = async (shopId: string) => {
        setClaimBusy(shopId);
        const result = await claimShop(shopId);
        setClaimBusy('');
        if (result === 'ok') {
            ctx.toast('المحل بقى تابع لحسابك، تقدر تظبط عروضك ومواعيدك دلوقتي');
            refreshNow();
        } else if (result === 'taken') {
            ctx.toast('المحل ده مربوط بصاحبه بالفعل. لو ده محلك، كلّم صاحب التطبيق');
        } else {
            ctx.toast('مقدرناش نربط المحل، جرّب تاني');
        }
    };

    const doRelease = async () => {
        if (!shop) return;
        if (!confirmRelease) {
            setConfirmRelease(true);
            ctx.toast('دوس تاني عشان تفكّ ربط المحل بحسابك');
            return;
        }
        setConfirmRelease(false);
        const done = await releaseShop(shop.id);
        ctx.toast(done ? 'المحل اتفكّ ربطه بحسابك' : 'مقدرناش نفكّ الربط، جرّب تاني');
        refreshNow();
    };

    return (
        <div className="mw-screen">
            <div className="mw-segment">
                <button type="button" className={tab === 'me' ? 'is-active' : ''} onClick={() => setTab('me')}>حسابي</button>
                <button type="button" className={tab === 'shop' ? 'is-active' : ''} onClick={() => setTab('shop')}>صفحة محلي</button>
            </div>

            {tab === 'me' ? (
                <>
                    <section className="mw-profile-card is-compact">
                        <Avatar name={ctx.state.profile.name} size={26} photo={photo} />
                        <div>
                            <b>{ctx.state.profile.name}</b>
                            {ctx.state.profile.handle ? <span className="mw-muted">@{ctx.state.profile.handle}</span> : null}
                        </div>
                        {ctx.state.profile.bio ? <p className="mw-profile-bio">{ctx.state.profile.bio}</p> : null}
                    </section>

                    <div className="mw-stats">
                        <Stat value={arabicNumber(myReviews.length)} label="تقييماتي" />
                        <Stat value={arabicNumber(favourites.length)} label="المفضلة" />
                        <Stat value={arabicNumber(mine.length)} label="بلاغاتي" />
                        {runtime.isOwner ? (
                            <button type="button" className={inbox && inbox.unseen > 0 ? 'mw-stat is-alert' : 'mw-stat'}
                                onClick={() => ctx.go('driverasks')} aria-label="رسائلي — صندوق الطلبات">
                                <b>
                                    {inbox ? arabicNumber(inbox.total) : '—'}
                                    {inbox && inbox.unseen > 0 ? <span className="mw-stat-dot" /> : null}
                                </b>
                                <span>رسائلي</span>
                            </button>
                        ) : null}
                    </div>

                    <button type="button" className="mw-toggle-row" onClick={() => {
                        const anonymous = !ctx.state.profile.anonymous;
                        ctx.update((state) => ({ ...state, profile: { ...state.profile, anonymous } }));
                        // Kept on this device, and used as the default for the next review.
                        saveProfilePrefs({ anonymous });
                    }}>
                        <span><b>أظهرني كمجهول</b><em>في التعليقات ودردشة منطقتنا</em></span>
                        <span className={ctx.state.profile.anonymous ? 'mw-switch is-on' : 'mw-switch'}><span /></span>
                    </button>

                    <button type="button" className="mw-toggle-row" onClick={() => {
                        // switching on keeps the type as it was; «any» means every request until they pick one
                        void saveDriver(!driver.on, driver.vehicle);
                    }}>
                        <span><b>أنا سايق</b><em>طلبات المشاوير تيجيلي إشعار على طول</em></span>
                        <span className={driver.on ? 'mw-switch is-on' : 'mw-switch'}><span /></span>
                    </button>

                    {driver.on ? (
                        <div className="mw-chip-row">
                            {([['tuktuk', 'توك توك'], ['taxi', 'تاكسي'], ['car', 'عربية']] as [DriverVehicle, string][]).map(([key, label]) => (
                                <button key={key} type="button" className={driver.vehicle === key ? 'mw-chip is-active' : 'mw-chip'}
                                    onClick={() => { void saveDriver(true, key); }}>{label}</button>
                            ))}
                        </div>
                    ) : null}

                    {driver.on && driver.vehicle === 'any' ? (
                        <p className="mw-note mw-fine">لسه مختارتش نوع، فهتوصلك طلبات كل الأنواع لحد ما تختار.</p>
                    ) : null}

                    <div className="mw-row-btns">
                        <Btn variant="soft" small icon="edit" onClick={() => openPanel('profile')}>تعديل بياناتي</Btn>
                        {runtime.isOwner ? <Btn variant="soft" small icon="mail" onClick={() => ctx.go('requests')}>طلبات</Btn> : null}
                        {runtime.isOwner ? <Btn variant="soft" small icon="megaphone" onClick={() => openPanel('ad')}>إعلان الرئيسية</Btn> : null}
                        {runtime.isOwner ? <Btn variant="soft" small icon="user" onClick={() => ctx.go('regs')}>التسجيلات</Btn> : null}
                        <Btn variant="soft" small icon="check" onClick={() => ctx.go('myregs')}>تسجيلي</Btn>
                        {runtime.isOwner ? <Btn variant="soft" small icon="chat" onClick={() => ctx.go('driverasks')}>صندوق الطلبات</Btn> : null}
                        {runtime.isOwner ? <Btn variant="soft" small icon="chat" onClick={() => ctx.go('allchats')}>كل المحادثات</Btn> : null}
                        {runtime.isOwner ? null : <Btn variant="soft" small icon="chat" onClick={() => ctx.go('myasks')}>رسائلي</Btn>}
                    </div>

                    <InstallCard onToast={ctx.toast} />

                    <button type="button" className="mw-contact-card is-tap" onClick={() => setSupport(true)}>
                        <span className="mw-contact-head">
                            <b>تواصل معنا</b>
                            <em>من جوه التطبيق</em>
                        </span>
                        <span className="mw-contact-group">اكتب لصاحب التطبيق وهيرد عليك هنا</span>
                        <Icon name="mail" size={18} />
                    </button>
                    <div className="mw-row-btns">
                        <Btn variant="soft" small icon="whatsapp" onClick={() => { void openContact(); }}>جروب الدعم</Btn>
                        <Btn variant="soft" small icon="send" onClick={() => { void openLink(telegramLink()); }}>تليجرام صاحب التطبيق</Btn>
                    </div>
                    <p className="mw-version">نسخة التطبيق {appVersionLabel()}</p>

                    {support ? <SupportPanel ctx={ctx} onClose={() => setSupport(false)} /> : null}

                    {panel === 'profile' ? (
                        <Panel title="بياناتي" subtitle="الاسم ظاهر للتقييمات اللي باسمك" onClose={() => setPanel(null)}>
                            <Field label="صورة البروفايل" hint="اختياري — بتظهر كأفاتار في حسابي والشات">
                                <div className="mw-avatar-pick">
                                    <Avatar name={ctx.state.profile.name} size={48} photo={photo} />
                                    <label className={photoBusy ? 'mw-file-btn is-busy' : 'mw-file-btn'}>
                                        <input type="file" accept="image/*" disabled={photoBusy}
                                            onChange={(event) => { void pickPhoto(event.target.files && event.target.files[0]); event.currentTarget.value = ''; }} />
                                        {photoBusy ? 'بنرفع…' : (photo ? 'غيّر الصورة' : 'اختار صورة')}
                                    </label>
                                    {photo ? <Btn variant="ghost" small onClick={once(() => { void dropPhoto(); })}>شيل الصورة</Btn> : null}
                                </div>
                            </Field>
                            <Field label="الاسم"><TextInput value={name} onChange={setName} /></Field>
                            <Field label="اسم المستخدم" hint="من غير @"><TextInput value={handle} onChange={setHandle} /></Field>
                            <Field label="نبذة"><TextInput value={bio} onChange={setBio} multiline /></Field>
                            <Btn full onClick={once(() => { void saveProfile(); })} icon="check">حفظ</Btn>
                        </Panel>
                    ) : null}

                    {runtime.isOwner && panel === 'ad' ? (
                        <Panel title="إعلان الرئيسية" subtitle="الصورة أو الفيديو اللي بيبان فوق في الرئيسية — لكل منطقة إعلانها، والإعلان متاح في منطقة الموظفين وسكينة بس" onClose={() => setPanel(null)}>
                            {!adAreaAllowed ? (
                                <p className="mw-note mw-fine">الإعلان متاح في منطقتي الموظفين وسكينة بس. اختار منطقة من فوق عشان تعدّل إعلانها.</p>
                            ) : null}
                            <div className="mw-ad-preview">
                                {ad && ad.media && ad.mediaKind === 'video' ? (
                                    <video src={ad.media} muted loop playsInline autoPlay preload="metadata" />
                                ) : null}
                                {ad && ad.media && ad.mediaKind === 'image' ? <img src={ad.media} alt={ad.title} /> : null}
                                {!ad || !ad.media ? (
                                    <p className="mw-note mw-fine">مفيش حاجة مرفوعة، فالبانر شغال بالتصميم الافتراضي «ضع إعلانك هنا».</p>
                                ) : null}
                            </div>
                            <Field label="العنوان"><TextInput value={adTitle} onChange={setAdTitle} placeholder="ضع إعلانك هنا" /></Field>
                            <Field label="السطر الصغير" hint="اختياري"><TextInput value={adSubtitle} onChange={setAdSubtitle} placeholder="مكانك فوق في الرئيسية، وكل الناس بتشوفه" /></Field>
                            <input ref={adFile} type="file" accept="image/*,video/*" className="mw-hidden-file"
                                onChange={(event) => { void pickAdFile(event.target.files ? event.target.files[0] : null); }} />
                            <Btn full variant="soft" icon="plus" disabled={adBusy || !adAreaAllowed} onClick={() => adFile.current?.click()}>
                                {adBusy ? 'بنرفع…' : ad && ad.media ? 'استبدل الصورة أو الفيديو' : 'ارفع صورة أو فيديو'}
                            </Btn>
                            <Btn full variant="violet" icon="check" disabled={adBusy || !adAreaAllowed} onClick={once(() => { void saveAdWords(false); })}>حفظ الكلام</Btn>
                            {ad && ad.media ? (
                                <Btn full variant="outline" icon="trash" disabled={adBusy || !adAreaAllowed} onClick={once(() => { void saveAdWords(true); })}>شيل الإعلان</Btn>
                            ) : null}
                            <p className="mw-note mw-fine">صورة لحد ٣٢٠ كيلو (بتتصغّر لوحدها)، أو فيديو لحد ٨ ميجا. الإعلان بيظهر لأهل المنطقة اللي شغال عليها بس. لو سبت العنوان فاضي بيرجع للنص الافتراضي.</p>
                        </Panel>
                    ) : null}

                    {shop || runtime.isOwner ? (
                        <button type="button" className="mw-toggle-row" onClick={() => ctx.go('asks')}>
                            <span>
                                <b>رسايل محلي</b>
                                <em>{(() => {
                                    const shopList = ctx.state.shopAsks ?? [];
                                    const adminList = (ctx.state.adminAsks ?? []).filter((item) => !shopList.some((own) => own.id === item.id));
                                    const unread = [...shopList, ...adminList].reduce((sum, item) => sum + item.unread, 0);
                                    const count = shopList.length + adminList.length;
                                    if (unread) return `${unread} رسالة جديدة`;
                                    return count ? `${count} محادثة محفوظة` : 'محادثات العملاء مع محلك';
                                })()}</em>
                            </span>
                            <Icon name="chevron" size={16} className="mw-flip" />
                        </button>
                    ) : null}

                    <button type="button" className="mw-toggle-row" onClick={() => openPanel('install')}>
                        <span><b>إزاي تحط التطبيق على موبايلك</b><em>تلات خطوات، من غير أي برامج زيادة</em></span>
                        <Icon name="chevron" size={16} className="mw-flip" />
                    </button>

                    {panel === 'install' ? (
                        <Panel title="إزاي تحط التطبيق على موبايلك" subtitle="تلات خطوات بس" onClose={() => setPanel(null)}>
                            <ol className="mw-steps">
                                <li>افتح اللينك ده على متصفح كروم في الموبايل.</li>
                                <li>اضغط زرار «تحميل تطبيق أندرويد» اللي في الصفحة.</li>
                                <li>لما كروم يسأل، اختار «تنزيل»، وبعدها «تثبيت»، ووافق على التثبيت لو ظهرلك تحذير.</li>
                            </ol>
                            <p className="mw-note">ولو مش عايز تحمّل حاجة، التطبيق شغال من المتصفح زي ما هو.</p>
                        </Panel>
                    ) : null}


                    <div className="mw-section-head"><h3>الأجهزة اللي داخلة</h3><span className="mw-muted">{devices ? devices.length : 0}</span></div>
                    {devices === null ? <p className="mw-note">بنجيب أجهزتك…</p> : devices.map((device) => (
                        <div key={device.id} className="mw-line-item is-static">
                            <div>
                                <b>{device.label || 'جهاز'}{device.current ? ' · الجهاز ده' : ''}</b>
                                <p>داخل من {timeAgo(device.created_at)}</p>
                            </div>
                            {device.current ? <span className="mw-muted">الحالي</span>
                                : <Btn variant="outline" small icon="trash" onClick={once(() => { void dropDevice(device.id); })}>شيله</Btn>}
                        </div>
                    ))}

                    {linkCode ? (
                        <div className="mw-link-code">
                            <b>{linkCode}</b>
                            <p>اكتب الكود ده في الجهاز التاني من شاشة الدخول: «عندك كود من جهاز تاني؟». صالح ١٠ دقايق، ولمرة واحدة.</p>
                        </div>
                    ) : null}

                    <Btn variant="soft" small icon="key" disabled={linkBusy} onClick={once(() => { void makeLinkCode(); })}>{linkBusy ? 'بنعمل الكود…' : 'اربط جهاز تاني بكود'}</Btn>

                    <div className="mw-section-head"><h3>تقييماتي</h3><span className="mw-muted">{myReviews.length}</span></div>
                    {myReviews.length ? myReviews.map((review) => {
                        const target = ctx.shopById(review.shopId);
                        return (
                            <button type="button" key={review.id} className="mw-line-item" onClick={() => ctx.go('shop', review.shopId)}>
                                <div>
                                    <b>{target ? target.name : 'محل'}</b>
                                    <Stars value={review.stars} size={11} />
                                    <p>{review.text}</p>
                                </div>
                                <span className="mw-muted">{review.when}</span>
                            </button>
                        );
                    }) : <p className="mw-note">لسه مكتبتش تقييم. افتح أي محل واضغط «أضف تقييمك».</p>}

                    <div className="mw-section-head"><h3>المفضلة</h3><span className="mw-muted">{favourites.length}</span></div>
                    {favourites.length ? favourites.map((item) => (
                        <button type="button" key={item.id} className="mw-line-item" onClick={() => ctx.go('shop', item.id)}>
                            <div><b>{item.name}</b><p>{item.address}</p></div>
                            <Icon name="chevron" size={16} className="mw-flip" />
                        </button>
                    )) : <p className="mw-note">ضيف محلات للمفضلة من صفحة المحل.</p>}

                    <div className="mw-section-head"><h3>بلاغاتي</h3><span className="mw-muted">{mine.length}</span></div>
                    {mine.length ? mine.map((report) => (
                        <div key={report.id} className="mw-line-item is-static">
                            <div><b>{report.target}</b><p>{report.reason}{report.text ? ` - ${report.text}` : ''}</p></div>
                            <span className="mw-muted">{report.when}</span>
                        </div>
                    )) : <p className="mw-note">مفيش بلاغات. أي بلاغ بيتبعت لمشرفي منطقتنا.</p>}
                </>
            ) : shop ? (
                <>
                    <div className="mw-owner-cover">
                        <img src={shop.photo} alt="" />
                        <span className="mw-owner-name">{shop.name}{shop.verified ? <Icon name="check" size={14} /> : null}</span>
                    </div>

                    <button type="button" className="mw-toggle-row" onClick={once(toggleOpen)}>
                        <span><b>{shop.open ? 'المحل مفتوح' : 'المحل مقفول'}</b><em>التبديل السريع بيظهر لكل سكان منطقتنا</em></span>
                        <span className={shop.open ? 'mw-switch is-on' : 'mw-switch'}><span /></span>
                    </button>

                    <div className="mw-stats">
                        <Stat value={ctx.ratingOf(shop).count ? ctx.ratingOf(shop).average.toFixed(1) : "—"} label="التقييم" />
                        <Stat value={ctx.ratingOf(shop).count} label="تقييم" />
                        <Stat value={shop.offer ? 1 : 0} label="عرض شغّال" />
                    </div>

                    <div className="mw-section-head"><h3>بيانات المحل</h3><span className="mw-muted">تعديل مباشر</span></div>
                    <Field label="المواعيد"><TextInput value={hours} onChange={setHours} /></Field>
                    <Field label="العنوان"><TextInput value={address} onChange={setAddress} /></Field>
                    <Field label="رقم التليفون"><TextInput value={phone} onChange={setPhone} /></Field>
                    <Field label="نبذة عن المحل"><TextInput value={about} onChange={setAbout} multiline /></Field>
                    <Btn full onClick={once(saveShop)} icon="check">حفظ التعديلات</Btn>

                    <div className="mw-section-head"><h3>صور المحل</h3><span className="mw-muted">صورة المحل وصور المنيو</span></div>
                    <ShopPhotosEditor shopId={shop.id} />

                    <div className="mw-section-head"><h3>مكان المحل</h3><span className="mw-muted">على الخريطة</span></div>
                    {shop.place ? (
                        <>
                            <LocationThumb point={shop.place} />
                            <p className="mw-note mw-fine">النقطة: {shop.place.lat.toFixed(5)}, {shop.place.lon.toFixed(5)}</p>
                        </>
                    ) : (
                        <p className="mw-note">لسه مفيش مكان للمحل. حدده مرة واحدة، وبعدها يظهر على الخريطة في صفحة المحل وفي الدليل.</p>
                    )}
                    <Btn variant="soft" small icon="pin" onClick={() => { setShopPoint(shop.place ?? null); openPanel('place'); }}>
                        {shop.place ? 'تغيير مكان المحل' : 'حدد مكان المحل'}
                    </Btn>

                    {panel === 'place' ? (
                        <Panel title="مكان المحل" subtitle="دوس على الخريطة، أو اسحبها، والنقطة اللي في النص هي مكان المحل" onClose={() => setPanel(null)}>
                            {shopPoint ? (
                                <>
                                    <MapCanvas point={shopPoint} onChange={setShopPoint} height={240} />
                                    <p className="mw-note mw-fine">النقطة: {shopPoint.lat.toFixed(5)}, {shopPoint.lon.toFixed(5)}</p>
                                    <Btn variant="soft" small icon="pin" onClick={locator.ask}>استخدم موقعي الحالي</Btn>
                                    <LocateNote state={locator.state} onRetry={locator.ask} onDismiss={locator.reset} />
                                    <Btn full icon="check" onClick={once(savePlace)}>حفظ مكان المحل</Btn>
                                </>
                            ) : (
                                <>
                                    <p className="mw-note">ابدأ بموقعك الحالي، وبعدها حرّك الخريطة لحد ما النقطة تبقى على المحل بالظبط.</p>
                                    <Btn full icon="pin" onClick={locator.ask}>استخدم موقعي الحالي</Btn>
                                    <LocateNote state={locator.state} onRetry={locator.ask} onDismiss={locator.reset} />
                                </>
                            )}
                        </Panel>
                    ) : null}

                    <div className="mw-section-head"><h3>العروض</h3><span className="mw-muted">{shop.offer ? 1 : 0}</span></div>
                    {shop.offer ? (
                        <div className="mw-line-item is-static">
                            <div><b>{shop.offer.title}</b><p>{shop.offer.terms}</p></div>
                            <Btn variant="outline" small icon="trash" onClick={removeOffer}>حذف</Btn>
                        </div>
                    ) : <p className="mw-note">مفيش عرض شغّال دلوقتي. ضيف عرض يظهر لكل الناس في منطقتنا.</p>}

                    {panel === 'offer' ? (
                        <Panel title={shop.offer ? 'تعديل العرض' : 'عرض جديد'} subtitle="العرض بيظهر في صفحة المحل وفي تبويب العروض، وبيتغيّر في نفس اللحظة" onClose={() => setPanel(null)}>
                            <Field label="نوع العرض">
                                <div className="mw-chip-row">
                                    <Chip active={offerKind === 'today'} onClick={() => setOfferKind('today')}>عروض اليوم</Chip>
                                    <Chip active={offerKind === 'special'} onClick={() => setOfferKind('special')}>عرض خاص</Chip>
                                </div>
                            </Field>
                            <Field label="العرض"><TextInput value={offerTitle} onChange={setOfferTitle} placeholder="مثال: خصم 15% على الوجبات" /></Field>
                            <Field label="الشروط" hint="اختياري"><TextInput value={offerTerms} onChange={setOfferTerms} multiline placeholder="لحد امتى، وعلى إيه" /></Field>
                            <Btn full onClick={once(saveOffer)} icon="check" disabled={!offerTitle.trim()}>{shop.offer ? 'حفظ التعديل' : 'نشر العرض'}</Btn>
                            {shop.offer ? <Btn variant="outline" small full icon="trash" onClick={once(removeOffer)}>مسح العرض</Btn> : null}
                        </Panel>
                    ) : (
                        <Btn variant="soft" small icon="plus" onClick={openOfferPanel}>{shop.offer ? 'تعديل العرض' : 'إضافة عرض جديد'}</Btn>
                    )}

                    <p className="mw-note mw-fine">صفحة المحل دي مرتبطة بنفس حسابك الشخصي، من غير حساب تاني.</p>
                    <Btn variant="ghost" small icon="key" onClick={once(doRelease)}>{confirmRelease ? 'متأكد؟ دوس تاني' : 'فكّ ربط المحل بحسابي'}</Btn>
                </>
            ) : (
                <>
                    <div className="mw-empty"><b>مفيش محل مرتبط بحسابك</b><p>لو إنت صاحب محل في المنطقة، اختار محلك من القائمة تحت، وبعدها تظبط عروضك ومواعيدك بنفسك من غير ما تستنى حد.</p></div>
                    <div className="mw-section-head"><h3>اختار محلك</h3><span className="mw-muted">{claimMatches.length} محل</span></div>
                    <Field label="دوّر على اسم محلك"><TextInput value={claimQuery} onChange={setClaimQuery} placeholder="اكتب اسم المحل" /></Field>
                    {claimMatches.map((item) => (
                        <div key={item.id} className="mw-line-item is-static">
                            <div><b>{item.name}</b><p>{item.address}</p></div>
                            <Btn variant="outline" small icon="store" disabled={claimBusy === item.id} onClick={once(() => doClaim(item.id))}>
                                {claimBusy === item.id ? 'بنربط…' : 'ده محلي'}
                            </Btn>
                        </div>
                    ))}
                    {claimMatches.length === 0 ? <p className="mw-note">مفيش محل بالاسم ده. جرّب كلمة تانية، أو ضيف محلك من تبويب «إضافة».</p> : null}
                    <p className="mw-note mw-fine">لو محلك مش في القائمة، ضيفه من تبويب «إضافة» وهوبقى تابع لحسابك على طول.</p>
                </>
            )}

            <div className="mw-account-foot">
                <Btn variant="ghost" small icon="user" onClick={signOut}>تسجيل خروج</Btn>
                <p className="mw-note mw-fine">الخروج بيمسح الاسم بس. كل اللي كتبته بيفضل محفوظ على الجهاز.</p>
            </div>
        </div>
    );
}
