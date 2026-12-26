// The 64-step music loop: bass, drums in fights and a lead that follows the intensity.
const BASS_ROOTS = [73.42, 73.42, 58.27, 65.41];
const LEAD_NOTES = [293.66, 349.23, 440, 466.16, 587.33, 440, 349.23, 329.63];

export function playMusicStep(audio, step, time, stepDuration) {
  const beat = step % 16;
  const bar = Math.floor(step / 16) % 4;
  const fighting = audio.mode === 'fight';
  const root = BASS_ROOTS[bar];
  // The delay is read at each call, as the audio clock moves while notes are queued.
  const delay = () => time - audio.ctx.currentTime;

  if (beat % (fighting ? 2 : 4) === 0) {
    const bass = beat % 8 === 6 ? root * 1.5 : root;
    const volume = fighting ? 0.11 : 0.08;
    audio.tone(bass * 2, bass, 'sawtooth', stepDuration * 1.6, volume, delay(), audio.music);
  }
  if (fighting && (beat === 0 || beat === 4 || beat === 8 || beat === 12)) {
    audio.tone(125, 42, 'sine', 0.16, 0.36, delay(), audio.music);
  }
  if (fighting && (beat === 4 || beat === 12)) {
    audio.noise(0.11, 1800, 700, 'bandpass', 0.16, 1.2, delay(), audio.music);
  }
  if (fighting && beat % 2 === 1) {
    const volume = 0.045 + audio.intensity * 0.03;
    audio.noise(0.035, 7000, 5000, 'highpass', volume, 1.5, delay(), audio.music);
  }
  if (audio.intensity > 0.45 || !fighting) {
    const index = (beat + bar * 3) % LEAD_NOTES.length;
    if (beat % 2 === 0 || audio.intensity > 0.75) {
      const note = LEAD_NOTES[index] * (bar === 2 ? 0.89 : 1);
      const volume = 0.045 + audio.intensity * 0.035;
      audio.tone(note, note * 0.995, 'triangle', stepDuration * 1.2, volume, delay(), audio.music);
    }
  }
}
