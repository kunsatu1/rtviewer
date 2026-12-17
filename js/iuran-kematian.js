const WORKER_URL = "https://rtviewer.kunsatu1.workers.dev";

let daftarAlmarhum = [];
let barisWarga = [];

const BULAN_ID = {
  jan: 0, januari: 0,
  feb: 1, februari: 1, pebruari: 1,
  mar: 2, maret: 2,
  apr: 3, april: 3,
  mei: 4,
  jun: 5, juni: 5,
  jul: 6, juli: 6,
  agu: 7, ags: 7, agustus: 7,
  sep: 8, sept: 8, september: 8,
  okt: 9, oktober: 9,
  nov: 10, nop: 10, november: 10, nopember: 10,
  des: 11, desember: 11
};

function getTeks(obj, keys, fallback = "") {
  if (!obj || typeof obj !== "object") return fallback;
  for (const k of keys) {
    if (obj[k] !== undefined && obj[k] !== null && String(obj[k]).trim() !== "") {
      return String(obj[k]).trim();
    }
  }
  return fallback;
}

function normKey(str) {
  return String(str || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Mengubah tanggal ke angka timestamp (ms) agar tanggal terlama bernilai paling kecil
function parsetanggalWafat(val) {
  if (val === undefined || val === null || val === "") return null;

  if (typeof val === "number" && !Number.isNaN(val)) {
    return val < 1e12 ? val * 1000 : val;
  }

  if (typeof val === "object") {
    const sec = val.seconds ?? val._seconds;
    if (typeof sec === "number") return sec * 1000;
    return null;
  }

  const s = String(val).trim();
  if (!s) return null;

  // Format dd-MM-yyyy atau dd/MM/yyyy (contoh: 28-10-2026)
  const matchDmy = s.match(
    /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})(?:[ T](\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?/
  );
  if (matchDmy) {
    const day = Number(matchDmy[1]);
    const month = Number(matchDmy[2]) - 1;
    const year = Number(matchDmy[3]);
    const hour = Number(matchDmy[4] || 0);
    const min = Number(matchDmy[5] || 0);
    const sec = Number(matchDmy[6] || 0);
    const t = new Date(year, month, day, hour, min, sec).getTime();
    return Number.isNaN(t) ? null : t;
  }

  // Format nama bulan Indonesia (contoh: 28 Oktober 2026)
  const matchBulanId = s.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/);
  if (matchBulanId) {
    const day = Number(matchBulanId[1]);
    const namaBulan = matchBulanId[2].toLowerCase();
    const year = Number(matchBulanId[3]);
    if (namaBulan in BULAN_ID) {
      const t = new Date(year, BULAN_ID[namaBulan], day).getTime();
      return Number.isNaN(t) ? null : t;
    }
  }

  // Format yyyy-MM-dd atau ISO timestamp
  const parsed = Date.parse(s);
  return Number.isNaN(parsed) ? null : parsed;
}

function cekLunas(obj) {
  if (!obj || typeof obj !== "object") return false;

  const valStatusLunas = obj.statusLunas ?? obj.statuslunas ?? obj.status_lunas;
  if (valStatusLunas === true || String(valStatusLunas).trim().toLowerCase() === "true") {
    return true;
  }
  if (valStatusLunas === false || String(valStatusLunas).trim().toLowerCase() === "false") {
    return false;
  }

  const boolKeys = ["lunas", "sudahBayar", "sudahbayar", "isLunas", "islunas", "bayar", "statusBayar"];
  for (const k of boolKeys) {
    if (obj[k] === true) return true;
  }

  const st = getTeks(
    obj,
    ["status", "statusLunas", "statusBayar", "statusbayar", "keteranganStatus", "statusIuran"],
    ""
  ).toUpperCase();

  if (
    st.includes("LUNAS") ||
    st.includes("SUDAH") ||
    st === "BAYAR" ||
    st === "OK" ||
    st === "TRUE" ||
    st === "1"
  ) {
    return true;
  }

  if (
    st.includes("BELUM") ||
    st.includes("PENDING") ||
    st === "FALSE" ||
    st === "0" ||
    st === "-"
  ) {
    return false;
  }

  const numKeys = ["nominal", "jumlah", "iuran", "bayar", "masuk", "total", "nominalBayar"];
  for (const k of numKeys) {
    const val = obj[k];
    if (typeof val === "boolean") {
      if (val) return true;
      continue;
    }
    if (val !== undefined && val !== null && val !== "") {
      const cleaned = String(val).replace(/[^0-9.-]/g, "");
      const num = Number(cleaned);
      if (!Number.isNaN
