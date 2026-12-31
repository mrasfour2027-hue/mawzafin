import React, { useEffect, useRef, useState } from 'react';
import { Icon } from './icons';
import type { Ctx } from './store';
import { dataLayer } from './dataLayer';
import { registerPerson, signInExistingPhone, phoneCheck, myName, deviceLinkClaim, runtime, areasPublic, saveAreaIfNew } from './supabaseLayer';
import { nativeVersion } from './push';
import { Btn, Field } from './ui';
import logoUrl from './assets/logo.png';
import { areaLogo } from './areaBrand';

const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
function phoneDigits(raw: string): string {
    return (raw || '')
        .replace(/[٠-٩]/g, (digit) => String(ARABIC_DIGITS.indexOf(digit)))
        .replace(/[۰-۹]/g, (digit) => String(PERSIAN_DIGITS.indexOf(digit)))
        .replace(/[^0-9]/g, '');
}

export function LoginScreen({ ctx }: { ctx: Ctx }) {
    const [name, setName] = useState('');
    const [phone, setPhone] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    // الرقم لو عليه حساب قديم: بنعرض ترحيب ونخفي الاسم واختيار المنطقة، والدخول بيبقى على طول
    const [known, setKnown] = useState<{ name: string } | null>(null);
    const checkSeq = useRef(0);
    // جهاز تاني داخل بالفعل: بيدّي كود من ٦ أرقام، والجهاز ده بيكتبه وبيبقى نفس الحساب
    const [linkMode, setLinkMode] = useState(false);
    const [code, setCode] = useState('');
    const [linkBusy, setLinkBusy] = useState(false);
    const [linkError, setLinkError] = useState('');
    // المنطقة بتتختار هنا مع الاسم والرقم، وبتتحفظ مع الحساب وقت التسجيل
    const [pick, setPick] = useState('mawzafin');
    const [places, setPlaces] = useState<{ id: string; label: string }[]>(runtime.areas);

    const refusal = runtime.refusal;

    // المناطق من السيرفر عشان أي منطقة جديدة تظهر من غير تحديث للتطبيق
    React.useEffect(() => {
        let alive = true;
        void areasPublic().then((list) => {
            if (!alive || !list.length) return;
            // خورشيد منعزلة: مش بتظهر في أي اختيار، واللي فيها بيفضل فيها
            const shown = list.filter((row) => row.id !== 'khorshid');
            const final = shown.length ? shown : list;
            setPlaces(final);
            setPick((current) => (final.some((row) => row.id === current) ? current : final[0].id));
        });
        return () => { alive = false; };
    }, []);

    // فحص الرقم وهو بيتكتب: لو عليه حساب قديم نرجّع شاشة «أهلاً بيك تاني» بدل شكل التسجيل
    useEffect(() => {
        if (linkMode) return;
        const digits = phoneDigits(phone);
        const seq = ++checkSeq.current;
        if (digits.length < 10) {
            setKnown(null);
            return;
        }
        const timer = window.setTimeout(() => {
            void phoneCheck(phone).then((found) => {
                if (seq !== checkSeq.current) return;
                setKnown(found.exists ? { name: found.name } : null);
            }).catch(() => {
                if (seq !== checkSeq.current) return;
                setKnown(null);
            });
        }, 450);
        return () => { window.clearTimeout(timer); };
    }, [phone, linkMode]);

    const enter = async () => {
        const value = name.trim();
        if (busy) return;
        if (phoneDigits(phone).length < 10) {
            setError('اكتب رقم موبايلك كامل — ١١ رقم يبدأ بـ 010 أو 011 أو 012 أو 015.');
            return;
        }
        if (!known && !value) return;
        setBusy(true);
        setError('');
        const ok = known ? await signInExistingPhone(phone) : await registerPerson(value, phone);
        setBusy(false);
        if (!ok) {
            if (known) {
                // الحساب مش موجود بالرقم ده دلوقتي: نرجّعه لشاشة التسجيل العادية
                setKnown(null);
                setError('مش لاقيناك بالرقم ده دلوقتي. اكتب اسمك وجرّب تاني، أو اتأكد من الرقم.');
                return;
            }
            setError(runtime.refusal || 'مش قادرين نسجلك دلوقتي. جرّب تاني.');
            return;
        }
        // الحساب القديم بيرجع بمنطقته زي ما هي؛ اختيار المنطقة للتسجيل الجديد بس
        if (!known) await saveAreaIfNew(pick);
        const finalName = myName() || (known ? known.name : value);
        ctx.update((state) => ({ ...state, profile: { ...state.profile, name: finalName } }));
        ctx.toast(known ? `أهلًا بيك تاني يا ${finalName} 👋` : `أهلًا ${finalName}، نورت منطقتنا`);
    };

    const linkDevice = async () => {
        const value = code.replace(/[^0-9]/g, '');
        if (value.length !== 6 || linkBusy) return;
        setLinkBusy(true);
        setLinkError('');
        const result = await deviceLinkClaim(value, nativeVersion() ? 'تطبيق' : 'متصفح');
        setLinkBusy(false);
        if (!result.ok) {
            setLinkError(result.reason === 'NO_CODE' ? 'الكود مش مظبوط. اتأكد منه واكتبه تاني.'
                : result.reason === 'EXPIRED' ? 'الكود خلص وقته. اعمل كود جديد من الجهاز التاني.'
                    : result.reason === 'USED' ? 'الكود ده اتستخدم قبل كده. اعمل كود جديد.'
                        : result.reason === 'ALREADY_SIGNED' ? 'الجهاز ده داخل بحساب بالفعل.'
                            : 'مقدرناش نربط الجهاز، جرّب تاني.');
            return;
        }
        ctx.update((state) => ({ ...state, profile: { ...state.profile, name: result.name || value } }));
        ctx.toast('الجهاز ده بقى على نفس حسابك');
    };

    return (
        <div className="mw-login">
            <div className="mw-login-card">
                <img className="mw-login-logo" src={runtime.appLogo || logoUrl} alt={runtime.appName || "منطقتي"} />
                <h1>{runtime.appName || "منطقتي"}</h1>
                <p>دليل وعروض منطقتنا</p>

                {linkMode ? (
                    <>
                        <Field label="كود الربط" hint="٦ أرقام بتطلعها من الجهاز اللي إنت داخل منه بالفعل: حسابي ← «اربط جهاز تاني بكود».">
                            <input className="mw-input" value={code} placeholder="000000"
                                aria-label="كود الربط" dir="ltr" inputMode="numeric" autoFocus
                                onChange={(event) => setCode(event.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
                                onKeyDown={(event) => { if (event.key === 'Enter') void linkDevice(); }} />
                        </Field>

                        {linkError ? <p className="mw-fail mw-fine">{linkError}</p> : null}

                        <Btn full onClick={() => { void linkDevice(); }} icon="check" disabled={code.length !== 6 || linkBusy}>{linkBusy ? 'بنربط…' : 'اربط الجهاز'}</Btn>

                        <Btn variant="ghost" small full onClick={() => { setLinkMode(false); setLinkError(''); setCode(''); }}>رجوع لتسجيل حساب جديد</Btn>
                    </>
                ) : (
                    <>
                {!known ? (
                    <Field label="اسمك" hint="لو عندك حساب قديم، اكتب نفس الاسم والرقم اللي سجلت بيهم — هتدخل على حسابك، مش هيتعمل حساب جديد.">
                        <div className="mw-login-field">
                            <span className="mw-login-fi" aria-hidden="true"><Icon name="user" size={16} /></span>
                            <input className="mw-input" value={name} placeholder="اكتب اسمك"
                                aria-label="اسمك" autoFocus
                                onChange={(event) => setName(event.target.value)}
                                onKeyDown={(event) => { if (event.key === 'Enter') void enter(); }} />
                        </div>
                    </Field>
                ) : null}

                <Field label="رقم موبايلك" hint="مطلوب · بيوصل لصاحب التطبيق لوحده، ومحدش تاني بيشوفه.">
                    <div className="mw-login-field">
                        <span className="mw-login-fi" aria-hidden="true"><Icon name="phone" size={16} /></span>
                        <input className="mw-input" value={phone} placeholder="01xxxxxxxxx"
                            aria-label="رقم الموبايل" dir="ltr" inputMode="tel"
                            onChange={(event) => setPhone(event.target.value)}
                            onKeyDown={(event) => { if (event.key === 'Enter') void enter(); }} />
                    </div>
                </Field>

                {!known ? (
                    <p className="mw-note mw-fine" style={{ textAlign: 'right', margin: '0 0 10px' }}>
                        عملت تحديث من النسخة القديمة؟ اكتب اسمك ورقم موبايلك وهترجع لحسابك على طول — مش تسجيل جديد
                    </p>
                ) : null}

                {!known && places.length > 1 ? (
                    <Field label="منطقتك" hint="هتشوف محلات ودردشة وعروض منطقتك بس.">
                        <div className="mw-row-btns">
                            {places.map((row) => (
                                <button key={row.id} type="button"
                                    className={pick === row.id ? 'mw-btn mw-btn-primary is-small' : 'mw-btn mw-btn-outline is-small'}
                                    onClick={() => setPick(row.id)}>
                                    {areaLogo(row.id) ? <img className="mw-area-chip-logo" src={areaLogo(row.id)} alt="" /> : null}
                                    <span>{row.label}</span>
                                </button>
                            ))}
                        </div>
                    </Field>
                ) : null}

                {known ? (
                    <div className="mw-success" style={{ textAlign: 'right', alignItems: 'center' }}>
                        <div>
                            <b>أهلاً بيك تاني{known.name ? ` يا ${known.name}` : ''} 👋</b>
                            <p>حسابك موجود، هترجع لحسابك على طول</p>
                        </div>
                    </div>
                ) : null}

                {error || refusal ? <p className="mw-fail mw-fine">{error || refusal}</p> : null}

                <Btn full onClick={() => { void enter(); }} icon="check" disabled={(!known && !name.trim()) || !phone.trim() || busy}>
                    {busy ? (known ? 'بندخلك…' : 'بنسجلك…') : known ? 'دخول لحسابي' : 'دخول'}
                </Btn>

                <Btn variant="ghost" small full icon="key" onClick={() => { setLinkMode(true); setError(''); }}>عندك كود من جهاز تاني؟ اربط الجهاز ده</Btn>

                <p className="mw-note mw-fine">اسمك وكل اللي بتكتبه بيتحفظ في قاعدة بيانات منطقتنا، فبيفضل موجود لو قفلت التطبيق وفتحته تاني، وكل الناس بتشوف نفس البيانات.</p>
                    </>
                )}
            </div>
        </div>
    );
}
