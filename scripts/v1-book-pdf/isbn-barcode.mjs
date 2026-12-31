/** An EAN-13 barcode, bars and digits. */
export function barcodeSvg(isbn) {
  const d = isbn.replace(/[^0-9]/g, '').split('').map(Number);
  const check = (10 - (d.slice(0, 12).reduce((s, x, i) => s + x * (i % 2 ? 3 : 1), 0) % 10)) % 10;
  if (d.length !== 13 || d[12] !== check) throw new Error(`STOP: ${isbn} is not a valid 13-digit ISBN`);
  const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
  const flip = (c) => c.replace(/./g, (b) => (b === '1' ? '0' : '1'));
  const G = L.map((c) => flip(c).split('').reverse().join(''));
  const P = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'][d[0]];
  const bits = `101${d.slice(1, 7).map((x, i) => (P[i] === 'L' ? L : G)[x]).join('')}01010${d.slice(7).map((x) => flip(L[x])).join('')}101`;
  const guard = (i) => i < 3 || i > 91 || (i > 44 && i < 50);
  const bars = bits.split('').map((b, i) => (b === '1' ? `<rect x="${i + 11}" y="11" width="1.02" height="${guard(i) ? 50 : 45}"/>` : '')).join('');
  const text = (x, s, w) => `<text x="${x}" y="65" textLength="${w}" font-size="9.5">${s}</text>`;
  const n = d.join('');
  return `<svg viewBox="0 0 117 70" xmlns="http://www.w3.org/2000/svg" font-family="Inter, sans-serif" fill="#000" style="width:100%;height:100%"><text x="58.5" y="8" text-anchor="middle" font-size="7">ISBN ${isbn}</text>${bars}${text(2, n[0], 6)}${text(16, n.slice(1, 7), 38)}${text(63, n.slice(7), 38)}</svg>`;
}
