import React, { useRef, useState } from 'react';
import { Icon } from './icons';
import { phoneLinks, whatsappTo } from './phone';
import { askStart } from './supabaseLayer';
import type { Review } from './data';
import { reportStatus, shopCover, shopMenu } from './data';
import type { Ctx } from './store';
import { newId } from './store';
import { Avatar, Btn, Field, Panel, Stars, TextInput } from './ui';
import { useOnce } from './once';
import { reviewsCountParen } from './arabic';
import { LocationCard, LocationViewer, type Point } from './location';
import { PhotoViewer } from './photoUI';
import { addShopPhoto, photoProblemText, saveProfilePrefs, waitForSync } from './supabaseLayer';

export function ShopScreen({ ctx, shopId }: { ctx: Ctx; shopId: string }) {
    const shop = ctx.shopById(shopId);
    const [panel, setPanel] = useState<'share' | 'call' | 'offer' | 'review' | 'report' | null>(null);
    const [stars, setStars] = useState(5);
    const [text, setText] = useState('');
    const [masked, setMasked] = useState(ctx.state.profile.anonymous);
    const [reportReason, setReportReason] = useState('');
    const [sentReport, setSentReport] = useState(false);
    const [viewingPlace, setViewingPlace] = useState<Point | null>(null);
    const [viewingMenu, setViewingMenu] = useState<string | null>(null);
    // صاحب المحل بس: صورة جديدة فوق، بتظهر على طول من غير ما الصفحة تتعمل من جديد
    const [liveCover, setLiveCover] = useState<{ full: string; thumb: string } | null>(null);
    const [coverBusy, setCoverBusy] = useState(false);
    const [coverProblem, setCoverProblem] = useState<{ text: string; file: File } | null>(null);
    const coverInput = useRef<HTMLInputElement>(null);
    const once = useOnce();

    if (!shop) {
        return (
            <div className="mw-screen">
                <div className="mw-empty"><b>المحل مش موجود</b><Btn variant="soft" onClick={() => ctx.go('home')}>رجوع للرئيسية</Btn></div>
            </div>
        );
    }

    const rating = ctx.ratingOf(shop);
    const reviews = ctx.reviewsFor(shop.id);
    const storedCover = shopCover(shop);
    const cover = liveCover ?? storedCover;
    const menu = shopMenu(shop);
    const favourite = ctx.state.favs.includes(shop.id);
    const phone = phoneLinks(shop.phone);

    /**
     * صاحب المحل بس: يرفع صورة المحل الكبيرة. السيرفر هو اللي بيتأكد إن المحل بتاعه
     * (NOT_YOUR_SHOP)، فحد تاني مايقدرش يغيّرها حتى لو لعب في الشاشة.
     */
    const changeCover = async (file: File) => {
        if (coverBusy) return;
        setCoverBusy(true);
        setCoverProblem(null);
        try {
            const saved = await addShopPhoto(shop.id, 'cover', file);
            setLiveCover({ full: saved.url, thumb: saved.thumb });
            ctx.toast('صورة المحل اتغيرت');
        } catch (problem) {
            setCoverProblem({ text: photoProblemText(problem), file });
        } finally {
            setCoverBusy(false);
        }
    };

    /** A number we cannot turn into a link is still useful: show it and let them copy it. */
    const copyNumber = async () => {
        try {
            await navigator.clipboard.writeText(phone.display);
            ctx.toast('الرقم اتنسخ');
        } catch (problem) {
            ctx.toast('مقدرناش ننسخ، الرقم مكتوب: ' + phone.display);
        }
    };
    // لينك يفتح المحل من جوه التطبيق، والكارت بيقول اسم التطبيق عشان اللي يوصله يعرف ده إيه
    const shareUrl = `${window.location.origin}${window.location.pathname}?go=shop:${shop.id}`;
    const shareMessage = `${shop.name} - ${shop.address}${shop.offer ? ' - ' + shop.offer.title : ''}\nعلى تطبيق الموظفين:\n${shareUrl}`;
    const shareText = encodeURIComponent(shareMessage);
    const [linkCopied, setLinkCopied] = useState(false);
    const copyShareLink = async () => {
        try {
            await navigator.clipboard.writeText(shareUrl);
            setLinkCopied(true);
            ctx.toast('اللينك اتنسخ');
        } catch (problem) {
            ctx.toast('مقدرناش ننسخ اللينك، جرّب تاني');
        }
    };

    const toggleFav = () => {
        ctx.update((state) => ({
            ...state,
            favs: state.favs.includes(shop.id) ? state.favs.filter((id) => id !== shop.id) : [shop.id, ...state.favs],
        }));
        ctx.toast(favourite ? 'اتشال من المفضلة' : 'اتضاف للمفضلة');
    };

    const submitReview = async () => {
        if (!text.trim()) return;
        const review: Review = {
            id: newId('rev'), shopId: shop.id,
            author: masked ? 'مجهول الهوية' : ctx.state.profile.name,
            masked, stars, text: text.trim(), when: 'الآن', helpful: 0, mine: true,
        };
        ctx.update((state) => ({ ...state, myReviews: [review, ...state.myReviews], reviews: [review, ...state.reviews] }));
        // The anonymous choice is theirs from now on, and it is kept on this device.
        saveProfilePrefs({ anonymous: masked });
        setText('');
        setPanel(null);
        const saved = await waitForSync();
        ctx.toast(saved ? 'تم نشر تقييمك' : 'التقييم لسه على الموبايل، مش قادرين نرفعه للسيرفر. جرّب تاني من تحت.');
    };

    const markHelpful = (review: Review) => {
        ctx.update((state) => ({
            ...state,
            helpful: state.helpful.includes(review.id) ? state.helpful.filter((id) => id !== review.id) : [...state.helpful, review.id],
        }));
    };

    const reportReview = (review: Review) => {
        ctx.update((state) => ({
            ...state,
            reportedReviews: [...state.reportedReviews, review.id],
            reports: [{ id: newId('rep'), target: `تقييم من ${review.author}`, reason: 'تقييم مخالف', text: 'بلاغ عن تقييم', when: 'الآن', by: 'مجهول الهوية', mine: true, status: reportStatus.open }, ...state.reports],
            complaintsSeen: state.reports.length + 1,
        }));
        ctx.toast('تم إبلاغ المشرفين عن التقييم');
    };

    const submitShopReport = () => {
        ctx.update((state) => ({
            ...state,
            reports: [{ id: newId('rep'), target: shop.name, reason: reportReason || 'سبب آخر', text: 'بلاغ عن محل', when: 'الآن', by: 'مجهول الهوية', mine: true, status: reportStatus.open }, ...state.reports],
            complaintsSeen: state.reports.length + 1,
        }));
        setSentReport(true);
        ctx.toast('تم إرسال البلاغ عن المحل');
    };

    return (
        <div className="mw-screen mw-screen-flush">
            <div className="mw-hero">
                <img src={cover ? cover.full : shop.photo} alt={`صورة ${shop.name}`} />
                <div className="mw-hero-shade" />
                <div className="mw-hero-top">
                    <button type="button" className="mw-round" onClick={() => ctx.back()} aria-label="رجوع"><Icon name="back" size={20} className="mw-flip-x" /></button>
                    <div className="mw-hero-tools">
                        <button type="button" className={favourite ? 'mw-round is-fav' : 'mw-round'} onClick={toggleFav} aria-label="المفضلة">
                            <Icon name="heart" size={18} filled={favourite} />
                        </button>
                        <button type="button" className="mw-round" onClick={() => setPanel(panel === 'share' ? null : 'share')} aria-label="مشاركة">
                            <Icon name="share" size={18} />
                        </button>
                    </div>
                </div>
                <div className="mw-hero-info">
                    {shop.pending ? <span className="mw-pill is-amber">لسه بيترفع على السيرفر</span> : null}
                    <span className={shop.open ? 'mw-pill is-green' : 'mw-pill is-grey'}>{shop.statusLabel}</span>
                    <h2>{shop.name}</h2>
                    <p><Icon name="clock" size={13} />{shop.hours}</p>
                    <p><Icon name="pin" size={13} />{shop.address}</p>
                    {shop.mine ? (
                        <button
                            type="button"
                            className="mw-btn mw-btn-soft is-small"
                            onClick={() => coverInput.current?.click()}
                            disabled={coverBusy}
                        >
                            <Icon name="image" size={15} />
                            <span>{coverBusy ? 'بنرفع الصورة…' : 'غيّر صورة المحل'}</span>
                        </button>
                    ) : null}
                </div>
                {shop.mine ? (
                    <input
                        ref={coverInput}
                        type="file"
                        accept="image/*"
                        style={{ display: 'none' }}
                        onChange={(event) => {
                            const file = event.target.files && event.target.files[0];
                            event.target.value = '';
                            if (file) void changeCover(file);
                        }}
                    />
                ) : null}
            </div>

            <div className="mw-screen-pad">
                {shop.place ? (
                    <LocationCard point={shop.place} caption="مكان المحل" onOpen={() => setViewingPlace(shop.place!)} />
                ) : null}

                <div className="mw-action-row">
                    {phone.ok ? (
                        <a className="mw-action" href={phone.tel}><Icon name="phone" size={18} /><span>اتصال</span></a>
                    ) : null}
                    {phone.ok ? (
                        <a className="mw-action" href={whatsappTo(phone, `أنا من تطبيق الموظفين، عايز أسأل عن ${shop.name}`)} target="_blank" rel="noreferrer"><Icon name="whatsapp" size={18} /><span>واتساب</span></a>
                    ) : null}
                    {!phone.ok && shop.phone.trim() ? (
                        <button type="button" className="mw-action" onClick={copyNumber}><Icon name="phone" size={18} /><span>{phone.display} · انسخ</span></button>
                    ) : null}
                    {shop.id === ctx.state.ownerShopId ? (
                        <button type="button" className="mw-action" onClick={() => ctx.go('asks')}><Icon name="chat" size={18} /><span>رسايل المحل</span></button>
                    ) : (
                        <button type="button" className="mw-action" onClick={once(() => { void (async () => {
                            try {
                                const thread = await askStart(shop.id);
                                if (thread) ctx.go('ask', thread);
                            } catch (problem) {
                                ctx.toast('مقدرناش نفتح السؤال، جرّب تاني');
                            }
                        })(); })}><Icon name="chat" size={18} /><span>اسألني</span></button>
                    )}
                    <button type="button" className="mw-action" onClick={() => setPanel(panel === 'share' ? null : 'share')}><Icon name="share" size={18} /><span>مشاركة</span></button>
                </div>

                {panel === 'share' ? (
                    <Panel title="مشاركة المحل" subtitle="ابعت المحل لجارك، واللينك يفتحه من جوه التطبيق" onClose={() => setPanel(null)}>
                        <div className="mw-share-card">
                            <span className="mw-share-app"><Icon name="store" size={14} /><span>الموظفين</span></span>
                            <b>{shop.name}</b>
                            <p>{shop.address}{shop.offer ? ` · ${shop.offer.title}` : ''}</p>
                            <span className="mw-share-link">{shareUrl.replace(/^https?:\/\//, '')}</span>
                        </div>
                        <a className="mw-btn mw-btn-green is-full" href={`https://wa.me/?text=${shareText}`} target="_blank" rel="noreferrer">
                            <Icon name="whatsapp" size={18} /><span>مشاركة على واتساب</span>
                        </a>
                        <div className="mw-row-btns">
                            <Btn variant="soft" small icon="share" onClick={() => { void copyShareLink(); }}>{linkCopied ? 'اللينك اتنسخ' : 'انسخ اللينك'}</Btn>
                        </div>
                    </Panel>
                ) : null}

                {shop.offer ? (
                    <button type="button" className="mw-offer-banner" onClick={() => setPanel(panel === 'offer' ? null : 'offer')}>
                        <span className="mw-offer-icon"><Icon name="tag" size={18} /></span>
                        <span className="mw-offer-text">
                            <em>{shop.offer.kind === 'today' ? 'عروض اليوم' : 'عرض خاص'}</em>
                            <b>{shop.offer.title}</b>
                        </span>
                        <Icon name="heart" size={18} />
                    </button>
                ) : null}

                {panel === 'offer' && shop.offer ? (
                    <Panel title="تفاصيل العرض" subtitle={shop.offer.title} onClose={() => setPanel(null)}>
                        <p className="mw-note">{shop.offer.terms}</p>
                        <p className="mw-note">العرض ساري في {shop.name} - {shop.address}. اتصل بالمحل للتأكيد قبل ما تروح.</p>
                        <div className="mw-row-btns">
                            {phone.ok ? (
                                <a className="mw-btn mw-btn-outline is-small" href={phone.tel}><Icon name="phone" size={15} /><span>اتصال</span></a>
                            ) : (
                                <Btn variant="soft" small icon="phone" onClick={copyNumber}>اتصل على {phone.display}</Btn>
                            )}
                            <Btn variant="soft" small onClick={toggleFav} icon="heart">{favourite ? 'إزالة من المفضلة' : 'إضافة للمفضلة'}</Btn>
                        </div>
                    </Panel>
                ) : null}

                <section className="mw-card mw-rating-card">
                    <div className="mw-rating-top">
                        <div className="mw-rating-bars">
                            {rating.bars.map((count, index) => {
                                const share = rating.count ? Math.round((count / rating.count) * 100) : 0;
                                return (
                                    <div className="mw-bar-row" key={index}>
                                        <span>{5 - index}</span>
                                        <span className="mw-bar"><span style={{ width: `${share}%` }} /></span>
                                    </div>
                                );
                            })}
                        </div>
                        <div className="mw-rating-mid">
                            {rating.count ? <Stars value={rating.average} size={14} /> : null}
                            <span className="mw-muted">{reviewsCountParen(rating.count)}</span>
                        </div>
                        <div className="mw-rating-big">
                            <b>{rating.count ? rating.average.toFixed(1) : '—'}</b>
                            <Icon name="star" size={18} filled className="mw-star is-on" />
                        </div>
                    </div>
                    <div className="mw-rating-action">
                        <Btn variant="soft" small icon="star" onClick={() => setPanel(panel === 'review' ? null : 'review')}>أضف تقييمك</Btn>
                    </div>
                </section>

                {panel === 'review' ? (
                    <Panel title="أضف تقييمك" subtitle={shop.name} onClose={() => setPanel(null)}>
                        <div className="mw-stars-pick">
                            {[1, 2, 3, 4, 5].map((value) => (
                                <button key={value} type="button" className="mw-star-btn" onClick={() => setStars(value)} aria-label={`${value} نجوم`}>
                                    <Icon name="star" size={26} filled={value <= stars} className={value <= stars ? 'mw-star is-on' : 'mw-star'} />
                                </button>
                            ))}
                            <span className="mw-muted">{stars} من 5</span>
                        </div>
                        <Field label="رأيك في المحل">
                            <TextInput value={text} onChange={setText} placeholder="الخدمة، الأسعار، النظافة..." multiline />
                        </Field>
                        <div className="mw-chip-row">
                            <button type="button" className={masked ? 'mw-chip is-active' : 'mw-chip'} onClick={() => { setMasked(true); saveProfilePrefs({ anonymous: true }); }}>مجهول الهوية</button>
                            <button type="button" className={masked ? 'mw-chip' : 'mw-chip is-active'} onClick={() => { setMasked(false); saveProfilePrefs({ anonymous: false }); }}>باسمي ({ctx.state.profile.name})</button>
                        </div>
                        <Btn full onClick={once(submitReview)} icon="send" disabled={!text.trim()}>نشر التقييم</Btn>
                    </Panel>
                ) : null}

                {menu.length ? (
                    <section className="mw-menu-block">
                        <div className="mw-section-head">
                            <h3>صور المنيو</h3>
                            <span className="mw-muted">{menu.length} صورة</span>
                        </div>
                        <div className="mw-menu-grid">
                            {menu.map((photo) => (
                                <button key={photo.id} type="button" className="mw-menu-tile" onClick={() => setViewingMenu(photo.url)} aria-label="تكبير صورة المنيو">
                                    <img src={photo.thumb} alt="صورة منيو" loading="lazy" />
                                </button>
                            ))}
                        </div>
                        <p className="mw-note mw-fine">دوس على أي صورة تكبّرها وتقراها.</p>
                    </section>
                ) : null}

                <div className="mw-section-head">
                    <h3>آراء الجيران</h3>
                    <span className="mw-muted">{reviews.length} رأي</span>
                </div>

                {reviews.map((review) => {
                    // The server already counted this person's own «مفيد»; the screen shows the
                    // change they just made without waiting for the next refresh.
                    const marked = ctx.state.helpful.includes(review.id);
                    const helpful = Math.max(0, review.helpful + (marked ? 1 : 0) - (review.helpfulMine ? 1 : 0));
                    const reported = ctx.state.reportedReviews.includes(review.id);
                    return (
                        <article className="mw-review" key={review.id}>
                            <header>
                                <Avatar name={review.author} size={34} muted={review.masked} />
                                <div>
                                    <b>{review.author}</b>
                                    <Stars value={review.stars} size={11} />
                                </div>
                                <span className="mw-muted">{review.when}</span>
                            </header>
                            <p>{review.text}</p>
                            {review.photo ? <img className="mw-review-photo" src={review.photo} alt="" /> : null}
                            {review.reply ? <p className="mw-reply"><Icon name="store" size={13} />{review.reply}</p> : null}
                            <footer>
                                <button type="button" className={ctx.state.helpful.includes(review.id) ? 'mw-mini is-on' : 'mw-mini'} onClick={() => markHelpful(review)}>
                                    مفيد {helpful ? `(${helpful})` : ''}
                                </button>
                                <button type="button" className="mw-mini" disabled={reported} onClick={() => reportReview(review)}>
                                    {reported ? 'تم الإبلاغ' : 'إبلاغ'}
                                </button>
                            </footer>
                        </article>
                    );
                })}

                <div className="mw-row-btns">
                    <Btn variant="outline" small icon="warning" onClick={() => { setPanel(panel === 'report' ? null : 'report'); setSentReport(false); }}>إبلاغ عن المحل</Btn>
                    {shop.id === ctx.state.ownerShopId ? <Btn variant="soft" small icon="store" onClick={() => ctx.go('account')}>محلك: عدّل بياناته</Btn> : null}
                </div>

                {panel === 'report' ? (
                    <Panel title={`إبلاغ عن ${shop.name}`} subtitle="البلاغ يوصل لمشرفي منطقتنا" onClose={() => setPanel(null)}>
                        {sentReport ? (
                            <div className="mw-success"><Icon name="check" size={18} /><div><b>تم استلام البلاغ</b><p>هنراجع المحل ونحدّث البيانات.</p></div></div>
                        ) : (
                            <>
                                <div className="mw-chip-row">
                                    {['المحل مغلق', 'بيانات غير صحيحة', 'عرض منتهي', 'سبب آخر'].map((item) => (
                                        <button key={item} type="button" className={reportReason === item ? 'mw-chip is-active' : 'mw-chip'} onClick={() => setReportReason(item)}>{item}</button>
                                    ))}
                                </div>
                                <Btn full onClick={once(submitShopReport)} icon="send">إرسال البلاغ</Btn>
                            </>
                        )}
                    </Panel>
                ) : null}

                {viewingPlace ? <LocationViewer point={viewingPlace} onClose={() => setViewingPlace(null)} caption="مكان المحل" /> : null}
                {viewingMenu ? <PhotoViewer url={viewingMenu} onClose={() => setViewingMenu(null)} /> : null}

                <p className="mw-note mw-fine">بيانات المحل دي اللي كتبها صاحب المحل أو حد من منطقتنا. التقييمات والآراء دي حقيقية، مكتوبة من ناس دخلوا التطبيق.</p>
            </div>
        </div>
    );
}
