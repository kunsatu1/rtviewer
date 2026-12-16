const WORKER_URL = "https://rtviewer.kunsatu1.workers.dev";

let daftarAlmarhum = [];
let barisWarga = [];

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
    .replace(/\s+/g, " ");
}

function cekLunas(obj) {
  if (!obj || typeof obj !== "object") return false;
  if (obj.lunas === true || obj.sudahBayar === true || obj.statusBayar === true) return true;
  const st = getTeks(obj, ["status", "statusBayar", "keteranganStatus", "bayar"], "").toUpperCase();
  if (st.includes("LUNAS") || st.includes("SUDAH") || st === "TRUE" || st === "1") return true;
  if (st.includes("BELUM") || st === "FALSE" || st === "0") return false;
  const nom = Number(String(obj.nominal ?? obj.jumlah ?? obj.iuran ?? obj.masuk ?? 0).replace(/[^0-9.-]/g, ""));
  return !Number.isNaN(nom) && nom > 0;
}

function bangunDataTabel(res) {
  const iuranDocs = Array.isArray(res?.data) ? res.data : [];
  const almDocs = Array.isArray(res?.almarhum) ? res.almarhum : [];
  const wargaDocs = Array.isArray(res?.warga) ? res.warga : [];

  const almMap = new Map();
  for (const a of almDocs) {
    const namaAlm = getTeks(a, ["nama", "namaAlmarhum", "almarhum", "alm", "namaWarga"], "").toUpperCase();
    if (!namaAlm) continue;
    const idDoc = String(a.id || "");
    const key = normKey(namaAlm);
    almMap.set(key, {
      key,
      label: namaAlm,
      ids: new Set([idDoc, key].filter(Boolean))
    });
  }

  const wargaMap = new Map();
  for (const w of wargaDocs) {
    const namaWarga = getTeks(w, ["nama", "namaWarga", "namaKepalaKeluarga", "kepalaKeluarga"], "").toUpperCase();
    if (!namaWarga) continue;
    const key = normKey(namaWarga);
    if (!wargaMap.has(key)) {
      wargaMap.set(key, {
        key,
        nama: namaWarga,
        statusPerAlm: {}
      });
    }
  }

  for (const d of iuranDocs) {
    const namaWarga = getTeks(
      d,
      ["namaWarga", "nama", "namaKepalaKeluarga", "kepalaKeluarga", "warga"],
      ""
    ).toUpperCase();

    const almField = getTeks(
      d,
      ["namaAlmarhum", "almarhum", "alm", "atasNamaAlmarhum", "untukAlmarhum"],
      ""
    ).toUpperCase();

    const almIdField = getTeks(d, ["idAlmarhum", "almarhumId", "almId"], "");

    let cocokAlmKey = "";
    if (almField) {
      const k = normKey(almField);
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
    const wKey = normKey(namaWarga);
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
  const cariEl = document.getElementById("cari-iuran");
  const filterEl = document.getElementById("filter-status");
  const theadEl = document.getElementById("thead-iuran");
  const tbodyEl = document.getElementById("tbody-iuran");
  const ringkasanEl = document.getElementById("ringkasan-bawah");

  const q = cariEl ? cariEl.value.trim().toLowerCase() : "";
  const filterStatus = filterEl ? filterEl.value : "ALL";

  const headerCols = [
    `<th>Nama Warga</th>`,
    ...daftarAlmarhum.map((a) => `<th>${a.label}</th>`)
  ];
  if (theadEl) {
    theadEl.innerHTML = `<tr>${headerCols.join("")}</tr>`;
  }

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

  if (!tbodyEl) return;

  if (tersaring.length === 0) {
    tbodyEl.innerHTML = `<tr><td colspan="${daftarAlmarhum.length + 1}">Tidak ada data yang cocok.</td></tr>`;
    if (ringkasanEl) ringkasanEl.textContent = `Total: 0 | Lunas: 0 | Belum: 0`;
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
  if (ringkasanEl) {
    ringkasanEl.textContent = `Total: ${totalSel} | Lunas: ${lunasCount} | Belum: ${belumCount}`;
  }
}

async function muatIuran() {
  const tbodyEl = document.getElementById("tbody-iuran");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);

  try {
    const res = await fetch(`${WORKER_URL}?modul=iuran_kematian`, {
      signal: controller.signal
    });
    clearTimeout(timer);

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const json = await res.json();
    if (json && json.error) {
      throw new Error(json.error);
    }
    bangunDataTabel(json || {});
    renderTabel();
  } catch (e) {
    clearTimeout(timer);
    const pesan = e && e.name === "AbortError"
      ? "Waktu habis memuat data dari Worker."
      : (e && e.message ? e.message : "Cek koneksi atau Worker.");
    if (tbodyEl) {
      tbodyEl.innerHTML = `<tr><td>Gagal memuat data iuran kematian: ${pesan}</td></tr>`;
    }
  }
}

document.getElementById("cari-iuran")?.addEventListener("input", renderTabel);
document.getElementById("filter-status")?.addEventListener("change", renderTabel);

muatIuran();
