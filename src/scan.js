// Fitur "Isi otomatis dari foto KK/KTP" memakai OCR Tesseract.js di browser.
// Foto diproses di perangkat; yang diunduh hanya mesin OCR + data bahasa Indonesia (sekali, lalu tersimpan di cache).
import { parseDocument } from './ocrParse.js';

const ROLES = [
  ['', '— Pilih peran —'],
  ['suami', 'Calon suami'],
  ['istri', 'Calon istri'],
  ['ortuSuami.ayah', 'Ayah calon suami'],
  ['ortuSuami.ibu', 'Ibu calon suami'],
  ['ortuIstri.ayah', 'Ayah calon istri'],
  ['ortuIstri.ibu', 'Ibu calon istri'],
  ['wali', 'Wali nikah (bukan ayah kandung)'],
];
const ROLE_LABEL = Object.fromEntries(ROLES);

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const STATUS_TEXT = {
  'loading tesseract core': 'Memuat mesin OCR…',
  'initializing tesseract': 'Menyiapkan mesin OCR…',
  'loading language traineddata': 'Mengunduh data bahasa Indonesia (sekali saja)…',
  'initializing api': 'Menyiapkan mesin OCR…',
  'recognizing text': 'Membaca tulisan pada foto…',
};

let workerPromise;
let onLog = () => {};
function getWorker() {
  if (!workerPromise) {
    workerPromise = (async () => {
      const { createWorker } = await import('tesseract.js');
      const w = await createWorker('ind', 1, { logger: (m) => onLog(m) });
      // PSM 4 = satu kolom teks dengan baris bervariasi: paling baik untuk tabel KK dan isian KTP
      await w.setParameters({ tessedit_pageseg_mode: '4', preserve_interword_spaces: '1' });
      return w;
    })().catch((e) => { workerPromise = null; throw e; });
  }
  return workerPromise;
}

// Perbesar/perkecil ke lebar ±2600px, jadikan abu-abu dan tingkatkan kontras
async function prepareImage(file) {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(3, 2600 / bmp.width);
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bmp, 0, 0, c.width, c.height);
  const img = ctx.getImageData(0, 0, c.width, c.height);
  const p = img.data;
  for (let i = 0; i < p.length; i += 4) {
    const g = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2];
    const v = Math.max(0, Math.min(255, (g - 128) * 1.5 + 140)); // kontras naik, latar lebih terang
    p[i] = p[i + 1] = p[i + 2] = v;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

const FIELDS = [
  ['nama', 'Nama lengkap', 'text', true],
  ['nik', 'NIK', 'text'],
  ['tempatLahir', 'Tempat lahir', 'text'],
  ['tanggalLahir', 'Tanggal lahir', 'date'],
  ['agama', 'Agama', 'text'],
  ['pekerjaan', 'Pekerjaan', 'text'],
  ['status', 'Status perkawinan', 'text'],
  ['ayah', 'Nama ayah', 'text', false, 'KK'],
  ['ibu', 'Nama ibu', 'text', false, 'KK'],
  ['alamat', 'Alamat', 'text', true],
];

function personCard(a, i, jenis) {
  const chips = [a.hubungan, a.jk].filter(Boolean).map((t) => `<span class="chip">${esc(t)}</span>`).join('');
  const fields = FIELDS.filter((f) => !f[4] || f[4] === jenis).map(([k, label, type, wide]) => `
    <label class="ocr-field${wide ? ' wide' : ''}"><span>${label}</span>
      <input type="${type}" data-k="${k}" value="${esc(a[k])}"${k === 'nik' ? ' data-nik inputmode="numeric" maxlength="16"' : ''}></label>`).join('');
  return `
    <div class="ocr-person" data-i="${i}">
      <div class="ocr-head">
        <div><strong>${esc(a.nama || `Orang ${i + 1}`)}</strong> ${chips}</div>
        <select data-k="role" aria-label="Pakai sebagai">${ROLES.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select>
      </div>
      ${a.orangTuaRagu ? '<p class="ocr-warn">Nama ayah dan ibu terbaca menyatu. Periksa dan pisahkan bila perlu.</p>' : ''}
      ${!a.nik || a.nik.length !== 16 ? '<p class="ocr-warn">NIK tidak terbaca lengkap. Cocokkan dengan dokumen.</p>' : ''}
      <div class="ocr-grid">${fields}</div>
    </div>`;
}

function statusFor(role, status) {
  const s = (status || '').toUpperCase();
  if (role === 'suami') {
    if (s.includes('BELUM')) return 'Jejaka';
    if (s.includes('CERAI')) return 'Duda';
  }
  if (role === 'istri') {
    if (s.includes('BELUM')) return 'Perawan';
    if (s.includes('CERAI')) return 'Janda';
  }
  return '';
}

const getPath = (o, path) => path.split('.').reduce((a, k) => a?.[k], o);
const setPath = (o, path, v) => {
  const ks = path.split('.');
  ks.slice(0, -1).reduce((a, k) => (a[k] ||= {}), o)[ks.at(-1)] = v;
};

function buildPatch(rows, current) {
  const patch = {};
  const chosen = new Set(rows.map((r) => r.role));
  for (const r of rows) {
    if (!r.role) continue;
    const base = {
      nama: r.nama, nik: r.nik, tempatLahir: r.tempatLahir, tanggalLahir: r.tanggalLahir,
      agama: r.agama, pekerjaan: r.pekerjaan, alamat: r.alamat,
    };
    if (r.role === 'suami' || r.role === 'istri') {
      base.bin = r.ayah;
      base.status = statusFor(r.role, r.status);
      // Nama orang tua dari KK, bila orang tuanya tidak dipilih sendiri dan kolomnya masih kosong
      const o = r.role === 'suami' ? 'ortuSuami' : 'ortuIstri';
      if (r.ayah && !chosen.has(`${o}.ayah`) && !getPath(current, `${o}.ayah.nama`)) setPath(patch, `${o}.ayah.nama`, r.ayah);
      if (r.ibu && !chosen.has(`${o}.ibu`) && !getPath(current, `${o}.ibu.nama`)) setPath(patch, `${o}.ibu.nama`, r.ibu);
    }
    if (r.role === 'wali') base.dariAyah = false;
    setPath(patch, r.role, { ...(getPath(patch, r.role) || {}), ...base });
  }
  return patch;
}

export function mountScan(section, { getData, apply }) {
  section.innerHTML = `
    <header>
      <h2>Isi otomatis dari foto KK / KTP <span class="tag">beta</span></h2>
      <p>Foto dibaca di perangkat ini dan tidak diunggah. Hasil OCR bisa keliru, jadi periksa dulu sebelum dimasukkan ke formulir.</p>
    </header>
    <div class="scan-row">
      <label class="btn primary scan-btn">Pilih / ambil foto KK atau KTP
        <input type="file" accept="image/*" hidden id="scan-file"></label>
      <span class="scan-tip">Tips: foto lurus dari atas, terang, tidak silau, seluruh dokumen masuk bingkai.</span>
    </div>
    <div class="scan-progress" hidden><div class="bar"><span></span></div><small></small></div>
    <div class="scan-result"></div>`;

  const fileInput = section.querySelector('#scan-file');
  const prog = section.querySelector('.scan-progress');
  const bar = prog.querySelector('.bar span');
  const label = prog.querySelector('small');
  const result = section.querySelector('.scan-result');
  let parsed = null;
  let busy = false;

  // Isian di kartu ini bukan bagian formulir utama: jangan picu simpan otomatis
  ['input', 'change'].forEach((ev) => section.addEventListener(ev, (e) => e.stopPropagation()));

  const setProgress = (text, frac) => {
    prog.hidden = false;
    label.textContent = text;
    bar.style.width = `${Math.round((frac ?? 0) * 100)}%`;
  };

  fileInput.addEventListener('change', async () => {
    const file = fileInput.files[0];
    fileInput.value = '';
    if (!file || busy) return;
    busy = true;
    result.innerHTML = '';
    try {
      setProgress('Menyiapkan foto…', 0.05);
      const canvas = await prepareImage(file);
      onLog = (m) => setProgress(STATUS_TEXT[m.status] || 'Memproses…', m.status === 'recognizing text' ? m.progress : 0.1);
      const worker = await getWorker();
      setProgress('Membaca tulisan pada foto…', 0);
      const { data } = await worker.recognize(canvas);
      parsed = parseDocument(data.text);
      parsed.raw = data.text;
      parsed.foto = URL.createObjectURL(file);
      render();
      prog.hidden = true;
    } catch (err) {
      console.error(err);
      setProgress('Gagal membaca foto. Pastikan internet tersambung saat pertama kali memakai fitur ini, lalu coba lagi.', 0);
    } finally {
      busy = false;
    }
  });

  function render() {
    const { jenis, anggota } = parsed;
    const usable = anggota.filter((a) => a.nama || a.nik);
    result.innerHTML = `
      <div class="ocr-summary">
        <img src="${parsed.foto}" alt="Foto yang dibaca">
        <div>
          <strong>Terdeteksi: ${jenis === 'KK' ? 'Kartu Keluarga' : 'KTP'}</strong>
          <p>${usable.length ? `${usable.length} orang terbaca. Periksa datanya, pilih <b>peran</b> tiap orang, lalu klik <b>Masukkan ke formulir</b>.` : 'Tidak ada data yang terbaca. Coba foto ulang dengan cahaya lebih terang dan posisi lurus.'}</p>
        </div>
      </div>
      ${usable.map((a, i) => personCard(a, i, jenis)).join('')}
      <div class="scan-row">
        ${usable.length ? '<button type="button" class="btn primary" data-act="apply">Masukkan ke formulir</button>' : ''}
        <button type="button" class="btn ghost" data-act="clear">Tutup</button>
      </div>
      <details class="ocr-raw"><summary>Lihat teks mentah hasil OCR</summary><pre>${esc(parsed.raw)}</pre></details>`;
    parsed.anggota = usable;
  }

  result.addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'clear') { result.innerHTML = ''; parsed = null; return; }
    if (act !== 'apply') return;
    const rows = [...result.querySelectorAll('.ocr-person')].map((card) => {
      const r = {};
      card.querySelectorAll('[data-k]').forEach((el) => { r[el.dataset.k] = el.value.trim(); });
      return r;
    });
    const roles = rows.map((r) => r.role).filter(Boolean);
    if (!roles.length) return alert('Pilih peran minimal untuk satu orang (mis. Calon istri).');
    if (new Set(roles).size !== roles.length) return alert('Ada peran yang dipilih lebih dari sekali. Satu peran untuk satu orang.');
    apply(buildPatch(rows, getData()));
    const msg = document.createElement('p');
    msg.className = 'ocr-ok';
    msg.textContent = `Berhasil dimasukkan: ${roles.map((r) => ROLE_LABEL[r]).join(', ')}. Periksa kembali di formulir di bawah.`;
    result.prepend(msg);
  });
}
