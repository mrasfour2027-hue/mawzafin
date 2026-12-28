import { useRef } from 'react';

/**
 * Guards a write handler against a rapid double tap.
 *
 * A double tap on a submit button used to fire the handler twice before the
 * panel closed, which wrote the same thing to the server twice (two shops,
 * two offers, two reports). Every write button wraps its handler with this.
 */
export function useOnce() {
    const busy = useRef(false);
    return <T extends (...args: never[]) => void>(fn: T) => ((...args: never[]) => {
        if (busy.current) return;
        busy.current = true;
        try {
            fn(...args);
        } finally {
            window.setTimeout(() => { busy.current = false; }, 1200);
        }
    }) as T;
}
