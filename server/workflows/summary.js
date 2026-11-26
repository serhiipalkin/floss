// A workflow description as stored: trimmed, no control characters, at most 600 characters.
export function cleanDesc(s) {
  const t = s.trim().replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, ''), cps = [...t];
  return cps.length > 600 ? `${cps.slice(0, 599).join('')}…` : t;
}
