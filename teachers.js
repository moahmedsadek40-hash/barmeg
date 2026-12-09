/* المدرّسين: قايمة واحدة، كل مدرّس سطر. زوّد سطر جديد يبقى عندك مدرّس جديد. */
(function (root) {
  'use strict';

  var uid = 0;

  /* ---------- رسم الوش ---------- */
  function avatarSVG(o) {
    var gid = 'g' + (++uid);
    var s = [];
    s.push('<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">');
    s.push('<defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0" stop-color="' + o.bg1 + '"/><stop offset="1" stop-color="' + o.bg2 + '"/></linearGradient></defs>');
    s.push('<rect width="120" height="120" fill="url(#' + gid + ')"/>');
    s.push('<g class="head">');
    // كتفين
    s.push('<path d="M13 120c0-17 15-27 47-27s47 10 47 27z" fill="' + o.shirt + '"/>');
    s.push('<path d="M43 106c0-6 8-9 17-9s17 3 17 9z" fill="' + shade(o.shirt, -18) + '" opacity=".55"/>');
    if (o.hair === 'hijab') {
      // طرحة
      s.push('<path d="M60 22c-19 0-32 14-32 33 0 13 4 23 8 31 4 9 6 15 6 34h36c0-19 2-25 6-34 4-8 8-18 8-31 0-19-13-33-32-33z" fill="' + o.scarf + '"/>');
      s.push('<path d="M60 30c-16 0-27 12-27 27 0 6 1 11 3 16h48c2-5 3-10 3-16 0-15-11-27-27-27z" fill="' + o.skin + '"/>');
      s.push('<path d="M38 52c1-13 10-21 22-21s21 8 22 21c-4-8-12-11-22-11s-18 3-22 11z" fill="' + shade(o.scarf, -14) + '"/>');
    } else {
      s.push('<rect x="53" y="86" width="14" height="15" rx="6" fill="' + o.skin + '"/>');
      s.push('<ellipse cx="60" cy="58" rx="23" ry="26" fill="' + o.skin + '"/>');
      s.push('<circle cx="37" cy="60" r="4.6" fill="' + o.skin + '"/>');
      s.push('<circle cx="83" cy="60" r="4.6" fill="' + o.skin + '"/>');
      if (o.hair === 'buzz') {
        s.push('<path d="M38 52c-1-13 9-22 22-22s23 9 22 22c-3-5-10-8-22-8s-19 3-22 8z" fill="' + o.hairColor + '"/>');
      } else if (o.hair === 'short') {
        s.push('<path d="M37 54c-1-15 10-25 23-25s24 10 23 25c-2-7-9-11-23-11s-21 4-23 11z" fill="' + o.hairColor + '"/>');
      } else if (o.hair === 'wavy') {
        s.push('<path d="M34 62c-3-20 9-33 26-33s29 13 26 33c-2-6-4-9-6-11-2 4-4 5-7 5 2-4 1-8-1-10-4 5-11 6-19 5-5-1-8 1-10 4-2-3-4-6-4-9-2 3-4 8-5 16z" fill="' + o.hairColor + '"/>');
      } else if (o.hair === 'bun') {
        s.push('<path d="M36 56c-2-17 10-27 24-27s26 10 24 27c-3-8-10-12-24-12s-21 4-24 12z" fill="' + o.hairColor + '"/>');
        s.push('<circle cx="86" cy="38" r="9" fill="' + o.hairColor + '"/>');
        s.push('<circle cx="86" cy="38" r="9" fill="' + shade(o.hairColor, 14) + '" opacity=".5"/>');
      }
    }
    // حواجب
    s.push('<rect x="45" y="48" width="11" height="2.8" rx="1.4" fill="' + o.browColor + '"/>');
    s.push('<rect x="64" y="48" width="11" height="2.8" rx="1.4" fill="' + o.browColor + '"/>');
    // عينين
    s.push('<g class="eyes"><ellipse cx="50" cy="57" rx="3" ry="3.6" fill="#26303f"/>' +
      '<ellipse cx="70" cy="57" rx="3" ry="3.6" fill="#26303f"/>' +
      '<circle cx="51.2" cy="55.8" r="1" fill="#fff"/><circle cx="71.2" cy="55.8" r="1" fill="#fff"/></g>');
    // أنف
    s.push('<path d="M60 60v5" stroke="' + shade(o.skin, -22) + '" stroke-width="2" stroke-linecap="round"/>');
    // دقن
    if (o.beard) {
      s.push('<path d="M40 60c0 14 9 22 20 22s20-8 20-22c0 8-6 12-20 12s-20-4-20-12z" fill="' + o.beardColor + '" opacity=".85"/>');
      s.push('<path d="M52 74q8 5 16 0" stroke="' + o.beardColor + '" stroke-width="2" fill="none" opacity=".5"/>');
    }
    // فم
    s.push('<path class="smile" d="M53 70q7 6 14 0" stroke="' + o.mouthColor + '" stroke-width="2.4" fill="none" stroke-linecap="round"/>');
    s.push('<ellipse class="mouth" cx="60" cy="71" rx="5.5" ry="1.8" fill="' + o.mouthColor + '"/>');
    // نضارة
    if (o.glasses) {
      s.push('<g fill="none" stroke="' + o.glassColor + '" stroke-width="2">' +
        '<rect x="41" y="50" width="17" height="13" rx="5"/>' +
        '<rect x="62" y="50" width="17" height="13" rx="5"/>' +
        '<path d="M58 56h4"/></g>');
    }
    s.push('</g></svg>');
    return s.join('');
  }

  function shade(hex, amt) {
    var h = String(hex).replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
    function c(v) { return Math.max(0, Math.min(255, Math.round(v + amt))).toString(16).padStart(2, '0'); }
    return '#' + c(r) + c(g) + c(b);
  }

  /* ---------- القايمة ---------- */
  var ROSTER = [
    {
      id: 'karim', gender: 'male', name: 'أستاذ كريم', tag: 'هادي وصبور، خطوة خطوة',
      style: 'هادي وصبور، بيطمّن الطالب، بيشرح واحدة واحدة وبيعيد من غير ما يتضايق',
      pitch: 0.9, rate: 0.95, voiceHints: ['maged', 'magid', 'karim'],
      face: { bg1: '#dce8ff', bg2: '#b6cdff', skin: '#f2c39b', shirt: '#2f6bff', hair: 'short', hairColor: '#2b2b33', browColor: '#2b2b33', mouthColor: '#8c3b3b', beard: true, beardColor: '#3a3a42', glasses: false },
      lines: {
        greet: 'أهلاً بيك. أنا كريم، ومش مستعجل خالص. هنمشي خطوة خطوة، وكل مرة تفهم حاجة جديدة.',
        ack: 'تمام.', praise: 'شغل نضيف.', crash: 'ولا يهمك، ده بيحصل لكل واحد فينا.',
        stuck: 'خد نفسك وفكر معايا:', bye: 'لو حبيت نعيد أي مستوى، أنا موجود.'
      }
    },
    {
      id: 'shady', gender: 'male', name: 'أستاذ شادي', tag: 'مرح وبيضحك، والغلطة بتبقى نكتة',
      style: 'مرح وخفيف، بيربط كل مفهوم بحكاية مضحكة، وبيشجّع الطالب يجرّب ولو غلط',
      pitch: 1.06, rate: 1.04, voiceHints: ['shady', 'tarik'],
      face: { bg1: '#fff0d6', bg2: '#ffd9a1', skin: '#e9b183', shirt: '#f59e0b', hair: 'wavy', hairColor: '#241d18', browColor: '#241d18', mouthColor: '#8c3b3b', beard: false, glasses: false },
      lines: {
        greet: 'أهلاً أهلاً! أنا شادي. خلي بالك، الغلطة هنا مش مصيبة، الغلطة دي نكتة بنضحك عليها وبنصلّحها.',
        ack: 'جميل!', praise: 'تحفة والله!', crash: 'ههههه، الروبوت خدها في الحيطة.',
        stuck: 'تعالى نفكّها بالضحك:', bye: 'لو زهقت مني، في مدرّسين تانيين، بس أنا الأحلى.'
      }
    },
    {
      id: 'tarek', gender: 'male', name: 'أستاذ طارق', tag: 'حازم ومنظم، قواعد واضحة',
      style: 'حازم ومنظم، بيحب الترتيب والقواعد الواضحة، بيصحّح بجدية من غير تعنيف',
      pitch: 0.84, rate: 0.92, voiceHints: ['tarik', 'tariq', 'maged'],
      face: { bg1: '#e3f0e6', bg2: '#bcdcc4', skin: '#d9a273', shirt: '#0f766e', hair: 'buzz', hairColor: '#1f1a17', browColor: '#1f1a17', mouthColor: '#7c3a3a', beard: false, glasses: true, glassColor: '#2b3a4a' },
      lines: {
        greet: 'أنا طارق. عندنا قاعدة واحدة هنا: نفهم قبل ما نكتب. ابدأ بالبلوك الأول وامشي بالترتيب.',
        ack: 'مضبوط.', praise: 'شغل مرتب.', crash: 'غلطة واضحة: الروبوت خبط. راجع آخر أمر قبل الخبطة.',
        stuck: 'راجع بالترتيب:', bye: 'الترتيب هو الفرق. كمّل كده.'
      }
    },
    {
      id: 'youssef', gender: 'male', name: 'أستاذ يوسف', tag: 'سريع ومتحمس، يلا بينا',
      style: 'متحمس وسريع، كلامه قصير ومندفع، بيحب التحدي والسرعة',
      pitch: 1.1, rate: 1.16, voiceHints: ['youssef', 'ali', 'omar'],
      face: { bg1: '#ffe3e8', bg2: '#ffc2cd', skin: '#f0bd93', shirt: '#e11d48', hair: 'short', hairColor: '#191512', browColor: '#191512', mouthColor: '#8c3b3b', beard: true, beardColor: '#2a2320', glasses: false },
      lines: {
        greet: 'أنا يوسف. بنشتغل بسرعة وبنجرّب على طول. يلا، أول أمر وادوس شغّل!',
        ack: 'يلا!', praise: 'سرعة وجمال!', crash: 'بوم! خبط. عادي، جرّب تاني أسرع.',
        stuck: 'خلاصة سريعة:', bye: 'مستنيك في التحدي.'
      }
    },
    {
      id: 'hoda', gender: 'female', name: 'مس هدى', tag: 'حيوية ومشجعة، برافو عليك',
      style: 'حيوية ومشجعة، بتزغرد للطالب في كل نجاح، وبتضحك معاه',
      pitch: 1.25, rate: 1.0, voiceHints: ['hoda', 'huda', 'laila', 'salma'],
      face: { bg1: '#ffe4ec', bg2: '#ffc7d8', skin: '#f5cba6', shirt: '#b83a52', hair: 'hijab', scarf: '#c2415b', hairColor: '#2b2b33', browColor: '#5b3a2e', mouthColor: '#a63b4b', beard: false, glasses: false },
      lines: {
        greet: 'أهلاً أهلاً! أنا هدى، وهنلعب بالكود ونضحك. مفيش إجابة غلط هنا، كل محاولة بتعلّمنا حاجة.',
        ack: 'برافو!', praise: 'يا سلام عليك!', crash: 'خير إن شاء الله، بسيطة جداً.',
        stuck: 'تعالى نفكرها سوا:', bye: 'أنا مستنياك في أي مستوى تاني.'
      }
    },
    {
      id: 'mariam', gender: 'female', name: 'مس مريم', tag: 'هادية وحنينة، بتشرح على مهلها',
      style: 'هادية وحنينة، صوتها دافي وبتشرح على مهلها وبتشجّع بالكلام الحلو',
      pitch: 1.12, rate: 0.9, voiceHints: ['mariam', 'maryam', 'zeina'],
      face: { bg1: '#e9e6ff', bg2: '#cfc8ff', skin: '#f7d3b3', shirt: '#6d28d9', hair: 'bun', hairColor: '#3b2a22', browColor: '#3b2a22', mouthColor: '#a3546a', beard: false, glasses: false },
      lines: {
        greet: 'أنا مريم. خد وقتك، مفيش استعجال. هنقرا المستوى سوا ونفهمه قبل ما نكتب أي حاجة.',
        ack: 'حلو.', praise: 'شغل جميل ومرتب.', crash: 'متزعلش، جرّب تاني وانت مطمّن.',
        stuck: 'بص معايا على الأول:', bye: 'أنا هنا لو حبيت ترجع.'
      }
    },
    {
      id: 'salma', gender: 'female', name: 'مس سلمى', tag: 'دقيقة ومنظمة، كل حاجة في مكانها',
      style: 'دقيقة ومنظمة، بتحب الكود النضيف والترتيب، وبتصحّح بدقة',
      pitch: 1.2, rate: 1.0, voiceHints: ['salma', 'hala', 'amira'],
      face: { bg1: '#e0f2f1', bg2: '#b6e3e0', skin: '#e8b48c', shirt: '#0e7490', hair: 'wavy', hairColor: '#241a14', browColor: '#241a14', mouthColor: '#8c3b3b', beard: false, glasses: true, glassColor: '#334155' },
      lines: {
        greet: 'أنا سلمى. هنكتب كود نضيف ومرتّب، سطر سطر. أول حاجة: نعرف المطلوب بالظبط.',
        ack: 'تمام كده.', praise: 'كود نضيف ومضبوط.', crash: 'الخبطة دي معناها إن أمر في مكانه الغلط.',
        stuck: 'راجع النقط دي:', bye: 'النضافة في الكود بتفرق. كمّل.'
      }
    },
    {
      id: 'nour', gender: 'female', name: 'مس نور', tag: 'مرحة وبتحكي قصص',
      style: 'مرحة وبتستخدم القصص والتشبيهات، بتحوّل كل مستوى لحكاية',
      pitch: 1.3, rate: 1.08, voiceHints: ['nour', 'noor', 'laila'],
      face: { bg1: '#fff7d6', bg2: '#ffe08a', skin: '#f3c9a3', shirt: '#16a34a', hair: 'hijab', scarf: '#15803d', hairColor: '#2b2b33', browColor: '#4a3524', mouthColor: '#a63b4b', beard: false, glasses: false },
      lines: {
        greet: 'أنا نور! تخيل إن الروبوت ده صاحبنا، وعايزين نوصّله للعلم. كل أمر بنكتبه حكاية.',
        ack: 'أيوه كده!', praise: 'حكاية حلوة ونهاية سعيدة!', crash: 'البطل خبط، بس الحكاية لسه مخلصتش.',
        stuck: 'تخيل الحكاية كده:', bye: 'كل مستوى حكاية جديدة. مستنياك.'
      }
    }
  ];

  var TEACHERS = {};
  ROSTER.forEach(function (t) { TEACHERS[t.id] = t; });

  function avatar(teacher) { return avatarSVG(teacher.face); }

  var LESSONS = {
    1: {
      goal: 'قدامك شبكة صغيرة. الروبوت واقف على الشمال وبايبص لقدام، والعلم الأخضر مستني على اليمين. أول أمر عندنا اسمه forward، يعني «تقدم»: بيمشي خطوة واحدة لقدام.',
      question: 'ضيف تلات بلوكات forward، اضغط شغّل، وقولّي وصل ولا لأ.',
      hint: 'المسافة بين الروبوت والعلم تلات خانات، يعني محتاج تلات forward ورا بعض.'
    },
    2: {
      goal: 'الطريق بقى فيه لفة. الروبوت بيطلع لفوق، والعلم فوق على اليمين. الأمر right بيلفّه ٩٠ درجة لليمين من غير ما يتحرك خطوة.',
      question: 'جرّب توصل العلم. لو خبط في حيطة، شوف فين بالظبط لازم يلف.',
      hint: 'اطلع تلات خطوات لفوق، بعدين right، وكمّل تلات forward.'
    },
    3: {
      goal: 'المرة دي العلم فوق على الشمال، واللف هيبقى left. الأمر left بيلف عكس right، وبيفضل في نفس الخانة.',
      question: 'إيه الفرق بين right و left في مكان الروبوت؟ جرّب وقولّي.',
      hint: 'اطلع لفوق أربع خطوات، بعدين left، وكمّل أربع forward.'
    },
    4: {
      goal: 'في نجمة في الطريق. النجوم بونص، مش شرط للفوز، بس بتخلي المستوى أحلى.',
      question: 'تقدر توصل العلم وتاخد النجمة في نفس البرنامج؟',
      hint: 'اطلع خطوتين، right وخد النجمة، بعدين left واطلع للعلم.'
    },
    5: {
      goal: 'الطريق طويل: تسع خطوات. بدل تسع بلوكات، عندنا بلوك اسمه repeat، يعني «كرر»: بياخد رقم، وبيعيد اللي جواه العدد ده من المرات.',
      question: 'استخدم repeat 9 وجواه forward. إيه الفرق بينه وبين تسع بلوكات؟',
      hint: 'repeat 9 { forward } — بلوك واحد بدل تسعة.'
    },
    6: {
      goal: 'مرتين تكرار: واحدة للطلوع لفوق، وواحدة للمشي يمين. حط repeat حوالين كل جزء لوحده.',
      question: 'جرّب الأول من غير repeat، وشوف الفرق لما تستخدمه.',
      hint: 'repeat 4 { forward }، بعدين right، وبعدين repeat 5 { forward }.'
    },
    7: {
      goal: 'الدرج: أربع حركات بتتكرر — forward، left، forward، right. لو حطيتهم جوه repeat، البرنامج بيقصر أوي.',
      question: 'النمط ده بيتكرر كام مرة في المستوى ده؟',
      hint: 'repeat 4 جواه أربع أوامر: forward, left, forward, right.'
    },
    8: {
      goal: 'لفة كبيرة حوالين الحيطة: فوق، يمين، وتحت. كل ضلع ليه repeat بتاعه.',
      question: 'ليه الحيطة في النص بتمنعنا نمشي على طول؟',
      hint: 'repeat 6 { forward }، right، repeat 4 { forward }، right، repeat 6 { forward }.'
    },
    9: {
      goal: 'بقى عندنا شرط: if، يعني «لو». البلوك اللي جواه بيتنفذ بس لو الكلام اللي جنبه صح. هنا: if wall يعني لو قدامك حاجز، خليه يلف.',
      question: 'ليه if أحسن من إنك تحفظ إن فيه حاجز في مكان معين؟',
      hint: 'امشي تلات forward، بعدين if wall { right }، وكمّل حوالين الحاجز.'
    },
    10: {
      goal: 'هنا repeat بيسأل كل مرة: قدامي فاضي؟ لو أيوه يمشي، لو لأ يقف. if clear يعني الطريق قدامي فاضي. ده اسمه حلقة، وأغلب البرامج الحقيقية شغالة كده.',
      question: 'لو الطريق بقى أطول، هتغيّر إيه في البرنامج؟',
      hint: 'repeat 10 جواه: if clear { forward }.'
    },
    11: {
      goal: 'توليفة كاملة: repeat، وبعدين if، وبعدين repeat تاني. ده شكل أغلب البرامج اللي هتشوفها في حياتك.',
      question: 'قسّم البرنامج لفقرات وقولّي كل فقرة بتعمل إيه.',
      hint: 'زي المستوى اللي فات، بس بعد ما تعدّي الحاجز محتاج ترجع لنفس الصف تاني بـ right قبل الـ repeat الأخير.'
    },
    12: {
      goal: 'التحدي: ممر مايل، وأربع حركات بتتكرر. جرّب تلاقي النمط قبل ما تكتب.',
      question: 'النمط ده بيتكرر كام مرة لحد العلم؟',
      hint: 'forward, left, forward, right — حطهم جوه repeat 6.'
    }
  };

  function praise(teacher, steps, stars) {
    var s = teacher.lines.praise + ' وصلت العلم في ' + steps + ' خطوة.';
    if (stars > 0) s += ' ومعاك ' + stars + ' نجوم كمان.';
    return s;
  }

  root.Teachers = { ROSTER: ROSTER, TEACHERS: TEACHERS, LESSONS: LESSONS, praise: praise, avatar: avatar, avatarSVG: avatarSVG };
})(window);
