// Test helper: a game whose collaborators record the calls made on them.
export function createFakeGame() {
  const log = [];
  const record =
    (name) =>
    (...args) =>
      log.push([name, ...args]);
  const color = () => ({ setHex() {} });
  const visual = {
    group: { visible: false, position: { set() {} } },
    mat: { color: color(), emissive: color() },
    halo: { material: { color: color() } },
    ring: { rotation: { x: 0, z: 0 } },
  };
  const fighter = (id, x, over) => ({ id, x, y: 0, facing: 1, hp: 1000, wins: 0, ...over });
  const audio = { mode: 'title' };
  const sounds = [
    'unlock',
    'announce',
    'ko',
    'hit',
    'block',
    'parry',
    'guardBreak',
    'swing',
    'fireball',
    'explosion',
    'ultCharge',
    'dash',
    'jump',
  ];
  for (const name of sounds) audio[name] = record(`audio.${name}`);
  const stats = { maxCombo: 0, parries: 0, damage: 0, specials: 0 };
  const game = {
    audio,
    effects: {
      projVisuals: [visual],
      burst: record('burst'),
      ring: record('ring'),
      slash: record('slash'),
      flash: record('effects.flash'),
      clear: record('effects.clear'),
    },
    popups: { spawn: record('popup'), clear: record('popups.clear') },
    announcer: {
      announce: record('announce'),
      flash: record('flash'),
      showUltBanner: record('showUltBanner'),
      hideUltBanner: () => {
        record('hideUltBanner')();
        document.body.classList.remove('in-cinematic');
      },
    },
    cameraRig: {
      trauma: 0,
      addTrauma(amount) {
        this.trauma = Math.max(this.trauma, amount);
      },
      resetYaw: record('cameraRig.resetYaw'),
    },
    match: {
      screen: 'fight',
      mode: 'solo',
      time: 0,
      fighters: [
        fighter(0, -2, { name: 'KAI', title: 'SOLARIS VANGUARD', color: 0x28f5ec, stats }),
        fighter(1, 2, { name: 'RAZ', title: 'CRIMSON WRAITH', color: 0xff4b24, stats }),
      ],
    },
    online: { localId: null },
    save: { bestCombo: 0, wins: 0 },
    persist: record('persist'),
    updateTouchVisibility: record('updateTouchVisibility'),
  };
  return { game, log };
}
