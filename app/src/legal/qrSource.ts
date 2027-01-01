// A QR code for a short address, as source text for the page Get GoServe (CR-0152): a laptop shows the page's own address as a code to scan, and that address is only known in the browser.
// Byte mode, error level L, versions 1 to 5 (up to 106 bytes), one block. Plain script, no library: tests/unit/smallPages.test.ts holds it against codes that a reader has read.
export const QR_SOURCE = `
function gsQr(text) {
  var bytes = unescape(encodeURIComponent(text)).split('').map(function (c) { return c.charCodeAt(0); });
  var CAP = [0, 17, 32, 53, 78, 106], DATA = [0, 19, 34, 55, 80, 108], EC = [0, 7, 10, 15, 20, 26];
  var v = 1, i, j, k; while (v <= 5 && bytes.length > CAP[v]) v++;
  if (v > 5) return null;
  var n = 17 + 4 * v, bits = [];
  function put(val, len) { for (var b = len - 1; b >= 0; b--) bits.push((val >> b) & 1); }
  put(4, 4); put(bytes.length, 8); bytes.forEach(function (b) { put(b, 8); });
  for (i = 0; i < 4 && bits.length < DATA[v] * 8; i++) bits.push(0);
  while (bits.length % 8) bits.push(0);
  var data = [];
  for (i = 0; i < bits.length; i += 8) { var x = 0; for (j = 0; j < 8; j++) x = (x << 1) | bits[i + j]; data.push(x); }
  for (i = 0; data.length < DATA[v]; i++) data.push(i % 2 ? 17 : 236);
  var exp = [], log = [], g = 1;
  for (i = 0; i < 255; i++) { exp[i] = g; log[g] = i; g <<= 1; if (g & 256) g ^= 285; }
  function mul(a, b) { return a && b ? exp[(log[a] + log[b]) % 255] : 0; }
  var gen = [1];
  for (i = 0; i < EC[v]; i++) { var next = gen.concat([0]); for (k = 0; k < gen.length; k++) next[k + 1] ^= mul(gen[k], exp[i]); gen = next; }
  var rem = []; for (i = 0; i < EC[v]; i++) rem.push(0);
  data.forEach(function (d) { var f = d ^ rem.shift(); rem.push(0); for (var q = 0; q < rem.length; q++) rem[q] ^= mul(gen[q + 1], f); });
  var words = data.concat(rem), m = [], fixed = [];
  for (i = 0; i < n; i++) { m.push([]); fixed.push([]); for (j = 0; j < n; j++) { m[i].push(0); fixed[i].push(false); } }
  function set(r, c, on) { if (r >= 0 && r < n && c >= 0 && c < n) { m[r][c] = on ? 1 : 0; fixed[r][c] = true; } }
  [[0, 0], [0, n - 7], [n - 7, 0]].forEach(function (p) {
    for (var dy = -1; dy <= 7; dy++) for (var dx = -1; dx <= 7; dx++) set(p[0] + dy, p[1] + dx, dx >= 0 && dx <= 6 && dy >= 0 && dy <= 6 && (dx === 0 || dx === 6 || dy === 0 || dy === 6 || (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4)));
  });
  for (i = 8; i < n - 8; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  if (v >= 2) for (i = -2; i <= 2; i++) for (j = -2; j <= 2; j++) set(n - 7 + i, n - 7 + j, Math.max(Math.abs(i), Math.abs(j)) !== 1);
  for (i = 0; i < 9; i++) { if (!fixed[8][i]) set(8, i, false); if (!fixed[i][8]) set(i, 8, false); }
  for (i = 0; i < 8; i++) { set(8, n - 1 - i, false); set(n - 1 - i, 8, false); }
  set(n - 8, 8, true);
  var at = 0, up = true;
  for (var col = n - 1; col > 0; col -= 2) {
    if (col === 6) col--;
    for (i = 0; i < n; i++) { var r = up ? n - 1 - i : i; for (j = 0; j < 2; j++) { var c = col - j; if (!fixed[r][c]) { m[r][c] = at < words.length * 8 ? (words[at >> 3] >> (7 - (at & 7))) & 1 : 0; at++; } } }
    up = !up;
  }
  var MASK = [function (r, c) { return (r + c) % 2 === 0; }, function (r) { return r % 2 === 0; }, function (r, c) { return c % 3 === 0; }, function (r, c) { return (r + c) % 3 === 0; },
    function (r, c) { return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0; }, function (r, c) { return (r * c) % 2 + (r * c) % 3 === 0; },
    function (r, c) { return ((r * c) % 2 + (r * c) % 3) % 2 === 0; }, function (r, c) { return ((r + c) % 2 + (r * c) % 3) % 2 === 0; }];
  function made(k) {
    var o = m.map(function (row, r) { return row.map(function (b, c) { return fixed[r][c] ? b : b ^ (MASK[k](r, c) ? 1 : 0); }); });
    var f = (1 << 3) | k, d = f << 10;
    for (var b = 14; b >= 10; b--) if ((d >> b) & 1) d ^= 1335 << (b - 10);
    f = ((f << 10) | d) ^ 21522;
    function bit(q) { return (f >> q) & 1; }
    for (var q = 0; q <= 5; q++) o[q][8] = bit(q);
    o[7][8] = bit(6); o[8][8] = bit(7); o[8][7] = bit(8);
    for (q = 9; q < 15; q++) o[8][14 - q] = bit(q);
    for (q = 0; q < 8; q++) o[8][n - 1 - q] = bit(q);
    for (q = 8; q < 15; q++) o[n - 15 + q][8] = bit(q);
    return o;
  }
  function cost(o) {
    var p = 0, dark = 0, r, c, run;
    for (r = 0; r < n; r++) { run = 1; for (c = 1; c <= n; c++) { if (c < n && o[r][c] === o[r][c - 1]) run++; else { if (run >= 5) p += run - 2; run = 1; } } }
    for (c = 0; c < n; c++) { run = 1; for (r = 1; r <= n; r++) { if (r < n && o[r][c] === o[r - 1][c]) run++; else { if (run >= 5) p += run - 2; run = 1; } } }
    for (r = 0; r < n - 1; r++) for (c = 0; c < n - 1; c++) if (o[r][c] === o[r][c + 1] && o[r][c] === o[r + 1][c] && o[r][c] === o[r + 1][c + 1]) p += 3;
    for (r = 0; r < n; r++) for (c = 0; c < n; c++) dark += o[r][c];
    return p + Math.floor(Math.abs(dark * 20 - n * n * 10) / (n * n)) * 10;
  }
  var best = null, least = Infinity;
  for (k = 0; k < 8; k++) { var o = made(k), p = cost(o); if (p < least) { least = p; best = o; } }
  return best;
}`;
