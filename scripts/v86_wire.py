import io
import os

ROOT = os.environ.get('V86_ROOT', '')


def load(rel):
    return io.open(os.path.join(ROOT, rel), encoding='utf-8').read()


def save(rel, text):
    io.open(os.path.join(ROOT, rel), 'w', encoding='utf-8').write(text)


def sub(src, old, new, label):
    if new in src:
        return src
    assert old in src, 'missing: ' + label
    return src.replace(old, new, 1)


# ---------- supabaseLayer.ts ----------
path = 'app/src/supabaseLayer.ts'
src = load(path)

src = sub(src,
    "export type AdSlot = { title: string; subtitle: string; mediaKind: 'image' | 'video' | null; media: string | null };",
    "export type AdSlot = { title: string; subtitle: string; mediaKind: 'image' | 'video' | null; media: string | null; adId: string | null };",
    'AdSlot type')

src = sub(src,
    """function readAd(data: { title?: string; subtitle?: string; media?: string | null; media_kind?: string | null }): AdSlot {
    return {
        title: (data.title || '').trim() || 'ضع إعلانك هنا',
        subtitle: (data.subtitle || '').trim(),
        mediaKind: data.media_kind === 'video' ? 'video' : data.media_kind === 'image' ? 'image' : null,
        media: data.media || null,
    };
}""",
    """function readAd(data: { title?: string; subtitle?: string; media?: string | null; media_kind?: string | null; ad_id?: string | null }): AdSlot {
    return {
        title: (data.title || '').trim() || 'ضع إعلانك هنا',
        subtitle: (data.subtitle || '').trim(),
        mediaKind: data.media_kind === 'video' ? 'video' : data.media_kind === 'image' ? 'image' : null,
        media: data.media || null,
        adId: typeof data.ad_id === 'string' && data.ad_id.trim() ? data.ad_id.trim() : null,
    };
}""",
    'readAd')

src = sub(src,
    """    const data = await response.json() as { title?: string; subtitle?: string; media?: string | null; media_kind?: string | null } | null;
    if (!data) return null;
    return readAd(data);""",
    """    const data = await response.json() as { title?: string; subtitle?: string; media?: string | null; media_kind?: string | null; ad_id?: string | null } | null;
    if (!data) return null;
    return readAd(data);""",
    'fetchAd type')

src = sub(src,
    "export type AdStats = { people: number; views: number; todayPeople: number; todayViews: number; homeViews: number; offersViews: number };",
    "export type AdStats = { people: number; views: number; todayPeople: number; todayViews: number; homeViews: number; offersViews: number; adId: string | null };",
    'AdStats type')

src = sub(src,
    """        const data = await response.json() as { people?: number; views?: number; today_people?: number; today_views?: number; home_views?: number; offers_views?: number } | null;
        if (!data || typeof data.views !== 'number') return null;
        return {
            people: Number(data.people) || 0, views: Number(data.views) || 0,
            todayPeople: Number(data.today_people) || 0, todayViews: Number(data.today_views) || 0,
            homeViews: Number(data.home_views) || 0, offersViews: Number(data.offers_views) || 0,
        };""",
    """        const data = await response.json() as { people?: number; views?: number; today_people?: number; today_views?: number; home_views?: number; offers_views?: number; ad_id?: string | null } | null;
        if (!data || typeof data.views !== 'number') return null;
        return {
            people: Number(data.people) || 0, views: Number(data.views) || 0,
            todayPeople: Number(data.today_people) || 0, todayViews: Number(data.today_views) || 0,
            homeViews: Number(data.home_views) || 0, offersViews: Number(data.offers_views) || 0,
            adId: typeof data.ad_id === 'string' ? data.ad_id : null,
        };""",
    'fetchAdStats')

src = sub(src,
    """    const saved = await response.json() as { title?: string; subtitle?: string; media?: string | null; media_kind?: string | null } | null;
    if (!saved) throw new Error('ad save -> empty');
    return readAd(saved);""",
    """    const saved = await response.json() as { title?: string; subtitle?: string; media?: string | null; media_kind?: string | null; ad_id?: string | null } | null;
    if (!saved) throw new Error('ad save -> empty');
    return readAd(saved);""",
    'saveAd type')

save(path, src)

# ---------- adViews.tsx ----------
path = 'app/src/adViews.tsx'
src = load(path)

old_views = """import React, { useEffect, useRef, useState } from 'react';
import { adView, fetchAdStats, type AdStats } from './supabaseLayer';"""
new_views = """import React, { useEffect, useRef, useState } from 'react';
import { runtime, adView, fetchAdStats, type AdStats } from './supabaseLayer';"""
src = sub(src, old_views, new_views, 'adViews import')

old_hook = """export function useAdViewOn(ref: React.RefObject<HTMLElement | null>, kind: 'home' | 'offers') {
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
}"""
new_hook = """export function useAdViewOn(ref: React.RefObject<HTMLElement | null>, kind: 'home' | 'offers', adKey?: string | null) {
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
}"""
src = sub(src, old_hook, new_hook, 'useAdViewOn')

old_stats = """export function AdStatsLine({ kind }: { kind: 'home' | 'offers' }) {
    const [stats, setStats] = useState<AdStats | null>(null);
    useEffect(() => {
        let alive = true;
        const load = () => { void fetchAdStats().then((next) => { if (alive && next) setStats(next); }); };
        load();
        const again = window.setTimeout(load, 2500);
        return () => { alive = false; window.clearTimeout(again); };
    }, []);"""
new_stats = """export function AdStatsLine({ kind, adId }: { kind: 'home' | 'offers'; adId?: string | null }) {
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
    }, [kind, adId, runtime.viewArea]);"""
src = sub(src, old_stats, new_stats, 'AdStatsLine')

save(path, src)

# ---------- adBanner.tsx ----------
path = 'app/src/adBanner.tsx'
src = load(path)
src = sub(src,
    "    useAdViewOn(box as unknown as React.RefObject<HTMLElement | null>, 'home');",
    "    useAdViewOn(box as unknown as React.RefObject<HTMLElement | null>, 'home', ad.adId);",
    'adBanner hook')
src = src.replace('<AdStatsLine kind="home" />', '<AdStatsLine kind="home" adId={ad.adId} />')
save(path, src)

# ---------- home.tsx ----------
path = 'app/src/home.tsx'
src = load(path)
old_home = """    useEffect(() => {
        let alive = true;
        void fetchAd().then((next) => { if (alive) setAd(next); }).catch(() => undefined);
        return () => { alive = false; };
    }, [runtime.viewArea]);"""
new_home = """    useEffect(() => {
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
    }, [runtime.viewArea]);"""
src = sub(src, old_home, new_home, 'home ad effect')
save(path, src)

print('v86 wire ok')
