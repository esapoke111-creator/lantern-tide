// Lantern Tide — the lake itself: sunset sliding into night, three fishing
// spots with their own underwater furniture, the dock, the angler and the rod.
// Everything is drawn from code; the mood carries the evening clock.
(function () {
  'use strict';

  const W = 1280;
  const H = 720;
  const WATER_Y = 312;

  function hexRgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function mix(a, b, f) {
    const ca = hexRgb(a);
    const cb = hexRgb(b);
    const r = Math.round(ca[0] + (cb[0] - ca[0]) * f);
    const g = Math.round(ca[1] + (cb[1] - ca[1]) * f);
    const bl = Math.round(ca[2] + (cb[2] - ca[2]) * f);
    return 'rgb(' + r + ',' + g + ',' + bl + ')';
  }

  // Deterministic pseudo-random from a seed, so scenery never flickers.
  function seeded(seed) {
    let s = seed >>> 0;
    return function () {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  const STARS = [];
  {
    const rnd = seeded(20261213);
    for (let i = 0; i < 150; i++) {
      STARS.push({ x: rnd() * W, y: rnd() * 250, r: 0.6 + rnd() * 1.6, tw: rnd() * 6.28 });
    }
  }
  const FIREFLIES = [];
  {
    const rnd = seeded(777);
    for (let i = 0; i < 26; i++) {
      FIREFLIES.push({ x: 60 + rnd() * 1160, y: 210 + rnd() * 150, ph: rnd() * 6.28, sp: 0.3 + rnd() * 0.7 });
    }
  }

  function drawSky(ctx, night, t) {
    const grad = ctx.createLinearGradient(0, 0, 0, WATER_Y);
    grad.addColorStop(0, mix('#3a4a8c', '#0b1030', night));
    grad.addColorStop(0.45, mix('#c65d7b', '#1c2450', night));
    grad.addColorStop(0.78, mix('#f59e5c', '#3a3568', night));
    grad.addColorStop(1, mix('#ffd98a', '#5a4a7a', night));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, WATER_Y + 2);

    // Stars fade in as the evening deepens.
    if (night > 0.15) {
      for (const s of STARS) {
        const a = (night - 0.15) * (0.55 + 0.45 * Math.sin(t * 2 + s.tw));
        ctx.fillStyle = 'rgba(255,250,230,' + Math.max(0, a).toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
      }
    }

    // The sun sinks behind the far ridge; the moon takes its place.
    const sunX = 930;
    const sunY = 205 + night * 150;
    if (night < 0.92) {
      const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 150);
      glow.addColorStop(0, 'rgba(255,214,140,' + (0.85 * (1 - night)).toFixed(3) + ')');
      glow.addColorStop(1, 'rgba(255,160,90,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(sunX - 160, sunY - 160, 320, 320);
      ctx.fillStyle = mix('#ffe9b0', '#f59e5c', night);
      ctx.beginPath(); ctx.arc(sunX, sunY, 34, 0, Math.PI * 2); ctx.fill();
    }
    if (night > 0.35) {
      const mx = 1086;
      const my = 122 - (night - 0.35) * 26;
      const mg = ctx.createRadialGradient(mx, my, 4, mx, my, 90);
      mg.addColorStop(0, 'rgba(220,232,255,' + (0.5 * night).toFixed(3) + ')');
      mg.addColorStop(1, 'rgba(220,232,255,0)');
      ctx.fillStyle = mg;
      ctx.fillRect(mx - 95, my - 95, 190, 190);
      ctx.fillStyle = '#eef3ff';
      ctx.beginPath(); ctx.arc(mx, my, 25, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = mix('#c65d7b', '#141b42', night);
      ctx.beginPath(); ctx.arc(mx + 11, my - 6, 21, 0, Math.PI * 2); ctx.fill();
    }

    // Two ridges of hills and a pine shoreline.
    ridge(ctx, 252, 46, 11, mix('#5a4a7d', '#131a3d', night));
    ridge(ctx, 282, 30, 29, mix('#3d3560', '#0d1330', night));
    ctx.fillStyle = mix('#2c2a4d', '#0a0f28', night);
    const rnd = seeded(4242);
    for (let x = 330; x < W; x += 16 + rnd() * 22) {
      const ph = 26 + rnd() * 34;
      pine(ctx, x, WATER_Y + 2, ph);
    }
  }

  function ridge(ctx, baseY, amp, seed, color) {
    const rnd = seeded(seed);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, WATER_Y + 2);
    let x = 0;
    ctx.lineTo(0, baseY);
    while (x < W) {
      const nx = x + 90 + rnd() * 130;
      const ny = baseY - rnd() * amp;
      ctx.quadraticCurveTo(x + (nx - x) / 2, ny - amp * 0.35, nx, ny);
      x = nx;
    }
    ctx.lineTo(W, WATER_Y + 2);
    ctx.closePath();
    ctx.fill();
  }

  function pine(ctx, x, baseY, h) {
    ctx.beginPath();
    ctx.moveTo(x, baseY - h);
    ctx.lineTo(x - h * 0.22, baseY - h * 0.45);
    ctx.lineTo(x - h * 0.10, baseY - h * 0.45);
    ctx.lineTo(x - h * 0.28, baseY);
    ctx.lineTo(x + h * 0.28, baseY);
    ctx.lineTo(x + h * 0.10, baseY - h * 0.45);
    ctx.lineTo(x + h * 0.22, baseY - h * 0.45);
    ctx.closePath();
    ctx.fill();
  }

  function drawWater(ctx, night, t, spot) {
    const grad = ctx.createLinearGradient(0, WATER_Y, 0, H);
    grad.addColorStop(0, mix('#2e7d9b', '#173a63', night));
    grad.addColorStop(0.35, mix('#1d5f83', '#10294d', night));
    grad.addColorStop(1, mix('#0d3358', '#071a36', night));
    ctx.fillStyle = grad;
    ctx.fillRect(0, WATER_Y, W, H - WATER_Y);

    // Sun/moon glitter path on the surface.
    const gx = night > 0.55 ? 1090 : 930;
    ctx.save();
    ctx.globalAlpha = 0.42;
    const glitter = seeded(31337);
    for (let i = 0; i < 30; i++) {
      const yy = WATER_Y + 8 + i * 8;
      const spread = 30 + i * 6;
      ctx.strokeStyle = night > 0.55 ? 'rgba(210,228,255,0.55)' : 'rgba(255,205,130,0.6)';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      for (let d = 0; d < 3; d++) {
        const dx = gx + (glitter() * 2 - 1) * spread + Math.sin(t * 2.2 + i * 1.7 + d * 2.1) * 10;
        const len = 14 + glitter() * 30;
        ctx.beginPath();
        ctx.moveTo(dx - len / 2, yy);
        ctx.lineTo(dx + len / 2, yy);
        ctx.stroke();
      }
    }
    ctx.restore();

    // Light shafts slanting into the depths, weaker after dark.
    ctx.save();
    ctx.globalAlpha = 0.055 * (1 - night * 0.75);
    ctx.fillStyle = '#ffe9b0';
    for (let i = 0; i < 5; i++) {
      const sx = 430 + i * 180 + Math.sin(t * 0.4 + i) * 12;
      ctx.beginPath();
      ctx.moveTo(sx, WATER_Y);
      ctx.lineTo(sx + 70, WATER_Y);
      ctx.lineTo(sx + 190, H);
      ctx.lineTo(sx + 60, H);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Lake bed.
    ctx.fillStyle = mix('#14405f', '#0a2140', night);
    ctx.beginPath();
    ctx.moveTo(0, H);
    ctx.lineTo(0, 668);
    ctx.quadraticCurveTo(320, 640, 640, 664);
    ctx.quadraticCurveTo(960, 688, W, 652);
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = mix('#1d5a74', '#0f2c4e', night);
    const rnd = seeded(99);
    for (let i = 0; i < 40; i++) {
      const px = rnd() * W;
      const py = 656 + rnd() * 52;
      ctx.beginPath();
      ctx.ellipse(px, py, 8 + rnd() * 22, 4 + rnd() * 6, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    drawSpotFurniture(ctx, night, t, spot);

    // Surface line with a gentle travelling wave.
    ctx.strokeStyle = 'rgba(220,245,255,0.75)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 16) {
      const yy = WATER_Y + Math.sin(x * 0.02 + t * 2.4) * 2.2;
      if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(160,220,240,0.35)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 16) {
      const yy = WATER_Y + 7 + Math.sin(x * 0.016 + t * 1.8 + 2) * 2.6;
      if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }

  function weed(ctx, x, baseY, h, t, color, sway) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    for (let i = -1; i <= 1; i++) {
      const bend = Math.sin(t * 1.3 + x * 0.05 + i) * sway;
      ctx.beginPath();
      ctx.moveTo(x + i * 7, baseY);
      ctx.quadraticCurveTo(x + i * 10 + bend * 0.4, baseY - h * 0.55, x + i * 13 + bend, baseY - h);
      ctx.stroke();
    }
  }

  function drawSpotFurniture(ctx, night, t, spot) {
    const plant = mix('#1f7a63', '#124a44', night);
    const plantDark = mix('#175c4b', '#0d3833', night);
    if (spot === 'shallows') {
      // Reed beds left and right, lily pads on the surface.
      for (const rx of [356, 402, 448, 1050, 1104, 1158, 1212]) {
        weed(ctx, rx, 664, 250 + (rx % 70), t, plant, 9);
        ctx.fillStyle = mix('#7a4a2e', '#4a2e1c', night);
        ctx.beginPath();
        ctx.ellipse(rx + Math.sin(t * 1.3 + rx * 0.05) * 9, 664 - 258 - (rx % 70), 5, 17, 0.12, 0, Math.PI * 2);
        ctx.fill();
      }
      for (const [lx, lr] of [[520, 34], [640, 26], [830, 40], [980, 28]]) {
        ctx.fillStyle = mix('#2e9e6b', '#175c44', night);
        ctx.beginPath();
        ctx.ellipse(lx + Math.sin(t * 1.6 + lx) * 3, WATER_Y + 4, lr, lr * 0.24, 0, 0.35, Math.PI * 2 - 0.35);
        ctx.fill();
      }
      ctx.fillStyle = '#ffb7d5';
      ctx.beginPath(); ctx.ellipse(842, WATER_Y - 3, 9, 6, 0, 0, Math.PI * 2); ctx.fill();
      for (const wx of [560, 720, 900]) weed(ctx, wx, 676, 90, t, plantDark, 7);
    } else if (spot === 'arch') {
      // A drowned stone arch mid-lake, draped in weed, pike country.
      ctx.fillStyle = mix('#4d5f7d', '#26324e', night);
      ctx.beginPath();
      ctx.moveTo(600, 676);
      ctx.lineTo(600, 470);
      ctx.quadraticCurveTo(760, 372, 920, 470);
      ctx.lineTo(920, 676);
      ctx.lineTo(838, 676);
      ctx.lineTo(838, 512);
      ctx.quadraticCurveTo(760, 448, 682, 512);
      ctx.lineTo(682, 676);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(10,20,40,0.45)';
      ctx.lineWidth = 3;
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.moveTo(600, 520 + i * 36);
        ctx.lineTo(682, 520 + i * 36);
        ctx.moveTo(838, 520 + i * 36);
        ctx.lineTo(920, 520 + i * 36);
        ctx.stroke();
      }
      ctx.fillStyle = mix('#64799c', '#31405f', night);
      ctx.beginPath(); ctx.ellipse(760, 428, 66, 20, 0, 0, Math.PI * 2); ctx.fill();
      for (const wx of [628, 700, 820, 896, 500, 1020]) weed(ctx, wx, 676, 120 + (wx % 60), t, plant, 8);
      // A sunken rowboat resting against the arch.
      ctx.save();
      ctx.translate(1035, 640);
      ctx.rotate(-0.16);
      ctx.fillStyle = mix('#6b4630', '#3d281a', night);
      ctx.beginPath();
      ctx.moveTo(-86, 0); ctx.lineTo(86, 0); ctx.lineTo(58, 30); ctx.lineTo(-58, 30);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = mix('#86603f', '#4f3623', night);
      ctx.fillRect(-86, -7, 172, 8);
      ctx.restore();
    } else {
      // The deep hole: a lantern buoy marks it, light pooling on black water.
      const bx = 880;
      const bob = Math.sin(t * 1.8) * 4;
      const glow = ctx.createRadialGradient(bx, WATER_Y - 26 + bob, 4, bx, WATER_Y - 26 + bob, 210);
      glow.addColorStop(0, 'rgba(255,196,96,' + (0.35 + night * 0.4).toFixed(3) + ')');
      glow.addColorStop(1, 'rgba(255,196,96,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(bx - 220, WATER_Y - 240, 440, 470);
      ctx.fillStyle = mix('#8c4a34', '#5a2e20', night);
      ctx.beginPath();
      ctx.moveTo(bx - 34, WATER_Y + 2 + bob);
      ctx.lineTo(bx + 34, WATER_Y + 2 + bob);
      ctx.lineTo(bx + 22, WATER_Y - 16 + bob);
      ctx.lineTo(bx - 22, WATER_Y - 16 + bob);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#3a2a20';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(bx, WATER_Y - 16 + bob); ctx.lineTo(bx, WATER_Y - 52 + bob); ctx.stroke();
      ctx.fillStyle = '#ffd98a';
      ctx.beginPath(); ctx.arc(bx, WATER_Y - 62 + bob, 13, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#3a2a20';
      ctx.lineWidth = 3;
      ctx.strokeRect(bx - 13, WATER_Y - 76 + bob, 26, 28);
      // Anchor rope vanishing into the deep, and the hole's dark bowl.
      ctx.strokeStyle = 'rgba(200,220,240,0.35)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(bx, WATER_Y + 4 + bob);
      ctx.quadraticCurveTo(bx - 30, 500, bx - 12, 668);
      ctx.stroke();
      ctx.fillStyle = 'rgba(3,12,28,0.55)';
      ctx.beginPath(); ctx.ellipse(880, 682, 240, 34, 0, 0, Math.PI * 2); ctx.fill();
      for (const wx of [470, 560, 1130, 1200]) weed(ctx, wx, 676, 80, t, plantDark, 6);
    }
  }

  function drawDockAndAngler(ctx, night, t, view) {
    // Dock planks jutting from the left bank.
    const dockY = 296;
    ctx.fillStyle = mix('#3d3560', '#0d1330', night);
    ctx.beginPath();
    ctx.moveTo(0, WATER_Y + 30);
    ctx.lineTo(0, 258);
    ctx.quadraticCurveTo(120, 240, 250, 282);
    ctx.lineTo(300, WATER_Y + 30);
    ctx.closePath(); ctx.fill();
    for (const px of [120, 215, 305]) {
      ctx.fillStyle = mix('#5a3d28', '#33241a', night);
      ctx.fillRect(px, dockY, 13, 92);
    }
    ctx.fillStyle = mix('#7a5535', '#4a3320', night);
    ctx.fillRect(58, dockY - 9, 268, 13);
    ctx.strokeStyle = 'rgba(30,18,10,0.55)';
    ctx.lineWidth = 2;
    for (let x = 84; x < 326; x += 34) {
      ctx.beginPath(); ctx.moveTo(x, dockY - 9); ctx.lineTo(x, dockY + 4); ctx.stroke();
    }

    // Lantern post at the dock's end, lit stronger as night falls.
    const lx = 88;
    ctx.fillStyle = mix('#4a3320', '#2c1e12', night);
    ctx.fillRect(lx - 4, dockY - 118, 8, 112);
    ctx.fillRect(lx - 4, dockY - 118, 34, 7);
    const lampX = lx + 30;
    const lampY = dockY - 92;
    const glow = ctx.createRadialGradient(lampX, lampY, 3, lampX, lampY, 120 + night * 90);
    glow.addColorStop(0, 'rgba(255,205,110,' + (0.45 + night * 0.45).toFixed(3) + ')');
    glow.addColorStop(1, 'rgba(255,205,110,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(lampX - 220, lampY - 220, 440, 440);
    ctx.fillStyle = '#ffe2a0';
    ctx.beginPath(); ctx.arc(lampX, lampY, 10, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#2c1e12';
    ctx.lineWidth = 3;
    ctx.strokeRect(lampX - 11, lampY - 14, 22, 28);
    ctx.beginPath(); ctx.moveTo(lampX, lampY - 14); ctx.lineTo(lampX, dockY - 111); ctx.stroke();

    // The bucket: fish tails poke out as the catch count grows.
    const bx = 150;
    const by = dockY - 9;
    ctx.fillStyle = mix('#8c97a8', '#55627a', night);
    ctx.beginPath();
    ctx.moveTo(bx - 26, by - 40);
    ctx.lineTo(bx + 26, by - 40);
    ctx.lineTo(bx + 20, by);
    ctx.lineTo(bx - 20, by);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = mix('#aeb9cc', '#6d7c96', night);
    ctx.fillRect(bx - 28, by - 46, 56, 8);
    const tails = Math.min(5, view.bucketCount);
    for (let i = 0; i < tails; i++) {
      const tx = bx - 16 + i * 8;
      const wag = Math.sin(t * 6 + i * 1.7) * 4;
      ctx.fillStyle = ['#f28c4b', '#7d9fd1', '#9fd8c9', '#ffb347', '#5b6b8c'][i % 5];
      ctx.beginPath();
      ctx.moveTo(tx, by - 42);
      ctx.lineTo(tx - 7 + wag, by - 62);
      ctx.lineTo(tx + 7 + wag, by - 62);
      ctx.closePath(); ctx.fill();
    }
    if (view.bucketCount > 0) {
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 17px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(view.bucketCount), bx, by - 14);
    }

    // The angler: hat, scarf, coat; leans into the fight.
    const ax = 238;
    const ay = dockY - 9;
    const lean = view.lean || 0;
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(lean * 0.10);
    // Legs and boots.
    ctx.strokeStyle = mix('#33395e', '#1c2140', night);
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-4, -52); ctx.lineTo(-12, -4); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(6, -52); ctx.lineTo(16, -4); ctx.stroke();
    ctx.fillStyle = '#241a12';
    ctx.fillRect(-22, -7, 18, 7);
    ctx.fillRect(8, -7, 18, 7);
    // Coat.
    ctx.fillStyle = mix('#b5502e', '#7a3520', night);
    ctx.beginPath();
    ctx.moveTo(-17, -48);
    ctx.quadraticCurveTo(-20, -96, -8, -112);
    ctx.lineTo(14, -112);
    ctx.quadraticCurveTo(24, -92, 19, -48);
    ctx.quadraticCurveTo(0, -40, -17, -48);
    ctx.fill();
    // Scarf, fluttering.
    ctx.strokeStyle = '#ffd98a';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(-6, -106);
    ctx.quadraticCurveTo(-24, -102 + Math.sin(t * 3) * 3, -32, -90 + Math.sin(t * 3 + 1) * 5);
    ctx.stroke();
    // Head and hat.
    ctx.fillStyle = '#f2c49b';
    ctx.beginPath(); ctx.arc(3, -126, 15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = mix('#e8b64c', '#b98a34', night);
    ctx.beginPath(); ctx.ellipse(3, -136, 27, 7, -0.06, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(3, -138, 15, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#8c4a34';
    ctx.fillRect(-12, -142, 30, 6);
    // Eye, fixed on the water.
    ctx.fillStyle = '#241a12';
    ctx.beginPath(); ctx.arc(12, -126, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // Arms reach to the rod handle; the rod bends with the load.
    const hand = view.hand;
    const tip = view.rodTip;
    ctx.strokeStyle = mix('#b5502e', '#7a3520', night);
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ax + 10, ay - 100);
    ctx.quadraticCurveTo(ax + 34, ay - 92, hand.x, hand.y);
    ctx.stroke();
    ctx.fillStyle = '#f2c49b';
    ctx.beginPath(); ctx.arc(hand.x, hand.y, 6, 0, Math.PI * 2); ctx.fill();

    const rodColors = ['#8a6a45', '#c9a45c', '#2e3a4d'];
    ctx.strokeStyle = rodColors[view.rodTier] || rodColors[0];
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(hand.x - 26, hand.y + 14);
    const midX = (hand.x + tip.x) / 2;
    const midY = (hand.y + tip.y) / 2 - 26 - view.rodBend * 30;
    ctx.quadraticCurveTo(midX, midY, tip.x, tip.y);
    ctx.stroke();
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(midX, midY + 6);
    ctx.quadraticCurveTo((midX + tip.x) / 2, (midY + tip.y) / 2 - 8, tip.x, tip.y);
    ctx.stroke();
    // Reel drum.
    ctx.fillStyle = '#c8cfdd';
    ctx.beginPath(); ctx.arc(hand.x - 6, hand.y + 12, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5a6a85';
    ctx.beginPath(); ctx.arc(hand.x - 6, hand.y + 12, 3.5, 0, Math.PI * 2); ctx.fill();
  }

  function drawFireflies(ctx, night, t) {
    if (night < 0.3) return;
    for (const f of FIREFLIES) {
      const x = f.x + Math.sin(t * f.sp + f.ph) * 34;
      const y = f.y + Math.cos(t * f.sp * 0.8 + f.ph * 2) * 16;
      const a = night * (0.35 + 0.65 * Math.max(0, Math.sin(t * 1.7 + f.ph * 3)));
      ctx.fillStyle = 'rgba(255,240,170,' + a.toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(x, y, 2.4, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawWorld(ctx, view) {
    drawSky(ctx, view.night, view.t);
    drawWater(ctx, view.night, view.t, view.spot);
    // Ambient fish drift through the cutaway water.
    for (const a of view.ambient) {
      ctx.save();
      ctx.globalAlpha = a.alpha;
      window.LT.drawFish(ctx, a.sp, a.x, a.y, a.size, a.dir, view.t + a.phase, 0);
      ctx.restore();
    }
    // CC0 Kenney decor: seaweed beds, rocks and rising bubbles dress the lakebed.
    if (window.LT.drawDecor) {
      const beds = [[430, 'seaweed_green_a', 150], [620, 'seaweed_pink_a', 120],
        [830, 'seaweed_green_c', 170], [1030, 'seaweed_orange_a', 130],
        [1180, 'seaweed_green_a', 150], [540, 'rock_a', 90], [960, 'rock_a', 110]];
      for (const [bx, name, bs] of beds) {
        const sway = Math.sin(view.t * 1.3 + bx) * 4;
        window.LT.drawDecor(ctx, name, bx + sway, 668, bs, 0.92);
      }
      for (let i = 0; i < 9; i++) {
        const bx = 380 + ((i * 137) % 820);
        const by = 640 - ((view.t * (14 + i * 3) + i * 90) % 250);
        window.LT.drawDecor(ctx, i % 2 ? 'bubble_a' : 'bubble_b', bx, by, 26 + (i % 3) * 10, 0.55);
      }
    }
    drawDockAndAngler(ctx, view.night, view.t, view);
    drawFireflies(ctx, view.night, view.t);
  }

  window.LT = window.LT || {};
  window.LT.W = W;
  window.LT.H = H;
  window.LT.WATER_Y = WATER_Y;
  window.LT.drawWorld = drawWorld;
  window.LT.mixColor = mix;
})();
