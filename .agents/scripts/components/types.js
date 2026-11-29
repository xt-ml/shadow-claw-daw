/**
 * .agents/scripts/components/types.js
 *
 * Shared JSDoc UI component and custom element type definitions for ShadowClaw DAW.
 */

/** @import { DawAudioClip, DawLabel } from "../types.js" */

// ---------------------------------------------------------------------------
// Custom Element DOM Interfaces
// ---------------------------------------------------------------------------

/**
 * @typedef {HTMLElement & {
 *   open?: boolean,
 *   returnValue?: string,
 *   showModal?: () => void,
 *   close?: (returnValue?: string) => void,
 * }} ShadowClawDialogElement
 */

/**
 * @typedef {HTMLElement & {
 *   value: number,
 *   min: number,
 *   max: number,
 *   step: number,
 *   unit: string,
 *   label: string,
 *   _isDragging?: boolean,
 * }} DawKnobElement
 */

/**
 * @typedef {HTMLElement & {
 *   orientation?: string,
 *   value?: number,
 *   min?: number,
 *   max?: number,
 *   invert?: boolean,
 *   addCleanup?: (cleanup: () => void) => void,
 * }} DawResizeHandleElement
 */

/**
 * @typedef {HTMLElement & {
 *   value?: string | number,
 *   min?: string | number,
 *   max?: string | number,
 *   _isDragging?: boolean,
 * }} DawSliderElement
 */

// ---------------------------------------------------------------------------
// Browser, Devices & Editor Types
// ---------------------------------------------------------------------------

/**
 * @typedef {object} BrowserItem
 * @property {string} id
 * @property {string} name
 * @property {string} category
 * @property {string} [kind]
 * @property {string} [instrument]
 * @property {string} [description]
 * @property {Record<string, any>} [params]
 * @property {string} [presetId]
 * @property {string} [templateId]
 * @property {string} [fxType]
 */

/**
 * @typedef {object} DeviceChainItem
 * @property {string} id
 * @property {string} name
 * @property {string} category
 * @property {string} kind
 * @property {boolean} [bypass]
 * @property {Record<string, any>} params
 * @property {number} [fxIndex]
 * @property {boolean} [isInstrument]
 */

/**
 * @typedef {object} ChordOption
 * @property {string} id
 * @property {string} label
 * @property {string} root
 * @property {"maj" | "min" | string} quality
 */

/**
 * @typedef {object} SynthEngineOption
 * @property {string} id
 * @property {string} name
 * @property {string} [description]
 */

/**
 * @typedef {object} PianoKeyDescriptor
 * @property {number} pitch
 * @property {string} noteName
 * @property {boolean} isBlack
 * @property {number} [whiteIndex]
 * @property {number} [leftPct]
 */

// ---------------------------------------------------------------------------
// Timeline Helper Types
// ---------------------------------------------------------------------------

/**
 * @typedef {object} TimelineTick
 * @property {number} beat
 * @property {number} ppqn
 * @property {boolean} isBar
 * @property {number} bar
 * @property {number} beatInBar
 * @property {number} leftPct
 */

/**
 * @typedef {object} LabelLayoutItem
 * @property {DawLabel} label
 * @property {number} leftPct
 * @property {number} widthPct
 * @property {boolean} isRegion
 */

/**
 * @typedef {object} ClipOverlapItem
 * @property {DawAudioClip} clip
 * @property {number} lane
 * @property {number} laneCount
 * @property {number} overlapCount
 * @property {boolean} hasOverlap
 */

/**
 * @typedef {object} ClipDragOptions
 * @property {number} startBeat
 * @property {number} deltaX
 * @property {number} laneWidth
 * @property {number} totalBeats
 * @property {number} [snap]
 * @property {"grid" | "magnetic" | "off" | string} [snapMode]
 * @property {number} [snapThresholdPx]
 * @property {boolean} [shiftKey]
 */

/**
 * @typedef {object} ClipResizeOptions
 * @property {"left" | "right"} edge
 * @property {number} startTime
 * @property {number} duration
 * @property {number} [offset]
 * @property {number} deltaX
 * @property {number} laneWidth
 * @property {number} totalBeats
 * @property {number} bpm
 * @property {number} [snap]
 * @property {boolean} [shiftKey]
 */

/**
 * @typedef {object} ClipResizeResult
 * @property {number} time
 * @property {number} duration
 * @property {number} offset
 */

/**
 * @typedef {object} ClipNudgeOptions
 * @property {string} key
 * @property {number} startTime
 * @property {number} duration
 * @property {number} [offset]
 * @property {number} totalBeats
 * @property {number} [bpm]
 * @property {boolean} [shiftKey]
 * @property {boolean} [altKey]
 */

/**
 * @typedef {object} ClipFadeDragOptions
 * @property {"fade-in" | "fade-out"} [edge]
 * @property {number} [deltaX]
 * @property {number} [clipWidthPx]
 * @property {number} [clipDurSec]
 * @property {number} [currentFadeSec]
 * @property {number} [otherFadeSec]
 * @property {boolean} [shiftKey]
 */

// ---------------------------------------------------------------------------
// Wave Editor, Spectrum, Transport & Workbench Types
// ---------------------------------------------------------------------------

/**
 * @typedef {object} WaveSelection
 * @property {number} startSec
 * @property {number} endSec
 * @property {number} [lengthSec]
 * @property {number} [lowFreq]
 * @property {number} [highFreq]
 */

/**
 * @typedef {object} WaveViewport
 * @property {number} startSec
 * @property {number} endSec
 * @property {number} durationSec
 * @property {number} zoom
 */

/**
 * @typedef {object} WavePlayheadState
 * @property {boolean} visible
 * @property {number} sec
 * @property {number} pct
 */

/**
 * @typedef {object} WaveformEnvelope
 * @property {Float32Array} mins
 * @property {Float32Array} maxs
 * @property {Float32Array} rms
 * @property {number} buckets
 */

/**
 * @typedef {object} TelemetryStatus
 * @property {string} audioLabel
 * @property {string} audioClass
 * @property {string} transportText
 * @property {string} positionText
 * @property {string} bpmText
 * @property {string} trackText
 * @property {string} midiSummary
 * @property {string} errorSummary
 */

/**
 * @typedef {object} WorkbenchResponsiveLayout
 * @property {string} mode
 * @property {boolean} showBrowser
 * @property {boolean} showMixer
 * @property {string} editorMode
 * @property {boolean} showBottomDock
 * @property {boolean} showTransportCompact
 */

/**
 * @typedef {object} RecordingErrorDialogData
 * @property {string} title
 * @property {string} message
 * @property {string[]} hints
 * @property {string} rawMessage
 */

export {};
