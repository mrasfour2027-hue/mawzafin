import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

const today = new Date();
const buildDate = `${String(today.getDate()).padStart(2, '0')}-${String(today.getMonth() + 1).padStart(2, '0')}-${today.getFullYear()}`;

export default defineConfig(({ mode }) => {
  // البيلد ما يطلعش أبدًا بمفتاح وهمي: لو .env ناقص، البناء يفشل بصوت عالي
  // بدل ما ينشر رابط YOUR-PROJECT ويقع على الناس.
  const env = loadEnv(mode, process.cwd(), '');
  const url = env.VITE_SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
  const key = env.VITE_SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';
  if (!url || !key) {
    throw new Error('VITE_SUPABASE_URL و VITE_SUPABASE_ANON_KEY لازم يكونوا متظبطين في .env قبل البناء');
  }

  // نسخة التجربة: noindex + دخول تلقائي بحساب «زائر» عشان صاحب الشغل يفتح ويجرّب
  // من غير ما يسجّل رقمه. البيلد العادي (اللايف) مبيتأثرش بأي حاجة من دي.
  const preview = (env.VITE_PREVIEW_AD || process.env.VITE_PREVIEW_AD) === '1';
  const previewToken = env.VITE_PREVIEW_TOKEN || process.env.VITE_PREVIEW_TOKEN || '';

  const previewHead = {
    name: 'preview-head',
    transformIndexHtml(html: string) {
      if (!preview) return html;
      const seed = previewToken
        ? `<script>try{if(!localStorage.getItem('mawzafin.session.v2')){localStorage.setItem('mawzafin.session.v2',JSON.stringify({token:'${previewToken}',name:'زائر 2'}));}}catch(e){}</script>`
        : '';
      return html
        .replace('<meta name="viewport"', '<meta name="robots" content="noindex,nofollow" />\n    <meta name="viewport"')
        .replace('</head>', `${seed}\n  </head>`);
    },
  };

  return {
    base: './',
    define: { __BUILD_DATE__: JSON.stringify(buildDate) },
    plugins: [react(), previewHead],
    build: { outDir: 'dist', assetsDir: 'assets', emptyOutDir: true },
  };
});
