import io, os, sys

SQL = r'''-- v73: photo for neighbor services (already applied to the live DB)
alter table mawzafin.nb_alerts add column if not exists photo text;
alter table mawzafin.nb_groups add column if not exists photo text;
alter table mawzafin.nb_trips add column if not exists photo text;
alter table mawzafin.nb_offers add column if not exists photo text;
alter table mawzafin.nb_queue add column if not exists photo text;
alter table mawzafin.nb_jobs add column if not exists photo text;
alter table mawzafin.nb_lost add column if not exists photo text;
alter table mawzafin.nb_events add column if not exists photo text;
alter table mawzafin.nb_care add column if not exists photo text;
-- nb_post accepts p_data->>'photo' (max 200 chars) and stores it, nb_list returns 'photo'.
'''


def patch(path, pairs):
    with io.open(path, encoding='utf-8') as handle:
        text = handle.read()
    changed = False
    for old, new in pairs:
        if new in text:
            continue
        if old not in text:
            print('MISSING anchor in %s: %r' % (path, old[:80]))
            sys.exit(2)
        text = text.replace(old, new, 1)
        changed = True
    if changed:
        with io.open(path, 'w', encoding='utf-8') as handle:
            handle.write(text)
        print('patched', path)
    else:
        print('already', path)


patch('app/src/supabaseLayer.ts', [
    (
        "export async function uploadMarketPhoto(file: File): Promise<string> {\n"
        "    const shot = await compressPhoto(file, 1000, 260 * 1024, 0.72);\n"
        "    const stamp = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;\n"
        "    const path = `market/${stamp}.jpg`;\n"
        "    await putObject(path, shot.blob);\n"
        "    return path;\n"
        "}\n",
        "export async function uploadMarketPhoto(file: File): Promise<string> {\n"
        "    const shot = await compressPhoto(file, 1000, 260 * 1024, 0.72);\n"
        "    const stamp = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;\n"
        "    const path = `market/${stamp}.jpg`;\n"
        "    await putObject(path, shot.blob);\n"
        "    return path;\n"
        "}\n\n"
        "/** صورة خدمات الجيران: بنصغّرها على الموبايل الأول، وبعدين بترفع. بترجع مسارها في الخزنة. */\n"
        "export async function uploadNeighborPhoto(file: File): Promise<string> {\n"
        "    const shot = await compressPhoto(file, 1000, 260 * 1024, 0.72);\n"
        "    const stamp = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;\n"
        "    const path = `neighbors/${stamp}.jpg`;\n"
        "    await putObject(path, shot.blob);\n"
        "    return path;\n"
        "}\n\n"
        "/** رابط صورة من مسارها في الخزنة. */\n"
        "export function neighborPhotoUrl(key: string | null | undefined): string {\n"
        "    return key ? `${STORAGE_PUBLIC}${key}` : '';\n"
        "}\n",
    ),
])

patch('app/src/cases.tsx', [
    (
        "import { deviceToken, timeAgo } from './supabaseLayer';",
        "import { deviceToken, timeAgo, uploadNeighborPhoto, neighborPhotoUrl } from './supabaseLayer';",
    ),
    (
        "export type NbAlert = { id: string; kind: string; note: string; resolved: boolean; created_at:",
        "export type NbAlert = { id: string; kind: string; note: string; resolved: boolean; photo?: string | null; created_at:",
    ),
    (
        "    id: string; shop: string; items: string; people: number; amount: number | null; note: string;\n    status: string;",
        "    id: string; shop: string; items: string; people: number; amount: number | null; note: string;\n    photo?: string | null; status: string;",
    ),
    (
        "    id: string; from: string; to: string; when: string; seats: number; note: string; contact: string;\n    status: string;",
        "    id: string; from: string; to: string; when: string; seats: number; note: string; contact: string;\n    photo?: string | null; status: string;",
    ),
    (
        "note: string; phone: string; created_at: string; mine: boolean; name: string };\nexport type NbQueueItem",
        "note: string; phone: string; photo?: string | null; created_at: string; mine: boolean; name: string };\nexport type NbQueueItem",
    ),
    (
        "price: string; note: string; position: number; created_at:",
        "price: string; note: string; position: number; photo?: string | null; created_at:",
    ),
    (
        "pay: string; phone: string; created_at:",
        "pay: string; phone: string; photo?: string | null; created_at:",
    ),
    (
        "place: string; contact: string; status: string; created_at:",
        "place: string; contact: string; status: string; photo?: string | null; created_at:",
    ),
    (
        "event_kind: string; title: string; place: string; when: string; note: string; created_at:",
        "event_kind: string; title: string; place: string; when: string; note: string; photo?: string | null; created_at:",
    ),
    (
        "    id: string; elder: string; address: string; request: string; contact: string; status: string;\n    created_at:",
        "    id: string; elder: string; address: string; request: string; contact: string; photo?: string | null; status: string;\n    created_at:",
    ),
    (
        "    const [values, setValues] = useState<Record<string, string>>({});\n"
        "    const [busy, setBusy] = useState(false);\n"
        "    const set = (key: string, value: string) => setValues((old) => ({ ...old, [key]: value }));\n"
        "    const submit = () => {\n"
        "        if (busy) return;\n"
        "        setBusy(true);\n"
        "        let work: Promise<void>;\n"
        "        try {\n"
        "            work = onSubmit(values);\n"
        "        } catch {\n"
        "            setBusy(false);\n"
        "            return;\n"
        "        }\n"
        "        void work.then(() => setBusy(false)).catch(() => setBusy(false));\n"
        "    };",
        "    const [values, setValues] = useState<Record<string, string>>({});\n"
        "    const [busy, setBusy] = useState(false);\n"
        "    const [photo, setPhoto] = useState('');\n"
        "    const [photoBusy, setPhotoBusy] = useState(false);\n"
        "    const [photoError, setPhotoError] = useState('');\n"
        "    const set = (key: string, value: string) => setValues((old) => ({ ...old, [key]: value }));\n"
        "    const pickPhoto = (file: File | null | undefined) => {\n"
        "        if (!file || photoBusy) return;\n"
        "        setPhotoBusy(true);\n"
        "        setPhotoError('');\n"
        "        uploadNeighborPhoto(file)\n"
        "            .then((path) => setPhoto(path))\n"
        "            .catch(() => setPhotoError('الصورة ما اترفعتش، جرّب تاني'))\n"
        "            .finally(() => setPhotoBusy(false));\n"
        "    };\n"
        "    const submit = () => {\n"
        "        if (busy || photoBusy) return;\n"
        "        setBusy(true);\n"
        "        let work: Promise<void>;\n"
        "        try {\n"
        "            work = onSubmit({ ...values, photo });\n"
        "        } catch {\n"
        "            setBusy(false);\n"
        "            return;\n"
        "        }\n"
        "        void work.then(() => setBusy(false)).catch(() => setBusy(false));\n"
        "    };",
    ),
    (
        "            {extra}\n            {fields.map((field) => (",
        "            {extra}\n"
        "            <div className=\"nb-photo-pick\">\n"
        "                {photo ? (\n"
        "                    <div className=\"nb-photo-prev-wrap\">\n"
        "                        <img className=\"nb-photo-prev\" src={neighborPhotoUrl(photo)} alt=\"الصورة المرفقة\" />\n"
        "                        <button type=\"button\" className=\"nb-photo-remove\" aria-label=\"شيل الصورة\" onClick={() => setPhoto('')}>\n"
        "                            <Icon name=\"close\" size={14} />\n"
        "                        </button>\n"
        "                    </div>\n"
        "                ) : (\n"
        "                    <label className={photoBusy ? 'nb-photo-add is-busy' : 'nb-photo-add'}>\n"
        "                        <input type=\"file\" accept=\"image/*\" disabled={photoBusy}\n"
        "                            onChange={(event) => { pickPhoto(event.target.files?.[0]); event.currentTarget.value = ''; }} />\n"
        "                        <Icon name=\"image\" size={16} />\n"
        "                        <span>{photoBusy ? 'بيرفع الصورة…' : 'إرفاق صورة (اختياري)'}</span>\n"
        "                    </label>\n"
        "                )}\n"
        "                {photoError ? <p className=\"nb-photo-err\">{photoError}</p> : null}\n"
        "            </div>\n"
        "            {fields.map((field) => (",
    ),
    (
        "function CallBtn({ phone, label = 'اتصل' }",
        "function NbPhoto({ photo }: { photo?: string | null }) {\n"
        "    const [open, setOpen] = useState(false);\n"
        "    if (!photo) return null;\n"
        "    const url = neighborPhotoUrl(photo);\n"
        "    return (\n"
        "        <>\n"
        "            <button type=\"button\" className=\"nb-photo-btn\" aria-label=\"تكبير الصورة\" onClick={() => setOpen(true)}>\n"
        "                <img className=\"nb-photo\" src={url} alt=\"\" loading=\"lazy\" />\n"
        "            </button>\n"
        "            {open ? (\n"
        "                <div className=\"nb-photo-view\" role=\"dialog\" aria-label=\"الصورة\" onClick={() => setOpen(false)}>\n"
        "                    <img src={url} alt=\"\" />\n"
        "                    <span className=\"nb-photo-view-close\"><Icon name=\"close\" size={22} /></span>\n"
        "                </div>\n"
        "            ) : null}\n"
        "        </>\n"
        "    );\n"
        "}\n\n"
        "function CallBtn({ phone, label = 'اتصل' }",
    ),
    (
        "onSubmit={(values) => post('alert', { kind: alertKind, note: values.note ?? '' }, 'nba')}",
        "onSubmit={(values) => post('alert', { kind: alertKind, note: values.note ?? '', photo: values.photo ?? '' }, 'nba')}",
    ),
    (
        "amount: values.amount ?? '', note: values.note ?? '',\n                            }, 'nbg');",
        "amount: values.amount ?? '', note: values.note ?? '', photo: values.photo ?? '',\n                            }, 'nbg');",
    ),
    (
        "note: values.note ?? '', contact: values.contact ?? '',\n                            }, 'nbt');",
        "note: values.note ?? '', contact: values.contact ?? '', photo: values.photo ?? '',\n                            }, 'nbt');",
    ),
    (
        "note: values.note ?? '', phone: values.phone ?? '',\n                            }, 'nbo');",
        "note: values.note ?? '', phone: values.phone ?? '', photo: values.photo ?? '',\n                            }, 'nbo');",
    ),
    (
        "craftsman: values.craftsman, craft: values.craft ?? '', price: values.price ?? '', note: values.note ?? '',\n                            }, 'nbq');",
        "craftsman: values.craftsman, craft: values.craft ?? '', price: values.price ?? '', note: values.note ?? '', photo: values.photo ?? '',\n                            }, 'nbq');",
    ),
    (
        "details: values.details ?? '', phone: values.phone ?? '',\n                            }, 'nbj');",
        "details: values.details ?? '', phone: values.phone ?? '', photo: values.photo ?? '',\n                            }, 'nbj');",
    ),
    (
        "place: values.place ?? '', contact: values.contact ?? '',\n                            }, 'nbl');",
        "place: values.place ?? '', contact: values.contact ?? '', photo: values.photo ?? '',\n                            }, 'nbl');",
    ),
    (
        "when: values.when ?? '', note: values.note ?? '',\n                            }, 'nbe');",
        "when: values.when ?? '', note: values.note ?? '', photo: values.photo ?? '',\n                            }, 'nbe');",
    ),
    (
        "elder: values.elder, address: values.address ?? '', request: values.request ?? '',\n                                contact: values.contact ?? '',\n                            }, 'nbc');",
        "elder: values.elder, address: values.address ?? '', request: values.request ?? '',\n                                contact: values.contact ?? '', photo: values.photo ?? '',\n                            }, 'nbc');",
    ),
])

# Show a photo thumbnail inside every neighbor-service card (all 9 sections).
path = 'app/src/cases.tsx'
text = io.open(path, encoding='utf-8').read()
if '<NbPhoto photo={item.photo} />' not in text:
    markers = [
        ('    const renderAlerts = () => {', '    const renderGroups = () => {'),
        ('    const renderGroups = () => {', '    const renderTrips = () => {'),
        ('    const renderTrips = () => {', '    const renderOffers = () => {'),
        ('    const renderOffers = () => {', '    const renderQueue = () => {'),
        ('    const renderQueue = () => {', '    const renderJobs = () => {'),
        ('    const renderJobs = () => {', '    const renderLost = () => {'),
        ('    const renderLost = () => {', '    const renderEvents = () => {'),
        ('    const renderEvents = () => {', '    const renderCare = () => {'),
        ('    const renderCare = () => {', '    const renderVerified'),
    ]
    out = text
    for start_m, end_m in reversed(markers):
        a = out.index(start_m)
        b = out.index(end_m, a + 1)
        region = out[a:b]
        i = region.index('"nb-card-top"')
        j = region.index('</div>', i) + len('</div>')
        indent = '                                '
        region = region[:j] + '\n' + indent + '<NbPhoto photo={item.photo} />' + region[j:]
        out = out[:a] + region + out[b:]
    io.open(path, 'w', encoding='utf-8').write(out)
    print('patched cards in', path)

css_path = 'app/src/cases.css'
css = io.open(css_path, encoding='utf-8').read()
if '.nb-photo-pick' not in css:
    css += '''
/* صور خدمات الجيران (v73) */
.nb-photo-pick { display: flex; flex-direction: column; gap: 6px; }
.nb-photo-add {
    display: inline-flex; align-items: center; justify-content: center; gap: 7px;
    border: 1px dashed #f0b7a6; background: #fff8f5; color: #dd5636;
    border-radius: 12px; padding: 9px 12px; font-size: 12.5px; font-weight: 700;
    cursor: pointer;
}
.nb-photo-add input { display: none; }
.nb-photo-add.is-busy { opacity: 0.65; }
.nb-photo-prev-wrap { position: relative; align-self: flex-start; }
.nb-photo-prev { display: block; width: 96px; height: 96px; object-fit: cover; border-radius: 12px; }
.nb-photo-remove {
    position: absolute; top: -6px; inset-inline-end: -6px;
    width: 24px; height: 24px; border-radius: 999px; border: 0;
    background: #1f2430; color: #fff; display: grid; place-items: center;
    box-shadow: 0 2px 6px rgba(0,0,0,0.2);
}
.nb-photo-err { margin: 0; font-size: 11.5px; color: #c94a33; }
.nb-photo-btn {
    padding: 0; border: 0; background: none; display: block; width: 100%;
    border-radius: 12px; overflow: hidden;
}
.nb-photo {
    display: block; width: 100%; max-height: 220px; object-fit: cover;
    border-radius: 12px; background: #f3f4f7;
}
.nb-photo-view {
    position: fixed; inset: 0; z-index: 9999; background: rgba(8,10,16,0.88);
    display: flex; align-items: center; justify-content: center; padding: 16px;
}
.nb-photo-view img { max-width: 100%; max-height: 100%; border-radius: 12px; object-fit: contain; }
.nb-photo-view-close {
    position: absolute; top: 14px; inset-inline-end: 14px;
    width: 38px; height: 38px; border-radius: 999px;
    background: rgba(255,255,255,0.16); color: #fff; display: grid; place-items: center;
}
'''
    io.open(css_path, 'w', encoding='utf-8').write(css)
    print('patched', css_path)
else:
    print('already', css_path)

os.makedirs('supabase', exist_ok=True)
io.open('supabase/migrate-v73.sql', 'w', encoding='utf-8').write(SQL)
print('wrote supabase/migrate-v73.sql')
