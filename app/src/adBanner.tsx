import React, { useEffect, useRef, useState } from 'react';
import { Icon } from './icons';
import { CONTACT, WHATSAPP_APP_LINK, openExternal, openLink, telegramLink } from './contact';
import { AdStatsLine, useAdViewOn } from './adViews';
import type { AdSlot } from './supabaseLayer';
import { tap } from './supabaseLayer';

/**
 * إعلان الرئيسية.
 *
 * When the owner has uploaded nothing, the banner runs its own motion design: the words rise in
 * every six seconds, a light sheen crosses it, the gold tile pulses with two sound rings and the
 * purple gradient drifts. All of it is CSS on top of the same markup, so there is no video file,
 * no library and nothing to download.
 *
 * The motion stops when the banner is off screen (IntersectionObserver) and never runs at all for
 * someone who asked their phone for less motion (prefers-reduced-motion). An uploaded picture or
 * video replaces the whole thing, and then nothing animates but the video itself.
 */
export function AdBanner({ ad }: { ad: AdSlot }) {
    const box = useRef<HTMLDivElement | null>(null);
    useAdViewOn(box as unknown as React.RefObject<HTMLElement | null>, 'home', ad.adId);
    const track = useRef<HTMLSpanElement | null>(null);
    const words = useRef<HTMLSpanElement | null>(null);
    const [travel, setTravel] = useState(0);
    const [live, setLive] = useState(false);
    // سطر المشاهدات بيتعرض بس لما يكون فيه إعلان فعلي، مش على البانر الفاضي
    const active = hasActiveAd(ad);

    /**
     * How far the words can slide: the room left once they sit flush against one side, so the
     * loop passes the middle of the banner and both lines stay whole at the ends.
     */
    useEffect(() => {
        if (ad.media) return;
        const fit = () => {
            const lane = track.current;
            const text = words.current;
            if (!lane || !text) return;
            setTravel(Math.max(0, Math.round(lane.clientWidth - text.offsetWidth)));
        };
        fit();
        window.addEventListener('resize', fit);
        return () => window.removeEventListener('resize', fit);
    }, [ad.media, ad.title, ad.subtitle]);

    useEffect(() => {
        const node = box.current;
        if (!node || ad.media) { setLive(false); return; }
        if (typeof IntersectionObserver !== 'function') { setLive(true); return; }
        const watcher = new IntersectionObserver((entries) => {
            const seen = entries.some((entry) => entry.isIntersecting);
            setLive(seen);
        }, { threshold: 0.15 });
        watcher.observe(node);
        return () => watcher.disconnect();
    }, [ad.media]);

    if (ad.media && ad.mediaKind === 'video') {
        return (
            <>
                <div className="mw-ad-banner has-media" ref={box} role="button" tabIndex={0}
                    onClick={() => tap('ad', 'ad', 'home-ad', 'open', ad.title)}>
                    <video src={ad.media} autoPlay muted loop playsInline preload="metadata" />
                    <AdTag />
                </div>
                {active ? <AdStatsLine kind="home" adId={ad.adId} /> : null}
            </>
        );
    }

    if (ad.media) {
        return (
            <>
                <div className="mw-ad-banner has-media" ref={box}>
                    <img src={ad.media} alt={ad.title} />
                    <AdTag />
                </div>
                {active ? <AdStatsLine kind="home" adId={ad.adId} /> : null}
            </>
        );
    }

    return (
        <>
        <div className={live ? 'mw-ad-banner is-live' : 'mw-ad-banner'} ref={box}
            role="button" tabIndex={0} onClick={() => tap('ad', 'ad', 'home-ad', 'open', ad.title)}
            style={{ '--mw-ad-travel': `${travel}px` } as React.CSSProperties}>
            <div className="mw-ad-bg" />
            <div className="mw-ad-blob is-one" />
            <div className="mw-ad-blob is-two" />
            <div className="mw-ad-sheen" />
            <AdTag />
            <div className="mw-ad-wrap">
                <span className="mw-ad-tilewrap">
                    <span className="mw-ad-wave" />
                    <span className="mw-ad-wave is-two" />
                    <span className="mw-ad-tile"><Icon name="megaphone" size={20} /></span>
                </span>
                <span className="mw-ad-drift" ref={track}>
                    <span className="mw-ad-text" ref={words}>
                        <b>{ad.title}</b>
                        {ad.subtitle ? <em>{ad.subtitle}</em> : null}
                    </span>
                </span>
            </div>
        </div>
        {active ? <AdStatsLine kind="home" adId={ad.adId} /> : null}
        </>
    );
}

/**
 * إعلان فعلي = فيه صورة/فيديو مرفوع، أو العنوان/السطر اتغيروا عن النص الافتراضي بتاع المكان الفاضي.
 * لما الإعلان يكون فاضي (زي ما بييجي من السيرفر) مفيش سطر مشاهدات خالص.
 */
const AD_PLACEHOLDER_TITLE = 'ضع إعلانك هنا';
const AD_PLACEHOLDER_SUBTITLE = 'مكانك فوق في الرئيسية، وكل الناس بتشوفه';
function hasActiveAd(ad: AdSlot): boolean {
    if (ad.media) return true;
    const title = (ad.title || '').trim();
    const subtitle = (ad.subtitle || '').trim();
    return (title !== '' && title !== AD_PLACEHOLDER_TITLE)
        || (subtitle !== '' && subtitle !== AD_PLACEHOLDER_SUBTITLE);
}

/**
 * «كلّمنا على تليجرام»: the way to the owner for anyone who wants an ad of his own up here.
 * It is the same group link «حسابي» uses, and it is why the banner itself can stay still.
 */
function AdTag() {
    return (
        <div className="mw-ad-tags">
            <button type="button" className="mw-ad-tag" aria-label="كلّمنا على تليجرام"
                onClick={(event) => { event.stopPropagation(); tap('ad', 'ad', 'home-ad', 'contact'); void openLink(telegramLink(), ['tg://resolve?domain=MrAhhmed']); }}>
                <Icon name="send" size={11} />
                كلّمنا على تليجرام
            </button>
            <a className="mw-ad-wa" aria-label="كلّمنا على واتساب" data-native-link="1" href={CONTACT.groupShare}
                target="_blank" rel="noopener noreferrer"
                onClick={(event) => { event.preventDefault(); event.stopPropagation(); tap('ad', 'ad', 'home-ad', 'contact'); void openExternal(CONTACT.groupShare, [WHATSAPP_APP_LINK]); }}>
                <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                    <path fill="currentColor" d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.05-.52-.099-.148-.669-1.611-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.29.173-1.414-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z" />
                </svg>
            </a>
        </div>
    );
}
