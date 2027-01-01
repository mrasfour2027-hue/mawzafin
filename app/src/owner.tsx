import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from './icons';
import { Btn, Panel } from './ui';
import { fetchOwnerInbox, fetchRegistered, ownerReply, type InboxItem, type RegisteredPerson } from './supabaseLayer';

/**
 * تطبيع الاسم العربي للبحث: نشيل التشكيل والتطويل، ونوحّد الألف والهمزة والتاء المربوطة والياء،
 * ونشيل «ال» من الأول، ونضغط المسافات. عشان يلاقي الاسم لو كتبه بأي شكل.
 */
export function nameKey(text: string): string {
    return String(text || '')
        .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
        .replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627')
        .replace(/\u0629/g, '\u0647')
        .replace(/[\u0649\u0626\u0624]/g, '\u064A')
        .replace(/\u0621/g, '')
        .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
        .toLowerCase()
        .replace(/\s+/g, ' ')
        .trim()
        .split(' ')
        .map((word) => (word.length > 3 && word.startsWith('\u0627\u0644') ? word.slice(2) : word))
        .join(' ');
}

/** شكل فضفاض: من غير مسافات ومن غير «ال» في أي مكان، عشان «عبد الرحمن» يلاقي «عبدالرحمن» */
function looseKey(value: string): string {
    return value.replace(/ /g, '').replace(/\u0627\u0644/g, '');
}

/** مطابقة نص البحث مع أي خانة (الاسم مثلًا): يرجع true لو فاضي أو فيه تطابق */
function matchesSearch(haystack: string, query: string): boolean {
    const want = nameKey(query);
    if (!want) return true;
    const key = nameKey(haystack);
    return key.includes(want) || looseKey(key).includes(looseKey(want));
}

/** مهلة قصيرة بين آخر حرف والفلترة عشان القايمة الكبيرة تفضل سريعة */
const SEARCH_DEBOUNCE_MS = 220;
/** أكتر من كده على الموبايل بيبطّأ الكتابة في خانة البحث (كل حرف بيعيد رسم القايمة) */
const MAX_ROWS = 80;

/**
 * دوسة الإصبع في WebView أندرويد بتتحول سحب/سكرول في بعض الأحيان، فالـclick مبيطلعش خالص.
 * بنسجّل مكان الإصبع أول ما ينزل، وبننفّذ الشغل على رفعه لو ماتحركش أكتر من ١٢px.
 * والحرس الزمني بيمنع التنفيذ مرتين لو الـclick طلع كمان.
 */
function useFingerTap() {
    const start = useRef<{ x: number; y: number } | null>(null);
    const lastFire = useRef(0);
    const down = (event: React.PointerEvent) => { start.current = { x: event.clientX, y: event.clientY }; };
    const up = (event: React.PointerEvent, action: () => void) => {
        const from = start.current;
        start.current = null;
        if (!from) return;
        if (Math.abs(event.clientX - from.x) > 12 || Math.abs(event.clientY - from.y) > 12) return;
        fire(action);
    };
    const fire = (action: () => void) => {
        const now = Date.now();
        if (now - lastFire.current < 600) return;
        lastFire.current = now;
        action();
    };
    return { down, up, fire };
}

/** خانة بحث موحّدة: بتفلتر لوحدها وإنت بتكتب، وفيها زر العدسة والـEnter بيطبّقوا فورًا */
function OwnerSearch({ value, onChange, onApply, inputRef, placeholder, label }: {
    value: string;
    onChange: (next: string) => void;
    onApply: () => void;
    inputRef: React.RefObject<HTMLInputElement>;
    placeholder: string;
    label: string;
}) {
    return (
        <form className="mw-search" role="search"
            onSubmit={(event) => { event.preventDefault(); onApply(); }}
            onClick={(event) => {
                // أي دوسة جوه الخانة (الحواف أو المسافة اللي حوالين الإنبوت) تفتح الكتابة على طول
                if ((event.target as HTMLElement).closest('button')) return;
                inputRef.current?.focus();
            }}>
            <button type="submit" className="mw-search-go" aria-label={label}>
                <Icon name="search" size={19} />
            </button>
            <input ref={inputRef} value={value} onChange={(event) => onChange(event.target.value)}
                placeholder={placeholder} aria-label={label} inputMode="search" enterKeyHint="search"
                autoComplete="off" autoCorrect="off" spellCheck={false} />
            {value ? (
                <button type="button" className="mw-search-clear" aria-label="مسح البحث"
                    onClick={() => { onChange(''); inputRef.current?.focus(); }}>×</button>
            ) : null}
        </form>
    );
}

function whenLabel(iso: string) {
    const at = new Date(iso);
    if (Number.isNaN(at.getTime())) return '';
    const diff = Date.now() - at.getTime();
    const minutes = Math.round(diff / 60000);
    if (minutes < 1) return 'دلوقتي';
    if (minutes < 60) return `من ${minutes} دقيقة`;
    const hours = Math.round(minutes / 60);
    if (hours < 24) return `من ${hours} ساعة`;
    const days = Math.round(hours / 24);
    if (days < 30) return `من ${days} يوم`;
    return at.toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' });
}

/** The owner-only strip on the home screen: the registered count, and the way into the list. */
export function OwnerStrip({ count, onOpen }: { count: number; onOpen: () => void }) {
    return (
        <button type="button" className="mw-owner-strip" onClick={onOpen}>
            <Icon name="shield" size={16} />
            <span><b>{count}</b> مسجل · شوف القائمة</span>
        </button>
    );
}

export function OwnerPanel({ onClose, onPerson }: { onClose: () => void; onPerson: (id: string) => void }) {
    const [tab, setTab] = useState<'people' | 'inbox'>('inbox');
    const [people, setPeople] = useState<RegisteredPerson[] | null>(null);
    const [inbox, setInbox] = useState<{ suggestions: InboxItem[]; complaints: InboxItem[] } | null>(null);
    const [error, setError] = useState('');
    const [drafts, setDrafts] = useState<Record<string, string>>({});
    // الكتابة اللي في الخانة، والكلمة اللي الفلترة شغالة بيها فعلًا (بعد مهلة قصيرة)
    const [peopleInput, setPeopleInput] = useState('');
    const [query, setQuery] = useState('');
    const [inboxInput, setInboxInput] = useState('');
    const [inboxQuery, setInboxQuery] = useState('');
    const [sending, setSending] = useState('');
    const tap = useFingerTap();
    const peopleBox = useRef<HTMLInputElement>(null);
    const inboxBox = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (!peopleInput.trim()) { setQuery(''); return undefined; }
        const timer = window.setTimeout(() => setQuery(peopleInput), SEARCH_DEBOUNCE_MS);
        return () => window.clearTimeout(timer);
    }, [peopleInput]);

    useEffect(() => {
        if (!inboxInput.trim()) { setInboxQuery(''); return undefined; }
        const timer = window.setTimeout(() => setInboxQuery(inboxInput), SEARCH_DEBOUNCE_MS);
        return () => window.clearTimeout(timer);
    }, [inboxInput]);

    const shown = useMemo(() => {
        const list = people ?? [];
        if (!query.trim()) return list;
        return list.filter((person) => matchesSearch(person.name, query));
    }, [people, query]);

    const load = async () => {
        setError('');
        try {
            const [list, box] = await Promise.all([fetchRegistered(), fetchOwnerInbox()]);
            setPeople(list);
            setInbox(box);
        } catch (problem) {
            setError('مش قادرين نجيب البيانات دلوقتي. جرّب تفتح تاني.');
        }
    };

    useEffect(() => { void load(); }, []);

    const reply = async (item: InboxItem) => {
        const text = (drafts[item.id] || '').trim();
        if (!text) return;
        setSending(item.id);
        try {
            await ownerReply(item.kind, item.id, text);
            setDrafts((current) => ({ ...current, [item.id]: '' }));
            await load();
        } catch (problem) {
            setError('الرد مااتبعتش. جرّب تاني.');
        } finally {
            setSending('');
        }
    };

    const items = inbox ? [...inbox.suggestions, ...inbox.complaints].sort((a, b) => (a.created_at < b.created_at ? 1 : -1)) : [];
    const shownItems = useMemo(() => {
        if (!inboxQuery.trim()) return items;
        return items.filter((item) => matchesSearch(
            [item.name || '', item.body || '', item.reason || '', item.kind === 'suggestion' ? 'اقتراح' : 'شكوى'].join(' '),
            inboxQuery,
        ));
    }, [inbox, inboxQuery]);

    const changePeople = (next: string) => {
        setPeopleInput(next);
        if (!next.trim()) setQuery('');
    };

    const applyPeople = () => {
        setQuery(peopleInput);
        // فاضي؟ نركّز الخانة عشان يكتب. فيه كلام؟ نقفل الكيبورد عشان النتايج تبان.
        if (!peopleInput.trim()) { peopleBox.current?.focus(); return; }
        peopleBox.current?.blur();
    };

    const changeInbox = (next: string) => {
        setInboxInput(next);
        if (!next.trim()) setInboxQuery('');
    };

    const applyInbox = () => {
        setInboxQuery(inboxInput);
        if (!inboxInput.trim()) { inboxBox.current?.focus(); return; }
        inboxBox.current?.blur();
    };

    return (
        <Panel title="لوحة المالك" subtitle="المسجلين بالأرقام والرسايل اللي وصلتلك" onClose={onClose}>
            <div className="mw-chip-row">
                <button type="button" className={tab === 'inbox' ? 'mw-chip is-active' : 'mw-chip'}
                    onPointerDown={tap.down} onPointerUp={(event) => tap.up(event, () => setTab('inbox'))}
                    onClick={() => tap.fire(() => setTab('inbox'))}>الرسايل</button>
                <button type="button" className={tab === 'people' ? 'mw-chip is-active' : 'mw-chip'}
                    onPointerDown={tap.down} onPointerUp={(event) => tap.up(event, () => setTab('people'))}
                    onClick={() => tap.fire(() => setTab('people'))}>المسجلين</button>
            </div>

            {error ? <div className="mw-fail"><Icon name="warning" size={18} /><div><b>حصلت مشكلة</b><p>{error}</p></div></div> : null}

            {tab === 'people' ? (
                people === null ? <p className="mw-note">بيتحمّل…</p> : (
                    <>
                        <OwnerSearch value={peopleInput} onChange={changePeople} onApply={applyPeople}
                            inputRef={peopleBox} placeholder="ابحث بالاسم" label="بحث بالاسم في المسجلين" />
                        <p className="mw-note">
                            {query.trim()
                                ? <>ظهر <b>{shown.length}</b> من <b>{people.length}</b> مسجل · امسح البحث تشوف الكل</>
                                : <>إجمالي المسجلين: <b>{people.length}</b> · دوس على أي اسم تفتح صفحته ورقمه ورسايلك معاه</>}
                        </p>
                        {shown.length === 0 ? <p className="mw-note">مفيش حد بالاسم ده.</p> : null}
                        {shown.length > MAX_ROWS ? (
                            <p className="mw-note">بيظهر أول <b>{MAX_ROWS}</b> من <b>{shown.length}</b> · اكتب حرفين في البحث تشوف اللي عايزه</p>
                        ) : null}
                        <ul className="mw-list">
                            {shown.slice(0, MAX_ROWS).map((person) => (
                                <li key={person.id || person.name} className="mw-owner-person">
                                    <button type="button" className="mw-owner-person-btn"
                                        onPointerDown={tap.down}
                                        onPointerUp={(event) => tap.up(event, () => { if (person.id) onPerson(person.id); })}
                                        onClick={() => tap.fire(() => { if (person.id) onPerson(person.id); })}>
                                        <span className="mw-owner-person-text">
                                            <b>{person.name}</b>
                                            <em>{whenLabel(person.created_at)}</em>
                                        </span>
                                        <Icon name="chevron" size={16} className="mw-flip" />
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </>
                )
            ) : null}

            {tab === 'inbox' ? (
                inbox === null ? <p className="mw-note">بيتحمّل…</p> : (
                    <>
                        {items.length ? (
                            <OwnerSearch value={inboxInput} onChange={changeInbox} onApply={applyInbox}
                                inputRef={inboxBox} placeholder="ابحث بالاسم أو في الرسالة" label="بحث في الرسايل" />
                        ) : null}
                        {inboxQuery.trim() ? (
                            <p className="mw-note">ظهر <b>{shownItems.length}</b> من <b>{items.length}</b> رسالة · امسح البحث تشوف الكل</p>
                        ) : null}
                        {shownItems.length === 0 ? (
                            <p className="mw-note">{items.length === 0 ? 'مفيش رسايل جديدة.' : 'مفيش رسالة بالاسم أو الكلمة دي.'}</p>
                        ) : (
                            <ul className="mw-list">
                                {shownItems.map((item) => (
                                    <li key={`${item.kind}-${item.id}`} className="mw-owner-msg">
                                        <div className="mw-owner-msg-head">
                                            <b>{item.mine ? 'أنت' : (item.name || 'مجهول')}</b>
                                            <em>{item.kind === 'suggestion' ? 'اقتراح' : 'شكوى'} · {whenLabel(item.created_at)}</em>
                                        </div>
                                        {item.body ? <p>{item.body}</p> : null}
                                        {item.reason ? <p className="mw-muted">{item.reason}</p> : null}
                                        {item.reply ? (
                                            <div className="mw-owner-reply">
                                                <b>ردك</b>
                                                <p>{item.reply}</p>
                                            </div>
                                        ) : (
                                            <div className="mw-owner-reply-form">
                                                <input className="mw-input" value={drafts[item.id] || ''} placeholder="اكتب ردك…"
                                                    onChange={(event) => setDrafts((current) => ({ ...current, [item.id]: event.target.value }))} />
                                                <Btn small icon="send" onClick={() => reply(item)} disabled={sending === item.id || !(drafts[item.id] || '').trim()}>رد</Btn>
                                            </div>
                                        )}
                                    </li>
                                ))}
                            </ul>
                        )}
                    </>
                )
            ) : null}
        </Panel>
    );
}
