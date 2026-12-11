/* الدخول: جوجل وفيسبوك بس. وتقدّم الطفل بيتحفظ على حسابه في Firestore.
   لو firebase-config.js فاضي، الملف ده بيسكت والتطبيق بيكمل من غير تسجيل. */
(function (root) {
  'use strict';

  var SDK_VERSION = '11.10.0';
  var SDK_BASE = 'https://www.gstatic.com/firebasejs/' + SDK_VERSION + '/';
  var SDK_FILES = ['firebase-app-compat.js', 'firebase-auth-compat.js', 'firebase-firestore-compat.js'];

  var Auth = {
    available: false,   // فيه إعدادات Firebase؟
    ready: false,       // الـ SDK اتحمّل
    sync: false,        // حفظ التقدّم على الحساب (Firestore) مفعّل؟
    user: null,         // { uid, name, photo, email, provider }
    error: '',          // رسالة فشل آخر محاولة
    busy: '',           // 'google' | 'facebook' وقت المحاولة
    _cbs: [],
    _auth: null,
    _db: null,
    _timer: null,
    _pending: null,
    _started: false
  };

  var MESSAGES = {
    'auth/unauthorized-domain': 'الدومين ده مش مضاف في الدومينات المسموحة في Firebase.',
    'auth/operation-not-allowed': 'طريقة الدخول دي لسه مش مفعّلة في إعدادات Firebase.',
    'auth/admin-restricted-operation': 'الدخول ده مقفول في إعدادات Firebase.',
    'auth/invalid-api-key': 'إعدادات Firebase فيها مفتاح غلط.',
    'auth/configuration-not-found': 'إعدادات Firebase ناقصة. راجع خطوات التفعيل.',
    'auth/account-exists-with-different-credential': 'فيه حساب بنفس الإيميل مسجل بطريقة تانية. جرّب الطريقة التانية.',
    'auth/popup-closed-by-user': 'قفلت النافذة قبل ما الدخول يتم.',
    'auth/cancelled-popup-request': 'قفلت النافذة قبل ما الدخول يتم.',
    'auth/popup-blocked': 'المتصفح منع النافذة. جرّب تاني.',
    'auth/network-request-failed': 'النت وقع في النص. جرّب تاني.',
    'auth/too-many-requests': 'محاولات كتير على نفس الجهاز. استنى شوية وجرّب.',
    'auth/internal-error': 'حصلت مشكلة من ناحية Firebase. جرّب تاني.',
    'auth/user-disabled': 'الحساب ده متوقف.'
  };

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = src;
      s.async = false;
      s.onload = function () { resolve(); };
      s.onerror = function () { reject(new Error('failed to load ' + src)); };
      document.head.appendChild(s);
    });
  }

  function config() {
    var c = root.FIREBASE_CONFIG;
    if (!c || typeof c !== 'object') return null;
    if (!c.apiKey || !c.projectId) return null;
    return c;
  }

  function mapUser(u) {
    if (!u) return null;
    var p = (u.providerData && u.providerData[0]) || {};
    return {
      uid: u.uid,
      name: (u.displayName || '').trim(),
      photo: u.photoURL || '',
      email: u.email || '',
      provider: p.providerId || ''
    };
  }

  function notify() {
    Auth._cbs.forEach(function (cb) {
      try { cb(Auth.user); } catch (e) { }
    });
  }

  function friendly(err) {
    var code = (err && (err.code || (err.error && err.error.code))) || '';
    if (MESSAGES[code]) return MESSAGES[code];
    return 'مش قادر أسجل دخول دلوقتي. جرّب تاني بعد شوية.';
  }

  function needsRedirect(err) {
    var code = (err && (err.code || (err.error && err.error.code))) || '';
    return code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment' ||
      code === 'auth/web-storage-unsupported';
  }

  /** تحميل Firebase وتشغيل مراقب حالة الدخول. */
  Auth.init = function () {
    if (Auth._started) return Promise.resolve(Auth.ready);
    Auth._started = true;
    var cfg = config();
    if (!cfg) return Promise.resolve(false);

    Auth.available = true;
    var chain = Promise.resolve();
    SDK_FILES.forEach(function (f) {
      chain = chain.then(function () { return loadScript(SDK_BASE + f); });
    });

    return chain.then(function () {
      root.firebase.initializeApp(cfg);
      Auth._auth = root.firebase.auth();
      Auth.sync = root.FIREBASE_SYNC === true;
      Auth._db = Auth.sync ? root.firebase.firestore() : null;
      try { Auth._auth.languageCode = 'ar'; } catch (e) { }
      Auth.ready = true;

      Auth._auth.onAuthStateChanged(function (u) {
        Auth.user = mapUser(u);
        Auth.busy = '';
        Auth.error = '';
        notify();
      });

      // رجوع من صفحة الدخول (الموبايل بيستخدم التحويل مش النافذة).
      return Auth._auth.getRedirectResult().catch(function (err) {
        Auth.error = friendly(err);
        Auth.busy = '';
        notify();
      });
    }).catch(function (err) {
      Auth.ready = false;
      Auth.error = 'مش قادر أشغّل خدمة الدخول دلوقتي. اتأكد من النت وجرّب تاني.';
      if (root.console && root.console.error) root.console.error('auth init failed:', err);
      notify();
      return false;
    });
  };

  Auth.onChange = function (cb) {
    if (typeof cb !== 'function') return;
    Auth._cbs.push(cb);
    if (Auth.ready) { try { cb(Auth.user); } catch (e) { } }
  };

  Auth.signIn = function (kind) {
    if (!Auth.ready) return Promise.reject(new Error('not-ready'));
    Auth.busy = kind;
    Auth.error = '';
    notify();

    var provider;
    if (kind === 'facebook') {
      provider = new root.firebase.auth.FacebookAuthProvider();
      provider.setCustomParameters({ display: 'popup' });
    } else {
      provider = new root.firebase.auth.GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
    }

    function fail(err2) {
      Auth.busy = '';
      Auth.error = friendly(err2);
      if (root.console && root.console.warn) root.console.warn('sign-in failed:', err2 && err2.code);
      notify();
      throw err2;
    }

    return Auth._auth.signInWithPopup(provider).then(function () {
      Auth.busy = '';
      notify();
    }).catch(function (err) {
      if (needsRedirect(err)) {
        return Auth._auth.signInWithRedirect(provider).catch(fail);
      }
      return fail(err);
    });
  };

  Auth.signOut = function () {
    if (!Auth.ready) return Promise.resolve();
    return Auth._auth.signOut().catch(function () { });
  };

  /** قراءة تقدم الطفل من حسابه. بترجع null لو مفيش حاجة محفوظة. */
  Auth.pull = function (uid) {
    if (!Auth.sync || !Auth._db || !uid) return Promise.resolve(null);
    return Auth._db.collection('users').doc(uid).get().then(function (snap) {
      return snap.exists ? snap.data() : null;
    }).catch(function () { return null; });
  };

  /** حفظ التقدم (بيتجمع كل ثانية عشان ميبقاش نداء لكل خطوة). */
  Auth.save = function (progress) {
    if (!Auth.sync || !Auth.user || !Auth._db || !progress) return;
    Auth._pending = progress;
    if (Auth._timer) clearTimeout(Auth._timer);
    Auth._timer = setTimeout(Auth.flush, 1200);
  };

  Auth.flush = function () {
    if (Auth._timer) { clearTimeout(Auth._timer); Auth._timer = null; }
    var data = Auth._pending;
    var user = Auth.user;
    if (!Auth.sync || !data || !user || !Auth._db) return Promise.resolve();
    Auth._pending = null;
    var doc = {
      level: data.level | 0,
      solved: data.solved || {},
      name: user.name || '',
      updated: root.firebase.firestore.FieldValue.serverTimestamp()
    };
    return Auth._db.collection('users').doc(user.uid).set(doc, { merge: true }).catch(function () { });
  };

  /** حذف بيانات الحساب من السيرفر (مستند users/{uid}) — حذف حقيقي مش تصفير. */
  Auth.clearRemote = function () {
    if (!Auth.sync || !Auth.user || !Auth._db) return Promise.resolve(false);
    if (Auth._timer) { clearTimeout(Auth._timer); Auth._timer = null; }
    Auth._pending = null;
    return Auth._db.collection('users').doc(Auth.user.uid).delete().then(function () {
      return true;
    }).catch(function (err) {
      if (root.console && root.console.warn) root.console.warn('clear failed:', err && err.code);
      return false;
    });
  };

  // لو قفل التاب قبل ما الحفظ يتم، بنحاول نحفظ بسرعة.
  if (root.addEventListener) {
    root.addEventListener('pagehide', function () { if (Auth._pending) Auth.flush(); });
    root.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden' && Auth._pending) Auth.flush();
    });
  }

  root.Auth = Auth;
})(window);
