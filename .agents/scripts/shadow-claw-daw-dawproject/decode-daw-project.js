/** @import { DawProject, DawProjectInput, DawTrack, DawNote, DawFxDevice, DawLabel, FadeCurveType, GainEnvelopePoint, TimeSignature } from "../types.js" */
import { PPQN } from "../shadow-claw-daw/ppqn.js";
import { createProject } from "../shadow-claw-daw/create-project.js";
import { decodeZip } from "../shadow-claw-daw-zip/decode-zip.js";
import { parseXml } from "./parse-xml.js";

/**
 * @typedef {object} DecodedAudioClip
 * @property {string} [id]
 * @property {number} time
 * @property {number} duration
 * @property {number} offset
 * @property {number} gain
 * @property {string} sample
 * @property {string} name
 * @property {number} [fadeIn]
 * @property {number} [fadeOut]
 * @property {FadeCurveType | string} [fadeInType]
 * @property {FadeCurveType | string} [fadeOutType]
 * @property {boolean} [muted]
 * @property {string} [color]
 * @property {string} [groupId]
 * @property {number} [pitch]
 * @property {number} [speed]
 * @property {boolean} [stretchToMatchTempo]
 * @property {number} [sourceBpm]
 * @property {GainEnvelopePoint[]} [gainEnvelope]
 */

/**
 * @typedef {DawFxDevice & {
 *   name?: string,
 *   bands?: Array<{ type: string, order: number, freq: number, gain: number, q: number }>,
 * }} DecodedAudioFxDevice
 */

/**
 * @typedef {object} DecodedDawTrack
 * @property {string} id
 * @property {string} name
 * @property {string} type
 * @property {string} kind
 * @property {number} volume
 * @property {number} pan
 * @property {boolean} mute
 * @property {boolean} solo
 * @property {Record<string, any> | undefined} params
 * @property {DecodedAudioFxDevice[]} audioFx
 * @property {DawFxDevice[]} midiFx
 * @property {DawNote[]} notes
 * @property {DecodedAudioClip[]} [audioClips]
 * @property {Record<string, Array<{ time: number, value: number }>>} [automation]
 */

/**
 * Decodes a .dawproject ZIP archive into a ShadowClaw Project.
 *
 * @param {ArrayBuffer | Uint8Array} input - Raw .dawproject ZIP archive bytes
 * @param {Record<string, any>} [_options={}] - Optional decoding options
 * @returns {Promise<DawProject>} Decoded ShadowClaw Project
 */
export function decodeDawProject(input, _options = {}) {
  return (async () => {
    const entries = await decodeZip(input);
    const projEntry = entries.find((e) => e.name === "project.xml");
    if (!projEntry) {
      throw new Error("Invalid .dawproject: missing project.xml");
    }

    /** @type {Map<string, any>} */
    const presetsMap = new Map();
    for (const e of entries) {
      if (e.name.startsWith("presets/") && e.name.endsWith(".json")) {
        try {
          presetsMap.set(e.name, JSON.parse(new TextDecoder().decode(e.data)));
        } catch (_) {}
      }
    }

    const metaEntry = entries.find((e) => e.name === "metadata.xml");
    let title = "Imported DAWproject";
    if (metaEntry) {
      try {
        const metaXml = parseXml(new TextDecoder().decode(metaEntry.data));
        const titleNode = metaXml.children?.find((c) => c.tag === "Title");
        if (titleNode && titleNode.text) title = titleNode.text;
      } catch (_) {}
    }

    const xml = parseXml(new TextDecoder().decode(projEntry.data));
    if (xml.tag !== "Project") {
      throw new Error(`Invalid DAWproject root tag: ${xml.tag}`);
    }

    // 1. Read Transport
    let bpm = 120;
    /** @type {TimeSignature} */
    let signature = [4, 4];

    const transport = xml.children?.find((c) => c.tag === "Transport");
    if (transport && transport.children) {
      const tempo = transport.children.find((c) => c.tag === "Tempo");
      if (tempo && tempo.attributes.value) {
        bpm = Math.round(parseFloat(tempo.attributes.value));
      }
      const timeSig = transport.children.find((c) => c.tag === "TimeSignature");
      if (timeSig) {
        const num = parseInt(timeSig.attributes.numerator || "4", 10);
        const den = parseInt(timeSig.attributes.denominator || "4", 10);
        signature = [num, den];
      }
    }

    // 2. Read Tracks from Structure
    const structure = xml.children?.find((c) => c.tag === "Structure");
    /** @type {Map<string, DecodedDawTrack>} */
    const tracksById = new Map();
    /** @type {DecodedDawTrack[]} */
    const tracksList = [];

    if (structure && structure.children) {
      for (const trackNode of structure.children.filter(
        (c) => c.tag === "Track",
      )) {
        const tId = trackNode.attributes.id;
        const name = trackNode.attributes.name || "Track";
        const channel = trackNode.children?.find((c) => c.tag === "Channel");
        const role = channel?.attributes.role || "regular";

        if (role === "master") continue; // Skip master track from track list

        let volume = 0.8;
        let pan = 0;
        let mute = false;
        const solo = channel?.attributes.solo === "true";
        /** @type {Record<string, any> | undefined} */
        let trackParams = undefined;
        /** @type {DecodedAudioFxDevice[]} */
        const audioFx = [];
        /** @type {DawFxDevice[]} */
        const midiFx = [];

        if (channel && channel.children) {
          const volNode = channel.children.find((c) => c.tag === "Volume");
          if (volNode && volNode.attributes.value)
            volume = parseFloat(volNode.attributes.value);

          const panNode = channel.children.find((c) => c.tag === "Pan");
          if (panNode && panNode.attributes.value) {
            // Normalized 0..1 to -1..1
            pan = parseFloat(panNode.attributes.value) * 2 - 1;
          }

          const muteNode = channel.children.find((c) => c.tag === "Mute");
          if (muteNode && muteNode.attributes.value)
            mute = muteNode.attributes.value === "true";

          // Check for Devices / Equalizer / BuiltinDevice states
          const devicesNode = channel.children.find((c) => c.tag === "Devices");
          if (devicesNode && devicesNode.children) {
            for (const dev of devicesNode.children) {
              if (dev.tag === "Equalizer") {
                const bands = (dev.children || [])
                  .filter((b) => b.tag === "Band")
                  .map((b) => {
                    const freqNode = b.children?.find((c) => c.tag === "Freq");
                    const gainNode = b.children?.find((c) => c.tag === "Gain");
                    const qNode = b.children?.find((c) => c.tag === "Q");
                    return {
                      type: b.attributes.type || "bell",
                      order: parseInt(b.attributes.order || "2", 10),
                      freq: freqNode
                        ? parseFloat(freqNode.attributes.value || "1000")
                        : 1000,
                      gain: gainNode
                        ? parseFloat(gainNode.attributes.value || "0")
                        : 0,
                      q: qNode
                        ? parseFloat(qNode.attributes.value || "1.0")
                        : 1.0,
                    };
                  });

                audioFx.push({
                  id: dev.attributes.id || "eq",
                  type: "equalizer",
                  name: dev.attributes.deviceName || "Equalizer",
                  bands,
                });
              } else if (dev.tag === "BuiltinDevice" || dev.tag === "Device") {
                const stateNode = dev.children?.find((c) => c.tag === "State");
                const statePath = stateNode?.attributes?.path;
                const role = dev.attributes.deviceRole;
                if (statePath && presetsMap.has(statePath)) {
                  const data = presetsMap.get(statePath);
                  if (role === "instrument") {
                    trackParams = data;
                  } else if (role === "noteFX") {
                    midiFx.push(data);
                  } else if (role === "audioFX") {
                    audioFx.push(data);
                  }
                }
              }
            }
          }
        }

        const contentType = String(trackNode.attributes.contentType || "");
        const isAudio = contentType === "audio";
        const isDrums = /drum|percussion|beat/i.test(name);
        const trackKind = isAudio ? "audio" : isDrums ? "drums" : "synth";
        /** @type {DecodedDawTrack} */
        const trackObj = {
          id: tId,
          name,
          type: trackKind,
          kind: trackKind,
          volume,
          pan,
          mute,
          solo,
          params: trackParams,
          audioFx,
          midiFx,
          notes: [],
          ...(isAudio ? { audioClips: [] } : {}),
        };

        tracksById.set(tId, trackObj);
        tracksList.push(trackObj);
      }
    }

    // 3. Read Arrangement Clips & Notes
    const arrangement = xml.children?.find((c) => c.tag === "Arrangement");
    const rootLanes = arrangement?.children?.find((c) => c.tag === "Lanes");

    if (rootLanes && rootLanes.children) {
      for (const lane of rootLanes.children.filter((c) => c.tag === "Lanes")) {
        const trackId = lane.attributes.track;
        const trackObj = tracksById.get(trackId);
        if (!trackObj) continue;

        const pointsNode = lane.children?.find((c) => c.tag === "Points");
        if (pointsNode && pointsNode.children) {
          const targetParam = pointsNode.attributes.target || "volume";
          const pts = pointsNode.children
            .filter((c) => c.tag === "RealPoint" || c.tag === "Point")
            .map((p) => ({
              time: parseFloat(p.attributes.time || "0"),
              value: parseFloat(p.attributes.value || "0"),
            }))
            .sort((a, b) => a.time - b.time);

          if (!trackObj.automation) trackObj.automation = {};
          trackObj.automation[targetParam] = pts;
        }

        const clipsNode = lane.children?.find((c) => c.tag === "Clips");
        if (!clipsNode || !clipsNode.children) continue;

        for (const clip of clipsNode.children.filter((c) => c.tag === "Clip")) {
          const audioNode = clip.children?.find((c) => c.tag === "Audio");
          if (audioNode) {
            if (!trackObj.audioClips) trackObj.audioClips = [];
            if (trackObj.notes.length === 0) {
              trackObj.kind = "audio";
              trackObj.type = "audio";
            }
            /** @type {DecodedAudioClip} */
            const clipObj = {
              id: clip.attributes.id || undefined,
              time: parseFloat(clip.attributes.time || "0"),
              duration: parseFloat(
                clip.attributes.duration ||
                  audioNode.attributes.duration ||
                  "4",
              ),
              offset: parseFloat(clip.attributes.playStart || "0") || 0,
              gain:
                clip.attributes.gain !== undefined
                  ? parseFloat(clip.attributes.gain)
                  : 1.0,
              sample: audioNode.attributes.sample || "",
              name: clip.attributes.name || "Audio Clip",
            };
            if (clip.attributes.fadeInTime !== undefined) {
              clipObj.fadeIn = parseFloat(clip.attributes.fadeInTime) || 0;
            }
            if (clip.attributes.fadeOutTime !== undefined) {
              clipObj.fadeOut = parseFloat(clip.attributes.fadeOutTime) || 0;
            }
            if (clip.attributes.fadeInType) {
              clipObj.fadeInType = clip.attributes.fadeInType;
            }
            if (clip.attributes.fadeOutType) {
              clipObj.fadeOutType = clip.attributes.fadeOutType;
            }
            if (clip.attributes.enable === "false") {
              clipObj.muted = true;
            }
            if (clip.attributes.color) {
              clipObj.color = clip.attributes.color;
            }
            if (clip.attributes.groupId !== undefined) {
              clipObj.groupId = clip.attributes.groupId;
            }
            if (clip.attributes.pitch !== undefined) {
              clipObj.pitch = parseFloat(clip.attributes.pitch);
            }
            if (clip.attributes.speed !== undefined) {
              clipObj.speed = parseFloat(clip.attributes.speed);
            }
            if (clip.attributes.stretchToMatchTempo !== undefined) {
              clipObj.stretchToMatchTempo =
                clip.attributes.stretchToMatchTempo === "true";
            }
            if (clip.attributes.sourceBpm !== undefined) {
              clipObj.sourceBpm = parseFloat(clip.attributes.sourceBpm);
            }
            const envNode = clip.children?.find(
              (c) => c.tag === "Points" && c.attributes.target === "gain",
            );
            if (envNode && Array.isArray(envNode.children)) {
              clipObj.gainEnvelope = envNode.children
                .filter((c) => c.tag === "RealPoint" || c.tag === "Point")
                .map((pt) => ({
                  time: parseFloat(pt.attributes.time || "0"),
                  value: parseFloat(pt.attributes.value ?? "1"),
                }));
            }
            trackObj.audioClips.push(clipObj);
          }

          const clipTimeBeats = parseFloat(clip.attributes.time || "0");
          const notesNode = clip.children?.find((c) => c.tag === "Notes");
          if (!notesNode || !notesNode.children) continue;

          for (const noteNode of notesNode.children.filter(
            (c) => c.tag === "Note",
          )) {
            const noteTimeBeats = parseFloat(noteNode.attributes.time || "0");
            const noteDurBeats = parseFloat(
              noteNode.attributes.duration || "0.25",
            );
            const pitch = parseInt(noteNode.attributes.key || "60", 10);
            const vel = parseFloat(noteNode.attributes.vel || "0.8");

            const absTimeBeats = clipTimeBeats + noteTimeBeats;
            const positionPpqn = Math.round(
              absTimeBeats * (PPQN.Quarter || 960),
            );
            const durationPpqn = Math.max(
              60,
              Math.round(noteDurBeats * (PPQN.Quarter || 960)),
            );
            const velocity = Math.min(
              127,
              Math.max(1, Math.round(vel > 1 ? vel : vel * 127)),
            );

            trackObj.notes.push({
              position: positionPpqn,
              duration: durationPpqn,
              pitch,
              velocity,
            });
          }
        }
        trackObj.notes.sort((a, b) => a.position - b.position);
      }
    }

    // 4. Read Project Markers / Labels
    /** @type {DawLabel[]} */
    const labels = [];
    const markersNode = arrangement?.children?.find((c) => c.tag === "Markers");
    if (markersNode && Array.isArray(markersNode.children)) {
      for (const m of markersNode.children.filter((c) => c.tag === "Marker")) {
        const startBeat = parseFloat(m.attributes.time || "0") || 0;
        const durBeat = parseFloat(m.attributes.duration || "0") || 0;
        /** @type {DawLabel} */
        const lbl = {
          id: m.attributes.id || "",
          title: m.attributes.name || "Label",
          startBeat,
          endBeat: Number((startBeat + Math.max(0, durBeat)).toFixed(6)),
        };
        if (!m.attributes.id) {
          lbl.id = /** @type {any} */ (undefined);
        }
        if (m.attributes.color) lbl.color = m.attributes.color;
        if (m.attributes.lowFrequency !== undefined) {
          lbl.lowFrequency = parseFloat(m.attributes.lowFrequency);
        }
        if (m.attributes.highFrequency !== undefined) {
          lbl.highFrequency = parseFloat(m.attributes.highFrequency);
        }
        labels.push(lbl);
      }
    }

    /** @type {DawProjectInput} */
    const projectInput = {
      name: title,
      bpm,
      signature,
      labels,
      tracks: /** @type {DawTrack[]} */ (/** @type {unknown} */ (tracksList)),
    };
    return /** @type {DawProject} */ (
      createProject(/** @type {any} */ (projectInput))
    );
  })();
}
