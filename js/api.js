export const WORKER_URL = "https://rt-backend.rtviewer.kunsatu1.workers.dev";

export async function ambilModul(modul = "ringkasan") {
  const url = `${WORKER_URL}?modul=${encodeURIComponent(modul)}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return await res.json();
}

export function formatRupiah(num) {
  return "Rp " + Math.round(Number(num || 0)).toLocaleString("id-ID");
}

export function tanggalKeSortKey(tgl) {
  if (!tgl) return "";
  const s = String(tgl).trim();
  if (s.length >= 10 && s[2] === "-" && s[5] === "-") {
    return s.slice(6, 10) + s.slice(3, 5) + s.slice(0, 2);
  }
  return s;
}
