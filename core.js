/* برمج — المحرّك والمناهج. نفس المنطق اللي اتجرب في نسخة الجافا. */
(function (root) {
  'use strict';

  var UP = 0, RIGHT = 1, DOWN = 2, LEFT = 3;
  function dr(d) { return d === UP ? -1 : (d === DOWN ? 1 : 0); }
  function dc(d) { return d === RIGHT ? 1 : (d === LEFT ? -1 : 0); }
  function turnRight(d) { return (d + 1) % 4; }
  function turnLeft(d) { return (d + 3) % 4; }
  var DIR_NAME = ['فوق', 'يمين', 'تحت', 'شمال'];

  var MOVE = 'move', TRIGHT = 'right', TLEFT = 'left', REPEAT = 'repeat', IF = 'if';
  var C_CLEAR = 'clear', C_WALL = 'wall', C_STAR = 'star';

  var nextId = 1;
  function node(k, opts) {
    var n = { k: k, id: nextId++, body: [], isContainer: (k === REPEAT || k === IF) };
    if (opts && opts.n != null) n.n = opts.n;
    if (opts && opts.c != null) n.c = opts.c;
    if (k === REPEAT && n.n == null) n.n = 4;
    if (k === IF && n.c == null) n.c = C_CLEAR;
    return n;
  }

  function makeLevel(spec) {
    var rows = spec.rows, H = rows.length, W = rows[0].length;
    var walls = [], stars = [], goal = null, start = null, starCount = 0;
    for (var r = 0; r < H; r++) {
      if (rows[r].length !== W) throw new Error('level ' + spec.id + ' row ' + r + ' width');
      walls.push([]); stars.push([]);
      for (var c = 0; c < W; c++) {
        var ch = rows[r].charAt(c);
        walls[r].push(ch === '#');
        stars[r].push(ch === '*');
        if (ch === '*') starCount++;
        if (ch === 'G') goal = { r: r, c: c };
        if (ch === 'R') start = { r: r, c: c };
      }
    }
    if (!goal || !start) throw new Error('level ' + spec.id + ' needs R and G');
    return {
      id: spec.id, title: spec.title, hint: spec.hint, rows: rows, H: H, W: W,
      walls: walls, stars: stars, goal: goal, start: start, startDir: spec.startDir,
      palette: spec.palette, solution: spec.solution, starCount: starCount
    };
  }

  function isWall(lv, r, c) {
    if (r < 0 || c < 0 || r >= lv.H || c >= lv.W) return true;
    return lv.walls[r][c];
  }
  function hasStar(lv, r, c) {
    if (r < 0 || c < 0 || r >= lv.H || c >= lv.W) return false;
    return lv.stars[r][c];
  }

  var MAX_STEPS = 600, MAX_DEPTH = 12;

  function run(lv, program) {
    var res = { success: false, crashed: false, tooLong: false, steps: 0, stars: 0, error: null, frames: [] };
    var got = {}, gotCount = 0;
    var st = { r: lv.start.r, c: lv.start.c, d: lv.startDir };
    res.frames.push({ nodeId: 0, r: st.r, c: st.c, d: st.d, stars: 0, crash: false, goal: false });
    if (!program || !program.length) { res.error = 'البرنامج فاضي. ضيف بلوكات الأول.'; return res; }
    var ctx = { steps: 0 };
    exec(lv, program, st, got, res, ctx, 0, function () { return gotCount; }, function () { gotCount++; });
    if (res.tooLong) res.error = 'البرنامج طويل أوي. قلّل التكرار.';
    if (res.crashed) res.error = 'خبطت في حيطة!';
    res.stars = gotCount;
    return res;
  }

  function exec(lv, list, st, got, res, ctx, depth, getStars, addStar) {
    if (depth > MAX_DEPTH) { res.tooLong = true; return false; }
    for (var i = 0; i < list.length; i++) {
      var n = list[i];
      if (n.k === MOVE) {
        var nr = st.r + dr(st.d), nc = st.c + dc(st.d);
        ctx.steps++;
        if (isWall(lv, nr, nc)) {
          res.crashed = true;
          res.frames.push({ nodeId: n.id, r: st.r, c: st.c, d: st.d, stars: getStars(), crash: true, goal: false });
          return false;
        }
        st.r = nr; st.c = nc;
        var key = nr + ',' + nc;
        if (hasStar(lv, nr, nc) && !got[key]) { got[key] = true; addStar(); }
        var goal = (nr === lv.goal.r && nc === lv.goal.c);
        res.frames.push({ nodeId: n.id, r: st.r, c: st.c, d: st.d, stars: getStars(), crash: false, goal: goal });
        if (goal) { res.success = true; res.steps = ctx.steps; return false; }
      } else if (n.k === TRIGHT || n.k === TLEFT) {
        st.d = n.k === TRIGHT ? turnRight(st.d) : turnLeft(st.d);
        ctx.steps++;
        res.frames.push({ nodeId: n.id, r: st.r, c: st.c, d: st.d, stars: getStars(), crash: false, goal: false });
      } else if (n.k === REPEAT) {
        var times = n.n < 0 ? 0 : n.n;
        for (var t = 0; t < times; t++) {
          if (!exec(lv, n.body, st, got, res, ctx, depth + 1, getStars, addStar)) return false;
        }
      } else if (n.k === IF) {
        var ar = st.r + dr(st.d), ac = st.c + dc(st.d), ok;
        if (n.c === C_CLEAR) ok = !isWall(lv, ar, ac);
        else if (n.c === C_WALL) ok = isWall(lv, ar, ac);
        else ok = hasStar(lv, ar, ac) && !got[ar + ',' + ac];
        if (ok && !exec(lv, n.body, st, got, res, ctx, depth + 1, getStars, addStar)) return false;
      }
      if (ctx.steps > MAX_STEPS) { res.tooLong = true; return false; }
    }
    return true;
  }

  /* ---------- Arabic text helpers ---------- */
  function norm(s) {
    if (!s) return '';
    var out = '';
    for (var i = 0; i < s.length; i++) {
      var c = s.charAt(i), code = s.charCodeAt(i);
      if (code >= 0x064B && code <= 0x065F) continue;
      if (code === 0x0640) continue;
      if (code >= 0x0660 && code <= 0x0669) { out += String.fromCharCode(48 + code - 0x0660); continue; }
      if (code >= 0x06F0 && code <= 0x06F9) { out += String.fromCharCode(48 + code - 0x06F0); continue; }
      if (c === 'أ' || c === 'إ' || c === 'آ') { out += 'ا'; continue; }
      if (c === 'ى') { out += 'ي'; continue; }
      if (c === 'ة') { out += 'ه'; continue; }
      if (c === 'ؤ') { out += 'و'; continue; }
      if (c === 'ئ') { out += 'ي'; continue; }
      out += c;
    }
    return out;
  }
  function toNumber(s) {
    var t = norm(s).trim();
    if (!t.length || t.length > 3) return -1;
    var v = 0;
    for (var i = 0; i < t.length; i++) {
      var c = t.charCodeAt(i);
      if (c < 48 || c > 57) return -1;
      v = v * 10 + (c - 48);
    }
    return v;
  }

  /* ---------- typed code -> program ---------- */
  function ParseError(line, message) { this.line = line; this.message = message; }

  function tokenize(text) {
    var toks = [], lines = String(text == null ? '' : text).split('\n');
    for (var li = 0; li < lines.length; li++) {
      var line = lines[li];
      var hash = line.indexOf('#');
      if (hash >= 0) line = line.slice(0, hash);
      var sl = line.indexOf('//');
      if (sl >= 0) line = line.slice(0, sl);
      var word = '';
      for (var i = 0; i < line.length; i++) {
        var c = line.charAt(i);
        if (c === '{' || c === '}') {
          if (word) { toks.push({ w: word, line: li + 1 }); word = ''; }
          toks.push({ w: c, line: li + 1 });
        } else if (/\s/.test(c) || c === ',' || c === ';') {
          if (word) { toks.push({ w: word, line: li + 1 }); word = ''; }
        } else word += c;
      }
      if (word) toks.push({ w: word, line: li + 1 });
    }
    return toks;
  }

  function isRepeat(w) { return w === 'repeat'; }
  function isIf(w) { return w === 'if'; }
  function isMove(w) { return w === 'forward' || w === 'move'; }
  function isRight(w) { return w === 'right' || w === 'turnright'; }
  function isLeft(w) { return w === 'left' || w === 'turnleft'; }
  function isPrefix(w) { return w === 'ahead' || w === 'path'; }
  function isStarC(w) { return w === 'star'; }
  function isWallC(w) { return w === 'wall'; }
  function isClearC(w) { return w === 'clear' || w === 'empty' || w === 'free'; }

  function parse(text) {
    var toks = tokenize(text);
    if (!toks.length) throw new ParseError(1, 'مفيش كود. اكتب أوامر الأول.');
    var pos = { i: 0 };
    var out = parseBlock(toks, pos, true);
    if (pos.i < toks.length) throw new ParseError(toks[pos.i].line, 'حاجة زيادة في الآخر.');
    return out;
  }

  function parseBlock(toks, pos, top) {
    var body = [];
    while (pos.i < toks.length) {
      var t = toks[pos.i];
      if (t.w === '}') {
        if (top) throw new ParseError(t.line, 'في قوس } زيادة.');
        pos.i++;
        return body;
      }
      if (t.w === '{') throw new ParseError(t.line, 'قوس { في مكان غلط.');
      var w = norm(t.w).toLowerCase();
      if (isRepeat(w)) {
        pos.i++;
        if (pos.i >= toks.length) throw new ParseError(t.line, 'كرر محتاج رقم بعديه.');
        var n = toNumber(toks[pos.i].w);
        if (n < 1 || n > 50) throw new ParseError(toks[pos.i].line, 'عدد التكرار من 1 لـ 50.');
        pos.i++;
        expectBrace(toks, pos, t.line);
        var rep = node(REPEAT, { n: n });
        rep.body = parseBlock(toks, pos, false);
        body.push(rep);
      } else if (isIf(w)) {
        pos.i++;
        var cond = parseCond(toks, pos, t.line);
        expectBrace(toks, pos, t.line);
        var iff = node(IF, { c: cond });
        iff.body = parseBlock(toks, pos, false);
        body.push(iff);
      } else if (isMove(w)) { body.push(node(MOVE)); pos.i++; }
      else if (isRight(w)) { body.push(node(TRIGHT)); pos.i++; }
      else if (isLeft(w)) { body.push(node(TLEFT)); pos.i++; }
      else throw new ParseError(t.line, 'مش فاهم الكلمة: ' + t.w + ' — الأوامر بالإنجليزي: forward, right, left, repeat, if');
    }
    if (!top) throw new ParseError(toks[toks.length - 1].line, 'ناقص قوس } في الآخر.');
    return body;
  }

  function expectBrace(toks, pos, line) {
    if (pos.i >= toks.length || toks[pos.i].w !== '{') throw new ParseError(line, 'ناقص قوس { بعد البلوك.');
    pos.i++;
  }

  function parseCond(toks, pos, line) {
    if (pos.i >= toks.length) throw new ParseError(line, 'لو محتاج شرط.');
    var a = norm(toks[pos.i].w).toLowerCase();
    pos.i++;
    if (isPrefix(a)) {
      if (pos.i >= toks.length) throw new ParseError(line, 'لو محتاج شرط بعد ' + a + '.');
      a = norm(toks[pos.i].w).toLowerCase();
      pos.i++;
    }
    if (isStarC(a)) return C_STAR;
    if (isWallC(a)) return C_WALL;
    if (isClearC(a)) return C_CLEAR;
    throw new ParseError(line, 'شرط مش معروف: ' + a + ' — الشروط: clear, wall, star');
  }

  function condLabel(c) {
    if (c === C_WALL) return 'أمامك حاجز';
    if (c === C_STAR) return 'قدامك نجمة';
    return 'أمامك فاضي';
  }

  function toCode(program) {
    var lines = [];
    write(lines, program, 0);
    return lines.length ? lines.join('\n') + '\n' : '';
    function write(out, list, depth) {
      var pad = '';
      for (var d = 0; d < depth; d++) pad += '  ';
      for (var i = 0; i < list.length; i++) {
        var n = list[i];
        if (n.k === MOVE) out.push(pad + 'forward');
        else if (n.k === TRIGHT) out.push(pad + 'right');
        else if (n.k === TLEFT) out.push(pad + 'left');
        else if (n.k === REPEAT) {
          out.push(pad + 'repeat ' + n.n + ' {');
          write(out, n.body, depth + 1);
          out.push(pad + '}');
        } else if (n.k === IF) {
          out.push(pad + 'if ' + condCode(n.c) + ' {');
          write(out, n.body, depth + 1);
          out.push(pad + '}');
        }
      }
    }
  }

  function condCode(c) {
    if (c === C_WALL) return 'wall';
    if (c === C_STAR) return 'star';
    return 'clear';
  }

  function codeLabel(n) {
    if (n.k === MOVE) return 'forward';
    if (n.k === TRIGHT) return 'right';
    if (n.k === TLEFT) return 'left';
    if (n.k === REPEAT) return 'repeat ' + n.n;
    return 'if ' + condCode(n.c);
  }

  function blockLabel(n) {
    if (n.k === MOVE) return 'تقدم';
    if (n.k === TRIGHT) return 'يمين';
    if (n.k === TLEFT) return 'يسار';
    if (n.k === REPEAT) return 'كرر ' + n.n;
    return 'لو ' + condLabel(n.c);
  }

  function countBlocks(list) {
    var n = 0;
    for (var i = 0; i < list.length; i++) { n += 1 + countBlocks(list[i].body); }
    return n;
  }

  var LEVELS = [
    { id: 1, title: 'أول خطوة', hint: 'الروبوت بيبص لقدام. حرّكه لحد العلم الأخضر.', startDir: RIGHT, palette: [MOVE],
      solution: 'forward\nforward\nforward\n', rows: ['....', 'R..G', '....'] },
    { id: 2, title: 'لِف يمين', hint: 'لما الطريق يخلص، خلي الروبوت يلف يمين.', startDir: UP, palette: [MOVE, TRIGHT],
      solution: 'forward\nforward\nforward\nright\nforward\nforward\nforward\n', rows: ['...G', '....', '....', 'R...'] },
    { id: 3, title: 'لِف شمال', hint: 'نفس الفكرة، بس المرة دي لف شمال.', startDir: UP, palette: [MOVE, TRIGHT, TLEFT],
      solution: 'forward\nforward\nforward\nforward\nright\nforward\nforward\nforward\nforward\n', rows: ['....G', '.....', '..#..', '.....', 'R....'] },
    { id: 4, title: 'النجمة', hint: 'النجوم بونص. العلم هو اللي بيكسب.', startDir: UP, palette: [MOVE, TRIGHT, TLEFT],
      solution: 'forward\nforward\nright\nforward\nleft\nforward\n', rows: ['.G...', '.*...', '.....', 'R....'] },
    { id: 5, title: 'كرر بدل التعب', hint: 'بدل تسعة بلوكات تقدم، استخدم كرر مرة واحدة.', startDir: RIGHT, palette: [MOVE, TRIGHT, TLEFT, REPEAT],
      solution: 'repeat 9 {\n  forward\n}\n', rows: ['..........', 'R........G', '..........'] },
    { id: 6, title: 'كرر وبعدها لف', hint: 'كرر الخطوات اللي بتروح لفوق، وبعدين لف وكرر تاني.', startDir: UP, palette: [MOVE, TRIGHT, TLEFT, REPEAT],
      solution: 'repeat 4 {\n  forward\n}\nright\nrepeat 5 {\n  forward\n}\n', rows: ['.....G', '......', '......', '......', 'R.....'] },
    { id: 7, title: 'الدرج', hint: 'أربع حركات بتتكرر: قدم، شمال، قدم، يمين.', startDir: RIGHT, palette: [MOVE, TRIGHT, TLEFT, REPEAT],
      solution: 'repeat 4 {\n  forward\n  left\n  forward\n  right\n}\n', rows: ['.......', '.......', '....G..', '.......', '.......', '.......', 'R......'] },
    { id: 8, title: 'اللفة الكبيرة', hint: 'ثلاث لفات: فوق، يمين، وتحت. كل واحدة بكرر.', startDir: UP, palette: [MOVE, TRIGHT, TLEFT, REPEAT],
      solution: 'repeat 6 {\n  forward\n}\nright\nrepeat 4 {\n  forward\n}\nright\nrepeat 6 {\n  forward\n}\n', rows: ['.....', '.....', '..#..', '..#..', '..#..', '.....', 'R###G'] },
    { id: 9, title: 'الحاجز', hint: 'استخدم لو أمامك حاجز، ولف حوالين الحاجز.', startDir: RIGHT, palette: [MOVE, TRIGHT, TLEFT, REPEAT, IF],
      solution: 'repeat 3 {\n  forward\n}\nif wall {\n  right\n}\nforward\nleft\nrepeat 5 {\n  forward\n}\nleft\nforward\n', rows: ['.........', 'R...#...G', '....*..*.'] },
    { id: 10, title: 'لحد الحيطة', hint: 'كرر الخطوة وانت بتسأل: قدامي فاضي؟ امشي. خلاص؟ اقف.', startDir: RIGHT, palette: [MOVE, TRIGHT, TLEFT, REPEAT, IF],
      solution: 'repeat 10 {\n  if clear {\n    forward\n  }\n}\n', rows: ['..........', 'R........G', '..........'] },
    { id: 11, title: 'حوالين الحاجز', hint: 'كرر الأول، وبعدين لو، وبعدين كرر تاني لحد العلم.', startDir: RIGHT, palette: [MOVE, TRIGHT, TLEFT, REPEAT, IF],
      solution: 'repeat 4 {\n  forward\n}\nif wall {\n  right\n}\nforward\nleft\nforward\nforward\nleft\nforward\nright\nrepeat 5 {\n  forward\n}\n', rows: ['............', 'R....#.....G', '.....*...*..'] },
    { id: 12, title: 'التحدي', hint: 'ممر مايل. أربع حركات بتتكرر ست مرات، وفي الطريق نجمتين.', startDir: RIGHT, palette: [MOVE, TRIGHT, TLEFT, REPEAT, IF],
      solution: 'repeat 6 {\n  forward\n  left\n  forward\n  right\n}\n', rows: ['######G', '#####..', '####*.#', '###..##', '##*.###', '#...###', 'R..####'] }
  ].map(makeLevel);

  var Core = {
    UP: UP, RIGHT: RIGHT, DOWN: DOWN, LEFT: LEFT,
    MOVE: MOVE, TRIGHT: TRIGHT, TLEFT: TLEFT, REPEAT: REPEAT, IF: IF,
    C_CLEAR: C_CLEAR, C_WALL: C_WALL, C_STAR: C_STAR,
    DIR_NAME: DIR_NAME,
    node: node, run: run, parse: parse, toCode: toCode, blockLabel: blockLabel,
    condLabel: condLabel, condCode: condCode, codeLabel: codeLabel, countBlocks: countBlocks, norm: norm, toNumber: toNumber,
    isWall: isWall, hasStar: hasStar, LEVELS: LEVELS, ParseError: ParseError,
    resetIds: function () { nextId = 1; }
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Core;
  root.Core = Core;
})(typeof window !== 'undefined' ? window : this);
