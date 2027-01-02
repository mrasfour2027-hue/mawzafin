import React, { useEffect, useState } from 'react';
import { Icon } from './icons';
import { leftClock, leftLabel, nextPrayer, PRAYER_CITY, prayerClock, type NextPrayer } from './prayer';
import './prayer.css';

/** بيتحدّث لوحده كل ثانية، فالعدّاد بينقص قدام المستخدم.، فالصلاة الجاية والوقت الباقي بيتغيّروا من غير ما حد يعمل حاجة. */
function useNextPrayer(): NextPrayer | null {
    const [value, setValue] = useState<NextPrayer | null>(null);
    useEffect(() => {
        const tick = () => {
            try {
                setValue(nextPrayer(new Date(), PRAYER_CITY));
            } catch {
                setValue(null);
            }
        };
        tick();
        const timer = window.setInterval(tick, 1000);
        return () => window.clearInterval(timer);
    }, []);
    return value;
}

/** الخانة الصغيرة اللي جوه شريط «خدمات الجيران». */
export function NextPrayerChip() {
    const next = useNextPrayer();
    if (!next) return null;
    return (
        <div className="mw-prayer-chip" aria-label={`الصلاة الجاية ${next.name}`}>
            <span className="mw-prayer-chip-ic" aria-hidden="true"><Icon name="moon" size={13} /></span>
            <span className="mw-prayer-chip-tx">
                <b>{next.name}</b>
                <em>{prayerClock(next.at)}</em>
            </span>
            <span className="mw-prayer-chip-left">{leftLabel(next.leftMs)}</span>
        </div>
    );
}

/** كارت مستقل جنب شريط «خدمات الجيران»: اسم الصلاة، وقتها، والعدّاد جنب الوقت. */
export function NextPrayerCard() {
    const next = useNextPrayer();
    if (!next) return null;
    return (
        <div className="mw-prayer-card" aria-label={`الصلاة الجاية ${next.name} ${prayerClock(next.at)}`}>
            <span className="mw-prayer-card-top">
                <Icon name="moon" size={9} />
                <span>الصلاة الجاية</span>
            </span>
            <b className="mw-prayer-card-name">{next.name}</b>
            <span className="mw-prayer-card-line">
                <span className="mw-prayer-card-at">{prayerClock(next.at)}</span>
                <span className="mw-prayer-card-left" dir="ltr">{leftClock(next.leftMs)}</span>
            </span>
        </div>
    );
}
