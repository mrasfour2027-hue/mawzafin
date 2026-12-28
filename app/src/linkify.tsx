import React from 'react';
import { Icon } from './icons';

/**
 * A link in a chat message is shown as one tidy line, never as a wall of URL.
 * The tracking junk that comes with a shared Facebook or Google link is hidden
 * from the eye, and the link still opens the exact address the person sent.
 */
const TRACKING = /^(fbclid|gclid|dclid|msclkid|yclid|igshid|mc_cid|mc_eid|_ga|_gl|ref|ref_src|ref_url|si|spm|share_id|mibextid|rdid|sfnsn|utm_.*)$/i;

const KNOWN_SITES: { match: RegExp; label: string }[] = [
    { match: /(^|\.)facebook\.com$/, label: 'فيسبوك' },
    { match: /(^|\.)fb\.com$/, label: 'فيسبوك' },
    { match: /(^|\.)instagram\.com$/, label: 'إنستجرام' },
    { match: /(^|\.)youtube\.com$/, label: 'يوتيوب' },
    { match: /(^|\.)youtu\.be$/, label: 'يوتيوب' },
    { match: /(^|\.)tiktok\.com$/, label: 'تيك توك' },
    { match: /(^|\.)whatsapp\.com$/, label: 'واتساب' },
    { match: /(^|\.)wa\.me$/, label: 'واتساب' },
    { match: /(^|\.)google\.com$/, label: 'جوجل' },
    { match: /(^|\.)maps\.google\.com$/, label: 'خريطة جوجل' },
    { match: /(^|\.)goo\.gl$/, label: 'خريطة جوجل' },
    { match: /(^|\.)twitter\.com$/, label: 'تويتر' },
    { match: /(^|\.)x\.com$/, label: 'تويتر' },
    { match: /(^|\.)mawzafin\.surge\.sh$/, label: 'تطبيق منطقتنا' },
];

const URL_PATTERN = /https?:\/\/[^\s<>"']+/gi;

/** The address without its tracking parameters, for reading only. */
export function cleanUrl(raw: string): string {
    try {
        const url = new URL(raw);
        const keep = new URLSearchParams();
        url.searchParams.forEach((value, key) => {
            if (!TRACKING.test(key)) keep.append(key, value);
        });
        const query = keep.toString();
        return `${url.origin}${url.pathname}${query ? `?${query}` : ''}`;
    } catch {
        return raw;
    }
}

function siteLabel(raw: string): string {
    try {
        const host = new URL(raw).hostname.replace(/^www\./, '');
        const known = KNOWN_SITES.find((entry) => entry.match.test(host));
        return known ? known.label : host;
    } catch {
        return 'لينك';
    }
}

function shortLabel(raw: string): string {
    try {
        const url = new URL(raw);
        const host = url.hostname.replace(/^www\./, '');
        // a video or a map carries its meaning in a parameter, not in the path
        if (/(^|\.)youtube\.com$/.test(host) && url.searchParams.get('v')) return 'فيديو';
        if (/(^|\.)youtu\.be$/.test(host)) return 'فيديو';
        if (host.indexOf('facebook.com') >= 0 && url.pathname.indexOf('/share/') === 0) return 'بوست';
        if (host.indexOf('facebook.com') >= 0 && url.pathname.indexOf('/groups/') === 0) return 'جروب';
        if (host.indexOf('facebook.com') >= 0 && url.pathname.indexOf('/reel/') === 0) return 'ريل';
        const parts = url.pathname.split('/').filter(Boolean);
        const last = parts.length ? decodeURIComponent(parts[parts.length - 1]) : '';
        const tidy = last.replace(/[-_+]/g, ' ').replace(/\.(html?|php|aspx)$/i, '').trim();
        if (!tidy) return '';
        return tidy.length > 28 ? `${tidy.slice(0, 28)}…` : tidy;
    } catch {
        return '';
    }
}

export type LinkPiece = { kind: 'text'; text: string } | { kind: 'link'; href: string; site: string; label: string };

/** Split one message into plain text and links, in the order the person wrote them. */
export function splitLinks(text: string): LinkPiece[] {
    const pieces: LinkPiece[] = [];
    let cursor = 0;
    const matches = text.matchAll(URL_PATTERN);
    for (const match of matches) {
        const raw = match[0];
        const at = match.index ?? 0;
        if (at > cursor) pieces.push({ kind: 'text', text: text.slice(cursor, at) });
        // a trailing full stop or bracket belongs to the sentence, not to the link
        const trimmed = raw.replace(/[.,،؛)\]}]+$/, '');
        pieces.push({ kind: 'link', href: trimmed, site: siteLabel(trimmed), label: shortLabel(trimmed) });
        cursor = at + trimmed.length;
        if (trimmed.length < raw.length) {
            pieces.push({ kind: 'text', text: raw.slice(trimmed.length) });
            cursor = at + raw.length;
        }
    }
    if (cursor < text.length) pieces.push({ kind: 'text', text: text.slice(cursor) });
    return pieces.filter((piece) => piece.kind === 'link' || piece.text.trim().length > 0);
}

/**
 * Renders a chat message. A link becomes a tappable line with the site's name and
 * a short label; nothing is fetched on the person's behalf to build it.
 */
export function MessageText({ text }: { text: string }) {
    const pieces = splitLinks(text);
    if (!pieces.some((piece) => piece.kind === 'link')) return <p>{text}</p>;
    return (
        <p className="mw-msg-text">
            {pieces.map((piece, index) => piece.kind === 'link' ? (
                <a key={`link-${index}`} className="mw-link" href={piece.href} target="_blank" rel="noreferrer noopener">
                    <Icon name="share" size={13} className="mw-link-icon" />
                    <span className="mw-link-body">
                        <b>{piece.site}</b>
                        {piece.label ? <em>{piece.label}</em> : null}
                    </span>
                </a>
            ) : (
                <React.Fragment key={`text-${index}`}>{piece.text}</React.Fragment>
            ))}
        </p>
    );
}
