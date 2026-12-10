# كودي — تعلّم البرمجة بالكلام والبلوكات

صفحة ويب عربية (RTL) لتعليم البرمجة بالكلام: الطالب يختار مدرّس، والمدرّس يشرح المستوى، والطالب يكتب برنامج، والبرنامج بيشتغل على شبكة قدام عينه.

## التشغيل

الموقع ثابت بالكامل (HTML + CSS + JS، من غير أي مكتبات ومن غير أي build).

- افتح `index.html` في أي متصفح حديث، أو حط الملفات على أي استضافة ثابتة (GitHub Pages مثلاً).
- الصوت بيشتغل من المتصفح: `speechSynthesis` للكلام، و`SpeechRecognition` للسمع (كروم على أندرويد).

## الملفات

| ملف | إيه فيه |
| --- | --- |
| `index.html` | هيكل الصفحة |
| `styles.css` | التصميم |
| `core.js` | المحرّك: الشبكة، تنفيذ البرنامج، والـ parser |
| `teachers.js` | قايمة المدرّسين (٨) + شرح الـ ١٢ مستوى |
| `qa.js` | بنك أسئلة الطلبة وإجاباتها |
| `brain.js` | اختيار الإجابة من البنك، وسؤال Gemini لو فيه مفتاح |
| `speech.js` | الكلام والسمع |
| `app.js` | الشاشات والتفاعل |
| `firebase-config.js` | إعدادات مشروع Firebase (المكان الوحيد اللي بيتعدل بعد التفعيل) |
| `auth.js` | الدخول بجوجل وفيسبوك + مزامنة التقدّم |
| `privacy.html` | سياسة الخصوصية (مطلوبة لمود Live في فيسبوك) |
| `terms.html` | شروط الاستخدام |

## إضافة مدرّس جديد

زوّد سطر واحد في `ROSTER` جوه `teachers.js`:

```js
{
  id: 'hazem', gender: 'male', name: 'أستاذ حازم', tag: 'بيسأل كتير',
  style: 'بيسأل الطالب أسئلة قصيرة قبل كل خطوة',
  pitch: 1, rate: 1, voiceHints: ['hazem'],
  face: { bg1: '#e8f0ff', bg2: '#c7d9ff', skin: '#eebf95', shirt: '#334155',
          hair: 'short', hairColor: '#20242c', browColor: '#20242c',
          mouthColor: '#8c3b3b', beard: false, glasses: true, glassColor: '#334155' },
  lines: { greet: '...', ack: '...', praise: '...', crash: '...', stuck: '...', bye: '...' }
}
```

الوش بيترسم من `face` (نوع الشعر: `short` / `wavy` / `buzz` / `bun` / `hijab`).

## إضافة سؤال للبنك

زوّد عنصر في `qa.js`:

```js
{ id: 'my-question', keys: ['كلمات بتدل على السؤال'], answer: 'إجابة قصيرة تتقال بصوت.' }
```

## مفتاح Gemini (اختياري)

من غير مفتاح، كل حاجة شغالة: الشرح والبنك. المفتاح بيخلي المدرّس يجاوب على أي سؤال برّه البنك.

- المفتاح بيتحفظ في `localStorage` في متصفح المستخدم بس، ومش بيتكتب في الكود ولا في الريبو.
- المجاني من Google AI Studio، وموديل افتراضي `gemini-2.5-flash` (بيتغير من الإعدادات).

## معاينة سريعة للمطوّر

`index.html?demo=1&t=hoda&level=5&filled=1&silent=1` بيفتح المستوى الخامس مع مدرّسة معيّنة وبرنامج جاهز، من غير صوت.

## الكلمات المفتاحية

الكود بالإنجليزي: `forward`, `right`, `left`, `repeat n { }`, `if clear { }`, `if wall { }`, `if star { }`. الشرح والواجهة بالمصري.

## تسجيل الدخول بجوجل وفيسبوك

التطبيق بيفضل شغال من غير تسجيل: التقدّم بيتحفظ في `localStorage` على الجهاز.
لما `firebase-config.js` يبقى فيه إعدادات، بيظهر شريط الحساب في شاشة البداية، والتقدّم بيتزامن مع الحساب في Firestore.

- الدخول بطريقتين بس: Google و Facebook، مفيش إيميل/باسورد ولا أي مزوّد تاني.
- الملفات: `firebase-config.js` (الإعدادات) و`auth.js` (المنطق). مفيش أسرار في الكود: مفتاح Firebase ويب علني، والحماية من قواعد Firestore.
- لو الإعدادات فاضية، `auth.js` بيسكت وكل حاجة بتشتغل زي الأول.
- `index.html?acct=demo` بيعرض شكل شاشة الحساب قبل التفعيل (أزرار مقفولة ومكتوب إنها معاينة).

### قواعد Firestore

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{uid} {
      allow read, write: if request.auth != null && request.auth.uid == uid;
    }
  }
}
```

المستند: `users/{uid}` → `{ level, solved, name, updated }`.

### الدومينات المسموحة في Firebase

Authentication → Settings → Authorized domains: لازم يكون فيها `moahmedsadek40-hash.github.io` (والدومين اللي بتجرّب منه).
