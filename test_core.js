// ทดสอบตัวจำแนกเสียงของ sound-to-light.html:  node test_core.js
const fs = require("fs");
const path = require("path");
const html = fs.readFileSync(path.join(__dirname, "sound-to-light.html"), "utf8");
const core = html.match(/\/\* CORE-START \*\/([\s\S]*?)\/\* CORE-END \*\//)[1];
const { Classifier, synth, BLOCK } = new Function(core + "; return {Classifier, synth, BLOCK};")();

const THRESH = -40;
let allOk = true;

function run(kind, sr, noise) {
  const y = synth(kind, 3.0, sr, 7);
  if (noise) { let s = 12345; for (let i = 0; i < y.length; i++) { s = (s * 1664525 + 1013904223) >>> 0; y[i] += noise * ((s / 4294967296) - 0.5) * 3.4; } }
  const clf = new Classifier(), out = [];
  for (let i = 0; i + BLOCK <= y.length; i += BLOCK) out.push(clf.update(y.slice(i, i + BLOCK), sr, THRESH).label);
  return out;
}
const count = a => a.reduce((m, v) => (m[v] = (m[v] || 0) + 1, m), {});

for (const sr of [16000, 44100, 48000]) {
  for (const noise of [0, 0.003]) {
    for (const kind of ["alarm", "doorbell", "knock", "speech"]) {
      const labs = run(kind, sr, noise), loud = labs.filter(l => l !== null), c = count(labs);
      const share = loud.length ? (c[kind] || 0) / loud.length : 0;
      const ok = share >= 0.6 && loud.length >= 2; allOk &&= ok;
      console.log(ok ? "PASS" : "FAIL", String(sr).padEnd(6), "noise=" + noise, kind.padEnd(9), JSON.stringify(c));
    }
  }
  // ต้องไม่แจ้งเตือนเมื่อเงียบ และเสียงพัดลมคงที่ต้องไม่ถูกมองเป็นเสียงพูด/เตือนภัย
  const sil = run("silence", sr, 0), okS = sil.every(l => l === null); allOk &&= okS;
  console.log(okS ? "PASS" : "FAIL", String(sr).padEnd(6), "silence  ", JSON.stringify(count(sil)));
  const fan = run("fan", sr, 0), okF = fan.every(l => l === null || l === "other"); allOk &&= okF;
  console.log(okF ? "PASS" : "FAIL", String(sr).padEnd(6), "fan(steady)", JSON.stringify(count(fan)));
}
console.log(allOk ? "ALL PASS" : "SOME FAIL");
process.exit(allOk ? 0 : 1);
