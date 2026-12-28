import { useEffect, useRef } from 'react';

/**
 * أي صندوق رسايل ينزل على آخر رسالة أول ما يفتح، وكل ما تيجي رسالة جديدة
 * وهو مفتوح. بيتنفّذ على المونتاج وبعد 120ms (عشان الخط والصور تاخد مكانها).
 */
export function useStickToBottom<T extends HTMLElement>(...deps: unknown[]) {
    const ref = useRef<T | null>(null);
    useEffect(() => {
        const jump = () => {
            const box = ref.current;
            if (box) box.scrollTop = box.scrollHeight;
        };
        jump();
        const timer = window.setTimeout(jump, 120);
        return () => window.clearTimeout(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, deps);
    return ref;
}
