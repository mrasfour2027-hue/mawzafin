// Core rules for the public-chat auto reply («مساعد الموظفين»).
// Pure functions only: no network, no database. index.ts wires them to Supabase,
// test.mjs exercises them with a fake model and an in-memory store.

export const BOT_NAME = 'مساعد الموظفين';
export const BOT_TAG = 'رد آلي';
export const RATE_MS = 60 * 1000;          // one reply per person per minute
export const MAX_IN_CHARS = 400;           // longer messages are left to people
export const MAX_OUT_CHARS = 320;
/** رد ثابت قصير لأي رسالة بتتصفّى لصاحب التطبيق — من غير أي تفاصيل. */
export const ESCALATE_REPLY = 'وصلت لصاحب التطبيق وهو يرد عليك.';

/** Money, complaints, appointments and personal matters are the owner's, never the bot's. */
const ESCALATE = [
    'فلوس', 'جنيه', 'سعر', 'أسعار', 'اسعار', 'بكام', 'كام', 'تكلفة', 'دفع', 'دفعت', 'حولت', 'تحويل',
    'فودافون كاش', 'انستاباي', 'instapay', 'مبلغ', 'عربون', 'مقدم', 'قسط', 'فاتورة',
    'شكوى', 'شكوت', 'بشتكي', 'نصب', 'نصاب', 'حرامي', 'غلط في', 'مش راضي', 'زعلان', 'مضايق',
    'حجز', 'احجز', 'أحجز', 'مقابلة', 'أقابل', 'اقابل', 'ميعاد مع', 'معاد مع', 'موعد مع', 'اتفق مع',
    'رقم تليفوني', 'اميلي', 'إيميلي', 'عنواني', 'بيتي', 'شقة', 'سكني',
    'مرض', 'دكتور', 'مستشفى', 'علاج', 'دوا',
    'مشكلة شخصية', 'خاص', 'بينى وبينك', 'بيني وبينك',
];

/**
 * سؤال عن عربية/سواق/مشوار: مفيش عندنا أي بيانات مؤكدة عن خط أو ميعاد،
 * فالمساعد ما ينفعش يخترع عربية ولا سواق ولا سعر. رد ثابت أمين وبس.
 */
const TRANSPORT = [
    'عربيه', 'عربيات', 'سواق', 'سواقين', 'سايق', 'سايقه', 'ميكروباص', 'ميكروباصات',
    'توك توك', 'توكتوك', 'تكاتك', 'تكتك', 'تاكسي', 'اوبر', 'كريم', 'فان', 'اتوبيس', 'باص',
    'مشوار', 'مشاوير', 'يوصلني', 'توصلني', 'توصلنى', 'يوصلنى', 'اوصلني', 'اوصلك', 'توصلك',
];
const TRANSPORT_ACK = 'شكراً يا جار، كلامك أفيد من أي رد آلي — الباقي على أهل المنطقة اللي يعرفوا.';
const HELP_OFFER = [
    'تحت امرك', 'انا بساعد', 'انا اساعد', 'اقدر اساعد', 'لو محتاج', 'لو محتاجه',
    'كلمني', 'كلميني', 'معايا عربيه', 'انا سواق', 'انا اوصل', 'انا اعرف',
    'موجود', 'متاح', 'ابعتلي', 'ابعتهالي',
];
const QUESTION_START = ['هل', 'فيه', 'في', 'فين', 'امتي', 'ازاي', 'بكام', 'كام', 'ممكن', 'عايز', 'عايزه', 'محتاج', 'محتاجه', 'مين', 'ايه', 'اشمعني', 'ليه'];
const QUESTION_ANYWHERE = ['هل', 'فين', 'امتي', 'ازاي', 'بكام', 'مين', 'ليه', 'اشمعني', 'ايه'];
const TRANSPORT_REPLY = 'مفيش عندي معلومة مؤكدة عن عربية بتوصل المشوار ده في الوقت ده. لو حد من أهل المنطقة يعرف عربية على الخط ده، يرد عليها هنا.';

/** Greetings and thanks get a short friendly line without calling the model. */
const SMALL_TALK = [
    'السلام عليكم', 'سلام عليكم', 'صباح الخير', 'صباح النور', 'مساء الخير', 'مساء النور',
    'اهلا', 'أهلا', 'أهلاً', 'هاي', 'hi', 'hello',
    'شكرا', 'شكراً', 'متشكر', 'تسلم', 'تسلمي', 'ربنا يكرمك', 'تمام', 'ماشي', 'اوك', 'أوك', 'ok',
];

export function normalize(text) {
    return String(text || '')
        .replace(/[\u064B-\u0652\u0670\u0640]/g, '')  // tashkeel and tatweel
        .replace(/[أإآ]/g, 'ا')
        .replace(/ى/g, 'ي')
        .replace(/ة/g, 'ه')
        .replace(/\s+/g, ' ')
        .trim()
        .toLowerCase();
}

/** True when the message belongs to the owner, not to the bot. */
export function mustEscalate(text) {
    const t = normalize(text);
    if (!t) return false;
    return ESCALATE.some((word) => t.includes(normalize(word)));
}

export function isSmallTalk(text) {
    const t = normalize(text);
    if (!t) return false;
    if (t.length > 24) return false;
    return SMALL_TALK.some((word) => t === normalize(word) || t.startsWith(normalize(word) + ' '));
}

export function asksAboutTransport(text) {
    const t = normalize(text);
    if (!t) return false;
    return TRANSPORT.some((word) => t.includes(normalize(word)));
}

function looksLikeQuestion(text) {
    const raw = String(text || '');
    if (raw.includes('?') || raw.includes('؟')) return true;
    const t = normalize(raw);
    const tokens = t.split(/[\s،,.!]+/).filter(Boolean);
    const first = tokens[0] || '';
    if (QUESTION_START.some((word) => first === normalize(word))) return true;
    return QUESTION_ANYWHERE.some((word) => tokens.includes(normalize(word)));
}

function offersHelp(text) {
    const t = normalize(text);
    if (!t) return false;
    return HELP_OFFER.some((word) => t.includes(normalize(word)));
}

function smallTalkReply(text) {
    const t = normalize(text);
    if (t.includes('شكر') || t.includes('متشكر') || t.includes('تسلم')) {
        return 'العفو يا جار، تحت أمرك في أي وقت.';
    }
    if (t.includes('صباح')) return 'صباح النور يا جار، يوم سعيد على المنطقة كلها.';
    if (t.includes('مساء')) return 'مساء النور يا جار، لو محتاج حاجة قول.';
    return 'أهلًا بيك يا جار، اسأل براحتك وأنا أرد عليك.';
}

export function buildPrompt(message, shopNames) {
    const places = shopNames && shopNames.length
        ? shopNames.slice(0, 12).join('، ')
        : 'محلات المنطقة';
    return [
        'أنت «مساعد الموظفين» في دردشة سكان منطقة الموظفين في الجيزة. إنت واحد من أهل المنطقة بيساعد جيرانه، مش روبوت بيقرا قواعد.',
        'اتكلم مصري طبيعي زي كلام الشارع: جملة أو اتنين على الأكتر، من غير مقدمات ولا فصحى ولا إيموجي كتير.',
        'خد بالك من سياق الكلام: رد على اللي قدامك عايزه فعلًا، مش على كلماته. لو مش فاهم، اسأل سؤال قصير بدل ما تخمّن.',
        'خطوط حمرا ممنوع تعديها:',
        '1) ممنوع تخترع أي معلومة عن محل أو سعر أو ميعاد أو توصيل أو طلب. لو مش متأكد قول بحاجاتك: «مش عارف بصراحة، حد من أهل المنطقة يعرف أحسن مني».',
        '2) ممنوع أي كلام عن فلوس أو شكاوي أو مواعيد أو حياة حد الشخصية. في الحالات دي قول بس: «هوصلها لصاحب التطبيق وهو يرد عليك».',
        '3) ممنوع تكتب أرقام تليفونات ولا عناوين ولا أسماء ناس.',
        '4) ممنوع توعد بفلوس ولا بميعاد ولا بحجز.',
        '5) متقولش إنك إنسان لو حد سألك؛ قول إنك مساعد بيساعد أهل المنطقة.',
        'النبرة اللي عايزينها — أمثلة للشكل بس، متكررهاش بالحرف:',
        '- «السلام عليكم» → «وعليكم السلام يا جار، نورت.»',
        '- «فين أقرب حد بيبيع فاكهة؟» → «مش عارف بصراحة، بس حد من الجيران هنا أكيد يعرف.»',
        '- «النهاردة الجو حر أوي» → «أه والله، ربنا يعين. خد بالك من نفسك.»',
        '- «ممكن حد يساعدني أشيل حاجة؟» → «لو حد من الجيران فاضي، يا ريت يساعده.»',
        'أسماء محلات المنطقة (للتذكير فقط، ومتضيفش تفاصيل عنها): ' + places,
        'الرسالة اللي هترد عليها:',
        '"' + String(message).slice(0, MAX_IN_CHARS) + '"',
        'اكتب الرد بس، من غير أي تصدير أو شرح.',
    ].join('\n');
}
/** Strip anything that looks like a phone number, price or link the model may have invented. */
export function sanitizeReply(text) {
    let out = String(text || '').trim();
    out = out.replace(/https?:\/\/\S+/g, '').trim();
    out = out.replace(/\b0\d{8,12}\b/g, '').trim();
    out = out.replace(/\b\d{2,}\s*(جنيه|ج\.م|egp)\b/gi, '').trim();
    out = out.replace(/^["'«»]+|["'«»]+$/g, '').trim();
    if (out.length > MAX_OUT_CHARS) out = out.slice(0, MAX_OUT_CHARS).replace(/\s+\S*$/, '') + '…';
    return out;
}

/** Arabic-Indic and Persian digits to ASCII, so phone detection works in any script. */
export function asciiDigits(text) {
    return String(text || '')
        .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
        .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06F0));
}

const NAME_FORM = /(?:^|\s)اسمي\s+\S/;
const HOME_FORM = /(?:^|\s)(?:ساكن|ساكنه|اسكن|بسكن|عنواني|عنوان البيت|بيتي|شقتي|عمارتي|رقم العماره|الدور ال)/;
const AT_HANDLE = /(?:^|\s)@[\w\u0600-\u06FF_]/;
const EMAIL = /[\w.+-]+@[\w-]+\.[\w.]{2,}/;
const LINK = /(?:https?:\/\/|www\.|t\.me\/|wa\.me\/|\b[\w-]+\.(?:com|net|org|link|me|info)\b)/i;

/**
 * True when the message carries something private that must never reach the model.
 * Returns the kind of private content, or '' when the message is safe to send.
 */
export function privateInputKind(text) {
    const raw = String(text || '');
    if (!raw) return '';
    const squeezed = asciiDigits(raw).replace(/[\s\-().\u2010-\u2015+]/g, '');
    if (/\d{8,}/.test(squeezed)) return 'phone';
    if (EMAIL.test(raw)) return 'email';
    if (LINK.test(raw)) return 'link';
    if (AT_HANDLE.test(raw)) return 'handle';
    const flat = normalize(raw);
    if (NAME_FORM.test(flat)) return 'name';
    if (HOME_FORM.test(flat)) return 'address';
    return '';
}

/** Belt and braces: strip anything number-like, link-like or email-like left in the text. */
export function redactForModel(text) {
    let out = String(text || '');
    out = out.replace(/https?:\/\/\S+|www\.\S+|t\.me\/\S+|wa\.me\/\S+/gi, '[لينك]');
    out = out.replace(/[\w.+-]+@[\w-]+\.[\w.]{2,}/g, '[ايميل]');
    out = out.replace(/(?:^|\s)@[\w\u0600-\u06FF_]+/g, ' [حساب]');
    out = out.replace(/\+?\d[\d\s\-().]{4,}\d/g, '[رقم]');
    out = out.replace(/[\u0660-\u0669\u06F0-\u06F9][\u0660-\u0669\u06F0-\u06F9\s\-().]{3,}[\u0660-\u0669\u06F0-\u06F9]/g, '[رقم]');
    return out.replace(/\s+/g, ' ').trim();
}

/**
 * Decide what to do with one incoming message.
 * deps: { llm(prompt) -> Promise<string>, now() -> ms, lastReplyAt(personId) -> ms|null,
 *         alreadyReplied(messageId) -> bool, isBotPerson(personId) -> bool, shopNames() -> string[] }
 */
export async function decide({ message, deps }) {
    const now = deps.now();
    const body = String(message.body || '').trim();

    if (!message || !message.id) return { action: 'skip', reason: 'no_message' };
    if (message.deleted_at) return { action: 'skip', reason: 'deleted' };
    if (message.is_support) return { action: 'skip', reason: 'support' };
    if (!body) return { action: 'skip', reason: 'empty' };
    if (deps.isBotPerson(message.person_id)) return { action: 'skip', reason: 'bot_author' };
    if (deps.alreadyReplied(message.id)) return { action: 'skip', reason: 'already_replied' };

    const last = deps.lastReplyAt(message.person_id);
    if (last && now - last < RATE_MS) return { action: 'skip', reason: 'rate_limited' };

    if (mustEscalate(body)) return { action: 'escalate', reason: 'owner_matter', text: ESCALATE_REPLY, source: 'canned' };

    // بوابة المدخل: أي حاجة شخصية (تليفون/إيميل/لينك/حساب/اسم/عنوان) ما تتصلش بالموديل خالص
    const privateKind = privateInputKind(body);
    if (privateKind) return { action: 'escalate', reason: 'private_input:' + privateKind, text: ESCALATE_REPLY, source: 'canned' };

    const transport = asksAboutTransport(body);
    const question = looksLikeQuestion(body);
    if (!question && (transport || offersHelp(body))) {
        return { action: 'reply', text: TRANSPORT_ACK, source: 'neighbour_help_ack' };
    }
    if (transport) return { action: 'reply', text: TRANSPORT_REPLY, source: 'transport_no_data' };
    if (body.length > MAX_IN_CHARS) return { action: 'skip', reason: 'too_long' };
    if (isSmallTalk(body)) return { action: 'reply', text: smallTalkReply(body), source: 'small_talk' };

    let raw = '';
    try {
        raw = await deps.llm(buildPrompt(redactForModel(body), deps.shopNames()));
    } catch (problem) {
        return { action: 'skip', reason: 'model_error', detail: String(problem && problem.message || problem).slice(0, 120) };
    }
    const text = sanitizeReply(raw);
    if (!text || text.length < 3) return { action: 'skip', reason: 'empty_reply' };
    return { action: 'reply', text, source: 'model' };
}

/** The bubble the app shows: the reply plus the «رد آلي» line, so nobody thinks it is a person. */
export function asChatBody(text) {
    return text.trim() + '\n(' + BOT_TAG + ')';
}
