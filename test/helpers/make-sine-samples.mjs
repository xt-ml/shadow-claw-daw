export function makeSine(len, freq = 440, sr = 44100, amp = 0.5) {
  const buf = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    buf[i] = Math.sin((2 * Math.PI * freq * i) / sr) * amp;
  }
  return buf;
}
