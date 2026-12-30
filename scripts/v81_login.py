import pathlib

root = pathlib.Path('.')

def once(text, old):
    n = text.count(old)
    if n != 1:
        raise SystemExit(f'expected 1 match, got {n}: {old[:50]!r}')
    return text.index(old)

# ---------------- login.tsx ----------------
p = root / 'app/src/login.tsx'
s = p.read_text(encoding='utf-8')

if 'phoneDigits' in s:
    raise SystemExit('login.tsx already patched')

s = s.replace("import React, { useState } from 'react';",
              "import React, { useEffect, useRef, useState } from 'react';", 1)

i = once(s, "import { registerPerson, deviceLinkClaim, runtime, areasPublic, saveAreaIfNew } from './supabaseLayer';")
s = s[:i] + "import { registerPerson, signInExistingPhone, phoneCheck, myName, deviceLinkClaim, runtime, areasPublic, saveAreaIfNew } from './supabaseLayer';" + s[i + len("import { registerPerson, deviceLinkClaim, runtime, areasPublic, saveAreaIfNew } from './supabaseLayer';"):]

anchor = "import { areaLogo } from './areaBrand';"
i = once(s, anchor) + len(anchor)
helper = """

const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
function phoneDigits(raw: string): string {
    return (raw || '')
        .replace(/[٠-٩]/g, (digit) => String(ARABIC_DIGITS.indexOf(digit)))
        .replace(/[۰-۹]/g, (digit) => String(PERSIAN_DIGITS.indexOf(digit)))
        .replace(/[^0-9]/g, '');
}"""
s = s[:i] + helper + s[i:]

anchor = "    const [error, setError] = useState('');"
i = once(s, anchor) + len(anchor)
s = s[:i] + """
    // الرقم لو عليه حساب قديم: بنعرض ترحيب ونخفي الاسم واختيار المنطقة، والدخول بيبقى على طول
    const [known, setKnown] = useState<{ name: string } | null>(null);
    const checkSeq = useRef(0);""" + s[i:]

# replace the whole enter() function
start = once(s, "    const enter = async () => {")
end = s.index("    const linkDevice = async () => {", start)
new_enter = """    // فحص الرقم وهو بيتكتب: لو عليه حساب قديم نرجّع شاشة «أهلاً بيك تاني» بدل شكل التسجيل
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

"""
s = s[:start] + new_enter + s[end:]

# hide name field when known
start = once(s, '                <Field label="اسمك"')
end = s.index('                <Field label="رقم موبايلك"', start)
name_block = s[start:end]
name_block = name_block.rstrip()
if not name_block.endswith('</Field>'):
    raise SystemExit('name block did not end with </Field>')
new_name = "                {!known ? (\n" + "\n".join("    " + line if line else line for line in name_block.split("\n")) + "\n                ) : null}\n\n"
s = s[:start] + new_name + s[end:]

# hide area picker when known + add old-version hint
i = once(s, "                {places.length > 1 ? (")
hint = """                {!known ? (
                    <p className="mw-note mw-fine" style={{ textAlign: 'right', margin: '0 0 10px' }}>
                        عملت تحديث من النسخة القديمة؟ اكتب اسمك ورقم موبايلك وهترجع لحسابك على طول — مش تسجيل جديد
                    </p>
                ) : null}

                {!known && places.length > 1 ? ("""
s = s[:i] + hint + s[i + len("                {places.length > 1 ? ("):]

# welcome box + button label
i = once(s, "                {error || refusal ? <p className=\"mw-fail mw-fine\">{error || refusal}</p> : null}")
welcome = """                {known ? (
                    <div className="mw-success" style={{ textAlign: 'right', alignItems: 'center' }}>
                        <div>
                            <b>أهلاً بيك تاني{known.name ? ` يا ${known.name}` : ''} 👋</b>
                            <p>حسابك موجود، هترجع لحسابك على طول</p>
                        </div>
                    </div>
                ) : null}

"""
s = s[:i] + welcome + s[i:]

i = once(s, '<Btn full onClick={() => { void enter(); }} icon="check" disabled={!name.trim() || !phone.trim() || busy}>{busy ? \'بنسجلك…\' : \'دخول\'}</Btn>')
old_btn = '<Btn full onClick={() => { void enter(); }} icon="check" disabled={!name.trim() || !phone.trim() || busy}>{busy ? \'بنسجلك…\' : \'دخول\'}</Btn>'
new_btn = """<Btn full onClick={() => { void enter(); }} icon="check" disabled={(!known && !name.trim()) || !phone.trim() || busy}>
                    {busy ? (known ? 'بندخلك…' : 'بنسجلك…') : known ? 'دخول لحسابي' : 'دخول'}
                </Btn>"""
s = s[:i] + new_btn + s[i + len(old_btn):]

p.write_text(s, encoding='utf-8')

# ---------------- supabaseLayer.ts ----------------
p = root / 'app/src/supabaseLayer.ts'
s = p.read_text(encoding='utf-8')

if 'signInExistingPhone' in s:
    raise SystemExit('supabaseLayer already patched')

old = "async function ensurePerson(name: string, create: boolean, phone?: string): Promise<boolean> {\n    const trimmed = name.trim();\n    if (!trimmed) return hasSession;"
new = "async function ensurePerson(name: string, create: boolean, phone?: string, phoneOnly = false): Promise<boolean> {\n    const trimmed = name.trim();\n    if (!trimmed && !phoneOnly) return hasSession;"
i = once(s, old)
s = s[:i] + new + s[i + len(old):]

start = once(s, "export async function registerPerson(name: string, phone: string): Promise<boolean> {")
end = s.index("\n}\n", start) + len("\n}\n")
add = """
/** دخول حساب قديم برقم الموبايل بس (من غير اسم) — الحساب لازم يكون موجود فعلًا ومش بيتعمل حساب جديد. */
export async function signInExistingPhone(phone: string): Promise<boolean> {
    return ensurePerson('', false, phone, true);
}

/** اسم صاحب الحساب اللي السيرفر رجّعه في آخر دخول. */
export function myName(): string {
    return personName;
}
"""
s = s[:end] + add + s[end:]

start = once(s, "export async function areasPublic()")
end = s.index("\n}\n", start) + len("\n}\n")
add = """
/** فحص قبل الدخول: هل الرقم ده عليه حساب قديم؟ بيرجّع أول اسم بس، من غير أي بيانات تانية. */
export async function phoneCheck(phone: string): Promise<{ exists: boolean; name: string }> {
    try {
        const response = await req('rpc/phone_check', { method: 'POST', body: JSON.stringify({ p_phone: phone }) });
        if (!response.ok) return { exists: false, name: '' };
        const data = await response.json() as { exists?: boolean; name?: string };
        return { exists: data?.exists === true, name: typeof data?.name === 'string' ? data.name : '' };
    } catch {
        return { exists: false, name: '' };
    }
}
"""
s = s[:end] + add + s[end:]

p.write_text(s, encoding='utf-8')
print('v81 patch3 OK')

sql = """-- v81: فحص سريع للرقم قبل شاشة الدخول
-- بيرجّع هل فيه حساب قديم بالرقم ده (نفس شرط sign_in_phone: phone + token_hash)
-- وأول اسم بس، عشان شاشة الدخول ترحّب بالراجل وتخفي اختيار المنطقة.

create or replace function mawzafin.phone_check(p_phone text)
returns jsonb
language plpgsql
security definer
set search_path to 'mawzafin'
as $$
declare
  v_phone text;
  v_name text;
  v_first text;
begin
  v_phone := mawzafin.phone_norm(p_phone);
  if v_phone is null then
    return jsonb_build_object('exists', false, 'name', '');
  end if;
  select p.name into v_name
    from mawzafin.people p
   where p.phone = v_phone and p.token_hash is not null
   order by p.last_seen desc nulls last
   limit 1;
  if v_name is null then
    return jsonb_build_object('exists', false, 'name', '');
  end if;
  select w into v_first
    from regexp_split_to_table(btrim(v_name), '\\s+') as w
   where w ~ '[[:alpha:]]'
   limit 1;
  return jsonb_build_object(
    'exists', true,
    'name', left(coalesce(v_first, btrim(v_name)), 40)
  );
end
$$;

revoke all on function mawzafin.phone_check(text) from public;
grant execute on function mawzafin.phone_check(text) to anon, authenticated, service_role;
"""
(root / 'supabase/migrate-v81-phone-check.sql').write_text(sql, encoding='utf-8')
print('migration sql written')
