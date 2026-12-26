// CPU personalities: reaction time in seconds and decision probabilities.

export const DIFFICULTIES = {
  initiate: {
    label: 'Initiate',
    react: 0.34,
    aggro: 0.38,
    block: 0.2,
    parry: 0.015,
    combo: 0.24,
    special: 0.22,
    antiAir: 0.16,
    ultCd: 14,
  },
  warrior: {
    label: 'Warrior',
    react: 0.22,
    aggro: 0.6,
    block: 0.4,
    parry: 0.075,
    combo: 0.56,
    special: 0.48,
    antiAir: 0.46,
    ultCd: 9,
  },
  master: {
    label: 'Master',
    react: 0.135,
    aggro: 0.78,
    block: 0.58,
    parry: 0.19,
    combo: 0.86,
    special: 0.72,
    antiAir: 0.78,
    ultCd: 6,
  },
};
