import React, { useEffect, useState } from 'react';
import { Icon } from './icons';
import { installSnapshot, promptInstall, subscribeInstall, type InstallOutcome } from './pwaInstall';

/**
 * زرار «ثبّت التطبيق».
 * بيظهر بس لما يبقى فيه تثبيت حقيقي ممكن:
 * - كروم/أندرويد: زرار بيفتح نافذة التثبيت بتاعة المتصفح.
 * - آيفون/آيباد: خطوات «إضافة إلى الشاشة الرئيسية» لأن سفاري مابيديش حدث تثبيت.
 * - لو التطبيق مفتوح من الشاشة الرئيسية أو المتصفح مش بيدعم: مابيظهرش خالص.
 */
export function InstallCard({ onToast }: { onToast?: (message: string) => void }) {
    const [state, setState] = useState(installSnapshot);
    const [steps, setSteps] = useState(false);
    const [busy, setBusy] = useState(false);
    const [done, setDone] = useState(false);

    useEffect(() => {
        setState(installSnapshot());
        return subscribeInstall(() => setState(installSnapshot()));
    }, []);

    if (done || state.installed) {
        return <p className="mw-pwa-done"><Icon name="check" size={15} /><span>التطبيق متثبت على شاشتك وبيفتح لوحده.</span></p>;
    }
    if (!state.ready && !state.ios) return null;

    const run = async () => {
        if (!state.ready) { setSteps((open) => !open); return; }
        setBusy(true);
        const outcome: InstallOutcome = await promptInstall();
        setBusy(false);
        if (outcome === 'accepted') {
            setDone(true);
            if (onToast) onToast('تمام، التطبيق بقى على شاشتك');
        } else if (outcome === 'unavailable') {
            // المتصفح سحب العرض (ممكن يكون اتثبت من قائمة المتصفح)
            setSteps(true);
        } else if (outcome === 'dismissed') {
            if (onToast) onToast('مفيش مشكلة، الزرار موجود في أي وقت');
        } else {
            if (onToast) onToast('المتصفح ماردّش، جرّب من قائمة المتصفح');
            setSteps(true);
        }
    };

    return <div className="mw-pwa">
        <div className="mw-pwa-head">
            <span className="mw-pwa-ico"><Icon name="bag" size={18} /></span>
            <span className="mw-pwa-txt">
                <b>ثبّت التطبيق على شاشتك</b>
                <em>يفتح لوحده زي أي تطبيق، ومن غير APK</em>
            </span>
        </div>
        <button type="button" className="mw-pwa-btn" onClick={run} disabled={busy}>
            <Icon name="plus" size={16} />
            <span>{busy ? 'بنجهّز التثبيت…' : state.ready ? 'ثبّت التطبيق' : 'إزاي تثبّته'}</span>
        </button>
        {state.ready || steps ? (
            <p className="mw-pwa-note">
                {state.ios
                    ? 'من سفاري: اضغط زر المشاركة (المربع اللي فوقه سهم) ← «إضافة إلى الشاشة الرئيسية» ← «إضافة».'
                    : 'من قائمة المتصفح (⋮) اختار «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».'}
            </p>
        ) : null}
    </div>;
}
