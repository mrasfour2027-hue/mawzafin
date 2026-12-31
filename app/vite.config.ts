import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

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

  
// مانيفست النسخة: مصدر واحد. الأرقام والملاحظات من public/version.json،
// واللينك والحجم والبصمة بيتحسبوا من الـAPK اللي بيتحط في public وقت البيلد،
// عشان جيتهاب وسيرج مايختلفوش أبدًا.
const versionManifest = {
  name: 'version-manifest',
  closeBundle() {
    const root = process.cwd();
    const apkPath = resolve(root, 'public/mawzafin.apk');
    const outPath = resolve(root, 'dist/version.json');
    if (!existsSync(apkPath) || !existsSync(outPath)) return;
    const base = JSON.parse(readFileSync(resolve(root, 'public/version.json'), 'utf8'));
    const apk = readFileSync(apkPath);
    const full = {
      versionCode: base.versionCode,
      versionName: base.versionName,
      apkUrl: 'https://mrasfour2027-hue.github.io/mawzafin/mawzafin.apk',
      size: apk.length,
      sha256: createHash('sha256').update(apk).digest('hex'),
      published: base.published || '',
      notes: base.notes || '',
    };
    writeFileSync(outPath, JSON.stringify(full, null, 2) + '\n');
  },
};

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
    plugins: [react(), previewHead, versionManifest],
    build: { outDir: 'dist', assetsDir: 'assets', emptyOutDir: true },
  };
});
