(() => {
  const al = window.__al, out = [];
  for (let L = 0; L < 12; L++) {
    let any = 0, all = 0, n = 0, bestAll = [];
    const letter = null;
    for (const pull of [190, 150]) for (let deg = -5; deg <= 60; deg += 5) {
      al.load(L); al.run(3);
      const ch = al.scene.word.word[0];
      al.selectLetter(ch);
      const a = deg * Math.PI / 180;
      al.shoot(-Math.cos(a) * pull, Math.sin(a) * pull);
      al.run(650);
      const e = al.state().targets.filter(t => t.status === 'eliminated').length;
      n++; if (e) any++; if (e === 3) { all++; bestAll.push(pull + '/' + deg); }
    }
    out.push(`${L + 1} ${al.state().level}: hits ${any}/${n}, one-shot clears ${all} [${bestAll.slice(0, 4).join(' ')}]`);
  }
  return out.join('\n');
})()
