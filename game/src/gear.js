// Lantern Tide — spots, rods, lines and baits. Gear is not decoration:
// each tier changes the cast, the hook window, or how much tension the
// line survives, and each bait changes which fish come to look.
(function () {
  'use strict';

  const SPOTS = [
    {
      id: 'shallows', name: 'Reed Shallows', key: '1',
      blurb: 'Warm, bright, busy. Minnows, perch and starback trout feed here at dusk.',
      depthLabel: 'SHALLOW',
    },
    {
      id: 'arch', name: 'Sunken Arch', key: '2',
      blurb: 'A drowned stone arch. Glass pike ambush from its shadow; eels slide through.',
      depthLabel: 'MID-WATER',
    },
    {
      id: 'deep', name: 'Lantern Deep', key: '3',
      blurb: 'Black water under the buoy lantern. Catfish, lantern koi — and the Old Brass Carp.',
      depthLabel: 'DEEP',
    },
  ];

  const RODS = [
    { name: 'Twig Rod', price: 0, reel: 8.6, hookWindow: 0.62, castBonus: 0,
      blurb: 'A honest stick. Short casts, a blink to hook.' },
    { name: 'Bamboo Rod', price: 60, reel: 10.8, hookWindow: 0.78, castBonus: 70,
      blurb: 'Longer casts, faster reel, a kinder hook window.' },
    { name: 'Carbon Lantern Rod', price: 150, reel: 13.2, hookWindow: 0.95, castBonus: 140,
      blurb: 'Feather-light, lantern-tipped. Reels like a winch, hooks on a whisper.' },
  ];

  const LINES = [
    { name: 'Cotton Line', price: 0, tensionCap: 78,
      blurb: 'Snaps if the tension needle lives in the red.' },
    { name: 'Braided Line', price: 50, tensionCap: 90,
      blurb: 'Forgives a surge or two. The red zone starts later.' },
    { name: 'Silksteel Line', price: 120, tensionCap: 100,
      blurb: 'Nearly unbreakable. Only a held, screaming reel can part it.' },
  ];

  const BAITS = [
    { id: 'worm', name: 'Garden Worm', price: 0,
      blurb: 'Honest bait. Everything nibbles, nothing is promised.' },
    { id: 'grub', name: 'Glow Grub', price: 40,
      blurb: 'Shines after dark: lantern koi and eels come to look.' },
    { id: 'spoon', name: 'Silver Spoon', price: 90,
      blurb: 'A flashing lure for hunters: pike, catfish, the Old Brass Carp.' },
  ];

  // How strongly a bait draws a species, as a weight multiplier.
  function baitWeight(baitId, sp) {
    if (baitId === 'grub') {
      if (sp.id === 'koi') return 4.2;
      if (sp.id === 'eel') return 2.4;
      if (sp.hours === 'night') return 1.7;
      return 0.75;
    }
    if (baitId === 'spoon') {
      if (sp.id === 'carp') return 4.5;
      if (sp.id === 'pike' || sp.id === 'catfish') return 2.8;
      if (sp.rarity >= 3) return 1.6;
      return 0.45;
    }
    return 1;
  }

  // How strongly the hour draws a species. night runs 0 (sunset) to 1 (dark).
  function hourWeight(night, sp) {
    if (sp.hours === 'dusk') return 1.9 - night * 1.45;
    if (sp.hours === 'night') return 0.25 + night * 2.1;
    return 1.15 - Math.abs(night - 0.45) * 0.5;
  }

  window.LT = window.LT || {};
  window.LT.SPOTS = SPOTS;
  window.LT.RODS = RODS;
  window.LT.LINES = LINES;
  window.LT.BAITS = BAITS;
  window.LT.baitWeight = baitWeight;
  window.LT.hourWeight = hourWeight;
})();
