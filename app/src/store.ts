import { dataLayer, STATE_KEY } from './dataLayer';
import { shops as seedShops, reviews as seedReviews, chatSeed, complaintsSeed, suggestionsSeed, type ChatMessage, type Offer, type Report, type Review, type Shop, type Suggestion } from './data';

export type AskThread = {
    id: string; shopId: string; shopName: string; person?: string;
    last: string; when: string; unread: number; messages?: AskMessage[];
};

export type AskMessage = { id: string; mine: boolean; owner: boolean; text: string; when: string; photo?: string };

export type Profile = { name: string; handle: string; bio: string; anonymous: boolean; chatNotifs: boolean };

export type RideMessage = { id: string; author: string; mine: boolean; text: string; when: string; at?: string; place?: { lat: number; lon: number }; sender?: { name: string; joined: string; id?: string } };

export type Ride = {
    id: string; kind: string; from: string; to: string; when: string; status: string;
    /** the server's own state: open, taken, done, cancelled or expired */
    statusCode?: string;
    driver: string; members: string[]; messages: RideMessage[];
    /** true only for the ride this person opened */ mine?: boolean;
    /** true only for the person who took it to drive */ driverMine?: boolean;
    memberCount?: number;
    /** the server's own created_at: the countdown counts from it */
    createdAt?: string;
    /** when a driver took it: the window restarts from here */
    takenAt?: string;
    /** what the driver quoted in pounds; null until he writes it */
    fare?: number | null;
};

export type Notif = { id: string; kind: string; title: string; when: string; at: string; unread: boolean; shopId?: string; ref?: string };

export type AppState = {
    favs: string[];
    /** only this person's own reviews, for «تقييماتي» */
    myReviews: Review[];
    /** every review in the neighbourhood, for ratings and shop pages */
    reviews: Review[];
    helpful: string[];
    reportedReviews: string[];
    addedShops: Shop[];
    addedOffers: { shopId: string; offer: Offer }[];
    shopEdits: Record<string, Partial<Shop>>;
    chat: ChatMessage[];
    reports: Report[];
    complaintsSeen: number;
    rides: Ride[];
    suggestions: Suggestion[];
    mySuggestions: Suggestion[];
    profile: Profile;
    /** in-app notifications, newest first, from one server call */
    notifications: Notif[];
    notifUnread: number;
    /** set by a notification tap, read once by the home screen */
    uiRideList?: boolean;
    /** private ask-the-shop threads: mine as a customer, and the ones on my own shops */
    asks?: AskThread[];
    shopAsks?: AskThread[];
    /** صاحب التطبيق: كل محادثات محلات المنطقة — عشان تفضل في قايمة مش في إشعار بس. */
    adminAsks?: AskThread[];
    /** the open thread, if one is on screen */
    askOpen?: AskThread | null;
    /** «أنا سايق»: this person drives and wants ride requests */
    driver?: { on: boolean; vehicle: DriverVehicle };
    uiRidePanel?: boolean;
    ownerShopId: string;
    readNotifications: boolean;
};

export type DriverVehicle = 'tuktuk' | 'taxi' | 'car' | 'any';

export const initialState: AppState = {
    favs: [],
    myReviews: [],
    reviews: [],
    helpful: [],
    reportedReviews: [],
    addedShops: [],
    addedOffers: [],
    shopEdits: {},
    chat: chatSeed,
    reports: complaintsSeed,
    complaintsSeen: 0,
    rides: [],
    suggestions: suggestionsSeed,
    mySuggestions: [],
    profile: { name: '', handle: 'ahmed', bio: 'من سكان الموظفين. بجرّب المحلات وأكتب رأيي بصراحة.', anonymous: true, chatNotifs: true },
    notifications: [],
    notifUnread: 0,
    ownerShopId: '',
    readNotifications: false,
    driver: { on: false, vehicle: 'any' },
};

export type Screen = 'home' | 'offers' | 'add' | 'chat' | 'account' | 'shop' | 'complaints' | 'suggestions' | 'requests' | 'ask' | 'asks' | 'ownerasks' | 'allchats'
    | 'regdriver' | 'regteacher' | 'regbroker' | 'regcraft' | 'regs' | 'myregs' | 'driverasks' | 'myasks' | 'ideas' | 'market' | 'prices'
    | 'person' | 'personchat' | 'dm' | 'inbox' | 'cases' | 'support';

export type Rating = { average: number; count: number; bars: number[] };

export type Ctx = {
    state: AppState;
    update: (change: (state: AppState) => AppState) => void;
    shops: Shop[];
    reviewsFor: (shopId: string) => Review[];
    ratingOf: (shop: Shop) => Rating;
    shopById: (id: string) => Shop | undefined;
    screen: Screen;
    shopId: string | null;
    go: (screen: Screen, shopId?: string) => void;
    /** صفحة الشخص — صاحب التطبيق بس؛ بتفتح من أي اسم في التطبيق. */
    openPerson: (personId: string) => void;
    /** شات خاص مع شخص من صفحته — صاحب التطبيق بس. */
    openPersonChat: (personId: string, from?: 'person' | 'asks') => void;
    /** دردشة خاصة (شخص لشخص) من صندوق رسايل صاحب التطبيق. */
    openDm: (dmId: string) => void;
    openInbox: () => void;
    /** صاحب محل عنده رسايل عملاء مش مقروءة: الكارت اللي فوق الرئيسية بيقرا من هنا. */
    shopAlert: { count: number; thread: string | null };
    clearShopAlert: () => void;
    back: () => void;
    toast: (message: string) => void;
};

export function newId(prefix: string): string {
    // ten characters, so two ids made in the same second cannot collide
    return `${prefix}-${Math.random().toString(36).slice(2, 12)}`;
}

export function useAppState(): { state: AppState; update: (change: (state: AppState) => AppState) => void; saved: { ready: boolean; message: string } } {
    const [state, setState, saved] = dataLayer.useState<AppState>(STATE_KEY, initialState);
    const update = (change: (current: AppState) => AppState) => {
        setState(change(state));
    };
    return { state, update, saved: saved ?? { ready: true, message: '' } };
}

export function mergedShops(state: AppState): Shop[] {
    const offers: Record<string, Offer> = {};
    state.addedOffers.forEach((entry) => { offers[entry.shopId] = entry.offer; });
    const base = dataLayer.kind === 'server' ? [] : seedShops;
    return [...base, ...state.addedShops].map((shop) => {
        const edit = state.shopEdits[shop.id];
        const offer = offers[shop.id];
        const next: Shop = { ...shop };
        if (offer) next.offer = offer;
        if (edit) return { ...next, ...edit };
        return next;
    });
}

export function allReviews(state: AppState): Review[] {
    return state.reviews.length || dataLayer.kind === 'server' ? state.reviews : seedReviews;
}

export function myReports(state: AppState): Report[] {
    return state.reports.filter((report) => report.mine);
}

export function newComplaints(state: AppState): number {
    return Math.max(0, state.reports.length - state.complaintsSeen);
}

/** الأعلى تقييمًا الأول، وبعده اللي لسه من غير تقييم (الأحدث زي ما هو). */
export function rankByRating<T>(items: T[], rating: (item: T) => { average: number; count: number }): T[] {
    return [...items].sort((a, b) => {
        const ra = rating(a);
        const rb = rating(b);
        const hasA = ra.count > 0 ? 1 : 0;
        const hasB = rb.count > 0 ? 1 : 0;
        if (hasA !== hasB) return hasB - hasA;
        if (hasA) {
            // متوسط مرجّح: 5.0 من 20 تقييم أقوى من 5.0 من تقييم واحد
            const sa = (ra.average * ra.count + 3.5 * 5) / (ra.count + 5);
            const sb = (rb.average * rb.count + 3.5 * 5) / (rb.count + 5);
            if (Math.abs(sa - sb) > 0.001) return sb - sa;
            if (ra.count !== rb.count) return rb.count - ra.count;
        }
        return 0;
    });
}

export function ratingOf(state: AppState, shop: Shop): Rating {
    const bars = [0, 0, 0, 0, 0];
    state.reviews.filter((review) => review.shopId === shop.id).forEach((review) => {
        const index = 5 - Math.min(5, Math.max(1, review.stars));
        bars[index] += 1;
    });
    const count = bars.reduce((total, value) => total + value, 0);
    const weighted = bars.reduce((total, value, index) => total + value * (5 - index), 0);
    return { average: count ? Math.round((weighted / count) * 10) / 10 : 0, count, bars };
}

// زر الرجوع جوّه شاشة: أي شاشة فيها محادثة/خيط مفتوح كحالة محلية تسجّل handler هنا،
// والرجوع بيقفل المفتوح الأول قبل ما ينزّل الشاشة نفسها.
const innerBackHandlers: Array<() => boolean> = [];

export function registerInnerBack(handler: () => boolean): () => void {
    innerBackHandlers.push(handler);
    return () => {
        const index = innerBackHandlers.lastIndexOf(handler);
        if (index >= 0) innerBackHandlers.splice(index, 1);
    };
}

export function tryInnerBack(): boolean {
    for (let i = innerBackHandlers.length - 1; i >= 0; i -= 1) {
        try {
            if (innerBackHandlers[i]()) return true;
        } catch { /* handler failed: try the next one */ }
    }
    return false;
}
