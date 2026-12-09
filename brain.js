/* عقل المدرّس: بنك الأسئلة الأول، وبعده موديل Gemini لو فيه مفتاح. */
(function (root) {
  'use strict';

  function norm(s) {
    return root.Core.norm(String(s || ''))
      .replace(/[؟?.,!،;:()"'«»\-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function scoreKey(text, key) {
    var k = norm(key);
    if (!k) return 0;
    if (text.indexOf(k) >= 0) {
      if (k.indexOf(' ') >= 0) return 3;
      var words = text.split(' ');
      if (k.length >= 3 && words.indexOf(k) >= 0) return 2;
      return k.length >= 4 ? 2 : 1;
    }
    var words = k.split(' ').filter(function (w) { return w.length > 2; });
    if (words.length > 1) {
      var all = true;
      for (var i = 0; i < words.length; i++) if (text.indexOf(words[i]) < 0) { all = false; break; }
      if (all) return 1;
    }
    return 0;
  }

  function matchBank(question) {
    var text = norm(question);
    if (!text) return null;
    var best = null, bestScore = 0, bestChars = 0;
    var bank = root.QA || [];
    for (var i = 0; i < bank.length; i++) {
      var entry = bank[i], s = 0, chars = 0;
      for (var j = 0; j < entry.keys.length; j++) {
        var sc = scoreKey(text, entry.keys[j]);
        if (sc > 0) { s += sc; chars += norm(entry.keys[j]).length; }
      }
      if (s > bestScore || (s === bestScore && s > 0 && chars > bestChars)) {
        bestScore = s; bestChars = chars; best = entry;
      }
    }
    return bestScore >= 2 ? { entry: best, score: bestScore } : null;
  }

  function levelContext(level, programCode, lastRun) {
    var lines = [];
    lines.push('المستوى الحالي: ' + level.title + ' (رقم ' + level.id + ').');
    var lesson = (root.Teachers.LESSONS[level.id] || {});
    if (lesson.goal) lines.push('المطلوب: ' + lesson.goal);
    lines.push('الشبكة (R الروبوت، G الهدف، # حيطة، * نجمة):');
    lines.push(level.rows.join('\n'));
    lines.push('الأوامر المتاحة: تقدم، يمين، يسار، كرر n { ... }، لو <شرط> { ... }.');
    lines.push('برنامج الطالب دلوقتي:');
    lines.push(programCode && programCode.trim() ? programCode : '(فاضي)');
    if (lastRun) lines.push('آخر نتيجة تشغيل: ' + lastRun);
    return lines.join('\n');
  }

  function systemPrompt(teacher, level, programCode, lastRun) {
    return [
      'انت ' + teacher.name + '، مدرّس برمجة مصري بسيط وودود.',
      'شخصيتك: ' + (teacher.style || teacher.tag) + '.',
      'بتشرح لطالب مبتدئ (بين 8 و 16 سنة) باللهجة المصرية.',
      '',
      'قواعد الرد:',
      '1. جملتين قصيرتين كتير، لأن كلامك بيتقري بصوت عالي.',
      '2. لهجة مصرية سهلة، من غير رموز ماركداون ولا نقاط ولا كلمات إنجليزية إلا لو لازم.',
      '3. لو الطالب سأل عن الحل، ادّي تلميح واحد بس ومتدّيش الحل كامل.',
      '4. لو السؤال مالوش علاقة بالبرمجة، جاوب باختصار وارجع للدرس.',
      '5. متقولش إنك نموذج ذكاء اصطناعي ولا تذكر الشركة اللي عملتك.',
      '6. لو مش عارف حاجة، قول مش عارف بصراحة واقترح طريقة نعرفها بيها.',
      '7. اربط كلامك بالمستوى اللي هو فيه لما ينفع.',
      '',
      'معلومات الحصة:',
      levelContext(level, programCode, lastRun)
    ].join('\n');
  }

  function historyToContents(history) {
    var out = [];
    for (var i = 0; i < history.length; i++) {
      out.push({ role: history[i].role === 'teacher' ? 'model' : 'user', parts: [{ text: history[i].text }] });
    }
    return out;
  }

  function askModel(opts) {
    var key = opts.key, model = opts.model || 'gemini-2.5-flash';
    var url = 'https://generativelanguage.googleapis.com/v1beta/models/' +
      encodeURIComponent(model) + ':generateContent?key=' + encodeURIComponent(key);
    var body = {
      systemInstruction: { parts: [{ text: systemPrompt(opts.teacher, opts.level, opts.programCode, opts.lastRun) }] },
      contents: historyToContents(opts.history || []),
      generationConfig: { temperature: 0.75, maxOutputTokens: 240 }
    };
    return fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    }).then(function (r) {
      if (!r.ok) {
        return r.text().then(function (t) { throw new Error('HTTP ' + r.status + ' ' + t.slice(0, 120)); });
      }
      return r.json();
    }).then(function (j) {
      var cand = (j.candidates || [])[0] || {};
      var parts = (cand.content && cand.content.parts) || [];
      var text = parts.map(function (p) { return p.text || ''; }).join('').trim();
      if (!text) throw new Error('رد فاضي');
      return text.replace(/\*\*/g, '').replace(/^[-*•]\s+/gm, '').trim();
    });
  }

  function answer(opts) {
    var hit = matchBank(opts.text);
    if (hit) return Promise.resolve({ text: hit.entry.answer, source: 'bank', id: hit.entry.id });
    if (!opts.key) {
      var lesson = (root.Teachers && root.Teachers.LESSONS[opts.level.id]) || {};
      var hint = lesson.hint || 'بص على الهدف في الشبكة وقسّم الطريق لخطوات صغيرة، وشغّل واحدة واحدة.';
      return Promise.resolve({
        text: 'السؤال ده مش من اللي متدرّب عليه، بس مش هسيبك. ' + hint + ' ولو عايز إجابة على أي حاجة، صاحب التطبيق يحط مفتاح Gemini من الإعدادات.',
        source: 'fallback'
      });
    }
    return askModel(opts).then(function (text) {
      return { text: text, source: 'ai' };
    }).catch(function (err) {
      return {
        text: 'الذكاء الاصطناعي مش راضي يرد دلوقتي. هنكمل بالشرح الجاهز.',
        source: 'error'
      };
    });
  }

  root.Brain = { answer: answer, matchBank: matchBank, askModel: askModel, norm: norm, systemPrompt: systemPrompt };
})(window);
