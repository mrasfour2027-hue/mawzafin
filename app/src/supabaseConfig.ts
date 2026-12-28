/**
 * إعدادات الاتصال بمشروع Supabase.
 *
 * القيم بتتقرأ من ملف .env وقت البناء (شوف .env.example في جذر المشروع) — مش
 * مكتوبة هنا، عشان الملف ده يفضل قابل للمشاركة من غير أي مفتاح حقيقي.
 *
 * مفيش قيم افتراضية وهمية: البيلد بيرفض يبني لو VITE_SUPABASE_URL أو
 * VITE_SUPABASE_ANON_KEY ناقصين (شوف vite.config.ts)، عشان ما ينشرش بيلد
 * برابط أو مفتاح مزيف ويقع على الناس.
 */
const env = (import.meta as unknown as { env?: Record<string, string> }).env ?? {};

export const SUPABASE_URL = env.VITE_SUPABASE_URL ?? '';
export const SUPABASE_KEY = env.VITE_SUPABASE_ANON_KEY ?? '';
export const SUPABASE_SCHEMA = 'mawzafin';
export const SUPABASE_CONFIG_OK = SUPABASE_URL !== '' && SUPABASE_KEY !== '';
