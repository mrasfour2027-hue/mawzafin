import React, { useState } from 'react';
import { Icon } from './icons';
import type { Ctx } from './store';
import { ComplaintsScreen } from './complaints';
import { SuggestionsScreen } from './suggestions';

/** زرار اللمبة: تابين — الشكاوى والاقتراحات */
export function IdeasScreen({ ctx }: { ctx: Ctx }) {
    const [tab, setTab] = useState<'complaints' | 'suggestions'>('complaints');
    return (
        <div className="mw-screen">
            <div className="mw-complaints-head">
                <button type="button" className="mw-round is-plain" onClick={() => ctx.back()} aria-label="رجوع">
                    <Icon name="back" size={20} className="mw-flip-x" />
                </button>
                <div className="mw-complaints-title">
                    <h2>الشكاوى والاقتراحات</h2>
                    <p>قول لصاحب التطبيق إيه اللي مش عاجبك، أو إيه اللي ناقص</p>
                </div>
            </div>

            <div className="mw-ideas-tabs">
                <button type="button" className={tab === 'complaints' ? 'mw-ideas-tab is-coral is-on' : 'mw-ideas-tab is-coral'} onClick={() => setTab('complaints')}>
                    <Icon name="warning" size={15} /> الشكاوى
                </button>
                <button type="button" className={tab === 'suggestions' ? 'mw-ideas-tab is-amber is-on' : 'mw-ideas-tab is-amber'} onClick={() => setTab('suggestions')}>
                    <Icon name="bulb" size={15} /> اقتراحات
                </button>
            </div>

            <div className="mw-ideas-embed">
                {tab === 'complaints' ? <ComplaintsScreen ctx={ctx} embedded /> : <SuggestionsScreen ctx={ctx} embedded />}
            </div>
        </div>
    );
}
