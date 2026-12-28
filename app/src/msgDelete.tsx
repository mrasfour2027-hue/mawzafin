import React, { useState } from 'react';
import { Icon } from './icons';

/**
 * «امسح» تحت الرسالة، وبتأكيد في نفس المكان عشان ما يتمسحش حاجة بالغلط.
 * نفس الشكل في كل الدرشات: العامة، الخاص، المحل، الدعم، والتسجيلات.
 */
export function MsgDelete({ onDelete, label = 'امسح' }: { onDelete: () => Promise<void> | void; label?: string }) {
    const [confirming, setConfirming] = useState(false);
    const [busy, setBusy] = useState(false);

    if (!confirming) {
        return (
            <button type="button" className="mw-msg-del" aria-label="امسح الرسالة" onClick={() => setConfirming(true)}>
                <Icon name="trash" size={14} />
                {label}
            </button>
        );
    }

    return (
        <div className="mw-msg-actions">
            <button type="button" className="mw-del-yes" disabled={busy}
                onClick={() => { setBusy(true); void Promise.resolve(onDelete()).finally(() => { setBusy(false); setConfirming(false); }); }}>
                {busy ? 'بيمسح…' : 'امسح الرسالة'}
            </button>
            <button type="button" className="mw-del-no" onClick={() => setConfirming(false)}>إلغاء</button>
        </div>
    );
}
