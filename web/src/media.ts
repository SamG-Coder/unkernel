// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Pooya Parsa <pooya@pi0.io>
// The guest's sound and microphone on the page, for the Sound and
// media applet (components/applets/Media.tsx). boot.ts makes the SDK's sink
// and source here, once per load and only for the devices this boot has:
// soundOut() (js/web/audio.ts, Web Audio) and micIn() (js/web/audio-in.ts).

import { useSyncExternalStore } from "react";
import { capitalize } from "./format.ts";
import { KW } from "./kw.ts";
import { store } from "./prefs.ts";
import { createAudioIn, createAudioOut } from "./sdk.ts";
import { createStore } from "./store.ts";
import type { AudioIn, AudioInState } from "../../js/web/audio-in.ts";
import type { AudioOut, AudioOutState } from "../../js/web/audio.ts";
import { requestUserMedia, stopUserMedia } from "../../js/web/user-media.ts";

/** The browser's permission for a device: granted, denied (blocked for the site), prompt (it will ask), or null (not known here). */
export type MediaPermission = "granted" | "denied" | "prompt" | null;

export interface MediaView {
	/** The sound card's output (null: no sound card this boot). */
	sound: AudioOutState | null;
	/** The guest plays sound now (AudioOut.playing). */
	playing: boolean;
	muted: boolean;
	/** The microphone (null: no capture this boot). */
	mic: AudioInState | null;
	micPerm: MediaPermission;
	/** allow() is asking for it with no program on it. */
	micAsking: boolean;
}

export const media$ = createStore<MediaView>({
	sound: null, playing: false, muted: false, mic: null, micPerm: null, micAsking: false,
});

export const useMedia = (): MediaView => useSyncExternalStore(media$.subscribe, media$.get);

let out: AudioOut | null = null, mic: AudioIn | null = null;

/** The page's sink and source this load (null: not on this boot), for their figures. */
export const mediaDevices = () => ({ out, mic });

const MUTED_KEY = "sound-muted";

/** The sound card's sink (boot.ts, with the sound option). */
export function soundOut(log: (m: string) => void): AudioOut {
	out = createAudioOut({
		log, muted: store(MUTED_KEY) === "1",
		onChange: (s) => media$.set({ sound: s }),
		onPlaying: (p) => media$.set({ playing: p }),
	});
	media$.set({ sound: out.state, playing: out.playing, muted: out.muted });
	return out;
}

/** The capture source (boot.ts, with the mic option). */
export function micIn(log: (m: string) => void): AudioIn {
	mic = createAudioIn({ log, onChange: (s) => media$.set({ mic: s }) });
	media$.set({ mic: mic.state });
	return mic;
}

/** Mute or unmute the page's output, at once, and keep it for the next loads. */
export function setMuted(on: boolean): void {
	if (out) out.muted = on;
	store(MUTED_KEY, on ? "1" : "0");
	media$.set({ muted: on });
}

let watching = false;

/** Follow the browser's microphone permission (once per load; where the Permissions API knows it). */
export function watchPermissions(): void {
	if (watching) return;
	watching = true;
	const perms = (globalThis.navigator as Partial<Navigator> | undefined)?.permissions;
	if (!perms?.query) return;
	perms.query({ name: "microphone" as PermissionName }).then((st) => {
		const put = () => media$.set({ micPerm: st.state === "granted" || st.state === "denied" || st.state === "prompt" ? st.state : null });
		put();
		st.addEventListener("change", put);
	}, () => {});
}

/** The device's state is one where a program has it open and gets nothing from the host (a retry() may help). */
const refused = (s: AudioInState | null): boolean => s === "denied" || s === "unavailable";

/** allow() would do something for `kind` now. */
export function canAllow(kind: "mic", v: MediaView): boolean {
	void kind;
	const s = v.mic, perm = v.micPerm;
	if (s === null || perm === "denied") return false;
	return refused(s) || (s === "idle" && perm === "prompt" && !v.micAsking);
}

/** From a click (user activation): ask the browser for the microphone. */
export function allow(kind: "mic"): void {
	void kind;
	if (!mic) return;
	if (refused(mic.state)) {
		mic.retry();
		return;
	}
	if (mic.state !== "idle" || media$.get().micAsking) return;
	media$.set({ micAsking: true });
	void requestUserMedia({ audio: true, video: false }, "microphone").then((r) => {
		if ("stream" in r) stopUserMedia(r.stream);
		else KW.ui?.toast(capitalize(r.message));
		media$.set({ micAsking: false, ...("stream" in r ? { micPerm: "granted" } : {}) });
	});
}
