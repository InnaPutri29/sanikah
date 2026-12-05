import { jsPDF } from 'jspdf';

// Ukuran dalam milimeter (A4 = 210 x 297)
const PAGE_W = 210;
const L = 30; // margin kiri
const R = 182; // batas kanan
const X2 = 115; // kolom tanda tangan kanan
const TOP = 22;
const MAXY = 284;

const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

const s = (v) => (v ?? '').toString().trim();
const parseDate = (iso) => {
  const [y, m, d] = s(iso).split('-').map(Number);
  return y && m && d ? new Date(y, m - 1, d) : null;
};
export const tgl = (iso) => {
  const d = parseDate(iso);
  return d ? `${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}` : '';
};
export const hari = (iso) => {
  const d = parseDate(iso);
  return d ? HARI[d.getDay()] : '';
};
const ttl = (p) => [s(p?.tempatLahir), tgl(p?.tanggalLahir)].filter(Boolean).join(', ');
const or = (v, n = 25) => s(v) || '.'.repeat(n);

class Writer {
  constructor(pdf, { lh = 5.6, colon = 96 } = {}) {
    this.pdf = pdf;
    this.lh = lh;
    this.colon = colon;
    this.y = TOP;
    pdf.setFont('times', 'normal');
    pdf.setFontSize(12);
    pdf.setLineHeightFactor(lh / (12 * 25.4 / 72));
  }
  font(style = 'normal') { this.pdf.setFont('times', style); }
  need() { if (this.y > MAXY) { this.pdf.addPage(); this.y = TOP; } }
  dots(w) { return '.'.repeat(Math.max(3, Math.floor(w / this.pdf.getTextWidth('.')))); }
  gap(n = 1) { this.y += this.lh * n; }

  line(str, x = L, opt) {
    this.need();
    this.pdf.text(str, x, this.y, opt);
    this.y += this.lh;
  }
  // Teks yang otomatis dipecah jika terlalu panjang
  wrap(str, x = L, w = R - x) {
    this.pdf.splitTextToSize(str, w).forEach((ln) => this.line(ln, x));
  }
  model(name) {
    this.pdf.text(name, R, this.y, { align: 'right' });
    this.y += this.lh * 2;
  }
  title(str, nomor = null) {
    const pdf = this.pdf;
    this.font('bold');
    const w = pdf.getTextWidth(str);
    pdf.text(str, PAGE_W / 2, this.y, { align: 'center' });
    pdf.setLineWidth(0.3);
    pdf.line(PAGE_W / 2 - w / 2, this.y + 0.9, PAGE_W / 2 + w / 2, this.y + 0.9);
    this.font();
    this.y += this.lh;
    if (nomor !== null) this.line(`Nomor: ${s(nomor) || this.dots(60)}`, PAGE_W / 2, { align: 'center' });
  }
  row(label, value, { x = L, bold = false, colon = this.colon } = {}) {
    const pdf = this.pdf;
    this.need();
    this.font(bold ? 'bold' : 'normal');
    pdf.text(label, x, this.y);
    pdf.text(':', colon, this.y);
    const vx = colon + 3;
    const w = R - vx;
    const v = s(value);
    const lines = v ? pdf.splitTextToSize(v, w) : [this.dots(w)];
    lines.forEach((ln, i) => {
      if (i) this.need();
      pdf.text(ln, vx, this.y);
      this.y += this.lh;
    });
    this.font();
  }
  para(str, { x = L, w = R - L } = {}) {
    const n = this.pdf.splitTextToSize(str, w).length;
    if (this.y + n * this.lh > MAXY) { this.pdf.addPage(); this.y = TOP; }
    this.pdf.text(str, x, this.y, { align: 'justify', maxWidth: w });
    this.y += n * this.lh;
  }
  // Nama penanda tangan: tebal + garis bawah, atau titik-titik bila kosong
  signName(name, x, w = 62) {
    const n = s(name);
    if (!n) { this.pdf.text(this.dots(w), x, this.y); return; }
    this.font('bold');
    this.pdf.text(n, x, this.y);
    this.pdf.setLineWidth(0.25);
    this.pdf.line(x, this.y + 0.9, x + this.pdf.getTextWidth(n), this.y + 0.9);
    this.font();
  }
  // Beberapa kolom tanda tangan sejajar
  signCols(cols, space = 22) {
    const y0 = this.y;
    let max = 0;
    cols.forEach((c) => {
      c.lines.forEach((t, i) => this.pdf.text(t, c.x, y0 + i * this.lh));
      max = Math.max(max, c.lines.length);
    });
    this.y = y0 + (max - 1) * this.lh + space;
    if (this.y > MAXY) { this.pdf.addPage(); this.y = TOP + space; }
    cols.forEach((c) => this.signName(c.name, c.x));
    this.y += this.lh;
  }
}

// ---------- Bagian yang dipakai berulang ----------

function tempatTanggal(d) {
  return `${or(d.surat.tempat, 22)}, ${tgl(d.surat.tanggal) || '.'.repeat(25)}`;
}

function headerDesa(w, d, bold = false) {
  w.row('KANTOR DESA/KELURAHAN', s(d.surat.desa).toUpperCase(), { bold });
  w.row('KECAMATAN', s(d.surat.kecamatan).toUpperCase(), { bold });
  w.row('KABUPATEN/KOTA', s(d.surat.kabupaten).toUpperCase(), { bold });
}

function kepalaDesa(w, d, footnote) {
  w.gap(0.6);
  w.line(tempatTanggal(d), X2);
  w.wrap(`Kepala Desa/Kelurahan ${s(d.surat.desa)}`, X2);
  w.y += 20;
  w.signName(d.surat.kepalaDesa, X2);
  w.y += w.lh;
  if (footnote && !s(d.surat.kepalaDesa)) {
    w.gap(0.5);
    footnote.forEach((f) => w.line(f));
  }
}

// Data diri bernomor 1-8 (Nama, Bin/Binti, NIK, TTL, WN, Agama, Pekerjaan, Alamat)
function personRows(w, p, binLabel, { prefix, x = L + 6 } = {}) {
  if (prefix) w.pdf.text(prefix, L, w.y);
  w.row('1.  Nama lengkap dan alias', p?.nama, { x });
  w.row(`2.  ${binLabel}`, p?.bin, { x });
  w.row('3.  Nomor Induk Kependudukan', p?.nik, { x });
  w.row('4.  Tempat dan tanggal lahir', ttl(p), { x });
  w.row('5.  Kewarganegaraan', p?.kewarganegaraan, { x });
  w.row('6.  Agama', p?.agama, { x });
  w.row('7.  Pekerjaan', p?.pekerjaan, { x });
  w.row('8.  Alamat', p?.alamat, { x });
}

function parentRows(w, p) {
  w.row('Nama Lengkap dan alias', p?.nama);
  w.row('Nomor Induk Kependudukan (NIK)', p?.nik);
  w.row('Tempat dan tanggal lahir', ttl(p));
  w.row('Kewarganegaraan', p?.kewarganegaraan);
  w.row('Agama', p?.agama);
  w.row('Pekerjaan', p?.pekerjaan);
  w.row('Alamat', p?.alamat);
}

function statusText(p, who) {
  const st = s(p?.status);
  if (who === 'suami' && st === 'Beristri') return `Beristri ke-${s(p.istriKe) || '...'}`;
  return st;
}
const firstMarriage = (p) => ['Jejaka', 'Perawan'].includes(s(p?.status));

// ---------- Formulir ----------

function N1(w, d, who) {
  const p = d[who];
  // N1 bisa diterbitkan desa lain (asal calon): timpa data desa dengan isian khusus N1
  if (p.n1Lain && p.n1) {
    const o = Object.fromEntries(Object.entries(p.n1).filter(([, v]) => s(v)));
    d = { ...d, surat: { ...d.surat, ...o } };
  }
  const ortu = who === 'suami' ? d.ortuSuami : d.ortuIstri;
  w.model('Model N1');
  headerDesa(w, d);
  w.gap(0.8);
  w.title('PENGANTAR NIKAH', (who === 'suami' ? d.surat.nomorN1Suami : d.surat.nomorN1Istri) ?? '');
  w.gap(0.5);
  w.line('Yang bertanda tangan di bawah ini menjelaskan dengan sesungguhnya bahwa:');
  w.row('1.  Nama', p.nama);
  w.row('2.  Nomor Induk Kependudukan', p.nik);
  w.row('3.  Jenis kelamin', who === 'suami' ? 'Laki-laki' : 'Perempuan');
  w.row('4.  Tempat dan tanggal lahir', ttl(p));
  w.row('5.  Kewarganegaraan', p.kewarganegaraan);
  w.row('6.  Agama', p.agama);
  w.row('7.  Pekerjaan', p.pekerjaan);
  w.row('8.  Alamat', p.alamat);
  w.line('9.  Status Perkawinan:');
  w.line('a. Laki-laki: Jejaka,', L + 6);
  w.row('duda, atau beristri ke.....', who === 'suami' ? statusText(p, who) : '-', { x: L + 10 });
  w.row('b. Perempuan: Perawan, janda', who === 'istri' ? statusText(p, who) : '-', { x: L + 6 });
  w.row('10. Nama Istri/suami terdahulu', firstMarriage(p) ? '-' : p.pasanganTerdahulu);
  w.line('Adalah benar anak dari perkawinan seorang pria :');
  parentRows(w, ortu.ayah);
  w.gap(0.4);
  w.line('Dengan seorang wanita :');
  parentRows(w, ortu.ibu);
  w.para('Demikian surat pengantar ini dibuat dengan mengingat sumpah jabatan dan untuk dipergunakan sebagaimana mestinya.');
  kepalaDesa(w, d, ['*) nama lengkap']);
}

function N2(w, d) {
  const a = d.akad;
  w.model('Model N2');
  w.pdf.text('Perihal  : Permohonan Kehendak Perkawinan', L, w.y);
  w.pdf.text(tempatTanggal(d), R, w.y, { align: 'right' });
  w.gap(2);
  w.line('Kepada Yth,');
  w.line(`Kepala KUA Kecamatan ${or(a.kuaKecamatan)}`);
  w.line(`di ${or(a.kuaKota)}`);
  w.gap();
  w.para('Dengan hormat, kami mengajukan permohonan kehendak nikah untuk atas nama kami:');
  const c = L + 37;
  const waktu = [hari(a.tanggal), tgl(a.tanggal), s(a.jam) ? `pukul ${s(a.jam).replace(':', '.')} ${s(a.zona)}`.trim() : '']
    .filter(Boolean).join(', ');
  w.row('Calon suami', d.suami.nama, { colon: c });
  w.row('Calon istri', d.istri.nama, { colon: c });
  w.row('Hari/Tanggal/Jam', waktu, { colon: c });
  w.row('Tempat akad Nikah', a.tempat, { colon: c });
  w.para('Bersama ini kami sampaikan surat-surat yang diperlukan untuk diperiksa sebagai berikut:');
  const tetap = [
    'Surat pengantar nikah dari Desa/Kelurahan (Model N1)',
    'Persetujuan calon mempelai (Model N4)',
    'Fotocopi KTP',
    'Fotocopi akta kelahiran',
    'Fotocopi kartu keluarga',
    'Paspoto 2x3=5, 3x4=4, 4x6=1 lembar berlatar belakang biru',
    'Fotocopi KTP 2 Orang Saksi Nikah',
  ];
  const manual = s(a.dokumenTambahan).split('\n').map(s).filter(Boolean);
  const tambahan = [...new Set([...(a.dokumenOtomatis || []), ...manual])].slice(0, 6);
  tetap.forEach((t, i) => w.line(`${i + 1}. ${t}`));
  for (let i = 0; i < 6; i++) w.line(`${i + 8}. ${tambahan[i] || w.dots(110)}`);
  w.para('Demikian permohonan ini kami sampaikan, kiranya dapat diperiksa, dihadiri dan dicatat sesuai dengan ketentuan perundang-undangan.');
  w.gap();
  w.signCols([
    { x: L, lines: ['Diterima tanggal, ....................', 'Yang menerima,', 'Kepala KUA/Penghulu'], name: '' },
    { x: X2 + 8, lines: ['Wassalam,', 'Pemohon'], name: a.pemohon },
  ], 30);
}

function N4(w, d) {
  w.model('Model N4');
  w.title('PERSETUJUAN CALON PENGANTIN');
  w.gap();
  w.line('Yang bertanda tangan di bawah ini :');
  w.line('A. Calon Suami');
  personRows(w, d.suami, 'Bin');
  w.gap();
  w.line('B. Calon Istri');
  personRows(w, d.istri, 'Binti');
  w.gap();
  w.para('Menyatakan dengan sesungguhnya bahwa atas dasar suka rela, dengan kesadaran sendiri, tanpa ada paksaan dari siapapun juga, setuju untuk melangsungkan perkawinan.');
  w.line('Demikian surat persetujuan ini dibuat untuk digunakan seperlunya.');
  w.gap();
  w.line(tempatTanggal(d), X2);
  w.gap();
  w.signCols([
    { x: L, lines: ['Calon Suami'], name: d.suami.nama },
    { x: X2, lines: ['Calon Istri'], name: d.istri.nama },
  ], 25);
}

function N5(w, d, who) {
  const anak = d[who];
  const pasangan = who === 'suami' ? d.istri : d.suami;
  const ortu = who === 'suami' ? d.ortuSuami : d.ortuIstri;
  w.model('Model N5');
  w.title('SURAT IZIN ORANG TUA');
  w.gap(0.8);
  w.line('Yang bertanda tangan di bawah ini :');
  personRows(w, ortu.ayah, 'Bin', { prefix: 'A.' });
  personRows(w, ortu.ibu, 'Binti', { prefix: 'B.' });
  w.gap(0.4);
  w.line('adalah ayah dan ibu kandung dari:');
  personRows(w, anak, 'Bin/binti');
  w.line('Memberikan izin kepada anak kami untuk melaksanakan perkawinan dengan:');
  personRows(w, pasangan, 'Bin/binti');
  w.para('Demikian surat izin ini di buat dengan kesadaran tanpa ada paksaan dari siapapun dan untuk digunakan seperlunya.');
  w.line(tempatTanggal(d), X2);
  w.gap(0.5);
  w.signCols([
    { x: L, lines: ['Ayah'], name: ortu.ayah?.nama },
    { x: X2, lines: ['Ibu'], name: ortu.ibu?.nama },
  ], 20);
}

function N6(w, d) {
  const n = d.n6 || {};
  const yangDitinggal = n.pasangan === 'suami' ? d.suami : d.istri;
  const hubungan = n.pasangan === 'suami' ? 'istri' : 'suami';
  w.model('Model N6');
  headerDesa(w, d);
  w.gap();
  w.title('SURAT KETERANGAN KEMATIAN', d.surat.nomorN6 ?? '');
  w.gap(0.5);
  w.line('Yang bertanda tangan di bawah ini menerangkan dengan sesungguhnya bahwa:');
  personRows(w, n.almarhum, 'Bin/binti', { prefix: 'A.' });
  w.gap(0.4);
  w.row('Telah meninggal dunia pada tanggal', tgl(n.tanggalMeninggal), { x: L + 6 });
  w.row('Di', n.tempatMeninggal, { x: L + 6 });
  w.gap(0.4);
  w.line(`Yang bersangkutan adalah ${hubungan} dari:`, L + 6);
  personRows(w, yangDitinggal, 'Bin/binti', { prefix: 'B.' });
  w.para('Demikian surat pengantar ini dibuat dengan mengingat sumpah jabatan dan untuk dipergunakan sebagaimana mestinya.');
  kepalaDesa(w, d, ['**) nama lengkap']);
}

function Wali(w, d) {
  const wl = d.wali || {};
  headerDesa(w, d, true);
  w.gap(1.2);
  w.title('SURAT KETERANGAN WALI NIKAH', d.surat.nomorWali ?? '');
  w.gap();
  w.line('Yang bertanda tangan di bawah ini menerangkan dengan sesungguhnya bahwa:');
  w.gap(0.4);
  const x = L + 6;
  w.row('1.  Nama Lengkap dan Alias', wl.nama, { x });
  w.row('2.  Tempat Tanggal Lahir', ttl(wl), { x });
  w.row('3.  Warganegara', wl.kewarganegaraan, { x });
  w.row('4.  Agama', wl.agama, { x });
  w.row('5.  Pekerjaan', wl.pekerjaan, { x });
  w.row('6.  Tempat Tinggal', wl.alamat, { x });
  w.gap();
  w.para(
    `Adalah benar ${or(wl.hubungan)} dari calon mempelai wanita yang bernama ${or(d.istri.nama)} ` +
    `binti ${or(d.istri.bin)} dan menjadi wali nikah atas pernikahannya dengan ${or(d.suami.nama)} ` +
    `bin ${or(d.suami.bin)} pada tanggal ${tgl(d.akad.tanggal) || '.'.repeat(25)} yang dicatat oleh ` +
    `KUA Kecamatan ${or(d.akad.kuaKecamatan)} Kabupaten/Kota ${or(d.akad.kuaKota)}.`,
  );
  w.para('Demikian surat keterangan ini dibuat dengan mengingat sumpah jabatan dan untuk digunakan seperlunya.');
  w.gap();
  kepalaDesa(w, d);
}

export const DOCS = [
  { id: 'N1S', label: 'N1 · Pengantar Nikah (calon suami)', fn: (w, d) => N1(w, d, 'suami'), opt: { lh: 4.85 } },
  { id: 'N1I', label: 'N1 · Pengantar Nikah (calon istri)', fn: (w, d) => N1(w, d, 'istri'), opt: { lh: 4.85 } },
  { id: 'N2', label: 'N2 · Permohonan Kehendak Perkawinan', fn: N2, opt: { lh: 5.6 } },
  { id: 'N4', label: 'N4 · Persetujuan Calon Pengantin', fn: N4, opt: { lh: 5.8 } },
  { id: 'N5S', label: 'N5 · Izin Orang Tua (calon suami)', fn: (w, d) => N5(w, d, 'suami'), opt: { lh: 4.6 } },
  { id: 'N5I', label: 'N5 · Izin Orang Tua (calon istri)', fn: (w, d) => N5(w, d, 'istri'), opt: { lh: 4.6 } },
  { id: 'N6', label: 'N6 · Keterangan Kematian', fn: N6, opt: { lh: 5.3, colon: 104 }, optional: true },
  { id: 'WALI', label: 'Surat Keterangan Wali Nikah', fn: Wali, opt: { lh: 6.2, colon: 95 } },
];

export function buildPdf(data, ids) {
  const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
  pdf.setProperties({ title: 'Formulir Nikah - SANIKAH', creator: 'SANIKAH' });
  ids.forEach((id, i) => {
    const doc = DOCS.find((x) => x.id === id);
    if (!doc) return;
    if (i) pdf.addPage();
    doc.fn(new Writer(pdf, doc.opt), data);
  });
  return pdf;
}
