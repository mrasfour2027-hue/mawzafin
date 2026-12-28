import React, { useEffect, useRef, useState } from 'react';
import { fetchTapCounts, tap, type TapSection } from './supabaseLayer';

/**
 * «عدد الظهور»: الظهور + ٢ × الضغطات.
 *
 * الظهور بيتسجل لما الكارت يبان فعلاً في الشاشة (IntersectionObserver)، مش لما الصفحة تتحمّل.
 * الأرقام بتتجاب مرة واحدة لكل قسم وبتتشارك بين كل الكروت، عشان ميبقاش فيه طلب لكل كارت.
 */

type Counts = Record<string, number>;
const cache: Record<string, { map: Counts; at: number; promise: Promise<void> | null }> = {};
const listeners: Record<string, Set<() => void>> = {};

function load(section: TapSection): void {
    const entry = cache[section] ?? (cache[section] = { map: {}, at: 0, promise: null });
    if (entry.promise) return;
    if (Date.now() - entry.at < 60_000) return;
    entry.promise = (async () => {
        const rows = await fetchTapCounts(section);
        if (rows) {
            const map: Counts = {};
            rows.forEach((row) => { map[row.target_id] = row.score; });
            entry.map = map;
            entry.at = Date.now();
            (listeners[section] ?? new Set()).forEach((fn) => fn());
        }
    })().finally(() => { entry.promise = null; });
}

export function useTapCounts(section: TapSection): Counts {
    const [, bump] = useState(0);
    useEffect(() => {
        const set = listeners[section] ?? (listeners[section] = new Set());
        const fn = () => bump((value) => value + 1);
        set.add(fn);
        load(section);
        return () => { set.delete(fn); };
    }, [section]);
    return cache[section]?.map ?? {};
}

/** الرقم الصغير اللي بيقعد جنب الاسم، وبيعرف بنفسه لما الكارت يبان في الشاشة. */
export function SeenCount({ section, kind, id, name }: {
    section: TapSection; kind: 'shop' | 'listing' | 'reg' | 'ad'; id: string; name?: string;
}) {
    const map = useTapCounts(section);
    const ref = useRef<HTMLSpanElement | null>(null);
    const counted = useRef(false);

    useEffect(() => {
        const node = ref.current;
        if (!node || counted.current) return;
        if (typeof IntersectionObserver !== 'function') {
            counted.current = true;
            tap(section, kind, id, 'view', name);
            return;
        }
        const watcher = new IntersectionObserver((entries) => {
            if (!entries.some((entry) => entry.isIntersecting)) return;
            counted.current = true;
            tap(section, kind, id, 'view', name);
            watcher.disconnect();
        }, { threshold: 0.5 });
        watcher.observe(node);
        return () => watcher.disconnect();
    }, [section, kind, id, name]);

    const value = map[id] ?? 0;
    return (
        <span ref={ref} className="mw-seen" title="عدد الظهور">
            {value.toLocaleString('ar-EG')} ظهور
        </span>
    );
}
