import React, { useState } from 'react';
import { Icon } from './icons';
import type { Ctx } from './store';
import { runtime, saveMyPhone } from './supabaseLayer';
import { Btn } from './ui';

/**
 * الرقم مطلوب من كل واحد بيسجل، واللي سجل قبل كده بيتسأل مرة واحدة.
 * الشاشة دي بتقف قدامه لما السيرفر يقول إن الحساب من غير رقم، ومبتتقفلش غير لما يحفظ رقم صح:
 * مفيش «كمّل بعدين»، عشان كل حساب يبقى له رقم فعلاً.
 */
export function PhoneGate({ ctx, onDone }: { ctx: Ctx; onDone: () => void }) {
    const [phone, setPhone] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [tries, setTries] = useState(0);

    const submit = async () => {
        const value = phone.trim();
        if (!value || busy) return;
        setBusy(true);
        setError('');
        const ok = await saveMyPhone(value);
        setBusy(false);
        if (ok) {
            ctx.toast('الرقم اتحفظ. شكرًا!');
            onDone();
            return;
        }
        setTries((n) => n + 1);
        setError(runtime.refusal || 'الرقم مش مظبوط. جرّب تاني.');
    };

    return (
        <div className="mw-gate">
            <div className="mw-gate-card">
                <span className="mw-gate-icon"><Icon name="phone" size={22} /></span>
                <h2>رقم موبايلك</h2>
                <p>كل واحد بيسجل بيدخل رقمه. الرقم بيوصل لصاحب التطبيق لوحده، ومحدش تاني بيشوفه.</p>
                <input
                    className="mw-input"
                    value={phone}
                    placeholder="01xxxxxxxxx"
                    aria-label="رقم الموبايل"
                    dir="ltr"
                    inputMode="tel"
                    autoFocus
                    onChange={(event) => setPhone(event.target.value)}
                    onKeyDown={(event) => { if (event.key === 'Enter') void submit(); }}
                />
                {error ? <p className="mw-fail mw-fine">{error}</p> : null}
                <Btn full onClick={() => { void submit(); }} icon="check" disabled={!phone.trim() || busy}>
                    {busy ? 'بنحفظ…' : 'حفظ الرقم'}
                </Btn>
                {tries >= 1 ? <p className="mw-note mw-fine">لازم الرقم يتحفظ عشان تكمّل. لو النت واقع، جرّب تاني بعد شوية.</p> : null}
                <p className="mw-note mw-fine">مش هيظهر لأي حد في الدردشة ولا في الإعلانات.</p>
            </div>
        </div>
    );
}
