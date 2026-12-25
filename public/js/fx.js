// One canvas for snow, confetti and sparkles.
const COLORS = ['#c8202f', '#f2b632', '#1b8157', '#fff3d9', '#ff8f7d'];
const rand = (a, b) => a + Math.random() * (b - a);

export function createFx(canvas, calm) {
  const g = canvas.getContext('2d');
  let w = 0, h = 0, last = 0, raf = 0;
  let snow = [];
  let bits = [];

  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    w = innerWidth; h = innerHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!calm) snow = Array.from({ length: Math.min(70, Math.round(w / 7)) }, () => ({ x: rand(0, w), y: rand(0, h), r: rand(1, 3.4), v: rand(16, 46), p: rand(0, 6.3) }));
  }

  function star(r) {
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const q = i % 2 ? r * 0.42 : r;
      g.lineTo(Math.cos(a) * q, Math.sin(a) * q);
    }
    g.closePath(); g.fill();
  }

  function frame(t) {
    const dt = Math.min((t - last) / 1000, 0.04); last = t;
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#fffaf0';
    for (const s of snow) {
      s.y += s.v * dt; s.p += dt;
      if (s.y > h + 4) { s.y = -4; s.x = rand(0, w); }
      g.globalAlpha = 0.35 + s.r / 6;
      g.beginPath(); g.arc(s.x + Math.sin(s.p) * 9, s.y, s.r, 0, 6.3); g.fill();
    }
    bits = bits.filter((b) => (b.life -= dt) > 0 && b.y < h + 30);
    for (const b of bits) {
      b.vy += b.gravity * dt; b.vx *= 1 - 1.3 * dt; if (b.vy > b.max) b.vy = b.max;
      b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.spin * dt;
      g.save(); g.translate(b.x, b.y); g.rotate(b.a); g.globalAlpha = Math.min(1, b.life * 1.6); g.fillStyle = b.color;
      if (b.shape === 'star') star(b.size);
      else if (b.shape === 'dot') { g.beginPath(); g.arc(0, 0, b.size / 2, 0, 6.3); g.fill(); }
      else { g.scale(1, Math.cos(b.a * 1.7)); g.fillRect(-b.size / 2, -b.size / 3, b.size, b.size * 0.66); }
      g.restore();
    }
    g.globalAlpha = 1;
    raf = requestAnimationFrame(frame);
  }

  resize();
  addEventListener('resize', resize);
  const run = () => { cancelAnimationFrame(raf); if (!document.hidden && !calm) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  document.addEventListener('visibilitychange', run);
  run();

  return {
    confetti(x, y, count = 140) {
      if (calm) return;
      for (let i = 0; i < count; i++) {
        const a = rand(-Math.PI * 0.92, -Math.PI * 0.08), v = rand(260, 980);
        bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, gravity: 900, max: rand(110, 230), a: rand(0, 6), spin: rand(-7, 7), size: rand(7, 13), life: rand(2.4, 4.6), color: COLORS[i % 5], shape: ['rect', 'rect', 'dot', 'star'][i % 4] });
      }
    },
    sparkle(x, y, count = 14) {
      if (calm) return;
      for (let i = 0; i < count; i++) {
        const a = rand(0, 6.3), v = rand(90, 330);
        bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, gravity: 120, max: 300, a, spin: rand(-4, 4), size: rand(4, 10), life: rand(0.5, 1.1), color: i % 3 ? '#f2b632' : '#fff3d9', shape: 'star' });
      }
    },
  };
}
