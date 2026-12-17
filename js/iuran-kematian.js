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
    .replace(/[^A-Z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Mengubah tanggalWafat ke angka timestamp (ms) agar tanggal terlama punya nilai lebih kecil
function parseTanggalWafat(val) {
  if (val === undefined || val === null || val === "") return null;

  if (typeof val === "number" && !Number.isNaN(val)) {
    // Jika dalam detik (10 digit), konversi ke milidetik
    return val < 1e12 ? val * 1000 : val;
  }

  const s = String(val).trim();
  if (!s) return null;

  // Format dd-MM-yyyy atau dd/MM/yyyy (opsional jam di belakang)
  const matchDmy = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})(?:[ T](\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?/);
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
      if (!Number.isNaN(num) && num > 0) {
        return true;
      }
    }
  }

  return false;
}

function bangunDataTabel(res) {
  const iuranDocs = Array.isArray(res?.data) ? res.data : [];
  const almDocs = Array.isArray(res?.almarhum) ? res.almarhum : [];

  const almMap = new Map();
  const idKeKeyAlm = new Map();
  let indexUrutan = 0;

  // 1. Kumpulkan almarhum beserta tanggalWafat
  for (const a of almDocs) {
    const namaAlm = getTeks(
      a,
      ["nama", "namaAlmarhum", "namaalmarhum", "almarhum", "alm", "namaWarga"],
      ""
    ).toUpperCase();
    if (!namaAlm) continue;

    const key = normKey(namaAlm) || namaAlm;
    const rawWafat =
      a.tanggalWafat ?? a.tanggalwafat ?? a.tanggal_wafat ?? a.tglWafat ?? a.tglwafat ?? "";
    const wafatMs = parseTanggalWafat(rawWafat);

    if (!almMap.has(key)) {
      almMap.set(key, {
        key,
        label: namaAlm,
        wafatMs,
        indexAsli: indexUrutan
      });
      indexUrutan += 1;
    } else if (wafatMs !== null && almMap.get(key).wafatMs === null) {
      almMap.get(key).wafatMs = wafatMs;
    }

    if (a.id) idKeKeyAlm.set(String(a.id).trim(), key);
    const altId = getTeks(a, ["idAlmarhum", "idalmarhum", "almarhumId", "id"], "");
    if (altId) idKeKeyAlm.set(altId, key);
  }

  // 2. Bangun daftar warga & status per almarhum dari koleksi iuran_kematian
  const wargaMap = new Map();

  for (const d of iuranDocs) {
    const namaWarga = getTeks(
      d,
      ["namawarga", "namaWarga", "nama_warga", "nama", "namaKepalaKeluarga", "kepalaKeluarga"],
      ""
    ).toUpperCase();

    if (!namaWarga) continue;

    const almField = getTeks(
      d,
      [
        "namaAlmarhum",
        "namaalmarhum",
        "nama_almarhum",
        "almarhum",
        "alm",
        "atasNamaAlmarhum",
        "untukAlmarhum"
      ],
      ""
    ).toUpperCase();

    const almIdField = getTeks(d, ["idAlmarhum", "idalmarhum", "id_almarhum", "almarhumId", "almId"], "");

    let cocokAlmKey = "";
    if (almField) {
      const k = normKey(almField) || almField;
      if (!almMap.has(k)) {
        almMap.set(k, {
          key: k,
          label: almField,
          wafatMs: null,
          indexAsli: indexUrutan
        });
        indexUrutan += 1;
      }
      cocokAlmKey = k;
    } else if (almIdField && idKeKeyAlm.has(almIdField)) {
      cocokAlmKey = idKeKeyAlm.get(almIdField);
    }

    const wKey = normKey(namaWarga) || namaWarga;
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

  // 3. Urutkan almarhum dari tanggalWafat terlama (kecil ke besar)
  daftarAlmarhum = Array.from(almMap.values()).sort((a, b) => {
    if (a.wafatMs !== null && b.wafatMs !== null) {
      if (a.wafatMs !== b.wafatMs) return a.wafatMs - b.wafatMs;
      return a.indexAsli - b.indexAsli;
    }
    if (a.wafatMs !== null && b.wafatMs === null) return -1;
    if (a.wafatMs === null && b.wafatMs !== null) return 1;
    return a.indexAsli - b.indexAsli;
  });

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
    const pesan =
      e && e.name === "AbortError"
        ? "Waktu habis memuat data dari Worker."
        : e && e.message
        ? e.message
        : "Cek koneksi atau Worker.";
    if (tbodyEl) {
      tbodyEl.innerHTML = `<tr><td>Gagal memuat data iuran kematian: ${pesan}</td></tr>`;
    }
  }
}

document.getElementById("cari-iuran")?.addEventListener("input", renderTabel);
document.getElementById("filter-status")?.addEventListener("change", renderTabel);

muatIuran();
