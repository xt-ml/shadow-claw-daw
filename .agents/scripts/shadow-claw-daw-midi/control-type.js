/**
 * MIDI status command high-nibble byte constants.
 * @type {{
 *   NOTE_OFF: number,
 *   NOTE_ON: number,
 *   AFTERTOUCH: number,
 *   CONTROLLER: number,
 *   PROGRAM_CHANGE: number,
 *   CHANNEL_AFTERTOUCH: number,
 *   PITCH_BEND: number,
 * }}
 */
export const CONTROL_TYPE = {
  NOTE_OFF: 0x80,
  NOTE_ON: 0x90,
  AFTERTOUCH: 0xa0,
  CONTROLLER: 0xb0,
  PROGRAM_CHANGE: 0xc0,
  CHANNEL_AFTERTOUCH: 0xd0,
  PITCH_BEND: 0xe0,
};
