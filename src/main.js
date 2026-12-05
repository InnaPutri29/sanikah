import './style.css';
import { buildPdf, DOCS } from './pdf.js';
import { SECTIONS, SAMPLE, prepare, umur } from './schema.js';
import { mountScan } from './scan.js';
import { periksa } from './checks.js';
import { exportExcel, importExcel } from './excel.js';

const KEY = 'sanikah.riwayat.v1';
const ACTIVE = 'sanikah.aktif.v1';
const $ = (sel) => document.querySelector(sel);
const form = $('#form');

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const getPath = (o, path) => path.split('.').reduce((a, k) => a?.[k], o);
const setPath = (o, path, v) => {
  const ks = path.split('.');
  ks.slice(0, -1).reduce((a, k) => (a[k] ||= {}), o)[ks.at(-1)] = v;
};
const todayISO = () => {
  const t = new Date();
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
};
const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

// ---------- Render formulir ----------

const allFields = SECTIONS.flatMap((s) => s.fields).filter((f) => f.name);

function renderField(f) {
  if (f.heading) return `<h3 class="sub">${esc(f.heading)}</h3>`;
  const id = `f-${f.name.replace(/\./g, '-')}`;
  const attrs = `id="${id}" name="${f.name}"`;
  if (f.type === 'checkbox') {
    return `<label class="field check wide" data-name="${f.name}"><input type="checkbox" ${attrs}><span>${esc(f.label)}</span></label>`;
  }
  let input;
  if (f.type === 'textarea') input = `<textarea ${attrs} rows="2"></textarea>`;
  else if (f.type === 'select') {
    input = `<select ${attrs}>${f.options.map((o) => {
      const [v, l] = Array.isArray(o) ? o : [o, o];
      return `<option value="${esc(v)}">${esc(l)}</option>`;
    }).join('')}</select>`;
  } else {
    const extra = f.nik
      ? 'data-nik inputmode="numeric" maxlength="16" pattern="\\d{16}" placeholder="16 digit angka" autocomplete="off"'
      : f.placeholder ? `placeholder="${esc(f.placeholder)}"` : '';
    input = `<input type="${f.type || 'text'}" ${attrs} ${extra}>`;
  }
  return `<div class="field${f.wide ? ' wide' : ''}" data-name="${f.name}">
    <label for="${id}">${esc(f.label)}</label>${input}${f.nik ? '<small class="nik-count"></small>' : ''}${f.hint ? `<small>${esc(f.hint)}</small>` : ''}</div>`;
}

form.innerHTML = SECTIONS.map((sec) => `
  <section class="card" id="sec-${sec.id}"${sec.doc ? ` data-doc="${sec.doc}"` : ''}>
    <header><h2>${esc(sec.title)}</h2>${sec.desc ? `<p>${esc(sec.desc)}</p>` : ''}</header>
    <div class="grid">${sec.fields.map(renderField).join('')}</div>
  </section>`).join('');
form.insertAdjacentHTML('afterbegin', '<section class="card scan" id="sec-scan"></section>');

$('#docs').innerHTML = DOCS.map((d) => `
  <div class="doc"><label><input type="checkbox" value="${d.id}"><span>${esc(d.label)}</span></label>
    <button type="button" class="doc-dl" data-dl="${d.id}" title="Unduh formulir ini saja">PDF</button></div>`).join('');

function defaults() {
  const d = {};
  allFields.forEach((f) => {
    if (f.today) setPath(d, f.name, todayISO());
    else if (f.value !== undefined) setPath(d, f.name, f.value);
  });
  return d;
}
const defaultDocs = () => DOCS.filter((d) => !d.optional).map((d) => d.id);

function readForm() {
  const d = {};
  for (const el of form.elements) {
    if (!el.name) continue;
    setPath(d, el.name, el.type === 'checkbox' ? el.checked : el.value);
  }
  return d;
}

function writeForm(data) {
  const def = defaults();
  for (const el of form.elements) {
    if (!el.name) continue;
    let v = getPath(data, el.name);
    if (v === undefined) v = getPath(def, el.name);
    if (el.type === 'checkbox') el.checked = !!v;
    else {
      el.value = v ?? '';
      if (el.tagName === 'SELECT' && el.selectedIndex < 0) el.selectedIndex = 0;
    }
  }
}

const selectedDocs = () => [...document.querySelectorAll('#docs input:checked')].map((i) => i.value);
function writeDocs(ids) {
  document.querySelectorAll('#docs input').forEach((i) => { i.checked = ids.includes(i.value); });
}

function updateVisibility() {
  const d = readForm();
  allFields.filter((f) => f.showIf).forEach((f) => {
    form.querySelector(`[data-name="${f.name}"]`).hidden = !f.showIf(d);
  });
  const docs = selectedDocs();
  form.querySelectorAll('section[data-doc]').forEach((s) => { s.hidden = !docs.includes(s.dataset.doc); });
}

// ---------- Riwayat (localStorage) ----------

let items = [];
try { items = JSON.parse(localStorage.getItem(KEY)) || []; } catch { items = []; }
let currentId = localStorage.getItem(ACTIVE);

const current = () => items.find((e) => e.id === currentId);
const titleOf = (d) => {
  const a = d?.suami?.nama?.trim();
  const b = d?.istri?.nama?.trim();
  return a || b ? `${a || '?'} & ${b || '?'}` : UNNAMED;
};

const UNNAMED = 'Data tanpa nama';
const isEmptyEntry = (e) => titleOf(e.data) === UNNAMED;
// Draf tanpa nama tidak disimpan di riwayat, kecuali yang sedang dibuka
const prune = () => { items = items.filter((e) => !isEmptyEntry(e) || e.id === currentId); };

function persist() {
  prune();
  try {
    localStorage.setItem(KEY, JSON.stringify(items));
    localStorage.setItem(ACTIVE, currentId);
    const t = new Date();
    $('#saved').textContent = `Tersimpan otomatis · ${String(t.getHours()).padStart(2, '0')}.${String(t.getMinutes()).padStart(2, '0')}`;
    $('#saved').classList.remove('error');
  } catch {
    $('#saved').textContent = 'Gagal menyimpan: penyimpanan browser penuh atau diblokir';
    $('#saved').classList.add('error');
  }
}

function fmtTime(ms) {
  return new Date(ms).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function renderHistory() {
  const q = $('#search').value.trim().toLowerCase();
  const saved = items.filter((e) => !isEmptyEntry(e));
  const list = [...saved]
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .filter((e) => !q || titleOf(e.data).toLowerCase().includes(q));
  $('#history').innerHTML = list.length
    ? list.map((e) => `
      <li class="${e.id === currentId ? 'active' : ''}">
        <button type="button" class="open" data-id="${e.id}">
          <strong>${esc(titleOf(e.data))}</strong>
          <span>Diubah ${esc(fmtTime(e.updatedAt))}</span>
        </button>
        <button type="button" class="del" data-del="${e.id}" title="Hapus data ini" aria-label="Hapus">×</button>
      </li>`).join('')
    : `<li class="empty">${saved.length ? 'Tidak ada yang cocok.' : 'Belum ada data tersimpan. Data muncul di sini setelah nama calon suami/istri diisi.'}</li>`;
  $('#count').textContent = saved.length;
}

function openEntry(id) {
  const e = items.find((x) => x.id === id);
  if (!e) return;
  currentId = id;
  writeForm(e.data);
  writeDocs(e.docs || defaultDocs());
  updateVisibility();
  refreshNikCounts();
  renderChecks();
  persist();
  renderHistory();
  refreshPreview();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function newEntry(data = {}) {
  const now = Date.now();
  const e = { id: crypto.randomUUID(), createdAt: now, updatedAt: now, data: { ...defaults(), ...data }, docs: defaultDocs() };
  items.push(e);
  openEntry(e.id);
}

const autosave = debounce(() => {
  const e = current();
  if (!e) return;
  e.data = readForm();
  e.docs = selectedDocs();
  e.updatedAt = Date.now();
  persist();
  renderHistory();
}, 400);

// ---------- PDF ----------

let lastUrl;
function makePdf() {
  const ids = DOCS.map((d) => d.id).filter((id) => selectedDocs().includes(id));
  if (!ids.length) return null;
  return buildPdf(prepare(readForm(), selectedDocs()), ids);
}

const refreshPreview = debounce(() => {
  const frame = $('#preview');
  if (!frame.offsetParent) return; // pratinjau disembunyikan (layar kecil)
  const pdf = makePdf();
  if (lastUrl) URL.revokeObjectURL(lastUrl);
  lastUrl = pdf ? URL.createObjectURL(pdf.output('blob')) : null;
  frame.src = lastUrl ? `${lastUrl}#view=FitH` : 'about:blank';
}, 700);

$('#btn-download-m').addEventListener('click', () => $('#btn-download').click());
const fileName = () => titleOf(readForm()).replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, ' ');
// Konfirmasi bila masih ada isian wajib yang kosong/salah
function confirmChecks(ids) {
  const errors = periksa(readForm(), ids).filter((c) => c.level === 'error');
  return !errors.length || confirm(`Masih ada ${errors.length} isian wajib yang kosong atau salah:\n\n• ${errors.slice(0, 8).map((c) => c.msg).join('\n• ')}${errors.length > 8 ? '\n…' : ''}\n\nTetap unduh PDF?`);
}
$('#btn-download').addEventListener('click', () => {
  const pdf = makePdf();
  if (!pdf) return alert('Pilih minimal satu formulir.');
  if (!confirmChecks(selectedDocs())) return;
  pdf.save(`SANIKAH - ${fileName()}.pdf`);
});
$('#docs').addEventListener('click', (e) => {
  const id = e.target.closest('[data-dl]')?.dataset.dl;
  if (!id || !confirmChecks([id])) return;
  buildPdf(prepare(readForm(), selectedDocs()), [id]).save(`SANIKAH - ${id} - ${fileName()}.pdf`);
});

// ---------- Cek kelengkapan ----------
let checksOpen = true;
function renderChecks() {
  const list = periksa(readForm(), selectedDocs());
  const box = $('#checks');
  if (!list.length) { box.innerHTML = '<p class="checks-ok">✓ Data lengkap untuk formulir yang dipilih</p>'; return; }
  const nErr = list.filter((c) => c.level === 'error').length;
  const sorted = [...list].sort((a, b) => (a.level === b.level ? 0 : a.level === 'error' ? -1 : 1));
  box.innerHTML = `<details class="checks"${checksOpen ? ' open' : ''}>
    <summary>Perlu dicek: <b>${nErr}</b> wajib, <b>${list.length - nErr}</b> catatan</summary>
    <ul>${sorted.map((c) => `<li class="${c.level}"><button type="button" data-field="${c.field}">${esc(c.msg)}</button></li>`).join('')}</ul>
  </details>`;
  box.querySelector('details').addEventListener('toggle', (e) => { checksOpen = e.target.open; });
}
$('#checks').addEventListener('click', (e) => {
  const f = e.target.closest('[data-field]')?.dataset.field;
  const el = f && form.querySelector(`[name="${f}"]`);
  if (!el) return;
  const wrap = el.closest('[hidden]');
  if (wrap) return toast('Isian ini ada di bagian yang tersembunyi; periksa pilihan di atasnya.');
  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  setTimeout(() => el.focus({ preventScroll: true }), 300);
});

// ---------- Pemberitahuan singkat ----------
let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 5000);
}

// Umur di bawah 21 -> centang N5 otomatis (hanya saat tanggal lahir/akad diubah)
function autoN5(changed) {
  if (!/^(suami|istri)\.tanggalLahir$|^akad\.tanggal$/.test(changed || '')) return;
  const d = readForm();
  for (const [k, id, n] of [['suami', 'N5S', 'calon suami'], ['istri', 'N5I', 'calon istri']]) {
    const u = umur(d[k]?.tanggalLahir, d.akad?.tanggal);
    const box = document.querySelector(`#docs input[value="${id}"]`);
    if (u !== null && u >= 10 && u < 21 && !box.checked) {
      box.checked = true;
      toast(`Umur ${n} ${u} tahun (di bawah 21): Surat Izin Orang Tua (N5) dicentang otomatis.`);
    }
  }
}

// NIK: buang selain angka, batasi 16 digit, tampilkan penghitung
function nikInput(el) {
  const clean = el.value.replace(/\D/g, '').slice(0, 16);
  if (clean !== el.value) el.value = clean;
  const c = el.parentElement.querySelector('.nik-count');
  if (c) {
    c.textContent = clean ? `${clean.length}/16 digit` : '';
    c.classList.toggle('ok', clean.length === 16);
  }
}
document.addEventListener('input', (e) => { if (e.target.matches?.('[data-nik]')) nikInput(e.target); }, true);
const refreshNikCounts = () => form.querySelectorAll('[data-nik]').forEach(nikInput);

// ---------- Event ----------

const onChange = (e) => { autoN5(e?.target?.name); updateVisibility(); autosave(); refreshPreview(); renderChecks(); };
form.addEventListener('input', onChange);
form.addEventListener('change', onChange);
$('#docs').addEventListener('change', onChange);
form.addEventListener('submit', (e) => e.preventDefault());

$('#btn-new').addEventListener('click', () => newEntry());
$('#search').addEventListener('input', renderHistory);

$('#history').addEventListener('click', (ev) => {
  const open = ev.target.closest('[data-id]');
  const del = ev.target.closest('[data-del]');
  if (open) openEntry(open.dataset.id);
  if (del) {
    const e = items.find((x) => x.id === del.dataset.del);
    if (!e || !confirm(`Hapus data "${titleOf(e.data)}"? Tindakan ini tidak bisa dibatalkan.`)) return;
    items = items.filter((x) => x !== e);
    if (e.id === currentId) {
      if (items.length) openEntry([...items].sort((a, b) => b.updatedAt - a.updatedAt)[0].id);
      else newEntry();
    } else { persist(); renderHistory(); }
  }
});

$('#btn-sample').addEventListener('click', () => {
  const e = current();
  const filled = e && titleOf(e.data) !== 'Data tanpa nama';
  if (filled && !confirm('Isian sekarang akan diganti dengan data contoh. Lanjutkan?')) return;
  writeForm({ ...defaults(), ...structuredClone(SAMPLE) });
  onChange();
});

$('#btn-export').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify({ app: 'sanikah', version: 1, items }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `sanikah-cadangan-${todayISO()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});

$('#btn-xls-export').addEventListener('click', async () => {
  const list = items.filter((e) => !isEmptyEntry(e));
  if (!list.length) return alert('Belum ada data untuk diekspor.');
  try { await exportExcel(list, `sanikah-data-${todayISO()}.xlsx`); } catch (err) { console.error(err); alert('Gagal membuat file Excel.'); }
});
$('#file-xls').addEventListener('change', async (ev) => {
  const file = ev.target.files[0];
  ev.target.value = '';
  if (!file) return;
  try {
    const rows = await importExcel(file);
    if (!rows.length) return alert('Tidak ada baris data yang bisa dibaca. Pastikan memakai format hasil "Ekspor Excel".');
    let added = 0, updated = 0;
    const now = Date.now();
    rows.forEach((r) => {
      const ex = r.id && items.find((e) => e.id === r.id);
      if (ex) { ex.data = { ...defaults(), ...r.data }; if (r.docs) ex.docs = r.docs; ex.updatedAt = now; updated++; }
      else { items.push({ id: crypto.randomUUID(), createdAt: now, updatedAt: now, data: { ...defaults(), ...r.data }, docs: r.docs || defaultDocs() }); added++; }
    });
    persist();
    if (current()) openEntry(currentId); else renderHistory();
    alert(`Impor Excel selesai: ${added} data baru, ${updated} data diperbarui.`);
  } catch (err) {
    console.error(err);
    alert('File Excel tidak bisa dibaca.');
  }
});

$('#file-import').addEventListener('change', async (ev) => {
  const file = ev.target.files[0];
  ev.target.value = '';
  if (!file) return;
  try {
    const json = JSON.parse(await file.text());
    const incoming = (json.items || []).filter((x) => x && x.id && x.data);
    let added = 0;
    incoming.forEach((x) => {
      const i = items.findIndex((e) => e.id === x.id);
      if (i < 0) { items.push(x); added++; } else if (x.updatedAt > items[i].updatedAt) { items[i] = x; added++; }
    });
    persist();
    renderHistory();
    alert(`${added} data berhasil diimpor.`);
  } catch {
    alert('File tidak valid. Gunakan file cadangan hasil tombol Ekspor.');
  }
});

window.addEventListener('resize', debounce(refreshPreview, 300));

// Isi otomatis dari foto KK/KTP: hanya kolom yang terbaca (tidak kosong) yang ditimpa
mountScan($('#sec-scan'), {
  getData: readForm,
  apply(patch) {
    const d = readForm();
    const walk = (o, prefix) => Object.entries(o).forEach(([k, v]) => {
      const p = prefix ? `${prefix}.${k}` : k;
      if (v && typeof v === 'object') walk(v, p);
      else if (v !== '' && v != null) setPath(d, p, v);
    });
    walk(patch, '');
    writeForm(d);
    onChange();
  },
});

// ---------- Mulai ----------
if (current()) openEntry(currentId);
else if (items.length) openEntry([...items].sort((a, b) => b.updatedAt - a.updatedAt)[0].id);
else newEntry();
