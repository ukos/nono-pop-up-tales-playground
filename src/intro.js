// IntroSequenceController (design §10): splash -> opening -> done.
// Opening interpolates t from 0.0 to targetT over durationSec, driving
// onApplyT + soundEngine.onSpreadProgress. Any user operation cancels to interactive.
// v0.59.0: the opening is paced like opening a book to read, not a mechanism
// firing — a held breath first (the tame: only a whisper of movement for the
// first 12% of the time), then a smootherstep swell, settling softly.
import { EASINGS } from './kinematics.js';
export class IntroSequenceController {
  constructor({ durationSec = 1.65, onApplyT, soundEngine }) {
    this.durationSec = durationSec; this.onApplyT = onApplyT; this.sound = soundEngine;
    this.phase = 'splash'; this._from = 0; this._targetT = 0; this._elapsed = 0; this.currentT = 0;
  }
  startOpening(targetT) { this._from = 0; this._targetT = targetT; this._elapsed = 0; this.phase = 'opening'; this.sound?.resetSpreadTracker(0); this.onApplyT(0); this.currentT = 0; }
  update(dt) {
    if (this.phase !== 'opening') return;
    this._elapsed += dt;
    const u = Math.min(1, this._elapsed / this.durationSec);
    const tame = u < 0.12 ? EASINGS.smootherstep(u / 0.12) * 0.02 : 0.02 + 0.98 * EASINGS.smootherstep((u - 0.12) / 0.88);
    const nextT = this._from + (this._targetT - this._from) * tame;
    this.onApplyT(nextT); this.sound?.onSpreadProgress(nextT, dt); this.currentT = nextT;
    if (u >= 1) this.phase = 'done';
  }
  cancelToInteractive(currentT) { if (this.phase === 'opening') { this.phase = 'done'; this.currentT = currentT; } }
  // openSplash(): caller performs the DOM/cartridge resets listed in design §10, then calls reset()
  reset() { this.phase = 'splash'; this.currentT = 0; this._elapsed = 0; }
}
