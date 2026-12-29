import io
import os
import sys

def need(cond, msg):
    if not cond:
        print('MISSING:', msg)
        sys.exit(1)

# ---- App.tsx: wrap PersonChatScreen like ChatScreen so the screen never grows past the viewport ----
path = 'app/src/App.tsx'
text = io.open(path, encoding='utf-8').read()
old = "case 'personchat': return runtime.isOwner && id ? <PersonChatScreen ctx={ctx} personId={id} /> : null;"
new = "case 'personchat': return runtime.isOwner && id ? <div className=\"mw-chat-wrap mw-chat-wrap-paper\"><PersonChatScreen ctx={ctx} personId={id} /></div> : null;"
if new not in text:
    need(old in text, 'personchat case')
    text = text.replace(old, new, 1)
io.open(path, 'w', encoding='utf-8').write(text)
print('wrote', path)

# ---- chatsWA.css: paper wrapper + dvh fallback for .mz-screen-fill ----
path = 'app/src/chatsWA.css'
text = io.open(path, encoding='utf-8').read()
old = "/* \u064a\u062e\u0644\u064a \u0627\u0644\u0634\u0627\u0634\u0629 \u062a\u0627\u062e\u062f \u0628\u0627\u0642\u064a \u0627\u0644\u0637\u0648\u0644 \u0641\u064a \u0627\u0644\u062a\u0637\u0628\u064a\u0642 (\u0641\u0648\u0642 \u0627\u0644\u0628\u0627\u0631 \u0627\u0644\u0633\u0641\u0644\u064a) */\n.mz-screen-fill { flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; max-height: calc(100dvh - 62px); }"
new = """/* \u064a\u062e\u0644\u064a \u0627\u0644\u0634\u0627\u0634\u0629 \u062a\u0627\u062e\u062f \u0628\u0627\u0642\u064a \u0627\u0644\u0637\u0648\u0644 \u0641\u064a \u0627\u0644\u062a\u0637\u0628\u064a\u0642 (\u0641\u0648\u0642 \u0627\u0644\u0628\u0627\u0631 \u0627\u0644\u0633\u0641\u0644\u064a) */
.mz-screen-fill {
    flex: 1 1 auto;
    min-height: 0;
    display: flex;
    flex-direction: column;
    max-height: calc(100vh - 62px);
    max-height: calc(100dvh - 62px);
}

/* \u0634\u0627\u0634\u0629 \u0645\u062d\u0627\u062f\u062b\u0629 \u0643\u0627\u0645\u0644\u0629 (\u0634\u0627\u062a \u0627\u0644\u0634\u062e\u0635): \u0627\u0644\u0648\u0631\u0627\u0628\u0631 \u0628\u064a\u0642\u0635\u0631 \u0627\u0644\u0637\u0648\u0644 \u0639\u0644\u0649 \u0627\u0644\u0645\u0633\u0627\u062d\u0629 \u0627\u0644\u0641\u0627\u0636\u0644\u0629 \u0641\u0639\u0644\u064b\u0627 \u062c\u0648\u0647 \u0627\u0644\u0634\u0627\u0634\u0629 (\u0628\u0639\u062f \u0623\u064a \u0647\u064a\u062f\u0631/\u0634\u0631\u064a\u0637 \u062a\u062d\u062f\u064a\u062b \u0641\u0648\u0642 \u0648\u062a\u062d\u062a \u0627\u0644\u0628\u0627\u0631 \u0627\u0644\u0633\u0641\u0644\u064a)\u060c \u0641\u0627\u0644\u0643\u0648\u0645\u0628\u0648\u0632\u0631 \u064a\u0641\u0636\u0644 \u0638\u0627\u0647\u0631 */
.mw-chat-wrap-paper {
    flex-direction: column;
    align-items: stretch;
    padding: 0;
}

.mw-chat-wrap-paper > .mz-shell {
    flex: 1 1 auto;
    min-height: 0;
    width: 100%;
    max-height: none;
}

@media (min-width: 700px) {
    .mw-chat-wrap-paper { min-height: min(560px, calc(100vh - 48px)); min-height: min(560px, calc(100dvh - 48px)); }
}"""
if '.mw-chat-wrap-paper' not in text:
    need(old in text, 'mz-screen-fill rule')
    text = text.replace(old, new, 1)
io.open(path, 'w', encoding='utf-8').write(text)
print('wrote', path)

# ---- migration file ----
os.makedirs('supabase', exist_ok=True)
SQL = '''-- v76: \u0625\u064a\u0642\u0627\u0641 \u0623\u064a \u0631\u062f \u0623\u0648\u062a\u0648\u0645\u0627\u062a\u064a\u0643 \u0645\u0646 \u0627\u0644\u062f\u0639\u0645 \u0639\u0644\u0649 \u0631\u0633\u0627\u064a\u0644 \u0627\u0644\u0646\u0627\u0633
-- 1) support_ai_on_message \u0643\u0627\u0646 \u0628\u064a\u0646\u0627\u062f\u064a support_ai_dispatch (\u0631\u062f AI \u0623\u0648\u062a\u0648\u0645\u0627\u062a\u064a\u0643\u064a)
-- 2) support_bot_caption_tg \u0643\u0627\u0646 \u0628\u064a\u0631\u062f \u0628\u0631\u0633\u0627\u0644\u0629 \u0627\u0644\u062a\u0631\u062d\u064a\u0628 \u00ab\u0623\u0647\u0644\u0627\u064b \u0628\u062d\u0636\u0631\u062a\u0643...\u00bb \u0639\u0644\u0649 \u0623\u0648\u0644 \u0631\u0633\u0627\u0644\u0629
-- \u0627\u0644\u062f\u0627\u0644\u062a\u064a\u0646 \u0628\u0627\u0642\u064a\u062a\u064a\u0646 \u0632\u064a \u0645\u0627 \u0647\u0645\u0627\u061b \u0628\u0646\u0634\u064a\u0644 \u0627\u0644\u0640 triggers \u0628\u0633. push_support (\u0625\u0634\u0639\u0627\u0631 \u0627\u0644\u0634\u062e\u0635 \u0644\u0645\u0627 \u0635\u0627\u062d\u0628 \u0627\u0644\u062a\u0637\u0628\u064a\u0642 \u064a\u0631\u062f) \u0648 support_notify_on_message (\u062a\u0646\u0628\u064a\u0647 \u0635\u0627\u062d\u0628 \u0627\u0644\u062a\u0637\u0628\u064a\u0642 \u0628\u0627\u0644\u0631\u0633\u0627\u064a\u0644 \u0627\u0644\u062c\u062f\u064a\u062f\u0629) \u0634\u063a\u0627\u0644\u064a\u0646 \u0632\u064a \u0645\u0627 \u0647\u0645\u0627.

DROP TRIGGER IF EXISTS support_ai_on_message ON mawzafin.support_messages;
DROP TRIGGER IF EXISTS support_bot_caption_tg ON mawzafin.support_messages;
'''
io.open('supabase/migrate-v76.sql', 'w', encoding='utf-8').write(SQL)
print('wrote supabase/migrate-v76.sql')
