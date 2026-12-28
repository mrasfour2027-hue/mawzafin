import React, { useState } from 'react';
import { Icon } from './icons';
import type { Ctx } from './store';
import { dataLayer } from './dataLayer';
import { registerPerson, runtime } from './supabaseLayer';
import { Btn, Field } from './ui';
import logoUrl from './assets/logo.png';

export function LoginScreen({ ctx }: { ctx: Ctx }) {
    const [name, setName] = useState('');
    const [phone, setPhone] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    const refusal = runtime.refusal;

    const enter = async () => {
        const value = name.trim();
        if (!value || busy) return;
        if (phone.replace(/[^0-9]/g, '').length < 10) {
            setError('اكتب رقم موبايلك كامل — ١١ رقم يبدأ بـ 010 أو 011 أو 012 أو 015.');
            return;
        }
        setBusy(true);
        setError('');
        const ok = await registerPerson(value, phone);
        setBusy(false);
        if (!ok) {
            setError(runtime.refusal || 'مش قادرين نسجلك دلوقتي. جرّب تاني.');
            return;
        }
        ctx.update((state) => ({ ...state, profile: { ...state.profile, name: value } }));
        ctx.toast(`أهلًا ${value}، نورت منطقتنا`);
    };

    return (
        <div className="mw-login">
            <div className="mw-login-card">
                <img className="mw-login-logo" src={logoUrl} alt="الموظفين" />
                <h1>الموظفين</h1>
                <p>دليل وعروض منطقتنا</p>

                <Field label="اسمك" hint="الدخول بالاسم بس، من غير باسورد ولا إيميل.">
                    <input className="mw-input" value={name} placeholder="اكتب اسمك"
                        aria-label="اسمك" autoFocus
                        onChange={(event) => setName(event.target.value)}
                        onKeyDown={(event) => { if (event.key === 'Enter') void enter(); }} />
                </Field>

                <Field label="رقم موبايلك" hint="مطلوب · بيوصل لصاحب التطبيق لوحده، ومحدش تاني بيشوفه.">
                    <input className="mw-input" value={phone} placeholder="01xxxxxxxxx"
                        aria-label="رقم الموبايل" dir="ltr" inputMode="tel"
                        onChange={(event) => setPhone(event.target.value)}
                        onKeyDown={(event) => { if (event.key === 'Enter') void enter(); }} />
                </Field>

                {error || refusal ? <p className="mw-fail mw-fine">{error || refusal}</p> : null}

                <Btn full onClick={() => { void enter(); }} icon="check" disabled={!name.trim() || !phone.trim() || busy}>{busy ? 'بنسجلك…' : 'دخول'}</Btn>

                <p className="mw-note mw-fine">اسمك وكل اللي بتكتبه بيتحفظ في قاعدة بيانات منطقتنا، فبيفضل موجود لو قفلت التطبيق وفتحته تاني، وكل الناس بتشوف نفس البيانات.</p>
            </div>
        </div>
    );
}
