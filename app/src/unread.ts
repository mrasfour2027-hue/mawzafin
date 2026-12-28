/**
 * The green dot on the chat tab. It is a plain unread marker kept on the device:
 * the newest message timestamp this person has already looked at, per chat.
 * Nothing about it goes to the server and no notification is sent.
 */
const KEY = 'mawzafin.seen.v1';
export const SEEN_EVENT = 'mawzafin:seen';

export type Seen = { chat: string; ride: string };

export function readSeen(): Seen {
    try {
        const raw = window.localStorage.getItem(KEY);
        if (!raw) return { chat: '', ride: '' };
        const parsed = JSON.parse(raw) as Partial<Seen>;
        return { chat: parsed.chat ?? '', ride: parsed.ride ?? '' };
    } catch (problem) {
        return { chat: '', ride: '' };
    }
}

/** False until this device has stored a marker once, so a fresh install is not flooded with old dots. */
export function hasMarker(): boolean {
    try {
        return Boolean(window.localStorage.getItem(KEY));
    } catch (problem) {
        return true;
    }
}

export function markSeen(kind: keyof Seen, iso: string | undefined): void {
    if (!iso) return;
    const current = readSeen();
    if (current[kind] && current[kind] >= iso) return;
    const next: Seen = { ...current, [kind]: iso };
    try {
        window.localStorage.setItem(KEY, JSON.stringify(next));
        window.dispatchEvent(new CustomEvent(SEEN_EVENT));
    } catch (problem) {
        // no storage: the dot simply starts clean next time
    }
}

/** The newest timestamp in a thread, own messages included: that is what "caught up" means. */
export function newestAt(messages: { at?: string }[]): string | undefined {
    return messages.reduce<string | undefined>((latest, message) => {
        if (!message.at) return latest;
        return !latest || message.at > latest ? message.at : latest;
    }, undefined);
}

/** True when somebody else wrote something newer than the last time this chat was opened. */
export function hasNewerFromOthers(messages: { at?: string; mine?: boolean }[], seen: string): boolean {
    return messages.some((message) => !message.mine && message.at && message.at > seen);
}
