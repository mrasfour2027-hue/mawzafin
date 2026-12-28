import React, { useEffect, useRef, useState } from 'react';
import { Icon } from './icons';
import { Btn, Panel } from './ui';

/** A point shared in the chat: the pin only, nothing else. */
export type Point = { lat: number; lon: number };

/** Arabic label for the day someone registered, used by the owner-only name tag. */
export function joinedLabel(iso: string): string {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return iso;
    try {
        return date.toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' });
    } catch (problem) {
        return date.toISOString().slice(0, 10);
    }
}

const TILE = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

let tilesBlocked = false;
const tileListeners = new Set<() => void>();
function markTilesBlocked() {
    if (tilesBlocked) return;
    tilesBlocked = true;
    tileListeners.forEach((listener) => listener());
}
function useTilesBlocked() {
    const [, bump] = useState(0);
    useEffect(() => {
        const listener = () => bump((value) => value + 1);
        tileListeners.add(listener);
        return () => { tileListeners.delete(listener); };
    }, []);
    return tilesBlocked;
}
const ATTRIB = '© OpenStreetMap';
const TILE_SIZE = 256;
const MAX_LAT = 85.05112878;

function project(lat: number, lon: number, zoom: number) {
    const scale = TILE_SIZE * Math.pow(2, zoom);
    const clamped = Math.max(-MAX_LAT, Math.min(MAX_LAT, lat));
    const sin = Math.sin((clamped * Math.PI) / 180);
    return {
        x: ((lon + 180) / 360) * scale,
        y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * scale,
    };
}

function unproject(x: number, y: number, zoom: number): Point {
    const scale = TILE_SIZE * Math.pow(2, zoom);
    const lon = (x / scale) * 360 - 180;
    const n = Math.PI - (2 * Math.PI * y) / scale;
    const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
    return { lat, lon };
}

function tileUrl(zoom: number, x: number, y: number) {
    const count = Math.pow(2, zoom);
    const wrappedX = ((x % count) + count) % count;
    return TILE.replace('{z}', String(zoom)).replace('{x}', String(wrappedX)).replace('{y}', String(y));
}

/** OpenStreetMap tile under a point, plus where the point sits inside that tile (0..1). */
export function tileFor(point: Point, zoom = 16) {
    const world = project(point.lat, point.lon, zoom);
    const tx = Math.floor(world.x / TILE_SIZE);
    const ty = Math.floor(world.y / TILE_SIZE);
    return { url: tileUrl(zoom, tx, ty), px: world.x / TILE_SIZE - tx, py: world.y / TILE_SIZE - ty };
}

export function mapsAppLink(point: Point) {
    return `geo:${point.lat},${point.lon}?q=${point.lat},${point.lon}`;
}

export function osmLink(point: Point) {
    return `https://www.openstreetmap.org/?mlat=${point.lat}&mlon=${point.lon}#map=17/${point.lat}/${point.lon}`;
}

/**
 * A small OpenStreetMap view with no library and no key: the pin sits in the middle,
 * dragging or tapping the map moves the point, and the buttons zoom.
 */
export function MapCanvas({ point, onChange, height = 250 }: { point: Point; onChange?: (next: Point) => void; height?: number }) {
    const holder = useRef<HTMLDivElement | null>(null);
    const [size, setSize] = useState({ width: 320, height });
    const [zoom, setZoom] = useState(17);
    const [tileError, setTileError] = useState(false);
    const blocked = useTilesBlocked();
    const [center, setCenter] = useState<Point>(point);
    const drag = useRef<{ x: number; y: number; center: Point; moved: boolean } | null>(null);
    const changeRef = useRef(onChange);
    changeRef.current = onChange;

    useEffect(() => {
        const measure = () => {
            const node = holder.current;
            if (node) setSize({ width: node.clientWidth || 320, height });
        };
        measure();
        window.addEventListener('resize', measure);
        return () => window.removeEventListener('resize', measure);
    }, [height]);

    // Some tile servers answer with their own "blocked" picture instead of a map.
    // Check the first tile once and stop drawing tiles if that is what came back.
    useEffect(() => {
        let cancelled = false;
        const check = async () => {
            try {
                const world = project(point.lat, point.lon, 16);
                const url = tileUrl(16, Math.floor(world.x / TILE_SIZE), Math.floor(world.y / TILE_SIZE));
                const response = await fetch(url, { mode: 'cors' });
                if (!response.ok) return;
                const bitmap = await createImageBitmap(await response.blob());
                const canvas = document.createElement('canvas');
                canvas.width = 32;
                canvas.height = 256;
                const ctx = canvas.getContext('2d');
                if (!ctx) return;
                ctx.drawImage(bitmap, 0, 0, 32, 256, 0, 0, 32, 256);
                let blockedPicture = false;
                for (let x = 2; x <= 26; x += 2) {
                    const column = ctx.getImageData(x, 0, 1, 256).data;
                    let yellow = 0;
                    let black = 0;
                    for (let i = 0; i < column.length; i += 4) {
                        const r = column[i];
                        const g = column[i + 1];
                        const b = column[i + 2];
                        if (r > 230 && g > 230 && b < 40) yellow += 1;
                        if (r < 30 && g < 30 && b < 30) black += 1;
                    }
                    if (yellow > 20 && black > 20) blockedPicture = true;
                }
                if (!cancelled && blockedPicture) markTilesBlocked();
            } catch (problem) {
                // no cross-origin read: leave the tiles as they are
            }
        };
        void check();
        return () => { cancelled = true; };
    }, []);

    // follow the point when it changes from outside (a new fix, or a reset)
    useEffect(() => {
        setCenter((current) => (Math.abs(current.lat - point.lat) > 1e-9 || Math.abs(current.lon - point.lon) > 1e-9 ? point : current));
    }, [point.lat, point.lon]);

    const commit = (next: Point) => {
        setCenter(next);
        changeRef.current?.(next);
    };

    const pointAt = (clientX: number, clientY: number): Point => {
        const node = holder.current;
        if (!node) return center;
        const rect = node.getBoundingClientRect();
        const world = project(center.lat, center.lon, zoom);
        const x = world.x + (clientX - rect.left) - rect.width / 2;
        const y = world.y + (clientY - rect.top) - rect.height / 2;
        return unproject(x, y, zoom);
    };

    const startDrag = (event: React.PointerEvent) => {
        if (!changeRef.current) return;
        drag.current = { x: event.clientX, y: event.clientY, center, moved: false };
        (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
    };

    const moveDrag = (event: React.PointerEvent) => {
        const start = drag.current;
        if (!start) return;
        const dx = event.clientX - start.x;
        const dy = event.clientY - start.y;
        if (Math.abs(dx) + Math.abs(dy) > 3) start.moved = true;
        const world = project(start.center.lat, start.center.lon, zoom);
        setCenter(unproject(world.x - dx, world.y - dy, zoom));
    };

    const endDrag = (event: React.PointerEvent) => {
        const start = drag.current;
        drag.current = null;
        if (!start || !changeRef.current) return;
        if (start.moved) {
            // dragging keeps the pin in the middle: the centre is the chosen point
            changeRef.current(center);
        } else {
            changeRef.current(pointAt(event.clientX, event.clientY));
        }
    };

    const world = project(center.lat, center.lon, zoom);
    const left = world.x - size.width / 2;
    const top = world.y - size.height / 2;
    const firstX = Math.floor(left / TILE_SIZE);
    const lastX = Math.floor((left + size.width) / TILE_SIZE);
    const firstY = Math.floor(top / TILE_SIZE);
    const lastY = Math.floor((top + size.height) / TILE_SIZE);
    const tiles: { key: string; url: string; left: number; top: number }[] = [];
    for (let x = firstX; x <= lastX; x += 1) {
        for (let y = firstY; y <= lastY; y += 1) {
            tiles.push({ key: `${zoom}/${x}/${y}`, url: tileUrl(zoom, x, y), left: x * TILE_SIZE - left, top: y * TILE_SIZE - top });
        }
    }

    return (
        <div className="mw-map" style={{ height }}>
            <div
                className="mw-map-canvas"
                ref={holder}
                onPointerDown={startDrag}
                onPointerMove={moveDrag}
                onPointerUp={endDrag}
                onPointerCancel={() => { drag.current = null; }}
            >
                {blocked ? null : tiles.map((tile) => (
                    <img key={tile.key} src={tile.url} alt="" draggable={false} onError={() => setTileError(true)}
                        style={{ left: tile.left, top: tile.top, width: TILE_SIZE, height: TILE_SIZE }} />
                ))}
                {tileError || blocked ? (
                    <div className="mw-map-fallback">
                        <Icon name="pin" size={18} />
                        <b>الخريطة مش راضية تتحمل دلوقتي</b>
                        <p>النقطة محفوظة: {point.lat.toFixed(5)}, {point.lon.toFixed(5)}</p>
                    </div>
                ) : null}
                <span className="mw-map-pin" aria-hidden="true"><span className="mw-pin-dot" /></span>
            </div>
            {onChange ? (
                <div className="mw-map-zoom">
                    <button type="button" onClick={() => setZoom(Math.min(19, zoom + 1))} aria-label="تكبير">+</button>
                    <button type="button" onClick={() => setZoom(Math.max(13, zoom - 1))} aria-label="تصغير">−</button>
                </div>
            ) : null}
            <span className="mw-loc-attrib">{ATTRIB}</span>
        </div>
    );
}

/** Small still map used inside a chat card. */
export function LocationThumb({ point, height = 124 }: { point: Point; height?: number }) {
    const holder = useRef<HTMLDivElement | null>(null);
    const [width, setWidth] = useState(220);
    const [failed, setFailed] = useState(false);
    const blocked = useTilesBlocked();

    useEffect(() => {
        const node = holder.current;
        if (!node) return;
        const measure = () => setWidth(node.clientWidth || 220);
        measure();
        window.addEventListener('resize', measure);
        return () => window.removeEventListener('resize', measure);
    }, []);

    const dead = failed || blocked;
    const zoom = 16;
    const world = project(point.lat, point.lon, zoom);
    const left = world.x - width / 2;
    const top = world.y - height / 2;
    const tiles: { key: string; url: string; left: number; top: number }[] = [];
    for (let x = Math.floor(left / TILE_SIZE); x <= Math.floor((left + width) / TILE_SIZE); x += 1) {
        for (let y = Math.floor(top / TILE_SIZE); y <= Math.floor((top + height) / TILE_SIZE); y += 1) {
            tiles.push({ key: `${x}/${y}`, url: tileUrl(zoom, x, y), left: x * TILE_SIZE - left, top: y * TILE_SIZE - top });
        }
    }

    return (
        <div className={dead ? 'mw-loc-thumb is-failed' : 'mw-loc-thumb'} style={{ height }} ref={holder} aria-hidden="true">
            {dead ? null : tiles.map((tile) => (
                <img key={tile.key} src={tile.url} alt="" draggable={false} onError={() => setFailed(true)}
                    style={{ position: 'absolute', left: tile.left, top: tile.top, width: TILE_SIZE, height: TILE_SIZE }} />
            ))}
            <span className="mw-pin-dot" />
            <span className="mw-loc-attrib">{dead ? 'الخريطة مش متاحة' : ATTRIB}</span>
        </div>
    );
}

export function LocationCard({ point, caption, onOpen }: { point: Point; caption?: string; onOpen: () => void }) {
    return (
        <button type="button" className="mw-loc-card" onClick={onOpen}>
            <LocationThumb point={point} />
            <span className="mw-loc-meta">
                <b>{caption || 'مكان على الخريطة'}</b>
                <em>اضغط تشوفه على الخريطة</em>
            </span>
        </button>
    );
}

/** Full map of one point, with the way out to the phone's own maps app. */
export function LocationViewer({ point, onClose, caption }: { point: Point; onClose: () => void; caption?: string }) {
    return (
        <Panel title={caption || 'مكان على الخريطة'} subtitle="اسحب الخريطة أو كبّرها" onClose={onClose}>
            <MapCanvas point={point} height={260} />
            <p className="mw-note mw-fine">النقطة: {point.lat.toFixed(5)}, {point.lon.toFixed(5)}</p>
            <div className="mw-loc-actions">
                <a className="mw-btn mw-btn-primary is-full" href={mapsAppLink(point)}>
                    <Icon name="pin" size={17} />افتح في تطبيق الخرائط
                </a>
                <a className="mw-btn mw-btn-soft is-full" href={osmLink(point)} target="_blank" rel="noreferrer">
                    <Icon name="share" size={16} />افتح على OpenStreetMap
                </a>
            </div>
            <p className="mw-note mw-fine">الخريطة من OpenStreetMap، من غير حساب ولا مفتاح.</p>
        </Panel>
    );
}

export type LocateState = 'idle' | 'asking' | 'denied' | 'error';

/** Ask the phone for its position once, then let the person confirm before anything is sent. */
export function useLocationPicker(onReady: (point: Point) => void) {
    const [state, setState] = useState<LocateState>('idle');

    const ask = () => {
        if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
            setState('denied');
            return;
        }
        setState('asking');
        navigator.geolocation.getCurrentPosition(
            (position) => {
                setState('idle');
                onReady({ lat: position.coords.latitude, lon: position.coords.longitude });
            },
            (error) => {
                setState(error && error.code === 1 ? 'denied' : 'error');
            },
            { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
        );
    };

    return { state, ask, reset: () => setState('idle') };
}

export function LocateNote({ state, onRetry, onDismiss }: { state: LocateState; onRetry: () => void; onDismiss: () => void }) {
    if (state !== 'denied' && state !== 'error') return null;
    return (
        <div className="mw-fail mw-locate-note">
            <Icon name="warning" size={18} />
            <div>
                <b>{state === 'denied' ? 'مش قادرين نوصل لموقعك' : 'الموقع خد وقت وماوصلش'}</b>
                <p>{state === 'denied'
                    ? 'اسمح للمتصفح أو التطبيق يستخدم موقعك، وبعدين جرّب تاني.'
                    : 'جرّب تاني، ويستحسن تكون في مكان مكشوف.'}</p>
                <div className="mw-locate-actions">
                    <Btn small variant="soft" onClick={onRetry}>جرّب تاني</Btn>
                    <Btn small variant="outline" onClick={onDismiss}>تمام</Btn>
                </div>
            </div>
        </div>
    );
}

/** One hook for any chat: ask, adjust, confirm. Nothing is sent before confirm. */
export function useLocationSend(send: (point: Point) => void) {
    const [place, setPlace] = useState<Point | null>(null);
    const [picking, setPicking] = useState(false);
    const locator = useLocationPicker((point) => { setPlace(point); setPicking(true); });
    const confirm = () => {
        if (!place) return;
        send({ lat: place.lat, lon: place.lon });
        setPicking(false);
        setPlace(null);
    };
    const close = () => { setPicking(false); setPlace(null); };
    return { place, setPlace, picking, locator, confirm, close };
}

export type LocationSend = ReturnType<typeof useLocationSend>;

/** The composer button. Sits beside the send button in every chat. */
export function LocationButton({ send, label }: { send: LocationSend; label?: string }) {
    return (
        <button type="button" className="mw-icon-btn mw-locate-btn" onClick={send.locator.ask}
            disabled={send.locator.state === 'asking'} aria-label={label || 'ابعت مكاني'} title={label || 'ابعت مكاني'}>
            <Icon name="pin" size={19} />
        </button>
    );
}

/** The confirm sheet: shows the point on a map, lets it be dragged, then sends. */
export function LocationPickerPanel({ send, caption }: { send: LocationSend; caption?: string }) {
    if (!send.picking || !send.place) return null;
    return (
        <Panel title="ابعت مكانك" subtitle="حرّك الخريطة لو المكان مش مظبوط" onClose={send.close}>
            <MapCanvas point={send.place} onChange={send.setPlace} height={240} />
            <div className="mw-loc-actions">
                <Btn full icon="send" onClick={send.confirm}>{caption || 'ابعت المكان'}</Btn>
                <Btn full variant="outline" onClick={send.close}>إلغاء</Btn>
            </div>
            <p className="mw-note mw-fine">بعتيرسل النقطة اللي شايفها بس، من غير اسمك.</p>
        </Panel>
    );
}
