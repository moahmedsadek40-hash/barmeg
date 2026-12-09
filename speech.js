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
      setTimeout(refresh, 600);
      setTimeout(refresh, 1800);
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

    speak: function (text, opts) {
      opts = opts || {};
      if (!synth || !text) { if (opts.onend) opts.onend(); return; }
      try { synth.cancel(); } catch (e) { }
      var u = new SpeechSynthesisUtterance(text);
      var v = opts.voice;
      if (v) { u.voice = v; u.lang = v.lang || 'ar-EG'; } else { u.lang = 'ar-EG'; }
      u.rate = opts.rate || 1;
      u.pitch = opts.pitch || 1;
      u.volume = 1;
      var done = false;
      function finish() { if (done) return; done = true; if (opts.onend) opts.onend(); }
      u.onend = finish;
      u.onerror = finish;
      setTimeout(function () {
        try { synth.speak(u); } catch (e) { finish(); }
      }, 60);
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
