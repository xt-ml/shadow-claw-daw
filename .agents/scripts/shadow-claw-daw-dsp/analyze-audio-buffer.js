/**
 * Analyzes an audio buffer (peak dBFS, RMS dBFS, crest factor, clipping, frequency balance, and suggestions).
 * Ported concepts from claw-daw audio/metering and openDAW rms/analyser.
 *
 * @param {object} options
 * @param {Float32Array} options.left - Left channel audio data.
 * @param {Float32Array} [options.right] - Right channel audio data.
 * @param {number} [options.sampleRate=44100] - Sample rate.
 * @returns {Record<string, any>} Analysis report with metrics and actionable suggestions.
 */
export function analyzeAudioBuffer({ left, right, sampleRate = 44100 }) {
  if (!left || left.length === 0) {
    return {
      ok: false,
      error: "Empty or invalid audio buffer",
    };
  }

  const numFrames = left.length;
  const hasRight = right && right.length === numFrames;

  let maxL = 0;
  let maxR = 0;
  let sumSqL = 0;
  let sumSqR = 0;
  let clippedCount = 0;

  let lowEnergy = 0;
  let midEnergy = 0;
  let highEnergy = 0;

  // Single-pole filters for 3-band energy partitioning:
  // Low cutoff ~ 250 Hz, High cutoff ~ 4 kHz
  const dt = 1.0 / sampleRate;
  const rcLow = 1.0 / (2.0 * Math.PI * 250);
  const alphaLow = dt / (rcLow + dt);
  const rcHigh = 1.0 / (2.0 * Math.PI * 4000);
  const alphaHigh = rcHigh / (rcHigh + dt);

  let prevLowL = 0;
  let prevHighInL = 0;
  let prevHighOutL = 0;

  for (let i = 0; i < numFrames; i++) {
    const sL = left[i];
    const absL = Math.abs(sL);
    if (absL > maxL) maxL = absL;
    sumSqL += sL * sL;
    if (absL >= 0.999) clippedCount++;

    if (hasRight) {
      const sR = right[i];
      const absR = Math.abs(sR);
      if (absR > maxR) maxR = absR;
      sumSqR += sR * sR;
      if (absR >= 0.999) clippedCount++;
    }

    // Band energy estimation (Left channel)
    prevLowL += alphaLow * (sL - prevLowL);
    lowEnergy += prevLowL * prevLowL;

    prevHighOutL = alphaHigh * (prevHighOutL + sL - prevHighInL);
    prevHighInL = sL;
    highEnergy += prevHighOutL * prevHighOutL;

    const midSample = sL - prevLowL - prevHighOutL;
    midEnergy += midSample * midSample;
  }

  const peak = Math.max(maxL, maxR || maxL);
  const totalChannels = hasRight ? 2 : 1;
  const rms = Math.sqrt((sumSqL + sumSqR) / (totalChannels * numFrames));

  const peakDb = peak > 1e-6 ? 20 * Math.log10(peak) : -96.0;
  const rmsDb = rms > 1e-6 ? 20 * Math.log10(rms) : -96.0;
  const crestFactorDb = Math.max(0, peakDb - rmsDb);

  const totalBand = Math.max(1e-6, lowEnergy + midEnergy + highEnergy);
  const bandBalance = {
    low: Math.round((lowEnergy / totalBand) * 100) / 100,
    mid: Math.round((midEnergy / totalBand) * 100) / 100,
    high: Math.round((highEnergy / totalBand) * 100) / 100,
  };

  // Multi-frame 512-point Hann-windowed DFT for accurate 5-band energy & spectral centroid
  const fftSize = Math.min(512, numFrames);
  const halfBins = Math.floor(fftSize / 2);
  let eSub = 0,
    eLow = 0,
    eMid = 0,
    eHighMid = 0,
    eHigh = 0;
  let weightedFreqSum = 0;
  let magSum = 0;

  if (fftSize >= 64 && peak > 1e-5) {
    const numWindows = Math.min(
      6,
      Math.max(1, Math.floor(numFrames / fftSize)),
    );
    const step = Math.max(
      1,
      Math.floor((numFrames - fftSize) / Math.max(1, numWindows)),
    );
    for (let w = 0; w < numWindows; w++) {
      const start = Math.min(numFrames - fftSize, w * step);
      let winRms = 0;
      for (let n = 0; n < fftSize; n++) {
        const s = left[start + n];
        winRms += s * s;
      }
      if (winRms / fftSize < 1e-7) continue;

      for (let k = 1; k < halfBins; k++) {
        let re = 0,
          im = 0;
        const omega = (-2 * Math.PI * k) / fftSize;
        for (let n = 0; n < fftSize; n++) {
          const hann = 0.5 * (1 - Math.cos((2 * Math.PI * n) / (fftSize - 1)));
          const s = left[start + n] * hann;
          const angle = omega * n;
          re += s * Math.cos(angle);
          im += s * Math.sin(angle);
        }
        const power = re * re + im * im;
        const mag = Math.sqrt(power);
        const freq = (k * sampleRate) / fftSize;
        weightedFreqSum += freq * mag;
        magSum += mag;

        if (freq < 90) eSub += power;
        else if (freq < 400) eLow += power;
        else if (freq < 1200) eMid += power;
        else if (freq < 4000) eHighMid += power;
        else eHigh += power;
      }
    }
  }

  const total5 = Math.max(1e-9, eSub + eLow + eMid + eHighMid + eHigh);
  const bandEnergy = {
    sub: Math.round((eSub / total5) * 1000) / 1000,
    low: Math.round((eLow / total5) * 1000) / 1000,
    mid: Math.round((eMid / total5) * 1000) / 1000,
    highMid: Math.round((eHighMid / total5) * 1000) / 1000,
    high: Math.round((eHigh / total5) * 1000) / 1000,
  };
  const spectralCentroidHz =
    magSum > 1e-6 ? Math.round((weightedFreqSum / magSum) * 10) / 10 : 0;

  // Estimate pitch in early sustain window vs tail window to measure pitch sag
  function detectWindowPitch(startFrame, endFrame) {
    const span = endFrame - startFrame;
    if (span < 256) return 0;
    const minLag = Math.max(8, Math.floor(sampleRate / 2200));
    const maxLag = Math.min(Math.floor(span / 2), Math.floor(sampleRate / 70));
    let bestLag = 0;
    let bestCorr = 0;
    const winLen = Math.min(512, span - maxLag);
    if (winLen < 64) return 0;

    let e0 = 0;
    for (let i = 0; i < winLen; i++) {
      const s = left[startFrame + i];
      e0 += s * s;
    }
    if (e0 < 1e-6) return 0;

    for (let lag = minLag; lag <= maxLag; lag++) {
      let c = 0;
      let eLag = 0;
      for (let i = 0; i < winLen; i++) {
        const a = left[startFrame + i];
        const b = left[startFrame + i + lag];
        c += a * b;
        eLag += b * b;
      }
      const norm = Math.sqrt(e0 * Math.max(1e-9, eLag));
      const r = norm > 1e-6 ? c / norm : 0;
      if (r > bestCorr) {
        bestCorr = r;
        bestLag = lag;
      }
    }
    return bestLag > 0 && bestCorr > 0.25 ? sampleRate / bestLag : 0;
  }

  // Find active bounds (above 5% of peak)
  let firstActive = 0;
  let lastActive = numFrames - 1;
  const activeThresh = Math.max(1e-4, peak * 0.06);
  for (let i = 0; i < numFrames; i++) {
    if (Math.abs(left[i]) >= activeThresh) {
      firstActive = i;
      break;
    }
  }
  for (let i = numFrames - 1; i >= firstActive; i--) {
    if (Math.abs(left[i]) >= activeThresh) {
      lastActive = i;
      break;
    }
  }
  const activeSpan = Math.max(1, lastActive - firstActive);
  const startPitchHz = detectWindowPitch(
    firstActive + Math.floor(activeSpan * 0.08),
    firstActive + Math.floor(activeSpan * 0.45),
  );
  const endPitchHz = detectWindowPitch(
    firstActive + Math.floor(activeSpan * 0.8),
    lastActive,
  );
  const estimatedPitchHz = startPitchHz || endPitchHz || 0;
  const pitchSagSemitones =
    startPitchHz > 20 && endPitchHz > 20
      ? Math.round(12 * Math.log2(endPitchHz / startPitchHz) * 100) / 100
      : 0;

  /** @type {string[]} */
  const suggestions = [];
  const clipping = clippedCount > 0;

  if (clipping) {
    suggestions.push(
      `Clipping detected (${clippedCount} samples >= 0 dBFS): reduce master volume or engage master limiter.`,
    );
  } else if (peakDb > -0.3) {
    suggestions.push(
      `Peak level is hot (${peakDb.toFixed(2)} dBFS): consider lowering master fader by ${(peakDb - -0.3).toFixed(1)} dB to prevent ISP inter-sample peaks.`,
    );
  } else {
    suggestions.push(
      `Master headroom is clean (${peakDb.toFixed(2)} dBFS peak) with zero clipping.`,
    );
  }

  if (rmsDb < -22.0) {
    suggestions.push(
      `Mix is quiet (${rmsDb.toFixed(1)} dBFS RMS): raise track faders or increase master bus compression to target -14 dBFS.`,
    );
  } else if (rmsDb > -10.0) {
    suggestions.push(
      `Mix is heavily squashed (${rmsDb.toFixed(1)} dBFS RMS): back off master compression to recover dynamic range.`,
    );
  }

  if (bandBalance.low > 0.45) {
    suggestions.push(
      `Bass energy is prominent (${Math.round(bandBalance.low * 100)}%): apply HPF below 80Hz on rhythm guitars and synths to clean mud.`,
    );
  }

  const summary = [
    `Peak: ${peakDb.toFixed(2)} dBFS | RMS: ${rmsDb.toFixed(2)} dBFS | Dynamic Range: ${crestFactorDb.toFixed(2)} dB`,
    `Centroid: ${spectralCentroidHz.toFixed(0)} Hz | Bands: Low ${Math.round(bandBalance.low * 100)}% | Mid ${Math.round(bandBalance.mid * 100)}% | High ${Math.round(bandBalance.high * 100)}%`,
    clipping
      ? `WARNING: ${clippedCount} clipped samples`
      : `Status: Clean headroom`,
  ].join(" | ");

  return {
    ok: true,
    peakDb: Math.round(peakDb * 100) / 100,
    rmsDb: Math.round(rmsDb * 100) / 100,
    crestFactorDb: Math.round(crestFactorDb * 100) / 100,
    clipping,
    clippedSampleCount: clippedCount,
    spectralCentroidHz,
    bandBalance,
    bandEnergy,
    estimatedPitchHz: Math.round(estimatedPitchHz * 10) / 10,
    startPitchHz: Math.round(startPitchHz * 10) / 10,
    endPitchHz: Math.round(endPitchHz * 10) / 10,
    pitchSagSemitones,
    summary,
    suggestions,
  };
}
