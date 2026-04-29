# دليل تثبيت Locaitra — Mac

**لأجهزة Mac — خطوة بخطوة**

---

## الخطوة 1: تثبيت Node.js

1. افتح هذا الرابط: **https://nodejs.org**
2. اضغط الزر الأخضر الكبير **"Download Node.js (LTS)"**
3. افتح الملف الذي تم تحميله (`.pkg`)
4. اضغط **Continue** في كل خطوة حتى ينتهي التثبيت

**للتأكد من نجاح التثبيت:**
- افتح **Terminal** (ابحث عنه في Launchpad أو من Applications → Utilities)
- اكتب هذا الأمر واضغط Enter:
  ```
  node --version
  ```
- يجب أن يظهر رقم مثل `v22.14.0` ✓

---

## الخطوة 2: تثبيت Homebrew

Homebrew هو أداة تساعدك على تثبيت البرامج على Mac بسهولة. نحتاجها لتثبيت MongoDB.

1. افتح **Terminal**
2. انسخ هذا الأمر كاملاً والصقه واضغط **Enter**:
   ```
   /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
   ```
3. قد يطلب منك كلمة مرور الجهاز — اكتبها واضغط **Enter** (لن يظهر أي حرف أثناء الكتابة، هذا طبيعي)
4. انتظر حتى ينتهي التثبيت *(قد يأخذ عدة دقائق)*

**إذا ظهرت رسالة في النهاية تبدأ بـ `Next steps:`**
انسخ الأوامر الموجودة فيها والصقها في Terminal واضغط Enter — هذه الخطوة ضرورية على أجهزة Apple Silicon (M1/M2/M3).

**للتأكد من نجاح التثبيت:**
```
brew --version
```
يجب أن يظهر رقم مثل `Homebrew 4.x.x` ✓

---

## الخطوة 3: تثبيت MongoDB

في **Terminal**، انسخ والصق هذه الأوامر واحدة تلو الأخرى، واضغط **Enter** بعد كل منها:

```
brew tap mongodb/brew
```

```
brew install mongodb-community
```

```
brew services start mongodb-community
```

> الأمر الأخير يجعل MongoDB يعمل تلقائياً عند تشغيل الجهاز.

**للتأكد من نجاح التثبيت:**
```
brew services list | grep mongodb
```
يجب أن تظهر كلمة **started** ✓

---

## الخطوة 4: تحميل الكود

1. افتح هذا الرابط: **https://github.com/meetnama/locaitra**
2. اضغط الزر الأخضر **"Code"**
3. اضغط **"Download ZIP"**
4. افتح الملف المحمّل — سيفتح تلقائياً وينشئ مجلداً باسم **`locaitra-main`**
5. **انقل المجلد** إلى مكان تعرفه (مثل سطح المكتب)
6. **أعد تسمية المجلد** من `locaitra-main` إلى `locaitra`

---

## الخطوة 5: تجهيز ملفات الإعداد

1. افتح **Terminal**
2. اكتب `cd ` (مع مسافة بعدها)
3. اسحب مجلد **`locaitra`** من Finder وأفلته في نافذة Terminal — سيظهر المسار تلقائياً
4. اضغط **Enter**
5. انسخ والصق هذا الأمر واضغط **Enter**:
   ```
   chmod +x setup-files.sh && ./setup-files.sh
   ```
6. عند ظهور رسالة **"Done!"** فملفات الإعداد جاهزة ✓

---

## الخطوة 6: تثبيت مكتبات البرنامج

في نفس نافذة **Terminal** (داخل مجلد `locaitra`)، انسخ والصق هذا الأمر واضغط **Enter**:

```
npm install
```

انتظر حتى ينتهي *(قد يأخذ دقيقة أو دقيقتين)*, ثم انسخ والصق هذا الأمر واضغط **Enter**:

```
cd client && npm install && cd ..
```

انتظر حتى ينتهي أيضاً.

---

## الخطوة 7: تشغيل البرنامج

في نفس نافذة **Terminal**, انسخ والصق هذا الأمر واضغط **Enter**:

```
npm run dev
```

انتظر حتى تظهر هذه الرسالة:
```
Local:   http://localhost:5173/
```

---

## الخطوة 8: فتح البرنامج

افتح **Safari** أو **Chrome** أو أي متصفح، وادخل على هذا العنوان:

## 👉 http://localhost:5173/

---

## الخطوة 9: إنشاء حساب جديد

1. اضغط **Sign up**
2. أدخل اسمك وبريدك الإلكتروني وكلمة مرور
3. اضغط **Sign up** للتسجيل
4. ارجع إلى نافذة **Terminal**
5. ابحث في النصوص عن سطر يحتوي على **`/verify`** — هذا هو رابط تأكيد البريد الإلكتروني
6. انسخ الرابط كاملاً وافتحه في المتصفح
7. بعد التأكيد، سجّل دخولك

---

## مشاكل شائعة وحلولها

**❌ الصفحة تفتح لكن تسجيل الدخول لا يعمل**
→ أغلق Terminal، أعد فتحه داخل المجلد، وشغّل `npm run dev` مجدداً

**❌ خطأ يذكر كلمة MongoDB**
→ في Terminal اكتب: `brew services restart mongodb-community`

**❌ خطأ: Port already in use**
→ أغلق جميع نوافذ Terminal وأعد المحاولة

**❌ خطأ: MODULE_NOT_FOUND ./keys_dev**
→ شغّل الخطوة 5 مرة أخرى: `chmod +x setup-files.sh && ./setup-files.sh`

**❌ خطأ: permission denied على setup-files.sh**
→ اكتب: `chmod +x setup-files.sh` ثم `./setup-files.sh`

**❌ رسالة "brew: command not found" بعد تثبيت Homebrew**
→ أغلق Terminal وأعد فتحه، ثم حاول مرة أخرى

---

## إيقاف البرنامج

في نافذة Terminal اضغط **Control + C**

---

## تشغيل البرنامج في المرات القادمة

افتح Terminal، اسحب مجلد `locaitra` وأفلته فيه، اضغط Enter، ثم اكتب:
```
npm run dev
```
ثم افتح المتصفح على **http://localhost:5173/**
