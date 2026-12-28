// لوحة واحدة في المرة: أي لوحة بتتفتح بتقفل اللي قبلها، وأي انتقال لشاشة تانية بيقفل الكل.
const closers = new Set<() => void>();

export function registerPanel(close: () => void) {
    closers.forEach((other) => {
        if (other !== close) other();
    });
    closers.add(close);
}

export function unregisterPanel(close: () => void) {
    closers.delete(close);
}

export function closeAllPanels() {
    const open = [...closers];
    closers.clear();
    open.forEach((close) => close());
}
