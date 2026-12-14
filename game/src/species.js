// Lantern Tide — the eight fish of the evening lake, and how each one is drawn.
// Every species carries its own silhouette, palette, depth, hours and temper,
// so a fish reads as itself from the dock, on the line, and in the logbook.
(function () {
  'use strict';

  const SPECIES = [
    {
      id: 'minnow', sprite: 'fish_green', name: 'Reed Minnow', rarity: 1, kg: [0.1, 0.4], coinsPerKg: 18,
      spots: ['shallows'], depth: [0.12, 0.3], hours: 'dusk', strength: 0.25, taps: [1, 2],
      body: '#9fd8c9', belly: '#e8fff4', fin: '#5fbfa8', mark: '#2e7d6b', shape: 'small',
      note: 'Silver-green flicker between the reeds. Taps twice, then commits.',
    },
    {
      id: 'perch', sprite: 'fish_orange', name: 'Ember Perch', rarity: 2, kg: [0.4, 1.1], coinsPerKg: 30,
      spots: ['shallows', 'arch'], depth: [0.25, 0.45], hours: 'any', strength: 0.45, taps: [2, 3],
      body: '#f28c4b', belly: '#ffe3b3', fin: '#c6532e', mark: '#8a3b1d', shape: 'perch',
      note: 'Orange bars like banked coals. Bold at last light, sulky after dark.',
    },
    {
      id: 'trout', sprite: 'fish_blue', name: 'Starback Trout', rarity: 3, kg: [0.8, 2.6], coinsPerKg: 42,
      spots: ['shallows', 'arch'], depth: [0.3, 0.55], hours: 'dusk', strength: 0.65, taps: [1, 3],
      body: '#7d9fd1', belly: '#f2e9ff', fin: '#e58bb1', mark: '#ffffff', shape: 'trout',
      note: 'A violet back dusted with white stars. Runs sideways when hooked.',
    },
    {
      id: 'pike', sprite: 'fish_grey_long_a', name: 'Glass Pike', rarity: 3, kg: [1.2, 3.4], coinsPerKg: 48,
      spots: ['arch'], depth: [0.4, 0.65], hours: 'any', strength: 0.8, taps: [0, 1],
      body: '#bfe8dd', belly: '#ffffff', fin: '#7fc4b2', mark: '#3d8a76', shape: 'pike',
      note: 'Nearly see-through, all jaw. Barely nibbles — watch the bobber, not the ripples.',
    },
    {
      id: 'eel', sprite: 'fish_grey_long_b', name: 'Velvet Eel', rarity: 4, kg: [0.9, 2.8], coinsPerKg: 58,
      spots: ['arch', 'deep'], depth: [0.55, 0.85], hours: 'night', strength: 0.85, taps: [3, 5],
      body: '#4a3a6b', belly: '#9a86c8', fin: '#2e2350', mark: '#c9b8ff', shape: 'eel',
      note: 'A ribbon of dark velvet. Teases with five soft taps before the real bite.',
    },
    {
      id: 'catfish', sprite: 'fish_brown', name: 'Mooncatfish', rarity: 4, kg: [2.0, 5.5], coinsPerKg: 52,
      spots: ['deep'], depth: [0.65, 0.92], hours: 'night', strength: 1.05, taps: [2, 4],
      body: '#5b6b8c', belly: '#cfd8ec', fin: '#39466b', mark: '#e8eefc', shape: 'catfish',
      note: 'Whiskers like moonbeams, weight like a wet sandbag. Surges in long pulls.',
    },
    {
      id: 'koi', sprite: 'fish_pink', name: 'Lantern Koi', rarity: 5, kg: [1.5, 4.2], coinsPerKg: 85,
      spots: ['deep'], depth: [0.35, 0.6], hours: 'night', strength: 0.9, taps: [1, 2],
      body: '#ffb347', belly: '#fff3d6', fin: '#ff8c42', mark: '#d94f30', shape: 'koi', glow: true,
      note: 'It carries its own light. Glow grubs draw it up from the deep hole.',
    },
    {
      id: 'carp', sprite: 'fish_red', name: 'Old Brass Carp', rarity: 5, kg: [4.5, 8.0], coinsPerKg: 110,
      spots: ['deep', 'arch'], depth: [0.6, 0.95], hours: 'night', strength: 1.35, taps: [4, 6],
      body: '#c9973f', belly: '#f7e3ae', fin: '#9a6f24', mark: '#6e4f14', shape: 'carp', legend: true,
      note: 'The lake\u2019s old coin, scarred and brass-bright. A silver spoon may wake it.',
    },
  ];

  const byId = {};
  for (const s of SPECIES) byId[s.id] = s;

  function rarityStars(n) {
    return '\u2605'.repeat(n) + '\u2606'.repeat(5 - n);
  }

  // Draw one fish centred at (x, y), facing dir (+1 right, -1 left).
  // size is body length in pixels; t drives the tail beat; thrash 0..1 bends it harder.
  function drawFishProcedural(ctx, sp, x, y, size, dir, t, thrash) {
    const bend = Math.sin(t * (6 + thrash * 10)) * (0.08 + thrash * 0.22);
    const L = size;
    const shapes = {
      small:   { h: 0.30, tail: 0.30, snout: 0.5 },
      perch:   { h: 0.46, tail: 0.34, snout: 0.45 },
      trout:   { h: 0.36, tail: 0.36, snout: 0.55 },
      pike:    { h: 0.24, tail: 0.30, snout: 0.95 },
      eel:     { h: 0.20, tail: 0.12, snout: 0.5 },
      catfish: { h: 0.40, tail: 0.32, snout: 0.6 },
      koi:     { h: 0.40, tail: 0.48, snout: 0.45 },
      carp:    { h: 0.48, tail: 0.40, snout: 0.5 },
    };
    const sh = shapes[sp.shape] || shapes.trout;
    const H = L * sh.h;

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(dir, 1);
    ctx.rotate(bend * 0.35);

    if (sp.glow) {
      const g = ctx.createRadialGradient(0, 0, 2, 0, 0, L * 0.95);
      g.addColorStop(0, 'rgba(255,190,80,0.55)');
      g.addColorStop(1, 'rgba(255,190,80,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, L * 0.95, 0, Math.PI * 2); ctx.fill();
    }

    if (sp.shape === 'eel') {
      // A swimming ribbon: three overlapping segments on a sine spine.
      ctx.lineCap = 'round';
      for (let i = 2; i >= 0; i--) {
        const sx = -L * 0.18 * i;
        const sy = Math.sin(t * 7 - i * 1.1) * L * 0.07 * (0.5 + thrash);
        ctx.strokeStyle = i === 0 ? sp.body : sp.fin;
        ctx.lineWidth = H * (1 - i * 0.22);
        ctx.beginPath();
        ctx.moveTo(sx + L * 0.42, sy * 0.3);
        ctx.quadraticCurveTo(sx, sy, sx - L * 0.34, Math.sin(t * 7 - (i + 1) * 1.1) * L * 0.09);
        ctx.stroke();
      }
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(L * 0.36, -H * 0.12, Math.max(2, L * 0.035), 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1c1430';
      ctx.beginPath(); ctx.arc(L * 0.37, -H * 0.12, Math.max(1, L * 0.018), 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      return;
    }

    // Tail fin, beating against the bend.
    const tailSwing = Math.sin(t * (6 + thrash * 10) + 0.9) * L * 0.10 * (0.6 + thrash);
    ctx.fillStyle = sp.fin;
    ctx.beginPath();
    ctx.moveTo(-L * 0.38, 0);
    ctx.quadraticCurveTo(-L * (0.38 + sh.tail), -H * 0.85 + tailSwing, -L * (0.34 + sh.tail), tailSwing * 0.4);
    ctx.quadraticCurveTo(-L * (0.38 + sh.tail * 0.7), H * 0.2 + tailSwing, -L * (0.34 + sh.tail), H * 0.85 + tailSwing);
    ctx.quadraticCurveTo(-L * (0.38 + sh.tail), H * 0.4, -L * 0.38, 0);
    ctx.fill();

    // Body: a tapered almond, fuller at the shoulder.
    const grad = ctx.createLinearGradient(0, -H / 2, 0, H / 2);
    grad.addColorStop(0, sp.body);
    grad.addColorStop(0.62, sp.body);
    grad.addColorStop(1, sp.belly);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(L * 0.5, 0);
    ctx.bezierCurveTo(L * 0.30, -H * 0.62, -L * 0.05, -H * 0.58, -L * 0.42, -H * 0.10);
    ctx.bezierCurveTo(-L * 0.46, 0, -L * 0.46, 0, -L * 0.42, H * 0.10);
    ctx.bezierCurveTo(-L * 0.05, H * 0.58, L * 0.30, H * 0.62, L * 0.5, 0);
    ctx.fill();

    // Dorsal fin.
    ctx.fillStyle = sp.fin;
    ctx.beginPath();
    ctx.moveTo(L * 0.16, -H * 0.44);
    ctx.quadraticCurveTo(-L * 0.02, -H * 0.95, -L * 0.26, -H * 0.40);
    ctx.quadraticCurveTo(-L * 0.04, -H * 0.34, L * 0.16, -H * 0.44);
    ctx.fill();
    // Pectoral fin, rowing.
    const row = Math.sin(t * 5) * 0.25;
    ctx.save();
    ctx.translate(L * 0.18, H * 0.18);
    ctx.rotate(0.7 + row);
    ctx.beginPath();
    ctx.ellipse(0, H * 0.22, L * 0.05, H * 0.30, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Species markings.
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(L * 0.5, 0);
    ctx.bezierCurveTo(L * 0.30, -H * 0.62, -L * 0.05, -H * 0.58, -L * 0.42, -H * 0.10);
    ctx.lineTo(-L * 0.42, H * 0.10);
    ctx.bezierCurveTo(-L * 0.05, H * 0.58, L * 0.30, H * 0.62, L * 0.5, 0);
    ctx.clip();
    if (sp.shape === 'perch' || sp.shape === 'carp') {
      ctx.fillStyle = sp.mark;
      ctx.globalAlpha = sp.shape === 'carp' ? 0.35 : 0.75;
      for (let i = 0; i < 4; i++) {
        const bx = L * (0.22 - i * 0.17);
        ctx.beginPath();
        ctx.moveTo(bx, -H * 0.6);
        ctx.lineTo(bx - L * 0.07, H * 0.6);
        ctx.lineTo(bx - L * 0.14, H * 0.6);
        ctx.lineTo(bx - L * 0.07, -H * 0.6);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    if (sp.shape === 'trout' || sp.shape === 'koi' || sp.shape === 'catfish') {
      ctx.fillStyle = sp.mark;
      const seeds = [[0.28, -0.2], [0.05, -0.32], [-0.18, -0.18], [0.16, 0.05], [-0.05, 0.12], [-0.3, 0.02], [0.36, 0.08]];
      for (const [fx, fy] of seeds) {
        ctx.globalAlpha = sp.shape === 'koi' ? 0.85 : 0.9;
        ctx.beginPath();
        ctx.arc(L * fx, H * fy, L * (sp.shape === 'koi' ? 0.075 : 0.028), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    if (sp.shape === 'pike') {
      ctx.strokeStyle = sp.mark;
      ctx.globalAlpha = 0.6;
      ctx.lineWidth = Math.max(1.5, L * 0.012);
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(L * (0.3 - i * 0.22), -H * 0.3);
        ctx.quadraticCurveTo(L * (0.18 - i * 0.22), 0, L * (0.3 - i * 0.22), H * 0.3);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    // Gill curve and mouth.
    ctx.strokeStyle = 'rgba(20,30,50,0.35)';
    ctx.lineWidth = Math.max(1.5, L * 0.014);
    ctx.beginPath();
    ctx.arc(L * 0.30, 0, H * 0.34, -1.1, 1.1);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(L * 0.5, H * 0.04);
    ctx.quadraticCurveTo(L * (0.5 - sh.snout * 0.16), H * 0.10, L * (0.5 - sh.snout * 0.30), H * 0.05);
    ctx.stroke();

    if (sp.shape === 'catfish') {
      ctx.strokeStyle = sp.mark;
      ctx.lineWidth = Math.max(1.5, L * 0.016);
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(L * 0.46, H * 0.10 * s);
        ctx.quadraticCurveTo(L * 0.72, H * 0.42 * s, L * 0.58, H * 0.78 * s);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(L * 0.44, H * 0.16 * s);
        ctx.quadraticCurveTo(L * 0.62, H * 0.55 * s, L * 0.42, H * 0.85 * s);
        ctx.stroke();
      }
    }
    if (sp.shape === 'koi' || sp.shape === 'carp') {
      ctx.strokeStyle = sp.mark;
      ctx.lineWidth = Math.max(1.5, L * 0.014);
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(L * 0.47, H * 0.08 * s);
        ctx.quadraticCurveTo(L * 0.60, H * 0.30 * s, L * 0.52, H * 0.44 * s);
        ctx.stroke();
      }
    }

    // Eye.
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(L * 0.36, -H * 0.14, Math.max(2.5, L * 0.045), 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#16202e';
    ctx.beginPath(); ctx.arc(L * 0.375, -H * 0.14, Math.max(1.4, L * 0.024), 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.arc(L * 0.385, -H * 0.17, Math.max(0.8, L * 0.010), 0, Math.PI * 2); ctx.fill();

    ctx.restore();
  }


  // CC0 sprite art: Kenney Fish Pack (kenney.nl), public domain — see
  // game/assets/LICENSE-KENNEY.txt. Procedural fish stays as load fallback.
  const spriteCache = {};
  function spriteImg(name) {
    if (!spriteCache[name]) {
      const img = new Image();
      img.src = 'assets/' + name + '.png';
      spriteCache[name] = img;
    }
    return spriteCache[name];
  }
  for (const s of SPECIES) spriteImg(s.sprite);
  const DECOR = ['seaweed_green_a', 'seaweed_green_c', 'seaweed_pink_a',
    'seaweed_orange_a', 'bubble_a', 'bubble_b', 'rock_a'];
  for (const d of DECOR) spriteImg(d);

  // Sprite fish: chunky CC0 body, tail-beat wobble + thrash shake on top.
  function drawFish(ctx, sp, x, y, size, dir, t, thrash) {
    const img = spriteImg(sp.sprite);
    if (!img.complete || !img.naturalWidth) {
      drawFishProcedural(ctx, sp, x, y, size, dir, t, thrash);
      return;
    }
    const L = size * 1.18;
    const wob = Math.sin(t * (6 + thrash * 11)) * (0.05 + thrash * 0.16);
    const squash = 1 + Math.sin(t * (6 + thrash * 11) + 1.2) * (0.03 + thrash * 0.07);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(dir, 1);
    ctx.rotate(wob);
    if (sp.glow || sp.legend) {
      const g = ctx.createRadialGradient(0, 0, 2, 0, 0, L * 0.85);
      g.addColorStop(0, sp.legend ? 'rgba(255,205,90,0.50)' : 'rgba(255,170,190,0.45)');
      g.addColorStop(1, 'rgba(255,190,80,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, L * 0.85, 0, Math.PI * 2); ctx.fill();
    }
    ctx.drawImage(img, -L / 2, -L / 2 * squash, L, L * squash);
    ctx.restore();
  }

  function drawDecor(ctx, name, x, y, size, alpha) {
    const img = spriteImg(name);
    if (!img.complete || !img.naturalWidth) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.drawImage(img, x - size / 2, y - size / 2, size, size);
    ctx.restore();
  }

  window.LT = window.LT || {};
  window.LT.SPECIES = SPECIES;
  window.LT.speciesById = byId;
  window.LT.drawFish = drawFish;
  window.LT.drawDecor = drawDecor;
  window.LT.rarityStars = rarityStars;
})();
