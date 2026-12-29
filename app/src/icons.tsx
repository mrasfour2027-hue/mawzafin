import React from 'react';
import artHome from './icons4d/home.png';
import artOffers from './icons4d/offers.png';
import artMarket from './icons4d/market.png';
import artChat from './icons4d/chat.png';
import artProfile from './icons4d/profile.png';
import artStore from './icons4d/store.png';
import artPharmacy from './icons4d/pharmacy.png';
import artCar from './icons4d/car.png';
import artTools from './icons4d/tools.png';

export type IconName =
    | 'bell' | 'pin' | 'search' | 'sliders' | 'warning' | 'home' | 'gift' | 'plus' | 'chat' | 'user'
    | 'star' | 'heart' | 'phone' | 'whatsapp' | 'share' | 'clock' | 'back' | 'close' | 'check'
    | 'send' | 'smile' | 'gear' | 'trash' | 'edit' | 'grid' | 'food' | 'cart' | 'pill' | 'tool' | 'shirt'
    | 'chevron' | 'image' | 'tag' | 'shield' | 'store' | 'mail' | 'bottle' | 'car' | 'gamepad' | 'apple'
    | 'fish' | 'chicken' | 'scissors' | 'bricks' | 'book' | 'megaphone' | 'bulb'
    | 'bag' | 'key' | 'cap' | 'moon' | 'sun' | 'refresh';

const paths: Record<IconName, React.ReactNode> = {
    bell: <><path d="M6 9a6 6 0 1 1 12 0c0 4 1.5 5 1.5 5h-15S6 13 6 9Z" /><path d="M10 18a2 2 0 0 0 4 0" /></>,
    pin: <><path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11Z" /><circle cx="12" cy="10" r="2.6" /></>,
    search: <><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" /></>,
    sliders: <><path d="M4 8h10M18 8h2M4 16h4M12 16h8" /><circle cx="16" cy="8" r="2" /><circle cx="10" cy="16" r="2" /></>,
    warning: <><path d="M12 4 3 20h18L12 4Z" /><path d="M12 10v4" /><circle cx="12" cy="17" r=".8" fill="currentColor" /></>,
    home: <><path d="M4 11 12 4l8 7" /><path d="M6 10v9h12v-9" /></>,
    gift: <><rect x="3.5" y="8.5" width="17" height="11.5" rx="2" /><path d="M3.5 13h17M12 8.5V20" /><path d="M8.5 8.5a2.5 2.5 0 1 1 0-5C10.5 3.5 12 8.5 12 8.5s1.5-5 3.5-5a2.5 2.5 0 1 1 0 5" /></>,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    chat: <><path d="M20 12a7.5 7.5 0 0 1-11 6.7L4 20l1.3-4.6A7.5 7.5 0 1 1 20 12Z" /></>,
    user: <><circle cx="12" cy="8" r="3.5" /><path d="M5 20c0-3.3 3.1-5.5 7-5.5s7 2.2 7 5.5" /></>,
    star: <path d="m12 3.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8L3.6 9.7l5.8-.8L12 3.6Z" />,
    heart: <path d="M12 20s-7.5-4.6-7.5-9.4A4.1 4.1 0 0 1 12 8a4.1 4.1 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20Z" />,
    phone: <path d="M6 4h3l1.5 4-2 1.5a10 10 0 0 0 6 6L16 13.5 20 15v3a2 2 0 0 1-2.2 2A15 15 0 0 1 4 6.2 2 2 0 0 1 6 4Z" />,
    whatsapp: <><path d="M20 12a8 8 0 0 1-11.8 7L4 20l1.1-4A8 8 0 1 1 20 12Z" /><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5.6 0 1.2-.5 1.2-1.1l-1.8-.9-.9.9a5.5 5.5 0 0 1-2.2-2.2l.9-.9-.9-1.8c-.6 0-1.1.6-1.1 1.2" /></>,
    share: <><circle cx="17" cy="6" r="2.5" /><circle cx="6" cy="12" r="2.5" /><circle cx="17" cy="18" r="2.5" /><path d="m8.3 10.8 6.4-3.5M8.3 13.2l6.4 3.5" /></>,
    clock: <><circle cx="12" cy="12" r="8" /><path d="M12 8v4.4l3 1.8" /></>,
    back: <path d="m14 5-7 7 7 7" />,
    close: <path d="m6 6 12 12M18 6 6 18" />,
    check: <path d="m5 12.5 4.5 4.5L19 7" />,
    send: <path d="M20 4 3.5 11l6.5 2.5L12.5 20 20 4Z" />,
    smile: <><circle cx="12" cy="12" r="8" /><path d="M9 14.5a3.6 3.6 0 0 0 6 0" /><circle cx="9.5" cy="10" r=".9" fill="currentColor" /><circle cx="14.5" cy="10" r=".9" fill="currentColor" /></>,
    gear: <><circle cx="12" cy="12" r="3" /><path d="M12 3v2.5M12 18.5V21M4.5 12H7M17 12h2.5M6.4 6.4l1.8 1.8M15.8 15.8l1.8 1.8M17.6 6.4l-1.8 1.8M8.2 15.8l-1.8 1.8" /></>,
    trash: <><path d="M5 7h14M9 7V5h6v2M7 7l1 13h8l1-13" /></>,
    edit: <><path d="M4 20h4L20 8l-4-4L4 16v4Z" /><path d="m14.5 5.5 4 4" /></>,
    grid: <><rect x="4" y="4" width="7" height="7" rx="1.6" /><rect x="13" y="4" width="7" height="7" rx="1.6" /><rect x="4" y="13" width="7" height="7" rx="1.6" /><rect x="13" y="13" width="7" height="7" rx="1.6" /></>,
    food: <><path d="M6 3v8a2.5 2.5 0 0 0 5 0V3" /><path d="M8.5 11v10" /><path d="M16 3c2 1.5 2.5 4 2.5 6.5S17.5 13 16 13v8" /></>,
    cart: <><path d="M4 5h2.2l2.3 9.5h9L19 8H7" /><circle cx="9.5" cy="18.5" r="1.4" /><circle cx="17" cy="18.5" r="1.4" /></>,
    pill: <><rect x="3.5" y="8.5" width="17" height="7" rx="3.5" transform="rotate(-40 12 12)" /><path d="m9 9 6 6" /></>,
    tool: <path d="M14.5 3a5 5 0 0 0-4.3 7.5L3 17.7 6.3 21l7.2-7.2A5 5 0 0 0 21 9.5l-3 1.5-2-2 1.5-3Z" />,
    shirt: <path d="M8 4 4 6.5 5.8 11 8 10v10h8V10l2.2 1L20 6.5 16 4l-4 2-4-2Z" />,
    chevron: <path d="m8 10 4 4 4-4" />,
    image: <><rect x="3.5" y="5" width="17" height="14" rx="2.5" /><circle cx="9" cy="10" r="1.6" /><path d="m5 17 5-4.5 3.5 3 2.5-2L19 17" /></>,
    tag: <><path d="M4 11.5V5h6.5L20 14.5 14.5 20 4 11.5Z" /><circle cx="8" cy="8.5" r="1.2" /></>,
    shield: <path d="M12 3 5 6v6c0 4.2 3 7.2 7 9 4-1.8 7-4.8 7-9V6l-7-3Z" />,
    store: <><path d="M4 9.5V20h16V9.5" /><path d="M3 9.5 5 4h14l2 5.5a3 3 0 0 1-5.6 1.3A3 3 0 0 1 12 12a3 3 0 0 1-3.4-1.2A3 3 0 0 1 3 9.5Z" /></>,
    mail: <><rect x="3" y="6" width="18" height="12" rx="2.6" /><path d="m3.8 7.6 8.2 5.8 8.2-5.8" /></>,
    bottle: <><path d="M10 3.5h4v2.5h-4z" /><path d="M9.2 6h5.6l1.2 2.6V20.5H8V8.6L9.2 6Z" /><path d="M10.2 12h3.6" /></>,
    car: <><path d="M4.5 16.5v-3.2l1.7-4.1A2 2 0 0 1 8 8h8a2 2 0 0 1 1.8 1.2l1.7 4.1v3.2" /><path d="M4.5 13.4h15" /><path d="M6.4 16.5v2.2h2v-2.2M15.6 16.5v2.2h2v-2.2" /></>,
    gamepad: <><rect x="2.5" y="8.5" width="19" height="8.5" rx="4.2" /><path d="M7 11v3.5M5.2 12.7h3.6" /><circle cx="15.4" cy="11.6" r=".95" fill="currentColor" /><circle cx="17.7" cy="13.7" r=".95" fill="currentColor" /></>,
    apple: <><path d="M12 8.6c-1.5-2-3.9-2.3-5.5-.7-1.9 1.9-1.6 5.2.4 7.9 1.1 1.6 2.5 2.6 3.6 2.6.6 0 1-.3 1.5-.3s.9.3 1.5.3c1.1 0 2.5-1 3.6-2.6 2-2.7 2.3-6 .4-7.9-1.6-1.6-4-1.3-5.5.7Z" /><path d="M12 8.6V6.2A3 3 0 0 1 15 3.2" /></>,
    fish: <><path d="M4.4 12c2-2.7 4.6-4.1 7.3-4.1 3.3 0 6.1 1.7 8.2 4.1-2.1 2.4-4.9 4.1-8.2 4.1-2.7 0-5.3-1.4-7.3-4.1Z" /><path d="M4.4 12 2.1 9.5M4.4 12 2.1 14.5" /><circle cx="16.3" cy="10.9" r=".85" fill="currentColor" /></>,
    scissors: <><circle cx="6.5" cy="6.5" r="2.5" /><circle cx="6.5" cy="17.5" r="2.5" /><path d="M8.6 8.1 20 19M8.6 15.9 20 5" /></>,
    book: <><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v15H6.5A2.5 2.5 0 0 0 4 20.5V5.5Z" /><path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H19v3H6.5" /></>,
    bricks: <><rect x="3.5" y="5" width="8" height="5.5" rx="1" /><rect x="12.5" y="5" width="8" height="5.5" rx="1" /><rect x="3.5" y="13.5" width="17" height="5.5" rx="1" /><path d="M11.5 5v5.5M12 13.5v5.5" /></>,
    megaphone: <><path d="M4 10v4a1 1 0 0 0 1 1h3l6 4V5L8 9H5a1 1 0 0 0-1 1Z" /><path d="M18 9a4 4 0 0 1 0 6" /></>,
    refresh: <><path d="M20 12a8 8 0 1 1-2.6-5.9" /><path d="M20 4v4.5h-4.5" /></>,
    moon: <><path d="M20 14.5A8 8 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" /></>,
    sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4" /></>,
    bulb: <><path d="M9 18h6" /><path d="M10 21h4" /><path d="M12 3a6 6 0 0 0-3.6 10.8c.6.5.9 1.2.9 2v.2h5.4v-.2c0-.8.3-1.5.9-2A6 6 0 0 0 12 3z" /></>,
    chicken: <><path d="M8.4 19.4a7 7 0 0 1 5.9-10.9c.5 0 1 .1 1.5.2A3.5 3.5 0 0 1 19 9.1v1.6a6.4 6.4 0 0 1-6.4 6.4H9.2" /><path d="M15.8 6.2 18.6 5l-1.1 2.6" /><circle cx="14.6" cy="9.2" r=".8" fill="currentColor" /><path d="M8.9 17.4 7.2 20" /></>,
    bag: <><path d="M4 8h16l-1.4 11.2a2 2 0 0 1-2 1.8H7.4a2 2 0 0 1-2-1.8z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></>,
    key: <><circle cx="8" cy="15" r="3.4" /><path d="m10.6 12.4 7.4-7.4" /><path d="m15.6 7.4 2 2" /><path d="m17.6 5.4 2 2" /></>,
    cap: <><path d="M3 6.5 12 4l9 2.5-9 2.5z" /><path d="M7 9v6.5c0 1.6 2.2 2.5 5 2.5s5-.9 5-2.5V9" /></>,
};

const artIcons: Partial<Record<IconName, string>> = {
    home: artHome,
    gift: artOffers,
    bag: artMarket,
    chat: artChat,
    user: artProfile,
    store: artStore,
    pill: artPharmacy,
    car: artCar,
    tool: artTools,
};

export function Icon({ name, size = 22, filled = false, className }: { name: IconName; size?: number; filled?: boolean; className?: string }) {
    const art = artIcons[name];
    if (art) {
        return (
            <img src={art} width={size} height={size} className={className} alt="" aria-hidden="true" draggable={false}
                style={{ width: size, height: size, objectFit: 'contain', display: 'inline-block', verticalAlign: 'middle', flex: 'none' }} />
        );
    }
    return (
        <svg viewBox="0 0 24 24" width={size} height={size} className={className} aria-hidden="true"
            fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={filled ? 0 : 1.7}
            strokeLinecap="round" strokeLinejoin="round">
            {paths[name]}
        </svg>
    );
}
