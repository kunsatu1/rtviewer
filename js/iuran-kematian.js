import { ambilModul, ambilTeks } from "./api.js";

let daftarAlmarhum = [];
let barisWarga = [];

function normalisasiKey(str) {
  return String(str || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, " ");
}

function cekLunas(obj) {
  if (!obj) return false;
  if (obj.lunas === true || obj.sudahBayar === true || obj.statusBayar === true) return true;
  const st = ambilTeks(obj, ["status", "statusBayar", "keteranganStatus", "bayar"], "").toUpperCase();
  if (st.includes("LUNAS") || st.includes("SUDAH") || st === "TRUE" || st === "1") return true;
  if (st.includes("BELUM") || st === "FALSE" || st === "0") return false;
  const nom = Number(obj.nominal ?? obj.jumlah ?? obj.iuran ?? obj.masuk ?? 0);
  return nom > 0;
}

function bangunDataTabel(res) {
  const iuranDocs = Array.isArray(res.data) ? res.data : [];
  const almDocs = Array.isArray(res.almarhum) ? res.almarhum : [];
  const wargaDocs = Array.isArray(res.warga) ? res.warga : [];

  // 1. Kumpulkan daftar nama almarhum dari koleksi almarhum
  const almMap = new Map();
  for (const a of almDocs) {
    const namaAlm = ambilTeks(a, ["nama", "namaAlmarhum", "almarhum", "alm", "namaWarga"], "").toUpperCase();
    if (!namaAlm) continue;
    const idDoc = String(a.id || "");
    const key = normalisasiKey(namaAlm);
    almMap.set(key, {
      key,
      label: namaAlm,
      ids: new Set([idDoc, key].filter(Boolean))
    });
  }

  // 2. Kumpulkan warga awal (dari koleksi warga jika ada, lalu diperkaya dari dokumen iuran)
  const wargaMap = new Map();
  for (const w of wargaDocs) {
    const namaWarga = ambilTeks(w, ["nama", "namaWarga", "namaKepalaKeluarga", "kepalaKeluarga"], "").toUpperCase();
    if (!namaWarga) continue;
    const key = normalisasiKey(namaWarga);
    if (!wargaMap.has(key)) {
      wargaMap.set(key, {
        key,
        nama: namaWarga,
        statusPerAlm: {}
      });
    }
  }

  // 3. Proses setiap dokumen transaksi / iuran kematian
  for (const d of iuranDocs) {
    const namaWarga = ambilTeks(
      d,
      ["namaWarga", "nama", "namaKepalaKeluarga", "kepalaKeluarga", "warga"],
      ""
    ).toUpperCase();

    const almField = ambilTeks(
      d,
      ["namaAlmarhum", "almarhum", "alm", "atasNamaAlmarhum", "untukAlmarhum"],
      ""
    ).toUpperCase();

    const almIdField = ambilTeks(d, ["idAlmarhum", "almarhumId", "almId"], "");

    // Cari kecocokan almarhum
    let cocokAlmKey = "";
    if (almField) {
      const k = normalisasiKey(almField);
      if (!almMap.has(k)) {
        almMap.set(k, { key: k, label: almField, ids: new Set([k]) });
      }
      cocokAlmKey = k;
    } else if (almIdField) {
      for (const [k, info] of almMap.entries()) {
        if (info.ids.has(almIdField)) {
          cocokAlmKey = k;
          break;
        }
      }
    }

    if (!namaWarga) continue;
    const wKey = normalisasiKey(namaWarga);
    if (!wargaMap.has(wKey)) {
      wargaMap.set(wKey, {
        key: wKey,
        nama: namaWarga,
        statusPerAlm: {}
      });
    }

    if (cocokAlmKey) {
      const lunas = cekLunas(d);
      const prev = wargaMap.get(wKey).statusPerAlm[cocokAlmKey] === true;
      wargaMap.get(wKey).statusPerAlm[cocokAlmKey] = prev || lunas;
    }
  }

  daftarAlmarhum = Array.from(almMap.values());
  barisWarga = Array.from(wargaMap.values()).sort((a, b) => a.nama.localeCompare(b.nama, "id"));
}

function renderTabel() {
  const q = document.getElementById("cari-iuran").value.trim().toLowerCase();
  const filterStatus = document.getElementById("filter-status").value;
  const theadEl = document.getElementById("thead-iuran");
  const tbodyEl = document.getElementById("tbody-iuran");
  const ringkasanEl = document.getElementById("ringkasan-bawah");

  // Header kolom: Nama Warga + daftar nama almarhum
  const headerCols = [
    `<th>Nama Warga</th>`,
    ...daftarAlmarhum.map((a) => `<th>${a.label}</th>`)
  ];
  theadEl.innerHTML = `<tr>${headerCols.join("")}</tr>`;

  const tersaring = barisWarga.filter((w) => {
    const adaLunas = daftarAlmarhum.some((a) => w.statusPerAlm[a.key] === true);
    if (filterStatus === "ADA_LUNAS" && !adaLunas) return false;
    if (filterStatus === "BELUM_SEMUA" && adaLunas) return false;
    if (!q) return true;
    const cocokAlm = daftarAlmarhum.some((a) => a.label.toLowerCase().includes(q));
    return w.nama.toLowerCase().includes(q) || cocokAlm;
  });

  let lunasCount = 0;
  let belumCount = 0;

  if (tersaring.length === 0) {
    tbodyEl.innerHTML = `<tr><td colspan="${daftarAlmarhum.length + 1}">Tidak ada data yang cocok.</td></tr>`;
    ringkasanEl.textContent = `Total: 0 | Lunas: 0 | Belum: 0`;
    return;
  }

  tbodyEl.innerHTML = "";
  tersaring.forEach((w) => {
    const tr = document.createElement("tr");
    const cells = [`<td>${w.nama}</td>`];

    for (const a of daftarAlmarhum) {
      const isLunas = w.statusPerAlm[a.key] === true;
      if (isLunas) {
        lunasCount += 1;
        cells.push(`<td class="cell-lunas">LUNAS</td>`);
      } else {
        belumCount += 1;
        cells.push(`<td class="cell-belum">-</td>`);
      }
    }

    tr.innerHTML = cells.join("");
    tbodyEl.appendChild(tr);
  });

  const totalSel = lunasCount + belumCount;
  ringkasanEl.textContent = `Total: ${totalSel} | Lunas: ${lunasCount} | Belum: ${belumCount}`;
}

async function muatIuran() {
  const tbodyEl = document.getElementById("tbody-iuran");
  try {
    const res = await ambilModul("iuran_kematian");
    bangunDataTabel(res);
    renderTabel();
  } catch (e) {
    tbodyEl.innerHTML = `<tr><td>Gagal memuat data iuran kematian.</td></tr>`;
  }
}

document.getElementById("cari-iuran").addEventListener("input", renderTabel);
document.getElementById("filter-status").addEventListener("change", renderTabel);

muatIuran();
