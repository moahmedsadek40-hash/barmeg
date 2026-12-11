/* إعدادات Firebase لمشروع barmeg — دي القيم اللي جاية من Firebase Console.
   القيم دي مش أسرار: مفتاح الويب بيبان في المتصفح لأي حد بيفتح التطبيق،
   والحماية بتيجي من قواعد Firestore (كل حساب يقدر يقرأ ويكتب بياناته هو بس).

   FIREBASE_SYNC = حفظ تقدّم الطفل على الحساب (Firestore).
   مقفول دلوقتي عن قصد: التطبيق بيسجّل الدخول بس، والتقدّم بيفضل على الجهاز
   لحد ما صاحب التطبيق يوافق على تخزين تقدّم الأطفال على الحساب. */
window.FIREBASE_CONFIG = {
  apiKey: "AIzaSyCWBakT-7AJP8CzzeqFSS5J3R9y6DkKwFE",
  authDomain: "barmeg-647de.firebaseapp.com",
  projectId: "barmeg-647de",
  storageBucket: "barmeg-647de.firebasestorage.app",
  messagingSenderId: "618298490437",
  appId: "1:618298490437:web:ad2d306b8bdf05ca86ed2c",
  measurementId: "G-L1LKN99VFX"
};

window.FIREBASE_SYNC = false;
