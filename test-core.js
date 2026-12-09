const Core = require('./core.js');
let fails = 0;
const expectedSteps = {1:3,2:7,3:9,4:6,5:9,6:10,7:15,8:18,9:13,10:9,11:17,12:23};
for (const lv of Core.LEVELS) {
  const prog = Core.parse(lv.solution);
  const r = Core.run(lv, prog);
  const code = Core.toCode(prog);
  const again = Core.run(lv, Core.parse(code));
  const ok = r.success && again.success && again.steps === r.steps && r.steps === expectedSteps[lv.id];
  if (!ok) fails++;
  console.log((ok ? 'OK  ' : 'FAIL') + ` L${lv.id} ${lv.title} grid=${lv.H}x${lv.W} steps=${r.steps} (want ${expectedSteps[lv.id]}) stars=${r.stars}/${lv.starCount} frames=${r.frames.length}`);
}
// error paths
const lv1 = Core.LEVELS[0];
const crash = Core.run(lv1, Core.parse('right\nforward\nforward'));
console.log('crash:', crash.crashed, crash.error);
if (!crash.crashed) fails++;
const empty = Core.run(lv1, []);
console.log('empty:', empty.error);
const long = Core.run(lv1, Core.parse('repeat 50 {\n repeat 50 {\n  right\n }\n}'));
console.log('runaway tooLong:', long.tooLong);
if (!long.tooLong) fails++;
try { Core.parse('repeat 4 {\n forward'); } catch (e) { console.log('parse err:', e.message, 'line', e.line); }
console.log('arabic digits:', Core.parse('repeat ٣ {\n forward\n}')[0].n);
console.log('english:', Core.toCode(Core.parse('repeat 2 { forward right }')).replace(/\n/g, ' | '));
try { Core.parse('تقدم'); console.log('ARABIC ACCEPTED - BAD'); } catch (e) { console.log('arabic keyword rejected ok'); }
console.log('if star:', Core.toCode(Core.parse('if star { forward }')).replace(/\n/g, ' | '));
console.log('if path clear:', Core.toCode(Core.parse('if path clear { forward }')).replace(/\n/g, ' | '));
console.log(fails === 0 ? 'ALL GOOD' : 'FAILURES ' + fails);
