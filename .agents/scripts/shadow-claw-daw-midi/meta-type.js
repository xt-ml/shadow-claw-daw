/**
 * Standard MIDI File (SMF) meta-event type byte constants.
 * @type {{
 *   SEQUENCE_NUMBER: number,
 *   TEXT_EVENT: number,
 *   COPYRIGHT_NOTICE: number,
 *   TRACK_NAME: number,
 *   INSTRUMENT_NAME: number,
 *   LYRICS: number,
 *   MARKER: number,
 *   CUE_POINT: number,
 *   CHANNEL_PREFIX: number,
 *   END_OF_TRACK: number,
 *   SET_TEMPO: number,
 *   SMPTE_OFFSET: number,
 *   TIME_SIGNATURE: number,
 *   KEY_SIGNATURE: number,
 *   SEQUENCER_SPECIFIC: number,
 * }}
 */
export const META_TYPE = {
  SEQUENCE_NUMBER: 0x00,
  TEXT_EVENT: 0x01,
  COPYRIGHT_NOTICE: 0x02,
  TRACK_NAME: 0x03,
  INSTRUMENT_NAME: 0x04,
  LYRICS: 0x05,
  MARKER: 0x06,
  CUE_POINT: 0x07,
  CHANNEL_PREFIX: 0x20,
  END_OF_TRACK: 0x2f,
  SET_TEMPO: 0x51,
  SMPTE_OFFSET: 0x54,
  TIME_SIGNATURE: 0x58,
  KEY_SIGNATURE: 0x59,
  SEQUENCER_SPECIFIC: 0x7f,
};
