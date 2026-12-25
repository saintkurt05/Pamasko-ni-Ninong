// Music box and sound effects made in the browser. The three carols are old public-domain songs.
const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const freq = (n) => {
  const m = n.match(/^([A-G])(#?)(\d)$/);
  return 440 * 2 ** ((SEMI[m[1]] + (m[2] ? 1 : 0) + (m[3] - 4) * 12 - 9) / 12);
};
const CHORDS = { C: ['C3', 'E4', 'G4'], F: ['F3', 'A3', 'C4'], G: ['G3', 'B3', 'D4'], D: ['D3', 'F#4', 'A3'], A: ['A3', 'C4', 'E4'], E: ['E3', 'G4', 'C4'] };

// Notes are "pitch:beats". `per` is how many beats each chord lasts.
const SONGS = [
  { bpm: 176, per: 4, chords: 'C C C C F C D G C C C C F C G C',
    notes: 'E5:1 E5:1 E5:2 E5:1 E5:1 E5:2 E5:1 G5:1 C5:1.5 D5:.5 E5:4 F5:1 F5:1 F5:1.5 F5:.5 F5:1 E5:1 E5:1 E5:.5 E5:.5 E5:1 D5:1 D5:1 E5:1 D5:2 G5:2 E5:1 E5:1 E5:2 E5:1 E5:1 E5:2 E5:1 G5:1 C5:1.5 D5:.5 E5:4 F5:1 F5:1 F5:1.5 F5:.5 F5:1 E5:1 E5:1 E5:.5 E5:.5 G5:1 G5:1 F5:1 D5:1 C5:4' },
  { bpm: 152, per: 2, chords: 'C C C C G C G C C C C C G C G C G G C G C G D G C C C C F C G C',
    notes: 'G5:1.5 F5:.5 E5:1 D5:1 C5:1 D5:1 E5:1 C5:1 D5:.5 E5:.5 F5:.5 D5:.5 E5:1.5 D5:.5 C5:1 B4:1 C5:2 G5:1.5 F5:.5 E5:1 D5:1 C5:1 D5:1 E5:1 C5:1 D5:.5 E5:.5 F5:.5 D5:.5 E5:1.5 D5:.5 C5:1 B4:1 C5:2 D5:1.5 E5:.5 F5:1 D5:1 E5:1.5 F5:.5 G5:1 D5:1 E5:.5 F#5:.5 G5:1 A5:.5 B5:.5 C6:1 B5:1 A5:1 G5:2 G5:1.5 F5:.5 E5:1 D5:1 C5:1 D5:1 E5:1 C5:1 A5:.5 A5:.5 A5:.5 A5:.5 G5:1.5 F5:.5 E5:1 D5:1 C5:2' },
  { bpm: 168, per: 3, lead: 1, chords: 'C F D G E A F C',
    notes: 'G4:1 C5:1 C5:.5 D5:.5 C5:.5 B4:.5 A4:1 A4:1 A4:1 D5:1 D5:.5 E5:.5 D5:.5 C5:.5 B4:1 G4:1 G4:1 E5:1 E5:.5 F5:.5 E5:.5 D5:.5 C5:1 A4:1 G4:.5 G4:.5 A4:1 D5:1 B4:1 C5:3' },
];

export function createAudio() {
  let ctx, music, sfx, noise, timer, silence;
  let queue = [];
  let songIndex = 0;
  let on = true;

  function voice(out, f, t, gain, length, bell = true) {
    for (const [mult, amp, dur] of bell ? [[1, 1, 1], [3.01, 0.22, 0.45], [5.4, 0.08, 0.2]] : [[1, 1, 1]]) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = bell ? 'sine' : 'triangle';
      o.frequency.value = f * mult;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(gain * amp, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + length * dur);
      o.connect(g).connect(out);
      o.start(t); o.stop(t + length * dur + 0.02);
    }
  }

  function jingle(out, t, gain, length = 0.09) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise; f.type = 'highpass'; f.frequency.value = 7500;
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    s.connect(f).connect(g).connect(out); s.start(t, Math.random() * 0.4, length + 0.02);
  }

  function loadSong(start) {
    const song = SONGS[songIndex++ % SONGS.length];
    const beat = 60 / song.bpm;
    let t = start;
    for (const token of song.notes.split(' ')) {
      const [n, len] = token.split(':');
      const at = t;
      queue.push([at, () => voice(music, freq(n), at, 0.2, 1.3)]);
      t += len * beat;
    }
    song.chords.split(' ').forEach((name, i) => {
      const [bass, ...upper] = CHORDS[name];
      for (let b = 0; b < song.per; b++) {
        const at = start + ((song.lead ?? 0) + i * song.per + b) * beat;
        const strong = song.per === 3 ? b === 0 : b % 2 === 0;
        queue.push([at, () => {
          if (strong) voice(music, freq(bass), at, 0.16, 0.5, false);
          else upper.forEach((u) => voice(music, freq(u), at, 0.05, 0.35, false));
          jingle(music, at, strong ? 0.02 : 0.045);
        }]);
      }
    });
    queue.sort((a, b) => a[0] - b[0]);
    queue.end = t + beat * 2;
  }

  function tick() {
    if (ctx.state !== 'running') return;
    if (!queue.length) loadSong(Math.max(ctx.currentTime + 0.15, queue.end ?? 0));
    while (queue.length && queue[0][0] < ctx.currentTime + 0.4) {
      const [at, play] = queue.shift();
      if (at > ctx.currentTime - 0.05) play();
    }
  }

  /** iPhones mute page sound in silent mode unless the page says it is playing music. */
  function playAsMusic() {
    if (navigator.audioSession) {
      try { navigator.audioSession.type = 'playback'; return; } catch {}
    }
    // Older iPhones: a silent looping audio file has the same effect.
    if (!/iPhone|iPad|iPod/.test(navigator.userAgent)) return;
    if (!silence) { silence = new Audio('/assets/silence.wav'); silence.loop = true; }
    silence.play().catch(() => {});
  }

  const ready = () => ctx && on && ctx.state === 'running';

  const api = {
    get on() { return on; },
    /** Must be called from a tap: browsers block sound until then. */
    start() {
      if (!on) return;
      playAsMusic();
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        ctx = new AC();
        music = ctx.createGain(); music.gain.value = 0.5;
        sfx = ctx.createGain(); sfx.gain.value = 0.8;
        const comp = ctx.createDynamicsCompressor();
        music.connect(comp); sfx.connect(comp); comp.connect(ctx.destination);
        noise = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate);
        const d = noise.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        timer = setInterval(tick, 100);
      }
      ctx.resume().catch(() => {});
    },
    toggle() {
      on = !on;
      if (on) api.start(); else { ctx?.suspend(); silence?.pause(); }
      return on;
    },
    tap(n) {
      if (!ready()) return;
      const t = ctx.currentTime;
      ['C5', 'E5', 'G5'].slice(0, n).forEach((x, i) => voice(sfx, freq(x), t + i * 0.07, 0.3, 0.7));
      voice(sfx, 150 + n * 40, t, 0.3, 0.14, false);
    },
    open() {
      if (!ready()) return;
      const t = ctx.currentTime;
      ['G4', 'C5', 'E5', 'G5', 'C6', 'E6', 'G6'].forEach((x, i) => voice(sfx, freq(x), t + i * 0.055, 0.26, 1.4));
      ['C4', 'E4', 'G4', 'C5'].forEach((x) => voice(sfx, freq(x), t + 0.45, 0.22, 2.2));
      jingle(sfx, t, 0.28, 0.5); jingle(sfx, t + 0.45, 0.22, 0.45);
    },
    count() { if (ready()) voice(sfx, 1100 + Math.random() * 500, ctx.currentTime, 0.09, 0.12); },
    done() {
      if (!ready()) return;
      const t = ctx.currentTime;
      ['E5', 'G5', 'C6'].forEach((x, i) => voice(sfx, freq(x), t + i * 0.1, 0.28, 1));
    },
  };
  document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) { ctx.suspend(); silence?.pause(); } else if (on) api.start(); });
  // Messenger and phone calls can pause the sound. The next tap brings it back.
  document.addEventListener('click', () => { if (ctx && on && ctx.state !== 'running') api.start(); });
  return api;
}
