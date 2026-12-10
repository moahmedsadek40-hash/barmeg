/* إعدادات Firebase — ده الملف الوحيد اللي بيتعدل بعد ما تعمل مشروع Firebase.
   لو سايبه null، التطبيق شغال عادي من غير تسجيل دخول، والتقدم بيتحفظ على الجهاز بس.

   إزاي تجيبها:
   Firebase Console → ⚙ Project settings → Your apps → Web app (</>) → SDK setup and configuration
   → انسخ الـ firebaseConfig كله وحطه مكان الـ null اللي تحت.

   القيم دي مش أسرار: مفتاح الويب بيبان في المتصفح عادي، والحماية بتيجي من قواعد Firestore. */
window.FIREBASE_CONFIG = null;

/* مثال للشكل المطلوب (شيل /* و *\/ وحط القيم بتاعتك):

window.FIREBASE_CONFIG = {
  apiKey: "AIza...",
  authDomain: "barmeg-12345.firebaseapp.com",
  projectId: "barmeg-12345",
  storageBucket: "barmeg-12345.firebasestorage.app",
  messagingSenderId: "1234567890",
  appId: "1:1234567890:web:abcdef"
};
*/
