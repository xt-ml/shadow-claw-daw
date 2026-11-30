export function makeSine(freq, sampleRate, durationSec, amp = 0.6) {
  const len = Math.round(sampleRate * durationSec);
  const out = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    out[i] = amp * Math.sin((2 * Math.PI * freq * i) / sampleRate);
  }
  return out;
}

export function makeFakeAudioBuffer(channels, sampleRate = 44100) {
  return {
    sampleRate,
    numberOfChannels: channels.length,
    length: channels[0]?.length || 0,
    getChannelData(i = 0) {
      return channels[i];
    },
  };
}

export async function withPatched(obj, patches, fn) {
  const saved = new Map();
  for (const [k, v] of Object.entries(patches)) {
    saved.set(k, {
      hadOwn: Object.prototype.hasOwnProperty.call(obj, k),
      desc: Object.getOwnPropertyDescriptor(obj, k),
    });
    Object.defineProperty(obj, k, {
      value: v,
      writable: true,
      configurable: true,
      enumerable: true,
    });
  }
  try {
    return await fn();
  } finally {
    for (const [k, info] of saved.entries()) {
      if (info.hadOwn && info.desc) {
        Object.defineProperty(obj, k, info.desc);
      } else {
        delete obj[k];
      }
    }
  }
}

export function flushMicrotasks() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}
