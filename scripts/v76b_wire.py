import io, sys

path = 'app/src/chatsWA.css'
text = io.open(path, encoding='utf-8').read()
old = '.mw-chat-wrap-paper {\n    flex-direction: column;\n    align-items: stretch;\n    padding: 0;\n}'
new = '.mw-chat-wrap.mw-chat-wrap-paper {\n    flex-direction: column;\n    align-items: stretch;\n    padding: 0;\n}'
if new not in text:
    if old not in text:
        print('MISSING wrapper rule'); sys.exit(1)
    text = text.replace(old, new, 1)
text = text.replace('.mw-chat-wrap-paper { min-height:', '.mw-chat-wrap.mw-chat-wrap-paper { min-height:')
text = text.replace('.mw-chat-wrap-paper > .mz-shell', '.mw-chat-wrap.mw-chat-wrap-paper > .mz-shell')
io.open(path, 'w', encoding='utf-8').write(text)
print('patched', path)
