import React, { useEffect, useState } from 'react';
import { Icon } from './icons';
import { hasShell } from './update';
import { installSnapshot, promptInstall, subscribeInstall } from './pwaInstall';

/**
 * «انت فاتح من المتصفح»: بطاقة بتظهر مرة واحدة للي داخل من لينك في المتصفح،
 * بتقول له نزّل التطبيق أو حطّه على الشاشة الرئيسية.
 *
 * مش حيطة: لو اتحطّت على جنب الشاشة شغّالة زي ما هي، ومش بترجع تاني على نفس الجهاز.
 * وجوّه التطبيق المتسطّب مش بتظهر خالص.
 */

const KEY = 'mawzafin.install.v1';
export const APK_URL = 'https://mrasfour2027-hue.github.io/mawzafin/mawzafin.apk';

function alreadyAsked(): boolean {
    try { return Boolean(window.localStorage.getItem(KEY)); } catch { return true; }
}

function rememberAsked(): void {
    try { window.localStorage.setItem(KEY, String(Date.now())); } catch { /* متصفح مقفول: مش مشكلة */ }
}

function installedOnScreen(): boolean {
    try { return Boolean(window.matchMedia && window.matchMedia('(display-mode: standalone)').matches); } catch { return false; }
}

export function InstallPrompt() {
    const [open, setOpen] = useState(false);
    const [iphone, setIphone] = useState(false);
    // هل المتصفح بيقدر يثبّت التطبيق بنفسه (كروم/أندرويد)؟
    const [canInstall, setCanInstall] = useState(installSnapshot().ready);
    const [installed, setInstalled] = useState(false);
    const [busy, setBusy] = useState(false);
    useEffect(() => subscribeInstall(() => setCanInstall(installSnapshot().ready)), []);
    // الآيفون مابيعرفش يثبّت ملف أندرويد، فخطوات الشاشة الرئيسية هي الطريق الوحيد عنده
    const [steps, setSteps] = useState(false);

    useEffect(() => {
        if (hasShell()) return;
        if (installedOnScreen()) return;
        if (alreadyAsked()) return;
        const ua = navigator.userAgent || '';
        const isIphone = /iPhone|iPad|iPod/i.test(ua);
        setIphone(isIphone);
        setSteps(isIphone);
        rememberAsked();
        setOpen(true);
    }, []);

    if (!open) return null;

    return (
        <div className="mw-install">
            <div className="mw-install-top">
                <span className="mw-install-ic" aria-hidden="true"><Icon name="phone" size={17} /></span>
                <div className="mw-install-tx">
                    <b>انت فاتح من المتصفح</b>
                    <span>{iphone
                        ? 'حطّ التطبيق على الشاشة الرئيسية، عشان ترجع له في دوسة، وتلاقي كل حاجة زي ما سيبتها.'
                        : 'نزّل التطبيق عشان الإشعارات توصلك أول ما تنزل، وكل حاجة تبقى أسرع.'}</span>
                </div>
                <button type="button" className="mw-install-x" aria-label="اقفل" onClick={() => setOpen(false)}>
                    <Icon name="close" size={14} />
                </button>
            </div>
            <div className="mw-install-actions">
                {iphone ? (
                    <button type="button" className="mw-btn mw-btn-primary is-small" onClick={() => setSteps(steps ? false : true)}>
                        <Icon name="phone" size={15} /><span>إزاي أحطّه على الشاشة</span>
                    </button>
                ) : (
                    <>
                        {canInstall ? (
                            <button type="button" className="mw-btn mw-btn-primary is-small" disabled={busy}
                                onClick={async () => {
                                    setBusy(true);
                                    const outcome = await promptInstall();
                                    setBusy(false);
                                    if (outcome === 'accepted') { setInstalled(true); setOpen(false); }
                                    else if (outcome === 'unavailable') setSteps(true);
                                }}>
                                <Icon name="plus" size={15} /><span>{busy ? 'بنجهّز التثبيت…' : 'ثبّت التطبيق'}</span>
                            </button>
                        ) : (
                            <a className="mw-btn mw-btn-primary is-small" href={APK_URL} download>
                                <Icon name="phone" size={15} /><span>نزّل التطبيق</span>
                            </a>
                        )}
                        <button type="button" className="mw-install-alt" onClick={() => setSteps(steps ? false : true)}>
                            {canInstall ? 'أو نزّل ملف APK' : 'أو حطّه على الشاشة الرئيسية'}
                        </button>
                    </>
                )}
            </div>
            {installed ? <p className="mw-install-steps">تمام، التطبيق بقى على شاشتك ويفتح لوحده.</p> : null}
            {steps ? (
                <p className="mw-install-steps">
                    {iphone
                        ? 'من سفاري: دوس على زرار المشاركة (المربع اللي فوقه سهم)، وانزل لـ«إضافة إلى الشاشة الرئيسية»، وبعدين «إضافة».'
                        : 'من كروم: دوس على النقط التلاتة فوق على اليمين، واختار «إضافة إلى الشاشة الرئيسية»، وبعدين «إضافة».'}
                </p>
            ) : null}
            <button type="button" className="mw-install-skip" onClick={() => setOpen(false)}>مش دلوقتي، كمّل من المتصفح</button>
        </div>
    );
}
