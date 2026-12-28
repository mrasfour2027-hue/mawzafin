import React from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { ScreenBoundary, watchForBlankApp } from './boundary';
import { applyTheme, readTheme } from './theme';
import './style.css';

applyTheme(readTheme());

// شاشة البداية: تتشال بعد أول رسم للتطبيق (بـ fade بسيط)، وبعد ٣ ثواني كحد أقصى
// لو حصل أي تعطيل، عشان الصورة ما تحبسش حد قدامها.
function dropSplash() {
    const splash = document.getElementById('splash');
    if (!splash) return;
    splash.classList.add('is-gone');
    window.setTimeout(() => splash.remove(), 400);
}

const mount = document.getElementById('root');
if (mount) {
    watchForBlankApp();
    createRoot(mount).render(
        <ScreenBoundary>
            <App />
        </ScreenBoundary>,
    );
    window.setTimeout(dropSplash, 600);
    window.setTimeout(dropSplash, 3000);
}
