-- v76: إيقاف أي رد أوتوماتيك من الدعم على رسايل الناس
-- 1) support_ai_on_message كان بينادي support_ai_dispatch (رد AI أوتوماتيكي)
-- 2) support_bot_caption_tg كان بيرد برسالة الترحيب «أهلاً بحضرتك...» على أول رسالة
-- الدالتين باقيتين زي ما هما؛ بنشيل الـ triggers بس. push_support (إشعار الشخص لما صاحب التطبيق يرد) و support_notify_on_message (تنبيه صاحب التطبيق بالرسايل الجديدة) شغالين زي ما هما.

DROP TRIGGER IF EXISTS support_ai_on_message ON mawzafin.support_messages;
DROP TRIGGER IF EXISTS support_bot_caption_tg ON mawzafin.support_messages;
