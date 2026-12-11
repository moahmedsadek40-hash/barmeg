/* التطبيق: الشاشات، الشبكة، البلوكات، والمدرّس اللي بيتكلم. */
(function () {
  'use strict';

  var Core = window.Core;
  var Teachers = window.Teachers;
  var T = Teachers.TEACHERS;
  var LESSONS = Teachers.LESSONS;
  var Speech = window.Speech;
  var Brain = window.Brain;
  var Auth = window.Auth;

  function $(id) { return document.getElementById(id); }

  /* التقدّم بيتحفظ لكل حساب لوحده على نفس الجهاز: barmeg.<uid>.level.
     من غير حساب، بيتحفظ تحت مفتاح الجهاز زي الأول (barmeg.level).
     باقي الإعدادات (المدرّس، المفتاح، الصوت) بتفضل على الجهاز لكل الناس. */
  var PROGRESS_KEYS = { level: 1, solved: 1 };

  var store = {
    prefix: '',
    key: function (k) {
      return 'barmeg.' + (PROGRESS_KEYS[k] && store.prefix ? store.prefix + '.' : '') + k;
    },
    get: function (k, d) {
      try { var v = localStorage.getItem(store.key(k)); return v === null ? d : JSON.parse(v); } catch (e) { return d; }
    },
    set: function (k, v) {
      try { localStorage.setItem(store.key(k), JSON.stringify(v)); } catch (e) { }
    },
    remove: function (k) {
      try { localStorage.removeItem(store.key(k)); } catch (e) { }
    }
  };

  var S = {
    teacherId: store.get('teacher', 'male'),
    levelIndex: store.get('level', 0),
    solved: store.get('solved', {}),
    key: store.get('key', ''),
    model: store.get('model', 'gemini-2.5-flash'),
    sound: store.get('sound', true),
    voicePrefs: store.get('voices', {}),
    mode: 'blocks',
    program: [],
    target: null,
    running: false,
    anim: null,
    frames: null,
    lastResult: null,
    history: [],
    micOk: false,
    rec: null,
    listening: false,
    lastLine: '',
    demo: null,
    demoRunning: false,
    view: null,
    trail: {}
  };

  var el = {};

  function teacher() { return T[S.teacherId] || Teachers.ROSTER[0]; }
  function level() { return Core.LEVELS[Math.min(S.levelIndex, Core.LEVELS.length - 1)]; }

  /* ---------------- الحساب والتقدّم ---------------- */
  /* ?acct=demo بيعرض شكل شاشة الحساب قبل ما Firebase يتظبط. */
  var ACCT_DEMO = /[?&]acct=demo/.test(location.search);

  function progressNow() {
    return { level: S.levelIndex, solved: S.solved };
  }

  function saveProgress() {
    if (Auth && Auth.available) Auth.save(progressNow());
  }

  /** تقدم الحساب بيضاف على اللي على الجهاز، ومش بينزّل حد لمستوى ورا. */
  function applyRemoteProgress(p) {
    if (!p) return false;
    var levelMoved = false;
    if (typeof p.level === 'number' && p.level > S.levelIndex) {
      S.levelIndex = Math.min(p.level, Core.LEVELS.length - 1);
      store.set('level', S.levelIndex);
      levelMoved = true;
    }
    if (p.solved && typeof p.solved === 'object') {
      var added = false;
      Object.keys(p.solved).forEach(function (k) {
        if (p.solved[k] && !S.solved[k]) { S.solved[k] = true; added = true; }
      });
      if (added) store.set('solved', S.solved);
    }
    return levelMoved;
  }

  /** بنحوّل التقدّم المعروض لتقدّم الحساب اللي دخل، أو لحساب الجهاز لو خرج. */
  function useAccountProgress(uid) {
    store.prefix = uid || '';
    var lv = store.get('level', 0);
    S.levelIndex = (typeof lv === 'number' && lv > 0) ? Math.min(lv, Core.LEVELS.length - 1) : 0;
    var sv = store.get('solved', {});
    S.solved = (sv && typeof sv === 'object') ? sv : {};
  }

  /** لو الطفل جوّه الدرس، بنعيد رسمه بالتقدّم اللي بقى معروض. */
  function repaintProgress(remoteMoved) {
    if (!el.lesson || el.lesson.hidden) return;
    renderLevel();
    if (remoteMoved) {
      say('لقيت تقدّمك على حسابك. رجعناك للمستوى ' + ar(S.levelIndex + 1) + '.', { key: 'sync-back' });
    }
  }

  function mkAcctBtn(label, cls, fn) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = cls;
    b.textContent = label;
    b.addEventListener('click', fn);
    return b;
  }

  function doSignIn(kind) {
    if (!Auth || !Auth.ready) return;
    Speech.stop();
    Auth.signIn(kind).catch(function () { paintAccount(); });
  }

  function paintAccount() {
    if (!el.accountBar) return;
    var available = !!(Auth && Auth.available);
    var sync = available && Auth.sync;
    var demo = ACCT_DEMO && !available;
    // كارت الدخول في شاشة البداية بيظهر بس لما حفظ التقدّم على الحساب يبقى مفعّل،
    // عشان ما نوعدش الطفل بحاجة مش شغالة. الدخول نفسه موجود في الإعدادات.
    el.accountBar.hidden = !(sync || demo);
    if (el.acctSettings) el.acctSettings.hidden = !(available || demo);
    if (!available && !demo) return;

    if (demo) {
      el.acctGuest.hidden = false;
      el.acctIn.hidden = true;
      el.googleBtn.disabled = true;
      el.facebookBtn.disabled = true;
      el.acctMsg.textContent = 'ده شكل الشاشة بس. الأزرار بتشتغل بعد ما نفعّل Firebase.';
      el.acctMsg.hidden = false;
      if (el.acctSettingsLine) el.acctSettingsLine.textContent = 'الحساب هيتفعّل بعد خطوات Firebase.';
      if (el.acctSettingsBtns) el.acctSettingsBtns.innerHTML = '';
      return;
    }

    var u = Auth.user;
    el.acctGuest.hidden = !!u;
    el.acctIn.hidden = !u;

    if (u) {
      el.acctName.textContent = u.name || u.email || 'حسابك';
      if (u.photo) {
        el.acctPhoto.src = u.photo;
        el.acctPhoto.hidden = false;
      } else {
        el.acctPhoto.hidden = true;
        el.acctPhoto.removeAttribute('src');
      }
    }

    if (Auth.error && !u) {
      el.acctMsg.textContent = Auth.error;
      el.acctMsg.hidden = false;
    } else {
      el.acctMsg.hidden = true;
      el.acctMsg.textContent = '';
    }

    var busy = Auth.busy || '';
    [['google', el.googleBtn], ['facebook', el.facebookBtn]].forEach(function (pair) {
      var btn = pair[1];
      if (!btn) return;
      btn.disabled = !!busy;
      btn.classList.toggle('busy', busy === pair[0]);
    });

    paintSettingsAccount(u, busy);
  }

  function paintSettingsAccount(u, busy) {
    if (!el.acctSettingsLine || !el.acctSettingsBtns) return;
    el.acctSettingsLine.textContent = u
      ? 'مسجّل دخول: ' + (u.name || u.email || 'حسابك') +
        (Auth.sync ? '. تقدّمك محفوظ على الحساب.' : ' (حفظ التقدّم على الحساب مش مفعّل).')
      : 'مش مسجّل دخول. تقدّمك على الجهاز ده بس.';
    var box = el.acctSettingsBtns;
    box.innerHTML = '';
    if (u) {
      box.appendChild(mkAcctBtn('خروج من الحساب', 'ghost-btn acct-out-btn', function () { Auth.signOut(); }));
    } else {
      box.appendChild(mkAcctBtn('الدخول بجوجل', 'acct-btn acct-google', function () { doSignIn('google'); }));
      box.appendChild(mkAcctBtn('الدخول بفيسبوك', 'acct-btn acct-facebook', function () { doSignIn('facebook'); }));
      if (busy) {
        var w = document.createElement('p');
        w.className = 'acct-msg';
        w.textContent = 'بنفتح صفحة الدخول...';
        box.appendChild(w);
      } else if (Auth.error) {
        var m = document.createElement('p');
        m.className = 'acct-msg';
        m.textContent = Auth.error;
        box.appendChild(m);
      }
    }
  }

  function initAccount() {
    if (!Auth) return;
    ['accountBar', 'acctGuest', 'acctIn', 'acctPhoto', 'acctName', 'acctState', 'acctMsg',
      'googleBtn', 'facebookBtn', 'signOutBtn', 'acctSettings', 'acctSettingsLine',
      'acctSettingsBtns'].forEach(function (id) { el[id] = $(id); });
    if (el.googleBtn) el.googleBtn.addEventListener('click', function () { doSignIn('google'); });
    if (el.facebookBtn) el.facebookBtn.addEventListener('click', function () { doSignIn('facebook'); });
    if (el.signOutBtn) el.signOutBtn.addEventListener('click', function () { Auth.signOut(); });

    Auth.onChange(function (u) {
      useAccountProgress(u && u.uid);
      paintAccount();
      repaintProgress(false);
      if (!u) return;
      Auth.pull(u.uid).then(function (p) {
        var moved = applyRemoteProgress(p);
        saveProgress();
        paintAccount();
        repaintProgress(moved);
      });
    });

    Auth.init().then(function () { paintAccount(); });
  }

  var KIND_WORD = {};
  KIND_WORD[Core.MOVE] = 'forward';
  KIND_WORD[Core.TRIGHT] = 'right';
  KIND_WORD[Core.TLEFT] = 'left';
  KIND_WORD[Core.REPEAT] = 'repeat';
  KIND_WORD[Core.IF] = 'if';

  var AR_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  function ar(n) {
    return String(n).split('').map(function (d) {
      return /[0-9]/.test(d) ? AR_DIGITS[+d] : d;
    }).join('');
  }

  /* ---------------- شاشة البداية ---------------- */
  function renderWelcome() {
    el.teacherCards.innerHTML = '';
    var groups = [
      { label: 'مدرّسين', gender: 'male' },
      { label: 'مدرّسات', gender: 'female' }
    ];
    groups.forEach(function (g) {
      var head = document.createElement('div');
      head.className = 'tgroup';
      head.textContent = g.label;
      el.teacherCards.appendChild(head);
      var grid = document.createElement('div');
      grid.className = 'tgrid';
      Teachers.ROSTER.filter(function (t) { return t.gender === g.gender; }).forEach(function (t) {
        var b = document.createElement('button');
        b.className = 'tcard';
        b.setAttribute('data-teacher', t.id);
        b.innerHTML = '<div class="avatar">' + Teachers.avatar(t) + '</div>' +
          '<div class="tcard-name">' + t.name + '</div>' +
          '<div class="tcard-tag">' + t.tag + '</div>';
        b.addEventListener('click', function () {
          Speech.unlock();
          startLesson(t.id);
        });
        grid.appendChild(b);
      });
      el.teacherCards.appendChild(grid);
    });
  }

  function startLesson(id) {
    S.teacherId = id;
    store.set('teacher', id);
    el.welcome.hidden = true;
    el.lesson.hidden = false;
    el.avatar.innerHTML = Teachers.avatar(teacher());
    el.teacherName.textContent = teacher().name;
    S.history = [];
    renderLevel();
    renderSuggestions();
    var first = !Object.keys(S.solved).length;
    speakIntro(first);
  }

  function introLine(first) {
    var t = teacher(), lv = level(), L = LESSONS[lv.id] || {};
    var head = first ? t.lines.greet + ' ' : '';
    return head + 'المستوى ' + ar(lv.id) + ': ' + lv.title + '. ' + L.goal;
  }

  var DEMO_LINES = {
    move: 'هضيف forward، يعني خطوة لقدام.',
    right: 'هضيف right، يعني لف يمين.',
    left: 'هضيف left، يعني لف شمال.',
    repeat: 'هضيف repeat، وده بيكرر اللي جواه.',
    'if': 'هضيف if، وده بينفّذ بشرط.'
  };
  var DEMO_MAX = 3;

  function demoSteps() {
    var lv = level(), prog, steps = [];
    try { prog = Core.parse(lv.solution); } catch (e) { return steps; }
    (function walk(list) {
      for (var i = 0; i < list.length && steps.length < DEMO_MAX; i++) {
        var n = list[i];
        steps.push({ kind: n.k || n.kind });
        if (n.body && n.body.length) walk(n.body);
      }
    })(prog);
    return steps;
  }

  function clearGlow() {
    Array.prototype.forEach.call(document.querySelectorAll('.pal-btn.demo-glow'), function (b) {
      b.classList.remove('demo-glow');
    });
  }

  function glowPalette(kind) {
    clearGlow();
    var b = el.palette.querySelector('.pal-btn.' + kind);
    if (b) b.classList.add('demo-glow');
  }

  function stopDemo() {
    S.demo = null;
    S.demoRunning = false;
    clearGlow();
  }

  function startDemo(onDone) {
    stopDemo();
    var steps = demoSteps();
    if (!steps.length) { if (onDone) onDone(); return; }
    if (S.mode === 'text') setMode('blocks');
    S.program = [];
    S.target = null;
    renderProgram();
    syncCode();
    updatePaletteAttention();
    S.demo = { i: 0, steps: steps, onDone: onDone };
    demoNext();
  }

  function demoNext() {
    var d = S.demo;
    if (!d) return;
    if (d.i >= d.steps.length) { demoRun(); return; }
    var st = d.steps[d.i++];
    glowPalette(st.kind);
    addNode(st.kind);
    say(DEMO_LINES[st.kind] || 'هضيف البلوك ده.', {
      key: 'demo-' + teacher().gender + '-' + st.kind,
      after: function () {
        if (!S.demo) return;
        setTimeout(demoNext, 260);
      }
    });
  }

  function demoRun() {
    var d = S.demo;
    if (!d) return;
    S.demoRunning = true;
    onRun();
    say('هدوس شغّل وأشوف.', {
      key: 'demo-' + teacher().gender + '-run',
      after: function () { }
    });
  }

  function speakIntro(first) {
    var L = LESSONS[level().id] || {}, lv = level(), t = teacher();
    var words = lv.palette.map(function (k) { return KIND_WORD[k]; }).filter(Boolean);
    say(introLine(first), {
      key: first ? 'greet-' + t.id : '',
      after: function () {
        sayWords(words, function () {
          say(L.goal, {
            key: 'goal-' + lv.id,
            after: function () {
              startDemo(function () {
                say(L.question, { key: 'question-' + lv.id, after: maybeListen });
              });
            }
          });
        });
      }
    });
  }

  /** المدرّس ينطق الأوامر بالإنجليزي الأول، وبعدها يشرح بالمصري. */
  function sayWords(words, after) {
    after = after || function () { };
    if (!S.sound || !words.length || !Speech.supported || !Speech.enVoice()) { after(); return; }
    var text = words.join(', ');
    el.bubbleText.textContent = 'الأوامر: ' + text;
    S.lastLine = el.bubbleText.textContent;
    el.avatarWrap.classList.add('speaking');
    Speech.speakEn(text, {
      key: 'kw-' + words[0],
      onend: function () { el.avatarWrap.classList.remove('speaking'); after(); }
    });
  }

  function maybeListen() {
    if (S.micOk && S.sound) setTimeout(startListening, 200);
  }

  /* ---------------- الكلام ---------------- */
  function say(text, opts) {
    opts = opts || {};
    S.lastLine = text;
    el.bubbleText.textContent = text;
    el.bubble.classList.remove('thinking');
    el.bubble.scrollTop = 0;
    S.history.push({ role: 'teacher', text: text });
    if (S.history.length > 12) S.history.shift();
    if (!S.sound) {
      if (opts.after) opts.after();
      return;
    }
    var t = teacher();
    var voice = Speech.pickVoice(t, S.voicePrefs[S.teacherId]);
    el.avatarWrap.classList.add('speaking');
    Speech.say({
      text: text,
      key: opts.key || '',
      lang: 'ar',
      voice: voice,
      teacher: t,
      voiceURI: S.voicePrefs[S.teacherId],
      rate: t.rate,
      pitch: t.pitch,
      onend: function () {
        el.avatarWrap.classList.remove('speaking');
        updateVoiceNote();
        if (opts.after) opts.after();
      }
    });
  }

  function chosenVoice() {
    return Speech.pickVoice(teacher(), S.voicePrefs[S.teacherId]);
  }

  function voiceLabel() {
    var v = chosenVoice();
    if (!v) return 'مفيش صوت عربي';
    return v.name + ' (' + v.lang + ')';
  }

  /** سطر صغير يقول سبب مشكلة الصوت لو فيه مشكلة. */
  function updateVoiceNote() {
    var note = el.voiceNote;
    if (!note) return;
    var msg = '';
    if (!Speech.supported) {
      msg = 'المتصفح ده مش بيدعم الكلام. الكلام مكتوب هنا، وكل حاجة شغالة.';
    } else if (S.sound && !Speech.arabicVoices().length) {
      msg = 'تليفونك مفيهوش صوت عربي، فالمدرّس مش هيتكلم. نزّله من: الإعدادات ← النظام ← اللغة والإدخال ← إخراج النص إلى كلام ← تثبيت بيانات الصوت العربي. لحد ساعتها كل الكلام مكتوب هنا.';
    } else if (S.sound && Speech.lastError === 'not-allowed') {
      msg = 'المتصفح رفض يشغّل الصوت. دوس 🔊 فوق تاني، واتأكد إن صوت التليفون مش على السايلنت.';
    } else if (S.sound && Speech.lastError) {
      msg = 'الصوت وقف (' + Speech.lastError + '). الكلام مكتوب هنا.';
    }
    note.textContent = msg;
    note.hidden = !msg;
  }

  function paintSoundBtn() {
    if (!el.soundBtn) return;
    el.soundBtn.textContent = S.sound ? '🔊' : '🔇';
    el.soundBtn.classList.toggle('off', !S.sound);
    el.soundBtn.setAttribute('aria-label', S.sound ? 'الصوت شغال' : 'الصوت مقفول');
  }

  function think(text) {
    el.bubble.classList.add('thinking');
    el.bubbleText.textContent = text || 'لحظة واحدة...';
  }

  /* ---------------- المستوى والشبكة ---------------- */
  var SUGGESTIONS = [
    'يعني إيه متغير؟',
    'ليه الكود مش بيشتغل؟',
    'أبدأ بإيه في البرمجة؟',
    'محتاج رياضة؟',
    'يعني إيه شرط؟',
    'هتعلم في قد إيه؟',
    'البلوكات ولا الكتابة؟',
    'إزاي أتمرن على تليفون ضعيف؟'
  ];
  var suggestOffset = 0;

  function renderSuggestions() {
    var host = el.suggest;
    if (!host) return;
    host.innerHTML = '';
    for (var i = 0; i < 3; i++) {
      var q = SUGGESTIONS[(suggestOffset + i) % SUGGESTIONS.length];
      var b = document.createElement('button');
      b.className = 'sug-chip';
      b.textContent = q;
      (function (question) {
        b.addEventListener('click', function () {
          suggestOffset += 3;
          renderSuggestions();
          askQuestion(question);
        });
      })(q);
      host.appendChild(b);
    }
  }

  function renderLevel() {
    var lv = level();
    el.levelChip.textContent = 'المستوى ' + ar(lv.id) + ' · ' + lv.title;
    S.program = [];
    S.target = null;
    S.frames = null;
    S.lastResult = null;
    resetView();
    renderPalette();
    renderProgram();
    syncCode();
    updatePaletteAttention();
    updateBadges(0, 0);
    drawGrid();
  }

  function resetView() {
    var lv = level();
    S.view = { r: lv.start.r, c: lv.start.c, d: lv.startDir, stars: 0 };
    S.trail = {};
  }

  function roundRect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }

  function starPath(g, cx, cy, R, r) {
    g.beginPath();
    for (var i = 0; i < 10; i++) {
      var ang = -Math.PI / 2 + i * Math.PI / 5;
      var rad = i % 2 === 0 ? R : r;
      var x = cx + Math.cos(ang) * rad, y = cy + Math.sin(ang) * rad;
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.closePath();
  }

  function drawGrid() {
    if (!S.view || !el.grid) return;
    var lv = level(), cv = el.grid;
    var pad = 8;
    var avail = (cv.parentElement.clientWidth || 320) - 16;
    var maxH = Math.max(100, Math.min(window.innerHeight * 0.29, 270));
    var cell = Math.floor(Math.min(avail / lv.W, maxH / lv.H, 54));
    var w = cell * lv.W, h = cell * lv.H;
    var dpr = window.devicePixelRatio || 1;
    cv.style.width = (w + pad * 2) + 'px';
    cv.style.height = (h + pad * 2) + 'px';
    cv.width = Math.round((w + pad * 2) * dpr);
    cv.height = Math.round((h + pad * 2) * dpr);
    var g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w + pad * 2, h + pad * 2);
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, w + pad * 2, h + pad * 2);

    for (var r = 0; r < lv.H; r++) {
      for (var c = 0; c < lv.W; c++) {
        var x = pad + c * cell, y = pad + r * cell;
        var rad = Math.min(11, cell * 0.24);
        g.fillStyle = S.trail[r + ',' + c] ? '#e2f2ea' : '#f1f5fb';
        roundRect(g, x + 1.5, y + 1.5, cell - 3, cell - 3, rad);
        g.fill();
        if (lv.walls[r][c]) {
          g.fillStyle = '#26344b';
          roundRect(g, x + 3, y + 3, cell - 6, cell - 6, rad * 0.8);
          g.fill();
        }
        if (lv.stars[r][c] && !S.trail[r + ',' + c]) {
          g.fillStyle = '#f6b93b';
          starPath(g, x + cell / 2, y + cell / 2, cell * 0.27, cell * 0.11);
          g.fill();
        }
        if (r === lv.goal.r && c === lv.goal.c) {
          var gx = x + cell * 0.5, gy = y + cell * 0.5;
          g.fillStyle = 'rgba(22,163,74,.14)';
          g.beginPath(); g.arc(gx, gy, cell * 0.36, 0, Math.PI * 2); g.fill();
          g.strokeStyle = '#15803d';
          g.lineWidth = Math.max(2, cell * 0.06);
          g.beginPath();
          g.moveTo(gx - cell * 0.12, gy + cell * 0.24);
          g.lineTo(gx - cell * 0.12, gy - cell * 0.26);
          g.stroke();
          g.fillStyle = '#16a34a';
          g.beginPath();
          g.moveTo(gx - cell * 0.1, gy - cell * 0.26);
          g.lineTo(gx + cell * 0.22, gy - cell * 0.13);
          g.lineTo(gx - cell * 0.1, gy + 0.02 * cell);
          g.closePath();
          g.fill();
        }
      }
    }

    // الروبوت
    var cx = pad + S.view.c * cell + cell / 2;
    var cy = pad + S.view.r * cell + cell / 2;
    g.fillStyle = 'rgba(22,35,58,.10)';
    g.beginPath(); g.arc(cx, cy + cell * 0.06, cell * 0.31, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ff8a3d';
    g.beginPath(); g.arc(cx, cy, cell * 0.29, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#e2701f';
    g.lineWidth = Math.max(1.5, cell * 0.045);
    g.stroke();
    g.fillStyle = '#ffffff';
    var eo = cell * 0.1;
    g.beginPath(); g.arc(cx - eo, cy - cell * 0.05, Math.max(1.6, cell * 0.055), 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(cx + eo, cy - cell * 0.05, Math.max(1.6, cell * 0.055), 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#7a3a10';
    g.lineWidth = Math.max(1.4, cell * 0.04);
    g.beginPath();
    g.arc(cx, cy + cell * 0.03, cell * 0.11, 0.2 * Math.PI, 0.8 * Math.PI);
    g.stroke();

    // سهم الاتجاه
    var dirs = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    var dd = dirs[S.view.d];
    var ax = cx + dd[0] * cell * 0.42, ay = cy + dd[1] * cell * 0.42;
    var px = -dd[1], py = dd[0];
    var s1 = cell * 0.09;
    g.fillStyle = '#26344b';
    g.beginPath();
    g.moveTo(ax + dd[0] * s1, ay + dd[1] * s1);
    g.lineTo(ax - dd[0] * s1 + px * s1, ay - dd[1] * s1 + py * s1);
    g.lineTo(ax - dd[0] * s1 - px * s1, ay - dd[1] * s1 - py * s1);
    g.closePath();
    g.fill();
  }

  function updateBadges(stars) {
    el.stepsBadge.textContent = 'خطوات: ' + ar(stars === undefined ? 0 : (S.lastSteps || 0));
    var lv = level();
    if (lv.starCount > 0) {
      el.starsBadge.hidden = false;
      el.starsBadge.textContent = '⭐ ' + ar(stars || 0) + '/' + ar(lv.starCount);
    } else {
      el.starsBadge.hidden = true;
    }
  }

  /* ---------------- البلوكات ---------------- */
  var PALETTE_ALL = [
    { kind: Core.MOVE, en: 'forward', ar: 'خطوة لقدام' },
    { kind: Core.TRIGHT, en: 'right', ar: 'لف يمين' },
    { kind: Core.TLEFT, en: 'left', ar: 'لف شمال' },
    { kind: Core.REPEAT, en: 'repeat', ar: 'كرر' },
    { kind: Core.IF, en: 'if', ar: 'لو' }
  ];

  function renderPalette() {
    var lv = level();
    el.palette.innerHTML = '';
    PALETTE_ALL.forEach(function (p) {
      var allowed = lv.palette.indexOf(p.kind) >= 0;
      var b = document.createElement('button');
      b.className = 'pal-btn ' + p.kind + (allowed ? '' : ' dim');
      b.innerHTML = '<b>' + p.en + '</b><span>' + p.ar + '</span>';
      b.setAttribute('aria-disabled', allowed ? 'false' : 'true');
      b.addEventListener('click', function () {
        if (allowed) addFromPalette(p.kind);
        else explainLocked(p);
      });
      el.palette.appendChild(b);
    });
    updatePaletteAttention();
  }

  /** البلوكات هي أول حاجة تلفت النظر طول ما البرنامج فاضي. */
  function updatePaletteAttention() {
    var bar = el.palette && el.palette.parentNode;
    if (!bar || !bar.classList) return;
    bar.classList.toggle('attn', !S.program || !S.program.length);
  }

  /** لو الطالب في وضع الكتابة، البلوك بيرجّعه لوضع البلوكات ويضيفه. */
  function addFromPalette(kind) {
    stopDemo();
    if (S.mode === 'text') {
      try {
        S.program = Core.parse(el.codeArea.value);
        S.target = null;
        el.codeError.textContent = '';
      } catch (e) {
        el.codeError.textContent = 'سطر ' + ar(e.line) + ': ' + e.message;
        say('الكتابة فيها غلطة في سطر ' + ar(e.line) + ': ' + e.message + '. صلّحها وبعدين نضيف البلوك.');
        return;
      }
      S.mode = 'blocks';
      Array.prototype.forEach.call(document.querySelectorAll('.tab[data-mode]'), function (b) {
        b.classList.toggle('on', b.getAttribute('data-mode') === 'blocks');
      });
      el.codeArea.hidden = true;
      el.program.hidden = false;
      el.targetHint.hidden = false;
      renderProgram();
    }
    addNode(kind);
  }

  /** بلوك لسه مش في المستوى ده: بنقول إمتى هيفتح بدل ما الضغطة تضيع. */
  function explainLocked(p) {
    var first = null;
    for (var i = 0; i < Core.LEVELS.length; i++) {
      if (Core.LEVELS[i].palette.indexOf(p.kind) >= 0) { first = Core.LEVELS[i].id; break; }
    }
    say(first
      ? 'البلوك ' + p.en + ' (' + p.ar + ') هيفتح في المستوى ' + ar(first) + '. في المستوى ده استخدم البلوكات الملوّنة.'
      : 'البلوك ده لسه مش متاح في المستوى ده.');
  }

  function addNode(kind) {
    var n = Core.node(kind);
    if (kind === Core.REPEAT) n.n = 4;
    if (S.target && S.target.body) S.target.body.push(n); else S.program.push(n);
    if (n.isContainer) S.target = n;
    renderProgram();
    syncCode();
    updatePaletteAttention();
  }

  function findParent(list, node) {
    for (var i = 0; i < list.length; i++) {
      if (list[i] === node) return { list: list, index: i };
      var inner = findParent(list[i].body, node);
      if (inner) return inner;
    }
    return null;
  }

  function removeNode(node) {
    var p = findParent(S.program, node);
    if (!p) return;
    p.list.splice(p.index, 1);
    if (S.target === node) S.target = null;
    renderProgram();
    syncCode();
  }

  function renderProgram() {
    var host = el.program;
    host.innerHTML = '';
    if (!S.program.length) host.classList.add('empty'); else host.classList.remove('empty');
    host.appendChild(buildList(S.program, 0));
    var hint = S.target ? ('هيضيف جوه: ' + Core.codeLabel(S.target)) : 'هيضيف في آخر البرنامج';
    el.targetHint.textContent = hint;
  }

  function buildList(list, depth) {
    var wrap = document.createElement('div');
    wrap.className = 'body-wrap';
    list.forEach(function (node) {
      wrap.appendChild(buildRow(node, depth));
    });
    return wrap;
  }

  function buildRow(node, depth) {
    var row = document.createElement('div');
    row.className = 'row-block';
    var chip = document.createElement('div');
    chip.className = 'chip ' + node.k;
    chip.setAttribute('data-node', node.id);

    if (node.k === Core.REPEAT) {
      var minus = document.createElement('button');
      minus.className = 'count-btn'; minus.textContent = '−';
      minus.addEventListener('click', function (e) {
        e.stopPropagation();
        node.n = Math.max(1, (node.n || 1) - 1);
        renderProgram(); syncCode();
      });
      var plus = document.createElement('button');
      plus.className = 'count-btn'; plus.textContent = '+';
      plus.addEventListener('click', function (e) {
        e.stopPropagation();
        node.n = Math.min(30, (node.n || 1) + 1);
        renderProgram(); syncCode();
      });
      var label = document.createElement('span');
      label.textContent = 'repeat';
      var group = document.createElement('span');
      group.className = 'count-group';
      var num = document.createElement('b');
      num.textContent = ar(node.n);
      group.appendChild(minus); group.appendChild(num); group.appendChild(plus);
      chip.appendChild(label); chip.appendChild(group);
      chip.addEventListener('click', function () { S.target = node; renderProgram(); });
    } else if (node.k === Core.IF) {
      var cond = document.createElement('span');
      cond.className = 'cond';
      cond.setAttribute('dir', 'ltr');
      cond.textContent = 'if ' + Core.condCode(node.c);
      chip.appendChild(cond);
      chip.addEventListener('click', function (e) {
        e.stopPropagation();
        if (S.target !== node) { S.target = node; renderProgram(); return; }
        node.c = node.c === Core.C_CLEAR ? Core.C_WALL : (node.c === Core.C_WALL ? Core.C_STAR : Core.C_CLEAR);
        renderProgram(); syncCode();
      });
    } else {
      chip.textContent = Core.codeLabel(node);
    }

    if (S.target === node) chip.classList.add('exec-target');
    var x = document.createElement('span');
    x.className = 'x'; x.textContent = '✕';
    x.addEventListener('click', function (e) { e.stopPropagation(); removeNode(node); });
    chip.appendChild(x);
    row.appendChild(chip);

    if (node.isContainer) {
      var body = document.createElement('div');
      body.className = 'body' + (S.target === node ? ' target' : '') + (node.body.length ? '' : ' empty');
      node.body.forEach(function (child) { body.appendChild(buildRow(child, depth + 1)); });
      body.addEventListener('click', function (e) {
        if (e.target === body) { S.target = node; renderProgram(); }
      });
      row.appendChild(body);
    }
    return row;
  }

  function syncCode() {
    if (S.mode === 'blocks') el.codeArea.value = Core.toCode(S.program);
  }

  function setMode(mode) {
    if (mode === S.mode) return;
    if (mode === 'text') {
      el.codeArea.value = Core.toCode(S.program);
    } else {
      try {
        var prog = Core.parse(el.codeArea.value);
        S.program = prog;
        S.target = null;
        el.codeError.textContent = '';
      } catch (e) {
        el.codeError.textContent = 'سطر ' + ar(e.line) + ': ' + e.message;
        say('الكتابة فيها غلطة في سطر ' + ar(e.line) + ': ' + e.message + ' صلّحها الأول وبعدين نرجع للبلوكات.');
        return;
      }
    }
    S.mode = mode;
    Array.prototype.forEach.call(document.querySelectorAll('.tab[data-mode]'), function (b) {
      b.classList.toggle('on', b.getAttribute('data-mode') === mode);
    });
    el.codeArea.hidden = mode !== 'text';
    el.program.hidden = mode === 'text';
    el.targetHint.hidden = mode === 'text';
    // البلوكات بتفضل ظاهرة في الوضعين، والضغط عليها بيرجّع لوضع البلوكات
    el.palette.hidden = false;
    if (mode === 'blocks') { renderProgram(); }
  }

  /* ---------------- التشغيل ---------------- */
  function currentProgram() {
    if (S.mode === 'text') {
      var prog = Core.parse(el.codeArea.value);
      return prog;
    }
    return S.program;
  }

  function onRun() {
    if (S.running) return;
    var prog;
    try {
      prog = currentProgram();
      el.codeError.textContent = '';
    } catch (e) {
      el.codeError.textContent = 'سطر ' + ar(e.line) + ': ' + e.message;
      say('قبل ما نشغّل، في غلطة في سطر ' + ar(e.line) + ': ' + e.message);
      return;
    }
    S.program = prog;
    if (S.mode === 'blocks') syncCode();
    var res = Core.run(level(), prog);
    S.lastResult = res;
    S.frames = res.frames;
    S.trail = {};
    S.lastSteps = 0;
    animate();
  }

  function animate() {
    var i = 0;
    S.running = true;
    toggleRunning(true);
    var frames = S.frames;
    function step() {
      if (!S.running) return;
      if (i >= frames.length) {
        S.running = false;
        toggleRunning(false);
        highlight(0);
        finishRun();
        return;
      }
      var f = frames[i++];
      S.view = { r: f.r, c: f.c, d: f.d, stars: f.stars };
      if (i > 1) S.trail[f.r + ',' + f.c] = true;
      highlight(f.nodeId);
      drawGrid();
      el.stepsBadge.textContent = 'خطوات: ' + ar(i - 1);
      if (level().starCount > 0) {
        el.starsBadge.hidden = false;
        el.starsBadge.textContent = '⭐ ' + ar(f.stars) + '/' + ar(level().starCount);
      }
      S.anim = setTimeout(step, i === 1 ? 380 : 250);
    }
    step();
  }

  function highlight(nodeId) {
    Array.prototype.forEach.call(document.querySelectorAll('.chip.exec'), function (n) {
      n.classList.remove('exec');
    });
    if (!nodeId) return;
    var node = document.querySelector('.chip[data-node="' + nodeId + '"]');
    if (node) {
      node.classList.add('exec');
      if (node.scrollIntoView) {
        try { node.scrollIntoView({ block: 'nearest' }); } catch (e) { }
      }
    }
  }

  function toggleRunning(on) {
    el.runBtn.disabled = on;
    el.stopBtn.hidden = !on;
    el.runBtn.textContent = on ? 'بيشتغل...' : 'شغّل';
  }

  function stopRun() {
    S.running = false;
    if (S.anim) clearTimeout(S.anim);
    toggleRunning(false);
    highlight(0);
    resetView();
    drawGrid();
  }

  function finishRun() {
    var res = S.lastResult, lv = level(), t = teacher();
    if (!res) return;
    if (S.demoRunning) {
      S.demoRunning = false;
      var d = S.demo;
      say('شوفت؟ كده البرنامج بيشتغل. دورك انت، جرّب لوحدك.', {
        key: 'demo-' + t.gender + '-done',
        after: function () {
          S.program = [];
          S.target = null;
          renderProgram();
          syncCode();
          updatePaletteAttention();
          var cb = d && d.onDone;
          stopDemo();
          if (cb) cb();
        }
      });
      return;
    }
    if (res.success) {
      S.solved[lv.id] = true;
      store.set('solved', S.solved);
      saveProgress();
      S.lastRunText = 'نجح في ' + res.steps + ' خطوة';
      el.flash.classList.remove('on');
      say(t.lines.praise, {
        key: 'praise-' + t.id,
        after: function () {
          say(lv.id < Core.LEVELS.length ? 'تحب نكمّل للمستوى اللي بعده؟' : 'ده آخر مستوى في النسخة دي، شكراً لمحاولتك.', { key: 'ask-next' });
        }
      });
      showNextCard();
    } else if (res.crashed) {
      S.lastRunText = 'خبط في حيطة';
      el.flash.classList.remove('on');
      void el.flash.offsetWidth;
      el.flash.classList.add('on');
      say(t.lines.crash, {
        key: 'crash-' + t.id,
        after: function () {
          say('الروبوت خبط في حيطة. بص على البلوك اللي قبل الخبطة، غالباً محتاج يلف الأول قبل ما يكمّل.');
        }
      });
    } else if (res.tooLong) {
      S.lastRunText = 'البرنامج طويل';
      say('برنامجك طويل أوي. جرّب تستخدم كرر بدل ما تكرر نفس البلوك عشر مرات.', { key: 'too-long' });
    } else {
      S.lastRunText = res.error || 'مش نجح';
      say(res.error || 'مش نجح. جرّب تاني.');
    }
  }

  function showNextCard() {
    removeNextCard();
    if (S.levelIndex >= Core.LEVELS.length - 1) return;
    var next = Core.LEVELS[S.levelIndex + 1];
    var card = document.createElement('div');
    card.className = 'next-card';
    card.id = 'nextCard';
    card.innerHTML = '<span>المستوى اللي بعده: ' + next.title + '</span>';
    var b = document.createElement('button');
    b.textContent = 'يلا';
    b.addEventListener('click', nextLevel);
    card.appendChild(b);
    var host = document.querySelector('.main') || document.body;
    host.appendChild(card);
    if (card.scrollIntoView) { try { card.scrollIntoView({ block: 'nearest' }); } catch (e) { } }
  }

  function removeNextCard() {
    var c = $('nextCard');
    if (c && c.parentNode) c.parentNode.removeChild(c);
  }

  function nextLevel() {
    removeNextCard();
    if (S.levelIndex >= Core.LEVELS.length - 1) return;
    S.levelIndex++;
    store.set('level', S.levelIndex);
    saveProgress();
    S.history = [];
    renderLevel();
    speakIntro(false);
  }

  /* ---------------- الأسئلة والردود ---------------- */
  function sendAnswer() {
    var text = (el.answerInput.value || '').trim();
    if (!text) return;
    el.answerInput.value = '';
    askQuestion(text);
  }

  function askQuestion(text) {
    S.history.push({ role: 'student', text: text });
    think('بيفكر في سؤالك...');
    var lv = level();
    Brain.answer({
      text: text,
      teacher: teacher(),
      level: lv,
      programCode: Core.toCode(S.program),
      lastRun: S.lastRunText,
      history: S.history.slice(-6),
      key: S.key,
      model: S.model
    }).then(function (res) {
      if (res.source === 'ai' || res.source === 'bank' || res.source === 'fallback' || res.source === 'error') {
        say(res.text, { key: res.id ? 'bank-' + res.id : '' });
      }
    });
  }

  function startListening() {
    if (S.listening) return;
    if (!Speech.recognitionSupported) {
      say('المايك مش متاح في المتصفح ده. اكتب سؤالك في الخانة اللي تحت وأنا أرد.');
      return;
    }
    el.micBtn.classList.add('listening');
    S.listening = true;
    think('بسمعك... اتكلم وأنا سامعك.');
    if (el.answerInput) el.answerInput.placeholder = 'بتكلم...';
    S.rec = Speech.listen({
      onInterim: function (txt) {
        el.answerInput.value = txt;
      },
      onError: function (err) {
        S.listening = false;
        el.micBtn.classList.remove('listening');
        if (err === 'not-allowed' || err === 'service-not-allowed') {
          say('المتصفح مش سامح بالمايك. اكتب سؤالك في الخانة وأنا أرد عادي.');
        } else if (err === 'no-speech') {
          // سكوت، منعملش حاجة
        } else if (err === 'unsupported') {
          say('المتصفح ده مش بيدعم الكلام. اكتب وأنا أرد.');
        }
      },
      onEnd: function (finalText) {
        S.listening = false;
        el.micBtn.classList.remove('listening');
        if (finalText) {
          S.micOk = true;
          el.answerInput.value = finalText;
          askQuestion(finalText);
          el.answerInput.value = '';
        }
      }
    });
    if (!S.rec) { S.listening = false; el.micBtn.classList.remove('listening'); }
  }

  function stopListening() {
    if (S.rec) { try { S.rec.stop(); } catch (e) { } }
    S.listening = false;
    el.micBtn.classList.remove('listening');
    if (el.answerInput) el.answerInput.placeholder = 'اكتب ردك للمعلم...';
  }

  /* ---------------- الإعدادات ---------------- */
  function openGuide() {
    if (el.guide) el.guide.hidden = false;
  }

  function closeGuide(remember) {
    if (el.guide) el.guide.hidden = true;
    if (remember) store.set('guide', 1);
  }

  function openSettings() {
    paintAccount();
    el.keyInput.value = S.key || '';
    el.modelInput.value = S.model || 'gemini-2.5-flash';
    el.soundToggle.checked = !!S.sound;
    fillVoiceSelect();
    paintVoiceNow();
    el.settings.hidden = false;
  }

  function paintVoiceNow() {
    if (!el.voiceNow) return;
    var arCount = Speech.arabicVoices().length;
    var all = (Speech.voices || []).length;
    var enV = Speech.enVoice();
    var arLine = arCount
      ? 'الصوت العربي: ' + voiceLabel() + ' · عربي على الجهاز: ' + ar(arCount) + ' من ' + ar(all)
      : 'مفيش صوت عربي على التليفون (' + ar(all) + ' صوت تاني متاح). من غير صوت عربي المدرّس مش هيتكلم.';
    var enLine = enV
      ? 'الصوت الإنجليزي: ' + enV.name + ' (' + enV.lang + ')'
      : 'مفيش صوت إنجليزي: كلمات الكود هتتقال جوه الجملة العربي.';
    el.voiceNow.textContent = arLine + ' — ' + enLine;
    if (el.voiceNowEn) {
      el.voiceNowEn.textContent = 'آخر مرة اتكلم: عربي ' + (Speech.lastUsed.ar || '—') + ' · إنجليزي ' + (Speech.lastUsed.en || '—');
    }
  }

  function fillVoiceSelect() {
    var list = Speech.voices || [];
    var arList = list.filter(function (v) { return /^ar/i.test(v.lang || ''); });
    var rest = list.filter(function (v) { return !/^ar/i.test(v.lang || ''); });
    el.voiceSelect.innerHTML = '';
    function opt(v, label) {
      var o = document.createElement('option');
      o.value = v.voiceURI;
      o.textContent = label || (v.name + ' (' + v.lang + ')');
      return o;
    }
    var auto = document.createElement('option');
    auto.value = '';
    auto.textContent = 'تلقائي (أفضل صوت عربي)';
    el.voiceSelect.appendChild(auto);
    if (arList.length) {
      var g1 = document.createElement('optgroup');
      g1.label = 'أصوات عربية';
      arList.forEach(function (v) { g1.appendChild(opt(v)); });
      el.voiceSelect.appendChild(g1);
    }
    if (rest.length) {
      var g2 = document.createElement('optgroup');
      g2.label = 'أصوات تانية';
      rest.forEach(function (v) { g2.appendChild(opt(v)); });
      el.voiceSelect.appendChild(g2);
    }
    el.voiceSelect.value = S.voicePrefs[S.teacherId] || '';
  }

  function saveSettings() {
    S.key = (el.keyInput.value || '').trim();
    S.model = (el.modelInput.value || '').trim() || 'gemini-2.5-flash';
    S.sound = el.soundToggle.checked;
    S.voicePrefs[S.teacherId] = el.voiceSelect.value || '';
    store.set('key', S.key);
    store.set('model', S.model);
    store.set('sound', S.sound);
    store.set('voices', S.voicePrefs);
    el.settings.hidden = true;
    say(S.key ? 'تمام، المفتاح اتسجل. دلوقتي أقدر أجاوب على أي سؤال.' : 'ماشي، هنكمل ببنك الأسئلة والشرح الجاهز.');
  }

  /* ---------------- التهيئة ---------------- */
  function cacheEls() {
    ['welcome', 'lesson', 'teacherCards', 'welcomeSettings', 'backBtn', 'levelChip', 'settingsBtn',
      'avatarWrap', 'avatar', 'teacherName', 'bubble', 'bubbleText', 'repeatBtn', 'grid', 'stepsBadge',
      'starsBadge', 'flash', 'program', 'codeArea', 'palette', 'targetHint', 'runBtn', 'stopBtn',
      'clearBtn', 'hintBtn', 'micBtn', 'answerInput', 'sendBtn', 'settings', 'closeSettings', 'keyInput',
      'modelInput', 'voiceSelect', 'soundToggle', 'saveSettings', 'resetProgress', 'suggest', 'codeError',
      'soundBtn', 'voiceNote', 'voiceNow', 'voiceNowEn', 'testVoice', 'guide', 'guideOk', 'guideLink', 'demoBtn'].forEach(function (id) {
        el[id] = $(id);
      });
  }

  function wire() {
    paintSoundBtn();
    if (el.soundBtn) {
      el.soundBtn.addEventListener('click', function () {
        S.sound = !S.sound;
        store.set('sound', S.sound);
        if (el.soundToggle) el.soundToggle.checked = S.sound;
        paintSoundBtn();
        if (S.sound) {
          Speech.unlock();
          say('الصوت شغال. هسمعك كل حاجة، وانت تقدر تقفلني من الزرار ده.');
        } else {
          Speech.stop();
          el.avatarWrap.classList.remove('speaking');
        }
        updateVoiceNote();
      });
    }
    if (el.guideOk) el.guideOk.addEventListener('click', function () { closeGuide(true); });
    if (el.guideLink) el.guideLink.addEventListener('click', function () { openGuide(); });
    if (el.guide) el.guide.addEventListener('click', function (e) { if (e.target === el.guide) closeGuide(true); });
    if (el.testVoice) {
      el.testVoice.addEventListener('click', function () {
        Speech.unlock();
        Speech.stop();
        S.sound = true;
        store.set('sound', true);
        paintSoundBtn();
        say(teacher().lines.greet + ' أنا ' + teacher().name + '، وهشرحلك بالكلام خطوة خطوة.');
      });
    }
    document.addEventListener('pointerdown', function () { Speech.unlock(); }, { once: true });
    el.welcomeSettings.addEventListener('click', openSettings);
    el.settingsBtn.addEventListener('click', openSettings);
    el.closeSettings.addEventListener('click', function () { el.settings.hidden = true; });
    el.settings.addEventListener('click', function (e) { if (e.target === el.settings) el.settings.hidden = true; });
    el.saveSettings.addEventListener('click', saveSettings);
    el.resetProgress.addEventListener('click', function () {
      var onAccount = !!(Auth && Auth.sync && Auth.user);
      S.levelIndex = 0; S.solved = {};
      store.remove('level'); store.remove('solved');
      el.settings.hidden = true;
      renderLevel();
      if (!onAccount) { speakIntro(false); return; }
      // الحذف بيتنفّذ على السيرفر فعلاً (المستند بيتشال)، مش تصفير.
      say('بنمسح تقدّمك من حسابك...', { key: 'clearing-acct' });
      Auth.clearRemote().then(function (ok) {
        say(ok ? 'مسحنا تقدّمك من حسابك ومن الجهاز.'
               : 'مسحنا التقدّم من الجهاز. مسح الحساب متمّش، جرّب تاني لما النت يرجع.',
            { key: ok ? 'cleared-acct' : 'cleared-acct-fail' });
      });
    });

    el.backBtn.addEventListener('click', function () {
      stopDemo();
      stopRun();
      Speech.stop();
      stopListening();
      el.lesson.hidden = true;
      el.welcome.hidden = false;
      removeNextCard();
    });

    Array.prototype.forEach.call(document.querySelectorAll('.tab[data-mode]'), function (b) {
      b.addEventListener('click', function () { stopDemo(); setMode(b.getAttribute('data-mode')); });
    });
    if (el.demoBtn) el.demoBtn.addEventListener('click', function () {
      stopDemo();
      Speech.stop();
      startDemo(function () { });
    });
    el.hintBtn.addEventListener('click', function () {
      stopDemo();
      var L = LESSONS[level().id] || {};
      say(teacher().lines.stuck, {
        key: 'stuck-' + teacher().id,
        after: function () { say(L.hint || 'جرب تشغّل البرنامج وشوف حصل إيه.', { key: 'hint-' + level().id }); }
      });
    });
    el.runBtn.addEventListener('click', function () { stopDemo(); onRun(); });
    el.stopBtn.addEventListener('click', stopRun);
    el.clearBtn.addEventListener('click', function () {
      stopRun();
      S.program = [];
      S.target = null;
      el.codeArea.value = '';
      renderProgram();
      syncCode();
      say('مسحنا البرنامج. ابدأ من الأول.', { key: 'cleared' });
    });
    el.micBtn.addEventListener('click', function () {
      if (S.listening) stopListening(); else startListening();
    });
    el.sendBtn.addEventListener('click', sendAnswer);
    el.answerInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); sendAnswer(); }
    });
    el.repeatBtn.addEventListener('click', function () {
      if (S.lastLine) say(S.lastLine);
    });
    window.addEventListener('resize', function () { drawGrid(); });
  }

  /** ارتفاع الشاشة الحقيقي، عشان الشريط السفلي يفضل ظاهر على أي تليفون. */
  function setViewportHeight() {
    var h = (window.visualViewport && window.visualViewport.height) || window.innerHeight || 0;
    if (h > 0) document.documentElement.style.setProperty('--vh', (h / 100) + 'px');
  }

  function init() {
    setViewportHeight();
    window.addEventListener('resize', setViewportHeight);
    window.addEventListener('orientationchange', setViewportHeight);
    if (window.visualViewport) window.visualViewport.addEventListener('resize', setViewportHeight);
    cacheEls();
    if (S.teacherId === 'male') S.teacherId = 'karim';
    if (S.teacherId === 'female') S.teacherId = 'hoda';
    if (!T[S.teacherId]) S.teacherId = Teachers.ROSTER[0].id;
    renderWelcome();
    wire();
    initAccount();
    Speech.init(function (voices) {
      paintSoundBtn();
      updateVoiceNote();
      if (el.voiceNow && !el.settings.hidden) paintVoiceNow();
      if (voices && voices.length && !Speech.arabicVoices().length) {
        el.bubbleText.textContent = 'المتصفح ده مفيهوش صوت عربي. الكلام مكتوب هنا، ولو عايز صوت نزّل صوت عربي من إعدادات التليفون.';
      }
    });

    if (!store.get('guide', 0)) openGuide();

    var params = new URLSearchParams(location.search);
    if (params.get('silent') === '1') S.sound = false;
    if (params.get('t')) {
      var want = params.get('t');
      if (T[want]) S.teacherId = want;
      else if (want === 'female' || want === 'male') {
        var firstT = Teachers.ROSTER.filter(function (t) { return t.gender === want; })[0];
        if (firstT) S.teacherId = firstT.id;
      }
    }
    if (params.get('level')) {
      var lvId = parseInt(params.get('level'), 10);
      if (lvId >= 1 && lvId <= Core.LEVELS.length) S.levelIndex = lvId - 1;
    }
    if (params.get('demo') === '1') {
      el.welcome.hidden = true;
      el.lesson.hidden = false;
      el.avatar.innerHTML = Teachers.avatar(teacher());
      el.teacherName.textContent = teacher().name;
      renderLevel();
      renderSuggestions();
      if (params.get('filled') === '1') {
        try { S.program = Core.parse(level().solution); } catch (e) { }
        S.target = null;
        renderProgram(); syncCode();
      }
      el.bubbleText.textContent = introLine(false);
      S.lastLine = el.bubbleText.textContent;
      if (params.get('ask') === '1') {
        el.answerInput.value = params.get('ask');
      }
      if (params.get('sheet') === '1') openSettings();
      if (params.get('said')) {
        el.bubbleText.textContent = params.get('said');
      }
      drawGrid();
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
