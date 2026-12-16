import { ambilModul, formatRupiah } from "./api.js";

let semuaIuran = [];

function normalisasiStatus(item) {
  const raw = String(item.status || item.statusBayar || "").trim().toUpperCase();
  if (raw.includes("BELUM") || raw === "FALSE") return "BELUM";
  return "LUNAS";
}

function renderIuran() {
  const q = document.getElementById("cari-iuran").value.trim().toLowerCase();
  const filterStatus = document.getElementById("filter-status").value;
  const ringkasanEl = document.getElementById("ringkasan-iuran");
  const listEl = document.getElementById("list-iuran");

  const tersaring = semuaIuran.filter((it) => {
    const cocokStatus = filterStatus === "ALL" || it.status === filterStatus;
    if (!cocokStatus) return false;
    if (!q) return true;
    return (
      it.nama.toLowerCase().includes(q) ||
      it.keterangan.toLowerCase().includes(q) ||
      it.tanggal.toLowerCase().includes(q)
    );
  });

  let totalNominal = 0;
  tersaring.forEach((it) => {
    totalNominal += it.nominal;
  });

  ringkasanEl.textContent = `Menampilkan ${tersaring.length} data • Total ${formatRupiah(totalNominal)}`;

  if (tersaring.length === 0) {
    listEl.textContent = "Tidak ada data iuran kematian yang cocok.";
    return;
  }

  listEl.innerHTML = "";
  tersaring.forEach((it) => {
    const isLunas = it.status === "LUNAS";
    const div = document.createElement("div");
    div.className = "row-item";
    div.innerHTML = `
      <div>
        <div><strong>${it.nama}</strong></div>
        <div class="muted">${it.keterangan}${it.tanggal ? " • " + it.tanggal : ""}</div>
      </div>
      <div style="text-align: right;">
        <div><strong>${formatRupiah(it.nominal)}</strong></div>
        <div class="${isLunas ? "lunas" : "belum"}">${isLunas ? "Lunas" : "Belum"}</div>
      </div>
    `;
    listEl.appendChild(div);
  });
}

async function muatIuran() {
  const listEl = document.getElementById("list-iuran");
  try {
    const res = await ambilModul("iuran_kematian");
    const raw = Array.isArray(res.data) ? res.data : [];

    semuaIuran = raw.map((d) => ({
      nama: String(d.nama || d.namaWarga || d.namaKepalaKeluarga || "-").toUpperCase(),
      keterangan: d.keterangan || d.periode || "Iuran Kematian",
      tanggal: d.tanggal || "",
      nominal: Number(d.nominal || d.jumlah || d.masuk || 0),
      status: normalisasiStatus(d)
    }));

    renderIuran();
  } catch (e) {
    listEl.textContent = "Gagal memuat data iuran kematian.";
  }
}

document.getElementById("cari-iuran").addEventListener("input", renderIuran);
document.getElementById("filter-status").addEventListener("change", renderIuran);

muatIuran();
