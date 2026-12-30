import React, { useEffect, useRef, useState } from 'react';
import { runtime, adView, fetchAdStats, type AdStats } from './supabaseLayer';

/**
 * عدّاد مشاهدة الإعلان.
 *
 * The view is only real when the ad is actually on the screen: half of it visible for two seconds.
 * One view per person per day per ad, kept by the server too, and the owner's own visits never count.
 */
export function useAdViewOn(ref: React.RefObject<HTMLElement | null>, kind: 'home' | 'offers', adKey?: string | null) {
    useEffect(() => {
        const node = ref.current;
        if (!node || typeof IntersectionObserver !== 'function') return;
        let timer: number | null = null;
        let sent = false;
        const stop = () => { if (timer !== null) { window.clearTimeout(timer); timer = null; } };
        const watcher = new IntersectionObserver((entries) => {
            const seen = entries.some((entry) => entry.isIntersecting && entry.intersectionRatio >= 0.5);
            if (!seen) { stop(); return; }
            if (sent || timer !== null) return;
            timer = window.setTimeout(() => {
                timer = null;
                if (sent) return;
                sent = true;
                const day = new Date().toISOString().slice(0, 10);
                // مفتاح لكل إعلان على حدة: لو الإعلان اتغير، نفس الشخص يقدر يتحسب للإعلان الجديد
                const key = `mawzafin.adview.${kind}.${adKey || 'none'}.${day}`;
                try {
                    if (window.localStorage.getItem(key)) return;
                    window.localStorage.setItem(key, '1');
                } catch {
                    /* private mode: the server still keeps one row a day */
                }
                void adView(kind);
            }, 2000);
        }, { threshold: [0, 0.5, 1] });
        watcher.observe(node);
        return () => { stop(); watcher.disconnect(); };
    }, [kind, ref, adKey]);
}

/** Same thing for a banner that owns its own element: hand it the ref, get the counting for free. */
export function useAdView(kind: 'home' | 'offers', adKey?: string | null) {
    const box = useRef<HTMLElement | null>(null);
    useAdViewOn(box, kind, adKey);
    return box;
}

/** The owner's line under the ad. Nothing renders for anyone else: the server sends them no numbers. */
export function AdStatsLine({ kind, adId }: { kind: 'home' | 'offers'; adId?: string | null }) {
    const [stats, setStats] = useState<AdStats | null>(null);
    useEffect(() => {
        let alive = true;
        // نبدأ من غير أرقام قديمة لحد ما نقرأ أرقام الإعلان الحالي
        setStats(null);
        const load = () => { void fetchAdStats().then((next) => {
            if (!alive || !next) return;
            if (adId && next.adId && next.adId !== adId) return;
            setStats(next);
        }).catch(() => undefined); };
        load();
        const again = window.setTimeout(load, 2500);
        const onVisible = () => { if (document.visibilityState === 'visible') load(); };
        document.addEventListener('visibilitychange', onVisible);
        return () => { alive = false; window.clearTimeout(again); document.removeEventListener('visibilitychange', onVisible); };
    }, [kind, adId, runtime.viewArea]);
    if (!stats) return null;
    const views = kind === 'offers' ? stats.offersViews : stats.homeViews;
    const people = stats.people;
    return (
        <div className="ad-stats" dir="rtl">
            {people > 0
                ? <span>شافه <b>{people}</b> شخص · <b>{views}</b> مشاهدة</span>
                : <span>لسه محدش شاف الإعلان</span>}
        </div>
    );
}
