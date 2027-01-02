/**
 * مواقيت الصلاة في التطبيق — بتتحسب على الجهاز نفسه (من غير نت) بمواقيت مدينة المستخدم،
 * والافتراضي الإسكندرية. الحساب بطريقة الهيئة المصرية العامة للمساحة (زي ما بيستعملها
 * أغلب المصريين): الفجر 19.5°، العشاء 17.5°، العصر قياسي (ظل 1).
 */
import { CalculationMethod, Coordinates, PrayerTimes, SunnahTimes } from 'adhan';

/** المدن اللي التطبيق شغال فيها دلوقتي، وإحداثياتها. الافتراضي الإسكندرية. */
const CITIES: { match: RegExp; lat: number; lng: number }[] = [
    { match: /إسكندر|اسكندر|alex/i, lat: 31.2001, lng: 29.9187 },
    { match: /قاهر|cairo/i, lat: 30.0444, lng: 31.2357 },
    { match: /جيز|giza/i, lat: 30.0131, lng: 31.2089 },
];

export const PRAYER_CITY = 'الإسكندرية';

function coordsFor(city?: string): Coordinates {
    const found = city ? CITIES.find((item) => item.match.test(city)) : undefined;
    const lat = found ? found.lat : CITIES[0].lat;
    const lng = found ? found.lng : CITIES[0].lng;
    return new Coordinates(lat, lng);
}

export type NextPrayer = {
    /** اسم الصلاة الجاية: الفجر / الظهر / العصر / المغرب / العشاء */
    name: string;
    /** وقتها كـ Date (لحظة مطلقة) */
    at: Date;
    /** اسم الصلاة اللي فاتت والوقت اللي فات */
    prevName: string;
    prevAt: Date;
    /** الوقت الباقي بالميلي ثانية */
    leftMs: number;
};

const ORDER: { key: 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha'; name: string }[] = [
    { key: 'fajr', name: 'الفجر' },
    { key: 'dhuhr', name: 'الظهر' },
    { key: 'asr', name: 'العصر' },
    { key: 'maghrib', name: 'المغرب' },
    { key: 'isha', name: 'العشاء' },
];

/** يوم القاهرة اللي إحنا فيه دلوقتي، كـ Date الساعة ١٢ ظهرًا بتوقيت الجهاز (adhan بيقرا تاريخه المحلي). */
function cairoDay(now: Date, offsetDays = 0): Date {
    const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit',
    }).format(now);
    const [year, month, day] = parts.split('-').map(Number);
    return new Date(year, month - 1, day + offsetDays, 12, 0, 0);
}

/** مواقيت يوم معيّن لمدينة المستخدم. adhan بيرجّع لحظات مطلقة، فمش بتتأثر بتوقيت الجهاز. */
function timesFor(day: Date, city?: string): PrayerTimes {
    return new PrayerTimes(coordsFor(city), day, CalculationMethod.Egyptian());
}

/** الصلاة الجاية من دلوقتي، ومعاها اللي فاتت والوقت الباقي. */
export function nextPrayer(now: Date, city?: string): NextPrayer {
    const today = timesFor(cairoDay(now), city);
    const list: { name: string; at: Date }[] = ORDER.map((item) => ({ name: item.name, at: today[item.key] }));
    const tomorrow = timesFor(cairoDay(now, 1), city);
    list.push({ name: 'الفجر', at: tomorrow.fajr });

    let index = list.findIndex((item) => item.at.getTime() > now.getTime());
    if (index < 0) index = list.length - 1;
    const next = list[index];
    const prev = index === 0
        ? { name: 'العشاء', at: timesFor(cairoDay(now, -1), city).isha }
        : list[index - 1];
    return {
        name: next.name,
        at: next.at,
        prevName: prev.name,
        prevAt: prev.at,
        leftMs: Math.max(0, next.at.getTime() - now.getTime()),
    };
}

/** الوقت بأرقام لاتينية زي باقي التطبيق: «2:51 م» بتوقيت القاهرة (بيتعامل مع التوقيت الصيفي لوحده). */
export function prayerClock(date: Date): string {
    const raw = date.toLocaleTimeString('en-US', { timeZone: 'Africa/Cairo', hour: 'numeric', minute: '2-digit' });
    return raw.replace(/\s*PM$/i, ' م').replace(/\s*AM$/i, ' ص');
}

/** الوقت الباقي بصيغة قصيرة: «باقي ٢ س ١٥ د» أو «باقي ٤٠ د» أو «باقي ٣ د». */
export function leftLabel(ms: number): string {
    const totalMinutes = Math.max(0, Math.round(ms / 60000));
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    const num = (value: number) => value.toLocaleString('ar-EG');
    if (hours > 0) return minutes > 0 ? `باقي ${num(hours)} س ${num(minutes)} د` : `باقي ${num(hours)} س`;
    return `باقي ${num(minutes)} د`;
}

/** العدّاد التنازلي بأرقام لاتينية وبيعدّ بالثانية: «2:35:10» أو «35:10» لو أقل من ساعة. */
export function leftClock(ms: number): string {
    const total = Math.max(0, Math.floor(ms / 1000));
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const seconds = total % 60;
    const pad = (value: number) => String(value).padStart(2, '0');
    return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`;
}

/** كل مواقيت النهاردة (للعرض التفصيلي لو احتجناه بعدين). */
export function todayTimes(now: Date, city?: string) {
    const times = timesFor(now, city);
    const sunnah = new SunnahTimes(times);
    return {
        الفجر: times.fajr,
        الشروق: times.sunrise,
        الظهر: times.dhuhr,
        العصر: times.asr,
        المغرب: times.maghrib,
        العشاء: times.isha,
        منتصف_الليل: sunnah.middleOfTheNight,
    };
}
