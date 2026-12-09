/* الكلام والسمع من المتصفح. */
(function (root) {
  'use strict';

  var synth = root.speechSynthesis || null;
  var Rec = root.SpeechRecognition || root.webkitSpeechRecognition || null;
  var listeners = [];

  var FEMALE_HINTS = ['hoda', 'huda', 'laila', 'layla', 'mariam', 'maryam', 'salma', 'zeina', 'hala', 'amira', 'sana', 'female', 'woman'];
  var MALE_HINTS = ['maged', 'magid', 'tarik', 'tariq', 'karim', 'ali', 'omar', 'hazem', 'male', 'man', 'shady'];

  function nameHas(name, list) {
    var n = String(name || '').toLowerCase();
    for (var i = 0; i < list.length; i++) if (n.indexOf(list[i]) >= 0) return true;
    return false;
  }

  var Speech = {
    supported: !!synth,
    recognitionSupported: !!Rec,
    voices: [],
    onVoices: null,
    unlocked: false,
    lastError: '',

    init: function (cb) {
      this.onVoices = cb;
      if (!synth) { if (cb) cb([]); return; }
      var self = this;
      function refresh() {
        self.voices = synth.getVoices() || [];
        if (self.onVoices) self.onVoices(self.voices);
      }
      refresh();
      if (typeof synth.onvoiceschanged !== 'undefined') synth.onvoiceschanged = refresh;
      var tries = 0;
      var poll = setInterval(function () {
        tries++;
        refresh();
        if ((self.voices && self.voices.length) || tries > 12) clearInterval(poll);
      }, 400);
    },

    arabicVoices: function () {
      return this.voices.filter(function (v) { return /^ar/i.test(v.lang || ''); });
    },

    /** أفضل صوت للمدرّس: مصري الأول، وبعدين أي عربي، وبعدين أي صوت. */
    /** مفيش صوت عربي = مفيش كلام. بنختار أرابيك بس، المصري الأول. */
    pickVoice: function (teacher, savedURI) {
      var ar = this.arabicVoices();
      if (!ar.length) return null;
      if (savedURI) {
        for (var i = 0; i < ar.length; i++) if (ar[i].voiceURI === savedURI) return ar[i];
      }
      if (!teacher) teacher = {};
      var wantFemale = teacher.gender === 'female';
      var hints = teacher.voiceHints || [];
      var best = null, bestScore = -1;
      for (var j = 0; j < ar.length; j++) {
        var v = ar[j], sc = 0, lang = String(v.lang || '').toLowerCase().replace('_', '-');
        if (/^ar-eg/.test(lang)) sc += 10;
        else if (/^ar-sa/.test(lang)) sc += 7;
        else if (/^ar/.test(lang)) sc += 5;
        if (v.localService) sc += 1;
        if (wantFemale && nameHas(v.name, FEMALE_HINTS)) sc += 4;
        if (!wantFemale && nameHas(v.name, MALE_HINTS)) sc += 4;
        if (nameHas(v.name, hints)) sc += 6;
        if (wantFemale && nameHas(v.name, MALE_HINTS)) sc -= 2;
        if (!wantFemale && nameHas(v.name, FEMALE_HINTS)) sc -= 2;
        if (sc > bestScore) { bestScore = sc; best = v; }
      }
      return best;
    },

    /** الأصوات بتحمّل متأخر على أندرويد، فبنستنى شوية قبل ما نحكم. */
    whenReady: function (cb) {
      var self = this;
      if (!synth) { cb(); return; }
      if (this.voices && this.voices.length) { cb(); return; }
      var tries = 0;
      var t = setInterval(function () {
        tries++;
        self.voices = synth.getVoices() || [];
        if (self.voices.length || tries >= 10) { clearInterval(t); cb(); }
      }, 200);
    },

    hasArabic: function () {
      return !!(this.voices && this.arabicVoices().length);
    },

    unlock: function () {
      if (!synth) return;
      this.unlocked = true;
      try { if (synth.paused) synth.resume(); } catch (e) { }
      try {
        var u = new SpeechSynthesisUtterance(' ');
        u.volume = 0;
        u.lang = 'ar-EG';
        synth.speak(u);
      } catch (e) { }
    },

    /** صوت إنجليزي بس. لو مفيش، مننطقش إنجليزي خالص. */
    enVoice: function () {
      var en = this.voices.filter(function (v) { return /^en(-|$)/i.test(String(v.lang || '')); });
      if (!en.length) return null;
      var order = [/^en-us/i, /^en-gb/i, /^en/i];
      for (var o = 0; o < order.length; o++) {
        for (var i = 0; i < en.length; i++) if (order[o].test(String(en[i].lang || ''))) return en[i];
      }
      return null;
    },

    /** طابور: صوت واحد في المرة، من غير قطع ولا تراكب. */
    queue: [],
    playing: false,
    audioEl: null,
    lastUsed: { ar: '', en: '' },

    say: function (item) {
      item = item || {};
      this.queue.push(item);
      var self = this;
      if (!this.voices || !this.voices.length) {
        this.whenReady(function () { self.pump(); });
      } else {
        this.pump();
      }
    },

    pump: function () {
      var self = this;
      if (this.playing) return;
      var item = this.queue.shift();
      if (!item) return;
      this.playing = true;
      var finished = false;
      function done() {
        if (finished) return;
        finished = true;
        self.playing = false;
        self.audioEl = null;
        if (item.onend) item.onend();
        setTimeout(function () { self.pump(); }, 160);
      }
      var src = item.key && root.AUDIO && root.AUDIO[item.key];
      if (src && root.Audio) {
        try {
          var a = new root.Audio(src);
          a.playbackRate = item.rate || 1;
          self.audioEl = a;
          a.onended = done;
          a.onerror = function () { self.speakNow(item, done); };
          var pr = a.play();
          if (pr && pr.catch) pr.catch(function () { self.speakNow(item, done); });
          setTimeout(done, 60000);
          return;
        } catch (e) { }
      }
      this.speakNow(item, done);
    },

    /** النص العربي بصوت عربي والإنجليزي بصوت إنجليزي، ومفيش خلط. */
    speakNow: function (item, done) {
      var self = this;
      var lang = item.lang === 'en' ? 'en' : 'ar';
      this.whenReady(function () {
        var v = lang === 'en' ? self.enVoice() : (item.voice || self.pickVoice(item.teacher, item.voiceURI));
        if (v && !new RegExp('^' + lang).test(String(v.lang || ''))) v = null;
        if (!v) {
          self.lastError = lang === 'en' ? 'no-english-voice' : 'no-arabic-voice';
          done();
          return;
        }
        self.lastUsed[lang] = v.name + ' (' + v.lang + ')';
        try { synth.cancel(); } catch (e) { }
        var u = new SpeechSynthesisUtterance(item.text);
        u.voice = v;
        u.lang = v.lang;
        u.rate = item.rate || 1;
        u.pitch = item.pitch || 1;
        u.volume = 1;
        var ended = false;
        function finish() { if (ended) return; ended = true; done(); }
        u.onend = finish;
        u.onerror = function (ev) { self.lastError = (ev && ev.error) || 'error'; finish(); };
        try { synth.speak(u); } catch (e) { self.lastError = 'speak-failed'; finish(); }
        setTimeout(finish, Math.min(25000, 1400 + String(item.text).length * 110));
      });
    },

    stopAll: function () {
      this.queue = [];
      this.playing = false;
      if (this.audioEl) { try { this.audioEl.pause(); } catch (e) { } this.audioEl = null; }
      if (synth) { try { synth.cancel(); } catch (e) { } }
    },

    /** بينطق كلمة إنجليزي بصوت إنجليزي لو الجهاز فيه واحد. */
    speakEn: function (text, opts) {
      opts = opts || {};
      this.say({ text: text, key: opts.key || '', lang: 'en', rate: 0.95, onend: opts.onend });
    },

    speak: function (text, opts) {
      opts = opts || {};
      if (!synth || !text) { if (opts.onend) opts.onend(); return; }
      var self = this;
      this.lastError = '';
      this.whenReady(function () {
        var v = opts.voice;
        if (!v || !/^ar/i.test(v.lang || '')) v = self.pickVoice(opts.teacher, opts.voiceURI);
        if (!v) {
          self.lastError = 'no-arabic-voice';
          if (opts.onend) opts.onend();
          return;
        }
        try { synth.cancel(); } catch (e) { }
        var u = new SpeechSynthesisUtterance(text);
        u.voice = v;
        u.lang = v.lang || 'ar-EG';
        u.rate = opts.rate || 1;
        u.pitch = opts.pitch || 1;
        u.volume = 1;
        var done = false;
        function finish() { if (done) return; done = true; if (opts.onend) opts.onend(); }
        u.onend = finish;
        u.onerror = function (ev) { self.lastError = (ev && ev.error) || 'error'; finish(); };
        try { synth.speak(u); } catch (e) { self.lastError = 'speak-failed'; finish(); }
        // شبكة أمان: بعض المتصفحات ما بتبعتش onend
        setTimeout(finish, Math.min(20000, 1400 + text.length * 90));
      });
    },

    stop: function () {
      this.stopAll();
    },

    listen: function (opts) {
      opts = opts || {};
      if (!Rec) { if (opts.onError) opts.onError('unsupported'); return null; }
      var rec;
      try { rec = new Rec(); } catch (e) { if (opts.onError) opts.onError('unsupported'); return null; }
      rec.lang = 'ar-EG';
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      rec.continuous = false;
      var finalText = '';
      rec.onresult = function (ev) {
        var interim = '';
        for (var i = ev.resultIndex; i < ev.results.length; i++) {
          var res = ev.results[i];
          if (res.isFinal) finalText += res[0].transcript;
          else interim += res[0].transcript;
        }
        if (opts.onInterim) opts.onInterim(interim || finalText);
      };
      rec.onerror = function (ev) {
        if (opts.onError) opts.onError(ev.error || 'error');
      };
      rec.onend = function () {
        if (opts.onEnd) opts.onEnd(finalText.trim());
      };
      try { rec.start(); } catch (e) { if (opts.onError) opts.onError('start-failed'); return null; }
      return rec;
    }
  };

  root.Speech = Speech;
})(window);
