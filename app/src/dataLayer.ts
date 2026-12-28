/**
 * The app's single data boundary.
 *
 * Everything the app reads or writes goes through this module. Screens never
 * touch storage or the network: they read `ctx.state` and call `ctx.update(...)`,
 * and `ctx.update` is the one write path in the app.
 *
 * Today it is backed by the shared Supabase database (schema `mawzafin`, see
 * supabaseLayer.ts), so every phone sees the same data. Swapping the backend
 * later means implementing this same `StateAdapter` contract elsewhere and
 * pointing `dataLayer` at it. No screen changes.
 */
import { useServerState } from './supabaseLayer';
import type { AppState } from './store';

export type SavedState = { ready: boolean; message: string };

export type StateAdapter = {
    /** 'local' means the device is the only copy; 'server' means a shared backend. */
    kind: 'local' | 'server';
    /** Honest, user-facing description of where the data lives. */
    storageLabel: string;
    /** The one hook the app uses to hold its state. */
    useState<S>(key: string, initial: S): [S, (next: S) => void, SavedState];
};

/** Bumped whenever the saved shape changes. */
export const STATE_KEY = 'mawzafin.state.v5';

const serverAdapter: StateAdapter = {
    kind: 'server',
    storageLabel: 'متصل بقاعدة بيانات منطقتنا، وكل اللي بتكتبه بيتحفظ على السيرفر',
    useState<S>(key: string, initial: S) {
        return useServerState(key, initial as AppState) as unknown as [S, (next: S) => void, SavedState];
    },
};

export const dataLayer: StateAdapter = serverAdapter;
