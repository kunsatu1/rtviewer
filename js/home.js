import { ambilModul, ambilAngka, ambilTeks, formatRupiah, tanggalKeSortKey } from "./api.js";

function formatRupiahWarga(num) {
  const bersih = "Rp. " + Math.round(Number(num || 0)).toLocaleString("id-ID");
  return `${bersih} / warga`;
}

function hitungSaldoKas(list = []) {
  let saldo = 0;
  for (const item of list) {
    const masuk = ambilAngka(item, ["masuk", "pemasukan", "debet", "nominalMasuk", "jumlahMasuk"]);
    const keluar = ambilAngka(item, ["keluar", "pengeluaran", "kredit", "nominalKeluar", "jumlahKeluar"]);
    saldo = saldo + masuk - keluar;
  }
  return saldo;
}

async function muatBeranda() {
  try {
    const res = await ambilModul("ringkasan");

    // 1. Klontang (hanya masuk terakhir)
    const klontangList = Array.isArray(res.klontang) ? res.klontang : [];
    let latestKey = "";
    let latestTgl = "";
    let latestMasuk = 0;

    for (const item of klontangList) {
      const tgl = ambilTeks(item, ["tanggal", "tgl", "tanggalSetor", "createdAt"], "");
      const masuk = ambilAngka(item, ["masuk", "nominal", "jumlah", "setoran", "pemasukan"]);
      const key = tanggalKeSortKey(tgl);
      if (key >= latestKey) {
        latestKey = key;
        latestTgl = tgl;
        latestMasuk = masuk;
      }
    }

    const valKlontang = document.getElementById("val-klontang");
    const subKlontang = document.getElementById("sub-klontang");
    if (valKlontang) valKlontang.textContent = formatRupiah(latestMasuk);
    if (subKlontang) {
      subKlontang.textContent = latestTgl
        ? `Masuk Terakhir: ${latestTgl}`
        : `${klontangList.length} catatan`;
    }

    // 2. Kas Utama
    const utamaList = Array.isArray(res.kas_utama) ? res.kas_utama : [];
    const valUtama = document.getElementById("val-utama");
    const subUtama = document.getElementById("sub-utama");
    if (valUtama) valUtama.textContent = formatRupiah(hitungSaldoKas(utamaList));
    if (subUtama) subUtama.textContent = `${utamaList.length} transaksi tercatat`;

    // 3. Kas Kematian
    const kematianList = Array.isArray(res.kas_kematian) ? res.kas_kematian : [];
    const valKematian = document.getElementById("val-kematian");
    const subKematian = document.getElementById("sub-kematian");
    if (valKematian) valKematian.textContent = formatRupiah(hitungSaldoKas(kematianList));
    if (subKematian) subKematian.textContent = `${kematianList.length} transaksi tercatat`;

    // 4. Iuran Kematian -> "Rp. 10.000 / warga"
    const iuranList = Array.isArray(res.iuran_kematian) ? res.iuran_kematian : [];
    let tarifPerWarga = 10000;
    let lunasCount = 0;

    for (const item of iuranList) {
      const nom = ambilAngka(item, ["nominal", "jumlah", "iuran", "bayar", "masuk"]);
      if (nom > 0) tarifPerWarga = nom;

      const lunasBool = item?.statusLunas === true || String(item?.statusLunas).toLowerCase() === "true";
      const st = ambilTeks(item, ["status", "statusBayar", "keteranganStatus"], "").toUpperCase();
      if (lunasBool || st.includes("LUNAS") || st.includes("SUDAH")) {
        lunasCount += 1;
      }
    }

    const valIuran = document.getElementById("val-iuran");
    const subIuran = document.getElementById("sub-iuran");
    if (valIuran) valIuran.textContent = formatRupiahWarga(tarifPerWarga);
    if (subIuran) subIuran.textContent = `${lunasCount} lunas dari ${iuranList.length} data`;
  } catch (err) {
    ["val-klontang", "val-utama", "val-kematian", "val-iuran"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.textContent = "Gagal memuat";
    });
  }
}

muatBeranda();
