// Lantern Tide — the paper side of the evening: the day ledger that counts
// every catch and what it was worth, the logbook of eight species, the gear
// shop, the catch card, and the end-of-day reckoning.
(function () {
  'use strict';

  const LT = window.LT;

  function panel(ctx, x, y, w, h, fill) {
    ctx.fillStyle = fill || 'rgba(13,22,44,0.92)';
    ctx.strokeStyle = 'rgba(255,205,120,0.85)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 16);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,205,120,0.30)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(x + 7, y + 7, w - 14, h - 14, 11);
    ctx.stroke();
  }

  function text(ctx, str, x, y, size, color, align, bold) {
    ctx.fillStyle = color || '#f5ecd7';
    ctx.font = (bold ? 'bold ' : '') + size + 'px Georgia, serif';
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(str, x, y);
  }

  function coinPill(ctx, x, y, coins) {
    ctx.fillStyle = 'rgba(13,22,44,0.88)';
    ctx.strokeStyle = 'rgba(255,205,120,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, 138, 40, 20);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffd35c';
    ctx.beginPath(); ctx.arc(x + 24, y + 20, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8a6414';
    ctx.font = 'bold 14px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('c', x + 24, y + 25);
    text(ctx, String(coins), x + 46, y + 28, 21, '#ffe9b0', 'left', true);
  }

  function drawCatchCard(ctx, G, t) {
    const c = G.lastCatch;
    if (!c) return;
    ctx.fillStyle = 'rgba(5,10,26,0.45)';
    ctx.fillRect(0, 0, LT.W, LT.H);
    const w = 560;
    const h = 400;
    const x = (LT.W - w) / 2;
    const y = 132;
    panel(ctx, x, y, w, h);
    text(ctx, c.sp.legend ? 'THE LEGEND OF THE LAKE!' : 'CAUGHT!', LT.W / 2, y + 52, 30, '#ffd98a', 'center', true);
    // The fish itself, big and dripping, on a pool of lantern light.
    const glow = ctx.createRadialGradient(LT.W / 2, y + 150, 6, LT.W / 2, y + 150, 210);
    glow.addColorStop(0, 'rgba(255,205,120,0.35)');
    glow.addColorStop(1, 'rgba(255,205,120,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(LT.W / 2 - 220, y + 30, 440, 250);
    LT.drawFish(ctx, c.sp, LT.W / 2, y + 152, 300, 1, t, 0.35);
    text(ctx, c.sp.name, LT.W / 2, y + 252, 34, '#ffffff', 'center', true);
    text(ctx, LT.rarityStars(c.sp.rarity), LT.W / 2, y + 282, 22, '#ffd35c', 'center', true);
    text(ctx, c.kg.toFixed(1) + ' kg    ·    worth ' + c.coins + ' coins', LT.W / 2, y + 316, 23, '#cfe8ff', 'center', true);
    text(ctx, 'Bucket: ' + G.catches.length + ' fish  ·  ' + G.totalKg.toFixed(1) + ' kg  ·  day worth ' + G.dayWorth + ' coins',
      LT.W / 2, y + 348, 18, '#9fb8d8', 'center');
    if (c.isNew) {
      ctx.save();
      ctx.translate(x + w - 92, y + 78);
      ctx.rotate(0.22);
      ctx.strokeStyle = '#ff7a59';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(-62, -24, 124, 48, 8); ctx.stroke();
      text(ctx, 'NEW LOG!', 0, 9, 24, '#ff9a7a', 'center', true);
      ctx.restore();
    }
    const blink = 0.65 + 0.35 * Math.sin(t * 4);
    ctx.globalAlpha = blink;
    text(ctx, 'SPACE / click — keep fishing', LT.W / 2, y + h - 22, 18, '#ffe9b0', 'center', true);
    ctx.globalAlpha = 1;
  }

  function shopCard(ctx, G, buttons, x, y, w, title, items, ownedTier, equippedTier, kind) {
    text(ctx, title, x + w / 2, y, 19, '#ffd98a', 'center', true);
    items.forEach(function (item, i) {
      const cy = y + 12 + i * 52;
      const owned = kind === 'bait' ? G.ownedBaits[item.id] : i <= ownedTier;
      const equipped = kind === 'bait' ? G.baitId === item.id : i === equippedTier;
      ctx.fillStyle = equipped ? 'rgba(64,92,52,0.85)' : 'rgba(24,38,70,0.9)';
      ctx.strokeStyle = equipped ? '#9fe08a' : 'rgba(160,190,230,0.45)';
      ctx.lineWidth = equipped ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.roundRect(x, cy, w, 46, 10);
      ctx.fill();
      ctx.stroke();
      text(ctx, item.name, x + 14, cy + 21, 17, '#ffffff', 'left', true);
      const priceLabel = equipped ? 'EQUIPPED' : owned ? 'click to equip' : item.price + ' coins';
      text(ctx, priceLabel, x + w - 14, cy + 21, 15,
        equipped ? '#b8f09a' : owned ? '#cfe8ff' : (G.coins >= item.price ? '#ffd35c' : '#ff9a7a'), 'right', true);
      text(ctx, item.blurb.split('.')[0] + '.', x + 14, cy + 39, 13, '#b9cbe4', 'left');
      buttons.push({ x: x, y: cy, w: w, h: 46, action: 'shop', kind: kind, index: i });
    });
  }

  function wrapText(ctx, str, x, y, maxW, size, color) {
    ctx.font = size + 'px Georgia, serif';
    ctx.fillStyle = color;
    ctx.textAlign = 'left';
    const words = str.split(' ');
    let line = '';
    let ly = y;
    for (const word of words) {
      const trial = line ? line + ' ' + word : word;
      if (ctx.measureText(trial).width > maxW && line) {
        ctx.fillText(line, x, ly);
        line = word;
        ly += size + 3;
      } else {
        line = trial;
      }
    }
    if (line) ctx.fillText(line, x, ly);
  }

  function drawLedger(ctx, G, t, buttons) {
    ctx.fillStyle = 'rgba(5,10,26,0.62)';
    ctx.fillRect(0, 0, LT.W, LT.H);
    panel(ctx, 56, 44, 1168, 632);
    text(ctx, 'DAY LEDGER', 92, 96, 32, '#ffd98a', 'left', true);
    text(ctx, 'what the evening was worth', 92, 122, 17, '#9fb8d8', 'left');
    coinPill(ctx, 1010, 66, G.coins);

    // Left column: every catch, counted and priced.
    const lx = 92;
    let ly = 162;
    text(ctx, 'CATCHES  (' + G.catches.length + ')' + (G.catches.length > 6 ? '  · latest six' : ''), lx, ly, 19, '#ffffff', 'left', true);
    ly += 12;
    ctx.strokeStyle = 'rgba(255,205,120,0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx + 330, ly); ctx.stroke();
    ly += 28;
    if (G.catches.length === 0) {
      text(ctx, 'The bucket is empty. The lake is waiting.', lx, ly, 17, '#9fb8d8', 'left');
      ly += 30;
    }
    for (const c of G.catches.slice(-6)) {
      LT.drawFish(ctx, c.sp, lx + 38, ly - 7, 52, 1, t, 0);
      text(ctx, c.sp.name, lx + 76, ly, 17, '#f5ecd7', 'left', true);
      text(ctx, c.kg.toFixed(1) + ' kg', lx + 252, ly, 16, '#cfe8ff', 'right');
      text(ctx, c.coins + 'c', lx + 330, ly, 16, '#ffd35c', 'right', true);
      ly += 29;
    }
    ly += 4;
    ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx + 330, ly); ctx.stroke();
    ly += 30;
    text(ctx, 'DAY WORTH', lx, ly, 20, '#ffd98a', 'left', true);
    text(ctx, G.dayWorth + ' coins', lx + 330, ly, 22, '#ffd35c', 'right', true);
    ly += 27;
    text(ctx, 'Total weight  ' + G.totalKg.toFixed(1) + ' kg', lx, ly, 17, '#cfe8ff', 'left');
    ly += 24;
    const best = G.catches.reduce(function (a, c) { return !a || c.coins > a.coins ? c : a; }, null);
    text(ctx, best ? 'Best: ' + best.sp.name + ' (' + best.coins + 'c)' : 'Best: —', lx, ly, 17, '#cfe8ff', 'left');

    // Right top: the logbook of eight.
    const gx = 470;
    text(ctx, 'LOGBOOK  ' + Object.keys(G.logbook).length + ' / 8 species', gx, 162, 19, '#ffffff', 'left', true);
    LT.SPECIES.forEach(function (sp, i) {
      const cx = gx + (i % 4) * 182;
      const cy = 178 + Math.floor(i / 4) * 118;
      const seen = G.logbook[sp.id];
      ctx.fillStyle = seen ? 'rgba(24,48,80,0.9)' : 'rgba(16,24,44,0.9)';
      ctx.strokeStyle = seen ? 'rgba(255,205,120,0.7)' : 'rgba(120,140,175,0.35)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(cx, cy, 170, 106, 10);
      ctx.fill();
      ctx.stroke();
      if (seen) {
        LT.drawFish(ctx, sp, cx + 85, cy + 40, 118, 1, t, 0);
        text(ctx, sp.name, cx + 85, cy + 82, 15, '#ffffff', 'center', true);
        text(ctx, 'best ' + seen.toFixed(1) + ' kg', cx + 85, cy + 99, 13, '#9fb8d8', 'center');
      } else {
        ctx.save();
        ctx.globalAlpha = 0.28;
        ctx.filter = 'brightness(0)';
        LT.drawFish(ctx, sp, cx + 85, cy + 40, 118, 1, t, 0);
        ctx.restore();
        text(ctx, '???', cx + 85, cy + 82, 16, '#7d92b5', 'center', true);
        text(ctx, sp.hours === 'night' ? 'after dark' : sp.hours === 'dusk' ? 'at dusk' : 'any hour',
          cx + 85, cy + 99, 13, '#7d92b5', 'center');
      }
    });

    // Bottom: the shop. Gear changes the cast, the window and the red zone.
    text(ctx, 'GEAR SHOP — spend the day\u2019s coins, catch bigger fish', 470, 446, 18, '#ffffff', 'left', true);
    shopCard(ctx, G, buttons, 92, 482, 356, 'RODS — cast & reel', LT.RODS, G.rodTier, G.rodTier, 'rod');
    shopCard(ctx, G, buttons, 462, 482, 356, 'LINES — tension cap', LT.LINES, G.lineTier, G.lineTier, 'line');
    shopCard(ctx, G, buttons, 832, 482, 356, 'BAITS — who comes looking', LT.BAITS, 0, 0, 'bait');
    text(ctx, 'L / ESC — back to the dock', 1188, 122, 16, '#ffe9b0', 'right', true);
  }

  function drawDayEnd(ctx, G, t) {
    ctx.fillStyle = 'rgba(5,10,26,0.55)';
    ctx.fillRect(0, 0, LT.W, LT.H);
    const w = 640;
    const h = 470;
    const x = (LT.W - w) / 2;
    const y = 108;
    panel(ctx, x, y, w, h);
    text(ctx, 'THE LANTERN GOES OUT', LT.W / 2, y + 58, 30, '#ffd98a', 'center', true);
    text(ctx, 'twelve casts, one evening', LT.W / 2, y + 88, 17, '#9fb8d8', 'center');
    const grade = G.dayWorth >= 650 ? 'S' : G.dayWorth >= 480 ? 'A' : G.dayWorth >= 340 ? 'B' : G.dayWorth >= 200 ? 'C' : 'D';
    ctx.fillStyle = '#ffd35c';
    ctx.font = 'bold 110px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(grade, LT.W / 2, y + 212);
    text(ctx, 'evening grade', LT.W / 2, y + 240, 16, '#9fb8d8', 'center');
    const best = G.catches.reduce(function (a, c) { return !a || c.coins > a.coins ? c : a; }, null);
    const rows = [
      ['Fish caught', String(G.catches.length)],
      ['Total weight', G.totalKg.toFixed(1) + ' kg'],
      ['Day worth', G.dayWorth + ' coins'],
      ['Species in logbook', Object.keys(G.logbook).length + ' / 8'],
      ['Best catch', best ? best.sp.name + ' · ' + best.kg.toFixed(1) + ' kg · ' + best.coins + 'c' : '—'],
    ];
    let ry = y + 282;
    for (const [label, value] of rows) {
      text(ctx, label, x + 110, ry, 19, '#cfe8ff', 'left');
      text(ctx, value, x + w - 110, ry, 19, '#ffffff', 'right', true);
      ry += 32;
    }
    const blink = 0.65 + 0.35 * Math.sin(t * 4);
    ctx.globalAlpha = blink;
    text(ctx, 'SPACE / click — fish another evening (gear & logbook kept)', LT.W / 2, y + h - 24, 17, '#ffe9b0', 'center', true);
    ctx.globalAlpha = 1;
  }

  LT.panel = panel;
  LT.text = text;
  LT.coinPill = coinPill;
  LT.wrapText = wrapText;
  LT.drawCatchCard = drawCatchCard;
  LT.drawLedger = drawLedger;
  LT.drawDayEnd = drawDayEnd;
})();
