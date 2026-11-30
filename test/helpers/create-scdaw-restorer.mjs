import { scdaw } from "../../.agents/scripts/shadow-claw-daw-engine/scdaw.js";

export function createScdawRestorer() {
  const saved = {
    project: scdaw.project.get(),
    state: scdaw.state.get(),
    selectedTrackId: scdaw.selectedTrackId?.get?.(),
    midiState: scdaw.midi?.state?.get?.(),
    sendCommand: scdaw.sendCommand,
    setLiveTrackParam: scdaw.setLiveTrackParam,
    commitLiveTrackParam: scdaw.commitLiveTrackParam,
    clearError: scdaw.clearError,
    getSample: scdaw.getSample,
    listConversations: scdaw.listConversations,
    listConversationFiles: scdaw.listConversationFiles,
    loadProjectFromFs: scdaw.loadProjectFromFs,
    startMidiLearn: scdaw.midi?.startMidiLearn,
  };
  return () => {
    scdaw.sendCommand = saved.sendCommand;
    scdaw.setLiveTrackParam = saved.setLiveTrackParam;
    scdaw.commitLiveTrackParam = saved.commitLiveTrackParam;
    scdaw.clearError = saved.clearError;
    scdaw.getSample = saved.getSample;
    scdaw.listConversations = saved.listConversations;
    scdaw.listConversationFiles = saved.listConversationFiles;
    scdaw.loadProjectFromFs = saved.loadProjectFromFs;
    if (scdaw.midi) {
      scdaw.midi.startMidiLearn = saved.startMidiLearn;
      if (saved.midiState !== undefined) {
        scdaw.midi.state?.set?.(saved.midiState);
      }
    }
    scdaw.project.set(saved.project);
    scdaw.state.set(saved.state);
    if (scdaw.selectedTrackId && saved.selectedTrackId !== undefined) {
      scdaw.selectedTrackId.set(saved.selectedTrackId);
    }
  };
}
