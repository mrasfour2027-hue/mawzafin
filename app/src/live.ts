/**
 * Live updates.
 *
 * The server drops one tiny row in `mawzafin.live_signal` for every change
 * (chat, shops, offers, rides, reviews, people...). This module listens on that
 * one table over Realtime and calls back, so screens refresh themselves instead
 * of the page being reloaded. The signal carries no private data: just the name
 * of the table that changed.
 */
import { createClient, type RealtimeChannel, type SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_KEY, SUPABASE_SCHEMA, SUPABASE_URL } from './supabaseConfig';

type Listener = () => void;

const SIGNAL_TABLE = 'live_signal';

let client: SupabaseClient | null = null;
let channel: RealtimeChannel | null = null;
let listener: Listener | null = null;
let debounce: number | null = null;
let retryTimer: number | null = null;
let retryDelay = 1500;
let stopped = true;

/** Read by the diagnostics screen and the console; never shown as raw numbers. */
export const liveStatus = {
    connected: false,
    events: 0,
    lastEventAt: '',
    tables: {} as Record<string, number>,
    note: 'idle',
};

// Diagnostics: the counters below are what «هل اللايف شغال؟» is answered with.
try {
    (window as unknown as { __mzLive?: typeof liveStatus }).__mzLive = liveStatus;
} catch {
    // a sandboxed viewer without a window object
}

function fire(table: string) {
    liveStatus.events += 1;
    liveStatus.lastEventAt = new Date().toISOString();
    liveStatus.tables[table] = (liveStatus.tables[table] ?? 0) + 1;
    if (debounce !== null) window.clearTimeout(debounce);
    // A burst (a shop plus its offers plus a review) is one refresh, not five.
    debounce = window.setTimeout(() => {
        debounce = null;
        try {
            listener?.();
        } catch {
            // a screen that throws must not take the channel down with it
        }
    }, 220);
}

function scheduleRetry() {
    if (stopped || retryTimer !== null) return;
    retryTimer = window.setTimeout(() => {
        retryTimer = null;
        subscribe();
    }, retryDelay);
    retryDelay = Math.min(retryDelay * 2, 20000);
}

function subscribe() {
    if (!client || stopped) return;
    if (channel) {
        void client.removeChannel(channel);
        channel = null;
    }
    channel = client
        .channel('mawzafin-live')
        .on(
            'postgres_changes',
            { event: 'INSERT', schema: SUPABASE_SCHEMA, table: SIGNAL_TABLE },
            (payload) => {
                const row = payload.new as { table_name?: string } | null;
                fire(row?.table_name || 'unknown');
            },
        )
        .subscribe((status) => {
            liveStatus.note = status;
            if (status === 'SUBSCRIBED') {
                liveStatus.connected = true;
                retryDelay = 1500;
                console.info('[mawzafin] live: subscribed');
                return;
            }
            if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
                liveStatus.connected = false;
                console.info(`[mawzafin] live: ${status}`);
                scheduleRetry();
            }
        });
}

export function startLive(onChange: Listener) {
    listener = onChange;
    stopped = false;
    if (!client) {
        client = createClient(SUPABASE_URL, SUPABASE_KEY, {
            auth: { persistSession: false },
            // Realtime only: the app's data reads and writes stay on their own RPC path.
            realtime: { params: { eventsPerSecond: 5 } },
        });
    }
    subscribe();
}

/** Back in the foreground: a socket can die silently while the app is asleep. */
export function resubscribeLive() {
    if (stopped) return;
    if (retryTimer !== null) {
        window.clearTimeout(retryTimer);
        retryTimer = null;
    }
    retryDelay = 1500;
    if (liveStatus.connected && channel) return;
    subscribe();
}

export function stopLive() {
    stopped = true;
    if (debounce !== null) {
        window.clearTimeout(debounce);
        debounce = null;
    }
    if (retryTimer !== null) {
        window.clearTimeout(retryTimer);
        retryTimer = null;
    }
    if (client && channel) void client.removeChannel(channel);
    channel = null;
    liveStatus.connected = false;
    liveStatus.note = 'stopped';
}
