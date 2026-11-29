/**
 * .agents/scripts/types.js
 *
 * Shared JSDoc domain type definitions for ShadowClaw DAW scripts.
 */

/** @import { DawEngine } from "./shadow-claw-daw-engine/shadow-claw-daw-engine.js" */

// ---------------------------------------------------------------------------
// Project & Musical Model
// ---------------------------------------------------------------------------

/** @typedef {[number, number]} TimeSignature */

/**
 * @typedef {object} TempoMapEntry
 * @property {number} pulse
 * @property {number} bpm
 */

/**
 * @typedef {object} SignatureMapEntry
 * @property {number} bar
 * @property {TimeSignature} signature
 */

/**
 * @typedef {object} DawNote
 * @property {number} position
 * @property {number} duration
 * @property {number} pitch
 * @property {number} velocity
 * @property {string} [id]
 * @property {number} [probability]
 */

/**
 * @typedef {object} GainEnvelopePoint
 * @property {number} time
 * @property {number} value
 */

/** @typedef {"linear" | "logarithmic" | "s-curve" | "exponential"} FadeCurveType */

/**
 * @typedef {object} DawAudioClip
 * @property {string} id
 * @property {string} name
 * @property {string} sampleKey
 * @property {number} time
 * @property {number} duration
 * @property {number} [offset]
 * @property {number} [gain]
 * @property {boolean} [mute]
 * @property {number} [fadeIn]
 * @property {number} [fadeOut]
 * @property {FadeCurveType} [fadeInType]
 * @property {FadeCurveType} [fadeOutType]
 * @property {GainEnvelopePoint[]} [gainEnvelope]
 * @property {number} [pitch]
 * @property {number} [speed]
 * @property {number} [playbackRate]
 * @property {number} [detune]
 * @property {string} [color]
 */

/**
 * @typedef {object} AutomationPoint
 * @property {number} position
 * @property {number} value
 * @property {string} [curve]
 */

/** @typedef {AutomationPoint[]} AutomationLane */

/**
 * @typedef {object} DawFxDevice
 * @property {string} [id]
 * @property {string} type
 * @property {boolean} [bypass]
 * @property {boolean} [enabled]
 * @property {Record<string, any>} [params]
 */

/**
 * @typedef {object} DawTrackSend
 * @property {string} targetTrackId
 * @property {number} [gain]
 * @property {number} [amount]
 * @property {boolean} [preFader]
 */

/**
 * @typedef {"drums" | "synth" | "audio"} DawTrackKind
 */

/**
 * @typedef {object} DawTrack
 * @property {string} id
 * @property {string} name
 * @property {DawTrackKind | string} kind
 * @property {string} [instrument]
 * @property {number} [defaultPitch]
 * @property {number} [midiChannel]
 * @property {number} [midiProgram]
 * @property {number} [midiBank]
 * @property {string} [soundfont]
 * @property {number} [program]
 * @property {number} [bank]
 * @property {number} volume
 * @property {number} pan
 * @property {boolean} mute
 * @property {boolean} solo
 * @property {boolean} [recordArm]
 * @property {boolean} [arm]
 * @property {boolean} [monophonic]
 * @property {string} [color]
 * @property {Record<string, any>} params
 * @property {DawNote[]} notes
 * @property {DawAudioClip[]} [audioClips]
 * @property {DawFxDevice[]} [fx]
 * @property {DawTrackSend[]} [sends]
 * @property {Record<string, AutomationLane>} [automation]
 * @property {number} [groove]
 * @property {number} [humanize]
 */

/**
 * @typedef {object} DawLabel
 * @property {string} id
 * @property {string} title
 * @property {number} startBeat
 * @property {number} endBeat
 * @property {string} [color]
 * @property {number} [lowFrequency]
 * @property {number} [highFrequency]
 */

/**
 * @typedef {object} MidiLearnMapping
 * @property {string} id
 * @property {number} cc
 * @property {number} [channel]
 * @property {string} targetType
 * @property {string} [trackId]
 * @property {string} param
 * @property {string} [mode]
 * @property {number} [min]
 * @property {number} [max]
 * @property {boolean} [softTakeover]
 */

/**
 * @typedef {object} DawMasterSettings
 * @property {number} volume
 * @property {boolean} [mute]
 * @property {DawFxDevice[]} [fx]
 */

/**
 * @typedef {object} DawMetronomeSettings
 * @property {boolean} enabled
 * @property {number} volume
 */

/**
 * @typedef {object} DawProject
 * @property {number} [version]
 * @property {string} name
 * @property {number} bpm
 * @property {TimeSignature} signature
 * @property {number} lengthBars
 * @property {number} [swing]
 * @property {{ enabled?: boolean, startBar?: number, endBar?: number }} [loop]
 * @property {TempoMapEntry[]} [tempoMap]
 * @property {SignatureMapEntry[]} [signatureMap]
 * @property {DawMetronomeSettings} [metronome]
 * @property {DawMasterSettings} master
 * @property {MidiLearnMapping[]} [midiMappings]
 * @property {DawLabel[]} [labels]
 * @property {DawTrack[]} tracks
 */

/**
 * @typedef {Partial<DawProject> & { template?: string, title?: string }} DawProjectInput
 */

/**
 * @typedef {object} BarTimelineEntry
 * @property {number} bar
 * @property {number} startPulse
 * @property {number} endPulse
 * @property {number} durationPulses
 * @property {TimeSignature} signature
 * @property {number} beatsPerBar
 * @property {number} stepsPerBar
 */

/**
 * @typedef {object} BarBeatPosition
 * @property {number} bar
 * @property {number} beat
 * @property {number} step
 * @property {TimeSignature} signature
 */

/**
 * @typedef {object} ScoreViewBar
 * @property {number} bar
 * @property {TimeSignature} signature
 * @property {Record<string, any>[]} events
 */

/**
 * @typedef {object} ScoreViewTrack
 * @property {string} id
 * @property {string} name
 * @property {string} kind
 * @property {string} [instrument]
 * @property {ScoreViewBar[]} bars
 */

/**
 * @typedef {object} ScoreView
 * @property {string} name
 * @property {number} bpm
 * @property {TimeSignature} signature
 * @property {number} lengthBars
 * @property {ScoreViewTrack[]} tracks
 */

/**
 * @typedef {object} ApplyCommandResult
 * @property {DawProject} project
 * @property {Record<string, any>} [result]
 */

/**
 * @typedef {object} ProjectHistory
 * @property {(snapshot: DawProject) => void} push
 * @property {(current: DawProject) => DawProject | null} undo
 * @property {(current: DawProject) => DawProject | null} redo
 * @property {() => boolean} canUndo
 * @property {() => boolean} canRedo
 * @property {() => void} clear
 */

/**
 * @typedef {object} PlaybackEvent
 * @property {string} trackId
 * @property {string} kind
 * @property {string} [instrument]
 * @property {number} position
 * @property {number} duration
 * @property {number} pitch
 * @property {number} velocity
 * @property {Record<string, any>} [params]
 * @property {DawTrack} [track]
 * @property {DawNote} [note]
 */

/**
 * @typedef {object} ClipPlaybackParams
 * @property {number} startSec
 * @property {number} durationSec
 * @property {number} offsetSec
 * @property {number} playbackRate
 * @property {number} detuneCents
 * @property {number} gain
 * @property {number} fadeInSec
 * @property {number} fadeOutSec
 * @property {FadeCurveType} fadeInType
 * @property {FadeCurveType} fadeOutType
 * @property {GainEnvelopePoint[]} gainEnvelope
 * @property {boolean} muted
 */

// ---------------------------------------------------------------------------
// Engine & Audio Runtime
// ---------------------------------------------------------------------------

/**
 * @typedef {object} DawEngineError
 * @property {string} message
 * @property {string} [context]
 * @property {string} [detail]
 * @property {number} [timestamp]
 */

/**
 * @typedef {object} DawEngineLevels
 * @property {number} peakDb
 * @property {number} rmsDb
 * @property {number} peakL
 * @property {number} peakR
 */

/**
 * @typedef {object} DawEngineState
 * @property {string} audio
 * @property {boolean} isLeader
 * @property {boolean} playing
 * @property {boolean} [recording]
 * @property {number} positionPpqn
 * @property {number} bar
 * @property {number} beat
 * @property {number} step
 * @property {number} bpm
 * @property {{ min: number, max: number }} [bpmRange]
 * @property {number} trackCount
 * @property {string | null} selectedTrackId
 * @property {Record<string, any> | null} lastBounce
 * @property {string | DawEngineError | null} lastError
 * @property {boolean} [canUndo]
 * @property {boolean} [canRedo]
 * @property {Record<string, any>} [midi]
 */

/**
 * @typedef {object} DawAudioSampleEntry
 * @property {Float32Array[]} channels
 * @property {number} sampleRate
 * @property {number} length
 * @property {number} duration
 * @property {number} [numberOfChannels]
 * @property {(ch?: number) => Float32Array} [getChannelData]
 * @property {string} [name]
 */

/**
 * @typedef {object} VoiceHandle
 * @property {() => void} stop
 * @property {(when?: number) => void} [release]
 * @property {(pitch?: number) => void} [setPitch]
 * @property {(cents: number) => void} [setPitchBend]
 */

/** @typedef {DawEngine} DawEngineLike */

/**
 * @typedef {AudioContext | OfflineAudioContext} AudioContextLike
 */

/**
 * @typedef {object} LaunchParamsLike
 * @property {any[]} [files]
 */

/**
 * @typedef {object} LaunchQueueLike
 * @property {(consumer: (params: LaunchParamsLike) => void | Promise<void>) => void} setConsumer
 */

/**
 * @typedef {Window & typeof globalThis & {
 *   webkitAudioContext?: typeof AudioContext,
 *   webkitOfflineAudioContext?: typeof OfflineAudioContext,
 *   launchQueue?: LaunchQueueLike,
 *   LaunchParams?: { prototype: object },
 *   showSaveFilePicker?: (options?: any) => Promise<any>,
 *   showOpenFilePicker?: (options?: any) => Promise<any>,
 * }} WindowWithAudioVendors
 */

/**
 * @typedef {typeof globalThis & {
 *   __scdaw?: DawEngine,
 *   __scdawHandledUrlSong?: string | null,
 *   __scdawPendingUrlSong?: string | null,
 *   __scdawHandledAutoplay?: boolean,
 *   webkitAudioContext?: typeof AudioContext,
 *   webkitOfflineAudioContext?: typeof OfflineAudioContext,
 * }} GlobalWithScdaw
 */

// ---------------------------------------------------------------------------
// DSP, Spectral & Time Processing
// ---------------------------------------------------------------------------

/** @typedef {Float32Array[]} AudioChannels */

/**
 * @typedef {object} DspProcessResult
 * @property {Float32Array[]} channels
 * @property {Record<string, any>} meta
 */

/**
 * @callback DspBackendHandler
 * @param {Float32Array[]} channels
 * @param {Record<string, any>} params
 * @param {number} sampleRate
 * @returns {DspProcessResult}
 */

/**
 * @typedef {object} DspWorkerRunnerOptions
 * @property {(() => Worker) | null} [workerFactory]
 * @property {string | URL | null} [workerUrl]
 * @property {number} [timeoutMs]
 */

/**
 * @typedef {object} DspWorkerRunner
 * @property {() => boolean} isActive
 * @property {(channels: Float32Array[], effect: string, params?: Record<string, any>, sampleRate?: number) => Promise<DspProcessResult>} process
 * @property {() => void} terminate
 */

/**
 * @typedef {object} WasmDspBackendOptions
 * @property {Record<string, any> | null} [instance]
 * @property {WebAssembly.Module | null} [module]
 * @property {BufferSource | null} [bytes]
 * @property {string | URL | null} [url]
 * @property {WebAssembly.Imports} [imports]
 * @property {((wasmInstance: Record<string, any>) => Record<string, DspBackendHandler>) | null} [adapter]
 * @property {Record<string, DspBackendHandler> | null} [ops]
 */

/**
 * @typedef {object} WasmDspBackendResult
 * @property {boolean} ok
 * @property {string[]} registeredOps
 * @property {string} [fallback]
 * @property {string} [error]
 * @property {() => void} unload
 */

/**
 * @typedef {object} NoiseProfile
 * @property {Float32Array} meanPower
 * @property {number} fftSize
 * @property {number} sampleRate
 * @property {string} windowType
 */

/**
 * @typedef {object} PowerSpectrumResult
 * @property {Float32Array} freqs
 * @property {Float32Array} db
 * @property {number} binHz
 * @property {number} sampleRate
 * @property {number} fftSize
 * @property {number} peakFreqHz
 * @property {number} peakDb
 * @property {string} peakNote
 */

/**
 * @typedef {object} SpectrogramResult
 * @property {Float32Array[]} frames
 * @property {number} frameCount
 * @property {number} binCount
 * @property {number} fftSize
 * @property {number} hopSize
 * @property {number} sampleRate
 * @property {number} durationSec
 * @property {number} minFreq
 * @property {number} maxFreq
 * @property {string} scale
 */

/**
 * @typedef {object} AudioRegion
 * @property {number} startSec
 * @property {number} endSec
 * @property {number} [peak]
 * @property {number} [rmsDb]
 * @property {number} [strength]
 */

/**
 * @typedef {object} MixAnalysisResult
 * @property {number} peakLinear
 * @property {number} peakDb
 * @property {number} rmsDb
 * @property {number} crestFactorDb
 * @property {number} dcOffset
 * @property {number} clippingSamples
 * @property {number} stereoCorrelation
 * @property {{ sub: number, low: number, lowMid: number, highMid: number, high: number }} bands
 */

/**
 * @typedef {object} FxChainHandle
 * @property {AudioNode} input
 * @property {AudioNode} output
 * @property {() => void} [dispose]
 */

// ---------------------------------------------------------------------------
// MIDI & Live I/O
// ---------------------------------------------------------------------------

/**
 * @typedef {object} MidiMessage
 * @property {string} type
 * @property {number} channel
 * @property {number} [note]
 * @property {number} [velocity]
 * @property {number} [controller]
 * @property {number} [value]
 * @property {number} [program]
 * @property {number} [pressure]
 * @property {number} [bend]
 * @property {number} [rawStatus]
 */

/**
 * @typedef {object} DecodedMidiTrack
 * @property {string} [name]
 * @property {number} [channel]
 * @property {number} [program]
 * @property {DawNote[]} notes
 * @property {Record<string, any>[]} [events]
 */

/**
 * @typedef {object} DecodedMidiFile
 * @property {number} format
 * @property {number} ticksPerQuarter
 * @property {number} bpm
 * @property {TimeSignature} signature
 * @property {TempoMapEntry[]} tempoMap
 * @property {SignatureMapEntry[]} signatureMap
 * @property {DecodedMidiTrack[]} tracks
 */

/**
 * @typedef {object} MidiDeviceInfo
 * @property {string} id
 * @property {string} name
 * @property {string} [manufacturer]
 * @property {string} [state]
 * @property {string} [connection]
 */

/**
 * @typedef {object} MidiIoState
 * @property {string} status
 * @property {MidiDeviceInfo[]} inputs
 * @property {MidiDeviceInfo[]} outputs
 * @property {string | null} selectedInputId
 * @property {string | null} selectedOutputId
 * @property {boolean} [softwareEnabled]
 * @property {string} [softwareLayout]
 * @property {number} [softwareOctave]
 * @property {number} [softwareVelocity]
 * @property {boolean} [learnActive]
 * @property {Record<string, any> | null} [learnTarget]
 * @property {Record<string, any>[]} [monitorLog]
 * @property {string | null} [error]
 */

/**
 * @typedef {object} SoftwareMidiState
 * @property {boolean} enabled
 * @property {string} layout
 * @property {number} octave
 * @property {number} velocity
 * @property {number[]} activePitches
 */

/**
 * @typedef {object} QwertyLayoutSpec
 * @property {string} id
 * @property {string} name
 * @property {Record<string, number>} keys
 */

/**
 * @typedef {object} CapturedMidiEvent
 * @property {string} type
 * @property {number} pitch
 * @property {number} velocity
 * @property {number} timeSec
 * @property {number} [ppqn]
 */

// ---------------------------------------------------------------------------
// SoundFont 2 (SF2)
// ---------------------------------------------------------------------------

/**
 * @typedef {object} Sf2Generator
 * @property {number} [value]
 * @property {{ lo: number, hi: number }} [range]
 */

/**
 * @typedef {object} Sf2Zone
 * @property {Record<number, Sf2Generator>} generators
 * @property {Sf2Instrument | null} [instrument]
 * @property {Sf2Sample | null} [sample]
 */

/**
 * @typedef {object} Sf2Instrument
 * @property {string} name
 * @property {Sf2Zone[]} zones
 */

/**
 * @typedef {object} Sf2Preset
 * @property {string} name
 * @property {number} preset
 * @property {number} bank
 * @property {Sf2Zone[]} zones
 */

/**
 * @typedef {object} Sf2SampleHeader
 * @property {string} name
 * @property {number} start
 * @property {number} end
 * @property {number} startLoop
 * @property {number} endLoop
 * @property {number} sampleRate
 * @property {number} originalPitch
 * @property {number} pitchCorrection
 */

/**
 * @typedef {object} Sf2Sample
 * @property {Sf2SampleHeader} header
 * @property {Int16Array} data
 */

/**
 * @typedef {object} Sf2Parsed
 * @property {Sf2Preset[]} presets
 * @property {Sf2Instrument[]} instruments
 * @property {Sf2Sample[]} samples
 */

/**
 * @typedef {object} SimpleSoundfontSample
 * @property {Float32Array} pcm
 * @property {number} sampleRate
 * @property {number} loopStart
 * @property {number} loopEnd
 */

/**
 * @typedef {object} SimpleSoundfontRegion
 * @property {number} sampleIndex
 * @property {number} keyLo
 * @property {number} keyHi
 * @property {number} velLo
 * @property {number} velHi
 * @property {number} rootKey
 * @property {number} sampleModes
 * @property {number} coarseTune
 * @property {number} fineTune
 * @property {number} scaleTuning
 * @property {number} exclusiveClass
 * @property {number} initialAttenuationDb
 * @property {number} pan
 * @property {number} filterFreqHz
 * @property {number} filterQ
 * @property {number} delaySec
 * @property {number} attackSec
 * @property {number} holdSec
 * @property {number} decaySec
 * @property {number} sustainLevel
 * @property {number} releaseSec
 * @property {number} [startOffset]
 * @property {number} [endOffset]
 * @property {number} [loopStartOffset]
 * @property {number} [loopEndOffset]
 */

/**
 * @typedef {object} SimpleSoundfontPreset
 * @property {string} name
 * @property {number} bank
 * @property {number} preset
 * @property {SimpleSoundfontRegion[]} regions
 */

/**
 * @typedef {object} SimpleSoundfont
 * @property {SimpleSoundfontSample[]} samples
 * @property {SimpleSoundfontPreset[]} presets
 * @property {{ name: string, bank: number, preset: number }[]} presetsMeta
 * @property {Record<string, number>} programMap
 */

/** @typedef {0 | 1 | 2 | 3 | 4} AdsrStageValue */

// ---------------------------------------------------------------------------
// DX7 Sysex
// ---------------------------------------------------------------------------

/**
 * @typedef {object} Dx7OperatorPatch
 * @property {number[]} egRate
 * @property {number[]} egLevel
 * @property {number} level
 * @property {number} coarse
 * @property {number} fine
 * @property {number} detune
 * @property {number} mode
 * @property {number} velocitySens
 * @property {number} ampModSens
 */

/**
 * @typedef {object} Dx7Patch
 * @property {string} name
 * @property {number} algorithm
 * @property {number} feedback
 * @property {number} oscKeySync
 * @property {number} transpose
 * @property {number} lfoSpeed
 * @property {number} lfoDelay
 * @property {number} lfoPitchModDepth
 * @property {number} lfoAmpModDepth
 * @property {number} lfoPitchModSens
 * @property {number} lfoWave
 * @property {number} lfoKeySync
 * @property {Dx7OperatorPatch[]} operators
 */

// ---------------------------------------------------------------------------
// Composition, Presets & Schema
// ---------------------------------------------------------------------------

/**
 * @typedef {object} ChordSpec
 * @property {string} symbol
 * @property {number} rootMidi
 * @property {number[]} notes
 */

/**
 * @typedef {object} SongSpec
 * @property {string} [title]
 * @property {string} [style]
 * @property {number} [bpm]
 * @property {TimeSignature} [signature]
 * @property {string} [key]
 * @property {string} [scale]
 * @property {string | string[]} [progression]
 * @property {number} [bars]
 * @property {number} [seed]
 * @property {boolean} [legato]
 * @property {string} [soundfontProfile]
 * @property {Record<string, string>} [motifs]
 */

/**
 * @typedef {object} ParamSchemaField
 * @property {string} type
 * @property {any} default
 * @property {number} [min]
 * @property {number} [max]
 * @property {number} [step]
 * @property {string} [unit]
 * @property {readonly string[] | string[]} [options]
 * @property {readonly string[] | string[]} [enum]
 * @property {string} [label]
 * @property {string} [scale]
 * @property {string[]} [aliases]
 */

/** @typedef {Record<string, ParamSchemaField>} ParamSchema */

// ---------------------------------------------------------------------------
// Interchange (ZIP, XML, Encoders, FS, Adapter)
// ---------------------------------------------------------------------------

/**
 * @typedef {object} ZipEntryInput
 * @property {string} name
 * @property {Uint8Array | ArrayBuffer | string} data
 * @property {Date} [mtime]
 */

/**
 * @typedef {object} DecodedZipEntry
 * @property {string} name
 * @property {Uint8Array} data
 * @property {number} size
 * @property {number} compressedSize
 * @property {number} compressionMethod
 * @property {number} crc32
 */

/**
 * @typedef {object} XmlNode
 * @property {string} tag
 * @property {Record<string, string>} attributes
 * @property {(XmlNode | string)[]} children
 */

/** @typedef {"wav" | "mp3" | "ogg" | "opus" | "flac" | "m4a"} AudioExportFormat */

/**
 * @typedef {object} FfmpegInstanceLike
 * @property {(args: string[]) => Promise<number | void>} exec
 * @property {(path: string, data: Uint8Array) => Promise<void>} writeFile
 * @property {(path: string) => Promise<Uint8Array>} readFile
 * @property {(path: string) => Promise<void>} [deleteFile]
 * @property {(options: Record<string, any>) => Promise<void>} [load]
 * @property {(event: string, handler: (...args: any[]) => void) => void} [on]
 * @property {() => void} [terminate]
 */

/**
 * @typedef {object} FileClassification
 * @property {string} format
 * @property {boolean} isProject
 * @property {boolean} isAudio
 */

/**
 * @typedef {object} ToolMetadataEntry
 * @property {string} name
 * @property {string} [title]
 * @property {string} description
 * @property {Record<string, any>} inputSchema
 * @property {{ readOnlyHint?: boolean, consequentialHint?: boolean }} [annotations]
 */

export {};
