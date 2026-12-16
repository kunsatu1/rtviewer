import { ambilModul, formatRupiah, tanggalKeSortKey } from "./api.js";

function ambilNominalMasuk(d) {
  const kandidat = [d.masuk, d.nominal, d.jumlah, d.setoran, d.pemasukan];
  for (const val of kandidat) {
    if (val !== undefined && val !== null && val !== "") {
      const n = Number(String(val).replace(/[^0-9.-]/g, ""));
      if (!Number.isNaN(n)) return n;
    }
  }
  return 0;
}

function ambilTgl(d) {
  const kandidat = [d.tanggal, d.tgl, d.tanggalSetor, d.createdAt];
  for (const val of kandidat) {
    if (val !== undefined && val !== null && String(val).trim() !== "") {
      return String(val).trim();
    }
  }
  return "-";
}

function ambilKet(d) {
  const kandidat = [d.keterangan, d.ket, d.catatan, d.namaWarga, d.sumber];
  for (const val of kandidat) {
    if (val !== undefined && val !== null && String(val).trim() !== "") {
      return String(val).trim();
    }
  }
  return "Setoran Klontang";
}

async function muatKlontang() {
  const ringkasanEl = document.getElementById("ringkasan-klontang");
  const listEl = document.getElementById("list-klontang");

  try {
    const res = await ambilModul("klontang");
    const raw = Array.isArray(res)
      ? res
      : Array.isArray(res?.data)
      ? res.data
      : Array.isArray(res?.klontang)
      ? res.klontang
      : [];

    const items = raw.map((d) => {
      const tanggal = ambilTgl(d);
      const keterangan = ambilKet(d);
      const masuk = ambilNominalMasuk(d);

      return {
        tanggal,
        keterangan,
        masuk,
        sortKey: tanggalKeSortKey(tanggal === "-" ? "" : tanggal)
      };
    });

    items.sort((a, b) => b.sortKey.localeCompare(a.sortKey));

    const terakhir = items[0];
    if (ringkasanEl) {
      ringkasanEl.textContent = terakhir
        ? `Masuk Terakhir: ${terakhir.tanggal} (${formatRupiah(terakhir.masuk)})`
        : "Belum ada data klontang.";
    }

    if (!listEl) return;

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
    if (ringkasanEl) {
      ringkasanEl.textContent = "Gagal memuat ringkasan klontang.";
    }
    if (listEl) {
      listEl.textContent = e && e.message ? `Detail: ${e.message}` : "Coba muat ulang halaman.";
    }
  }
}

muatKlontang();
