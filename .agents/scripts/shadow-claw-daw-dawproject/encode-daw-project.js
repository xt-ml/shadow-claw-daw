/** @import { DawProject, DawProjectInput, DawTrack, DawNote, DawAudioClip, DawFxDevice, DawLabel, ZipEntryInput } from "../types.js" */
/** @import { XmlElementNode } from "./xml-element.js" */
import { PPQN } from "../shadow-claw-daw/ppqn.js";
import { beatsPerBar } from "../shadow-claw-daw/beats-per-bar.js";
import { encodeZip } from "../shadow-claw-daw-zip/encode-zip.js";
import { resolveTrackNotes } from "../shadow-claw-daw/resolve-track-notes.js";
import { serializeXmlDocument } from "./serialize-xml-document.js";
import { xmlElement } from "./xml-element.js";

/**
 * @typedef {object} EncodeDawProjectOptions
 * @property {number} [loops]
 * @property {boolean} [bakeMidiFx]
 * @property {boolean} [bakeSwing]
 * @property {Record<string, Uint8Array | ArrayBuffer | string>} [bouncedStems]
 */

/**
 * @typedef {DawAudioClip & {
 *   muted?: boolean,
 *   groupId?: string | number | null,
 *   stretchToMatchTempo?: boolean,
 *   sourceBpm?: number,
 *   sample?: string,
 * }} DawProjectAudioClip
 */

/**
 * @typedef {DawFxDevice & {
 *   name?: string,
 *   bands?: Array<{ type?: string, order?: number, freq?: number, gain?: number, q?: number }>,
 * }} DawProjectAudioFx
 */

/**
 * @typedef {Omit<DawTrack, "audioClips" | "automation"> & {
 *   type?: string,
 *   midiFx?: DawFxDevice[],
 *   audioFx?: DawProjectAudioFx[],
 *   audioClips?: DawProjectAudioClip[],
 *   automation?: Record<string, Array<{ time?: number, position?: number, value?: number }>>,
 * }} DawProjectTrack
 */

/**
 * @typedef {(DawProject | DawProjectInput) & {
 *   title?: string,
 *   tracks?: DawProjectTrack[],
 *   labels?: DawLabel[],
 * }} DawProjectLike
 */

/**
 * Encodes a ShadowClaw project into a .dawproject ZIP archive.
 *
 * @param {DawProjectLike} project - ShadowClaw project object to encode
 * @param {EncodeDawProjectOptions} [options={}] - Encoding options
 * @returns {ArrayBuffer} Encoded .dawproject ZIP archive buffer
 */
export function encodeDawProject(project, options = {}) {
  const bpm = Number(project.bpm) || 120;
  const name = project.name || project.title || "Untitled";
  const sigNum = project.signature?.[0] || 4;
  const sigDen = project.signature?.[1] || 4;
  const lengthBars = project.lengthBars || 1;
  const totalBeats = lengthBars * beatsPerBar([sigNum, sigDen]);
  /** @type {DawProjectTrack[]} */
  const tracks = project.tracks || [];

  // 1. Build metadata.xml
  const metaDoc = serializeXmlDocument(
    xmlElement("MetaData", {}, [
      xmlElement("Title", {}, [name]),
      xmlElement("Artist", {}, ["ShadowClaw DAW"]),
      xmlElement("Album", {}, [""]),
      xmlElement("OriginalArtist", {}, [""]),
      xmlElement("Songwriter", {}, [""]),
      xmlElement("Producer", {}, ["ShadowClaw Agent"]),
      xmlElement("Year", {}, [String(new Date().getFullYear())]),
      xmlElement("Genre", {}, ["Electronic"]),
      xmlElement("Comment", {}, ["Created with ShadowClaw DAW"]),
    ]),
  );

  // 2. Build Structure and Track Nodes
  let idCounter = 0;
  const nextId = () => `id${idCounter++}`;
  const encoder = new TextEncoder();
  /** @type {ZipEntryInput[]} */
  const extraFiles = [];

  const tempoId = nextId();
  const timeSigId = nextId();

  /** @type {XmlElementNode[]} */
  const structureTracks = [];
  /** @type {Map<string, { trackId: string, channelId: string }>} */
  const trackIdMap = new Map(); // track.id -> { trackId, channelId }
  const masterChannelId = nextId();

  tracks.forEach((track, idx) => {
    const tId = nextId();
    const chId = nextId();
    trackIdMap.set(track.id || `trk_${idx}`, { trackId: tId, channelId: chId });
    const safeTrackId = (track.id || `trk_${idx}`).replace(
      /[^a-zA-Z0-9_-]/g,
      "_",
    );

    const isDrums =
      track.type === "drums" || track.kind === "drums" || track.id === "drums";
    const volLinear = track.volume !== undefined ? track.volume : 0.8;
    const panNorm = track.pan !== undefined ? (track.pan + 1) / 2 : 0.5;

    const channelChildren = [
      xmlElement("Mute", {
        value: String(Boolean(track.mute)),
        id: nextId(),
        name: "Mute",
      }),
      xmlElement("Pan", {
        min: "0.000000",
        max: "1.000000",
        unit: "normalized",
        value: panNorm.toFixed(6),
        id: nextId(),
        name: "Pan",
      }),
      xmlElement("Volume", {
        min: "0.000000",
        max: "2.000000",
        unit: "linear",
        value: volLinear.toFixed(6),
        id: nextId(),
        name: "Volume",
      }),
    ];

    /** @type {XmlElementNode[]} */
    const deviceElements = [];

    // Save instrument params state
    if (track.params && Object.keys(track.params).length > 0) {
      const instPresetPath = `presets/inst_${safeTrackId}.json`;
      extraFiles.push({
        name: instPresetPath,
        data: encoder.encode(JSON.stringify(track.params, null, 2)),
      });
      deviceElements.push(
        xmlElement(
          "BuiltinDevice",
          {
            deviceRole: "instrument",
            deviceName: isDrums ? "Playfield" : "Vaporisateur",
            deviceVendor: "ShadowClaw",
            loaded: "true",
            id: nextId(),
          },
          [
            xmlElement("State", { path: instPresetPath, external: "false" }),
            xmlElement("Enabled", { value: "true", id: nextId() }),
          ],
        ),
      );
    }

    // Save MIDI FX state
    if (Array.isArray(track.midiFx) && track.midiFx.length > 0) {
      track.midiFx.forEach((fx, fxIdx) => {
        const midiFxPresetPath = `presets/midifx_${safeTrackId}_${fxIdx}.json`;
        extraFiles.push({
          name: midiFxPresetPath,
          data: encoder.encode(JSON.stringify(fx, null, 2)),
        });
        deviceElements.push(
          xmlElement(
            "BuiltinDevice",
            {
              deviceRole: "noteFX",
              deviceName: fx.type || "midiFx",
              deviceVendor: "ShadowClaw",
              loaded: "true",
              id: nextId(),
            },
            [
              xmlElement("State", {
                path: midiFxPresetPath,
                external: "false",
              }),
              xmlElement("Enabled", { value: "true", id: nextId() }),
            ],
          ),
        );
      });
    }

    // If track has audioFx (e.g. equalizer)
    if (Array.isArray(track.audioFx) && track.audioFx.length > 0) {
      for (const fx of track.audioFx) {
        if (fx.type === "equalizer") {
          const bands = (fx.bands || []).map((b) =>
            xmlElement(
              "Band",
              { type: b.type || "bell", order: String(b.order || 2) },
              [
                xmlElement("Freq", {
                  min: "20.000000",
                  max: "20000.000000",
                  unit: "hertz",
                  value: (b.freq || 1000).toFixed(6),
                  id: nextId(),
                }),
                xmlElement("Gain", {
                  min: "-30.000000",
                  max: "30.000000",
                  unit: "decibel",
                  value: (b.gain || 0).toFixed(6),
                  id: nextId(),
                }),
                xmlElement("Q", {
                  min: "0.100000",
                  max: "30.000000",
                  unit: "linear",
                  value: (b.q || 1.0).toFixed(6),
                  id: nextId(),
                }),
                xmlElement("Enabled", { value: "true", id: nextId() }),
              ],
            ),
          );
          deviceElements.push(
            xmlElement(
              "Equalizer",
              {
                deviceName: fx.name || "Equalizer",
                deviceRole: "audioFX",
                loaded: "true",
                id: nextId(),
              },
              [
                xmlElement("Enabled", { value: "true", id: nextId() }),
                ...bands,
              ],
            ),
          );
        } else {
          const fxPresetPath = `presets/fx_${safeTrackId}_${fx.id || fx.type}.json`;
          extraFiles.push({
            name: fxPresetPath,
            data: encoder.encode(JSON.stringify(fx, null, 2)),
          });
          deviceElements.push(
            xmlElement(
              "BuiltinDevice",
              {
                deviceRole: "audioFX",
                deviceName: fx.type || "audioFx",
                deviceVendor: "ShadowClaw",
                loaded: "true",
                id: nextId(),
              },
              [
                xmlElement("State", { path: fxPresetPath, external: "false" }),
                xmlElement("Enabled", { value: "true", id: nextId() }),
              ],
            ),
          );
        }
      }
    }

    if (deviceElements.length > 0) {
      channelChildren.unshift(xmlElement("Devices", {}, deviceElements));
    }

    structureTracks.push(
      xmlElement(
        "Track",
        {
          contentType: track.kind === "audio" ? "audio" : "notes",
          loaded: "true",
          id: tId,
          name: track.name || `Track ${idx + 1}`,
        },
        [
          xmlElement(
            "Channel",
            {
              audioChannels: "2",
              destination: masterChannelId,
              role: "regular",
              solo: String(Boolean(track.solo)),
              id: chId,
            },
            channelChildren,
          ),
        ],
      ),
    );
  });

  // Master Track in Structure
  const masterTrackId = nextId();
  const masterVol =
    project.master?.volume !== undefined ? project.master.volume : 0.8;
  structureTracks.push(
    xmlElement(
      "Track",
      {
        contentType: "audio notes",
        loaded: "true",
        id: masterTrackId,
        name: "Master",
      },
      [
        xmlElement(
          "Channel",
          {
            audioChannels: "2",
            role: "master",
            solo: "false",
            id: masterChannelId,
          },
          [
            xmlElement("Mute", { value: "false", id: nextId(), name: "Mute" }),
            xmlElement("Pan", {
              min: "0.000000",
              max: "1.000000",
              unit: "normalized",
              value: "0.500000",
              id: nextId(),
              name: "Pan",
            }),
            xmlElement("Volume", {
              min: "0.000000",
              max: "2.000000",
              unit: "linear",
              value: masterVol.toFixed(6),
              id: nextId(),
              name: "Volume",
            }),
          ],
        ),
      ],
    ),
  );

  // 3. Build Arrangement Lanes & Note Clips
  /** @type {XmlElementNode[]} */
  const arrangementLanes = [];

  tracks.forEach((track, idx) => {
    const ids = trackIdMap.get(track.id || `trk_${idx}`);
    if (!ids) return;

    /** @type {DawNote[]} */
    const resolvedNotes = resolveTrackNotes(
      /** @type {DawProject} */ (/** @type {unknown} */ (project)),
      /** @type {DawTrack} */ (/** @type {unknown} */ (track)),
      {
        loops: options.loops || 1,
        bakeMidiFx: options.bakeMidiFx !== false,
        bakeSwing: options.bakeSwing !== false,
      },
    );

    const noteElements = resolvedNotes.map((n) => {
      // Convert PPQN to beats
      const timeBeats = n.position / (PPQN.Quarter || 960);
      const durBeats = n.duration / (PPQN.Quarter || 960);
      const velNorm = n.velocity > 1 ? n.velocity / 127 : n.velocity || 0.8;
      return xmlElement("Note", {
        time: timeBeats.toFixed(6),
        duration: durBeats.toFixed(6),
        channel: "0",
        key: String(Math.round(n.pitch)),
        vel: velNorm.toFixed(6),
        rel: "0.787402",
      });
    });

    const clipId = nextId();
    const clipElem = xmlElement(
      "Clip",
      {
        time: "0.0",
        duration: totalBeats.toFixed(1),
        playStart: "0.0",
        loopStart: "0.0",
        loopDuration: totalBeats.toFixed(1),
        id: clipId,
      },
      [xmlElement("Notes", { id: nextId() }, noteElements)],
    );

    arrangementLanes.push(
      xmlElement("Lanes", { track: ids.trackId, id: nextId() }, [
        xmlElement("Clips", { id: nextId() }, [clipElem]),
      ]),
    );

    // Timeline Audio Clips (e.g. Vocal stems, samples, fades, envelopes)
    if (Array.isArray(track.audioClips) && track.audioClips.length > 0) {
      const audioClipElems = track.audioClips.map((ac) => {
        const audioClipId = nextId();
        /** @type {Record<string, string>} */
        const clipAttrs = {
          time: String(ac.time || 0.0),
          duration: String(ac.duration || totalBeats),
          contentTimeUnit: "beats",
          name: ac.name || "Audio Clip",
          id: audioClipId,
        };
        if (ac.offset !== undefined && Number(ac.offset) !== 0) {
          clipAttrs.playStart = String(ac.offset);
        }
        if (ac.gain !== undefined && Number(ac.gain) !== 1) {
          clipAttrs.gain = String(ac.gain);
        }
        if (
          (ac.fadeIn && Number(ac.fadeIn) > 0) ||
          (ac.fadeOut && Number(ac.fadeOut) > 0)
        ) {
          clipAttrs.fadeTimeUnit = "seconds";
          if (ac.fadeIn !== undefined) clipAttrs.fadeInTime = String(ac.fadeIn);
          if (ac.fadeOut !== undefined)
            clipAttrs.fadeOutTime = String(ac.fadeOut);
          if (ac.fadeInType) clipAttrs.fadeInType = String(ac.fadeInType);
          if (ac.fadeOutType) clipAttrs.fadeOutType = String(ac.fadeOutType);
        }
        if (ac.muted) clipAttrs.enable = "false";
        if (ac.color) clipAttrs.color = String(ac.color);
        if (ac.groupId !== undefined && ac.groupId !== null) {
          clipAttrs.groupId = String(ac.groupId);
        }
        if (ac.pitch !== undefined && Number(ac.pitch) !== 0) {
          clipAttrs.pitch = String(ac.pitch);
        }
        if (ac.speed !== undefined && Number(ac.speed) !== 1) {
          clipAttrs.speed = String(ac.speed);
        }
        if (ac.stretchToMatchTempo !== undefined) {
          clipAttrs.stretchToMatchTempo = String(
            Boolean(ac.stretchToMatchTempo),
          );
        }
        if (ac.sourceBpm !== undefined) {
          clipAttrs.sourceBpm = String(ac.sourceBpm);
        }

        const clipChildren = [
          xmlElement("Audio", {
            sample: ac.sample || "",
            duration: String(ac.duration || totalBeats),
            channels: "2",
            id: nextId(),
          }),
        ];
        if (Array.isArray(ac.gainEnvelope) && ac.gainEnvelope.length > 0) {
          clipChildren.push(
            xmlElement(
              "Points",
              { target: "gain", unit: "linear", id: nextId() },
              ac.gainEnvelope.map((pt) =>
                xmlElement("RealPoint", {
                  time: Number(pt.time || 0).toFixed(6),
                  value: Number(pt.value ?? 1).toFixed(6),
                  id: nextId(),
                }),
              ),
            ),
          );
        }

        return xmlElement("Clip", clipAttrs, clipChildren);
      });
      arrangementLanes.push(
        xmlElement("Lanes", { track: ids.trackId, id: nextId() }, [
          xmlElement("Clips", { id: nextId() }, audioClipElems),
        ]),
      );
    }

    // Continuous Parameter Automation Lanes (Points)
    if (track.automation && typeof track.automation === "object") {
      for (const [paramName, points] of Object.entries(track.automation)) {
        if (!Array.isArray(points) || points.length === 0) continue;
        const pointElements = points.map((pt) =>
          xmlElement("RealPoint", {
            time: Number(pt.time || 0).toFixed(6),
            value: Number(pt.value || 0).toFixed(6),
            id: nextId(),
          }),
        );
        arrangementLanes.push(
          xmlElement("Lanes", { track: ids.trackId, id: nextId() }, [
            xmlElement(
              "Points",
              {
                target: paramName,
                unit: paramName === "cutoff" ? "hertz" : "linear",
                id: nextId(),
              },
              pointElements,
            ),
          ]),
        );
      }
    }
  });

  // Master lane
  arrangementLanes.push(
    xmlElement("Lanes", { track: masterTrackId, id: nextId() }, [
      xmlElement("Clips", { id: nextId() }, []),
    ]),
  );

  // Project Markers / Labels
  const arrangementChildren = [
    xmlElement("Lanes", { timeUnit: "beats", id: nextId() }, arrangementLanes),
  ];
  if (Array.isArray(project.labels) && project.labels.length > 0) {
    arrangementChildren.push(
      xmlElement(
        "Markers",
        { id: nextId() },
        project.labels.map((lbl) => {
          const startBeat = Number(lbl.startBeat || 0);
          const endBeat = Math.max(startBeat, Number(lbl.endBeat ?? startBeat));
          /** @type {Record<string, string>} */
          const attrs = {
            id: lbl.id || nextId(),
            name: lbl.title || "Label",
            time: String(startBeat),
            duration: String(Number((endBeat - startBeat).toFixed(6))),
          };
          if (lbl.color) attrs.color = String(lbl.color);
          if (lbl.lowFrequency !== undefined) {
            attrs.lowFrequency = String(lbl.lowFrequency);
          }
          if (lbl.highFrequency !== undefined) {
            attrs.highFrequency = String(lbl.highFrequency);
          }
          return xmlElement("Marker", attrs);
        }),
      ),
    );
  }

  // 4. Assemble root Project Document
  const projectDoc = serializeXmlDocument(
    xmlElement("Project", { version: "1.0" }, [
      xmlElement("Application", { name: "ShadowClaw DAW", version: "1.0.0" }),
      xmlElement("Transport", {}, [
        xmlElement("Tempo", {
          min: "20.000000",
          max: "666.000000",
          unit: "bpm",
          value: bpm.toFixed(6),
          id: tempoId,
          name: "Tempo",
        }),
        xmlElement("TimeSignature", {
          numerator: String(sigNum),
          denominator: String(sigDen),
          id: timeSigId,
        }),
      ]),
      xmlElement("Structure", {}, structureTracks),
      xmlElement("Arrangement", { id: nextId() }, arrangementChildren),
    ]),
  );

  // 5. Package into ZIP
  if (options.bouncedStems && typeof options.bouncedStems === "object") {
    for (const [stemId, stemData] of Object.entries(options.bouncedStems)) {
      extraFiles.push({
        name: `samples/${stemId}.wav`,
        data: stemData,
      });
    }
  }

  const zipEntries = [
    { name: "metadata.xml", data: encoder.encode(metaDoc) },
    { name: "project.xml", data: encoder.encode(projectDoc) },
    ...extraFiles,
  ];

  return encodeZip(zipEntries);
}
