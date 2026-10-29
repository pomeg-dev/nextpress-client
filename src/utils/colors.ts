/** True if `h` is a 3- or 6-digit hex colour (e.g. `#abc`, `#aabbcc`). */
export function isHex(h: string): boolean {
  const reg = /^#([0-9a-f]{3}){1,2}$/i;
  return reg.test(h);
}
