import React, { useEffect, useRef, useState } from 'react';
import { Icon } from './icons';
import type { ShopPhoto } from './data';
import { addShopPhoto, fetchShopPhotos, photoProblemText, PHOTO_LIMITS, removeShopPhoto } from './supabaseLayer';

/** Full-screen look at one menu picture, because a menu is unreadable inside a small tile. */
export function PhotoViewer({ url, onClose }: { url: string; onClose: () => void }) {
    return (
        <div className="mw-viewer" role="dialog" aria-label="صورة المنيو" onClick={onClose}>
            <button type="button" className="mw-viewer-close" aria-label="إغلاق" onClick={onClose}>
                <Icon name="close" size={20} />
            </button>
            <img src={url} alt="صورة المنيو" onClick={(event) => event.stopPropagation()} />
            <p className="mw-viewer-hint">دوس في أي مكان تقفله</p>
        </div>
    );
}

/**
 * The owner's photo controls: one cover picture and up to six menu pictures.
 * Every pick is compressed on the phone before it goes up, so the free storage lasts.
 */
export function ShopPhotosEditor({ shopId, onChanged }: { shopId: string; onChanged?: () => void }) {
    const [photos, setPhotos] = useState<ShopPhoto[] | null>(null);
    const [busy, setBusy] = useState('');
    const [error, setError] = useState('');
    const [retryList, setRetry] = useState<File[]>([]);
    const [retryKind, setRetryKind] = useState<'cover' | 'menu'>('menu');
    const [viewing, setViewing] = useState<string | null>(null);
    const coverInput = useRef<HTMLInputElement | null>(null);
    const menuInput = useRef<HTMLInputElement | null>(null);

    const load = async () => {
        try {
            setPhotos(await fetchShopPhotos(shopId));
        } catch (problem) {
            setPhotos([]);
            setError('مش قادرين نجيب صور المحل دلوقتي. اسحب الصفحة لتحت وجرّب تاني.');
        }
    };

    useEffect(() => { void load(); }, [shopId]);

    const cover = (photos ?? []).find((photo) => photo.kind === 'cover');
    const menu = (photos ?? []).filter((photo) => photo.kind === 'menu');
    const room = Math.max(0, PHOTO_LIMITS.menuMax - menu.length);

    const pick = async (files: FileList | null, kind: 'cover' | 'menu') => {
        if (!files || !files.length) return;
        setError('');
        setRetry([]);
        const list = Array.from(files).slice(0, kind === 'cover' ? 1 : room);
        if (!list.length) {
            setError(`الحد الأقصى ${PHOTO_LIMITS.menuMax} صور منيو للمحل. امسح صورة وجرّب تاني.`);
            return;
        }
        await uploadList(list, kind);
    };

    // كل صورة لوحدها: واحدة تفشل ما توقفش الباقي، وكل واحدة بتقول سبب فشلها.
    const uploadList = async (list: File[], kind: 'cover' | 'menu') => {
        const problems: string[] = [];
        const failed: File[] = [];
        for (let index = 0; index < list.length; index += 1) {
            setBusy(kind === 'cover' ? 'بنضغط صورة المحل وبنرفعها…' : `بنرفع صورة ${index + 1} من ${list.length}…`);
            try {
                await addShopPhoto(shopId, kind, list[index]);
            } catch (problem) {
                const reason = photoProblemText(problem);
                if (reason.indexOf('الحد الأقصى') >= 0) {
                    setError(reason);
                    break;
                }
                problems.push(list.length > 1 ? `صورة ${index + 1}: ${reason}` : reason);
                failed.push(list[index]);
            }
        }
        setBusy('');
        setRetry(failed);
        setRetryKind(kind);
        setError(problems.length ? `${problems.length} صورة مااترستش — ${problems[0]}` : '');
        await load();
        onChanged?.();
    };

    const retry = async () => {
        if (!retryList.length) return;
        const list = retryList;
        setRetry([]);
        setError('');
        await uploadList(list, retryKind);
    };

    const remove = async (photo: ShopPhoto) => {
        setError('');
        setBusy('بنمسح الصورة…');
        try {
            await removeShopPhoto(photo.id);
        } catch (problem) {
            setError('الصورة ماتمسحتش. جرّب تاني.');
        }
        setBusy('');
        await load();
        onChanged?.();
    };

    return (
        <div className="mw-photos">
            <input ref={coverInput} className="mw-file-input" type="file" accept="image/*" onChange={(event) => { void pick(event.target.files, 'cover'); event.currentTarget.value = ''; }} />
            <input ref={menuInput} className="mw-file-input" type="file" accept="image/*" multiple onChange={(event) => { void pick(event.target.files, 'menu'); event.currentTarget.value = ''; }} />

            <div className="mw-photo-cover">
                {cover ? (
                    <img src={cover.url} alt="صورة المحل" />
                ) : (
                    <button type="button" className="mw-photo-empty" onClick={() => coverInput.current?.click()}>
                        <Icon name="image" size={26} />
                        <span>لسه مفيش صورة للمحل</span>
                        <em>دوس هنا وارفع صورة من الكاميرا أو المعرض</em>
                    </button>
                )}
            </div>
            <div className="mw-photo-cover-actions">
                <button type="button" className="mw-btn mw-btn-soft is-small" onClick={() => coverInput.current?.click()}>
                    <Icon name="image" size={15} />
                    <span>{cover ? 'تغيير صورة المحل' : 'ارفع صورة المحل'}</span>
                </button>
                {cover ? (
                    <button type="button" className="mw-btn mw-btn-outline is-small" onClick={() => void remove(cover)}>
                        <Icon name="trash" size={15} />
                        <span>مسح</span>
                    </button>
                ) : null}
            </div>

            <div className="mw-photo-head">
                <b>صور المنيو</b>
                <span className="mw-muted">{menu.length} من {PHOTO_LIMITS.menuMax}</span>
            </div>

            {menu.length ? (
                <div className="mw-photo-grid">
                    {menu.map((photo) => (
                        <div className="mw-photo-tile" key={photo.id}>
                            <button type="button" className="mw-photo-open" onClick={() => setViewing(photo.url)} aria-label="تكبير صورة المنيو">
                                <img src={photo.thumb} alt="صورة منيو" loading="lazy" />
                            </button>
                            <button type="button" className="mw-photo-x" onClick={() => void remove(photo)} aria-label="مسح الصورة">
                                <Icon name="close" size={13} />
                            </button>
                        </div>
                    ))}
                    {room > 0 ? (
                        <button type="button" className="mw-photo-tile mw-photo-add" onClick={() => menuInput.current?.click()}>
                            <Icon name="plus" size={20} />
                            <span>ضيف صورة</span>
                        </button>
                    ) : null}
                </div>
            ) : (
                <button type="button" className="mw-photo-add is-wide" onClick={() => menuInput.current?.click()}>
                    <Icon name="image" size={20} />
                    <span>ضيف صور المنيو أو شغلك (لحد {PHOTO_LIMITS.menuMax} صور)</span>
                </button>
            )}

            {busy ? <p className="mw-photo-busy">{busy}</p> : null}
            {error ? <div className="mw-fail"><Icon name="warning" size={18} /><div><b>الصور</b><p>{error}</p></div></div> : null}
            {retryList.length ? (
                <button type="button" className="mw-btn mw-btn-soft is-small" onClick={() => void retry()} disabled={!!busy}>
                    <Icon name="refresh" size={15} /><span>جرّب تاني ({retryList.length})</span>
                </button>
            ) : null}
            <p className="mw-note mw-fine">بنضغط الصور على الموبايل قبل الرفع: صورة المحل لحد 1400 بكسل، وصور المنيو لحد 1200 بكسل. عشان كده التطبيق يفضل سريع والتخزين يكفي.</p>

            {viewing ? <PhotoViewer url={viewing} onClose={() => setViewing(null)} /> : null}
        </div>
    );
}
