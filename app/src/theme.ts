/** المود الفاتح/الداكن: محفوظ على الجهاز نفسه (localStorage)، ومش بيتزامن مع الحساب. */
const KEY = 'mawzafin.theme.v1';

export type Theme = 'light' | 'dark';

export function readTheme(): Theme {
    try {
        return localStorage.getItem(KEY) === 'dark' ? 'dark' : 'light';
    } catch {
        return 'light';
    }
}

export function applyTheme(theme: Theme): void {
    try {
        document.documentElement.setAttribute('data-theme', theme);
    } catch {
        /* ignore */
    }
}

export function saveTheme(theme: Theme): void {
    try {
        localStorage.setItem(KEY, theme);
    } catch {
        /* ignore */
    }
    applyTheme(theme);
}
