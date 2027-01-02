/** Voice messages. The sound stays in this browser until the person presses Send. */
export const LONGEST_SECONDS = 300;
/** M4A first, because every phone and browser can play it. */
const TYPES = [["audio/mp4;codecs=mp4a.40.2", "m4a"], ["audio/webm;codecs=opus", "webm"], ["audio/mp4", "m4a"], ["audio/ogg;codecs=opus", "ogg"]] as const;

/** Asks for the microphone and starts. `stop` gives the file, or null when it is thrown away or empty. */
export async function startRecording(): Promise<{ stop: (keep: boolean) => Promise<File | null> }> {
  const microphone = await navigator.mediaDevices.getUserMedia({ audio: true });
  const off = () => microphone.getTracks().forEach((x) => x.stop());
  try {
    const [type, ending] = TYPES.find(([x]) => MediaRecorder.isTypeSupported(x)) ?? [undefined, "webm"];
    const recorder = new MediaRecorder(microphone, { mimeType: type, audioBitsPerSecond: 48_000 }), parts: Blob[] = [];
    recorder.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
    const ended = new Promise<void>((done) => { recorder.onstop = () => { off(); done(); }; });
    recorder.start();
    return { stop: async (keep) => {
      if (recorder.state !== "inactive") recorder.stop();
      await ended;
      return keep && parts.length ? new File(parts, `voice-message.${ending}`, { type: (type ?? recorder.mimeType).split(";")[0] }) : null;
    } };
  } catch (error) {
    off();
    throw error;
  }
}
