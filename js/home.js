const WORKER_URL = "https://rtviewer.kunsatu1.workers.dev";

function getTeks(obj, keys, fallback = "") {
  if (!obj || typeof obj !== "object") return fallback;
  for (const k of keys) {
    if (obj[k] !== undefined && obj[k] !== null && String(obj[k]).trim() !== "") {
      return String(obj[k]).trim();
    }
  }
  return fallback;
}

function getAngka(obj, keys) {
  if (!obj || typeof obj !== "object") return 0;
  for (const k of keys) {
    const val = obj[k];
    if (val !== undefined && val !== null && val !== "") {
      const cleaned = String(val).replace(/[^0-9.-]/g, "");
      const num = Number(cleaned);
      if (!Number.isNaN(num)) return num;
    }
  }
  return 0;
}

function formatRupiah(num) {
  return "Rp " + Math.round(Number(num || 0)).toLocaleString("id-ID");
}

function formatRupiahWarga(num) {
  return "Rp. " + Math.round(Number(num || 0)).toLocaleString("id-ID") + " / warga";
}

function tanggalKeSortKey(tglStr) {
  const s = String(tglStr || "").trim();
  if (!s) return "";

  const dmy = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
  if (dmy) {
    const dd = dmy[1].padStart(2, "0");
    const mm = dmy[2].padStart(2, "0");
    const yyyy = dmy[3];
    return `${yyyy}-${mm}-${dd}`;
  }

  const parsed = Date.parse(s);
  if (!Number.isNaN(parsed)) {
    return new Date(parsed).toISOString().slice(0, 10);
  }

  return s;
}

function hitungSaldoKas(list = []) {
  let saldo = 0;
  for (const item of list) {
    const masuk = getAngka(item, ["masuk", "pemasukan", "debet", "nominalMasuk", "jumlahMasuk"]);
    const keluar = getAngka(item, ["keluar", "pengeluaran", "kredit", "nominalKeluar", "jumlahKeluar"]);
    saldo = saldo + masuk - keluar;
  }
  return saldo;
}

async function muatBeranda() {
  const valKlontang = document.getElementById("val-klontang");
  const subKlontang = document.getElementById("sub-klontang");
  const valUtama = document.getElementById("val-utama");
  const subUtama = document.getElementById("sub-utama");
  const valKematian = document.getElementById("val-kematian");
  const subKematian = document.getElementById("sub-kematian");
  const valIuran = document.getElementById("val-iuran");
  const subIuran = document.getElementById("sub-iuran");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);

  try {
    const response = await fetch(`${WORKER_URL}?modul=ringkasan`, {
      signal: controller.signal
    });
    clearTimeout(timer);

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const res = await response.json();
    if (res && res.error) {
      throw new Error(res.error);
    }

    // 1. Klontang (hanya masuk terakhir)
    const klontangList = Array.isArray(res?.klontang) ? res.klontang : [];
    let latestKey = "";
    let latestTgl = "";
    let latestMasuk = 0;

    for (const item of klontangList) {
      const tgl = getTeks(item, ["tanggal", "tgl", "tanggalSetor", "createdAt"], "");
      const masuk = getAngka(item, ["masuk", "nominal", "jumlah", "setoran", "pemasukan"]);
      const key = tanggalKeSortKey(tgl);
      if (key >= latestKey) {
        latestKey = key;
        latestTgl = tgl;
        latestMasuk = masuk;
      }
    }

    if (valKlontang) valKlontang.textContent = formatRupiah(latestMasuk);
    if (subKlontang) {
      subKlontang.textContent = latestTgl
        ? `Masuk Terakhir: ${latestTgl}`
        : `${klontangList.length} catatan`;
    }

    // 2. Kas Utama
    const utamaList = Array.isArray(res?.kas_utama) ? res.kas_utama : [];
    if (valUtama) valUtama.textContent = formatRupiah(hitungSaldoKas(utamaList));
    if (subUtama) subUtama.textContent = `${utamaList.length} transaksi tercatat`;

    // 3. Kas Kematian
    const kematianList = Array.isArray(res?.kas_kematian) ? res.kas_kematian : [];
    if (valKematian) valKematian.textContent = formatRupiah(hitungSaldoKas(kematianList));
    if (subKematian) subKematian.textContent = `${kematianList.length} transaksi tercatat`;

    // 4. Iuran Kematian -> "Rp. 10.000 / warga"
    const iuranList = Array.isArray(res?.iuran_kematian) ? res.iuran_kematian : [];
    let tarifPerWarga = 10000;
    let lunasCount = 0;

    for (const item of iuranList) {
      const nom = getAngka(item, ["nominal", "jumlah", "iuran", "bayar", "masuk"]);
      if (nom > 0) tarifPerWarga = nom;

      const lunasBool =
        item?.statusLunas === true || String(item?.statusLunas).trim().toLowerCase() === "true";
      const st = getTeks(item, ["status", "statusBayar", "keteranganStatus"], "").toUpperCase();
      if (lunasBool || st.includes("LUNAS") || st.includes("SUDAH")) {
        lunasCount += 1;
      }
    }

    if (valIuran) valIuran.textContent = formatRupiahWarga(tarifPerWarga);
    if (subIuran) subIuran.textContent = `${lunasCount} lunas dari ${iuranList.length} data`;
  } catch (err) {
    clearTimeout(timer);
    const pesan =
      err && err.name === "AbortError" ? "Waktu habis" : "Gagal memuat";
    [valKlontang, valUtama, valKematian, valIuran].forEach((el) => {
      if (el) el.textContent = pesan;
    });
    [subKlontang, subUtama, subKematian, subIuran].forEach((el) => {
      if (el) el.textContent = "Cek koneksi atau Worker";
    });
  }
}

muatBeranda();
