import React, { useEffect, useRef, useState } from 'react';
import { Icon } from './icons';
import { categories, photos, reportReasons, reportStatus, type Shop } from './data';
import type { Ctx } from './store';
import { newId } from './store';
import { Btn, Chip, Field, Panel, TextInput } from './ui';
import { useOnce } from './once';
import { addShopPhoto, photoProblemText, sync, waitForSync, PHOTO_LIMITS } from './supabaseLayer';

type PanelKind = 'shop' | 'offer' | 'issue' | null;

export function AddScreen({ ctx }: { ctx: Ctx }) {
    const [panel, setPanel] = useState<PanelKind>(null);
    const [name, setName] = useState('');
    const [category, setCategory] = useState('food');
    const [address, setAddress] = useState('');
    const [hours, setHours] = useState('09:00 ص - 11:00 م');
    const [phone, setPhone] = useState('');
    const [offerTitle, setOfferTitle] = useState('');
    const [offerShop, setOfferShop] = useState(ctx.state.ownerShopId);
    const [offerTerms, setOfferTerms] = useState('');
    const [reason, setReason] = useState(reportReasons[0]);
    const [issueText, setIssueText] = useState('');
    const [done, setDone] = useState('');
    const [saveError, setSaveError] = useState('');
    const [shopError, setShopError] = useState('');
    const [saving, setSaving] = useState(false);
    const [photoFailures, setPhotoFailures] = useState<{ file: File; kind: 'cover' | 'menu' }[]>([]);
    const [photoReasons, setPhotoReasons] = useState<string[]>([]);
    const pendingShop = useRef<Shop | null>(null);
    const [coverFile, setCoverFile] = useState<File | null>(null);
    const [menuFiles, setMenuFiles] = useState<File[]>([]);
    const [uploading, setUploading] = useState('');
    const coverInput = useRef<HTMLInputElement | null>(null);
    const menuInput = useRef<HTMLInputElement | null>(null);
    const once = useOnce();
    // الفورم بيفتح تحت الاختيار اللي اتضغط بالظبط، وبنقرّبه للعين على طول
    const inlineRef = useRef<HTMLDivElement | null>(null);
    useEffect(() => {
        if (!panel) return;
        const id = window.setTimeout(() => {
            // الاختيار اللي اتفتح يفضل في نص الشاشة العلوي، والفورم يبان تحته على طول
            const card = document.querySelector('.mw-add-card.is-open');
            if (card) card.scrollIntoView({ block: 'start', behavior: 'smooth' });
            else inlineRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        }, 80);
        return () => window.clearTimeout(id);
    }, [panel]);

    const addShop = async () => {
        if (saving) return;
        // الزرار بيفضل شكله عادي؛ ولو ناقص حاجة بنقولها بالاسم تحت الخانة بدل ما يدوس ومفيش حاجة بتحصل
        if (!name.trim()) { setShopError('اسم المحل مطلوب'); return; }
        if (!address.trim()) { setShopError('العنوان مطلوب'); return; }
        setShopError('');
        setSaving(true);
        // A retry reuses the same shop, so pressing «جرّب تاني» can never make a second row.
        let shop = pendingShop.current;
        if (!shop) {
            shop = {
                // Nothing is inherited from another shop: the illustration is the app's own,
                // and a phone the owner did not type stays empty instead of a fake number.
                id: newId('shop'), name: name.trim(), categoryId: category, photo: photos.streetPhoto,
                open: true, statusLabel: 'مفتوح', hours, closesAt: hours, offer: null,
                breakdown: [0, 0, 0, 0, 0], quote: '', quoteBy: '',
                address: address.trim(), phone: phone.trim(),
                about: '', verified: false, addedByMe: true,
            };
            pendingShop.current = shop;
            const created = shop;
            ctx.update((state) => ({ ...state, addedShops: [created, ...state.addedShops] }));
        }
        setSaveError('');
        // Say nothing good until the server really has it: the form stays filled otherwise.
        const saved = await waitForSync();
        if (!saved || sync.failed) {
            setSaving(false);
            setSaveError(`«${shop.name}» محفوظ على الموبايل بس، مش قادرين نرفعه على السيرفر. البيانات لسه هنا، جرّب تاني.`);
            return;
        }
        // The shop is on the server now, so the pictures have somewhere to belong.
        // The id stays in pendingShop until the uploads finish: the form is still
        // filled while they run, so a second tap there used to make a second shop.
        // كل صورة لوحدها: واحدة تفشل ما توقفش اللي بعدها، والسبب بيتسجل بالعربي.
        const failed: { file: File; kind: 'cover' | 'menu' }[] = [];
        const reasons: string[] = [];
        if (coverFile) {
            setUploading('بنضغط صورة المحل وبنرفعها…');
            try { await addShopPhoto(shop.id, 'cover', coverFile); }
            catch (problem) { failed.push({ file: coverFile, kind: 'cover' }); reasons.push(photoProblemText(problem)); }
        }
        for (let index = 0; index < menuFiles.length; index += 1) {
            setUploading(`بنرفع صورة ${index + 1} من ${menuFiles.length}…`);
            try { await addShopPhoto(shop.id, 'menu', menuFiles[index]); }
            catch (problem) { failed.push({ file: menuFiles[index], kind: 'menu' }); reasons.push(photoProblemText(problem)); }
        }
        setUploading('');
        if (failed.length) {
            // المحل اتحفظ خلاص: بنسيب الـid عشان «جرّب تاني» يرفع على نفس المحل مش محل جديد.
            pendingShop.current = shop;
            setPhotoFailures(failed);
            setPhotoReasons(reasons);
            setSaving(false);
            setDone(`تم إضافة ${shop.name} للدليل`);
            ctx.toast(`المحل اتضاف، بس ${failed.length} صورة مااترستش.`);
            return;
        }
        pendingShop.current = null;
        setPhotoFailures([]);
        setPhotoReasons([]);
        setSaving(false);
        setDone(`تم إضافة ${shop.name} للدليل`);
        setName(''); setAddress(''); setPhone(''); setOfferTitle('');
        setCoverFile(null); setMenuFiles([]);
        setPanel(null);
        ctx.toast('تم إضافة المحل، ظاهر في الرئيسية');
    };

    /** يعيد رفع الصور اللي فشلت على نفس المحل — مش بيعمل محل جديد ولا بيكرر اللي اترفع. */
    const retryPhotos = async () => {
        const shop = pendingShop.current;
        if (!shop || !photoFailures.length) return;
        setUploading('بنرفع الصور تاني…');
        const still: { file: File; kind: 'cover' | 'menu' }[] = [];
        const why: string[] = [];
        for (const item of photoFailures) {
            try { await addShopPhoto(shop.id, item.kind, item.file); }
            catch (problem) { still.push(item); why.push(photoProblemText(problem)); }
        }
        setUploading('');
        setPhotoFailures(still);
        setPhotoReasons(why);
        if (!still.length) {
            pendingShop.current = null;
            ctx.toast('الصور اترفعت خلاص');
        } else {
            ctx.toast(`${still.length} صورة لسه مااترستش`);
        }
    };

    const addOffer = () => {
        const targetShop = offerShop || ctx.shops[0]?.id || '';
        if (!offerTitle.trim() || !targetShop) return;
        ctx.update((state) => ({
            ...state,
            addedOffers: [{ shopId: targetShop, offer: { id: newId('off'), kind: 'special', title: offerTitle.trim(), terms: offerTerms.trim() || 'العرض ساري حتى إشعار آخر.' } }, ...state.addedOffers],
        }));
        setDone('تم إضافة العرض وظهر في تبويب العروض');
        setOfferTitle(''); setOfferTerms('');
        setPanel(null);
        ctx.toast('تم إضافة العرض');
    };

    const sendIssue = () => {
        ctx.update((state) => ({
            ...state,
            reports: [{ id: newId('rep'), target: 'إضافة/بيانات', reason, text: issueText.trim(), when: 'الآن', by: 'مجهول الهوية', mine: true, status: reportStatus.open }, ...state.reports],
            complaintsSeen: state.reports.length + 1,
        }));
        setDone('تم استلام بلاغك');
        setIssueText('');
        setPanel(null);
        ctx.toast('تم إرسال البلاغ');
    };

    return (
        <div className="mw-screen">
            <div className="mw-screen-head">
                <h2>إضافة</h2>
                <p>ضيف محل ناقص في منطقتنا، أو عرض جديد، أو بلّغ عن مشكلة</p>
            </div>

            {done ? <div className="mw-success"><Icon name="check" size={18} /><div><b>{done}</b></div></div> : null}

            {saveError ? (
                <div className="mw-fail">
                    <Icon name="warning" size={18} />
                    <div>
                        <b>المحل مااترفعش على السيرفر</b>
                        <p>{saveError}</p>
                        <Btn variant="soft" small icon="check" onClick={once(addShop)} disabled={saving}>جرّب تاني</Btn>
                    </div>
                </div>
            ) : null}

            <div className="mw-add-grid">
                <button type="button" className={panel === 'shop' ? 'mw-add-card is-open' : 'mw-add-card'} onClick={() => { setPanel(panel === 'shop' ? null : 'shop'); setDone(''); }}>
                    <span className="mw-add-icon is-coral"><Icon name="store" size={20} /></span>
                    <b>أضف محل لمنطقتنا</b>
                    <p>اسم المحل، العنوان، والمواعيد</p>
                </button>
                {panel === 'shop' ? (
                    <div className="mw-add-inline" ref={inlineRef}>
                <Panel title="أضف محل" subtitle="بيانات أساسية، وتقدر تعدّلها بعدين" onClose={() => setPanel(null)}>
                    <Field label="اسم المحل"><TextInput value={name} onChange={(value) => { setName(value); setShopError(''); }} placeholder="مثال: بقالة النخيل" /></Field>
                    <div className="mw-field">
                        <span className="mw-field-label">النوع</span>
                        <div className="mw-chip-row">
                            {categories.filter((item) => item.id !== 'all').map((item) => (
                                <Chip key={item.id} active={category === item.id} onClick={() => setCategory(item.id)} color={item.color} icon={item.icon}>{item.label}</Chip>
                            ))}
                        </div>
                    </div>
                    <Field label="العنوان"><TextInput value={address} onChange={(value) => { setAddress(value); setShopError(''); }} placeholder="اسم الشارع أو علامة مميزة" /></Field>
                    {shopError ? <p className="mw-field-hint" style={{ color: '#e5484d', fontWeight: 600 }}>{shopError}</p> : null}
                    <Field label="المواعيد"><TextInput value={hours} onChange={setHours} placeholder="09:00 ص - 11:00 م" /></Field>
                    <Field label="رقم التليفون" hint="اختياري"><TextInput value={phone} onChange={setPhone} placeholder="01xxxxxxxxx" /></Field>

                    <div className="mw-field">
                        <span className="mw-field-label">صور المحل</span>
                        <input ref={coverInput} className="mw-file-input" type="file" accept="image/*"
                            onChange={(event) => { const file = event.target.files?.[0] ?? null; setCoverFile(file); event.currentTarget.value = ''; }} />
                        <input ref={menuInput} className="mw-file-input" type="file" accept="image/*" multiple
                            onChange={(event) => {
                                const picked = Array.from(event.target.files ?? []).slice(0, PHOTO_LIMITS.menuMax);
                                setMenuFiles(picked);
                                event.currentTarget.value = '';
                            }} />
                        <div className="mw-pick-row">
                            <button type="button" className="mw-btn mw-btn-soft is-small" onClick={() => coverInput.current?.click()}>
                                <Icon name="image" size={15} /><span>{coverFile ? 'تغيير صورة المحل' : 'صورة المحل'}</span>
                            </button>
                            <button type="button" className="mw-btn mw-btn-soft is-small" onClick={() => menuInput.current?.click()}>
                                <Icon name="image" size={15} /><span>صور المنيو</span>
                            </button>
                        </div>
                        <p className="mw-field-hint">
                            {coverFile ? `صورة المحل: ${coverFile.name}` : 'اختياري: صورة واحدة للمحل'}
                            {' · '}
                            {menuFiles.length ? `${menuFiles.length} صورة منيو` : `لحد ${PHOTO_LIMITS.menuMax} صور منيو`}
                        </p>
                    </div>

                    {uploading ? <p className="mw-photo-busy">{uploading}</p> : null}
                    {photoFailures.length ? (
                        <div className="mw-fail">
                            <Icon name="warning" size={18} />
                            <div>
                                <b>صور مااترستش ({photoFailures.length})</b>
                                <p>{photoReasons[0] || 'الصورة مااترستش. جرّب تاني.'}</p>
                                <button type="button" className="mw-btn mw-btn-soft is-small" onClick={() => void retryPhotos()} disabled={saving || !!uploading}>
                                    <Icon name="refresh" size={15} /><span>جرّب تاني</span>
                                </button>
                            </div>
                        </div>
                    ) : null}
                    <Btn full onClick={once(addShop)} icon="plus" disabled={saving}>{saving ? 'بنحفظ المحل…' : 'إضافة المحل'}</Btn>
                </Panel>
                    </div>
                ) : null}
                <button type="button" className={panel === 'offer' ? 'mw-add-card is-open' : 'mw-add-card'} onClick={() => { setPanel(panel === 'offer' ? null : 'offer'); setDone(''); }}>
                    <span className="mw-add-icon is-amber"><Icon name="tag" size={20} /></span>
                    <b>أضف عرض</b>
                    <p>عرض لمحلك أو لمحل جارك</p>
                </button>
                {panel === 'offer' ? (
                    <div className="mw-add-inline" ref={inlineRef}>
                <Panel title="أضف عرض" subtitle="العرض يظهر في تبويب العروض" onClose={() => setPanel(null)}>
                    <div className="mw-field">
                        <span className="mw-field-label">المحل</span>
                        {ctx.shops.length ? (
                            <div className="mw-chip-row">
                                {ctx.shops.map((shop) => (
                                    <Chip key={shop.id} active={(offerShop || ctx.shops[0]?.id) === shop.id} onClick={() => setOfferShop(shop.id)}>{shop.name}</Chip>
                                ))}
                            </div>
                        ) : (
                            <p className="mw-note">لسه مفيش محلات في منطقتنا. ضيف محل الأول من «أضف محل لمنطقتنا»، وبعدها تقدر تضيف عرض.</p>
                        )}
                    </div>
                    <Field label="العرض"><TextInput value={offerTitle} onChange={setOfferTitle} placeholder="مثال: خصم 15% على الوجبات" /></Field>
                    <Field label="شروط العرض" hint="اختياري"><TextInput value={offerTerms} onChange={setOfferTerms} placeholder="لحد امتى، وعلى إيه بالظبط" multiline /></Field>
                    <Btn full onClick={once(addOffer)} icon="plus" disabled={!offerTitle.trim() || !ctx.shops.length}>إضافة العرض</Btn>
                </Panel>
                    </div>
                ) : null}
                <button type="button" className={panel === 'issue' ? 'mw-add-card is-open' : 'mw-add-card'} onClick={() => { setPanel(panel === 'issue' ? null : 'issue'); setDone(''); }}>
                    <span className="mw-add-icon is-blue"><Icon name="warning" size={20} /></span>
                    <b>أبلغ عن مشكلة</b>
                    <p>بيانات غلط أو محتوى مسيء</p>
                </button>
                {panel === 'issue' ? (
                    <div className="mw-add-inline" ref={inlineRef}>
                <Panel title="أبلغ عن مشكلة" subtitle="البلاغ يوصل لمشرفي منطقتنا" onClose={() => setPanel(null)}>
                    <div className="mw-chip-row">
                        {reportReasons.map((item) => (
                            <Chip key={item} active={reason === item} onClick={() => setReason(item)}>{item}</Chip>
                        ))}
                    </div>
                    <Field label="تفاصيل" hint="اختياري"><TextInput value={issueText} onChange={setIssueText} placeholder="اكتب المشكلة في سطرين" multiline /></Field>
                    <Btn full onClick={once(sendIssue)} icon="send">إرسال البلاغ</Btn>
                </Panel>
                    </div>
                ) : null}
            </div>



        </div>
    );
}
