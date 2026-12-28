import React, { useState } from 'react';
import { Icon } from './icons';
import { reportReasons, reportStatus } from './data';
import type { Ctx } from './store';
import { newId } from './store';
import { Btn, Chip, Field, Panel, TextInput } from './ui';
import { useOnce } from './once';
import { saveComplaint } from './supabaseLayer';

export function ComplaintsScreen({ ctx, embedded = false }: { ctx: Ctx; embedded?: boolean }) {
    const [panel, setPanel] = useState(embedded);
    const [reason, setReason] = useState(reportReasons[0]);
    const [details, setDetails] = useState('');
    const once = useOnce();
    const [sent, setSent] = useState(false);
    const [failed, setFailed] = useState(false);

    const list = ctx.state.reports;
    const openCount = list.filter((report) => report.status !== reportStatus.done).length;

    const submit = async () => {
        const text = details.trim();
        // بلاغ من غير نص مرفوض — السيرفر بيرفضه كمان
        if (text.length < 3) {
            ctx.toast('اكتب تفاصيل البلاغ الأول');
            return;
        }
        const report = { id: newId('rep'), target: 'منطقتنا', reason, text, when: 'الآن', by: 'مجهول الهوية', mine: true, status: reportStatus.open };
        setFailed(false);
        try {
            await saveComplaint({ id: report.id, target: report.target, reason: report.reason, body: report.text });
            ctx.update((state) => ({
                ...state,
                reports: [report, ...state.reports],
                complaintsSeen: state.reports.length + 1,
            }));
            setSent(true);
            setDetails('');
            ctx.toast('البلاغ ظهر في شكاوي منطقتنا');
        } catch {
            setFailed(true);
        }
    };

    return (
        <div className="mw-screen">
            {embedded ? null : (
            <div className="mw-complaints-head">
                <button type="button" className="mw-round is-plain" onClick={() => ctx.back()} aria-label="رجوع">
                    <Icon name="back" size={20} className="mw-flip-x" />
                </button>
                <div className="mw-complaints-title">
                    <h2>شكاوي منطقتنا</h2>
                    <p>مفتوحة لأي حد في منطقتنا يطلع عليها</p>
                </div>
                <span className="mw-complaints-count"><Icon name="mail" size={16} />{list.length}</span>
            </div>
            )}

            <div className="mw-complaint-summary">
                <div><b>{list.length}</b><span>شكوى منشورة</span></div>
                <div><b>{openCount}</b><span>قيد المراجعة</span></div>
                <div><b>{list.length - openCount}</b><span>تمت مراجعتها</span></div>
            </div>

            <p className="mw-note mw-fine">كل الشكاوي بتظهر لكل الناس بأسماء مخفية، ومشرفي منطقتنا هما اللي بيراجعوها.</p>

            {embedded ? null : (
                <Btn full variant="soft" icon="warning" onClick={() => { setPanel(true); setSent(false); setFailed(false); }}>أبلغ عن مشكلة</Btn>
            )}

            {panel ? (
                <Panel title="إبلاغ عن مشكلة" subtitle="البلاغ يظهر لكل الناس من غير اسمك" onClose={() => setPanel(false)}>
                    {sent ? (
                        <div className="mw-success">
                            <Icon name="check" size={18} />
                            <div>
                                <b>تم استلام بلاغك</b>
                                <p>بقى ظاهر في شكاوي منطقتنا تحت.</p>
                            </div>
                        </div>
                    ) : (
                        <>
                            {failed ? (
                                <div className="mw-fail">
                                    <Icon name="warning" size={18} />
                                    <div>
                                        <b>البلاغ مااتسجلش</b>
                                        <p>النص اللي كتبته لسه هنا. جرّب ترسله تاني.</p>
                                    </div>
                                </div>
                            ) : null}
                            <div className="mw-chip-row">
                                {reportReasons.map((item) => (
                                    <Chip key={item} active={reason === item} onClick={() => setReason(item)}>{item}</Chip>
                                ))}
                            </div>
                            <Field label="تفاصيل البلاغ" hint="مطلوب: اكتب سطرين عن المشكلة.">
                                <TextInput value={details} onChange={setDetails} placeholder="اكتب المشكلة في سطرين" multiline />
                            </Field>
                            <Btn full onClick={once(submit)} icon="send" disabled={details.trim().length < 3}>إرسال البلاغ</Btn>
                        </>
                    )}
                </Panel>
            ) : null}

            <div className="mw-section-head"><h3>الشكاوي المنشورة</h3><span className="mw-muted">{list.length}</span></div>

            {list.length ? list.map((report) => (
                <article key={report.id} className="mw-complaint">
                    <div className="mw-complaint-head">
                        <b>{report.target}</b>
                        <span className={report.status === reportStatus.done ? 'mw-status-pill is-done' : 'mw-status-pill is-open'}>{report.status}</span>
                    </div>
                    <p>{report.reason}{report.text ? ` - ${report.text}` : ''}</p>
                    <div className="mw-complaint-foot">
                        <span>{report.mine ? 'أنت' : report.by}</span>
                        <span>{report.when}</span>
                    </div>
                </article>
            )) : <p className="mw-note">مفيش شكاوي منشورة.</p>}
        </div>
    );
}
