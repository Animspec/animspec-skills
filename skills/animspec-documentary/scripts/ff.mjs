// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// Every blocking ffmpeg and ffprobe call in the kit goes through here (#90), so none can run forever:
// - each has a timeout (ANIMSPEC_FF_TIMEOUT_MS overrides the default; a call may pass its own);
// - on timeout the child gets SIGKILL: a stuck filter graph can ignore SIGTERM and keep a core busy for days;
// - ffmpeg always gets -nostdin, so it never waits on a terminal.
// Streaming encoders (frames piped to `spawn("ffmpeg", …)`) don't use this: when their parent dies the pipe
// closes and ffmpeg ends on its own. test/ff.test.mjs fails on a blocking call made anywhere else.
import { execFileSync, spawnSync } from "node:child_process";

const env = Number(process.env.ANIMSPEC_FF_TIMEOUT_MS);
/** Default limits in ms: ffmpeg 30 minutes (a long encode), ffprobe 2 minutes. */
export const FF_TIMEOUT = Number.isFinite(env) && env > 0 ? env : 30 * 60 * 1000;
export const PROBE_TIMEOUT = Number.isFinite(env) && env > 0 ? Math.min(env, 120000) : 120000;

const withNostdin = (args) => (args.includes("-nostdin") ? args : ["-nostdin", ...args]);
const opts = (o, timeout) => ({ ...o, timeout: o.timeout ?? timeout, killSignal: "SIGKILL" });

/** ffmpeg, blocking; throws on failure or timeout. Same options as execFileSync. */
export const ffmpegSync = (args, o = {}) => execFileSync("ffmpeg", withNostdin(args), opts(o, FF_TIMEOUT));
/** ffmpeg, blocking, returning { status, stdout, stderr, error } instead of throwing (to read its log). */
export const ffmpegRun = (args, o = {}) => spawnSync("ffmpeg", withNostdin(args), opts(o, FF_TIMEOUT));
/** ffprobe, blocking; throws on failure or timeout. */
export const ffprobeSync = (args, o = {}) => execFileSync("ffprobe", args, opts(o, PROBE_TIMEOUT));
