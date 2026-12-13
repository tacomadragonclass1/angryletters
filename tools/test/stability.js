(() => {
  const al = window.__al, out = [];
  for (let L = 0; L < 12; L++) {
    al.load(L); al.run(5);
    const before = al.scene.structure.blocks.map(b => ({x: b.body.position.x, y: b.body.position.y, a: b.body.angle}));
    al.wakeAll(); al.run(900);
    const s = al.state();
    let maxMove = 0, maxRot = 0;
    al.scene.structure.blocks.forEach((b, i) => { maxMove = Math.max(maxMove, Math.hypot(b.body.position.x - before[i].x, b.body.position.y - before[i].y)); maxRot = Math.max(maxRot, Math.abs(b.body.angle - before[i].a)); });
    const tmove = s.targets.map(t => t.pos ? `${t.letter}@${t.pos.x},${t.pos.y}` : t.letter + ':gone').join(' ');
    out.push(`${L+1} ${s.level}: elim=${s.targets.filter(t=>t.status==='eliminated').length} broken=${s.broken} blockMove=${maxMove.toFixed(1)} rot=${maxRot.toFixed(3)} ${tmove}`);
  }
  return out.join('\n');
})()
