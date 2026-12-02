// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Pooya Parsa <pooya@pi0.io>
// The Sound and media applet (#tb-media, its panel #tb-media-panel): the
// guest's sound output and microphone (media.ts: the SDK's sink and
// source this boot, and what they report as it happens).
import { useEffect, useReducer, type ReactNode } from "react";
import { KW } from "../../kw.ts";
import { capitalize } from "../../format.ts";
import { allow, canAllow, mediaDevices, setMuted, useMedia, watchPermissions, type MediaPermission, type MediaView } from "../../media.ts";
import { SOUND_FORMAT_U8, type KernelHandle, type SoundFormat } from "../../sdk.ts";
import { INTERVAL } from "../../stats.ts";
import type { PopoverProps } from "../ControlCenter.tsx";
import { MicIcon, SpeakerIcon } from "../icons.tsx";
import { AppletButton, AppletFacts, AppletNote, AppletPanel, AppletSection, ICON, type AppletItemProps, type AppletTone } from "./Applet.tsx";

const ID = "media";

/** A program has the device open (any state but idle and closed; null: not on this boot). */
const opened = (s: string | null) => s !== null && s !== "idle" && s !== "closed";
/** The host stream is live and the guest gets it. */
const micLive = (v: MediaView) => v.mic === "running" || v.mic === "waiting";

/** What the microphone does, in a few words (the panel's line and the tooltip's). */
function captureWords(v: MediaView): string {
	switch (v.mic) {
		case null: return "off this boot";
		case "asking": return "a program wants the microphone: the browser asks you";
		case "waiting": return "allowed; it starts at the next click, tap or key press";
		case "running": return "a program records the microphone";
		case "denied": return "refused: the program records silence";
		case "unavailable": return "none found or it failed: the program records silence";
		case "closed": return "closed";
		default: return v.micAsking ? "asking the browser" : "no program uses it";
	}
}

/** The sound output in a few words. */
function soundWords(v: MediaView): string {
	if (v.sound === null) return "off this boot";
	if (v.sound === "unavailable") return "no Web Audio in this browser";
	if (v.playing) return `the guest plays${v.muted ? ", muted" : ""}${v.sound === "waiting" ? "; it starts at the next click, tap or key press" : ""}`;
	if (v.sound === "waiting") return "held until the next click, tap or key press";
	return v.muted ? "muted" : "idle";
}

/** The item's tooltip: one line on what is in use. */
function summary(v: MediaView): string {
	const parts: string[] = [];
	if (micLive(v)) parts.push("In use by the guest: the microphone");
	if (opened(v.mic) && !micLive(v)) parts.push(`Microphone: ${captureWords(v)}`);
	if (!parts.length || v.playing) parts.push(`Sound: ${soundWords(v)}`);
	return parts.join("; ");
}

/** The pill: what is in use, in its dot's tone, else the sound's state. */
function pill(v: MediaView): { state: string; tone: AppletTone } {
	if (micLive(v)) return { state: "Microphone on", tone: "warn" };
	if (v.sound === null) return { state: "Off", tone: "off" };
	if (v.sound === "unavailable") return { state: "No Web Audio", tone: "warn" };
	if (v.sound === "waiting") return { state: "Click to play", tone: "pending" };
	if (v.playing) return { state: v.muted ? "Playing, muted" : "Playing", tone: "ok" };
	return { state: v.muted ? "Muted" : "Idle", tone: "off" };
}

/** A capture glyph in the bar: the dot while live. */
function Glyph({ live }: { live: boolean }) {
	const cls = `[filter:drop-shadow(var(--tb-shadow))] [stroke-width:2.25] ${live ? "" : "opacity-60"}`;
	return (
		<span aria-hidden="true" data-media="mic" data-live={live || undefined} className="relative flex flex-none">
			<MicIcon size={ICON} className={cls} />
			{live && <span className="absolute -top-0.5 -right-0.5 size-[7px] rounded-full bg-warn ring-1 ring-black/30" />}
		</span>
	);
}

export function MediaItem(props: AppletItemProps) {
	const v = useMedia();
	const mic = opened(v.mic);
	return (
		<AppletButton id={ID} title={summary(v)} wide={!mic} off={v.sound === null && !mic} className={mic ? "gap-1" : ""} {...props}>
			<SpeakerIcon size={ICON} waves={v.playing} muted={v.muted} className={v.sound === null && mic ? "opacity-60" : undefined} />
			{mic && <Glyph live={micLive(v)} />}
		</AppletButton>
	);
}

/** Re-render every INTERVAL ms while mounted (the panel: the SDK's counters have no events). */
function useTick(): number {
	const [n, bump] = useReducer((x: number) => x + 1, 0);
	useEffect(() => {
		const t = setInterval(bump, INTERVAL);
		return () => clearInterval(t);
	}, []);
	return n;
}

const vm = () => KW.vm as KernelHandle | undefined;
const kHz = (hz: number) => `${+(hz / 1000).toFixed(2)} kHz`;
const fmtStream = (f: SoundFormat | null | undefined) =>
	f ? `${kHz(f.rate)}, ${f.channels === 1 ? "mono" : "stereo"}, ${f.format === SOUND_FORMAT_U8 ? "8-bit" : "16-bit"}` : null;

/** A section's state line: the live dot, then the words. */
function StateLine({ id, dot, warn, children }: { id: string; dot?: "warn" | "ok"; warn?: boolean; children: ReactNode }) {
	return (
		<p id={id} className={`flex min-w-0 items-center gap-2 font-sans text-[12px] ${warn ? "text-warn" : dot ? "text-fg" : "text-muted"}`}>
			{dot && <span aria-hidden="true" className={`size-2 flex-none rounded-full ${dot === "warn" ? "bg-warn" : "bg-ok"}`} />}
			<span className="min-w-0 flex-1">{children}</span>
		</p>
	);
}

/** The site's permission, as a section heading's aside (null: not known here). */
const permWords = (p: MediaPermission): string | null =>
	p === "granted" ? "allowed for this site" : p === "denied" ? "blocked for this site" : p === "prompt" ? "the browser asks first" : null;

/** Blocked for the site: the browser does not ask again, its site settings do. */
const Blocked = ({ what }: { what: string }) => (
	<p className="font-sans text-[11.5px] leading-snug text-warn">Blocked for this site: allow the {what} in the browser's site settings (by the address bar).</p>
);

function SoundSection({ v }: { v: MediaView }) {
	const out = mediaDevices().out;
	if (v.sound === null || !out) return <AppletSection title="Sound"><AppletNote>Off this boot (Settings, Display and sound).</AppletNote></AppletSection>;
	const st = out.stats(), f = vm()?.sound?.state.format;
	const open = !!vm()?.sound?.state.open;
	return (
		<AppletSection title="Sound">
			<StateLine id="tb-media-sound-state" dot={v.playing ? "ok" : undefined} warn={v.sound === "unavailable"}>{capitalize(soundWords(v))}</StateLine>
			<button id="tb-media-mute" type="button" role="switch" aria-checked={v.muted} data-autofocus=""
				title={v.muted ? "Unmute: the page plays the guest's sound again" : "Mute the page's sound (the guest plays on); kept for the next loads"}
				onClick={() => setMuted(!v.muted)}
				className="-mx-2 flex min-w-0 items-center gap-3 rounded-lg px-2 py-1.5 text-left font-sans text-[12.5px] text-fg hover:bg-ink/[0.07] focus-visible:bg-ink/[0.07] focus-visible:outline-none pointer-coarse:py-3">
				<span className="min-w-0 flex-1 truncate">Mute</span>
				<span aria-hidden="true" className={`relative h-[18px] w-8 flex-none rounded-full transition-colors ${v.muted ? "bg-accent" : "bg-ink/20"}`}>
					<span className={`absolute top-[2px] size-[14px] rounded-full bg-white shadow-sm ring-1 ring-black/5 transition-[left] ${v.muted ? "left-[16px]" : "left-[2px]"}`} />
				</span>
			</button>
			<AppletFacts items={[
				open && f && ["Guest stream", fmtStream(f)],
				st.sampleRate > 0 && ["Output", `${kHz(st.sampleRate)}, ${st.mode === "worklet" ? "AudioWorklet" : "scheduled buffers"}`],
				open && st.sampleRate > 0 && ["Queued", `${Math.round(st.queuedS * 1000)} ms`],
				st.underruns > 0 && ["Underruns", String(st.underruns)],
			]} />
		</AppletSection>
	);
}

/** Allow… for the microphone, where the browser would ask (media.ts canAllow()). */
function AllowButton({ v }: { v: MediaView }) {
	if (!canAllow("mic", v)) return null;
	const s = v.mic;
	return (
		<button id="tb-media-mic-allow" type="button" className="btn btn-sm flex-none self-start pointer-coarse:h-9"
			title={s === "idle" ? "Let this site use the microphone now (the browser asks; it is let go at once), so a program later is not held up"
				: "Ask the browser for the microphone again, for the program that has it open"}
			onClick={() => allow("mic")}>{s === "unavailable" ? "Try again" : "Allow…"}</button>
	);
}

function MicSection({ v }: { v: MediaView }) {
	const mic = mediaDevices().mic;
	if (v.mic === null || !mic) {
		const why = v.sound === null ? "Off this boot: it needs Sound (Settings, Display and sound)." : "Off this boot (Settings, Display and sound).";
		return <AppletSection title="Microphone"><AppletNote>{why}</AppletNote></AppletSection>;
	}
	const st = mic.stats(), f = vm()?.soundIn?.state.format, live = micLive(v);
	return (
		<AppletSection title="Microphone" aside={live ? undefined : permWords(v.micPerm)}>
			<StateLine id="tb-media-mic-state" dot={live ? "warn" : undefined} warn={v.mic === "denied" || v.mic === "unavailable"}>{capitalize(captureWords(v))}</StateLine>
			<AppletFacts items={[
				!!st.device && ["Device", st.device],
				opened(v.mic) && f && ["Guest records", fmtStream(f)],
				live && st.sampleRate > 0 && ["Capture", `${kHz(st.sampleRate)}, ${st.mode === "ring" ? "shared ring" : "messages"}`],
			]} />
			{v.micPerm === "denied" && <Blocked what="microphone" />}
			<AllowButton v={v} />
		</AppletSection>
	);
}

const Rule = () => <div role="separator" className="border-t border-ink/10" />;

export function MediaPanel(props: PopoverProps) {
	const v = useMedia();
	useTick();
	useEffect(() => watchPermissions(), []);
	return (
		<AppletPanel id={ID} title="Sound and media" icon={<SpeakerIcon size={16} waves={v.playing} muted={v.muted} />} {...pill(v)} width={360} monitor="log" settings="display" {...props}>
			<SoundSection v={v} />
			<Rule />
			<MicSection v={v} />
		</AppletPanel>
	);
}
