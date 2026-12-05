// Definisi isian formulir. Setiap `name` memakai titik untuk membentuk objek bertingkat.

const person = (p, { bin = 'Bin/Binti', binHint = '' } = {}) => [
  { name: `${p}.nama`, label: 'Nama lengkap dan alias', wide: true },
  { name: `${p}.bin`, label: bin, hint: binHint },
  { name: `${p}.nik`, label: 'NIK', nik: true },
  { name: `${p}.tempatLahir`, label: 'Tempat lahir' },
  { name: `${p}.tanggalLahir`, label: 'Tanggal lahir', type: 'date' },
  { name: `${p}.kewarganegaraan`, label: 'Kewarganegaraan', value: 'Indonesia' },
  { name: `${p}.agama`, label: 'Agama', value: 'Islam' },
  { name: `${p}.pekerjaan`, label: 'Pekerjaan' },
  { name: `${p}.alamat`, label: 'Alamat', type: 'textarea', wide: true },
];

const AUTO_BIN = 'Kosongkan untuk memakai nama ayah otomatis';

export const SECTIONS = [
  {
    id: 'surat',
    title: 'Desa/Kelurahan & Surat',
    desc: 'Dipakai di N1, N6, dan Surat Keterangan Wali Nikah.',
    fields: [
      { name: 'surat.desa', label: 'Desa/Kelurahan', value: 'Cirea' },
      { name: 'surat.kecamatan', label: 'Kecamatan', value: 'Mandirancan' },
      { name: 'surat.kabupaten', label: 'Kabupaten/Kota', value: 'Kuningan' },
      { name: 'surat.kepalaDesa', label: 'Nama Kepala Desa/Lurah' },
      { name: 'surat.tempat', label: 'Tempat surat dibuat', placeholder: 'cth. Cirea' },
      { name: 'surat.tanggal', label: 'Tanggal surat', type: 'date', today: true },
      { heading: 'Nomor surat (opsional)' },
      { name: 'surat.nomorN1Suami', label: 'Nomor N1 calon suami' },
      { name: 'surat.nomorN1Istri', label: 'Nomor N1 calon istri' },
      { name: 'surat.nomorN6', label: 'Nomor N6 (kematian)' },
      { name: 'surat.nomorWali', label: 'Nomor Ket. Wali Nikah' },
    ],
  },
  {
    id: 'suami',
    title: 'Calon Suami',
    fields: [
      ...person('suami', { bin: 'Bin (nama ayah)', binHint: AUTO_BIN }),
      { name: 'suami.status', label: 'Status perkawinan', type: 'select', options: ['Jejaka', 'Duda', 'Beristri'] },
      { name: 'suami.istriKe', label: 'Beristri ke-', type: 'number', showIf: (d) => d.suami?.status === 'Beristri' },
      { name: 'suami.pasanganTerdahulu', label: 'Nama istri terdahulu', wide: true, showIf: (d) => d.suami?.status !== 'Jejaka' },
      { name: 'suami.n1Lain', label: 'N1 calon suami diterbitkan desa/kelurahan lain', type: 'checkbox', wide: true },
      ...[
        { name: 'suami.n1.desa', label: 'Desa/Kelurahan (N1)' },
        { name: 'suami.n1.kecamatan', label: 'Kecamatan (N1)' },
        { name: 'suami.n1.kabupaten', label: 'Kabupaten/Kota (N1)' },
        { name: 'suami.n1.kepalaDesa', label: 'Nama Kepala Desa/Lurah (N1)' },
        { name: 'suami.n1.tempat', label: 'Tempat surat N1 dibuat' },
      ].map((f) => ({ ...f, showIf: (d) => !!d.suami?.n1Lain })),
    ],
  },
  {
    id: 'istri',
    title: 'Calon Istri',
    fields: [
      ...person('istri', { bin: 'Binti (nama ayah)', binHint: AUTO_BIN }),
      { name: 'istri.status', label: 'Status perkawinan', type: 'select', options: ['Perawan', 'Janda'] },
      { name: 'istri.pasanganTerdahulu', label: 'Nama suami terdahulu', wide: true, showIf: (d) => d.istri?.status === 'Janda' },
      { name: 'istri.n1Lain', label: 'N1 calon istri diterbitkan desa/kelurahan lain', type: 'checkbox', wide: true },
      ...[
        { name: 'istri.n1.desa', label: 'Desa/Kelurahan (N1)' },
        { name: 'istri.n1.kecamatan', label: 'Kecamatan (N1)' },
        { name: 'istri.n1.kabupaten', label: 'Kabupaten/Kota (N1)' },
        { name: 'istri.n1.kepalaDesa', label: 'Nama Kepala Desa/Lurah (N1)' },
        { name: 'istri.n1.tempat', label: 'Tempat surat N1 dibuat' },
      ].map((f) => ({ ...f, showIf: (d) => !!d.istri?.n1Lain })),
    ],
  },
  {
    id: 'ortuSuami',
    title: 'Orang Tua Calon Suami',
    fields: [{ heading: 'Ayah' }, ...person('ortuSuami.ayah', { bin: 'Bin' }), { heading: 'Ibu' }, ...person('ortuSuami.ibu', { bin: 'Binti' })],
  },
  {
    id: 'ortuIstri',
    title: 'Orang Tua Calon Istri',
    fields: [{ heading: 'Ayah' }, ...person('ortuIstri.ayah', { bin: 'Bin' }), { heading: 'Ibu' }, ...person('ortuIstri.ibu', { bin: 'Binti' })],
  },
  {
    id: 'akad',
    title: 'Rencana Akad Nikah',
    desc: 'Dipakai di N2 dan Surat Keterangan Wali Nikah.',
    fields: [
      { name: 'akad.kuaKecamatan', label: 'KUA Kecamatan', value: 'Mandirancan' },
      { name: 'akad.kuaKota', label: 'Kabupaten/Kota KUA', value: 'Kuningan' },
      { name: 'akad.tanggal', label: 'Tanggal akad', type: 'date' },
      { name: 'akad.jam', label: 'Jam akad', type: 'time' },
      { name: 'akad.zona', label: 'Zona waktu', type: 'select', options: ['WIB', 'WITA', 'WIT'] },
      { name: 'akad.pemohon', label: 'Nama pemohon (N2)', hint: 'Kosongkan untuk memakai nama calon suami' },
      { name: 'akad.tempat', label: 'Tempat akad nikah', wide: true },
      { name: 'akad.dokumenTambahan', label: 'Dokumen tambahan (N2 no. 8–13)', type: 'textarea', wide: true, hint: 'Dokumen yang sesuai keadaan (N5, N6, keterangan wali, akta cerai, dispensasi) sudah ditambahkan otomatis. Tulis di sini dokumen lainnya, satu per baris.' },
    ],
  },
  {
    id: 'wali',
    title: 'Wali Nikah',
    fields: [
      { name: 'wali.dariAyah', label: 'Wali adalah ayah kandung calon istri (data diambil otomatis)', type: 'checkbox', value: true, wide: true },
      ...[
        { name: 'wali.hubungan', label: 'Hubungan dengan calon istri', placeholder: 'cth. kakek, saudara laki-laki kandung', wide: true },
        { name: 'wali.nama', label: 'Nama lengkap dan alias', wide: true },
        { name: 'wali.tempatLahir', label: 'Tempat lahir' },
        { name: 'wali.tanggalLahir', label: 'Tanggal lahir', type: 'date' },
        { name: 'wali.kewarganegaraan', label: 'Kewarganegaraan', value: 'Indonesia' },
        { name: 'wali.agama', label: 'Agama', value: 'Islam' },
        { name: 'wali.pekerjaan', label: 'Pekerjaan' },
        { name: 'wali.alamat', label: 'Tempat tinggal', type: 'textarea', wide: true },
      ].map((f) => ({ ...f, showIf: (d) => !d.wali?.dariAyah })),
    ],
  },
  {
    id: 'n6',
    title: 'Keterangan Kematian (N6)',
    desc: 'Hanya untuk calon yang berstatus duda/janda karena pasangannya meninggal.',
    doc: 'N6',
    fields: [
      {
        name: 'n6.pasangan', label: 'Yang ditinggal', type: 'select', wide: true,
        options: [['istri', 'Calon istri (almarhum adalah suaminya)'], ['suami', 'Calon suami (almarhumah adalah istrinya)']],
      },
      { heading: 'Data almarhum/almarhumah' },
      ...person('n6.almarhum'),
      { name: 'n6.tanggalMeninggal', label: 'Tanggal meninggal', type: 'date' },
      { name: 'n6.tempatMeninggal', label: 'Tempat meninggal' },
    ],
  },
];

// Melengkapi data otomatis sebelum dibuat PDF
// Umur (tahun penuh) pada tanggal tertentu; ref kosong = hari ini
export function umur(lahirISO, refISO) {
  const [y, m, d] = String(lahirISO || '').split('-').map(Number);
  if (!y || !m || !d) return null;
  const r = refISO ? new Date(refISO + 'T00:00') : new Date();
  if (isNaN(r)) return null;
  let u = r.getFullYear() - y;
  if (r.getMonth() + 1 < m || (r.getMonth() + 1 === m && r.getDate() < d)) u--;
  return u;
}

// Dokumen tambahan N2 yang bisa ditentukan dari data
export function dokumenOtomatis(d, docs = []) {
  const out = [];
  const ref = d.akad?.tanggal;
  if (docs.includes('N5S') || docs.includes('N5I')) out.push('Surat izin orang tua (Model N5)');
  if ([d.suami, d.istri].some((p) => { const u = umur(p?.tanggalLahir, ref); return u !== null && u < 19; })) {
    out.push('Penetapan dispensasi kawin dari Pengadilan Agama');
  }
  if (docs.includes('N6')) out.push('Surat keterangan kematian suami/istri (Model N6)');
  else if (d.suami?.status === 'Duda' || d.istri?.status === 'Janda') out.push('Fotokopi akta cerai');
  if (docs.includes('WALI')) out.push('Surat keterangan wali nikah');
  if (d.wali && d.wali.dariAyah === false) out.push('Fotokopi KTP wali nikah');
  return out;
}

export function prepare(raw, docs = []) {
  const d = structuredClone(raw);
  for (const k of ['surat', 'suami', 'istri', 'akad', 'wali', 'n6']) d[k] ||= {};
  d.ortuSuami ||= {}; d.ortuIstri ||= {};
  d.ortuSuami.ayah ||= {}; d.ortuSuami.ibu ||= {}; d.ortuIstri.ayah ||= {}; d.ortuIstri.ibu ||= {};
  d.suami.bin ||= d.ortuSuami.ayah.nama;
  d.istri.bin ||= d.ortuIstri.ayah.nama;
  d.akad.pemohon ||= d.suami.nama;
  d.akad.dokumenOtomatis = dokumenOtomatis(d, docs);
  if (d.wali.dariAyah) d.wali = { ...d.ortuIstri.ayah, hubungan: 'ayah kandung' };
  return d;
}

export const SAMPLE = {
  surat: { desa: 'Cirea', kecamatan: 'Mandirancan', kabupaten: 'Kuningan', kepalaDesa: 'I Made Contoh', tempat: 'Cirea', nomorN1Suami: '474.2/001/SK/2026', nomorN1Istri: '474.2/002/SK/2026' },
  suami: { nama: 'Ahmad Fauzi', nik: '3208010101950001', tempatLahir: 'Kuningan', tanggalLahir: '1995-01-01', kewarganegaraan: 'Indonesia', agama: 'Islam', pekerjaan: 'Karyawan Swasta', alamat: 'Dusun Contoh RT 01/RW 01, Desa Cirea, Kec. Mandirancan', status: 'Jejaka' },
  istri: { nama: 'Siti Aminah', nik: '3208014202970002', tempatLahir: 'Cirebon', tanggalLahir: '1997-02-02', kewarganegaraan: 'Indonesia', agama: 'Islam', pekerjaan: 'Guru', alamat: 'Dusun Contoh RT 02/RW 01, Desa Cirea, Kec. Mandirancan', status: 'Perawan' },
  ortuSuami: {
    ayah: { nama: 'Abdullah', bin: 'Hasan', nik: '3208010101650003', tempatLahir: 'Kuningan', tanggalLahir: '1965-03-03', kewarganegaraan: 'Indonesia', agama: 'Islam', pekerjaan: 'Wiraswasta', alamat: 'Dusun Contoh RT 01/RW 01, Cirea' },
    ibu: { nama: 'Fatimah', bin: 'Umar', nik: '3208014404680004', tempatLahir: 'Kuningan', tanggalLahir: '1968-04-04', kewarganegaraan: 'Indonesia', agama: 'Islam', pekerjaan: 'Mengurus Rumah Tangga', alamat: 'Dusun Contoh RT 01/RW 01, Cirea' },
  },
  ortuIstri: {
    ayah: { nama: 'Muhammad Yusuf', bin: 'Ali', nik: '3208010505660005', tempatLahir: 'Cirebon', tanggalLahir: '1966-05-05', kewarganegaraan: 'Indonesia', agama: 'Islam', pekerjaan: 'Petani', alamat: 'Dusun Contoh RT 02/RW 01, Cirea' },
    ibu: { nama: 'Khadijah', bin: 'Salim', nik: '3208014606700006', tempatLahir: 'Cirebon', tanggalLahir: '1970-06-06', kewarganegaraan: 'Indonesia', agama: 'Islam', pekerjaan: 'Mengurus Rumah Tangga', alamat: 'Dusun Contoh RT 02/RW 01, Cirea' },
  },
  akad: { kuaKecamatan: 'Mandirancan', kuaKota: 'Kuningan', tanggal: '2027-01-16', jam: '09:00', zona: 'WIB', tempat: 'Masjid Contoh, Desa Cirea' },
  wali: { dariAyah: true },
  n6: { pasangan: 'istri' },
};
