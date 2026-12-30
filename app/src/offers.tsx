import React, { useState } from 'react';
import { Icon } from './icons';
import type { Ctx } from './store';
import { Chip } from './ui';
import { offersCount } from './arabic';
import { SupportPanel } from './support';
import { PREVIEW_AD, PreviewAdCard, PreviewAdSwitch } from './previewAd';
import { runtime } from './supabaseLayer';
import { areaLabel } from './areaBrand';

export function OffersScreen({ ctx }: { ctx: Ctx }) {
    const [support, setSupport] = useState(false);
    const [filter, setFilter] = useState<'all' | 'mine' | 'open'>('all');
    const withOffers = ctx.shops.filter((shop) => Boolean(shop.offer));
    const visible = withOffers.filter((shop) => {
        if (filter === 'mine') return shop.id === ctx.state.ownerShopId || shop.addedByMe;
        if (filter === 'open') return shop.open;
        return true;
    });

    return (
        <div className="mw-screen">
            <div className="mw-screen-head">
                <h2>العروض</h2>
                <p>{withOffers.length ? `${offersCount(withOffers.length)} في منطقتنا` : 'لسه مفيش عروض في منطقتنا'}</p>
            </div>

            <div className="mw-chip-row">
                <Chip active={filter === 'all'} onClick={() => setFilter('all')}>كل العروض</Chip>
                <Chip active={filter === 'mine'} onClick={() => setFilter('mine')}>عروض محلاتي</Chip>
                <Chip active={filter === 'open'} onClick={() => setFilter('open')}>مفتوح الآن</Chip>
            </div>

            {PREVIEW_AD ? <PreviewAdSwitch /> : null}
            {PREVIEW_AD ? <PreviewAdCard /> : null}

            {visible.length ? visible.map((shop) => (
                <article className="mw-offer-card" key={shop.id}>
                    <div className="mw-offer-thumb"><img src={shop.photo} alt="" /></div>
                    <div className="mw-offer-body">
                        <div className="mw-offer-head">
                            <b>{shop.offer?.title}</b>
                            <span className={shop.offer?.kind === 'today' ? 'mw-pill is-coral' : 'mw-pill is-amber'}>
                                {shop.offer?.kind === 'today' ? 'عروض اليوم' : 'عرض خاص'}
                            </span>
                        </div>
                        <p className="mw-offer-shop">{shop.name}</p>
                        <p className="mw-muted">{shop.closesAt} - {shop.address}</p>
                        <div className="mw-offer-foot">
                            <span className={shop.open ? 'mw-status is-open' : 'mw-status'}><span />{shop.open ? 'مفتوح' : 'مقفول'}</span>
                            <span className="mw-offer-btns">
                                <button type="button" className="mw-btn mw-btn-soft is-small" onClick={() => setSupport(true)}>تواصل معي</button>
                                <button type="button" className="mw-btn mw-btn-outline is-small" onClick={() => ctx.go('shop', shop.id)}>عرض التفاصيل</button>
                            </span>
                        </div>
                    </div>
                </article>
            )) : ctx.shops.length === 0 ? (
                <div className="mw-empty">
                    <Icon name="gift" size={22} />
                    <b>{`لسه مفيش عروض في ${areaLabel(runtime.viewArea || runtime.myArea)}`}</b>
                    <p>العروض بتظهر لما حد من منطقتنا يضيف محل ويعرض عليه عرض.</p>
                    <button type="button" className="mw-btn mw-btn-soft" onClick={() => ctx.go('add')}>إضافة محل</button>
                </div>
            ) : (
                <div className="mw-empty">
                    <Icon name="gift" size={22} />
                    <b>مفيش عروض في القسم ده</b>
                    <p>جرّب «كل العروض»، أو ضيف عرض من صفحة محلك.</p>
                </div>
            )}
            {support ? <SupportPanel ctx={ctx} onClose={() => setSupport(false)} /> : null}
        </div>
    );
}
