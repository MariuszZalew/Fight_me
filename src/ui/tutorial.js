// Tutorial strip for the first solo round: picks the step and writes its hint.
import { MAX_FURY, SPECIAL_COST } from '../config/constants.js';
import { byId } from './dom.js';

const KEY_HINTS = {
  1: '<kbd>A</kbd><kbd>D</kbd> Move &nbsp; <kbd>W</kbd> Jump &nbsp; <kbd>J</kbd> Strike &nbsp; <kbd>S</kbd> Guard',
  2: 'Chain <kbd>J</kbd>→<kbd>J</kbd>→<kbd>K</kbd> &nbsp;•&nbsp; Tap <kbd>S</kbd> right before impact to <b>PARRY</b> &nbsp;•&nbsp; <kbd>Shift</kbd> Dash',
  3: '<b>EMBER WAVE READY</b> — press <kbd>L</kbd> for a fire wave (30 Fury)',
  4: '<b>OVERDRIVE READY</b> — unleash <kbd>U</kbd> now!',
};

const TOUCH_HINTS = {
  1: '<b>LEFT / RIGHT</b> Move &nbsp;•&nbsp; <b>JMP</b> Jump &nbsp;•&nbsp; <b>LGT</b> Strike',
  2: 'Chain <b>LGT → LGT → HVY</b> &nbsp;•&nbsp; Tap <b>DEF</b> just before impact to <b>PARRY</b>',
  3: '<b>EMBER WAVE READY</b> — press <b>SPC</b> to launch a fire wave (30 Fury)',
  4: '<b>OVERDRIVE READY</b> — unleash <b>ULT</b> now!',
};

function tutorialStep(fury, progress) {
  if (fury >= MAX_FURY) return 4;
  if (fury >= SPECIAL_COST && progress.attacked && progress.timer > 5) return 3;
  return !progress.moved || !progress.attacked ? 1 : 2;
}

export function updateTutorial(match, isTouch) {
  const strip = byId('tutorial-strip');
  const tutorial = match.tutorial;
  if (match.mode !== 'solo' || match.round > 1 || tutorial.timer > 26) {
    strip.classList.add('hidden');
    return;
  }
  if (strip.classList.contains('hidden') && match.screen !== 'fight') return;
  strip.classList.remove('hidden');
  const step = tutorialStep(match.fighters[0].fury, tutorial);
  if (step === tutorial.step) return;
  tutorial.step = step;
  strip.innerHTML = (isTouch ? TOUCH_HINTS : KEY_HINTS)[step];
}
