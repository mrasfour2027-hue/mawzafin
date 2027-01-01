-- v87: الدردشة والمحلات بيتقروا من منطقة واحدة بس
--
-- كان في `app_state_impl` استثناء لصاحب التطبيق: لو مفيش `p_area` مبعوتة،
-- كان بيرجّع كل المناطق مخلوطة في نفس الليستة (دردشة الموظفين كانت بتبان فيها
-- رسالة من خورشيد، والمحلات كانت ٣٢ محل من منطقتين).
--
-- الإصلاح: الاستثناء اتشال، والفلتر بقى `m.area = coalesce(nullif(p_area, ''), v_area)`
-- للدردشة، ونفس الحاجة للمحلات والعروض. والكلاينت بقى يبعت `p_area` دايمًا
-- (`runtime.viewArea || runtime.myArea`) عشان الهيدر والقراءة يتكلموا عن نفس المنطقة.
--
-- الملف ده بيتطبّق مرة واحدة على الدالة الحالية، ولو الاستثناء مش موجود مش بيعمل حاجة.

do $do$
declare
  d text;
  n text;
begin
  d := pg_get_functiondef('mawzafin.app_state_impl(text,text)'::regprocedure);
  n := replace(d, '(v_owner and (p_area is null or p_area = ''''))', '(false)');
  n := replace(n,
               '((v_owner and (p_area is null or p_area = '''')) or m.area = v_area)',
               'm.area = coalesce(nullif(p_area, ''''), v_area)');
  n := replace(n,
               '((v_owner and (p_area is null or p_area = '''')) or s.area = v_area)',
               's.area = coalesce(nullif(p_area, ''''), v_area)');
  if n <> d then
    execute n;
  end if;
end $do$;
