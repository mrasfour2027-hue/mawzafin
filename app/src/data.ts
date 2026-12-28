import type { IconName } from './icons';
import supermarketPhoto from './photos/supermarket.jpg';
import bakeryPhoto from './photos/bakery.jpg';
import pharmacyPhoto from './photos/pharmacy.jpg';
import producePhoto from './photos/produce.jpg';
import cafePhoto from './photos/cafe.jpg';
import laundryPhoto from './photos/laundry.jpg';
import clothesPhoto from './photos/clothes.jpg';
import sweetsPhoto from './photos/sweets.jpg';
import streetPhoto from './photos/street.jpg';
import detergentPhoto from './photos/detergent.jpg';
import detergentPhoto2 from './photos/detergent2.jpg';
import gamesPhoto from './photos/games.jpg';
import gamesPhoto2 from './photos/games2.jpg';
import fruitsPhoto from './photos/fruits.jpg';
import fruitsPhoto2 from './photos/fruits2.jpg';

export const photos = { supermarketPhoto, bakeryPhoto, pharmacyPhoto, producePhoto, cafePhoto, laundryPhoto, clothesPhoto, sweetsPhoto, streetPhoto, detergentPhoto, detergentPhoto2, gamesPhoto, gamesPhoto2, fruitsPhoto, fruitsPhoto2 };

export type OfferKind = 'today' | 'special';

export type Offer = { id: string; title: string; kind: OfferKind; terms: string };

export type ShopPhoto = { id: string; kind: 'cover' | 'menu'; url: string; thumb: string; width: number; height: number };

export type Shop = {
    id: string;
    name: string;
    categoryId: string;
    photo: string;
    open: boolean;
    statusLabel: string;
    hours: string;
    closesAt: string;
    offer: Offer | null;
    breakdown: number[];
    quote: string;
    quoteBy: string;
    address: string;
    place?: { lat: number; lon: number };
    phone: string;
    about: string;
    verified: boolean;
    photos?: ShopPhoto[];
    /** true only for the shop this device's person created */
    mine?: boolean;
    addedByMe?: boolean;
    pending?: boolean;
};

/**
 * The big photo at the top of a shop: the cover the owner uploaded, else the first menu
 * photo he uploaded, else nothing so the app's own illustration stays.
 * A real picture of the shop beats a drawing of a street, even without a cover.
 */
export function shopCover(shop: Shop): { full: string; thumb: string } | null {
    const photos = shop.photos ?? [];
    const cover = photos.find((photo) => photo.kind === 'cover');
    if (cover) return { full: cover.url, thumb: cover.thumb };
    const firstMenu = photos.find((photo) => photo.kind === 'menu');
    return firstMenu ? { full: firstMenu.url, thumb: firstMenu.thumb } : null;
}

export function shopMenu(shop: Shop): ShopPhoto[] {
    return (shop.photos ?? []).filter((photo) => photo.kind === 'menu');
}

export type Review = {
    id: string;
    shopId: string;
    author: string;
    masked: boolean;
    stars: number;
    text: string;
    when: string;
    reply?: string;
    helpful: number;
    /** this person pressed «مفيد» on it */
    helpfulMine?: boolean;
    photo?: string;
    mine?: boolean;
};

export type Sender = { name: string; joined: string; /** صاحب التطبيق بس: عشان يفتح صفحة الشخص من الاسم */ id?: string };

export type ChatMessage = { id: string; author: string; mine: boolean; /** رد آلي من مساعد الموظفين */ bot?: boolean; text: string; when: string; at?: string; photo?: string; place?: { lat: number; lon: number }; sender?: Sender; /** written by the app's support desk, never a resident */ support?: boolean; /** removed by the app's owner: the bubble stays as «اتمسحت» */ deleted?: boolean };

export type Report = { id: string; target: string; reason: string; text: string; when: string; by: string; mine?: boolean; status: string };

export const reportStatus = { open: 'قيد المراجعة', done: 'تمت المراجعة' };

export type Category = { id: string; label: string; color: string; icon: IconName };

export const categories: Category[] = [
    { id: 'all', label: 'الكل', color: '#5b6472', icon: 'grid' },
    { id: 'food', label: 'مطاعم وكافيهات', color: '#e8563f', icon: 'food' },
    { id: 'market', label: 'سوبرماركت', color: '#1fa97a', icon: 'cart' },
    { id: 'pharmacy', label: 'صيدليات', color: '#5b6ef5', icon: 'pill' },
    { id: 'services', label: 'خدمات', color: '#e8a33f', icon: 'tool' },
    { id: 'clothes', label: 'ملابس', color: '#9b59d0', icon: 'shirt' },
    { id: 'detergents', label: 'محلات المنظفات', color: '#0f9bb5', icon: 'bottle' },
    { id: 'games', label: 'محلات البلايستيشن', color: '#6b4ce0', icon: 'gamepad' },
    { id: 'fruits', label: 'فاكهة وخضروات', color: '#e8722f', icon: 'apple' },
    { id: 'fish', label: 'محلات سمك', color: '#1f7ae0', icon: 'fish' },
    { id: 'poultry', label: 'محلات دواجن', color: '#a0522d', icon: 'chicken' },
    { id: 'mobiles', label: 'الموبايلات والدش', color: '#2f80c7', icon: 'phone' },
    { id: 'barber', label: 'حلاقة وكوافير', color: '#c2538a', icon: 'scissors' },
    { id: 'building', label: 'مستلزمات البناء', color: '#8a6d3b', icon: 'bricks' },
    { id: 'stationery', label: 'مكتبة', color: '#c98a1b', icon: 'book' },
    { id: 'tutoring', label: 'سنتر تعليمي', color: '#2a63c4', icon: 'cap' },
    { id: 'dryclean', label: 'دراي كلين', color: '#0e8c8c', icon: 'shirt' },
];

export const area = { name: 'الموظفين', city: 'الإسكندرية', activeNow: 0, registered: 0 };

export const shops: Shop[] = [];

export const reviews: Review[] = [];

export type Suggestion = { id: string; author: string; text: string; when: string; mine?: boolean; likes: number; reply?: string };

export const suggestionsSeed: Suggestion[] = [];

export const chatSeed: ChatMessage[] = [];

export const notifications: { id: string; title: string; body: string; when: string }[] = [];

export const reportReasons = ['محتوى مسيء', 'معلومات غير صحيحة', 'المحل مغلق', 'إعلان مزعج', 'سبب آخر'];

export const complaintsSeed: Report[] = [];
