#!/usr/bin/env node
// Generated from packages/kit/src by scripts/sync-skills.mjs: edit it there.
// Works on the normalized exchange file. All intervals are half-open frame ranges.
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

function check(pass, reason) { if (!pass) throw Error(reason); }
const frame = n => Number.isSafeInteger(n) && n >= 0;

export function audit(edit) {
  check(edit.format === "animspec-edit/1", "Import the OTIO file with animspec-otio import first");
  check(Number.isFinite(edit.fps) && edit.fps > 0 && edit.fps <= 240 && Array.isArray(edit.tracks) && edit.tracks.length, "Invalid rate or tracks");
  const seen = new Set(), flags = [], tracks = [];
  for (const track of edit.tracks) {
    check(["Video","Audio"].includes(track.kind) && Array.isArray(track.items), "Invalid track");
    let at = 0;
    for (const c of track.items) {
      check(typeof c.id === "string" && c.id.trim() && !seen.has(c.id), "Missing or duplicate clip ID");
      seen.add(c.id);
      check(frame(c.frames) && c.frames && frame(c.start ?? 0) && frame(at + c.frames), "Invalid duration or source start for " + c.id);
      const flag = reason => flags.push({ id:c.id, at, reason });
      if (c.gap) flag("gap");
      else {
        if (!c.url && (!c.reference || c.reference.OTIO_SCHEMA === "MissingReference.1")) flag("offline");
        if (c.frames < edit.fps / 2) flag("under half a second");
      }
      at += c.frames;
    }
    tracks.push({ name:track.name, kind:track.kind, frames:at });
  }
  const frames = Math.max(...tracks.map(t => t.frames));
  check(frames > 0, "Empty edit");
  return { frames, seconds:frames / edit.fps, fps:edit.fps, tracks, flags };
}

// OTIO clip markers live in source space. Track and stack markers move with the edit.
function moveMarkers(markers = [], windows) {
  let dest = 0;
  const result = [];
  for (const [a,b] of windows) {
    for (const m of markers) {
      check(frame(m.at) && frame(m.duration ?? 0), "Invalid marker");
      const point = !m.duration, first = Math.max(m.at, a), last = Math.min(m.at + (m.duration ?? 0), b);
      if (point ? m.at >= a && m.at < b : last > first)
        result.push({...m, at:dest + first - a, duration:point ? 0 : last - first});
    }
    dest += b - a;
  }
  return result;
}

export function cut(edit, windows) {
  const { frames } = audit(edit);
  check(Array.isArray(windows) && windows.length, "Supply nonempty [start,end) ranges");
  let previous = 0;
  for (const w of windows) {
    check(Array.isArray(w) && w.length === 2 && w.every(frame) && w[0] >= previous && w[1] > w[0] && w[1] <= frames,
      "Expected ordered, disjoint, in-bounds frame ranges");
    previous = w[1];
  }
  const tracks = edit.tracks.map((track,index) => {
    const items = [], used = new Set();
    for (const [a,b] of windows) {
      let at = 0;
      for (const c of track.items) {
        const left = Math.max(a, at), right = Math.min(b, at + c.frames);
        if (left < right) {
          const id = used.has(c.id) ? c.id + "~" + a : c.id;
          used.add(c.id);
          const start = (c.start ?? 0) + left - at;
          const metadata = {...c.metadata, animspec:{...c.metadata?.animspec,id,sourceId:c.metadata?.animspec?.sourceId ?? c.id}};
          const markers = moveMarkers(c.markers, [[start,start+right-left]]).map(m=>({...m,at:m.at+start}));
          items.push({...c, id, metadata, markers, start, frames:right-left});
        }
        at += c.frames;
      }
      if (at < b) items.push({ id:"pad-"+index+"-"+a, name:"Gap", gap:true, frames:b-Math.max(a,at) });
    }
    return {...track, items, markers:moveMarkers(track.markers,windows)};
  });
  const result = {...edit, tracks, markers:moveMarkers(edit.markers,windows),
    metadata:{...edit.metadata, animspec:{...edit.metadata?.animspec,review:"draft",sourceWindows:windows}}};
  audit(result);
  return result;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const [cmd,input,keep,out,...extra] = process.argv.slice(2);
    const json = file => JSON.parse(readFileSync(file,"utf8"));
    if (cmd === "audit" && input && !keep) console.log(JSON.stringify(audit(json(input)),null,2));
    else if (cmd === "cut" && out && !extra.length) {
      const result = cut(json(input),json(keep));
      writeFileSync(out,JSON.stringify(result,null,2)+"\n",{flag:"wx"});
      console.log(JSON.stringify(audit(result)));
    } else throw Error("editor.mjs audit edit.json | cut edit.json keep.json new-edit.json");
  } catch(e) { console.error(e.message); process.exitCode = 1; }
}
