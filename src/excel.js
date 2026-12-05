// Ekspor/impor riwayat ke file Excel (.xlsx). Satu baris = satu pasangan.
// SheetJS dimuat saat dibutuhkan saja supaya halaman awal tetap ringan.
import { SECTIONS } from './schema.js';
import { DOCS } from './pdf.js';

const getPath = (o, path) => path.split('.').reduce((a, k) => a?.[k], o);
const setPath = (o, path, v) => {
  const ks = path.split('.');
  ks.slice(0, -1).reduce((a, k) => (a[k] ||= {}), o)[ks.at(-1)] = v;
};

// Daftar kolom: [judul kolom, path data, definisi field]
function columns() {
  const cols = [];
  for (const sec of SECTIONS) {
    let sub = '';
    for (const f of sec.fields) {
      if (f.heading) { sub = f.heading; continue; }
      cols.push([[sec.title, sub, f.label].filter(Boolean).join(' - '), f.name, f]);
    }
  }
  return cols;
}

const pad = (n) => String(n).padStart(2, '0');
function toISODate(v) {
  if (v instanceof Date && !isNaN(v)) return `${v.getFullYear()}-${pad(v.getMonth() + 1)}-${pad(v.getDate())}`;
  const s = String(v ?? '').trim();
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
  if (m) return `${m[1]}-${pad(m[2])}-${pad(m[3])}`;
  m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(s);
  if (m) return `${m[3]}-${pad(m[2])}-${pad(m[1])}`;
  return s;
}

export async function exportExcel(items, filename) {
  const XLSX = await import('xlsx');
  const cols = columns();
  const header = ['ID', 'Terakhir diubah', 'Formulir dicetak', ...cols.map((c) => c[0])];
  const rows = items.map((e) => [
    e.id,
    new Date(e.updatedAt).toLocaleString('id-ID'),
    (e.docs || []).join(', '),
    ...cols.map(([, path, f]) => {
      const v = getPath(e.data, path);
      if (f.type === 'checkbox') return v ? 'Ya' : 'Tidak';
      return v ?? '';
    }),
  ]);
  const ws = XLSX.utils.aoa_to_sheet([header, ...rows]);
  // Semua sel sebagai teks supaya NIK 16 digit tidak berubah jadi angka bulat
  for (const addr of Object.keys(ws)) {
    if (addr[0] === '!') continue;
    ws[addr].t = 's';
    ws[addr].v = String(ws[addr].v ?? '');
    ws[addr].z = '@';
  }
  ws['!cols'] = header.map((h, i) => ({ wch: i === 0 ? 10 : Math.min(40, Math.max(14, h.length * 0.6)) }));
  ws['!freeze'] = { xSplit: 0, ySplit: 1 };
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Data Nikah');
  XLSX.writeFile(wb, filename);
}

/** @returns {Promise<{id?:string, docs?:string[], data:object}[]>} */
export async function importExcel(file) {
  const XLSX = await import('xlsx');
  const wb = XLSX.read(await file.arrayBuffer(), { cellDates: true });
  const ws = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json(ws, { defval: '', raw: true });
  const cols = columns();
  const docIds = new Set(DOCS.map((d) => d.id));
  return rows.map((r) => {
    const data = {};
    for (const [title, path, f] of cols) {
      if (!(title in r)) continue;
      let v = r[title];
      if (f.type === 'checkbox') v = /^(ya|true|1|y)$/i.test(String(v).trim());
      else if (f.type === 'date') v = toISODate(v);
      else if (f.nik) v = typeof v === 'number' ? v.toFixed(0) : String(v).replace(/\D/g, '');
      else v = v instanceof Date ? toISODate(v) : String(v).trim();
      setPath(data, path, v);
    }
    const docs = String(r['Formulir dicetak'] || '').split(/[,;\s]+/).filter((x) => docIds.has(x));
    return { id: String(r.ID || '').trim() || undefined, docs: docs.length ? docs : undefined, data };
  }).filter((x) => x.data.suami?.nama || x.data.istri?.nama);
}
