-- رد آلي في الدرشة العامة — «مساعد الموظفين»
-- يُنفَّذ مرة واحدة على مشروع mawzafin. لا يمس أي جدول موجود غير إضافة عمود/جدول جديد
-- وتريجر على chat_messages (نفس الجدول اللي فيه تريجر الإشعارات).

-- 1) حساب المساعد: صف في people بدون توكن (محدش يقدر يسجل دخول بيه).
insert into mawzafin.people (name, token_hash, is_owner)
select 'مساعد الموظفين', null, false
where not exists (select 1 from mawzafin.people where name = 'مساعد الموظفين' and token_hash is null);

-- 2) سجل الردود: صف واحد لكل رسالة (يمنع التكرار) + وقت الرد للحد الزمني.
create table if not exists mawzafin.chat_ai_replies (
    id uuid primary key default gen_random_uuid(),
    message_id text not null unique references mawzafin.chat_messages(id) on delete cascade,
    person_id uuid references mawzafin.people(id) on delete set null,
    outcome text not null,            -- reply | skip | escalate
    reason text,
    reply_id text references mawzafin.chat_messages(id) on delete set null,
    created_at timestamptz not null default now()
);
create index if not exists chat_ai_replies_person_idx on mawzafin.chat_ai_replies (person_id, created_at desc);
alter table mawzafin.chat_ai_replies enable row level security;   -- مفيش سياسات: الـservice role بس

-- 3) الإرسال للفنكشن. pg_net متاح افتراضيًا في Supabase؛ لو مش متاح:
--    create extension if not exists pg_net;
create extension if not exists pg_net;

create or replace function mawzafin.chat_ai_dispatch() returns trigger
language plpgsql security definer set search_path to 'mawzafin' as $$
declare
    v_url text := coalesce(current_setting('app.chat_ai_url', true), '');
    v_secret text := coalesce(current_setting('app.chat_ai_secret', true), '');
begin
    -- ردود المساعد نفسه ما تشغّلش نفسها، والدعم مش داخل في اللعبة
    if coalesce(new.is_support, false) then return new; end if;
    if exists (select 1 from mawzafin.people p where p.id = new.person_id and p.name = 'مساعد الموظفين' and p.token_hash is null) then
        return new;
    end if;
    if length(coalesce(new.body, '')) < 2 then return new; end if;
    if v_url = '' then return new; end if;   -- مفيش عنوان = مفيش رد آلي (الميزة مقفولة)

    perform net.http_post(
        url := v_url,
        headers := jsonb_build_object('Content-Type', 'application/json', 'x-chat-secret', v_secret),
        body := jsonb_build_object('message_id', new.id),
        timeout_milliseconds := 8000
    );
    return new;
end $$;

drop trigger if exists chat_ai_on_message on mawzafin.chat_messages;
create trigger chat_ai_on_message after insert on mawzafin.chat_messages
for each row execute function mawzafin.chat_ai_dispatch();

-- 4) التشغيل/الإيقاف من غير ما نلمس الكود:
--    تشغيل:  alter database postgres set app.chat_ai_url = 'https://umzqomxicvgaztnfdnqv.supabase.co/functions/v1/chat-ai';
--            alter database postgres set app.chat_ai_secret = '<نفس CHAT_AI_SECRET>';
--    إيقاف:  alter database postgres reset app.chat_ai_url;

-- 2026-12-22: المهلة بقت 15000 مللي بدل 8000، واتضاف جدول المحاولات + دالة إعادة محاولة + كرون كل دقيقتين،
-- بعد ما رسالة حقيقية في الدرشة ضاعت لأن الفنكشن (cold start) عدّى الـ8 ثواني ومحدش رد عليها.
create table if not exists mawzafin.chat_ai_attempts (
    message_id text primary key references mawzafin.chat_messages(id) on delete cascade,
    attempts int not null default 1,
    last_at timestamptz not null default now()
);
-- mawzafin.chat_ai_retry(): بتبعت تاني لأي رسالة في آخر 20 دقيقة ملهاش صف في chat_ai_replies وأقل من 3 محاولات.
-- select cron.schedule('chat-ai-retry', '*/2 * * * *', 'select mawzafin.chat_ai_retry();');
