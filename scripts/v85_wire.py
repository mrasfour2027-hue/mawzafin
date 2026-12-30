import io
import os

ROOT = os.environ.get('V85_ROOT', '')


def load(rel):
    return io.open(os.path.join(ROOT, rel), encoding='utf-8').read()


def save(rel, text):
    io.open(os.path.join(ROOT, rel), 'w', encoding='utf-8').write(text)


def sub(src, old, new, label):
    if new in src:
        return src
    assert old in src, 'missing: ' + label
    return src.replace(old, new, 1)


# ---------- supabaseLayer.ts ----------
path = 'app/src/supabaseLayer.ts'
src = load(path)

src = sub(src,
    """/** Everyone reads it; the server keeps the row closed and answers through this one function. */
export async function fetchAd(): Promise<AdSlot> {
    const response = await req('rpc/ad_read', { method: 'POST', body: '{}' });
    if (!response.ok) throw new Error(`ad -> ${response.status}`);
    return readAd(await response.json());
}""",
    """/** Everyone reads the ad of their own area; the server keeps the rows closed and answers through this one function. Null = no ad for this area (or an area ads never run in). */
export async function fetchAd(): Promise<AdSlot | null> {
    const response = await req('rpc/ad_read', { method: 'POST', body: JSON.stringify({ p_token: deviceToken(), p_area: runtime.viewArea || null }) });
    if (!response.ok) throw new Error(`ad -> ${response.status}`);
    const data = await response.json() as { title?: string; subtitle?: string; media?: string | null; media_kind?: string | null } | null;
    if (!data) return null;
    return readAd(data);
}""", 'fetchAd')

src = sub(src,
    "const response = await req('rpc/ad_stats', { method: 'POST', body: JSON.stringify({ p_token: deviceToken() }) });",
    "const response = await req('rpc/ad_stats', { method: 'POST', body: JSON.stringify({ p_token: deviceToken(), p_area: runtime.viewArea || null }) });",
    'ad_stats call')

src = sub(src,
    """            p_token: deviceToken(), p_title: title, p_subtitle: subtitle,
            p_media_kind: mediaKind, p_media: media,""",
    """            p_token: deviceToken(), p_title: title, p_subtitle: subtitle,
            p_media_kind: mediaKind, p_media: media, p_area: runtime.viewArea || null,""",
    'saveAd body')

src = sub(src,
    """    if (!response.ok) throw new Error(`ad save -> ${response.status} ${await response.text()}`);
    return readAd(await response.json());""",
    """    if (!response.ok) throw new Error(`ad save -> ${response.status} ${await response.text()}`);
    const saved = await response.json() as { title?: string; subtitle?: string; media?: string | null; media_kind?: string | null } | null;
    if (!saved) throw new Error('ad save -> empty');
    return readAd(saved);""",
    'saveAd result')

save(path, src)

# ---------- home.tsx ----------
path = 'app/src/home.tsx'
src = load(path)
src = sub(src,
    "import { saveComplaint, leaveRide, takeRide, finishRide, cancelMyRide, setRideFare, fetchAd, type AdSlot, reportShopCardShown } from './supabaseLayer';",
    "import { runtime, saveComplaint, leaveRide, takeRide, finishRide, cancelMyRide, setRideFare, fetchAd, type AdSlot, reportShopCardShown } from './supabaseLayer';",
    'home runtime import')
src = sub(src,
    """        void fetchAd().then((next) => { if (alive) setAd(next); }).catch(() => undefined);
        return () => { alive = false; };
    }, []);""",
    """        void fetchAd().then((next) => { if (alive) setAd(next); }).catch(() => undefined);
        return () => { alive = false; };
    }, [runtime.viewArea]);""",
    'home ad effect')
save(path, src)

# ---------- account.tsx ----------
path = 'app/src/account.tsx'
src = load(path)
src = sub(src,
    """    // «إعلان الرئيسية»: the owner's own picture or video on the home banner. Nobody else sees this panel.
    const [ad, setAdState] = useState<AdSlot | null>(null);""",
    """    // «إعلان الرئيسية»: the owner's own picture or video on the home banner. Nobody else sees this panel.
    const adArea = runtime.viewArea || runtime.myArea;
    const adAreaAllowed = adArea === 'mawzafin' || adArea === 'sakina';
    const [ad, setAdState] = useState<AdSlot | null>(null);""",
    'account adArea')

src = sub(src,
    """                const info = await fetchAd();
                if (!alive) return;
                setAdState(info);
                setAdTitle(info.title);
                setAdSubtitle(info.subtitle);
            } catch {
                // the banner keeps its default design; the panel just shows empty fields
            }
        })();
        return () => { alive = false; };
    }, []);""",
    """                const info = await fetchAd();
                if (!alive) return;
                if (info) {
                    setAdState(info);
                    setAdTitle(info.title);
                    setAdSubtitle(info.subtitle);
                } else {
                    setAdState(null);
                    setAdTitle('');
                    setAdSubtitle('');
                }
            } catch {
                // the banner keeps its default design; the panel just shows empty fields
            }
        })();
        return () => { alive = false; };
    }, [runtime.viewArea]);""",
    'account fetchAd')

src = sub(src,
    'subtitle="الصورة أو الفيديو اللي بيبان فوق في الرئيسية — بيشوفه كل اللي بيفتح التطبيق"',
    'subtitle="الصورة أو الفيديو اللي بيبان فوق في الرئيسية — لكل منطقة إعلانها، والإعلان متاح في منطقة الموظفين وسكينة بس"',
    'account panel subtitle')

src = sub(src,
    '                            <div className="mw-ad-preview">',
    """                            {!adAreaAllowed ? (
                                <p className="mw-note mw-fine">الإعلان متاح في منطقتي الموظفين وسكينة بس. اختار منطقة من فوق عشان تعدّل إعلانها.</p>
                            ) : null}
                            <div className="mw-ad-preview">""",
    'account area note')

src = sub(src,
    'disabled={adBusy} onClick={() => adFile.current?.click()}',
    'disabled={adBusy || !adAreaAllowed} onClick={() => adFile.current?.click()}',
    'account upload disabled')
src = sub(src,
    'disabled={adBusy} onClick={once(() => { void saveAdWords(false); })}',
    'disabled={adBusy || !adAreaAllowed} onClick={once(() => { void saveAdWords(false); })}',
    'account save disabled')
src = sub(src,
    'disabled={adBusy} onClick={once(() => { void saveAdWords(true); })}',
    'disabled={adBusy || !adAreaAllowed} onClick={once(() => { void saveAdWords(true); })}',
    'account clear disabled')

src = sub(src,
    'صورة لحد ٣٢٠ كيلو (بتتصغّر لوحدها)، أو فيديو لحد ٨ ميجا. لو سبت العنوان فاضي بيرجع للنص الافتراضي.',
    'صورة لحد ٣٢٠ كيلو (بتتصغّر لوحدها)، أو فيديو لحد ٨ ميجا. الإعلان بيظهر لأهل المنطقة اللي شغال عليها بس. لو سبت العنوان فاضي بيرجع للنص الافتراضي.',
    'account fine print')
save(path, src)
print('v85 wire ok')
