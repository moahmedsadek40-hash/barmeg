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
    pickVoice: function (teacher, savedURI) {
      var all = this.voices;
      if (savedURI) {
        for (var i = 0; i < all.length; i++) if (all[i].voiceURI === savedURI) return all[i];
      }
      if (!teacher) teacher = {};
      var ar = this.arabicVoices();
      var pool = ar.length ? ar : all;
      var wantFemale = teacher.gender === 'female';
      var hints = teacher.voiceHints || [];
      var best = null, bestScore = -1;
      for (var j = 0; j < pool.length; j++) {
        var v = pool[j], s = 0, lang = String(v.lang || '');
        if (/^ar-eg/i.test(lang)) s += 6;
        else if (/^ar/i.test(lang)) s += 4;
        if (v.localService) s += 1;
        if (wantFemale && nameHas(v.name, FEMALE_HINTS)) s += 5;
        if (!wantFemale && nameHas(v.name, MALE_HINTS)) s += 5;
        if (nameHas(v.name, hints)) s += 8;
        if (wantFemale && nameHas(v.name, MALE_HINTS)) s -= 3;
        if (!wantFemale && nameHas(v.name, FEMALE_HINTS)) s -= 3;
        if (s > bestScore) { bestScore = s; best = v; }
      }
      return best;
    },

    /** لازم يتنادى جوه أول لمسة من المستخدم عشان المتصفح يسمح بالكلام. */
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

    enVoice: function () {
      var en = this.voices.filter(function (v) { return /^en/i.test(v.lang || ''); });
      if (!en.length) return null;
      var best = en[0];
      for (var i = 0; i < en.length; i++) {
        if (/google/i.test(en[i].name || '') && /us|gb/i.test(en[i].lang || '')) { best = en[i]; break; }
      }
      return best;
    },

    /** بينطق كلمة إنجليزي بصوت إنجليزي لو الجهاز فيه واحد. */
    speakEn: function (text, opts) {
      opts = opts || {};
      if (!synth || !text) { if (opts.onend) opts.onend(); return; }
      this.lastError = '';
      try { synth.cancel(); } catch (e) { }
      var u = new SpeechSynthesisUtterance(text);
      var v = this.enVoice();
      if (v) { u.voice = v; u.lang = v.lang; } else { u.lang = 'en-US'; }
      u.rate = 0.92;
      u.pitch = 1;
      u.volume = 1;
      var self = this, done = false;
      function finish() { if (done) return; done = true; if (opts.onend) opts.onend(); }
      u.onend = finish;
      u.onerror = function (ev) { self.lastError = (ev && ev.error) || 'error'; finish(); };
      try { synth.speak(u); } catch (e) { self.lastError = 'speak-failed'; finish(); }
      setTimeout(finish, Math.min(12000, 1200 + text.length * 120));
    },

    speak: function (text, opts) {
      opts = opts || {};
      if (!synth || !text) { if (opts.onend) opts.onend(); return; }
      try { synth.cancel(); } catch (e) { }
      this.lastError = '';
      var u = new SpeechSynthesisUtterance(text);
      var v = opts.voice;
      if (v) { u.voice = v; u.lang = v.lang || 'ar-EG'; } else { u.lang = 'ar-EG'; }
      u.rate = opts.rate || 1;
      u.pitch = opts.pitch || 1;
      u.volume = 1;
      var done = false;
      function finish() { if (done) return; done = true; if (opts.onend) opts.onend(); }
      u.onend = finish;
      var self = this;
      u.onerror = function (ev) { self.lastError = (ev && ev.error) || 'error'; finish(); };
      try { synth.speak(u); } catch (e) { self.lastError = 'speak-failed'; finish(); }
      // شبكة أمان: بعض المتصفحات ما بتبعتش onend
      var ms = Math.min(20000, 1400 + text.length * 90);
      setTimeout(finish, ms);
    },

    stop: function () {
      if (synth) { try { synth.cancel(); } catch (e) { } }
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
