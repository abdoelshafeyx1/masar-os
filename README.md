# مسار OS (Masar OS)

نظام تشغيل ويب شخصي وللعمل الحر، **محلي بالكامل (Local-First)** ومجاني: Vanilla JS (ES Modules) بدون أي إطار عمل أو مكتبة.
يعمل كقالب بلوجر خفيف يحمّل الكود من GitHub عبر jsDelivr.

## الهيكل
```
blogger-shell.xml   غلاف بلوجر (الرئيسية = التطبيق، المقال = SEO + شريط «افتح التطبيق»)
index.html          معاينة محلية بنفس منطق الغلاف  (أضف ?page=item لمحاكاة صفحة مقال)
fonts/              Alexandria (رخصة OFL)
styles/             tokens.css · layout.css · components.css
core/               db · state · router · ui · audio · domain · qr · portal · app
modules/            today · projects · inbox · focus · clients · finance · settings
```

## التشغيل محلياً
ES Modules لا تعمل من `file://`، فشغّل خادماً بسيطاً:
```bash
python3 -m http.server 8080      # ثم افتح http://localhost:8080
```

## النشر على بلوجر (أول مرة)
1. أنشئ ريبو عاماً على GitHub وارفع محتوى هذا المجلد (الفرع `main`).
2. أصدر أول tag:
   ```bash
   git tag v1.0.0 && git push origin v1.0.0
   ```
3. افتح `blogger-shell.xml` وعدّل `MASAR_CONFIG` في الأعلى:
   ```js
   repo: 'abdoelshafeyx1/masar-os',   version: 'v2.0.0'
   ```
4. بلوجر ← القالب ← **تعديل HTML** ← امسح المحتوى والصق الملف كاملاً ← حفظ.
5. أنشئ بعض المقالات: ستظهر في صفحات المقال بالشريط الأخضر، وصفحتك الرئيسية تعرض التطبيق.

## إصدار تحديث جديد
> لا تستخدم `@main` أبداً: jsDelivr يخزّن الملفات لأيام، ولن ترى تعديلاتك.
```bash
git add . && git commit -m "feat: ..."
git tag v1.0.1 && git push origin main --tags
```
ثم غيّر `version: 'v1.0.1'` في بلوجر. (الـ tag لا يُعدَّل بعد نشره؛ أصدر tag جديداً دائماً.)

## ملاحظات تصميمية
- **البيانات** في IndexedDB على جهاز المستخدم فقط. التطبيق يطلب `storage.persist()` ويوفّر تصدير/استيراد JSON وتذكير نسخ احتياطي كل أسبوعين.
- **PDF** يُولَّد بطباعة المتصفح (`@media print`) ← «حفظ كـ PDF». لا مكتبات.
- **QR Code** مولَّد برمجياً (core/qr.js): وضع Byte، مستوى M، حتى 213 بايت (رابط دفع قصير أو واتساب).
- **رابط متابعة العميل**: الملخص مضغوط (`CompressionStream`) داخل الـ hash فلا يُرسل لأي سيرفر، بحد أقصى ~2000 حرف. بدون كلمة سر يقدر أي شخص معه الرابط رؤية الملخص؛ مع كلمة سر يُشفَّر بـ AES-GCM. الشعار لا يُضمَّن في الرابط (يظهر حرف أول من اسم الاستوديو).
- **ترقية قاعدة البيانات**: زوّد `SCHEMA` في `core/db.js` وأضف دالة بنفس الرقم في `MIGRATIONS`.
- نص العقد نموذج استرشادي وليس استشارة قانونية.

## التحديث من v2.0.0 فصاعداً
القالب فيه `autoUpdate: true`: يسأل jsDelivr عن آخر Release ويحمّله لوحده، فمفيش داعي لتعديل القالب مع كل إصدار. `version` هو الاحتياطي لو تعذّر الاتصال. للتثبيت على إصدار معيّن اجعلها `false`.
