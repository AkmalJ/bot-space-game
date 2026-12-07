// The ship's log — the brief's required record of what was found, kept as
// a real system: every scan, landing, site, anomaly and purchase writes a
// dated line here, the HUD shows the latest lines, and the codex counts
// the entries that matter. A find that is not in the log did not happen.

export function freshLog() {
  return { lines: [], codexFound: [] };
}

export function logLine(log, sol, kind, text) {
  log.lines.push({ sol, kind, text });
  if (log.lines.length > 220) log.lines.splice(0, log.lines.length - 220);
  return log.lines[log.lines.length - 1];
}

export function latestLines(log, count) {
  return log.lines.slice(-count);
}

// Records a codex discovery exactly once; returns true when it was new,
// so callers can fire the discovery moment (banner, tone, banner card).
export function recordCodex(log, entryId) {
  if (log.codexFound.includes(entryId)) return false;
  log.codexFound.push(entryId);
  return true;
}

export function codexCount(log) {
  return log.codexFound.length;
}
