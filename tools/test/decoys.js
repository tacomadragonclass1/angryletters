(() => {
  const al = window.__al, out = [];
  for (const deg of [0, 5, 10, 15, 20]) {
    al.load(0); al.run(5); al.selectLetter('m');
    const a = deg * Math.PI / 180; al.shoot(-Math.cos(a) * 190, Math.sin(a) * 190);
    let bounced = false; for (let i = 0; i < 400; i++) { al.run(1); if (al.scene.shots.some(s => s.bounced)) bounced = true; }
    const s = al.state();
    out.push(`decoy ${deg}: bounced=${bounced} elim=${s.targets.filter(t=>t.status==='eliminated').length} broken=${s.broken} phase=${s.phase} decoyShots=${s.decoyShots} awake=${al.scene.structure.bodies().filter(b=>!b.isSleeping).length}`);
  }
  return out.join('\n');
})()
