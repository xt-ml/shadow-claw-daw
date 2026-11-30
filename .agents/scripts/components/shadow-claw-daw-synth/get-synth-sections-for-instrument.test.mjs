import test from "node:test";
import assert from "node:assert/strict";
import { getSynthSectionsForInstrument } from "./get-synth-sections-for-instrument.js";

test("getSynthSectionsForInstrument", () => {
  const defaultSections = getSynthSectionsForInstrument();
  assert.equal(defaultSections.length, 4);
  assert.equal(defaultSections[0].label, "🎛️ Oscillators & Core");
  assert.equal(
    getSynthSectionsForInstrument("tubular")[0].label,
    "🎛️ Macro & Pitch",
  );
  assert.equal(
    getSynthSectionsForInstrument("TUBULAR")[0].label,
    "🎛️ Macro & Pitch",
  );
  assert.equal(
    getSynthSectionsForInstrument("")[0].label,
    "🎛️ Oscillators & Core",
  );
});
