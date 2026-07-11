(() => {
  "use strict";

  const SECTIONS = ["peserta", "non"];
  const LS_DRAFT = "rab_draft_day_v1";
  const LS_SAVED = "rab_saved_days_v1";

  let masterItems = {};   // { "Bawang Putih": {unit,harga,aliases} }
  let satuanList = [];
  let searchIndex = [];   // [{name, unit, harga, tokens:[...]}]

  const emptySection = () => ({
    menu: [],
    items: [],
    anggaran_tersedia: 0,
    porsi_kecil: { jumlah: 0, harga: 0 },
    porsi_besar: { jumlah: 0, harga: 0 },
  });

  let day = {
    hari: "",
    tanggal: "",
    peserta: emptySection(),
    non_peserta: emptySection(),
  };

  let savedDays = [];

  // ---------- Utils ----------
  const rp = (n) => "Rp " + Math.round(Number(n) || 0).toLocaleString("id-ID");
  const norm = (s) => (s || "").toString().toLowerCase().normalize("NFKD").replace(/[^a-z0-9]/g, "");
  const $ = (sel, ctx) => (ctx || document).querySelector(sel);
  const $$ = (sel, ctx) => Array.from((ctx || document).querySelectorAll(sel));
  const secKey = (s) => (s === "peserta" ? "peserta" : "non_peserta");

  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.remove("show"), 2200);
  }

  function saveDraft() {
    try { localStorage.setItem(LS_DRAFT, JSON.stringify(day)); } catch (e) {}
  }
  function loadDraft() {
    try {
      const raw = localStorage.getItem(LS_DRAFT);
      if (raw) day = Object.assign({ hari: "", tanggal: "", peserta: emptySection(), non_peserta: emptySection() }, JSON.parse(raw));
    } catch (e) {}
  }
  function loadSavedDays() {
    try { savedDays = JSON.parse(localStorage.getItem(LS_SAVED) || "[]"); } catch (e) { savedDays = []; }
  }
  function persistSavedDays() {
    localStorage.setItem(LS_SAVED, JSON.stringify(savedDays));
  }

  // ---------- Load master data ----------
  async function loadMaster() {
    try {
      const res = await fetch("/api/items");
      const data = await res.json();
      masterItems = data.items || {};
      satuanList = data.satuan_list || ["Kg", "Pcs", "Liter"];
    } catch (e) {
      console.error("Gagal memuat master item", e);
      satuanList = ["Kg", "Pcs", "Liter", "Ikat", "Botol", "Bal", "Dus", "Karung", "Buah", "Papan"];
    }
    searchIndex = Object.entries(masterItems).map(([name, v]) => ({
      name, unit: v.unit, harga: v.harga,
      tokens: [norm(name), ...(v.aliases || []).map(norm)],
    }));
    $$(".satuan-input").forEach(sel => {
      sel.innerHTML = satuanList.map(u => `<option value="${u}">${u}</option>`).join("");
    });
  }

  function searchItems(query) {
    const q = norm(query);
    if (!q) return [];
    const starts = [];
    const contains = [];
    for (const it of searchIndex) {
      if (it.tokens.some(t => t.startsWith(q))) starts.push(it);
      else if (it.tokens.some(t => t.includes(q))) contains.push(it);
    }
    return starts.concat(contains).slice(0, 8);
  }

  // ---------- Autocomplete ----------
  function initAutocomplete(form) {
    const input = $(".ac-input", form);
    const list = $(".ac-list", form);
    const satuanSel = $(".satuan-input", form);
    const hargaInput = $(".harga-input", form);
    let activeIdx = -1;
    let results = [];

    function render() {
      if (!results.length) {
        list.innerHTML = `<div class="ac-empty">Tidak ditemukan — nama akan dipakai apa adanya.</div>`;
      } else {
        list.innerHTML = results.map((r, i) => `
          <div class="ac-item ${i === activeIdx ? "active" : ""}" data-idx="${i}">
            <span class="ac-name">${r.name}</span>
            <span class="ac-meta">${r.unit} · ${rp(r.harga)}</span>
          </div>`).join("");
      }
      list.classList.add("show");
    }

    function pick(r) {
      input.value = r.name;
      satuanSel.value = r.unit;
      hargaInput.value = r.harga;
      list.classList.remove("show");
      $(".qty-input", form).focus();
    }

    input.addEventListener("input", () => {
      results = searchItems(input.value);
      activeIdx = -1;
      render();
    });
    input.addEventListener("focus", () => { if (input.value) { results = searchItems(input.value); render(); } });
    input.addEventListener("keydown", (e) => {
      if (!list.classList.contains("show")) return;
      if (e.key === "ArrowDown") { e.preventDefault(); activeIdx = Math.min(activeIdx + 1, results.length - 1); render(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); activeIdx = Math.max(activeIdx - 1, 0); render(); }
      else if (e.key === "Enter") { e.preventDefault(); if (results[activeIdx]) pick(results[activeIdx]); else list.classList.remove("show"); }
      else if (e.key === "Escape") { list.classList.remove("show"); }
    });
    list.addEventListener("click", (e) => {
      const el = e.target.closest(".ac-item");
      if (!el) return;
      pick(results[Number(el.dataset.idx)]);
    });
    document.addEventListener("click", (e) => {
      if (!form.contains(e.target)) list.classList.remove("show");
    });
  }

  // ---------- Rendering ----------
  function renderItemsTable(section) {
    const data = day[secKey(section)];
    const table = $(`.items-table[data-section="${section}"]`);
    const tbody = $("tbody", table);
    const empty = $(`.empty-state[data-section="${section}"]`);
    if (!data.items.length) {
      tbody.innerHTML = "";
      table.style.display = "none";
      empty.style.display = "block";
    } else {
      table.style.display = "table";
      empty.style.display = "none";
      tbody.innerHTML = data.items.map((it, i) => `
        <tr>
          <td>${i + 1}</td>
          <td>${it.nama}</td>
          <td class="num">${it.qty}</td>
          <td>${it.satuan}</td>
          <td class="num">${rp(it.harga)}</td>
          <td class="num">${rp(it.qty * it.harga)}</td>
          <td><button class="row-del" data-i="${i}" data-section="${section}" title="Hapus">✕</button></td>
        </tr>`).join("");
    }
    updateSummary(section);
  }

  function renderMenu(section) {
    const data = day[secKey(section)];
    const ul = $(`.menu-list[data-section="${section}"]`);
    ul.innerHTML = data.menu.map((m, i) => `
      <li><span>${i + 1}. ${m}</span><button data-i="${i}" data-section="${section}">✕</button></li>`).join("");
  }

  function sectionTotal(section) {
    const data = day[secKey(section)];
    return data.items.reduce((sum, it) => sum + it.qty * it.harga, 0);
  }

  function updateSummary(section) {
    const data = day[secKey(section)];
    const total = sectionTotal(section);
    $(`.sum-total[data-section="${section}"]`).textContent = rp(total);
    const sisa = (Number(data.anggaran_tersedia) || 0) - total;
    const sisaEl = $(`.sum-sisa[data-section="${section}"]`);
    sisaEl.textContent = rp(sisa);
    sisaEl.classList.toggle("negative", sisa < 0);
    sisaEl.classList.toggle("positive", sisa >= 0);
    updateGrandTotal();
  }

  function updatePorsiTotal(section, jenis) {
    const data = day[secKey(section)];
    const p = jenis === "kecil" ? data.porsi_kecil : data.porsi_besar;
    const el = $(`.porsi-total[data-section="${section}"][data-jenis="${jenis}"]`);
    el.textContent = rp((Number(p.jumlah) || 0) * (Number(p.harga) || 0));
  }

  function updateGrandTotal() {
    const totalP = sectionTotal("peserta");
    const totalN = sectionTotal("non");
    const anggaranP = Number(day.peserta.anggaran_tersedia) || 0;
    const anggaranN = Number(day.non_peserta.anggaran_tersedia) || 0;
    const total = totalP + totalN;
    const sisa = (anggaranP + anggaranN) - total;
    $("#grandTotalLabel").textContent = `Total Hari Ini: ${rp(total)}`;
    const sisaLabel = $("#grandSisaLabel");
    sisaLabel.textContent = `Sisa: ${rp(sisa)}`;
    sisaLabel.style.color = sisa < 0 ? "#ff9d8a" : "#b9ccc2";
  }

  function renderSavedDays() {
    const tbody = $("#savedDaysBody");
    const empty = $("#savedEmpty");
    $("#dayCountBadge").textContent = `${savedDays.length} hari tersimpan`;
    if (!savedDays.length) {
      tbody.innerHTML = "";
      $(".saved-table").style.display = "none";
      empty.style.display = "block";
      return;
    }
    $(".saved-table").style.display = "table";
    empty.style.display = "none";
    const rows = savedDays.slice().sort((a, b) => (a.tanggal || "").localeCompare(b.tanggal || ""));
    tbody.innerHTML = rows.map((d) => {
      const totalP = d.peserta.items.reduce((s, it) => s + it.qty * it.harga, 0);
      const totalN = d.non_peserta.items.reduce((s, it) => s + it.qty * it.harga, 0);
      const ang = (Number(d.peserta.anggaran_tersedia) || 0) + (Number(d.non_peserta.anggaran_tersedia) || 0);
      const real = totalP + totalN;
      const sisa = ang - real;
      const tglFmt = d.tanggal ? new Date(d.tanggal + "T00:00:00").toLocaleDateString("id-ID", { day: "2-digit", month: "long", year: "numeric" }) : "-";
      return `<tr>
        <td>${tglFmt}</td>
        <td>${d.hari || "-"}</td>
        <td class="num">${rp(ang)}</td>
        <td class="num">${rp(real)}</td>
        <td class="num" style="color:${sisa < 0 ? "#c0392b" : "#1f6f54"}">${rp(sisa)}</td>
        <td style="white-space:nowrap">
          <button class="btn-danger-ghost" data-action="load" data-tgl="${d.tanggal}">Muat</button>
          <button class="btn-danger-ghost" data-action="del" data-tgl="${d.tanggal}">Hapus</button>
        </td>
      </tr>`;
    }).join("");
  }

  // ---------- Event wiring ----------
  function wireSectionForms() {
    $$(".input-item-form").forEach(form => {
      initAutocomplete(form);
      $(".add-item-btn", form).addEventListener("click", () => {
        const section = form.dataset.section;
        const nama = $(".ac-input", form).value.trim();
        const qty = parseFloat($(".qty-input", form).value);
        const satuan = $(".satuan-input", form).value;
        const harga = parseFloat($(".harga-input", form).value);
        if (!nama) return toast("Nama bahan belum diisi.");
        if (!qty || qty <= 0) return toast("Qty harus lebih dari 0.");
        if (!harga || harga < 0) return toast("Harga satuan belum diisi.");
        day[secKey(section)].items.push({ nama, qty, satuan, harga });
        $(".ac-input", form).value = "";
        $(".qty-input", form).value = "";
        $(".harga-input", form).value = "";
        renderItemsTable(section);
        saveDraft();
        toast(`${nama} ditambahkan.`);
      });
    });

    $$(".menu-form").forEach(form => {
      const section = form.dataset.section;
      const input = $(".menu-input", form);
      const add = () => {
        const v = input.value.trim();
        if (!v) return;
        day[secKey(section)].menu.push(v);
        input.value = "";
        renderMenu(section);
        saveDraft();
      };
      $(".add-menu-btn", form).addEventListener("click", add);
      input.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); add(); } });
    });

    document.body.addEventListener("click", (e) => {
      const rowDel = e.target.closest(".row-del");
      if (rowDel) {
        const section = rowDel.dataset.section;
        day[secKey(section)].items.splice(Number(rowDel.dataset.i), 1);
        renderItemsTable(section);
        saveDraft();
        return;
      }
      const menuList = e.target.closest(".menu-list");
      if (menuList && e.target.tagName === "BUTTON") {
        const section = e.target.dataset.section;
        day[secKey(section)].menu.splice(Number(e.target.dataset.i), 1);
        renderMenu(section);
        saveDraft();
      }
    });

    $$(".anggaran-input").forEach(inp => {
      inp.addEventListener("input", () => {
        const section = inp.dataset.section;
        day[secKey(section)].anggaran_tersedia = parseFloat(inp.value) || 0;
        updateSummary(section);
        saveDraft();
      });
    });

    $$(".porsi-jumlah, .porsi-harga").forEach(inp => {
      inp.addEventListener("input", () => {
        const section = inp.dataset.section;
        const jenis = inp.dataset.jenis;
        const key = jenis === "kecil" ? "porsi_kecil" : "porsi_besar";
        const field = inp.classList.contains("porsi-jumlah") ? "jumlah" : "harga";
        day[secKey(section)][key][field] = parseFloat(inp.value) || 0;
        updatePorsiTotal(section, jenis);
        saveDraft();
      });
    });

    $("#hariInput").addEventListener("change", (e) => { day.hari = e.target.value; saveDraft(); });
    $("#tanggalInput").addEventListener("change", (e) => { day.tanggal = e.target.value; saveDraft(); });

    $$(".tab-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        $$(".tab-btn").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        const tab = btn.dataset.tab;
        $("#tab-peserta").classList.toggle("hidden", tab !== "peserta");
        $("#tab-non").classList.toggle("hidden", tab !== "non");
      });
    });

    $("#btnNewDay").addEventListener("click", () => {
      if (!confirm("Buat entri hari baru? Data form saat ini akan dikosongkan (data tersimpan tidak terhapus).")) return;
      day = { hari: "", tanggal: "", peserta: emptySection(), non_peserta: emptySection() };
      hydrateForm();
      saveDraft();
    });

    $("#btnSaveDay").addEventListener("click", () => {
      if (!day.hari || !day.tanggal) return toast("Isi hari dan tanggal dulu.");
      if (!day.peserta.items.length && !day.non_peserta.items.length) return toast("Belum ada bahan yang ditambahkan.");
      const idx = savedDays.findIndex(d => d.tanggal === day.tanggal);
      const clone = JSON.parse(JSON.stringify(day));
      if (idx >= 0) savedDays[idx] = clone; else savedDays.push(clone);
      persistSavedDays();
      renderSavedDays();
      toast("Hari ini tersimpan.");
    });

    $("#savedDaysBody").addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-action]");
      if (!btn) return;
      const tgl = btn.dataset.tgl;
      if (btn.dataset.action === "del") {
        if (!confirm("Hapus data hari ini dari daftar tersimpan?")) return;
        savedDays = savedDays.filter(d => d.tanggal !== tgl);
        persistSavedDays();
        renderSavedDays();
      } else if (btn.dataset.action === "load") {
        const found = savedDays.find(d => d.tanggal === tgl);
        if (found) {
          day = JSON.parse(JSON.stringify(found));
          hydrateForm();
          saveDraft();
          toast("Data dimuat ke form.");
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
      }
    });

    $("#btnDownloadDay").addEventListener("click", () => downloadExcel([day], buildFilename(day.tanggal)));
    $("#btnRekapAll").addEventListener("click", () => {
      if (!savedDays.length) return toast("Belum ada hari tersimpan untuk direkap.");
      downloadExcel(savedDays, "RAB_REKAP_SEMUA_HARI.xlsx");
    });
  }

  function buildFilename(tanggal) {
    return tanggal ? `RAB_${tanggal}.xlsx` : "RAB_HARI_INI.xlsx";
  }

  async function downloadExcel(days, filename) {
    toast("Membuat file Excel...");
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ days, filename }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Gagal membuat file.");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = filename;
      document.body.appendChild(a); a.click(); a.remove();
      URL.revokeObjectURL(url);
      toast("File berhasil diunduh.");
    } catch (e) {
      toast("Gagal: " + e.message);
    }
  }

  function hydrateForm() {
    $("#hariInput").value = day.hari || "";
    $("#tanggalInput").value = day.tanggal || "";
    SECTIONS.forEach(section => {
      const data = day[secKey(section)];
      $(`.anggaran-input[data-section="${section}"]`).value = data.anggaran_tersedia || "";
      $(`.porsi-jumlah[data-section="${section}"][data-jenis="kecil"]`).value = data.porsi_kecil.jumlah || "";
      $(`.porsi-harga[data-section="${section}"][data-jenis="kecil"]`).value = data.porsi_kecil.harga || "";
      $(`.porsi-jumlah[data-section="${section}"][data-jenis="besar"]`).value = data.porsi_besar.jumlah || "";
      $(`.porsi-harga[data-section="${section}"][data-jenis="besar"]`).value = data.porsi_besar.harga || "";
      renderItemsTable(section);
      renderMenu(section);
      updatePorsiTotal(section, "kecil");
      updatePorsiTotal(section, "besar");
    });
    updateGrandTotal();
  }

  // ---------- Init ----------
  async function init() {
    loadDraft();
    loadSavedDays();
    await loadMaster();
    wireSectionForms();
    hydrateForm();
    renderSavedDays();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
