/** @import { AudioContextLike, DawFxDevice } from "../types.js" */
import { createWavefolderCurve } from "./create-wavefolder-curve.js";
import { createWaveshaperCurve } from "./create-waveshaper-curve.js";
import { generateReverbImpulse } from "./generate-reverb-impulse.js";

/**
 * Builds a live/offline Web Audio API FX node chain for a track and connects it to `dest`.
 * Returns `{ input, nodes, disconnect }` so `DawEngine._updateGraph` and `bounce`
 * route track signal through `track.fx`.
 *
 * @param {AudioContextLike} ctx
 * @param {AudioNode} dest
 * @param {DawFxDevice[]} [trackFx=[]]
 * @param {number} [bpm=120]
 * @returns {{ input: AudioNode, nodes: AudioNode[], disconnect: () => void }}
 */
export function buildTrackFxChain(ctx, dest, trackFx = [], bpm = 120) {
  /** @type {AudioNode[]} */
  const nodes = [];
  if (!ctx || !Array.isArray(trackFx) || trackFx.length === 0) {
    return {
      input: dest,
      nodes,
      disconnect() {},
    };
  }

  const entryGain = ctx.createGain();
  nodes.push(entryGain);
  /** @type {AudioNode} */
  let tail = entryGain;
  const stepSec = 60 / Math.max(20, bpm || 120) / 4;

  for (const rawFx of trackFx) {
    if (!rawFx || rawFx.enabled === false) continue;
    /** @type {Record<string, any>} */
    const fx = { ...(rawFx.params || {}), ...rawFx };
    const type = String(fx.type || "").toLowerCase();

    if (type === "fold" || type === "waveshaper" || type === "crusher") {
      const shaper = ctx.createWaveShaper();
      if (type === "fold") {
        shaper.curve = createWavefolderCurve(fx.driveDb ?? fx.drive ?? 6, 1024);
      } else if (type === "waveshaper") {
        shaper.curve = createWaveshaperCurve(
          fx.equation || "softclip",
          fx.driveDb ?? fx.drive ?? 6,
          1024,
        );
      } else {
        // Quantized step transfer curve for live crusher node
        const bits = fx.bits ?? 8;
        const step = Math.pow(0.5, bits - 1);
        const curve = new Float32Array(1024);
        for (let i = 0; i < 1024; i++) {
          const x = (i * 2) / 1023 - 1;
          curve[i] = step * Math.round(x / step);
        }
        shaper.curve = curve;
      }
      shaper.oversample = "2x";
      tail.connect(shaper);
      tail = shaper;
      nodes.push(shaper);
    } else if (type === "revamp" || type === "eq") {
      const hpFreq = fx.hpFreq ?? 20;
      if (hpFreq > 22) {
        const hp = ctx.createBiquadFilter();
        hp.type = "highpass";
        hp.frequency.value = hpFreq;
        hp.Q.value = 0.707;
        tail.connect(hp);
        tail = hp;
        nodes.push(hp);
      }
      const lowGain = fx.lowGainDb ?? fx.lowGain ?? 0;
      if (Math.abs(lowGain) > 0.05) {
        const ls = ctx.createBiquadFilter();
        ls.type = "lowshelf";
        ls.frequency.value = 220;
        if (ls.gain) ls.gain.value = lowGain;
        tail.connect(ls);
        tail = ls;
        nodes.push(ls);
      }
      const midGain = fx.midGainDb ?? fx.midGain ?? 0;
      if (Math.abs(midGain) > 0.05) {
        const pk = ctx.createBiquadFilter();
        pk.type = "peaking";
        pk.frequency.value = fx.midFreq ?? 1200;
        pk.Q.value = fx.midQ ?? 1.2;
        if (pk.gain) pk.gain.value = midGain;
        tail.connect(pk);
        tail = pk;
        nodes.push(pk);
      }
      const highGain = fx.highGainDb ?? fx.highGain ?? 0;
      if (Math.abs(highGain) > 0.05) {
        const hs = ctx.createBiquadFilter();
        hs.type = "highshelf";
        hs.frequency.value = 3800;
        if (hs.gain) hs.gain.value = highGain;
        tail.connect(hs);
        tail = hs;
        nodes.push(hs);
      }
    } else if (type === "filter" || type === "biquad") {
      const flt = ctx.createBiquadFilter();
      flt.type = fx.filterType || fx.params?.type || "highpass";
      flt.frequency.value = fx.frequency ?? fx.cutoff ?? 120;
      flt.Q.value = fx.Q ?? fx.resonance ?? 0.707;
      tail.connect(flt);
      tail = flt;
      nodes.push(flt);
    } else if (type === "compressor" || type === "maximizer") {
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = fx.threshold ?? -12;
      comp.ratio.value = fx.ratio ?? (type === "maximizer" ? 20 : 4);
      comp.attack.value = fx.attack ?? 0.003;
      comp.release.value = fx.release ?? 0.15;
      tail.connect(comp);
      tail = comp;
      nodes.push(comp);
    } else if (type === "delay") {
      const dryGain = ctx.createGain();
      const wetGain = ctx.createGain();
      const outMix = ctx.createGain();
      const dly = ctx.createDelay(5.0);
      const fb = ctx.createGain();
      const steps = Math.max(1, fx.timeStepsL ?? fx.time ?? 3);
      const wet = Math.max(0, Math.min(1, fx.wet ?? fx.mix ?? 0.3));
      dly.delayTime.value = Math.min(4.9, steps * stepSec);
      fb.gain.value = Math.max(0, Math.min(0.9, fx.feedback ?? 0.35));
      dryGain.gain.value = 1.0;
      wetGain.gain.value = wet;

      tail.connect(dryGain);
      dryGain.connect(outMix);
      tail.connect(dly);
      dly.connect(fb);
      fb.connect(dly);
      dly.connect(wetGain);
      wetGain.connect(outMix);
      tail = outMix;
      nodes.push(dryGain, wetGain, outMix, dly, fb);
    } else if (type === "reverb") {
      const dryGain = ctx.createGain();
      const wetGain = ctx.createGain();
      const outMix = ctx.createGain();
      const wet = Math.max(0, Math.min(1, fx.wet ?? fx.mix ?? 0.25));
      dryGain.gain.value = 1.0;
      wetGain.gain.value = wet;
      tail.connect(dryGain);
      dryGain.connect(outMix);

      if (typeof ctx.createConvolver === "function") {
        const conv = ctx.createConvolver();
        const sr = ctx.sampleRate || 44100;
        const imp = generateReverbImpulse(
          sr,
          fx.decay ?? 1.2,
          fx.damping ?? 0.5,
          fx.preDelayMs ?? 10,
        );
        const buf = ctx.createBuffer(2, imp.left.length, sr);
        buf.getChannelData(0).set(imp.left);
        if (buf.numberOfChannels > 1) buf.getChannelData(1).set(imp.right);
        conv.buffer = buf;
        tail.connect(conv);
        conv.connect(wetGain);
        nodes.push(conv);
      } else {
        // Fallback diffuser delay when ConvolverNode is absent in mock
        const revDelay = ctx.createDelay(1.0);
        revDelay.delayTime.value = 0.035;
        tail.connect(revDelay);
        revDelay.connect(wetGain);
        nodes.push(revDelay);
      }
      wetGain.connect(outMix);
      tail = outMix;
      nodes.push(dryGain, wetGain, outMix);
    } else if (type === "stereotool") {
      const panner = ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, fx.pan ?? 0));
      tail.connect(panner);
      tail = panner;
      nodes.push(panner);
    }
  }

  tail.connect(dest);
  return {
    input: entryGain,
    nodes,
    disconnect() {
      for (const n of nodes) {
        try {
          n.disconnect();
        } catch {
          // ignore
        }
      }
    },
  };
}
