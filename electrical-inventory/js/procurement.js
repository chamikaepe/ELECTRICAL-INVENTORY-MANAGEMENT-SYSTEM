// EXIMUS POWER AND ENERGY — EPE-INVENTORY [PROCUREMENT MANAGEMENT]
// procurement.js - Unified Manager for MRF, DN, GDN, GRN, GRT, and BOM Documents

class ProcurementManager {
  constructor() {
    this.activeType = "MRF";
    this.docs = [];
    this.masterItems = [];
    this.centers = [];
    this.searchQuery = "";
    this.filterCenter = "";
    this.filterStatus = "";
    this.modalLineItems = [];
  }

  getDocMeta(docType = this.activeType) {
    const list = window.EPE_CONFIG?.PROCUREMENT_DOCS || [];
    return list.find((d) => d.type === docType) || list[0];
  }

  async init() {
    await this.loadData();

    window.addEventListener("eximus:storage_changed", async (e) => {
      const s = e.detail?.storeName;
      if (s === "procurement_docs" || s === "master_items" || s === "warehouses" || s === "all") {
        await this.loadData();
      }
    });
  }

  async loadData() {
    try {
      this.docs = await EximusStorage.getAll("procurement_docs");
      this.masterItems = await EximusStorage.getAll("master_items");
      this.centers = await EximusStorage.getWarehouses();
      this.updateSidebarDocBadges();

      const sec = document.getElementById("section-procurement");
      if (sec && !sec.classList.contains("hidden")) {
        this.renderActiveSection();
      }
    } catch (err) {
      console.warn("Procurement load warning:", err);
    }
  }

  updateSidebarDocBadges() {
    const types = ["MRF", "DN", "GDN", "GRN", "GRT", "BOM"];
    types.forEach((t) => {
      const el = document.getElementById(`navBadgeProc_${t}`);
      if (el) {
        const count = this.docs.filter((d) => d.doc_type === t).length;
        el.textContent = count;
      }
    });
  }

  async openSection(docType) {
    this.activeType = docType || "MRF";
    this.searchQuery = "";
    this.filterCenter = "";
    this.filterStatus = "";
    await this.loadData();
    this.renderActiveSection();
  }

  renderActiveSection() {
    const container = document.getElementById("section-procurement");
    if (!container) return;

    const meta = this.getDocMeta(this.activeType);
    if (!meta) return;

    const typeDocs = this.docs
      .filter((d) => d.doc_type === meta.type)
      .sort((a, b) => new Date(b.date || b.created_at || 0) - new Date(a.date || a.created_at || 0));

    const totalUnits = typeDocs.reduce(
      (sum, d) => sum + (d.items || []).reduce((s, it) => s + (Number(it.quantity) || 0), 0),
      0
    );
    const completedCount = typeDocs.filter((d) => d.status === "COMPLETED" || d.status === "APPROVED").length;
    const latestDocNo = typeDocs[0]?.doc_no || "-";

    const filtered = typeDocs.filter((d) => {
      if (this.filterCenter && d.center_id !== this.filterCenter) return false;
      if (this.filterStatus && d.status !== this.filterStatus) return false;
      if (this.searchQuery) {
        const itemsText = (d.items || []).map((i) => `${i.item_code} ${i.item_name}`).join(" ");
        const hay = `${d.doc_no} ${d.party_name || ""} ${d.center_name || ""} ${d.customer_ref || ""} ${d.notes || ""} ${itemsText}`.toLowerCase();
        if (!hay.includes(this.searchQuery)) return false;
      }
      return true;
    });

    container.innerHTML = `
      <!-- KPI Cards -->
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div class="kpi-card p-4 bg-white rounded-2xl border border-slate-200 shadow-sm">
          <div class="flex items-center justify-between">
            <span class="text-xs font-semibold text-slate-500">Total ${meta.type}s</span>
            <div class="w-8 h-8 rounded-lg flex items-center justify-center text-white" style="background-color: ${meta.color}">
              <i data-lucide="${meta.icon}" class="w-4 h-4"></i>
            </div>
          </div>
          <div class="text-2xl font-black text-slate-900 mt-2 font-mono">${typeDocs.length}</div>
          <p class="text-[11px] text-slate-400 mt-0.5">Recorded ${meta.type} documents</p>
        </div>

        <div class="kpi-card p-4 bg-white rounded-2xl border border-slate-200 shadow-sm">
          <div class="flex items-center justify-between">
            <span class="text-xs font-semibold text-slate-500">Approved / Completed</span>
            <div class="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <i data-lucide="check-circle-2" class="w-4 h-4"></i>
            </div>
          </div>
          <div class="text-2xl font-black text-emerald-600 mt-2 font-mono">${completedCount}</div>
          <p class="text-[11px] text-slate-400 mt-0.5">Processed transactions</p>
        </div>

        <div class="kpi-card p-4 bg-white rounded-2xl border border-slate-200 shadow-sm">
          <div class="flex items-center justify-between">
            <span class="text-xs font-semibold text-slate-500">Total Units</span>
            <div class="w-8 h-8 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center">
              <i data-lucide="package-check" class="w-4 h-4"></i>
            </div>
          </div>
          <div class="text-2xl font-black text-purple-600 mt-2 font-mono">${totalUnits.toLocaleString()}</div>
          <p class="text-[11px] text-slate-400 mt-0.5">Across all ${meta.type} line items</p>
        </div>

        <div class="kpi-card p-4 bg-white rounded-2xl border border-slate-200 shadow-sm">
          <div class="flex items-center justify-between">
            <span class="text-xs font-semibold text-slate-500">Latest ${meta.type} No</span>
            <div class="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
              <i data-lucide="hash" class="w-4 h-4"></i>
            </div>
          </div>
          <div class="text-sm font-bold text-slate-800 mt-3 truncate font-mono">${EximusUtils.escapeHTML(latestDocNo)}</div>
          <p class="text-[11px] text-slate-400 mt-0.5">Format: <span class="font-mono">${meta.formatHint}</span></p>
        </div>
      </div>

      <!-- Toolbar -->
      <div class="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
          <div class="relative flex-1">
            <i data-lucide="search" class="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"></i>
            <input id="procSearchInput" type="text" value="${EximusUtils.escapeHTML(this.searchQuery)}" oninput="EximusProcurement.onSearchChange(this.value)" placeholder="Search by ${meta.docNoLabel}, item code, item name, party..." class="form-input pl-9 pr-4 py-2 text-xs">
          </div>
          <select id="procCenterFilter" onchange="EximusProcurement.onCenterFilterChange(this.value)" class="form-select text-xs sm:w-52">
            <option value="">All Handling Centers</option>
            ${this.centers
              .map((c) => `<option value="${c.id}" ${this.filterCenter === c.id ? "selected" : ""}>${EximusUtils.escapeHTML(c.name)} (${EximusUtils.escapeHTML(c.ref_number || c.code)})</option>`)
              .join("")}
          </select>
          <select id="procStatusFilter" onchange="EximusProcurement.onStatusFilterChange(this.value)" class="form-select text-xs sm:w-40">
            <option value="">All Statuses</option>
            <option value="COMPLETED" ${this.filterStatus === "COMPLETED" ? "selected" : ""}>COMPLETED</option>
            <option value="APPROVED" ${this.filterStatus === "APPROVED" ? "selected" : ""}>APPROVED</option>
            <option value="PENDING" ${this.filterStatus === "PENDING" ? "selected" : ""}>PENDING</option>
            <option value="DRAFT" ${this.filterStatus === "DRAFT" ? "selected" : ""}>DRAFT</option>
          </select>
        </div>
        <div class="flex items-center gap-2 flex-wrap">
          <span class="text-xs font-mono font-semibold text-slate-500 bg-slate-100 px-2.5 py-1.5 rounded-lg">${filtered.length} Records</span>
          <button onclick="EximusProcurement.exportCurrentDocsExcel()" class="btn-secondary text-xs font-medium py-2 px-3">
            <i data-lucide="file-spreadsheet" class="w-4 h-4 text-emerald-600"></i>
            Export Excel
          </button>
          <button onclick="EximusProcurement.openCreateModal()" class="btn-primary text-xs font-semibold py-2 px-3.5 shadow-sm">
            <i data-lucide="plus-circle" class="w-4 h-4"></i>
            + New ${meta.type}
          </button>
        </div>
      </div>

      <!-- Ledger Table -->
      <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div class="overflow-x-auto">
          <table class="w-full text-left enterprise-table">
            <thead>
              <tr>
                <th>${EximusUtils.escapeHTML(meta.docNoLabel)}</th>
                <th>Date</th>
                <th>${EximusUtils.escapeHTML(meta.centerLabel)}</th>
                <th>${EximusUtils.escapeHTML(meta.partyLabel)}</th>
                <th>Item Code</th>
                <th>Item Details</th>
                <th class="text-right">Quantity</th>
                <th class="text-center">Status</th>
                <th class="text-center">Document</th>
              </tr>
            </thead>
            <tbody>
              ${
                filtered.length === 0
                  ? `
                <tr>
                  <td colspan="9" class="text-center py-12 text-slate-400">
                    <i data-lucide="${meta.icon}" class="w-10 h-10 mx-auto text-slate-300 mb-2"></i>
                    <p class="font-medium text-slate-600">No ${EximusUtils.escapeHTML(meta.title)} records yet</p>
                    <p class="text-xs text-slate-400 mt-1">Click "+ New ${meta.type}" to create a record with format <span class="font-mono font-semibold text-slate-600">${meta.formatHint}</span>.</p>
                  </td>
                </tr>
              `
                  : filtered.map((d) => this.renderDocRow(d)).join("")
              }
            </tbody>
          </table>
        </div>
      </div>
    `;

    if (window.lucide) lucide.createIcons();
  }

  renderDocRow(doc) {
    const items = doc.items || [];
    const primary = items[0] || {};
    const extraCount = items.length > 1 ? items.length - 1 : 0;
    const totalQty = items.reduce((s, it) => s + (Number(it.quantity) || 0), 0);

    const statusColors = {
      COMPLETED: "bg-emerald-50 text-emerald-700 border-emerald-200",
      APPROVED: "bg-blue-50 text-blue-700 border-blue-200",
      PENDING: "bg-amber-50 text-amber-700 border-amber-200",
      DRAFT: "bg-slate-100 text-slate-600 border-slate-200"
    };
    const stCls = statusColors[doc.status] || statusColors.COMPLETED;

    return `
      <tr class="hover:bg-slate-50 border-b border-slate-100 transition text-sm">
        <td class="py-3 px-4 font-mono font-bold text-blue-700 whitespace-nowrap">
          ${EximusUtils.escapeHTML(doc.doc_no)}
        </td>
        <td class="py-3 px-4 text-slate-600 whitespace-nowrap text-xs">
          ${EximusUtils.escapeHTML(doc.date || "-")}
        </td>
        <td class="py-3 px-4 whitespace-nowrap">
          <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-slate-100 text-slate-800 border border-slate-200">
            <i data-lucide="building-2" class="w-3.5 h-3.5 text-slate-500"></i>
            ${EximusUtils.escapeHTML(doc.center_name || "Union Place")}
          </span>
        </td>
        <td class="py-3 px-4 text-xs font-medium text-slate-800">
          <div>${EximusUtils.escapeHTML(doc.party_name || "-")}</div>
          ${doc.customer_ref ? `<div class="text-[11px] font-mono text-purple-600">CRN Ref: ${EximusUtils.escapeHTML(doc.customer_ref)}</div>` : ""}
        </td>
        <td class="py-3 px-4 whitespace-nowrap">
          <span class="font-mono text-xs font-semibold text-blue-600 bg-blue-50 px-2 py-0.5 rounded border border-blue-100">
            ${EximusUtils.escapeHTML(primary.item_code || "-")}
          </span>
          ${extraCount > 0 ? `<span class="ml-1 text-[10px] font-bold text-slate-500">+${extraCount}</span>` : ""}
        </td>
        <td class="py-3 px-4 font-medium text-slate-800">
          <div class="text-xs font-bold text-slate-900">${EximusUtils.escapeHTML(primary.item_name || "-")}</div>
          <div class="text-[11px] text-slate-400">${EximusUtils.escapeHTML(primary.category || "General")}${extraCount > 0 ? ` (+${extraCount} more items)` : ""}</div>
        </td>
        <td class="py-3 px-4 text-right font-bold text-slate-900 whitespace-nowrap">
          <span class="px-2 py-1 bg-slate-100 rounded text-slate-800 font-mono text-xs">${totalQty}</span>
          <span class="text-xs font-normal text-slate-500">${EximusUtils.escapeHTML(items.length > 1 ? "Units" : primary.unit || "Pcs")}</span>
        </td>
        <td class="py-3 px-4 text-center whitespace-nowrap">
          <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${stCls}">${EximusUtils.escapeHTML(doc.status || "COMPLETED")}</span>
        </td>
        <td class="py-3 px-4 text-center whitespace-nowrap">
          <button onclick="EximusProcurement.viewDocument('${doc.id}')" class="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-blue-600 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition">
            <i data-lucide="printer" class="w-3.5 h-3.5"></i>
            View / Print
          </button>
        </td>
      </tr>
    `;
  }

  onSearchChange(val) {
    this.searchQuery = String(val || "").trim().toLowerCase();
    this.renderActiveSection();
  }

  onCenterFilterChange(val) {
    this.filterCenter = val;
    this.renderActiveSection();
  }

  onStatusFilterChange(val) {
    this.filterStatus = val;
    this.renderActiveSection();
  }

  async openCreateModal() {
    const meta = this.getDocMeta(this.activeType);
    if (!meta) return;

    const form = document.getElementById("procurementDocForm");
    if (form) form.reset();

    const today = new Date().toISOString().slice(0, 10);
    document.getElementById("procFormDocType").value = meta.type;
    document.getElementById("procFormDate").value = today;

    document.getElementById("procModalTitle").textContent = `New ${meta.title}`;
    document.getElementById("procModalSubtitle").textContent = `Reference Format: ${meta.formatHint}`;
    document.getElementById("procFormPartyLabel").textContent = `${meta.partyLabel} *`;
    document.getElementById("procFormPartyName").placeholder = meta.partyPlaceholder;
    document.getElementById("procFormCenterLabel").textContent = `${meta.centerLabel} *`;

    // BOM 5-digit CRN field visibility
    const crnWrapper = document.getElementById("procFormCrnWrapper");
    const crnInput = document.getElementById("procFormCustomerRef5");
    if (crnWrapper && crnInput) {
      if (meta.type === "BOM") {
        crnWrapper.classList.remove("hidden");
        crnInput.required = true;
        crnInput.value = "00073";
      } else {
        crnWrapper.classList.add("hidden");
        crnInput.required = false;
        crnInput.value = "";
      }
    }

    // Populate Centers dropdown
    const centerSelect = document.getElementById("procFormCenterId");
    if (centerSelect) {
      centerSelect.innerHTML = this.centers
        .map((c) => `<option value="${c.id}">${EximusUtils.escapeHTML(c.name)} (${EximusUtils.escapeHTML(c.ref_number || c.code)})</option>`)
        .join("");
      const def = this.centers.find((c) => c.is_default) || this.centers[0];
      if (def) centerSelect.value = def.id;
    }

    // Stock Effect toggle visibility
    const stockBox = document.getElementById("procFormStockEffectBox");
    const stockCheck = document.getElementById("procFormApplyStock");
    const stockText = document.getElementById("procFormStockEffectLabel");
    if (stockBox && stockCheck && stockText) {
      if (meta.stockEffect === "NONE") {
        stockBox.classList.add("hidden");
        stockCheck.checked = false;
      } else {
        stockBox.classList.remove("hidden");
        stockCheck.checked = true;
        stockText.textContent = meta.stockEffectLabel;
      }
    }

    // Populate Item selector
    const itemSelect = document.getElementById("procFormLineItemSelect");
    if (itemSelect) {
      const sorted = [...this.masterItems].sort((a, b) => (a.item_name || "").localeCompare(b.item_name || ""));
      itemSelect.innerHTML = sorted
        .map((i) => `<option value="${i.id}">[${EximusUtils.escapeHTML(i.item_code || i.id)}] ${EximusUtils.escapeHTML(i.item_name)} (Total: ${i.quantity} ${i.unit || "Pcs"})</option>`)
        .join("");
    }

    this.modalLineItems = [];
    this.renderModalLineItems();
    await this.refreshPreviewRefNo();

    EximusUtils.openModal("procurementDocModal");
    if (window.lucide) lucide.createIcons();
  }

  async refreshPreviewRefNo() {
    const docType = document.getElementById("procFormDocType")?.value || this.activeType;
    const dateVal = document.getElementById("procFormDate")?.value || new Date().toISOString().slice(0, 10);
    const crn5 = document.getElementById("procFormCustomerRef5")?.value || "";
    const nextNo = await EximusStorage.generateProcurementRefNo(docType, dateVal, crn5);
    const refInput = document.getElementById("procFormDocNo");
    if (refInput) refInput.value = nextNo;
  }

  addLineItemToModal() {
    const itemSelect = document.getElementById("procFormLineItemSelect");
    const qtyInput = document.getElementById("procFormLineQty");
    if (!itemSelect || !qtyInput) return;

    const itemId = itemSelect.value;
    const qty = Number(qtyInput.value);
    if (!itemId || !qty || qty <= 0) {
      EximusUtils.showToast("Invalid Item", "Please select an item and enter a valid quantity.", "warning");
      return;
    }

    const master = this.masterItems.find((i) => i.id === itemId);
    if (!master) return;

    const existing = this.modalLineItems.find((li) => li.item_id === itemId);
    if (existing) {
      existing.quantity += qty;
    } else {
      this.modalLineItems.push({
        item_id: master.id,
        item_code: master.item_code || master.id,
        item_name: master.item_name,
        category: master.category || "General",
        unit: master.unit || "Pcs",
        quantity: qty
      });
    }

    qtyInput.value = 1;
    this.renderModalLineItems();
  }

  removeLineItemFromModal(idx) {
    this.modalLineItems.splice(idx, 1);
    this.renderModalLineItems();
  }

  renderModalLineItems() {
    const tbody = document.getElementById("procModalLineItemsBody");
    if (!tbody) return;

    if (!this.modalLineItems.length) {
      tbody.innerHTML = `<tr><td colspan="5" class="py-4 text-center text-slate-400 text-xs">No items added yet. Select an item above and click "+ Add Item" (or Save to include the currently selected item).</td></tr>`;
      return;
    }

    tbody.innerHTML = this.modalLineItems
      .map(
        (li, idx) => `
      <tr class="border-b border-slate-100 text-xs">
        <td class="py-2 px-2.5 font-mono font-semibold text-blue-600">${EximusUtils.escapeHTML(li.item_code)}</td>
        <td class="py-2 px-2.5 font-semibold text-slate-900">${EximusUtils.escapeHTML(li.item_name)}</td>
        <td class="py-2 px-2.5 text-slate-500">${EximusUtils.escapeHTML(li.category)}</td>
        <td class="py-2 px-2.5 text-right font-mono font-bold">${li.quantity} ${EximusUtils.escapeHTML(li.unit)}</td>
        <td class="py-2 px-2.5 text-center">
          <button type="button" onclick="EximusProcurement.removeLineItemFromModal(${idx})" class="text-rose-500 hover:text-rose-700 p-1">
            <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
          </button>
        </td>
      </tr>
    `
      )
      .join("");

    if (window.lucide) lucide.createIcons();
  }

  async handleSaveDoc(e) {
    e.preventDefault();

    // Auto-add currently selected line item if user didn't click "+ Add Item" yet
    if (this.modalLineItems.length === 0) {
      this.addLineItemToModal();
    }
    if (this.modalLineItems.length === 0) {
      EximusUtils.showToast("Items Required", "Please add at least one item to this document.", "warning");
      return;
    }

    const docType = document.getElementById("procFormDocType").value;
    const meta = this.getDocMeta(docType);
    const docNo = document.getElementById("procFormDocNo").value.trim();
    const date = document.getElementById("procFormDate").value || new Date().toISOString().slice(0, 10);
    const centerId = document.getElementById("procFormCenterId").value;
    const partyName = document.getElementById("procFormPartyName").value.trim();
    const customerRef5 = document.getElementById("procFormCustomerRef5")?.value.trim() || "";
    const authorizedBy = document.getElementById("procFormAuthorizedBy").value.trim() || "Mr. Anuruddha Jayawardhana";
    const status = document.getElementById("procFormStatus").value || "COMPLETED";
    const notes = document.getElementById("procFormNotes").value.trim();
    const applyStock = Boolean(document.getElementById("procFormApplyStock")?.checked);

    if (!docNo || !partyName) {
      EximusUtils.showToast("Validation Error", "Document No and Party/Project name are required.", "warning");
      return;
    }

    const centerObj = this.centers.find((c) => c.id === centerId);
    const centerName = centerObj ? centerObj.name : centerId;

    // Apply stock adjustments if enabled (GRN/GRT add, GDN deduct)
    if (applyStock && meta && meta.stockEffect !== "NONE") {
      for (const li of this.modalLineItems) {
        const master = await EximusStorage.getById("master_items", li.item_id);
        if (!master) continue;

        if (!master.warehouse_stock) {
          master.warehouse_stock = { [master.center_id || "CTR-HO-UP"]: Number(master.quantity) || 0 };
        }
        const curCenterQty = Number(master.warehouse_stock[centerId] || 0);

        if (meta.stockEffect === "DEDUCT") {
          if (curCenterQty < li.quantity) {
            EximusUtils.showToast(
              "Insufficient Center Stock",
              `${master.item_name} only has ${curCenterQty} ${master.unit} at ${centerName} (requested ${li.quantity}).`,
              "error"
            );
            return;
          }
          master.warehouse_stock[centerId] = curCenterQty - li.quantity;
        } else if (meta.stockEffect === "ADD") {
          master.warehouse_stock[centerId] = curCenterQty + li.quantity;
        }

        master.quantity = Object.values(master.warehouse_stock).reduce((a, b) => a + (Number(b) || 0), 0);
        master.status = master.quantity === 0 ? "OUT_OF_STOCK" : "AVAILABLE";
        await EximusStorage.put("master_items", master);

        await EximusStorage.add("stock_movements", {
          id: "MOV-" + Date.now() + Math.floor(Math.random() * 100),
          timestamp: new Date().toISOString(),
          item_id: master.id,
          item_name: master.item_name,
          center_id: centerId,
          center_name: centerName,
          type: docType,
          quantity_change: meta.stockEffect === "DEDUCT" ? -li.quantity : li.quantity,
          balance_after: master.quantity,
          performed_by: authorizedBy,
          reference_id: docNo,
          notes: `${meta.title} (${docNo}) at ${centerName} — ${partyName}`
        });
      }
    }

    const docRecord = {
      id: `${docType}-${Date.now()}`,
      doc_type: docType,
      doc_no: docNo,
      date,
      created_at: new Date().toISOString(),
      center_id: centerId,
      center_name: centerName,
      party_name: partyName,
      customer_ref: docType === "BOM" ? customerRef5.padStart(5, "0") : "",
      authorized_by: authorizedBy,
      status,
      notes,
      items: this.modalLineItems
    };

    await EximusStorage.put("procurement_docs", docRecord);
    EximusUtils.closeModal("procurementDocModal");
    EximusUtils.showToast(`${docType} Recorded`, `Created ${meta.title} ${docNo}.`, "success");
    await this.loadData();
    this.viewDocument(docRecord.id);
  }

  viewDocument(docId) {
    const doc = this.docs.find((d) => d.id === docId);
    if (!doc) return;

    const meta = this.getDocMeta(doc.doc_type);
    const container = document.getElementById("procurementPrintContent");
    if (!container) return;

    const items = doc.items || [];
    const totalQty = items.reduce((s, i) => s + (Number(i.quantity) || 0), 0);

    container.innerHTML = `
      <div class="border border-slate-300 rounded-xl p-6 bg-white text-slate-800 shadow-sm font-sans">
        <div class="flex items-center justify-between border-b-2 border-slate-900 pb-4 mb-5">
          <div class="flex items-center gap-3">
            <img src="assets/images/logo.svg" onerror="this.style.display='none'" alt="Eximius" class="h-11 w-auto object-contain">
            <div>
              <h1 class="text-lg font-black text-slate-900 tracking-tight">EXIMIUS POWER AND ENERGY</h1>
              <p class="text-xs text-slate-500 uppercase tracking-widest font-semibold">Procurement Management &bull; ${EximusUtils.escapeHTML(meta.title)}</p>
            </div>
          </div>
          <div class="text-right">
            <div class="inline-block px-3 py-1 bg-slate-900 text-white rounded font-mono font-bold text-sm">
              ${EximusUtils.escapeHTML(doc.doc_no)}
            </div>
            <div class="text-xs text-slate-500 mt-1">Date: <strong class="text-slate-800">${EximusUtils.escapeHTML(doc.date)}</strong></div>
            <div class="text-xs text-emerald-700 font-bold uppercase mt-0.5">Status: ${EximusUtils.escapeHTML(doc.status)}</div>
          </div>
        </div>

        <div class="grid grid-cols-2 gap-4 mb-5 text-xs">
          <div class="bg-slate-50 border border-slate-200 rounded-lg p-3">
            <div class="text-[10px] font-bold uppercase text-slate-500 mb-1">${EximusUtils.escapeHTML(meta.centerLabel)}</div>
            <div class="font-bold text-slate-900 text-sm">${EximusUtils.escapeHTML(doc.center_name || "-")}</div>
          </div>
          <div class="bg-slate-50 border border-slate-200 rounded-lg p-3">
            <div class="text-[10px] font-bold uppercase text-slate-500 mb-1">${EximusUtils.escapeHTML(meta.partyLabel)}</div>
            <div class="font-bold text-slate-900 text-sm">${EximusUtils.escapeHTML(doc.party_name || "-")}</div>
            ${doc.customer_ref ? `<div class="font-mono text-[11px] text-purple-700 mt-0.5">Customer Ref: ${EximusUtils.escapeHTML(doc.customer_ref)}</div>` : ""}
          </div>
        </div>

        <div class="mb-5 border border-slate-200 rounded-lg overflow-hidden">
          <table class="w-full text-xs text-left">
            <thead class="bg-slate-100 text-slate-700 font-bold border-b border-slate-200 uppercase text-[11px]">
              <tr>
                <th class="py-2.5 px-3">#</th>
                <th class="py-2.5 px-3">Item Code</th>
                <th class="py-2.5 px-3">Item Description</th>
                <th class="py-2.5 px-3">Category</th>
                <th class="py-2.5 px-3 text-right">Quantity</th>
                <th class="py-2.5 px-3">Unit</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${items
                .map(
                  (it, idx) => `
                <tr>
                  <td class="py-2.5 px-3 text-slate-500 font-mono">${String(idx + 1).padStart(2, "0")}</td>
                  <td class="py-2.5 px-3 font-mono font-bold text-blue-700">${EximusUtils.escapeHTML(it.item_code || "-")}</td>
                  <td class="py-2.5 px-3 font-semibold text-slate-900">${EximusUtils.escapeHTML(it.item_name)}</td>
                  <td class="py-2.5 px-3 text-slate-600">${EximusUtils.escapeHTML(it.category || "-")}</td>
                  <td class="py-2.5 px-3 text-right font-mono font-bold text-slate-900">${it.quantity}</td>
                  <td class="py-2.5 px-3 text-slate-600">${EximusUtils.escapeHTML(it.unit || "Pcs")}</td>
                </tr>
              `
                )
                .join("")}
            </tbody>
            <tfoot class="bg-slate-50 border-t border-slate-200 font-bold">
              <tr>
                <td colspan="4" class="py-2 px-3 text-right text-slate-600">Total Line Items: ${items.length}</td>
                <td class="py-2 px-3 text-right font-mono text-slate-900">${totalQty}</td>
                <td class="py-2 px-3 text-slate-500">Units</td>
              </tr>
            </tfoot>
          </table>
        </div>

        <div class="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs mb-6">
          <div><span class="text-slate-500">Authorized By:</span> <strong class="text-slate-800">${EximusUtils.escapeHTML(doc.authorized_by || "-")}</strong></div>
          <div class="mt-1"><span class="text-slate-500">Remarks / Notes:</span> <span class="text-slate-700 italic">${EximusUtils.escapeHTML(doc.notes || "Official EPE Procurement Management record.")}</span></div>
        </div>

        <div class="grid grid-cols-3 gap-6 pt-5 border-t-2 border-slate-200 text-center text-xs">
          <div>
            <div class="h-10 border-b border-dashed border-slate-400 mb-2"></div>
            <div class="font-bold text-slate-800">Prepared By</div>
          </div>
          <div>
            <div class="h-10 border-b border-dashed border-slate-400 mb-2"></div>
            <div class="font-bold text-slate-800">Authorized Signatory</div>
          </div>
          <div>
            <div class="h-10 border-b border-dashed border-slate-400 mb-2"></div>
            <div class="font-bold text-slate-800">Received / Verified</div>
          </div>
        </div>
      </div>
    `;

    EximusUtils.openModal("procurementPrintModal");
  }

  printCurrentDocument() {
    const content = document.getElementById("procurementPrintContent")?.innerHTML;
    if (!content) return;
    const win = window.open("", "_blank", "width=850,height=700");
    win.document.write(`<!DOCTYPE html><html><head><title>EPE Procurement Document</title><script src="https://cdn.tailwindcss.com"></script></head><body class="p-6 bg-white">${content}<script>window.onload=function(){setTimeout(function(){window.print();},300);};</script></body></html>`);
    win.document.close();
  }

  exportCurrentDocsExcel() {
    if (!window.XLSX) return;
    const meta = this.getDocMeta(this.activeType);
    const rows = [];
    this.docs
      .filter((d) => d.doc_type === this.activeType)
      .forEach((d) => {
        (d.items || []).forEach((it) => {
          rows.push({
            [meta.docNoLabel]: d.doc_no,
            Date: d.date,
            Center: d.center_name,
            [meta.partyLabel]: d.party_name,
            "Item Code": it.item_code,
            "Item Name": it.item_name,
            Category: it.category,
            Quantity: it.quantity,
            Unit: it.unit,
            Status: d.status,
            Notes: d.notes || ""
          });
        });
      });

    if (!rows.length) {
      EximusUtils.showToast("Export Notice", `No ${this.activeType} records to export.`, "warning");
      return;
    }

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, this.activeType);
    XLSX.writeFile(wb, `EPE_${this.activeType}_Register_${new Date().toISOString().slice(0, 10)}.xlsx`);
    EximusUtils.showToast("Export Successful", `Downloaded EPE_${this.activeType}_Register.xlsx`, "success");
  }
}

window.EximusProcurement = new ProcurementManager();
