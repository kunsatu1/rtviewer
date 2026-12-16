import { ambilModul, formatRupiah, tanggalKeSortKey } from "./api.js";

function hitungSaldo(list = []) {
  let saldo = 0;
  for (const item of list) {
    saldo = saldo + Number(item.masuk || 0) - Number(item.keluar || 0);
  }
  return saldo;
}

async function muatBeranda() {
  try {
    const res = await ambilModul("ringkasan");

    // 1. Ringkasan Klontang
    const klontangList = Array.isArray(res.klontang) ? res.klontang : [];
    let latestKey = "";
    let latestTgl = "";
    let latestMasuk = 0;
    for (const item of klontangList) {
      const tgl = item.tanggal || "";
      const key = tanggalKeSortKey(tgl);
      if (key >= latestKey) {
        latestKey = key;
        latestTgl = tgl;
        latestMasuk = Number(item.masuk || 0);
      }
    }
    document.getElementById("val-klontang").textContent = formatRupiah(latestMasuk);
    document.getElementById("sub-klontang").textContent = latestTgl
      ? `Masuk terakhir: ${latestTgl} (${klontangList.length} catatan)`
      : `${klontangList.length} catatan`;

    // 2. Ringkasan Kas Utama
    const utamaList = Array.isArray(res.kas_utama) ? res.kas_utama : [];
    document.getElementById("val-utama").textContent = formatRupiah(hitungSaldo(utamaList));
    document.getElementById("sub-utama").textContent = `${utamaList.length} transaksi tercatat`;

    // 3. Ringkasan Kas Kematian
    const kematianList = Array.isArray(res.kas_kematian) ? res.kas_kematian : [];
    document.getElementById("val-kematian").textContent = formatRupiah(hitungSaldo(kematianList));
    document.getElementById("sub-kematian").textContent = `${kematianList.length} transaksi tercatat`;

    // 4. Ringkasan Iuran Kematian
    const iuranList = Array.isArray(res.iuran_kematian) ? res.iuran_kematian : [];
    let totalIuran = 0;
    for (const item of iuranList) {
      totalIuran += Number(item.nominal || item.jumlah || item.masuk || 0);
    }
    document.getElementById("val-iuran").textContent = formatRupiah(totalIuran);
    document.getElementById("sub-iuran").textContent = `${iuranList.length} data iuran warga`;
  } catch (err) {
    document.getElementById("val-klontang").textContent = "Gagal memuat";
    document.getElementById("val-utama").textContent = "Gagal memuat";
    document.getElementById("val-kematian").textContent = "Gagal memuat";
    document.getElementById("val-iuran").textContent = "Gagal memuat";
  }
}

muatBeranda();
