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
    // التدرّج اللي فوق الصندوق بيتشغّل بس لما تكون بتقرا فوق: أول رسالة في الخيط
    // بتفضل كاملة، والرسالة اللي بتزحلق تحت الهيدر بتخفّ بنعومة بدل ما تتقطع.
    useEffect(() => {
        const box = ref.current;
        if (!box) return;
        const sync = () => box.classList.toggle('is-scrolled', box.scrollTop > 6);
        sync();
        box.addEventListener('scroll', sync, { passive: true });
        return () => box.removeEventListener('scroll', sync);
    });
    return ref;
}
