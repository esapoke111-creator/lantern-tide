// Lantern Tide — one evening, twelve casts. Read the water: pick a spot and
// a bait for the hour, charge the cast, wait out the nibble taps for the real
// plunge, then fight the fish on a tension line — reel in the calm, give line
// on the surge. Every catch is counted, priced and logged before dark.
(function () {
  'use strict';

  const LT = window.LT;
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const HAND = { x: 292, y: 202 };
  const ROD_LEN = 196;
  const CASTS_PER_EVENING = 12;
  const START_MIN = 17 * 60 + 45;
  // Chapters: the chase that carries evenings. Land the chapter goal and the
  // next chapter opens at once — progress is chased, never timed out.
  const CHAPTERS = [
    { name: 'SUNSET SHALLOWS', goal: 3, label: 'land 3 fish',
      counts: function () { return true; } },
    { name: 'DUSK HUNTERS', goal: 2, label: 'land 2 rare fish (★★★+)',
      counts: function (c) { return c.sp.rarity >= 3; } },
    { name: 'LANTERN DEEP', goal: 2, label: 'land 2 night fish (★★★★+)',
      counts: function (c) { return c.sp.rarity >= 4; } },
    { name: 'THE OLD BRASS CARP', goal: 1, label: 'land the legend',
      counts: function (c) { return c.sp.id === 'carp'; } },
    { name: 'LEGEND OF THE LAKE', goal: 8, label: 'complete the logbook 8/8',
      counts: function () { return false; } },
  ];

  const G = {
    mode: 'title',
    t: 0,
    night: 0.08,
    clockMin: START_MIN,
    castsLeft: CASTS_PER_EVENING,
    coins: 30,
    dayWorth: 0,
    totalKg: 0,
    catches: [],
    logbook: {},
    rodTier: 0,
    lineTier: 0,
    baitId: 'worm',
    ownedBaits: { worm: true },
    spot: 'shallows',
    aimAngle: -0.72,
    power: 0,
    powerDir: 1,
    bobber: null,
    candidate: null,
    nibbleAt: [],
    nibblesDone: 0,
    biteTimer: 0,
    fight: null,
    lastCatch: null,
    leap: null,
    ambient: [],
    particles: [],
    ripples: [],
    message: '',
    messageT: 0,
    help: false,
    buttons: [],
    mouse: { x: 800, y: 200, down: false },
    actionHeld: false,
    reelClickT: 0,
    demo: null,
    chapter: 1,
    chapterProgress: 0,
    chapterBannerT: 0,
  };

  function chapter() { return CHAPTERS[Math.min(G.chapter, CHAPTERS.length) - 1]; }

  function chapterProgressNow() {
    if (G.chapter >= CHAPTERS.length) return Object.keys(G.logbook).length;
    return G.chapterProgress;
  }

  function advanceChapter(c) {
    const ch = chapter();
    if (G.chapter >= CHAPTERS.length) return;
    if (!ch.counts(c)) return;
    G.chapterProgress += 1;
    if (G.chapterProgress >= ch.goal) {
      G.chapter += 1;
      G.chapterProgress = 0;
      G.chapterBannerT = 4.2;
      say('CHAPTER ' + G.chapter + ' — ' + chapter().name + ': ' + chapter().label + '!', 4.2);
      LT.sfx.catchChime(5);
    }
  }

  function rod() { return LT.RODS[G.rodTier]; }
  function line() { return LT.LINES[G.lineTier]; }
  function bait() { return LT.BAITS.find(function (b) { return b.id === G.baitId; }); }
  function spotName() { return LT.SPOTS.find(function (s) { return s.id === G.spot; }).name; }

  function clockLabel() {
    const h = Math.floor(G.clockMin / 60);
    const m = G.clockMin % 60;
    return h + ':' + (m < 10 ? '0' : '') + m;
  }

  function say(msg, seconds) {
    G.message = msg;
    G.messageT = seconds || 2.6;
  }

  function makeCatch(sp, kg) {
    const coins = Math.max(3, Math.round(kg * sp.coinsPerKg));
    return { sp: sp, kg: kg, coins: coins, isNew: false };
  }

  function fishSizePx(sp, kg) {
    return Math.min(168, 52 + kg * 17 + sp.rarity * 4);
  }

  // ---- ambient fish: the spot's residents, visible in the cutaway water ----
  function spawnAmbient() {
    G.ambient = [];
    const pool = LT.SPECIES.filter(function (s) { return s.spots.indexOf(G.spot) >= 0; });
    for (let i = 0; i < 7; i++) {
      const sp = pool[i % pool.length];
      const depth = sp.depth[0] + Math.random() * (sp.depth[1] - sp.depth[0]);
      G.ambient.push({
        sp: sp,
        x: 440 + i * 108 + Math.random() * 44,
        y: LT.WATER_Y + 40 + depth * 300,
        size: 44 + Math.random() * 46 + sp.rarity * 5,
        dir: Math.random() < 0.5 ? 1 : -1,
        speed: 14 + Math.random() * 22,
        phase: Math.random() * 6.28,
        alpha: 0.82,
        homeY: 0,
      });
      G.ambient[i].homeY = G.ambient[i].y;
    }
  }

  function updateAmbient(dt) {
    for (const a of G.ambient) {
      a.x += a.dir * a.speed * dt;
      a.y = a.homeY + Math.sin(G.t * 0.9 + a.phase) * 9;
      if (a.x > 1240) a.dir = -1;
      if (a.x < 380) a.dir = 1;
    }
  }

  // ---- who bites: spot, hour, bait and cast depth all vote ----
  function pickFish(castX) {
    const depthFrac = Math.max(0, Math.min(1, (castX - 430) / 720));
    let total = 0;
    const weights = LT.SPECIES.map(function (sp) {
      if (sp.spots.indexOf(G.spot) < 0) return 0;
      const midDepth = (sp.depth[0] + sp.depth[1]) / 2;
      const depthFit = 1.25 - Math.abs(midDepth - (0.15 + depthFrac * 0.75));
      const w = Math.pow(1 / sp.rarity, 1.55) *
        LT.hourWeight(G.night, sp) *
        LT.baitWeight(G.baitId, sp) *
        Math.max(0.25, depthFit);
      total += w;
      return w;
    });
    let roll = Math.random() * total;
    for (let i = 0; i < LT.SPECIES.length; i++) {
      roll -= weights[i];
      if (roll <= 0) return LT.SPECIES[i];
    }
    return LT.SPECIES[0];
  }

  function rollKg(sp) {
    const f = Math.pow(Math.random(), 1.35);
    return sp.kg[0] + f * (sp.kg[1] - sp.kg[0]);
  }

  // ---- casting ----
  function rodTip() {
    let angle = G.aimAngle;
    if (G.mode === 'charge') angle = G.aimAngle - 0.35 - G.power * 0.002;
    if (G.mode === 'wait' || G.mode === 'bite') angle = -0.80;
    if (G.mode === 'fight' && G.fight) angle = -0.55 - G.fight.tension * 0.004;
    if (G.mode === 'title' || G.mode === 'ledger' || G.mode === 'catch' || G.mode === 'dayend') angle = -0.85;
    return {
      x: HAND.x + Math.cos(angle) * ROD_LEN,
      y: HAND.y + Math.sin(angle) * ROD_LEN,
      angle: angle,
    };
  }

  function startCharge() {
    if (G.mode !== 'aim') return;
    G.mode = 'charge';
    G.power = 0;
    G.powerDir = 1;
  }

  function releaseCast() {
    if (G.mode !== 'charge') return;
    const tip = rodTip();
    const speed = 330 + G.power * 6.4 + rod().castBonus;
    const angle = G.aimAngle;
    G.bobber = {
      x: tip.x, y: tip.y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      landed: false, dip: 0,
    };
    G.mode = 'fly';
    LT.sfx.cast();
  }

  function landBobber() {
    const b = G.bobber;
    b.landed = true;
    b.y = LT.WATER_Y;
    G.castsLeft -= 1;
    G.clockMin += 15;
    G.night = Math.min(1, 0.08 + (CASTS_PER_EVENING - G.castsLeft) / CASTS_PER_EVENING * 0.92);
    splash(b.x, LT.WATER_Y, 14);
    ripple(b.x, 46);
    LT.sfx.plop();
    const sp = pickFish(b.x);
    const taps = sp.taps[0] + Math.floor(Math.random() * (sp.taps[1] - sp.taps[0] + 1));
    G.candidate = { sp: sp, kg: rollKg(sp), taps: taps, x: b.x + 130, y: LT.WATER_Y + 120 };
    G.nibbleAt = [];
    let when = 1.1 + Math.random() * 1.4;
    for (let i = 0; i < taps; i++) {
      G.nibbleAt.push(when);
      when += 0.75 + Math.random() * 0.9;
    }
    G.biteAt = when + 0.4 + Math.random() * 0.8;
    G.waitT = 0;
    G.nibblesDone = 0;
    G.mode = 'wait';
    say('Something is down there… watch the bobber.', 2.2);
  }

  function splash(x, y, n) {
    for (let i = 0; i < n; i++) {
      G.particles.push({
        x: x + (Math.random() - 0.5) * 26,
        y: y,
        vx: (Math.random() - 0.5) * 150,
        vy: -70 - Math.random() * 150,
        life: 0.55 + Math.random() * 0.4,
        r: 1.6 + Math.random() * 2.6,
      });
    }
  }

  function ripple(x, maxR) {
    G.ripples.push({ x: x, r: 6, maxR: maxR || 60, a: 0.75 });
  }

  // ---- the bite: taps are lies, the plunge is the truth ----
  function pressAction() {
    LT.audioUnlock();
    if (G.mode === 'title') { G.mode = 'aim'; LT.sfx.dusk(); return; }
    if (G.mode === 'catch') { afterCatch(); return; }
    if (G.mode === 'dayend') { newEvening(); return; }
    if (G.mode === 'aim') { startCharge(); return; }
    if (G.mode === 'wait') {
      // Striking at a nibble scares it off. Reading the taps is the skill.
      LT.sfx.miss();
      splash(G.bobber.x, LT.WATER_Y, 10);
      say('Too soon — that was only a nibble tap. It\u2019s gone.', 2.8);
      endCast();
      return;
    }
    if (G.mode === 'bite') { hookFish(); return; }
  }

  function releaseAction() {
    if (G.mode === 'charge') releaseCast();
  }

  function hookFish() {
    const c = G.candidate;
    LT.sfx.hook();
    splash(G.bobber.x, LT.WATER_Y, 22);
    ripple(G.bobber.x, 90);
    const dist = Math.max(34, Math.min(96, (G.bobber.x - 330) / 8.6));
    G.fight = {
      sp: c.sp, kg: c.kg,
      distance: dist, startDistance: dist,
      tension: 22, stamina: 1,
      phase: 'calm', phaseT: 1.5 + Math.random(),
      x: G.bobber.x, y: LT.WATER_Y + 90, dir: 1,
    };
    G.mode = 'fight';
    say('HOOKED! ' + c.sp.name + ' — hold to reel, release on the surge!', 2.6);
  }

  function endCast() {
    G.bobber = null;
    G.candidate = null;
    G.fight = null;
    if (G.castsLeft <= 0) {
      G.mode = 'dayend';
    } else {
      G.mode = 'aim';
    }
  }

  function landFish() {
    const f = G.fight;
    const c = makeCatch(f.sp, f.kg);
    c.isNew = !G.logbook[f.sp.id];
    if (!G.logbook[f.sp.id] || f.kg > G.logbook[f.sp.id]) G.logbook[f.sp.id] = f.kg;
    G.catches.push(c);
    advanceChapter(c);
    G.coins += c.coins;
    G.dayWorth += c.coins;
    G.totalKg += c.kg;
    G.lastCatch = c;
    G.leap = { sp: f.sp, kg: f.kg, t: 0, x0: f.x, y0: f.y };
    G.mode = 'leap';
    LT.sfx.splash(true);
    LT.sfx.catchChime(f.sp.rarity);
    setTimeout(function () { LT.sfx.coin(); }, 420);
  }

  function afterCatch() {
    G.lastCatch = null;
    if (G.castsLeft <= 0) G.mode = 'dayend';
    else G.mode = 'aim';
  }

  function newEvening() {
    G.castsLeft = CASTS_PER_EVENING;
    G.clockMin = START_MIN;
    G.night = 0.08;
    G.dayWorth = 0;
    G.totalKg = 0;
    G.catches = [];
    G.lastCatch = null;
    G.mode = 'aim';
    spawnAmbient();
    say('A new evening. Twelve casts until the lantern goes out.', 3);
  }

  // ---- per-frame updates ----
  function update(dt) {
    G.t += dt;
    if (G.messageT > 0) G.messageT -= dt;
    updateAmbient(dt);
    for (const p of G.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 520 * dt;
      p.life -= dt;
    }
    G.particles = G.particles.filter(function (p) { return p.life > 0; });
    for (const r of G.ripples) {
      r.r += 55 * dt;
      r.a = Math.max(0, 0.75 * (1 - r.r / r.maxR));
    }
    G.ripples = G.ripples.filter(function (r) { return r.r < r.maxR; });

    if (G.mode === 'charge') {
      G.power += G.powerDir * dt * 95;
      if (G.power >= 100) { G.power = 100; G.powerDir = -1; }
      if (G.power <= 0) { G.power = 0; G.powerDir = 1; }
    }

    if (G.mode === 'fly' && G.bobber) {
      const b = G.bobber;
      b.vy += 640 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y >= LT.WATER_Y && b.vy > 0) {
        if (b.x > 1246) b.x = 1246;
        landBobber();
      }
    }

    if ((G.mode === 'wait' || G.mode === 'bite') && G.candidate && G.bobber) {
      const c = G.candidate;
      // The fish circles in under the bobber, closer with every tap.
      const approach = G.mode === 'bite' ? 0 : Math.min(1, G.waitT / G.biteAt);
      const targetX = G.bobber.x + (1 - approach) * 120;
      c.x += (targetX - c.x) * dt * 1.6;
      const depthY = LT.WATER_Y + 46 + ((c.sp.depth[0] + c.sp.depth[1]) / 2) * 210;
      c.y += ((G.mode === 'bite' ? LT.WATER_Y + 40 : depthY) - c.y) * dt * 1.8;
      G.bobber.dip = Math.max(0, (G.bobber.dip || 0) - dt * 26);
    }

    if (G.mode === 'wait') {
      G.waitT += dt;
      while (G.nibblesDone < G.nibbleAt.length && G.waitT >= G.nibbleAt[G.nibblesDone]) {
        G.nibblesDone += 1;
        G.bobber.dip = 9;
        ripple(G.bobber.x, 44);
        LT.sfx.nibble();
      }
      if (G.waitT >= G.biteAt) {
        G.mode = 'bite';
        G.biteTimer = rod().hookWindow;
        G.bobber.dip = 26;
        splash(G.bobber.x, LT.WATER_Y, 16);
        ripple(G.bobber.x, 84);
        LT.sfx.bite();
      }
    }

    if (G.mode === 'bite') {
      G.biteTimer -= dt;
      G.bobber.dip = 26 + Math.sin(G.t * 30) * 4;
      if (Math.random() < dt * 9) ripple(G.bobber.x, 70);
      if (G.biteTimer <= 0) {
        LT.sfx.miss();
        say('It spat the hook. The plunge was your moment.', 2.8);
        endCast();
      }
    }

    if (G.mode === 'fight' && G.fight && G.demo !== 'cover') updateFight(dt);

    if (G.mode === 'leap' && G.leap) {
      G.leap.t += dt / 0.95;
      if (G.leap.t >= 1) {
        G.leap = null;
        G.bobber = null;
        G.candidate = null;
        G.fight = null;
        G.mode = 'catch';
      }
    }
  }

  function updateFight(dt) {
    const f = G.fight;
    f.phaseT -= dt;
    if (f.phaseT <= 0) {
      if (f.phase === 'calm') {
        f.phase = 'telegraph';
        f.phaseT = 0.55;
        f.dir = Math.random() < 0.5 ? 1 : -1;
      } else if (f.phase === 'telegraph') {
        f.phase = 'surge';
        f.phaseT = 0.85 + Math.random() * 0.55;
        LT.sfx.surge();
        splash(f.x, LT.WATER_Y, 12);
      } else {
        f.phase = 'calm';
        f.phaseT = (1.5 + Math.random() * 1.3) * (1.35 - f.stamina * 0.4);
      }
    }

    const strength = f.sp.strength * (0.55 + f.stamina * 0.65) * (0.8 + f.kg / 14);
    if (G.actionHeld) {
      const pull = rod().reel * (f.phase === 'surge' ? 0.25 : 1);
      f.distance -= pull * dt;
      f.tension += (9 + strength * 17 + (f.phase === 'surge' ? 46 : f.phase === 'telegraph' ? 14 : 0)) * dt;
      f.stamina = Math.max(0.12, f.stamina - dt * 0.045);
      G.reelClickT -= dt;
      if (G.reelClickT <= 0) {
        LT.sfx.reelClick(f.tension);
        G.reelClickT = 0.09;
      }
    } else {
      f.tension -= 42 * dt;
      if (f.phase === 'surge') f.distance += strength * 6.5 * dt;
      else f.distance += strength * 1.1 * dt;
      f.stamina = Math.min(1, f.stamina + dt * 0.012);
    }
    f.tension = Math.max(0, f.tension);
    f.distance = Math.min(104, f.distance);

    // The fish rides the line: distance maps to a point in the cutaway.
    const fx = 345 + f.distance * 8.4;
    const fy = LT.WATER_Y + 34 + Math.min(190, f.distance * 1.7) +
      Math.sin(G.t * (f.phase === 'surge' ? 11 : 5)) * (f.phase === 'surge' ? 17 : 7);
    f.x += (fx - f.x) * Math.min(1, dt * 5);
    f.y += (fy - f.y) * Math.min(1, dt * 5);
    if (f.phase === 'surge' && Math.random() < dt * 7) {
      splash(f.x, LT.WATER_Y, 5);
      ripple(f.x, 56);
    }

    if (f.tension >= line().tensionCap) {
      LT.sfx.snap();
      splash(f.x, LT.WATER_Y, 26);
      say('SNAP! The ' + line().name.toLowerCase() + ' parted at ' + line().tensionCap + ' tension. Give line on the surge!', 3.4);
      endCast();
      return;
    }
    if (f.distance <= 5) landFish();
  }

  // ---- drawing ----
  function drawLineAndBobber(tip) {
    const b = G.bobber;
    if (!b) return;
    let endX = b.x;
    let endY = b.y;
    if (G.mode === 'fight' && G.fight) {
      endX = G.fight.x - fishSizePx(G.fight.sp, G.fight.kg) * 0.46;
      endY = G.fight.y + 4;
    }
    if (G.mode === 'leap' && G.leap) {
      const p = leapPos();
      endX = p.x; endY = p.y;
    }
    const tension = G.mode === 'fight' && G.fight ? G.fight.tension : 12;
    const sag = Math.max(0, 46 - tension * 0.55);
    const vib = tension > 55 ? Math.sin(G.t * 55) * (tension - 55) * 0.05 : 0;
    ctx.strokeStyle = tension > line().tensionCap - 16 ? 'rgba(255,120,90,0.95)' : 'rgba(240,248,255,0.85)';
    ctx.lineWidth = tension > 55 ? 2.4 : 1.7;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo((tip.x + endX) / 2, (tip.y + endY) / 2 + sag + vib, endX, endY);
    ctx.stroke();

    if (G.mode === 'fly' || G.mode === 'wait' || G.mode === 'bite') {
      const dip = b.landed ? (b.dip || 0) : 0;
      const bobY = b.y + (b.landed ? Math.sin(G.t * 2.6) * 2.5 + dip : 0);
      // Bait hanging under the bobber.
      ctx.strokeStyle = 'rgba(240,248,255,0.55)';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(b.x, bobY + 6); ctx.lineTo(b.x, bobY + 30); ctx.stroke();
      if (G.baitId === 'grub') {
        const g = ctx.createRadialGradient(b.x, bobY + 36, 1, b.x, bobY + 36, 26);
        g.addColorStop(0, 'rgba(170,255,150,0.9)');
        g.addColorStop(1, 'rgba(170,255,150,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(b.x, bobY + 36, 26, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#c8ffb0';
        ctx.beginPath(); ctx.ellipse(b.x, bobY + 36, 5, 8, 0.4, 0, Math.PI * 2); ctx.fill();
      } else if (G.baitId === 'spoon') {
        ctx.fillStyle = '#e8f2ff';
        ctx.save();
        ctx.translate(b.x, bobY + 36);
        ctx.rotate(Math.sin(G.t * 4) * 0.5);
        ctx.beginPath(); ctx.ellipse(0, 0, 6, 11, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      } else {
        ctx.strokeStyle = '#d98a7a';
        ctx.lineWidth = 3.4;
        ctx.beginPath();
        ctx.moveTo(b.x - 4, bobY + 30);
        ctx.quadraticCurveTo(b.x + 5, bobY + 36, b.x - 3, bobY + 43);
        ctx.stroke();
      }
      // The bobber itself: red over white, impossible to miss.
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(b.x, bobY, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e8433a';
      ctx.beginPath(); ctx.arc(b.x, bobY, 10, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#ffd35c';
      ctx.fillRect(b.x - 1.6, bobY - 19, 3.2, 10);
      ctx.strokeStyle = 'rgba(20,30,50,0.4)';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(b.x, bobY, 10, 0, Math.PI * 2); ctx.stroke();
    }
  }

  function leapPos() {
    const l = G.leap;
    const p = Math.min(1, l.t);
    const x = l.x0 + (150 - l.x0) * p;
    const y = l.y0 + (252 - l.y0) * p - Math.sin(p * Math.PI) * 190;
    return { x: x, y: y, p: p };
  }

  function drawHookedFish() {
    if ((G.mode === 'wait' || G.mode === 'bite') && G.candidate) {
      const c = G.candidate;
      LT.drawFish(ctx, c.sp, c.x, c.y, fishSizePx(c.sp, c.kg), -1, G.t, G.mode === 'bite' ? 0.7 : 0.12);
    }
    if (G.mode === 'fight' && G.fight) {
      const f = G.fight;
      const thrash = f.phase === 'surge' ? 1 : f.phase === 'telegraph' ? 0.55 : 0.25;
      LT.drawFish(ctx, f.sp, f.x, f.y, fishSizePx(f.sp, f.kg), -1, G.t, thrash);
      if (f.phase === 'telegraph') {
        LT.text(ctx, 'SURGE INCOMING — LET GO!', f.x, f.y - 74, 21, '#ffb35c', 'center', true);
      }
      if (f.phase === 'surge') {
        ctx.font = 'bold 34px Georgia, serif';
        const sw = ctx.measureText('SURGE! LET GO!').width + 36;
        LT.panel(ctx, f.x - sw / 2, f.y - 112, sw, 46, 'rgba(120,32,24,0.92)');
        LT.text(ctx, 'SURGE! LET GO!', f.x, f.y - 79, 30, '#ffe2a0', 'center', true);
      }
    }
    if (G.mode === 'leap' && G.leap) {
      const p = leapPos();
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(-0.7 + p.p * 1.5);
      LT.drawFish(ctx, G.leap.sp, 0, 0, fishSizePx(G.leap.sp, G.leap.kg), -1, G.t, 0.8);
      ctx.restore();
      if (Math.random() < 0.6) splash(p.x, LT.WATER_Y, 2);
    }
  }

  function drawParticles() {
    ctx.fillStyle = 'rgba(220,245,255,0.9)';
    for (const p of G.particles) {
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    }
    for (const r of G.ripples) {
      ctx.strokeStyle = 'rgba(220,245,255,' + r.a.toFixed(3) + ')';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(r.x, LT.WATER_Y + 3, r.r, r.r * 0.20, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawHud() {
    LT.panel(ctx, 18, 14, 1244, 56);
    LT.text(ctx, 'LANTERN TIDE', 40, 52, 25, '#ffd98a', 'left', true);
    LT.text(ctx, clockLabel() + (G.night > 0.72 ? '  · night' : G.night > 0.4 ? '  · dusk deepens' : '  · sunset'),
      268, 51, 19, '#cfe8ff', 'left', true);
    // Casts left as little bobbers.
    LT.text(ctx, 'CASTS', 452, 38, 13, '#9fb8d8', 'left', true);
    for (let i = 0; i < CASTS_PER_EVENING; i++) {
      const cx = 452 + i * 17;
      ctx.fillStyle = i < G.castsLeft ? '#e8433a' : 'rgba(120,140,175,0.35)';
      ctx.beginPath(); ctx.arc(cx + 6, 54, 6, Math.PI, 0); ctx.fill();
      ctx.fillStyle = i < G.castsLeft ? '#ffffff' : 'rgba(120,140,175,0.25)';
      ctx.beginPath(); ctx.arc(cx + 6, 54, 6, 0, Math.PI); ctx.fill();
    }
    LT.text(ctx, 'BUCKET ' + G.catches.length + ' fish · ' + G.totalKg.toFixed(1) + ' kg · worth ' + G.dayWorth + 'c',
      690, 51, 19, '#ffffff', 'left', true);
    LT.coinPill(ctx, 1096, 22, G.coins);
    // Chapter chip: the goal being chased, readable at thumbnail size.
    if (G.mode === 'ledger' || G.mode === 'catch' || G.mode === 'dayend') return;
    const ch = chapter();
    const chip = 'CHAPTER ' + G.chapter + ' · ' + ch.name + '  ' +
      Math.min(chapterProgressNow(), ch.goal) + '/' + ch.goal;
    ctx.font = 'bold 19px Georgia, serif';
    const cw = ctx.measureText(chip).width + 40;
    LT.panel(ctx, 18, 556, cw, 40, 'rgba(64,44,16,0.92)');
    LT.text(ctx, chip, 18 + cw / 2, 583, 19, '#ffd98a', 'center', true);
  }

  function drawPrompt() {
    let prompt = '';
    if (G.mode === 'aim') prompt = 'Aim with mouse / ←→ · HOLD SPACE to charge the cast · 1/2/3 spot · Q bait · L ledger';
    if (G.mode === 'charge') prompt = 'Release to cast! Farther casts reach deeper fish.';
    if (G.mode === 'wait') prompt = 'Nibble taps are lies… wait for the bobber to PLUNGE.';
    if (G.mode === 'bite') prompt = 'NOW! SPACE / click to hook!';
    if (G.mode === 'fight') prompt = G.actionHeld ? 'Reeling… watch the tension needle!' : 'HOLD SPACE / mouse to reel — release when it surges!';
    if (G.mode === 'fight' && G.messageT > 0) prompt = '';
    if (!prompt) return;
    ctx.font = 'bold 20px Georgia, serif';
    const w = ctx.measureText(prompt).width + 44;
    LT.panel(ctx, (LT.W - w) / 2, 84, w, 42, G.mode === 'bite' ? 'rgba(120,32,24,0.92)' : 'rgba(13,22,44,0.88)');
    LT.text(ctx, prompt, LT.W / 2, 112, 20, G.mode === 'bite' ? '#ffe2a0' : '#f5ecd7', 'center', true);
  }

  function drawBottomBar() {
    if (G.mode !== 'aim' && G.mode !== 'charge' && G.mode !== 'title') return;
    // Spot cards.
    LT.SPOTS.forEach(function (s, i) {
      const x = 356 + i * 216;
      const y = 636;
      const active = G.spot === s.id;
      ctx.fillStyle = active ? 'rgba(64,92,52,0.92)' : 'rgba(13,22,44,0.88)';
      ctx.strokeStyle = active ? '#9fe08a' : 'rgba(160,190,230,0.5)';
      ctx.lineWidth = active ? 2.6 : 1.6;
      ctx.beginPath(); ctx.roundRect(x, y, 204, 66, 12); ctx.fill(); ctx.stroke();
      LT.text(ctx, s.key + '  ' + s.name, x + 14, y + 27, 17, '#ffffff', 'left', true);
      LT.text(ctx, s.depthLabel, x + 14, y + 50, 13, active ? '#b8f09a' : '#9fb8d8', 'left', true);
      G.buttons.push({ x: x, y: y, w: 204, h: 66, action: 'spot', id: s.id });
    });
    // Bait + ledger buttons.
    const bx = 1016;
    ctx.fillStyle = 'rgba(13,22,44,0.88)';
    ctx.strokeStyle = 'rgba(255,205,120,0.65)';
    ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.roundRect(bx, 636, 246, 66, 12); ctx.fill(); ctx.stroke();
    LT.text(ctx, 'BAIT: ' + bait().name, bx + 14, 663, 17, '#ffe9b0', 'left', true);
    LT.text(ctx, rod().name + ' · ' + line().name, bx + 14, 688, 13.5, '#9fb8d8', 'left');
    G.buttons.push({ x: bx, y: 636, w: 246, h: 66, action: 'bait' });
    ctx.beginPath(); ctx.roundRect(18, 636, 150, 66, 12); ctx.fill(); ctx.stroke();
    LT.text(ctx, 'LEDGER', 93, 663, 18, '#ffd98a', 'center', true);
    LT.text(ctx, 'log · shop (L)', 93, 688, 13.5, '#9fb8d8', 'center');
    G.buttons.push({ x: 18, y: 636, w: 150, h: 66, action: 'ledger' });
    LT.text(ctx, spotName(), 264, 663, 16, '#cfe8ff', 'center', true);
    LT.text(ctx, 'fishing here', 264, 688, 13, '#9fb8d8', 'center');
  }

  function drawMeters() {
    if (G.mode === 'charge') {
      const x = 356;
      const y = 596;
      LT.panel(ctx, x, y, 420, 34);
      const grad = ctx.createLinearGradient(x, 0, x + 420, 0);
      grad.addColorStop(0, '#7fd08a');
      grad.addColorStop(0.65, '#ffd35c');
      grad.addColorStop(1, '#ff7a59');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(x + 5, y + 5, 410 * G.power / 100, 24, 8);
      ctx.fill();
      LT.text(ctx, 'CAST POWER ' + Math.round(G.power), x + 210, y + 24, 17, '#16202e', 'center', true);
    }
    if (G.mode === 'wait' || G.mode === 'bite') {
      // Nibble dots: taps seen so far, then the plunge.
      const cx = LT.W / 2;
      LT.panel(ctx, cx - 190, 636, 380, 62);
      LT.text(ctx, G.mode === 'bite' ? 'THE PLUNGE!' : 'nibble taps', cx, 660, 16,
        G.mode === 'bite' ? '#ff9a7a' : '#9fb8d8', 'center', true);
      const total = Math.max(1, G.candidate ? G.candidate.taps : 1);
      for (let i = 0; i < total; i++) {
        ctx.fillStyle = i < G.nibblesDone ? '#ffd35c' : 'rgba(140,165,200,0.4)';
        ctx.beginPath();
        ctx.arc(cx - (total - 1) * 17 + i * 34, 682, 9, 0, Math.PI * 2);
        ctx.fill();
      }
      if (G.mode === 'bite' && G.bobber) {
        const bx = G.bobber.x;
        const by = LT.WATER_Y - 74 + Math.sin(G.t * 10) * 5;
        ctx.fillStyle = '#e8433a';
        ctx.beginPath(); ctx.arc(bx, by, 27, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.stroke();
        LT.text(ctx, '!', bx, by + 13, 38, '#ffffff', 'center', true);
        // Hook-window ring draining.
        ctx.strokeStyle = '#ffd35c';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(bx, by, 36, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, G.biteTimer / rod().hookWindow));
        ctx.stroke();
      }
    }
    if (G.mode === 'fight' && G.fight) {
      const f = G.fight;
      const x = 290;
      const y = 612;
      const w = 700;
      LT.panel(ctx, x, y, w, 94);
      LT.text(ctx, f.sp.name + '  ·  ' + f.kg.toFixed(1) + ' kg', x + 22, y + 30, 20, '#ffffff', 'left', true);
      LT.text(ctx, 'distance ' + Math.max(0, f.distance).toFixed(0) + ' m', x + w - 22, y + 30, 18, '#cfe8ff', 'right', true);
      // Tension bar with the line's snap point marked.
      const bx = x + 22;
      const bw = w - 44;
      const by = y + 44;
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.beginPath(); ctx.roundRect(bx, by, bw, 20, 9); ctx.fill();
      const cap = line().tensionCap;
      const frac = Math.min(1, f.tension / 100);
      const grad = ctx.createLinearGradient(bx, 0, bx + bw, 0);
      grad.addColorStop(0, '#7fd08a');
      grad.addColorStop(Math.max(0.1, (cap - 22) / 100), '#ffd35c');
      grad.addColorStop(Math.min(1, cap / 100), '#ff5a3a');
      ctx.fillStyle = grad;
      if (frac > 0.01) {
        ctx.beginPath(); ctx.roundRect(bx, by, bw * frac, 20, 9); ctx.fill();
      }
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.4;
      const capX = bx + bw * cap / 100;
      ctx.beginPath(); ctx.moveTo(capX, by - 5); ctx.lineTo(capX, by + 25); ctx.stroke();
      LT.text(ctx, 'SNAP ' + cap, capX, by + 38, 13, '#ff9a7a', 'center', true);
      LT.text(ctx, 'TENSION ' + Math.round(f.tension), x + w / 2, y + 30, 18,
        f.tension > cap - 22 ? '#ff9a7a' : '#ffe9b0', 'center', true);
    }
  }

  function drawTrajectory(tip) {
    if (G.mode !== 'aim' && G.mode !== 'charge') return;
    const power = G.mode === 'charge' ? G.power : 55;
    const speed = 330 + power * 6.4 + rod().castBonus;
    let x = tip.x;
    let y = tip.y;
    let vx = Math.cos(G.aimAngle) * speed;
    let vy = Math.sin(G.aimAngle) * speed;
    ctx.fillStyle = 'rgba(255,233,176,0.75)';
    for (let i = 0; i < 26; i++) {
      const dt = 0.085;
      vy += 640 * dt;
      x += vx * dt;
      y += vy * dt;
      if (y > LT.WATER_Y) {
        ctx.strokeStyle = 'rgba(255,233,176,0.9)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(x, LT.WATER_Y + 3, 30, 7, 0, 0, Math.PI * 2);
        ctx.stroke();
        LT.text(ctx, x > 980 ? 'DEEP' : x > 700 ? 'MID' : 'SHALLOW', x, LT.WATER_Y - 16, 14, '#ffe9b0', 'center', true);
        break;
      }
      if (i % 2 === 0) {
        ctx.beginPath(); ctx.arc(x, y, 3.2, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  function drawTitle() {
    ctx.fillStyle = 'rgba(5,10,26,0.38)';
    ctx.fillRect(0, 0, LT.W, LT.H);
    LT.text(ctx, 'LANTERN TIDE', LT.W / 2, 196, 84, '#ffd98a', 'center', true);
    LT.text(ctx, 'one evening · twelve casts · eight fish worth logging', LT.W / 2, 240, 24, '#f5ecd7', 'center', true);
    LT.panel(ctx, 340, 272, 600, 228);
    const lines = [
      'Pick a spot and bait for the hour (1/2/3, Q).',
      'Hold SPACE to charge, release to cast — far casts reach deep fish.',
      'Nibble taps are lies. Strike only when the bobber PLUNGES.',
      'Hold to reel in the calm; LET GO when it surges, or the line snaps.',
      'Sell the evening in the ledger (L): better rods, lines and baits.',
      'Clear 5 chapters, from Sunset Shallows to the Old Brass Carp.',
    ];
    lines.forEach(function (s, i) {
      LT.text(ctx, s, LT.W / 2, 312 + i * 32, 18.5, '#e8f0fc', 'center');
    });
    // The eight residents swim past under the title.
    LT.SPECIES.forEach(function (sp, i) {
      LT.drawFish(ctx, sp, 196 + i * 128, 548 + Math.sin(G.t * 2 + i) * 8, 92, 1, G.t + i, 0.15);
    });
    const blink = 0.65 + 0.35 * Math.sin(G.t * 4);
    ctx.globalAlpha = blink;
    LT.text(ctx, 'SPACE / click — start fishing', LT.W / 2, 640, 24, '#ffe9b0', 'center', true);
    ctx.globalAlpha = 1;
  }

  function drawHelp() {
    if (!G.help) return;
    LT.panel(ctx, 390, 150, 500, 360);
    LT.text(ctx, 'HOW TO FISH', LT.W / 2, 196, 26, '#ffd98a', 'center', true);
    const rows = [
      ['Mouse / ← →', 'aim the cast'],
      ['Hold SPACE', 'charge power, release to cast'],
      ['1 · 2 · 3', 'Reed Shallows / Sunken Arch / Lantern Deep'],
      ['Q', 'cycle owned bait'],
      ['SPACE on plunge', 'hook the fish'],
      ['Hold / release', 'reel in calm, give line on surge'],
      ['L', 'ledger, logbook & gear shop'],
      ['M', 'mute'],
    ];
    rows.forEach(function (r, i) {
      LT.text(ctx, r[0], 440, 238 + i * 33, 17, '#ffd35c', 'left', true);
      LT.text(ctx, r[1], 640, 238 + i * 33, 17, '#e8f0fc', 'left');
    });
  }

  function draw() {
    G.buttons = [];
    const tip = rodTip();
    const lean = G.mode === 'fight' && G.fight ? G.fight.tension / 130 : G.mode === 'charge' ? -G.power / 320 : 0;
    LT.drawWorld(ctx, {
      t: G.t,
      night: G.night,
      spot: G.spot,
      ambient: G.ambient,
      hand: HAND,
      rodTip: tip,
      rodTier: G.rodTier,
      rodBend: G.mode === 'fight' && G.fight ? G.fight.tension / 100 : G.mode === 'charge' ? G.power / 160 : 0.12,
      lean: lean,
      bucketCount: G.catches.length,
    });
    drawTrajectory(tip);
    drawHookedFish();
    drawLineAndBobber(tip);
    drawParticles();
    drawHud();
    drawPrompt();
    drawBottomBar();
    drawMeters();
    if (G.messageT > 0 && G.message) {
      ctx.font = 'bold 25px Georgia, serif';
      const w = ctx.measureText(G.message).width + 52;
      const my = G.mode === 'fight' ? 88 : 136;
      LT.panel(ctx, (LT.W - w) / 2, my, w, 52, 'rgba(64,44,16,0.94)');
      LT.text(ctx, G.message, LT.W / 2, my + 35, 25, '#ffe9b0', 'center', true);
    }
    if (G.mode === 'title') drawTitle();
    if (G.mode === 'catch') LT.drawCatchCard(ctx, G, G.t);
    if (G.mode === 'ledger') LT.drawLedger(ctx, G, G.t, G.buttons);
    if (G.mode === 'dayend') LT.drawDayEnd(ctx, G, G.t);
    drawHelp();
  }

  // ---- shop & buttons ----
  function handleButton(btn) {
    LT.audioUnlock();
    if (btn.action === 'spot') {
      if (G.mode === 'aim' || G.mode === 'title') {
        G.spot = btn.id;
        spawnAmbient();
        LT.sfx.ui();
        say(spotName() + ' — ' + LT.SPOTS.find(function (s) { return s.id === btn.id; }).blurb, 3.2);
      }
    } else if (btn.action === 'bait') {
      cycleBait();
    } else if (btn.action === 'ledger') {
      if (G.mode === 'aim' || G.mode === 'title') {
        G.prevMode = G.mode;
        G.mode = 'ledger';
        LT.sfx.ui();
      }
    } else if (btn.action === 'shop') {
      buyOrEquip(btn.kind, btn.index);
    }
  }

  function cycleBait() {
    const owned = LT.BAITS.filter(function (b) { return G.ownedBaits[b.id]; });
    const idx = owned.findIndex(function (b) { return b.id === G.baitId; });
    G.baitId = owned[(idx + 1) % owned.length].id;
    LT.sfx.ui();
    say('Bait: ' + bait().name + ' — ' + bait().blurb, 2.8);
  }

  function buyOrEquip(kind, index) {
    if (kind === 'rod') {
      if (index <= G.rodTier) { say(LT.RODS[index].name + ' already yours — the best rod stays rigged.', 2.2); return; }
      if (index !== G.rodTier + 1) { LT.sfx.deny(); say('Buy the ' + LT.RODS[G.rodTier + 1].name + ' first.', 2.2); return; }
      if (G.coins < LT.RODS[index].price) { LT.sfx.deny(); say('Not enough coins for the ' + LT.RODS[index].name + '.', 2.2); return; }
      G.coins -= LT.RODS[index].price;
      G.rodTier = index;
    } else if (kind === 'line') {
      if (index <= G.lineTier) { say(LT.LINES[index].name + ' already spooled.', 2.2); return; }
      if (index !== G.lineTier + 1) { LT.sfx.deny(); say('Buy the ' + LT.LINES[G.lineTier + 1].name + ' first.', 2.2); return; }
      if (G.coins < LT.LINES[index].price) { LT.sfx.deny(); say('Not enough coins for the ' + LT.LINES[index].name + '.', 2.2); return; }
      G.coins -= LT.LINES[index].price;
      G.lineTier = index;
    } else {
      const item = LT.BAITS[index];
      if (G.ownedBaits[item.id]) {
        G.baitId = item.id;
        LT.sfx.ui();
        say('Bait: ' + item.name + ' — ' + item.blurb, 2.6);
        return;
      }
      if (G.coins < item.price) { LT.sfx.deny(); say('Not enough coins for ' + item.name + '.', 2.2); return; }
      G.coins -= item.price;
      G.ownedBaits[item.id] = true;
      G.baitId = item.id;
    }
    LT.sfx.buy();
    say('Bought! Gear changes the next cast.', 2.4);
  }

  // ---- input ----
  function canvasPos(ev) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (ev.clientX - rect.left) * LT.W / rect.width,
      y: (ev.clientY - rect.top) * LT.H / rect.height,
    };
  }

  canvas.addEventListener('mousemove', function (ev) {
    const p = canvasPos(ev);
    G.mouse.x = p.x;
    G.mouse.y = p.y;
    if (G.mode === 'aim') {
      const ang = Math.atan2(p.y - HAND.y, p.x - HAND.x);
      G.aimAngle = Math.max(-1.25, Math.min(-0.18, ang));
    }
  });

  canvas.addEventListener('mousedown', function (ev) {
    const p = canvasPos(ev);
    G.mouse.down = true;
    for (const btn of G.buttons) {
      if (p.x >= btn.x && p.x <= btn.x + btn.w && p.y >= btn.y && p.y <= btn.y + btn.h) {
        handleButton(btn);
        return;
      }
    }
    G.actionHeld = true;
    pressAction();
  });

  window.addEventListener('mouseup', function () {
    G.mouse.down = false;
    if (G.actionHeld) {
      G.actionHeld = false;
      releaseAction();
    }
  });

  window.addEventListener('keydown', function (ev) {
    if (ev.code === 'Space' || ev.code.indexOf('Arrow') === 0) ev.preventDefault();
    if (ev.repeat) return;
    if (ev.code === 'Space' || ev.code === 'Enter') {
      G.actionHeld = true;
      pressAction();
    } else if (ev.code === 'ArrowLeft') {
      G.aimAngle = Math.max(-1.25, G.aimAngle - 0.06);
    } else if (ev.code === 'ArrowRight') {
      G.aimAngle = Math.min(-0.18, G.aimAngle + 0.06);
    } else if (ev.key === '1' || ev.key === '2' || ev.key === '3') {
      handleButton({ action: 'spot', id: LT.SPOTS[Number(ev.key) - 1].id });
    } else if (ev.key === 'q' || ev.key === 'Q') {
      if (G.mode === 'aim') cycleBait();
    } else if (ev.key === 'l' || ev.key === 'L') {
      if (G.mode === 'ledger') G.mode = G.prevMode || 'aim';
      else handleButton({ action: 'ledger' });
    } else if (ev.key === 'Escape') {
      if (G.mode === 'ledger') G.mode = G.prevMode || 'aim';
      G.help = false;
    } else if (ev.key === 'h' || ev.key === 'H') {
      G.help = !G.help;
    } else if (ev.key === 'm' || ev.key === 'M') {
      say(LT.toggleMute() ? 'Sound off.' : 'Sound on.', 1.6);
    }
  });

  window.addEventListener('keyup', function (ev) {
    if (ev.code === 'Space' || ev.code === 'Enter') {
      G.actionHeld = false;
      releaseAction();
    }
  });

  // ---- demo states: real renders for screenshots, seeded like a good evening ----
  function presetEvening() {
    const rows = [
      ['perch', 0.9], ['trout', 1.8], ['minnow', 0.3], ['pike', 2.4],
      ['eel', 1.6], ['koi', 2.9], ['catfish', 3.8],
    ];
    G.catches = rows.map(function (r) { return makeCatch(LT.speciesById[r[0]], r[1]); });
    G.dayWorth = G.catches.reduce(function (a, c) { return a + c.coins; }, 0);
    G.totalKg = G.catches.reduce(function (a, c) { return a + c.kg; }, 0);
    G.logbook = { perch: 0.9, trout: 1.8, minnow: 0.3, pike: 2.4, eel: 1.6, koi: 2.9, catfish: 3.8 };
    // Coins in hand: starting purse + day worth − gear already bought.
    G.coins = 30 + G.dayWorth - 200;
    G.rodTier = 1;
    G.lineTier = 1;
  }

  function applyDemo(name) {
    G.demo = name;
    presetEvening();
    if (name === 'cover') {
      G.spot = 'deep';
      G.baitId = 'spoon';
      G.ownedBaits = { worm: true, grub: true, spoon: true };
      G.night = 0.86;
      G.clockMin = 20 * 60 + 15;
      G.castsLeft = 4;
      spawnAmbient();
      const carp = LT.speciesById.carp;
      G.bobber = { x: 812, y: LT.WATER_Y, landed: true, dip: 14 };
      G.chapter = 4;
      G.chapterProgress = 0;
      G.fight = {
        sp: carp, kg: 7.6, distance: 34, startDistance: 82,
        tension: 76, stamina: 0.55, phase: 'surge', phaseT: 99,
        x: 812, y: LT.WATER_Y + 74, dir: 1,
      };
      G.mode = 'fight';
      say('THE OLD BRASS CARP — 7.6 kg LEGEND ON THE LINE!', 99);
      splash(812, LT.WATER_Y, 26);
      ripple(812, 96);
      ripple(740, 60);
    } else if (name === 'bite') {
      G.chapter = 3;
      G.chapterProgress = 1;
      G.spot = 'deep';
      G.baitId = 'grub';
      G.ownedBaits = { worm: true, grub: true };
      G.night = 0.62;
      G.clockMin = 19 * 60 + 30;
      G.castsLeft = 7;
      G.catches = G.catches.slice(0, 4);
      G.dayWorth = G.catches.reduce(function (a, c) { return a + c.coins; }, 0);
      G.totalKg = G.catches.reduce(function (a, c) { return a + c.kg; }, 0);
      G.coins = 30 + G.dayWorth - 150;
      spawnAmbient();
      const koi = LT.speciesById.koi;
      G.bobber = { x: 752, y: LT.WATER_Y, landed: true, dip: 26 };
      G.candidate = { sp: koi, kg: 3.1, taps: 2, x: 752, y: LT.WATER_Y + 42 };
      G.nibblesDone = 2;
      G.biteTimer = 0.72;
      G.mode = 'bite';
      splash(752, LT.WATER_Y, 18);
      ripple(752, 88);
    } else if (name === 'catch') {
      G.chapter = 2;
      G.chapterProgress = 1;
      G.spot = 'shallows';
      G.night = 0.34;
      G.clockMin = 18 * 60 + 45;
      G.castsLeft = 8;
      G.catches = G.catches.slice(0, 4);
      const trout = makeCatch(LT.speciesById.trout, 2.4);
      trout.isNew = true;
      G.catches.push(trout);
      G.dayWorth = G.catches.reduce(function (a, c) { return a + c.coins; }, 0);
      G.totalKg = G.catches.reduce(function (a, c) { return a + c.kg; }, 0);
      G.coins = 30 + G.dayWorth - 110;
      G.logbook = { perch: 0.9, minnow: 0.3, trout: 2.4 };
      G.lastCatch = trout;
      spawnAmbient();
      G.mode = 'catch';
    } else if (name === 'ledger') {
      G.chapter = 3;
      G.chapterProgress = 1;
      G.spot = 'arch';
      G.baitId = 'grub';
      G.ownedBaits = { worm: true, grub: true };
      G.night = 0.7;
      G.clockMin = 19 * 60 + 45;
      G.castsLeft = 5;
      G.coins = 30 + G.dayWorth - 150;
      spawnAmbient();
      G.prevMode = 'aim';
      G.mode = 'ledger';
    }
  }

  const hash = (window.location.hash || '').replace('#', '');
  if (['cover', 'bite', 'catch', 'ledger'].indexOf(hash) >= 0) {
    applyDemo(hash);
  } else {
    spawnAmbient();
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!G.demo || G.mode !== 'bite') update(dt);
    else { G.t += dt; updateAmbient(dt); }
    draw();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // Exposed for playtests: the whole evening in one object.
  window.LT.game = G;
  window.LT.pressAction = pressAction;
})();
