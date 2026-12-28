/** صور البروفايل: مفتاح الصورة على السيرفر، واللينك الجاهز للعرض. */
export const myAvatar: { photo: string; key: string } = { photo: '', key: '' };

export function setMyAvatar(key: string | null, url?: string): void {
    myAvatar.key = key ?? '';
    myAvatar.photo = key ? (url ?? key) : '';
}
