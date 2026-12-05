// Mengurai teks hasil OCR dari Kartu Keluarga (KK) atau KTP menjadi data orang.
// Murni fungsi teks (tanpa DOM) supaya mudah diuji.

const AGAMA = { ISLAM: 'Islam', KRISTEN: 'Kristen', KATOLIK: 'Katolik', KATHOLIK: 'Katolik', HINDU: 'Hindu', BUDDHA: 'Buddha', BUDHA: 'Buddha', KONGHUCU: 'Konghucu', KHONGHUCU: 'Konghucu' };
const STATUS_RE = /(BELUM\s*KAWIN|KAWIN\s*BELUM\s*TERCATAT|KAWIN\s*TERCATAT|CERAI\s*HIDUP|CERAI\s*MATI|KAWIN)/;
const HUBUNGAN_RE = /(KEPALA\s*KELUARGA|SUAMI|ISTRI|ANAK|MENANTU|CUCU|ORANG\s*TUA|MERTUA|FAMILI\s*LAIN|PEMBANTU|LAINNYA)/;
const PENDIDIKAN_RE = /(TIDAK\s*\/?\s*BELUM\s*SEKOLAH|BELUM\s*TAMAT\s*SD\S*|TAMAT\s*SD\S*|SLTP\S*|SLTA\S*|AKADEMI\S*(?:\s*MUDA)?|DIPLOMA\s*I[IV\/]*\S*(?:\s*STRATA\s*I+)?|STRATA\s*I+)/;
const GENDER_RE = /(LAKI\s*[-–—~]?\s*LAKI|LAKI|PEREMPUAN|PEREMPUA|WANITA|PRIA)/;
const DATE_RE = /(\d{2})\s*[-.\/]\s*(\d{2})\s*[-.\/]\s*(\d{4})/;
const KEEP_UPPER = new Set(['RT', 'RW', 'SD', 'SLTP', 'SLTA', 'BUMN', 'BUMD', 'PNS', 'TNI', 'RI', 'DPR', 'DPRD', 'WNI', 'WNA', 'II', 'III', 'IV']);

export function titleCase(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[a-z0-9]+/g, (w) => (KEEP_UPPER.has(w.toUpperCase()) ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1)));
}

// Huruf yang sering tertukar OCR dengan angka
const toDigits = (s) => s.replace(/[OoDQ]/g, '0').replace(/[Il|!\]\[]/g, '1').replace(/[Ss]/g, '5').replace(/B/g, '8').replace(/Z/g, '2').replace(/G/g, '6').replace(/[^0-9]/g, '');

function cleanLine(line) {
  return line
    .replace(/[|\[\]{}"“”'`_]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();
}

// Cari NIK 16 digit dalam baris; kembalikan { nik, start, end } (posisi di baris)
export function findNik(line) {
  const re = /[0-9OoDQIlSBZG|!]{4,}(?:\s?[0-9OoDQIlSBZG|!]{2,}){0,3}/g;
  let m;
  while ((m = re.exec(line))) {
    const raw = m[0];
    const realDigits = (raw.match(/[0-9]/g) || []).length;
    const d = toDigits(raw);
    if (realDigits >= 12 && d.length === 16) return { nik: d, start: m.index, end: m.index + raw.length };
  }
  return null;
}

function toISO(dd, mm, yyyy) {
  const d = +dd, m = +mm, y = +yyyy;
  if (d < 1 || d > 31 || m < 1 || m > 12 || y < 1900 || y > 2100) return '';
  return `${yyyy}-${mm}-${dd}`;
}
function findDate(s) {
  const fixed = s.replace(/(?<=\d)[Oo](?=\d)|(?<=[-.\/])[Oo]|[Oo](?=\d[-.\/])/g, '0');
  const m = DATE_RE.exec(fixed);
  return m ? { iso: toISO(m[1], m[2], m[3]), index: m.index, length: m[0].length } : null;
}

function statusLabel(s) {
  const t = (s || '').replace(/\s+/g, ' ');
  if (!t) return '';
  return titleCase(t);
}

// ---------- KK: baris tabel atas (nama, NIK, JK, tempat/tgl lahir, agama, pendidikan, pekerjaan) ----------
function parseKKRow1(line) {
  if (/^\s*NO\b|KARTU|KELUARGA\s*NO/.test(line)) return null; // nomor KK, bukan anggota
  const n = findNik(line);
  if (!n) return null;
  // nomor baris di depan (sering salah baca jadi S, I, 5), dll.)
  const before = line.slice(0, n.start).replace(/^\s*[0-9SIL|()]{1,2}[.)]?\s+(?=\S+)/, '').replace(/[^A-Z.,' -]/g, ' ').replace(/\s+/g, ' ').trim();
  let rest = line.slice(n.end);
  const row = { nama: titleCase(before), nik: n.nik };
  const no = /^\s*(\d{1,2})\b/.exec(line);
  if (no) row.no = +no[1];

  const g = GENDER_RE.exec(rest);
  if (g) {
    row.jk = /PEREMPUA|WANITA/.test(g[1]) ? 'Perempuan' : 'Laki-laki';
    rest = rest.slice(g.index + g[0].length);
  }
  const dt = findDate(rest);
  if (dt) {
    row.tempatLahir = titleCase(rest.slice(0, dt.index).replace(/[^A-Z .-]/g, ' ').trim());
    row.tanggalLahir = dt.iso;
    rest = rest.slice(dt.index + dt.length);
  }
  const ag = new RegExp(`\\b(${Object.keys(AGAMA).join('|')})\\b`).exec(rest);
  if (ag) {
    row.agama = AGAMA[ag[1]];
    rest = rest.slice(ag.index + ag[0].length);
  }
  const pd = PENDIDIKAN_RE.exec(rest);
  if (pd) rest = rest.slice(0, pd.index) + ' ' + rest.slice(pd.index + pd[0].length);
  // buang golongan darah di akhir
  rest = rest.replace(/[\s.]+$/, '').replace(/\s+(TIDAK\s*TAHU|AB|A|B|O|0|-)\s*[+-]?[\s.]*$/, '').replace(/[^A-Z\/ .-]/g, ' ').replace(/\s+/g, ' ').trim()
    .replace(/\s+(?!RI$)[A-Z.-]{1,2}$/, ''); // sisa noise kolom golongan darah
  if (rest) row.pekerjaan = titleCase(rest);
  return row;
}

// ---------- KK: baris tabel bawah (status kawin, hubungan, WNI, nama ayah, nama ibu) ----------
function parseKKRow2(line) {
  if (findNik(line)) return null;
  const st = STATUS_RE.exec(line);
  const hb = HUBUNGAN_RE.exec(line);
  const wn = /\b(WNI|WNA)\b/.exec(line);
  if (!st || (!hb && !wn)) return null;
  const row = { status: statusLabel(st[1]) };
  const no = /^\s*(\d{1,2})\b/.exec(line);
  if (no) row.no = +no[1];
  if (hb) row.hubungan = titleCase(hb[1]);
  const after = wn ? line.slice(wn.index + wn[0].length) : hb ? line.slice(hb.index + hb[0].length) : '';
  row.orangTua = after
    .replace(/\b[A-Z]?\d[\dA-Z\/-]*\b/g, ' ') // nomor paspor/KITAP
    .replace(/(^|\s)[-–—.]+(?=\s|$)/g, ' ')
    .replace(/[^A-Z.' ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return row;
}

// Memisahkan "NAMA AYAH NAMA IBU" memakai nama anggota KK yang dikenal
function splitParents(text, knownNames) {
  const t = (text || '').trim();
  if (!t) return { ayah: '', ibu: '' };
  const names = [...knownNames].map((x) => x.toUpperCase()).filter(Boolean).sort((a, b) => b.length - a.length);
  for (const n of names) {
    if (t.startsWith(n + ' ')) return { ayah: n, ibu: t.slice(n.length).trim() };
    if (t.endsWith(' ' + n)) return { ayah: t.slice(0, -n.length).trim(), ibu: n };
  }
  const w = t.split(' ');
  if (w.length === 2) return { ayah: w[0], ibu: w[1] };
  if (w.length === 4) return { ayah: w.slice(0, 2).join(' '), ibu: w.slice(2).join(' ') };
  return { ayah: t, ibu: '', ragu: true };
}

// ---------- Header (KK) dan isian KTP: "Kunci : nilai" ----------
const HEADER_KEYS = [
  ['namaKK', /NAMA\s*KEPALA\s*KELUARGA/],
  ['alamat', /ALAMAT/],
  ['rtrw', /RT\s*\/?\s*RW/],
  ['kodePos', /KODE\s*POS/],
  ['desa', /(?:DESA\s*[\/I1L]?\s*KELURAHAN|KE[LI1]+\s*[\/I1L]?\s*DESA|DESA\s*[\/I1L]?\s*KEL)/],
  ['kecamatan', /KECAMATAN/],
  ['kabupaten', /KABUPATEN\s*\/?\s*KOTA/],
  ['provinsi', /PROVINSI/],
  ['nama', /^NAMA\b/],
  ['ttl', /TEMPAT\s*[\/I1L]?\s*T[A-Z1]{1,6}\.?\s*LAHIR/],
  ['jk', /JENIS\s*KELAMIN/],
  ['agama', /AGAMA/],
  ['status', /STATUS\s*PERKAWINAN/],
  ['pekerjaan', /PEKERJAAN/],
  ['wn', /KEWARGANEGARAAN/],
  ['goldar', /GOL\.?\s*DARAH/],
  ['berlaku', /BERLAKU\s*HINGGA/],
];

function readKeyValues(lines) {
  const out = {};
  for (const line of lines) {
    const hits = [];
    for (const [key, re] of HEADER_KEYS) {
      const g = new RegExp(re.source, 'g');
      let m;
      while ((m = g.exec(line))) hits.push({ key, start: m.index, end: m.index + m[0].length });
    }
    hits.sort((a, b) => a.start - b.start);
    // buang hit yang tumpang tindih (mis. NAMA di dalam NAMA KEPALA KELUARGA)
    const clean = hits.filter((h, i) => !hits.some((o, j) => j !== i && o.start <= h.start && o.end >= h.end && (o.end - o.start) > (h.end - h.start)));
    clean.forEach((h, i) => {
      const next = clean[i + 1];
      const val = line.slice(h.end, next ? next.start : undefined).replace(/^\s*[:;.=-]+\s*/, '').replace(/\s*[:;]\s*$/, '').trim();
      if (val && !out[h.key]) out[h.key] = val;
    });
  }
  return out;
}

function composeAlamat(h) {
  const parts = [];
  if (h.alamat) parts.push(titleCase(h.alamat));
  if (h.rtrw) {
    const d = h.rtrw.replace(/[^0-9OoIl\/]/g, '');
    const [rt, rw] = d.split('/').map(toDigits);
    if (rt || rw) parts.push(`RT ${rt || '...'}/RW ${rw || '...'}`);
  }
  if (h.desa) parts.push(`Desa ${titleCase(h.desa)}`);
  if (h.kecamatan) parts.push(`Kec. ${titleCase(h.kecamatan)}`);
  if (h.kabupaten) parts.push(titleCase(h.kabupaten));
  return parts.join(', ');
}

function parseKTP(lines, kv) {
  const p = { sumber: 'KTP' };
  const n = lines.map(findNik).find(Boolean);
  if (n) p.nik = n.nik;
  if (kv.nama) p.nama = titleCase(kv.nama.replace(/[^A-Z.,' -]/g, ' ').replace(/\s+/g, ' ').trim());
  if (kv.ttl) {
    const dt = findDate(kv.ttl);
    if (dt) {
      p.tanggalLahir = dt.iso;
      p.tempatLahir = titleCase(kv.ttl.slice(0, dt.index).replace(/[^A-Z .-]/g, ' ').trim());
    } else p.tempatLahir = titleCase(kv.ttl.split(',')[0]);
  }
  if (kv.jk) p.jk = /PEREMPUA|WANITA/.test(kv.jk) ? 'Perempuan' : 'Laki-laki';
  if (kv.agama) {
    const k = Object.keys(AGAMA).find((a) => kv.agama.includes(a));
    if (k) p.agama = AGAMA[k];
  }
  if (kv.status) {
    const st = STATUS_RE.exec(kv.status);
    if (st) p.status = statusLabel(st[1]);
  }
  if (kv.pekerjaan) p.pekerjaan = titleCase(kv.pekerjaan.replace(/[^A-Z\/ .-]/g, ' ').trim());
  p.alamat = composeAlamat(kv);
  return p;
}

/**
 * @param {string} text teks mentah OCR
 * @returns {{ jenis: 'KK'|'KTP', alamat: string, anggota: object[] }}
 */
export function parseDocument(text) {
  const lines = String(text || '').split(/\r?\n/).map(cleanLine).filter(Boolean);
  const kv = readKeyValues(lines);
  const rows1 = lines.map(parseKKRow1).filter(Boolean);
  const rows2 = lines.map(parseKKRow2).filter(Boolean);
  const isKK = /KARTU\s*KELUARGA/.test(lines.join(' ')) || rows1.length >= 2 || (rows1.length >= 1 && rows2.length >= 1);

  if (!isKK) return { jenis: 'KTP', alamat: composeAlamat(kv), anggota: [parseKTP(lines, kv)] };

  const alamat = composeAlamat(kv);
  const anggota = rows1.map((r, i) => {
    // Nomor baris sering salah baca, jadi cocokkan berdasarkan urutan bila jumlahnya sama
    const r2 = (rows2.length === rows1.length ? rows2[i] : rows2.find((x) => r.no && x.no === r.no) || rows2[i]) || {};
    return { sumber: 'KK', ...r, status: r2.status || '', hubungan: r2.hubungan || '', orangTua: r2.orangTua || '', alamat };
  });
  const known = anggota.map((a) => a.nama);
  anggota.forEach((a) => {
    const s = splitParents(a.orangTua, known);
    a.ayah = titleCase(s.ayah);
    a.ibu = titleCase(s.ibu);
    a.orangTuaRagu = !!s.ragu;
    delete a.orangTua;
  });
  return { jenis: 'KK', alamat, anggota };
}
