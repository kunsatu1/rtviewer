import { ambilModul, formatRupiah, tanggalKeSortKey } from "./api.js";

async function muatKasKematian() {
  const saldoEl = document.getElementById("saldo-kematian");
  const listEl = document.getElementById("list-kematian");

  try {
    const res = await ambilModul("kas_kematian");
    const raw = Array.isArray(res.data) ? res.data : [];

    let saldo = 0;
    const rows = raw.map((d) => {
      const masuk = Number(d.masuk || 0);
      const keluar = Number(d.keluar || 0);
      saldo = saldo + masuk - keluar;
      return {
        tanggal: d.tanggal || "-",
        keterangan: d.keterangan || "-",
        masuk,
        keluar,
        sortKey: tanggalKeSortKey(d.tanggal || "")
      };
    });

    rows.sort((a, b) => b.sortKey.localeCompare(a.sortKey));
    saldoEl.textContent = "Saldo Kas Kematian: " + formatRupiah(saldo);

    if (rows.length === 0) {
      listEl.textContent = "Belum ada transaksi.";
      return;
    }

    listEl.innerHTML = "";
    rows.forEach((r) => {
      const isMasuk = r.masuk > 0 && r.keluar === 0;
      const nominal = isMasuk
        ? `+ ${formatRupiah(r.masuk)}`
        : `- ${formatRupiah(r.keluar || r.masuk)}`;
      const cls = isMasuk ? "masuk" : "keluar";

      const div = document.createElement("div");
      div.className = "row-item";
      div.innerHTML = `
        <div>
          <div><strong>${r.keterangan}</strong></div>
          <div class="muted">${r.tanggal}</div>
        </div>
        <div class="${cls}">${nominal}</div>
      `;
      listEl.appendChild(div);
    });
  } catch (e) {
    saldoEl.textContent = "Gagal memuat saldo Kas Kematian.";
    listEl.textContent = "";
  }
}

muatKasKematian();
