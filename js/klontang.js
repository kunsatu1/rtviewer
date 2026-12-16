import { ambilModul, formatRupiah, tanggalKeSortKey } from "./api.js";

async function muatKlontang() {
  const ringkasanEl = document.getElementById("ringkasan-klontang");
  const listEl = document.getElementById("list-klontang");

  try {
    const res = await ambilModul("klontang");
    const raw = Array.isArray(res.data) ? res.data : [];

    let totalMasuk = 0;
    const items = raw.map((d) => {
      const masuk = Number(d.masuk || 0);
      totalMasuk += masuk;
      return {
        tanggal: d.tanggal || "-",
        keterangan: d.keterangan || "Setoran Klontang",
        masuk,
        sortKey: tanggalKeSortKey(d.tanggal || "")
      };
    });

    items.sort((a, b) => b.sortKey.localeCompare(a.sortKey));

    const terakhir = items[0];
    ringkasanEl.textContent = terakhir
      ? `Masuk Terakhir: ${terakhir.tanggal} (${formatRupiah(terakhir.masuk)}) • Total: ${formatRupiah(totalMasuk)}`
      : "Belum ada data klontang.";

    if (items.length === 0) {
      listEl.textContent = "Belum ada riwayat setoran klontang.";
      return;
    }

    listEl.innerHTML = "";
    items.forEach((it) => {
      const row = document.createElement("div");
      row.className = "row-item";
      row.innerHTML = `
        <div>
          <div><strong>${it.keterangan}</strong></div>
          <div class="muted">${it.tanggal}</div>
        </div>
        <div class="masuk">+ ${formatRupiah(it.masuk)}</div>
      `;
      listEl.appendChild(row);
    });
  } catch (e) {
    ringkasanEl.textContent = "Gagal memuat data klontang.";
    listEl.textContent = "";
  }
}

muatKlontang();
