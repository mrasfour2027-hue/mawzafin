# -*- coding: utf-8 -*-
import io, sys

path = 'app/src/style.css'
text = io.open(path, encoding='utf-8').read()
block = """
/* صندوق الشات في الوضع المليان: البادينج داخل الحساب عشان الكومبوزر مايتقطعش على أي طول شاشة */
.mw-app.is-fullscreen .mw-chat-wrap.mw-chat-wrap-paper > .mw-screen.mw-chat,
.mw-app.is-fullscreen .mw-page > .mw-screen.mw-chat {
    box-sizing: border-box;
}
"""
marker = '.mw-app.is-fullscreen .mw-page > .mw-screen.mw-chat {\n    box-sizing: border-box;'
if marker not in text:
    text = text.rstrip('\n') + '\n' + block
    io.open(path, 'w', encoding='utf-8').write(text)
    print('patched', path)
else:
    print('already patched', path)
