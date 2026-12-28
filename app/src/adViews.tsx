import React, { useEffect, useRef, useState } from 'react';
import { adView, fetchAdStats, type AdStats } from './supabaseLayer';

/**
 * عدّاد مشاهدة الإعلان.
 *
 * The view is only real when the ad is actually on the screen: half of it visible for two seconds.
 * One view per person per day per ad, kept by the server too, and the owner's own visits never count.
 */
export function useAdViewOn(ref: React.RefObject<HTMLElement | null>, kind: 'home' | 'offers') {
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
                const key = `mawzafin.adview.${kind}.${day}`;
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
    }, [kind, ref]);
}

/** Same thing for a banner that owns its own element: hand it the ref, get the counting for free. */
export function useAdView(kind: 'home' | 'offers') {
    const box = useRef<HTMLElement | null>(null);
    useAdViewOn(box, kind);
    return box;
}

/** The owner's line under the ad. Nothing renders for anyone else: the server sends them no numbers. */
export function AdStatsLine({ kind }: { kind: 'home' | 'offers' }) {
    const [stats, setStats] = useState<AdStats | null>(null);
    useEffect(() => {
        let alive = true;
        const load = () => { void fetchAdStats().then((next) => { if (alive && next) setStats(next); }); };
        load();
        const again = window.setTimeout(load, 2500);
        return () => { alive = false; window.clearTimeout(again); };
    }, []);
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
