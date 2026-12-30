-- v83: إصلاحات أمنية سريعة (اتطبقّت على قاعدة البيانات 2026-12-30)
-- 1) app_state_impl: من غير جلسة صحيحة مفيش fallback لمنطقة 'mawzafin' — بيرجع فاضي بدل ما يسرّب محلات وشات منطقة الموظفين لأي حد.
-- 2) craft_public / reg_public / driver_public / broker_public: لازم جلسة صحيحة (p_token)؛ من غيرها بترجع []. (قبل كده _pid الغلط كان بيرجّع منطقة الموظفين افتراضي.)
-- 3) craft_public و reg_public: اتضاف search_path ('mawzafin','extensions') — كانوا SECURITY DEFINER من غيره.
-- 4) sign_in_phone: جهاز داخل بحساب مش بيتنقل لحساب تاني بمجرد ما يتبعت رقم تليفون (اتصلح المنطق).
-- 5) sign_in_v2: مش بيكتب رقم على الحساب لو الرقم مستخدم على حساب تاني (منع تكرار الأرقام من مسار الدخول).
-- 6) RLS اتفعّل على جدول النسخة الاحتياطية _support_fn_backup، وسحب تنفيذ _area_of من public/anon/authenticated.
-- ملاحظة: باقي الدوال في السكيما ممنوح لها PUBLIC EXECUTE افتراضيًا — أي منع لازم يبقى REVOKE ... FROM PUBLIC.

-- (نفس جسم الدوال المطبّق على القاعدة — راجع Supabase function definitions لمطابقة الحرف)
-- REVOKE التنفيذ من PUBLIC أولًا عشان منع anon يشتغل فعلًا:
revoke execute on function mawzafin._area_of(uuid) from public, anon, authenticated;
