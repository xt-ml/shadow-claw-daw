import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { createMockShadowRoot } from "../../../../test/helpers/mock-dom.mjs";
import { mountMockComponent } from "../../../../test/helpers/mock-dom.mjs";
import { createScdawRestorer } from "../../../../test/helpers/create-scdaw-restorer.mjs";
import { scdaw } from "../../shadow-claw-daw-engine/scdaw.js";
import { ShadowClawDawSpectrum } from "./shadow-claw-daw-spectrum.js";

describe("shadow-claw-daw-spectrum", () => {
  let restoreScdaw;
  beforeEach(() => {
    restoreScdaw = createScdawRestorer();
  });
  afterEach(() => {
    restoreScdaw();
  });

  it("ShadowClawDawSpectrum resolves clips, renders FFT spectrum, and handles controls & pointermove", async () => {
    // Constructor with attachShadow present
    const origAttach = ShadowClawDawSpectrum.prototype.attachShadow;
    let attached = false;
    ShadowClawDawSpectrum.prototype.attachShadow = function () {
      attached = true;
      return createMockShadowRoot();
    };
    new ShadowClawDawSpectrum();
    assert.equal(attached, true);
    ShadowClawDawSpectrum.prototype.attachShadow = origAttach;

    // Guards when shadowRoot is null
    const unmounted = new ShadowClawDawSpectrum();
    unmounted.shadowRoot = null;
    unmounted.render();
    unmounted._attachListeners(44100);
    unmounted.disconnectedCallback();

    const spec = new ShadowClawDawSpectrum();
    const { shadowRoot } = mountMockComponent(spec);

    // 1. Project with no audio tracks
    scdaw.project.set({
      ...scdaw.project.get(),
      tracks: [{ id: "t-synth", name: "Lead", kind: "synth" }],
    });
    spec.connectedCallback();
    assert.ok(shadowRoot.innerHTML.includes("No audio clips"));

    // 2. Project with audio tracks & clips + mock sample buffer
    const pcm = new Float32Array(2048);
    for (let i = 0; i < pcm.length; i++) {
      pcm[i] = Math.sin((2 * Math.PI * 440 * i) / 44100);
    }
    scdaw.getSample = (key) =>
      key === "s1" ? { sampleRate: 44100, getChannelData: () => pcm } : null;

    scdaw.project.set({
      ...scdaw.project.get(),
      tracks: [
        { id: "t-synth", name: "Lead", kind: "synth" },
        {
          id: "t-empty-audio",
          name: "Empty Audio",
          kind: "audio",
          audioClips: [],
        },
        {
          id: "t-audio",
          name: "Vocals",
          kind: "audio",
          audioClips: [
            { id: "c1", name: "Take 1", sample: "s1" },
            { id: "c2", name: "Take 2", sampleKey: "missing" },
          ],
        },
      ],
    });
    scdaw.selectedTrackId.set("t-synth");
    await new Promise((r) => setTimeout(r, 10));
    assert.ok(shadowRoot.innerHTML.includes("Take 1"));

    // Change clip select (to c2, then empty)
    const clipSel = shadowRoot.getElementById("spec-clip-select");
    clipSel.value = "c2";
    clipSel.trigger("change");
    assert.equal(spec._selectedClipId, "c2");

    shadowRoot.getElementById("spec-clip-select").value = "";
    shadowRoot.getElementById("spec-clip-select").trigger("change");
    assert.equal(spec._selectedClipId, "c1"); // falls back to clips[0]

    // Change FFT select (valid and invalid fallback)
    const fftSel = shadowRoot.getElementById("spec-fft-select");
    fftSel.value = "1024";
    fftSel.trigger("change");
    assert.equal(spec._fftSize, 1024);
    shadowRoot.getElementById("spec-fft-select").value = "";
    shadowRoot.getElementById("spec-fft-select").trigger("change");
    assert.equal(spec._fftSize, 2048);

    // Change window select (valid and empty fallback)
    const winSel = shadowRoot.getElementById("spec-win-select");
    winSel.value = "hamming";
    winSel.trigger("change");
    assert.equal(spec._windowType, "hamming");
    shadowRoot.getElementById("spec-win-select").value = "";
    shadowRoot.getElementById("spec-win-select").trigger("change");
    assert.equal(spec._windowType, "hann");

    // Pointermove on plot in log scale
    const plotLog = shadowRoot.getElementById("spec-plot");
    plotLog.trigger("pointermove", { clientX: 300 });
    assert.ok(spec._cursorFreq > 20);
    assert.ok(shadowRoot.innerHTML.includes("Cursor:"));

    // Change scale to linear & pointermove
    const scaleSel = shadowRoot.getElementById("spec-scale-select");
    scaleSel.value = "linear";
    scaleSel.trigger("change");
    assert.equal(spec._scale, "linear");

    const plotLin = shadowRoot.getElementById("spec-plot");
    plotLin.trigger("pointermove", { clientX: 300 });
    assert.ok(spec._cursorFreq > 5000);

    // Pointermove when rect width is 0 (early return)
    const prevCursor = spec._cursorFreq;
    const plotZero = shadowRoot.getElementById("spec-plot");
    plotZero.getBoundingClientRect = () => ({ left: 0, width: 0 });
    plotZero.trigger("pointermove", { clientX: 100 });
    assert.equal(spec._cursorFreq, prevCursor);

    // Empty scale value fallback
    shadowRoot.getElementById("spec-scale-select").value = "";
    shadowRoot.getElementById("spec-scale-select").trigger("change");
    assert.equal(spec._scale, "log");

    // Selected audio track with empty clips
    scdaw.selectedTrackId.set("t-empty-audio");
    await new Promise((r) => setTimeout(r, 10));
    assert.ok(shadowRoot.innerHTML.includes("No audio clips"));

    spec.disconnectedCallback();
  });
});
