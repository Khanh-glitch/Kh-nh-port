import { audio } from '../audio';
import { artSfx } from '../arts/sfx';

/** Campaign SFX use the same named OGG bank. Dialogue remains paused. */
export class DCSfx {
  speech(_syllables = 9) { /* dialogue intentionally paused, no fake oscillator speech */ }
  crowd(power = 1) { artSfx.crowd(1.8, Math.min(.4,.25*power)); }
  chant() { /* dialogue intentionally paused */ }
  feedback() { audio.radio(); }
  alarm() { audio.siren(); }
  fanfare() { artSfx.chord([0,7,12],220,1.6); }
  jet() { artSfx.jet(2.4); }
  rotor() { artSfx.gallop(10,.11); }
  firework() { audio.lightBurst(1.2); }
  nukeRumble() { artSfx.rumble(3.5); audio.thunder(); }
}
