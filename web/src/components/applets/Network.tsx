// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Pooya Parsa <pooya@pi0.io>
// The Network applet (Applet.tsx): the guest's Wisp network tunnel.
import { fmtBytes, fmtRate, fmtRateShort } from "../../format.ts";
import { KW } from "../../kw.ts";
import { DEFAULT_WISP_SERVERS } from "../../net.ts";
import { useStats } from "../../stats.ts";
import { useStore, type Options } from "../../store.ts";
import { SECOND, Spark, TONE } from "../Charts.tsx";
import type { PopoverProps } from "../ControlCenter.tsx";
import type { MenuItem } from "../Menu.tsx";
import { NetIcon } from "../icons.tsx";
import { AppletButton, AppletPanel, Bars, ICON, type AppletItemProps } from "./Applet.tsx";

/** Network rates map to a bar's fill on a log scale: NET_LO B/s and below empty, NET_HI B/s and above full. */
const NET_LO = 100, NET_HI = 10485760;
const netLevel = (n: number | null) => (n == null ? null : Math.min(1, Math.max(0, Math.log10(Math.max(1, n) / NET_LO) / Math.log10(NET_HI / NET_LO))));

const NET_W = 360;

/** Why there are no figures: not sampled (and why), or no sample yet. */
const whyNot = (idle: string | null | undefined, short = false) => (idle ? (short ? `not sampled (${idle})` : `Not sampled: ${idle}`) : short ? "waiting for the guest" : "Waiting for the guest…");

export function NetworkItem(props: AppletItemProps) {
	const st = useStats("lite");
	const net = KW.config.net;
	const g = !st.waiting && !st.idle ? st.guest : null;
	const rx = g?.derived.rx ?? null, tx = g?.derived.tx ?? null;
	const title = !net ? "Network: off" : rx != null && tx != null ? `Network ↓ ${fmtRateShort(rx)} · ↑ ${fmtRateShort(tx)}` : `Network: on; ${whyNot(st.idle, true)}`;
	return (
		<AppletButton id="net" title={title} wide off={!net} meter {...props}>
			<NetIcon off={!net} size={ICON} />
			{net && <Bars values={[netLevel(rx), netLevel(tx)]} />}
		</AppletButton>
	);
}

/** A URL's host (as written when it does not parse). */
function hostOf(u: string): string {
	try { return new URL(u).host || u; } catch { return u; }
}

/** Traffic (in and out together) above which the path's active links pulse, B/s. */
const PULSE_FLOOR = 1024;

type Tone = "on" | "idle" | "pending" | "warn" | "err";
const NODE: Record<Tone, string> = {
	on: "border-ink/20 text-fg", idle: "border-ink/12 text-faint", pending: "border-dashed border-ink/25 text-muted", warn: "border-warn/60 text-warn", err: "border-err/55 text-err",
};
const LINK: Record<Tone, string> = { on: "bg-ink/40", idle: "bg-ink/15", pending: "bg-ink/25", warn: "bg-warn/70", err: "bg-err/60" };

function Hop({ label, title, tone = "on", className = "" }: { label: string; title: string; tone?: Tone; className?: string }) {
	return <span title={title} className={`max-w-28 min-w-0 truncate rounded-md border px-1.5 py-[3px] text-[11px] leading-none select-text ${NODE[tone]} ${className}`}>{label}</span>;
}

function Link({ tone = "on", cut, pulse }: { tone?: Tone; cut?: boolean; pulse?: boolean }) {
	return (
		<span aria-hidden="true" className="relative flex h-3 min-w-3 flex-1 items-center">
			{tone === "pending" || cut
				? <span className={`h-0 w-full border-t border-dashed ${tone === "warn" ? "border-warn/70" : tone === "err" ? "border-err/60" : "border-ink/30"}`} />
				: <span className={`h-px w-full ${LINK[tone]} ${pulse ? "motion-safe:animate-pulse" : ""}`} />}
			{cut && <span className={`absolute left-1/2 -translate-x-1/2 bg-transparent text-[11px] leading-none font-semibold ${tone === "warn" ? "text-warn" : tone === "err" ? "text-err" : "text-faint"}`}>×</span>}
		</span>
	);
}

function PathSketch() {
	const st = useStats();
	const cfg = KW.config;
	const g = !st.waiting && !st.idle ? st.guest : null;
	const busy = (g?.derived.rx ?? 0) + (g?.derived.tx ?? 0) > PULSE_FLOOR;
	const eth = g?.raw.ifs.eth0;
	const guest = <Hop label="Guest" title={`The guest's eth0${eth ? ` (${eth})` : ""}`} />;
	if (!cfg.net) {
		return (
			<div id="tb-net-path" role="img" aria-label="No network device this boot: the guest is not connected" className="flex min-w-0 items-center font-sans">
				<Hop label="Guest" title="The guest: no network device this boot" tone="idle" />
				<span className="flex w-10"><Link tone="idle" cut /></span>
			</div>
		);
	}
	const page = <Hop label="Page" title="This page: the guest's network stack runs in the browser tab" />;
	const internetHop = <Hop label="Internet" title="The internet" />;
	const servers = cfg.wisp ?? DEFAULT_WISP_SERVERS;
	const wisp = servers.length === 1 ? hostOf(servers[0]!).replace(/:\d+$/, "") : `Wisp ×${servers.length}`;
	const wispTitle = `Wisp server${servers.length > 1 ? "s (the first to answer)" : ""}: ${servers.join(", ")}`;
	const words = `the guest, this page, Wisp server ${servers.length === 1 ? hostOf(servers[0]!) : `the fastest of ${servers.length}`}, the internet`;
	return (
		<div id="tb-net-path" role="img" aria-label={`Network path: ${words}`}
			className="grid min-w-0 grid-cols-[auto_minmax(12px,1fr)_auto_minmax(12px,1fr)_minmax(0,auto)_minmax(12px,1fr)_auto] items-center gap-y-1.5 font-sans">
			{guest}<Link pulse={busy} />{page}<Link pulse={busy} /><Hop label={wisp} title={wispTitle} /><Link pulse={busy} />{internetHop}
		</div>
	);
}

type Mode = "wisp" | "off";
const MODES: { id: Mode; label: string; title: string }[] = [
	{ id: "wisp", label: "Wisp tunnel", title: "The guest's connections go through a Wisp server" },
	{ id: "off", label: "Off", title: "No network device" },
];
const bootMode = (): Mode => (!KW.config.net ? "off" : "wisp");
const nextMode = (o: Options): Mode => (o.net === "off" ? "off" : "wisp");

function pickMode(m: Mode, o: Options): void {
	const ui = KW.ui!;
	if (m === "off") { ui.setOption("net", "off"); return; }
	if (o.net === "off") ui.setOption("net", o.wisp.trim() ? "custom" : "default");
}

function ModeRow({ pick }: { pick: (it: MenuItem) => void }) {
	const o = useStore((s) => s.options);
	const now = bootMode(), next = nextMode(o);
	return (
		<div className="flex min-w-0 flex-col gap-2 px-4 pt-2.5 pb-1">
			<div id="tb-net-mode" role="radiogroup" aria-label="Network mode" className="flex rounded-lg bg-ink/[0.07] p-0.5 font-sans">
				{MODES.map((m) => {
					const running = now === m.id, chosen = next === m.id;
					const pending = chosen && !running;
					return (
						<button key={m.id} id={`tb-net-mode-${m.id}`} type="button" role="radio" aria-checked={chosen}
							data-current={running ? "" : undefined} data-pending={pending ? "" : undefined} data-autofocus={chosen ? "" : undefined}
							title={`${m.title}${running ? " (this boot)" : pending ? " (when you reboot)" : ""}`}
							onClick={() => pickMode(m.id, o)}
							className={`flex h-7 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-md text-[12px] transition-colors focus-visible:outline-none pointer-coarse:h-9 ${running
								? "bg-ink/[0.14] font-medium text-fg"
								: pending ? "border border-dashed border-warn/70 text-fg hover:bg-ink/[0.07] focus-visible:bg-ink/[0.07]"
								: "text-muted hover:bg-ink/[0.07] hover:text-fg focus-visible:bg-ink/[0.07] focus-visible:text-fg"}`}>
							<span className="truncate">{m.label}</span>
							{running && next !== now && <span className="sr-only"> (this boot)</span>}
						</button>
					);
				})}
			</div>
			<PathSketch />
			{next !== now && (
				<div id="tb-net-pending" className="flex min-w-0 items-center gap-2 font-sans">
					<span role="status" className="min-w-0 flex-1 text-[11.5px] leading-snug text-warn">
						{next === "off" ? "No network" : "Wisp tunnel"} applies when you reboot.
					</span>
					<button id="tb-net-reboot" type="button" className="btn btn-sm flex-none" onClick={() => pick({ label: "Reboot to apply", run: () => void KW.ui!.confirmReboot() })}>Reboot to apply</button>
				</div>
			)}
		</div>
	);
}

function Rate({ label, arrow, color, value }: { label: string; arrow: string; color: string; value: number | null }) {
	return (
		<span className="flex min-w-0 items-baseline gap-1.5">
			<span aria-hidden="true" className="size-2 flex-none translate-y-[-1px] rounded-full" style={{ background: color }} />
			<span className="font-sans text-[11px] text-faint">{label}</span>
			<span className="text-[15px] leading-none text-fg tabular-nums"><span aria-hidden="true" className="text-muted">{arrow} </span>{value != null ? fmtRate(value) : "–"}</span>
		</span>
	);
}

function Fact({ label, value, title, className = "text-fg" }: { label: string; value: string; title?: string; className?: string }) {
	return (
		<div className="contents">
			<dt className="py-0.5 font-sans text-[11px] whitespace-nowrap text-faint">{label}</dt>
			<dd className={`min-w-0 truncate py-0.5 text-[11.5px] select-text ${className}`} title={title ?? value}>{value}</dd>
		</div>
	);
}

function Traffic() {
	const st = useStats();
	const cfg = KW.config;
	const g = !st.waiting && !st.idle ? st.guest : null;
	const rx = g?.derived.rx ?? null, tx = g?.derived.tx ?? null;
	const devs = g ? g.raw.net.filter((n) => n.name !== "lo") : [];
	const tot = devs.reduce((s, x) => ({ rx: s.rx + x.rx, tx: s.tx + x.tx }), { rx: 0, tx: 0 });
	const routes = cfg.routes ? Object.keys(cfg.routes) : [];
	return (
		<div id="tb-net-traffic" className="flex flex-col gap-2.5 px-4 pt-2.5 pb-3">
			<div className="flex min-w-0 flex-wrap items-baseline gap-x-5 gap-y-1">
				<Rate label="In" arrow="↓" color={TONE.net} value={rx} />
				<Rate label="Out" arrow="↑" color={SECOND} value={tx} />
				{!g && <span className="ml-auto font-sans text-[11px] text-faint">{whyNot(st.idle)}</span>}
			</div>
			<Spark points={st.points} height={44} fmt={fmtRate} label="Network traffic" series={[
				{ get: (p) => p.rx, label: "in", color: TONE.net, area: true },
				{ get: (p) => p.tx, label: "out", color: SECOND },
			]} />
			<dl className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4">
				{devs.length > 0 && <Fact label={devs.length > 1 ? "Interfaces" : "Interface"} value={devs.map((d) => `${d.name} ${g?.raw.ifs[d.name] ?? ""}`.trim()).join(" · ")} />}
				{g && <Fact label="Since boot" value={`in ${fmtBytes(tot.rx)} · out ${fmtBytes(tot.tx)}`} />}
				{routes.length > 0 && (
					<Fact label="HTTP mirrors" value={`${routes[0]}${routes.length > 1 ? ` and ${routes.length - 1} more` : ""}, by the page's fetch()`}
						title={`Plain HTTP to these hosts is answered by the page from their CORS mirrors:\n${routes.map((h) => `${h} → ${cfg.routes![h]}`).join("\n")}`} />
				)}
			</dl>
		</div>
	);
}

export function NetworkPanel(props: PopoverProps) {
	const st = useStats();
	const net = KW.config.net;
	const g = !st.waiting && !st.idle ? st.guest : null;
	const eth = g?.raw.ifs.eth0;
	const down = net && eth === "down";
	return (
		<AppletPanel id="net" title="Network" icon={<NetIcon off={!net} size={16} />} state={down ? "Link down" : undefined} tone="warn" width={NET_W}
			monitor="status" settings="network" {...props}>
			{(pick) => (
				<>
					<ModeRow pick={pick} />
					{net && <Traffic />}
				</>
			)}
		</AppletPanel>
	);
}
