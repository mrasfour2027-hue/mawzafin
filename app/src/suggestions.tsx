import React, { useState } from 'react';
import { Icon } from './icons';
import type { Ctx } from './store';
import { newId } from './store';
import { Btn, Field } from './ui';
import { useOnce } from './once';

export function SuggestionsScreen({ ctx, embedded = false }: { ctx: Ctx; embedded?: boolean }) {
    const [text, setText] = useState('');
    const once = useOnce();

    const list = ctx.state.mySuggestions ?? [];

    const submit = () => {
        const value = text.trim();
        if (!value) return;
        const item = { id: newId('sug'), author: 'أنت', text: value, when: 'الآن', mine: true, likes: 0 };
        ctx.update((state) => ({
            ...state,
            // the write path picks the new suggestion up from here
            suggestions: [item, ...(state.suggestions ?? [])],
            // and this is what the person sees, with the owner's answer when it comes
            mySuggestions: [item, ...(state.mySuggestions ?? [])],
        }));
        setText('');
        ctx.toast('وصل اقتراحك لصاحب التطبيق');
    };

    return (
        <div className="mw-screen">
            {embedded ? null : (
            <div className="mw-complaints-head">
                <button type="button" className="mw-round is-plain" onClick={() => ctx.back()} aria-label="رجوع">
                    <Icon name="back" size={20} className="mw-flip-x" />
                </button>
                <div className="mw-complaints-title">
                    <h2>اقتراحات للتطبيق</h2>
                    <p>قول إيه اللي ناقص في التطبيق نفسه</p>
                </div>
                <span className="mw-complaints-count"><Icon name="edit" size={16} />{list.length}</span>
            </div>
            )}

            <div className="mw-panel">
                <Field label="اقتراحك" hint="عن التطبيق نفسه: خانة ناقصة، حاجة بطيئة، حاجة مش واضحة.">
                    <textarea className="mw-input mw-textarea" value={text} rows={3}
                        placeholder="اكتب اقتراحك هنا" aria-label="اقتراحك"
                        onChange={(event) => setText(event.target.value)} />
                </Field>
                <Btn full onClick={once(submit)} icon="send" disabled={!text.trim()}>إرسال الاقتراح</Btn>
            </div>

            <div className="mw-section-head"><h3>اقتراحاتي</h3><span className="mw-muted">{list.length}</span></div>

            {list.length ? list.map((item) => (
                <article key={item.id} className="mw-sug">
                    <p>{item.text}</p>
                    <div className="mw-sug-foot"><span>{item.when}</span></div>
                    {item.reply ? (
                        <div className="mw-owner-reply">
                            <b>رد صاحب التطبيق</b>
                            <p>{item.reply}</p>
                        </div>
                    ) : (
                        <p className="mw-note mw-fine">مستني رد صاحب التطبيق.</p>
                    )}
                </article>
            )) : <p className="mw-note">مفيش اقتراحات منك لسه. اكتب أول واحد.</p>}

            <p className="mw-note mw-fine">اقتراحك بيظهرلك إنت بس، ورد صاحب التطبيق بيوصلك هنا.</p>
        </div>
    );
}
