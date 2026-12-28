import React from 'react';

/**
 * The last line of defence: if any screen throws while it draws, the person sees a
 * short message and a way out instead of a blank white page.
 */
export class ScreenBoundary extends React.Component<{ children: React.ReactNode }, { error: Error | null }> {
    state: { error: Error | null } = { error: null };

    static getDerivedStateFromError(error: Error) {
        return { error };
    }

    componentDidCatch(error: Error) {
        try {
            (window as unknown as { __mwLastError?: string }).__mwLastError = String(error?.stack || error?.message || error);
        } catch {
            // nothing to record
        }
    }

    render() {
        if (!this.state.error) return this.props.children;
        const detail = String(this.state.error?.message || this.state.error || '').slice(0, 120);
        return (
            <div className="mw-crash" dir="rtl">
                <b>حصلت مشكلة في الشاشة</b>
                <p>مفيش حاجة ضاعت. جرّب تاني، ولو المشكلة رجعت اقفل التطبيق وافتحه.</p>
                <div className="mw-crash-actions">
                    <button type="button" className="mw-crash-retry" onClick={() => this.setState({ error: null })}>جرّب تاني</button>
                    <button type="button" className="mw-crash-reload" onClick={() => window.location.reload()}>افتح من جديد</button>
                </div>
                <code className="mw-crash-code">{detail}</code>
            </div>
        );
    }
}

/** A blank page from an error outside React still gets a way back. */
export function watchForBlankApp() {
    const show = () => {
        try {
            const root = document.getElementById('root');
            if (!root) return;
            if (root.getAttribute('data-mw-crash') === '1') return;
            const text = (root.innerText || '').trim();
            if (text.length > 0) return;
            root.setAttribute('data-mw-crash', '1');
            root.innerHTML = '';
            const box = document.createElement('div');
            box.className = 'mw-crash';
            box.setAttribute('dir', 'rtl');
            const title = document.createElement('b');
            title.textContent = 'حصلت مشكلة في الشاشة';
            const line = document.createElement('p');
            line.textContent = 'مفيش حاجة ضاعت. اضغط الزرار تحت.';
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'mw-crash-retry';
            button.textContent = 'افتح من جديد';
            button.addEventListener('click', () => window.location.reload());
            box.appendChild(title);
            box.appendChild(line);
            box.appendChild(button);
            root.appendChild(box);
        } catch {
            // nothing more to do
        }
    };
    window.addEventListener('error', () => window.setTimeout(show, 60));
    window.addEventListener('unhandledrejection', () => window.setTimeout(show, 60));
}
