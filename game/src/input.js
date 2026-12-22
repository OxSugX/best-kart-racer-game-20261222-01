// Keyboard + touch. One contextual button does the tax work: hold Shift or
// Space while steering to drift; tap it on a straight with bank to spend.
// E always spends. Touch: steer pads + RESPAWN left, GAS / DRIFT /
// BOOST / BRAKE right — touch players can brake, reverse and respawn too.
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.touch = { left: false, right: false, gas: false, drift: false, boost: false, brake: false, respawn: false };
    this.touchUsed = false;
    this.spendQueued = false;
    this.driftHeldAt = 0;
    this.onAction = null; // pause | restart | mute | respawn
    addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(k);
      if (k === 'e') this.spendQueued = true;
      if (k === 'shift' || k === ' ') this.driftHeldAt = performance.now();
      if ((k === 'p' || k === 'escape') && this.onAction) this.onAction('pause');
      if (k === 'r' && this.onAction) this.onAction('restart');
      if (k === 'm' && this.onAction) this.onAction('mute');
      if (k === 't' && this.onAction) this.onAction('respawn');
    });
    addEventListener('keyup', (e) => {
      const k = e.key.toLowerCase();
      this.keys.delete(k);
      // Quick tap of the drift button on a straight = spend the bank.
      if ((k === 'shift' || k === ' ') && performance.now() - this.driftHeldAt < 220) {
        this.spendQueued = true;
      }
    });
    const zone = (x, y, w, h) => {
      if (x < w * 0.16 && y > h * 0.4 && y <= h * 0.7) return 'respawn';
      if (x > w * 0.84 && y > h * 0.4 && y <= h * 0.7) return 'brake';
      if (x < w * 0.16 && y > h * 0.62) return 'left';
      if (x < w * 0.32 && y > h * 0.62) return 'right';
      if (x > w * 0.84 && y > h * 0.62) return 'gas';
      if (x > w * 0.68 && x <= w * 0.84 && y > h * 0.62) return 'drift';
      if (x > w * 0.68 && y <= h * 0.62 && y > h * 0.4) return 'boost';
      return null;
    };
    const update = (e) => {
      this.touchUsed = true;
      const rect = canvas.getBoundingClientRect();
      const next = { left: false, right: false, gas: false, drift: false, boost: false, brake: false, respawn: false };
      for (const t of e.touches) {
        const z = zone(t.clientX - rect.left, t.clientY - rect.top, rect.width, rect.height);
        if (z) next[z] = true;
      }
      if (next.boost && !this.touch.boost) this.spendQueued = true;
      if (next.respawn && !this.touch.respawn && this.onAction) this.onAction('respawn');
      this.touch = next;
      e.preventDefault();
    };
    canvas.addEventListener('touchstart', update, { passive: false });
    canvas.addEventListener('touchmove', update, { passive: false });
    canvas.addEventListener('touchend', update, { passive: false });
    canvas.addEventListener('touchcancel', update, { passive: false });
  }
  read() {
    const k = this.keys, t = this.touch;
    const spend = this.spendQueued;
    this.spendQueued = false;
    return {
      steer: (k.has('arrowleft') || k.has('a') || t.left ? -1 : 0)
           + (k.has('arrowright') || k.has('d') || t.right ? 1 : 0),
      accel: k.has('arrowup') || k.has('w') || t.gas,
      brake: k.has('arrowdown') || k.has('s') || t.brake,
      drift: k.has('shift') || k.has(' ') || t.drift,
      spend,
    };
  }
}
