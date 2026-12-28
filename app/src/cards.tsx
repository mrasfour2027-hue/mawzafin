import React from 'react';
import { Icon } from './icons';
import { shopCover, type Shop } from './data';
import type { Ctx } from './store';
import { Stars } from './ui';
import { sync } from './supabaseLayer';
import { reviewsCountParen } from './arabic';
import { SeenCount } from './counts';
import { tap } from './supabaseLayer';

export function ShopCard({ shop, ctx, onMap }: { shop: Shop; ctx: Ctx; onMap?: (shop: Shop) => void }) {
    const rating = ctx.ratingOf(shop);
    const favourite = ctx.state.favs.includes(shop.id);
    const pending = shop.pending || sync.pendingIds.includes(shop.id);
    return (
        <article className="mw-card">
            <button type="button" className="mw-card-hit"
                onClick={() => { tap('shop', 'shop', shop.id, 'open', shop.name); ctx.go('shop', shop.id); }}
                aria-label={`فتح صفحة ${shop.name}`} />
            <div className="mw-card-body">
                <div className="mw-thumb">
                    <img src={shopCover(shop)?.thumb ?? shop.photo} alt="" loading="lazy" />
                </div>
                <div className="mw-card-text">
                    <div className="mw-card-title">
                        <h3 title={shop.name}>{shop.name}</h3>
                        {pending ? <span className="mw-pill is-amber">لسه بيترفع</span>
                            : <span className={shop.open ? 'mw-pill is-green' : 'mw-pill is-grey'}>{shop.statusLabel}</span>}
                        {favourite ? <Icon name="heart" size={12} filled className="mw-fav-mark" /> : null}
                    </div>
                    <SeenCount section="shop" kind="shop" id={shop.id} name={shop.name} />
                    <p className="mw-card-line">
                        <span>{shop.closesAt}</span>
                        {rating.count ? (
                            <>
                                <span className="mw-sep">·</span>
                                <Icon name="star" size={11} filled className="mw-star is-on" />
                                <b>{rating.average.toFixed(1)}</b>
                                <span className="mw-muted">{reviewsCountParen(rating.count)}</span>
                            </>
                        ) : null}
                        {shop.offer ? (
                            <>
                                <span className="mw-sep">·</span>
                                <span className="mw-offer-chip">{shop.offer.kind === 'today' ? 'عروض اليوم' : 'عرض خاص'}</span>
                            </>
                        ) : null}
                    </p>
                    <p className="mw-addr"><Icon name="pin" size={11} /><span>{shop.address}</span></p>
                </div>
            </div>
            <div className="mw-card-actions">
                <button type="button" className="mw-btn mw-btn-outline is-tiny" onClick={() => ctx.go('shop', shop.id)}>
                    <Icon name="phone" size={13} /><span>اتصال</span>
                </button>
                <button type="button" className="mw-btn mw-btn-outline is-tiny" onClick={() => ctx.go('shop', shop.id)}>عرض التفاصيل</button>
                {shop.place && onMap ? (
                    <button type="button" className="mw-btn mw-btn-outline is-tiny is-icon" onClick={() => onMap(shop)} aria-label="مكان المحل">
                        <Icon name="pin" size={13} />
                    </button>
                ) : null}
            </div>
        </article>
    );
}

export function RatingRow({ shop, ctx }: { shop: Shop; ctx: Ctx }) {
    const rating = ctx.ratingOf(shop);
    return (
        <div className="mw-rating-line">
            {rating.count ? (
                <>
                    <Stars value={rating.average} />
                    <b>{rating.average.toFixed(1)}</b>
                    <span className="mw-muted">{reviewsCountParen(rating.count)}</span>
                </>
            ) : <span className="mw-muted">لسه مفيش تقييم</span>}
        </div>
    );
}
