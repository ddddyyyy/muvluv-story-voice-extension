/* global muvluvAudioTemplates */
"use strict";

function resolveMuvluvAudioPaths(buffer) {
  const bytes = ArrayBuffer.isView(buffer)
    ? new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength)
    : new Uint8Array(buffer);
  if (bytes[0] !== 0 || bytes[1] !== 97 || bytes[2] !== 115 || bytes[3] !== 109) return [];

  function number(cursor) {
    let result = 0;
    let scale = 1;
    for (let count = 0; count < 5; count++) {
      if (cursor.pos >= bytes.length) throw new Error("Truncated WebAssembly");
      const byte = bytes[cursor.pos++];
      result += (byte & 127) * scale;
      if (byte < 128) return result;
      scale *= 128;
    }
    throw new Error("Invalid WebAssembly integer");
  }

  // Relocations use variable-length integers. Keep all other bytes and require
  // a full-body match, then verify the relationships between matched functions.
  function normalize(start, end, sites) {
    const result = [];
    const positions = [];
    for (let pos = start; pos < end; pos++) {
      positions.push(pos);
      if (bytes[pos] === 16 && pos + 1 < end) {
        result.push("\x10");
        positions.push(++pos);
        while (pos < end && bytes[pos] >= 128) pos++;
        result.push("\xff");
      } else if (bytes[pos] < 128) result.push(String.fromCharCode(bytes[pos]));
      else {
        while (pos < end && bytes[pos] >= 128) pos++;
        if (pos >= end) throw new Error("Incomplete relocation");
        result.push("\xff");
      }
    }
    return sites ? sites.map(site => positions[site]) : result.join("");
  }

  let imported = 0;
  const functions = [];
  let table;
  const cursor = { pos: 8 };
  while (cursor.pos < bytes.length) {
    const tag = bytes[cursor.pos++];
    const length = number(cursor);
    const end = cursor.pos + length;
    if (end > bytes.length) throw new Error("Invalid WebAssembly section");
    if (tag === 2) {
      const count = number(cursor);
      for (let i = 0; i < count; i++) {
        const moduleLength = number(cursor);
        cursor.pos += moduleLength;
        const nameLength = number(cursor);
        cursor.pos += nameLength;
        // The supported Unity modules import functions only.
        if (bytes[cursor.pos++] !== 0) return [];
        number(cursor);
        imported++;
      }
    }
    if (tag === 9) {
      // Unity emits a single active, legacy function-table segment.
      if (number(cursor) !== 1 || number(cursor) !== 0 || bytes[cursor.pos++] !== 65) return [];
      const offset = number(cursor);
      if (bytes[cursor.pos++] !== 11) return [];
      const count = number(cursor);
      table = new Map();
      for (let i = 0; i < count; i++) table.set(offset + i, number(cursor));
    }
    if (tag === 10) {
      const count = number(cursor);
      for (let i = 0; i < count; i++) {
        const size = number(cursor);
        functions.push({ id: imported + i, start: cursor.pos, size });
        cursor.pos += size;
      }
      if (cursor.pos !== end) return [];
    }
    cursor.pos = end;
  }
  if (!table || !functions.length) return [];

  const normalizedBodies = new Map();
  function find(template) {
    const expected = atob(template.body);
    return functions.filter(fn => {
      if (Math.abs(fn.size - template.size) > Math.max(8, template.size / 12)) return false;
      if (!normalizedBodies.has(fn.id)) normalizedBodies.set(fn.id, normalize(fn.start, fn.start + fn.size));
      return normalizedBodies.get(fn.id) === expected;
    }).map(fn => {
      const sites = normalize(fn.start, fn.start + fn.size, template.sites);
      return { ...fn, sites };
    });
  }

  function directTarget(fn) {
    const site = fn.sites[0];
    return bytes[site] === 16 ? number({ pos: site + 1 }) : undefined;
  }

  function indirectTarget(fn, tail) {
    const site = fn.sites[0];
    for (let pos = Math.max(fn.start, site - 16); pos < site; pos++) {
      if (bytes[pos] !== 65) continue;
      const operand = { pos: pos + 1 };
      const slot = number(operand);
      if (operand.pos + tail.length !== site + 2) continue;
      if (tail.every((byte, i) => bytes[operand.pos + i] === byte)) return table.get(slot);
    }
    return undefined;
  }

  const frame = (fn, site = 0) => `wasm[${fn.id}]:0x${fn.sites[site].toString(16)}`;
  const matches = [];
  for (const template of muvluvAudioTemplates) {
    const found = Object.fromEntries(Object.entries(template).map(([key, value]) => [key, find(value)]));
    const { sharedStop, voiceStop, callers, volume, music, musicEntry } = found;
    if ([sharedStop, voiceStop, callers, volume, music, musicEntry].some(group => group.length !== 1)) continue;
    const dispatchId = indirectTarget(sharedStop[0], [32, 0, 65, 0, 16, 13]);
    if (indirectTarget(voiceStop[0], [32, 4, 65, 0, 16, 13]) !== dispatchId) continue;
    const dispatch = found.dispatch.filter(fn => fn.id === dispatchId);
    const parent = found.parent.filter(fn => indirectTarget(fn, [32, 1, 32, 2, 16, 13]) === callers[0].id);
    if (dispatch.length !== 1 || parent.length !== 1) continue;
    const grandparent = found.grandparent.filter(fn => directTarget(fn) === parent[0].id);
    const volumeCaller = found.volumeCaller.filter(fn => directTarget(fn) === volume[0].id);
    const musicCaller = found.musicCaller.filter(fn => directTarget(fn) === musicEntry[0].id);
    if ([grandparent, volumeCaller, musicCaller].some(group => group.length !== 1)) continue;
    matches.push({
      dispatch: frame(dispatch[0]), sharedStop: frame(sharedStop[0]), voiceStop: frame(voiceStop[0]),
      callers: callers[0].sites.map((_, i) => frame(callers[0], i)),
      parent: frame(parent[0]), grandparent: frame(grandparent[0]),
      dialogueVolume: [frame(volume[0]), frame(volumeCaller[0])],
      musicPlay: [frame(music[0]), frame(musicCaller[0])],
    });
  }
  return matches;
}
