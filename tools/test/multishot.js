(() => {
  const al = window.__al, sc = al.scene, out = [];
  const worldCount = () => sc.matter.world.localWorld.bodies.length;
  al.load(6); al.run(3);
  out.push('start bodies=' + worldCount() + ' blocks=' + sc.structure.bodies().length);
  const plan = [[190, 0], [190, 10], [190, 20], [150, 30], [190, 5], [190, 15], [170, 25], [190, -5], [160, 40], [190, 30]];
  for (const [pull, deg] of plan) {
    if (al.state().complete) break;
    const ch = al.scene.word.bay.find(c => al.scene.word.isEligible(c));
    al.selectLetter(ch);
    const a = deg * Math.PI / 180; al.shoot(-Math.cos(a) * pull, Math.sin(a) * pull);
    let steps = 0; while (sc.phase === 'resolving' && steps < 800) { al.run(1); steps++; }
    const s = al.state();
    const alive = sc.structure.bodies().length + sc.targets.bodies().length + 1 + (sc.shot?.body ? 1 : 0);
    out.push(`fired ${ch} ${pull}/${deg}: steps=${steps} phase=${s.phase} elim=${s.targets.filter(t=>t.status==='eliminated').map(t=>t.letter).join('')} world=${worldCount()} expected=${alive} eligible=${s.eligible.filter(e=>e[1]).map(e=>e[0]).join('')}`);
  }
  al.load(6); al.run(3);
  const s = al.state();
  out.push(`after restart: bodies=${worldCount()} elim=${s.targets.filter(t=>t.status==='eliminated').length} validShots=${s.validShots} broken=${s.broken} phase=${s.phase}`);
  return out.join('\n');
})()
