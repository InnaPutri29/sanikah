// Pemeriksaan kelengkapan data sebelum formulir dicetak.
// level 'error' = isian wajib kosong/salah; 'warn' = perlu diperhatikan.
import { umur } from './schema.js';

const s = (v) => (v ?? '').toString().trim();
const todayISO = () => {
  const t = new Date();
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
};

export function periksa(d, docs) {
  const out = [];
  const err = (field, msg) => out.push({ level: 'error', field, msg });
  const warn = (field, msg) => out.push({ level: 'warn', field, msg });
  const has = (...ids) => ids.some((id) => docs.includes(id));
  const nikOk = (v) => /^\d{16}$/.test(s(v));

  const CALON = [['suami', 'calon suami', 'ortuSuami', 'N1S', 'N5S'], ['istri', 'calon istri', 'ortuIstri', 'N1I', 'N5I']];

  for (const [k, n, o, n1, n5] of CALON) {
    const p = d[k] || {};
    if (!s(p.nama)) err(`${k}.nama`, `Nama ${n} belum diisi`);
    if (!s(p.nik)) err(`${k}.nik`, `NIK ${n} belum diisi`);
    else if (!nikOk(p.nik)) err(`${k}.nik`, `NIK ${n} harus 16 digit angka (sekarang ${s(p.nik).length})`);
    if (!s(p.tempatLahir)) err(`${k}.tempatLahir`, `Tempat lahir ${n} belum diisi`);
    if (!s(p.tanggalLahir)) err(`${k}.tanggalLahir`, `Tanggal lahir ${n} belum diisi`);
    if (!s(p.pekerjaan)) warn(`${k}.pekerjaan`, `Pekerjaan ${n} belum diisi`);
    if (!s(p.alamat)) err(`${k}.alamat`, `Alamat ${n} belum diisi`);
    if (p.status && !['Jejaka', 'Perawan'].includes(p.status) && !s(p.pasanganTerdahulu)) {
      warn(`${k}.pasanganTerdahulu`, `Nama pasangan terdahulu ${n} belum diisi`);
    }

    const u = umur(p.tanggalLahir, d.akad?.tanggal);
    if (u !== null) {
      if (u < 10 || u > 100) err(`${k}.tanggalLahir`, `Tanggal lahir ${n} tidak wajar (umur ${u} tahun)`);
      else if (u < 19) warn(`${k}.tanggalLahir`, `Umur ${n} ${u} tahun saat akad (di bawah 19): wajib dispensasi kawin dari Pengadilan Agama`);
      if (u >= 10 && u < 21 && !has(n5)) warn(`${k}.tanggalLahir`, `Umur ${n} ${u} tahun (di bawah 21): perlu Surat Izin Orang Tua (N5), centang formulirnya`);
    }

    // Orang tua: dibutuhkan N1 dan N5
    if (has(n1, n5)) {
      for (const [r, rn] of [['ayah', 'Ayah'], ['ibu', 'Ibu']]) {
        const op = d[o]?.[r] || {};
        if (!s(op.nama)) err(`${o}.${r}.nama`, `Nama ${rn.toLowerCase()} ${n} belum diisi`);
        if (s(op.nik) && !nikOk(op.nik)) err(`${o}.${r}.nik`, `NIK ${rn.toLowerCase()} ${n} harus 16 digit angka`);
        else if (!s(op.nik)) warn(`${o}.${r}.nik`, `NIK ${rn.toLowerCase()} ${n} belum diisi`);
      }
    }
    if (p.n1Lain && has(n1) && !s(p.n1?.desa)) err(`${k}.n1.desa`, `Desa penerbit N1 ${n} belum diisi`);
  }

  // Data desa
  if (has('N1S', 'N1I', 'N6', 'WALI')) {
    if (!s(d.surat?.desa)) err('surat.desa', 'Nama desa/kelurahan belum diisi');
    if (!s(d.surat?.kecamatan)) err('surat.kecamatan', 'Kecamatan belum diisi');
    if (!s(d.surat?.kabupaten)) err('surat.kabupaten', 'Kabupaten/kota belum diisi');
    if (!s(d.surat?.kepalaDesa)) warn('surat.kepalaDesa', 'Nama kepala desa/lurah kosong (akan tercetak titik-titik)');
  }
  if (!s(d.surat?.tempat)) warn('surat.tempat', 'Tempat surat dibuat belum diisi');
  if (!s(d.surat?.tanggal)) warn('surat.tanggal', 'Tanggal surat belum diisi');

  // Akad
  if (has('N2', 'WALI')) {
    if (!s(d.akad?.tanggal)) err('akad.tanggal', 'Tanggal akad belum diisi');
    else if (d.akad.tanggal < todayISO()) warn('akad.tanggal', 'Tanggal akad sudah lewat, periksa kembali');
  }
  if (has('N2')) {
    if (!s(d.akad?.jam)) warn('akad.jam', 'Jam akad belum diisi');
    if (!s(d.akad?.tempat)) err('akad.tempat', 'Tempat akad nikah belum diisi');
    if (!s(d.akad?.kuaKecamatan)) err('akad.kuaKecamatan', 'KUA kecamatan belum diisi');
  }

  // Wali
  if (has('WALI')) {
    if (d.wali?.dariAyah) {
      if (!s(d.ortuIstri?.ayah?.nama)) err('ortuIstri.ayah.nama', 'Nama ayah calon istri (sebagai wali) belum diisi');
    } else {
      if (!s(d.wali?.nama)) err('wali.nama', 'Nama wali nikah belum diisi');
      if (!s(d.wali?.hubungan)) err('wali.hubungan', 'Hubungan wali dengan calon istri belum diisi');
    }
  }

  // N6
  if (has('N6')) {
    if (!s(d.n6?.almarhum?.nama)) err('n6.almarhum.nama', 'Nama almarhum/almarhumah (N6) belum diisi');
    if (!s(d.n6?.tanggalMeninggal)) err('n6.tanggalMeninggal', 'Tanggal meninggal (N6) belum diisi');
  } else if (d.istri?.status === 'Janda' || d.suami?.status === 'Duda') {
    warn(d.istri?.status === 'Janda' ? 'istri.status' : 'suami.status',
      'Calon berstatus duda/janda: jika karena pasangan meninggal, centang N6; jika cerai, siapkan akta cerai');
  }

  return out;
}
