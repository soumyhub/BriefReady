"use client";
import { createStore } from "@/lib/data/store";

/**
 * All sound of the site. Everything starts muted, and nothing is downloaded until someone turns sound on.
 * Both files are made from code by our own script (art/make_sound.py), so there is no licence to clear.
 * To use other recordings, replace the files below. A new effects file also needs its times changed here.
 */
export const FILES = { music: "/sound/evening.mp3", effects: "/sound/touches.mp3" };
const LOOP = { start: 0.25, length: 48 };
/** Start and length of each sound in the effects file, in seconds. */
const TOUCHES = {
  open: [0.05, 2.11], shut: [2.36, 0.68], confirm: [3.24, 1.96], warn: [5.4, 1.41], tap: [7.01, 0.47],
  hover: [7.68, 0.71], claim: [8.59, 2.04], finish: [10.83, 3.56], page: [14.59, 0.85],
} as const;
export type Touch = keyof typeof TOUCHES;

export type SoundSettings = { music: boolean; effects: boolean; volume: number };
export const soundStore = createStore<SoundSettings>("briefready-sound", () => localStorage, { music: false, effects: false, volume: 0.6 });

let context: AudioContext | undefined, musicGain: GainNode, effectsGain: GainNode;
let song: AudioBufferSourceNode | undefined;
const loaded = new Map<string, Promise<AudioBuffer | null>>();
const ready: { effects?: AudioBuffer } = {};
const lastPlayed = new Map<Touch, number>();

const load = (url: string) => {
  if (!loaded.has(url)) loaded.set(url, fetch(url).then((r) => r.arrayBuffer()).then((b) => context!.decodeAudioData(b)).catch(() => { loaded.delete(url); return null; }));
  return loaded.get(url)!;
};

/** Makes the sound match the settings. Browsers allow this only after a click or a key press. */
export async function applySound() {
  const s = soundStore.read();
  if (!context) {
    if (!s.music && !s.effects) return;
    context = new AudioContext();
    musicGain = context.createGain(); effectsGain = context.createGain();
    musicGain.gain.value = 0;
    musicGain.connect(context.destination); effectsGain.connect(context.destination);
    document.addEventListener("visibilitychange", () => void (document.hidden ? context!.suspend() : context!.resume()));
  }
  if (context.state === "suspended" && !document.hidden) void context.resume();
  effectsGain.gain.setTargetAtTime(s.effects ? s.volume : 0, context.currentTime, 0.05);
  musicGain.gain.setTargetAtTime(s.music ? s.volume * 0.42 : 0, context.currentTime, s.music ? 0.8 : 0.15);
  if (s.effects) ready.effects = (await load(FILES.effects)) ?? undefined;
  if (s.music && !song) {
    const buffer = await load(FILES.music);
    if (!buffer || song || !soundStore.read().music) return;
    song = context.createBufferSource();
    Object.assign(song, { buffer, loop: true, loopStart: LOOP.start, loopEnd: LOOP.start + LOOP.length });
    song.connect(musicGain);
    song.start(0, LOOP.start);
  } else if (!s.music && song) {
    const old = song;
    song = undefined;
    old.stop(context.currentTime + 1);
  }
}

export function setSound(change: Partial<SoundSettings>) {
  soundStore.set({ ...soundStore.read(), ...change });
  void applySound();
}

export function play(name: Touch) {
  if (!context || !ready.effects || !soundStore.read().effects || document.hidden) return;
  const now = context.currentTime;
  if (now - (lastPlayed.get(name) ?? -9) < (name === "hover" ? 0.25 : 0.09)) return;
  lastPlayed.set(name, now);
  const source = context.createBufferSource(), [start, length] = TOUCHES[name];
  source.buffer = ready.effects;
  source.connect(effectsGain);
  source.start(0, start, length);
}
