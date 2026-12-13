// Shot sweep per level: 4 pull strengths × 16 angles, once with a consonant and
// once with the vowel split mid-flight. Reports % of shots that knock off at
// least one letter, and % that clear the whole word (one-shot clears).
(() => {
  const al = window.__al, out = [];
  const levels = window.__LEVELS ?? [...Array(12).keys()];
  for (const L of levels) {
    const row = []; const per = {};
    for (const mode of ['cons', 'split']) {
      let any = 0, all = 0, n = 0;
      for (const pull of [190, 170, 150, 130]) for (let deg = -10; deg <= 65; deg += 5) {
        al.load(L); al.run(3);
        const w = al.scene.word.word;
        const ch = mode === 'cons' ? [...w].find(c => !'aeiou'.includes(c)) : [...w].find(c => 'aeiou'.includes(c));
        al.selectLetter(ch);
        const a = deg * Math.PI / 180;
        al.shoot(-Math.cos(a) * pull, Math.sin(a) * pull);
        if (mode === 'split') { al.run(30); al.split(); }
        al.run(700);
        const st = al.state().targets;
        st.forEach(t => { if (t.status === 'eliminated') per[t.id + t.letter] = (per[t.id + t.letter] || 0) + 1; });
        const e = st.filter(t => t.status === 'eliminated').length;
        n++; if (e) any++; if (e === 3) all++;
      }
      row.push(`${mode}: hit ${Math.round(100 * any / n)}% clear ${Math.round(100 * all / n)}%`);
    }
    const w = al.scene.word.word; const reach = [...w].map((c, i) => `${c}:${per[i + c] || 0}`).join(' ');
    out.push(`${L + 1} ${al.state().level}: ${row.join(' | ')} | per-letter ${reach}`);
  }
  return out.join('\n');
})()
