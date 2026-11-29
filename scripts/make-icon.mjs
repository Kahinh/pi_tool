// Génère `src-tauri/app-icon.png` (1024×1024), icône originale de pi_tool : carré arrondi sombre,
// trois losanges isométriques (joueur bleu, ennemi rouge, case à viser jaune).
// Puis : `npx tauri icon src-tauri/app-icon.png -o src-tauri/icons`. Aucune dépendance.
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const S = 1024;
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const BG = hex('#262938');
const TILE = hex('#3b4157');
const PLAYER = hex('#3b82f6');
const ENEMY = hex('#e5484d');
const TARGET = hex('#f5c518');

const px = Buffer.alloc(S * S * 4);
const R = 200;
const inRounded = (x, y) => {
  const cx = Math.min(Math.max(x, R), S - 1 - R);
  const cy = Math.min(Math.max(y, R), S - 1 - R);
  return (x - cx) ** 2 + (y - cy) ** 2 <= R * R;
};
// Losange iso (largeur 2h, hauteur h) centré sur (cx, cy).
const W = 300;
const H = 150;
const inDiamond = (x, y, cx, cy, k = 1) => Math.abs(x - cx) / ((W / 2) * k) + Math.abs(y - cy) / ((H / 2) * k) <= 1;
const tiles = [
  [S / 2, S / 2 - H, null],
  [S / 2 - W / 2, S / 2 - H / 2, null],
  [S / 2 + W / 2, S / 2 - H / 2, ENEMY],
  [S / 2 - W, S / 2, null],
  [S / 2, S / 2, null],
  [S / 2 + W, S / 2, null],
  [S / 2 - W / 2, S / 2 + H / 2, PLAYER],
  [S / 2 + W / 2, S / 2 + H / 2, null],
  [S / 2, S / 2 + H, TARGET],
];

for (let y = 0; y < S; y++) {
  for (let x = 0; x < S; x++) {
    const o = (y * S + x) * 4;
    if (!inRounded(x, y)) continue;
    let c = BG;
    for (const [cx, cy, color] of tiles) if (inDiamond(x, y, cx, cy, 0.9)) c = color ?? TILE;
    px[o] = c[0];
    px[o + 1] = c[1];
    px[o + 2] = c[2];
    px[o + 3] = 255;
  }
}

const raw = Buffer.alloc((S * 4 + 1) * S);
for (let y = 0; y < S; y++) px.copy(raw, y * (S * 4 + 1) + 1, y * S * 4, (y + 1) * S * 4);
const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const c = Buffer.alloc(4);
  c.writeUInt32BE(crc(td));
  return Buffer.concat([len, td, c]);
};
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(S, 0);
ihdr.writeUInt32BE(S, 4);
ihdr[8] = 8;
ihdr[9] = 6;
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk('IHDR', ihdr),
  chunk('IDAT', deflateSync(raw, { level: 9 })),
  chunk('IEND', Buffer.alloc(0)),
]);
writeFileSync(new URL('../src-tauri/app-icon.png', import.meta.url), png);
console.log('src-tauri/app-icon.png écrit');
