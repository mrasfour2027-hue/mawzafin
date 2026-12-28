/**
 * نسخة التجربة بس — إعلان «تورمالين» في الرئيسية وأول «العروض».
 *
 * الكود ده مش داخل بيلد اللايف: بيتضمن لما VITE_PREVIEW_AD=1 وقت البناء بس.
 * عشان كده مفيش أي assets مستوردة هنا — الصور والفيديو بيتنسخوا في مجلد نسخة
 * التجربة وقت التجهيز، والستايل بيتحقن من غير ما يلمس CSS التطبيق.
 *
 * الإعلان نوعين: صورة، وفيديو 1080×608 بينطق تلقائي ولف، وزرار الصوت بيبدأ مكتوب
 * عليه «مكتوم». شارة «تفاصيل العرض» بتفتح لينك جروب تليجرام برّه التطبيق
 * (نفس طريق شارة «إعلان»).
 */
import React, { useEffect, useRef, useState } from 'react';
import { waOfferLink, openExternal, openLink } from './contact';
import { AdStatsLine, useAdView } from './adViews';

export const PREVIEW_AD = import.meta.env.VITE_PREVIEW_AD === '1' || import.meta.env.VITE_AD === '1';

/** اللينك اللي وصله صاحب الشغل، بيتفتح برّه التطبيق. */
export const OFFER_LINK = 'https://t.me/+kSV7PqkfaF1iMWJk';
/** نفس لينك العرض بتاع تليجرام، بس بالـscheme: لو الـhttps مااتفتحش، ده بيفتح تليجرام نفسه. */
const TG_APP_LINK = 'tg://join?invite=kSV7PqkfaF1iMWJk';

/** ملفات الإعلان بتتنسخ جنب index.html في نسخة التجربة. */
const STILL = './ad-tourmaline.jpg';
const VIDEO = './ad-tourmaline.mp4';

const CSS = `
.pv-wrap{margin:0 0 10px}
.pv-switch{display:flex;gap:6px;margin:0 0 6px;justify-content:flex-start}
.pv-switch button{font:inherit;font-size:11px;font-weight:700;padding:4px 12px;border-radius:999px;border:1px solid #d9c79a;background:#fffaf0;color:#6b5a35}
.pv-switch button.is-on{background:#0e6f63;border-color:#0e6f63;color:#fff}
.pv-banner{position:relative;display:flex;align-items:stretch;height:176px;border-radius:16px;overflow:hidden;background:linear-gradient(120deg,#fdf6e3 0%,#f7e7c4 58%,#f0d9a8 100%);box-shadow:0 8px 20px rgba(120,86,20,.18)}
.pv-banner.is-video{display:block;height:auto;background:#fffaf0;border:2.5px solid #14110b;box-shadow:0 4px 12px rgba(0,0,0,.20)}
.pv-frame{position:relative;padding-top:56.2963%;background:#fdf8e8}
.pv-banner .pv-frame{height:180px;padding-top:0}
.pv-frame .pv-video{position:absolute;top:0;left:0;right:0;bottom:auto;width:100%;height:calc(100% - 7px);object-fit:contain}
.pv-strip{display:flex;align-items:center;gap:5px;padding:0 8px;background:linear-gradient(160deg,#fffaf0,#fbeccd)}
.pv-strip-right{display:inline-flex;align-items:center;gap:5px;margin-inline-start:auto}
.pv-strip .pv-tag{background:rgba(24,20,10,.72)}
.pv-strip .pv-dur{background:rgba(24,20,10,.72)}
.pv-shot{flex:0 0 46%;background-size:contain;background-repeat:no-repeat;background-position:50% 50%}
.pv-video{display:block;width:100%;height:100%;object-fit:contain;background:#fdf8e8;opacity:0;transition:opacity .18s ease}
.pv-video.is-ready{opacity:1}
.pv-copy{flex:1;min-width:0;padding:28px 10px 10px;display:flex;flex-direction:column;justify-content:center;gap:4px;text-align:start}
.pv-title{font-size:14px;font-weight:800;color:#2b2113;line-height:1.35}
.pv-sub{font-size:10.5px;font-style:normal;color:#6b5a35;line-height:1.4}
.pv-price{align-self:flex-start;margin-top:3px;padding:5px 11px;border-radius:999px;background:linear-gradient(140deg,#b3271b,#d8402c);color:#fff;font-size:11px;font-weight:800;box-shadow:0 5px 12px rgba(179,39,27,.28)}
.pv-code{font-size:9.5px;font-weight:700;color:#8a6a2f;line-height:1.45}
.pv-code b{font-size:11px;font-weight:800;color:#b3271b;display:inline-block;direction:ltr;unicode-bidi:isolate}
.pv-top{position:absolute;top:7px;left:8px;right:8px;z-index:4;display:flex;align-items:center;gap:6px;pointer-events:none}
.pv-top-right{display:inline-flex;align-items:center;gap:5px;margin-inline-start:auto;pointer-events:auto}
.pv-tag{font-size:10px;font-weight:700;color:#fff;padding:3px 8px;border-radius:999px;background:rgba(24,20,10,.62);border:1px solid rgba(255,255,255,.45)}
.pv-tag.is-soft{background:rgba(14,111,99,.85)}
.pv-badge{display:inline-flex;align-items:center;gap:3px;font:inherit;font-size:10px;font-weight:800;color:#fff;white-space:nowrap;padding:4px 9px;border:0;border-radius:999px;background:linear-gradient(140deg,#0e6f63,#12897a);box-shadow:0 5px 12px rgba(14,111,99,.35)}
.pv-badge svg{display:block}
.pv-dur{font-size:10px;font-weight:700;color:#fff;padding:3px 6px;border-radius:999px;background:rgba(24,20,10,.62);border:1px solid rgba(255,255,255,.35)}
.pv-sound{display:inline-flex;align-items:center;gap:4px;font:inherit;font-size:10px;font-weight:700;color:#fff;padding:3px 8px;border:0;border-radius:999px;background:rgba(24,20,10,.72);border:1px solid rgba(255,255,255,.35)}
.pv-sound svg{display:block}
.pv-prog{position:absolute;left:0;right:0;bottom:0;height:7px;background:rgba(24,20,10,.10);z-index:6}
.pv-prog i{display:block;height:100%;width:0;background:#0e6f63;transition:width .18s linear}
.pv-sound-wrap{position:absolute;left:50%;transform:translateX(-50%);bottom:9px;z-index:7;display:flex}
.pv-sound-wrap .pv-sound{background:rgba(255,255,255,.95);color:#a11d17;border:1px solid rgba(0,0,0,.12);box-shadow:0 2px 7px rgba(0,0,0,.28);font-weight:800}
.pv-wa{flex:none;width:40px;height:40px;border-radius:50%;display:grid;place-items:center;color:#fff;background:#25d366;box-shadow:0 3px 8px rgba(18,140,126,.35);text-decoration:none;-webkit-tap-highlight-color:transparent}
.pv-wa svg{width:22px;height:22px;display:block}
.pv-wa:active{transform:scale(.96)}
.pv-card{position:relative;overflow:hidden;margin:0 0 10px;background:linear-gradient(160deg,#fffaf0,#fbeccd);border:2.5px solid #14110b;border-radius:16px;box-shadow:0 4px 12px rgba(0,0,0,.20)}
.pv-card-cover{position:relative;padding-top:56.2963%;background-color:#fdf6e3;background-size:contain;background-repeat:no-repeat;background-position:50% 50%}
.pv-card-cover.is-video{padding-top:0}
.pv-card-body{padding:10px 12px 12px;display:flex;flex-direction:column;gap:4px}
.pv-card-title{font-size:13.5px;font-weight:800;color:#2b2113;line-height:1.35}
.pv-card-sub{margin:0;font-size:11px;color:#6b5a35}
.pv-note{font-size:10px;font-weight:700;color:#8a733d}
`;

let styleDone = false;
function useStyle() {
    useEffect(() => {
        if (styleDone || typeof document === 'undefined') return;
        styleDone = true;
        const tag = document.createElement('style');
        tag.id = 'pv-ad-style';
        tag.textContent = CSS;
        document.head.appendChild(tag);
    }, []);
}

type Mode = 'image' | 'video';

/** نوع الإعلان مشترك بين البانر وكارت العروض، والسويتش بيتحكم في الاتنين. */
let adMode: Mode = 'video';
const watchers = new Set<() => void>();

export function useAdMode(): [Mode, (next: Mode) => void] {
    const [mode, setMode] = useState<Mode>(adMode);
    useEffect(() => {
        const look = () => setMode(adMode);
        watchers.add(look);
        return () => { watchers.delete(look); };
    }, []);
    const change = (next: Mode) => {
        adMode = next;
        watchers.forEach((look) => look());
    };
    return [mode, change];
}

/** مدة الفيديو بتتقرا من الملف نفسه (مش رقم ثابت)، عشان تبديل الفيديو ما يحتاجش بناء. */
let adDuration = 0;
const durWatchers = new Set<(value: number) => void>();

export function useAdDuration(): number {
    const [value, setValue] = useState<number>(adDuration);
    useEffect(() => {
        durWatchers.add(setValue);
        return () => { durWatchers.delete(setValue); };
    }, []);
    return value;
}

function publishDuration(next: number) {
    if (!isFinite(next) || next <= 0) return;
    if (Math.abs(next - adDuration) < 0.05) return;
    adDuration = next;
    durWatchers.forEach((set) => set(next));
}

function fmtTime(seconds: number): string {
    if (!isFinite(seconds) || seconds <= 0) return '—';
    const total = Math.round(seconds);
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
}

function DurBadge() {
    const dur = useAdDuration();
    return <span className="pv-dur">{fmtTime(dur)}</span>;
}

/** زرار الصوت بقى في شريط الفوق، فحالته لازم تكون مشتركة مع الفيديو. */
let adVideo: HTMLVideoElement | null = null;
let adMuted = true;
const mutedWatchers = new Set<(value: boolean) => void>();

function useAdMuted(): boolean {
    const [value, setValue] = useState<boolean>(adMuted);
    useEffect(() => {
        mutedWatchers.add(setValue);
        return () => { mutedWatchers.delete(setValue); };
    }, []);
    return value;
}

function publishMuted(next: boolean) {
    if (adMuted === next) return;
    adMuted = next;
    mutedWatchers.forEach((set) => set(next));
}

/** زرار الصوت في شريط الإعلان — مش فوق الفيديو، عشان ما يغطيش السعر أو الكود. */
function SoundToggle() {
    const muted = useAdMuted();
    const toggle = () => {
        const node = adVideo;
        if (!node) return;
        const next = !node.muted;
        node.muted = next;
        publishMuted(next);
        if (!next) void node.play().catch(() => undefined);
    };
    return (
        <button type="button" className="pv-sound" aria-label={muted ? 'شغّل الصوت' : 'اكتم الصوت'}
            onClick={(event) => { event.stopPropagation(); toggle(); }}>
            <svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true">
                <path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor" />
                {muted
                    ? <path d="M16 9l5 6M21 9l-5 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                    : <path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8 8 0 0 1 0 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />}
            </svg>
            <span>{muted ? 'مكتوم' : 'صوت'}</span>
        </button>
    );
}

function OfferBadge() {
    return (
        <button type="button" className="pv-badge"
            onClick={(event) => { event.stopPropagation(); void openLink(OFFER_LINK, [TG_APP_LINK]); }}>
            تفاصيل العرض
            <svg viewBox="0 0 24 24" width="11" height="11" aria-hidden="true">
                <path d="M7 17 17 7M9 7h8v8" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
        </button>
    );
}

/** كود العرض اللي على الإعلان — هو نفسه اللي بيروح في رسالة الواتساب. */
const AD_CODE = '0027';

/** أيقونة واتساب في شريط الإعلان — لنك عادي زي لينكات الخرايط اللي بتفتح برّه. */
function WaIcon({ code = AD_CODE }: { code?: string }) {
    // Same shape as the map and shop links that already open outside the app:
    // a plain anchor, no JS, no bridge, no window.open. The WebView navigation
    // goes to shouldOverrideUrlLoading → openExternally → the phone's browser.
    return (
        <a className="pv-wa" href={waOfferLink(code)} aria-label="كلّمنا على واتساب">
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path fill="currentColor" d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.05-.52-.099-.148-.669-1.611-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.29.173-1.414-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z" />
            </svg>
        </a>
    );
}

/** فيديو الإعلان + زرار الصوت اللي بيبدأ مكتوم. */
function AdVideo() {
    const box = useRef<HTMLVideoElement | null>(null);
    const [painted, setPainted] = useState(false);
    const [progress, setProgress] = useState(0);

    useEffect(() => {
        const node = box.current;
        if (!node) return;
        node.muted = true;
        adVideo = node;
        publishMuted(true);
        const mark = () => setPainted(true);
        const withFrame = node as unknown as { requestVideoFrameCallback?: (cb: () => void) => number };
        if (typeof withFrame.requestVideoFrameCallback === 'function') {
            withFrame.requestVideoFrameCallback(mark);
        }
        const guard = window.setTimeout(mark, 1200);
        void node.play().catch(() => undefined);
        // احتياطي للـloop: بعض متصفحات أندرويد بتوقف عند آخر فريم ومش بترجع.
        const restart = () => {
            try { node.currentTime = 0; } catch { /* ignore */ }
            void node.play().catch(() => undefined);
        };
        node.addEventListener('ended', restart);
        let lastTime = -1;
        let stalls = 0;
        const watch = window.setInterval(() => {
            const dur = node.duration;
            if (!dur || !isFinite(dur)) return;
            if (node.currentTime >= dur - 0.06 && Math.abs(node.currentTime - lastTime) < 0.001) {
                stalls += 1;
                if (stalls >= 2) { stalls = 0; restart(); }
            } else {
                stalls = 0;
            }
            lastTime = node.currentTime;
        }, 400);
        const onVisible = () => {
            if (document.visibilityState === 'visible' && node.paused) void node.play().catch(() => undefined);
        };
        document.addEventListener('visibilitychange', onVisible);
        const onMeta = () => { if (isFinite(node.duration) && node.duration > 0) publishDuration(node.duration); };
        node.addEventListener('loadedmetadata', onMeta);
        node.addEventListener('durationchange', onMeta);
        if (isFinite(node.duration) && node.duration > 0) publishDuration(node.duration);
        return () => {
            if (adVideo === node) adVideo = null;
            window.clearTimeout(guard);
            window.clearInterval(watch);
            node.removeEventListener('ended', restart);
            node.removeEventListener('loadedmetadata', onMeta);
            node.removeEventListener('durationchange', onMeta);
            document.removeEventListener('visibilitychange', onVisible);
        };
    }, []);

    return (
        <>
            <video ref={box} className={painted ? 'pv-video is-ready' : 'pv-video'} src={VIDEO}
                autoPlay muted loop playsInline preload="auto"
                onPlaying={() => setPainted(true)}
                onLoadedMetadata={(event) => publishDuration(event.currentTarget.duration)}
                onDurationChange={(event) => publishDuration(event.currentTarget.duration)}
                onTimeUpdate={(event) => {
                    const node = event.currentTarget;
                    if (isFinite(node.duration) && node.duration > 0) setProgress(node.currentTime / node.duration);
                }}
                onCanPlay={() => { setPainted(true); void box.current?.play().catch(() => undefined); }} />
            <div className="pv-prog" aria-hidden="true"><i style={{ width: `${Math.round(progress * 100)}%` }} /></div>
        </>
    );
}

function Tags({ video }: { video: boolean }) {
    return (
        <div className="pv-top">
            <span className="pv-tag">إعلان</span>
            {video ? <span className="pv-tag is-soft">فيديو</span> : null}
            <span className="pv-top-right">
                <OfferBadge />
                {video ? <DurBadge /> : null}
            </span>
        </div>
    );
}

function Copy() {
    return (
        <div className="pv-copy pv-card-body">
            <b className="pv-title">تورمالين — مجموعة العناية بالشعر</b>
            <em className="pv-sub">شامبو وبلسم وسيروم وكريم بزبدة الشيا الطبيعية</em>
            <span className="pv-price">السعر 320 جنيه</span>
            <span className="pv-code">استفيدي من الخصم بكود <b>#0027</b></span>
        </div>
    );
}

function AdSwitch() {
    const [mode, setMode] = useAdMode();
    return (
        <div className="pv-switch" role="group" aria-label="شكل الإعلان">
            <button type="button" className={mode === 'image' ? 'is-on' : ''} onClick={() => setMode('image')}>صورة</button>
            <button type="button" className={mode === 'video' ? 'is-on' : ''} onClick={() => setMode('video')}>فيديو</button>
        </div>
    );
}

/** سويتش «صورة / فيديو» لوحده، لشاشة العروض. */
export function PreviewAdSwitch() {
    useStyle();
    return <AdSwitch />;
}

/** بانر الرئيسية في مكان «ضع إعلانك هنا». */
export function PreviewAdBanner() {
    useStyle();
    const [mode] = useAdMode();
    const view = useAdView('home');
    return (
        <section className="pv-wrap" aria-label="إعلان تورمالين" ref={view}>
            <AdSwitch />
            {mode === 'video' ? (
                <div className="pv-banner is-video">
                    <div className="pv-strip">
                        <span className="pv-tag">إعلان</span>
                        <span className="pv-tag is-soft">فيديو</span>
                        <span className="pv-strip-right"><DurBadge /><OfferBadge /><WaIcon /></span>
                    </div>
                    <div className="pv-frame"><AdVideo /><span className="pv-sound-wrap"><SoundToggle /></span></div>
                </div>
            ) : (
                <div className="pv-banner is-video">
                    <div className="pv-card-cover" style={{ backgroundImage: `url(${STILL})` }}>
                        <Tags video={false} />
                    </div>
                    <Copy />
                </div>
            )}
            <AdStatsLine kind="home" />
        </section>
    );
}

/** كارت الإعلان، أول قايمة «العروض». */
export function PreviewAdCard() {
    useStyle();
    const [mode] = useAdMode();
    const view = useAdView('offers');
    return (
        <article className="pv-card" ref={view}>
            {mode === 'video' ? (
                <div className="pv-card-cover is-video">
                    <div className="pv-strip">
                        <span className="pv-tag">إعلان</span>
                        <span className="pv-tag is-soft">فيديو</span>
                        <span className="pv-strip-right"><DurBadge /><OfferBadge /><WaIcon /></span>
                    </div>
                    <div className="pv-frame"><AdVideo /><span className="pv-sound-wrap"><SoundToggle /></span></div>
                </div>
            ) : (
                <div className="pv-card-cover" style={{ backgroundImage: `url(${STILL})` }}>
                    <Tags video={false} />
                </div>
            )}
            <div className="pv-card-body">
                <b className="pv-card-title">تورمالين — مجموعة العناية بالشعر</b>
                <p className="pv-card-sub">شامبو وبلسم وسيروم وكريم بزبدة الشيا الطبيعية</p>
                <span className="pv-note">إعلان مدفوع — مش عرض محل</span>
                {mode === 'image' ? (
                    <>
                        <span className="pv-price">السعر 320 جنيه</span>
                        <span className="pv-code">استفيدي من الخصم بكود <b>#0027</b></span>
                    </>
                ) : null}
            </div>
            <AdStatsLine kind="offers" />
        </article>
    );
}
