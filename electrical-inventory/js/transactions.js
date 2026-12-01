// EXIMUS Electrical Inventory Management System
// transactions.js - Issued Items, Permanent & Returnable Items, and New Purchases Management

const EximusTransactions = {
  issuedItems: [],
  permanentItems: [],
  purchases: [],

  async init() {
    this.bindEvents();
    await this.loadAll();

    window.addEventListener("eximus:storage_changed", (e) => {
      const store = e.detail.storeName;
      if (
        store === "issued_items" ||
        store === "permanent_returnable" ||
        store === "new_purchases" ||
        store === "master_items" ||
        store === "all"
      ) {
        this.loadAll();
      }
    });
  },

  bindEvents() {
    // Issued items filter
    const issueSearch = document.getElementById("issuedSearchInput");
    if (issueSearch) {
      issueSearch.addEventListener(
        "input",
        EximusUtils.debounce(() => this.renderIssuedTable(), 200)
      );
    }

    const issueStatusFilter = document.getElementById("issuedStatusFilter");
    if (issueStatusFilter) {
      issueStatusFilter.addEventListener("change", () => this.renderIssuedTable());
    }

    const issueTargetFilter = document.getElementById("issuedTargetFilter");
    if (issueTargetFilter) {
      issueTargetFilter.addEventListener("change", () => this.renderIssuedTable());
    }

    // Temporary Issuance (GIN) filter
    const permSearch = document.getElementById("permSearchInput");
    if (permSearch) {
      permSearch.addEventListener(
        "input",
        EximusUtils.debounce(() => this.renderPermanentTable(), 200)
      );
    }

    const permTypeFilter = document.getElementById("permTypeFilter");
    if (permTypeFilter) {
      permTypeFilter.addEventListener("change", () => this.renderPermanentTable());
    }

    const permTargetFilter = document.getElementById("permTargetFilter");
    if (permTargetFilter) {
      permTargetFilter.addEventListener("change", () => this.renderPermanentTable());
    }

    // Purchases search & filter
    const purSearch = document.getElementById("purchaseSearchInput");
    if (purSearch) {
      purSearch.addEventListener(
        "input",
        EximusUtils.debounce(() => this.renderPurchasesTable(), 200)
      );
    }
  },

  async loadAll() {
    await this.loadIssuedItems();
    await this.loadPermanentItems();
    await this.loadPurchases();
    await this.populateItemSelectDropdowns();
  },

  // Populate master item selects in Issue & Purchase modals
  async populateItemSelectDropdowns() {
    const items = await EximusStorage.getAll("master_items");

    // Issue item select
    const issueSelect = document.getElementById("issueFormItemId");
    if (issueSelect) {
      issueSelect.innerHTML = `<option value="">Select Item to Issue...</option>` +
        items
          .filter((i) => Number(i.quantity) > 0)
          .map((i) => `<option value="${i.id}" data-qty="${i.quantity}" data-unit="${i.unit}">${EximusUtils.escapeHTML(i.item_name)} (${i.quantity} ${i.unit} available - ${i.location})</option>`)
          .join("");
    }

    // Temporary Issuance select
    const permSelect = document.getElementById("permFormItemId");
    if (permSelect) {
      permSelect.innerHTML = `<option value="">Select Item for Temporary Issuance...</option>` +
        items
          .filter((i) => Number(i.quantity) > 0)
          .map((i) => `<option value="${i.id}" data-qty="${i.quantity}" data-unit="${i.unit}">${EximusUtils.escapeHTML(i.item_name)} (${i.quantity} ${i.unit} available)</option>`)
          .join("");
    }

    // Purchase item select
    const purchaseSelect = document.getElementById("purchaseFormItemId");
    if (purchaseSelect) {
      purchaseSelect.innerHTML = `<option value="">Select Existing Master Item (or Leave Blank for New)...</option>` +
        items.map((i) => `<option value="${i.id}">${EximusUtils.escapeHTML(i.item_name)} (${i.item_code || i.id})</option>`).join("");
    }
  },

  // ==========================================
  // SECTION 1: GOODS ISSUE NOTE (GIN)
  // ==========================================

  async loadIssuedItems() {
    this.issuedItems = await EximusStorage.getAll("issued_items");
    this.renderGinMetrics();
    this.renderIssuedTable();
  },

  renderGinMetrics() {
    const sorted = [...this.issuedItems].sort(
      (a, b) => new Date(b.date_issued || 0) - new Date(a.date_issued || 0)
    );
    const activeCount = this.issuedItems.filter((i) => i.status !== "RETURNED").length;
    const totalUnits = this.issuedItems.reduce((sum, i) => sum + (Number(i.quantity) || 0), 0);
    const latestGin = sorted[0]?.gin_no || sorted[0]?.id || "-";

    const elTotal = document.getElementById("kpiTotalGin");
    const elActive = document.getElementById("kpiActiveGin");
    const elUnits = document.getElementById("kpiGinUnits");
    const elLatest = document.getElementById("kpiLatestGinNo");
    const badge = document.getElementById("navBadgeProc_GIN");

    if (elTotal) elTotal.textContent = this.issuedItems.length;
    if (elActive) elActive.textContent = activeCount;
    if (elUnits) elUnits.textContent = totalUnits.toLocaleString();
    if (elLatest) elLatest.textContent = latestGin;
    if (badge) badge.textContent = this.issuedItems.length;
  },

  renderIssuedTable() {
    const tbody = document.getElementById("issuedItemsTableBody");
    if (!tbody) return;

    const search = (document.getElementById("issuedSearchInput")?.value || "").toLowerCase();
    const status = document.getElementById("issuedStatusFilter")?.value || "";
    const targetType = document.getElementById("issuedTargetFilter")?.value || "";

    const filtered = this.issuedItems.filter((i) => {
      if (search) {
        const text = `${i.gin_no || ""} ${i.item_code || ""} ${i.item_name} ${i.issued_to} ${i.issue_target_name || ""} ${i.description || ""}`.toLowerCase();
        if (!text.includes(search)) return false;
      }
      if (status && i.status !== status) return false;
      if (targetType && (i.issue_target_type || "EMPLOYEE") !== targetType) return false;
      return true;
    });

    if (!filtered.length) {
      tbody.innerHTML = `<tr><td colspan="10" class="py-10 text-center text-slate-400">No Goods Issue Note (GIN) records match criteria.</td></tr>`;
      return;
    }

    tbody.innerHTML = filtered
      .map((item) => {
        const isPending = item.status !== "RETURNED";
        const returnedQty = item.returned_quantity || 0;
        const tType = (item.issue_target_type || "EMPLOYEE").toUpperCase();
        const isLocation = tType === "LOCATION";
        const targetBadge = isLocation
          ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200"><i data-lucide="map-pin" class="w-2.5 h-2.5"></i>Location</span>`
          : `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200"><i data-lucide="user" class="w-2.5 h-2.5"></i>Employee</span>`;

        return `
        <tr class="hover:bg-slate-50/70 border-b border-slate-100 transition-colors">
          <td class="py-3 px-3 font-mono font-bold text-xs text-blue-700 whitespace-nowrap">${EximusUtils.escapeHTML(item.gin_no || item.id)}</td>
          <td class="py-3 px-3 text-xs text-slate-500 whitespace-nowrap">${EximusUtils.formatDate(item.date_issued)}</td>
          <td class="py-3 px-4 text-xs text-slate-900">
            <div class="font-semibold">${EximusUtils.escapeHTML(item.issue_target_name || item.issued_to || "Unspecified")}</div>
            <div class="mt-0.5">${targetBadge}</div>
          </td>
          <td class="py-3 px-3 whitespace-nowrap">
            <span class="font-mono text-xs font-semibold text-blue-600 bg-blue-50 px-2 py-0.5 rounded border border-blue-100">${EximusUtils.escapeHTML(item.item_code || item.item_id || "-")}</span>
          </td>
          <td class="py-3 px-4">
            <span class="text-sm font-bold text-slate-900">${EximusUtils.escapeHTML(item.item_name)}</span>
            ${item.description ? `<p class="text-xs text-slate-400 truncate max-w-xs">${EximusUtils.escapeHTML(item.description)}</p>` : ""}
          </td>
          <td class="py-3 px-3 font-mono font-bold text-sm text-slate-800 text-center">${item.quantity}</td>
          <td class="py-3 px-3 text-xs text-slate-500 text-center">${EximusUtils.formatDate(item.returned_date || "Pending")}</td>
          <td class="py-3 px-3 font-mono text-xs font-semibold text-center ${returnedQty === item.quantity ? "text-emerald-600" : "text-amber-600"}">${returnedQty} / ${item.quantity}</td>
          <td class="py-3 px-3 text-center">${EximusUtils.getStatusBadge(item.status)}</td>
          <td class="py-3 px-3 text-right whitespace-nowrap">
            <div class="inline-flex items-center gap-1.5">
              ${
                isPending
                  ? `<button onclick="EximusTransactions.openReturnModal('${item.id}')" class="px-2.5 py-1 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm transition-colors">
                      Process Return
                    </button>`
                  : `<span class="text-xs text-emerald-600 font-medium inline-flex items-center gap-1 mr-1"><i data-lucide="check" class="w-3.5 h-3.5"></i> Returned</span>`
              }
              <button onclick="EximusTransactions.viewGinDocument('${item.id}')" class="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-blue-600 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition" title="View & Print GIN">
                <i data-lucide="printer" class="w-3.5 h-3.5"></i>
                GIN Note
              </button>
            </div>
          </td>
        </tr>
      `;
      })
      .join("");

    if (window.lucide) lucide.createIcons();
  },

  async refreshGinRefNo() {
    const dateVal = document.getElementById("issueFormDate")?.value || new Date().toISOString().slice(0, 10);
    const ginNo = await EximusStorage.generateProcurementRefNo("GIN", dateVal);
    const input = document.getElementById("issueFormGinNo");
    if (input) input.value = ginNo;
  },

  async _populateTargetLocationSelect(selectId) {
    const sel = document.getElementById(selectId);
    if (!sel) return;

    const [centers, bins] = await Promise.all([
      EximusStorage.getWarehouses(),
      EximusStorage.getAll("locations")
    ]);

    const centerOptions = centers
      .map((c) => {
        const hp = window.EPE_TAXONOMY ? window.EPE_TAXONOMY.getHandlingPointMeta(c.handling_point) : null;
        const label = `${c.name} (${hp ? hp.name : "Center"} • ${c.ref_number || c.code})`;
        return `<option value="${EximusUtils.escapeHTML(label)}">${EximusUtils.escapeHTML(label)}</option>`;
      })
      .join("");

    const binOptions = bins
      .map((b) => `<option value="${EximusUtils.escapeHTML(b.name)}">${EximusUtils.escapeHTML(b.name)}${b.sub_location ? ` (${EximusUtils.escapeHTML(b.sub_location)})` : ""}</option>`)
      .join("");

    sel.innerHTML =
      `<optgroup label="Stock Handling Centers (Physical / Virtual)">${centerOptions}</optgroup>` +
      `<optgroup label="Storage Bins &amp; Rooms">${binOptions}</optgroup>` +
      `<option value="__CUSTOM__">+ Enter Custom Site / Location...</option>`;
  },

  _toggleTargetType(ids) {
    const targetType = document.getElementById(ids.typeSel)?.value || "EMPLOYEE";
    const empWrap = document.getElementById(ids.empWrap);
    const locWrap = document.getElementById(ids.locWrap);
    const empInput = document.getElementById(ids.empInput);

    if (targetType === "LOCATION") {
      empWrap?.classList.add("hidden");
      locWrap?.classList.remove("hidden");
      if (empInput) empInput.required = false;
      this._toggleTargetCustomLocation(ids);
    } else {
      empWrap?.classList.remove("hidden");
      locWrap?.classList.add("hidden");
      if (empInput) empInput.required = true;
      const customInput = document.getElementById(ids.customInput);
      if (customInput) customInput.required = false;
    }
  },

  _toggleTargetCustomLocation(ids) {
    const sel = document.getElementById(ids.locSelect);
    const customWrap = document.getElementById(ids.customWrap);
    const customInput = document.getElementById(ids.customInput);
    if (!sel || !customWrap || !customInput) return;

    const isCustom = sel.value === "__CUSTOM__";
    customWrap.classList.toggle("hidden", !isCustom);
    customInput.required = isCustom && document.getElementById(ids.typeSel)?.value === "LOCATION";
  },

  onIssueTargetTypeChange() {
    this._toggleTargetType({
      typeSel: "issueFormTargetType",
      empWrap: "issueTargetEmployeeWrap",
      locWrap: "issueTargetLocationWrap",
      empInput: "issueFormIssuedTo",
      locSelect: "issueFormTargetLocation",
      customWrap: "issueFormCustomLocationWrap",
      customInput: "issueFormCustomLocation"
    });
  },

  onIssueTargetLocationChange() {
    this._toggleTargetCustomLocation({
      typeSel: "issueFormTargetType",
      locSelect: "issueFormTargetLocation",
      customWrap: "issueFormCustomLocationWrap",
      customInput: "issueFormCustomLocation"
    });
  },

  async populateIssueLocationOptions() {
    await this._populateTargetLocationSelect("issueFormTargetLocation");
  },

  // Open Issue Item / GIN Modal
  async openIssueModal(preselectedItemId = null) {
      const form = document.getElementById("issueItemForm");
      if (form) form.reset();

      await this.populateItemSelectDropdowns();
      await this.populateIssueLocationOptions();

      const dateInput = document.getElementById("issueFormDate");
      if (dateInput) dateInput.value = new Date().toISOString().slice(0, 10);

      const typeSel = document.getElementById("issueFormTargetType");
      if (typeSel) typeSel.value = "EMPLOYEE";
      this.onIssueTargetTypeChange();

      await this.refreshGinRefNo();

      if (preselectedItemId) {
        const select = document.getElementById("issueFormItemId");
        if (select) select.value = preselectedItemId;
      }

      EximusUtils.openModal("issueItemModal");
    },

  // Handle Issue Item / GIN submission
  async handleIssueItem(e) {
      e.preventDefault();

      const ginNo = document.getElementById("issueFormGinNo")?.value.trim();
      const itemId = document.getElementById("issueFormItemId").value;
      const targetType = document.getElementById("issueFormTargetType")?.value || "EMPLOYEE";
      const empName = document.getElementById("issueFormIssuedTo").value.trim();
      const locChoice = document.getElementById("issueFormTargetLocation")?.value || "";
      const customLoc = document.getElementById("issueFormCustomLocation")?.value.trim() || "";
      const issuedTo = targetType === "LOCATION" ? (locChoice === "__CUSTOM__" ? customLoc : locChoice) : empName;

      const qty = Number(document.getElementById("issueFormQuantity").value);
      const dateIssued = document.getElementById("issueFormDate").value || new Date().toISOString().slice(0, 10);
      const expectedReturn = document.getElementById("issueFormExpectedReturn").value;
      const desc = document.getElementById("issueFormDescription").value.trim();

      if (!itemId || !issuedTo || isNaN(qty) || qty <= 0) {
        EximusUtils.showToast("Validation Error", "Please select an item, issue target (Employee or Location), and valid quantity.", "warning");
        return;
      }

      const masterItem = await EximusStorage.getById("master_items", itemId);
      if (!masterItem) {
        EximusUtils.showToast("Error", "Item not found in master catalog.", "error");
        return;
      }

      if (qty > Number(masterItem.quantity)) {
        EximusUtils.showToast("Stock Insufficient", `Only ${masterItem.quantity} ${masterItem.unit} are currently available in stock.`, "error");
        return;
      }

      // Controlled stock deduction
      masterItem.quantity -= qty;
      const primaryCenter = masterItem.center_id || masterItem.warehouse_id || "CTR-HO-UP";
      if (!masterItem.warehouse_stock) masterItem.warehouse_stock = { [primaryCenter]: masterItem.quantity + qty };
      masterItem.warehouse_stock[primaryCenter] = Math.max(0, Number(masterItem.warehouse_stock[primaryCenter] || 0) - qty);
      if (masterItem.quantity === 0) masterItem.status = "OUT_OF_STOCK";
      await EximusStorage.put("master_items", masterItem);

      const finalGinNo = ginNo || (await EximusStorage.generateProcurementRefNo("GIN", dateIssued));
      const issueId = EximusUtils.generateId("GIN");
      const issueRecord = {
        id: issueId,
        gin_no: finalGinNo,
        date_issued: dateIssued,
        issue_target_type: targetType,
        issue_target_name: issuedTo,
        issued_to: issuedTo,
        item_id: masterItem.id,
        item_code: masterItem.item_code || masterItem.id,
        item_name: masterItem.item_name,
        unit: masterItem.unit || "Pcs",
        category: masterItem.category || "General",
        description: desc || `Issued to ${targetType === "LOCATION" ? "Location" : "Employee"}: ${issuedTo}`,
        quantity: qty,
        returned_date: expectedReturn || null,
        returned_quantity: 0,
        status: "ISSUED",
        type: "TEMPORARY"
      };

      await EximusStorage.put("issued_items", issueRecord);

      // Audit log
      await EximusStorage.add("stock_movements", {
        id: "MOV-" + Date.now(),
        timestamp: new Date().toISOString(),
        item_id: masterItem.id,
        item_name: masterItem.item_name,
        center_id: primaryCenter,
        center_name: masterItem.center_name || "Union Place",
        type: "ISSUE",
        quantity_change: -qty,
        balance_after: masterItem.quantity,
        performed_by: "Store Administrator",
        reference_id: finalGinNo,
        notes: `GIN (${finalGinNo}): Issued ${qty} ${masterItem.unit} to ${targetType === "LOCATION" ? "Location" : "Employee"} '${issuedTo}'. Expected return: ${expectedReturn || "Unspecified"}.`
      });

      EximusUtils.closeModal("issueItemModal");
      EximusUtils.showToast("GIN Issued", `Created ${finalGinNo} for ${qty} ${masterItem.unit} to ${issuedTo}.`, "success");
      await this.loadIssuedItems();
      this.viewGinDocument(issueRecord.id);
    },

  viewGinDocument(issueId) {
    const rec = this.issuedItems.find((i) => i.id === issueId);
    if (!rec) return;
    const container = document.getElementById("procurementPrintContent");
    if (!container) return;

    const tType = (rec.issue_target_type || "EMPLOYEE").toUpperCase();
    const targetLabel = tType === "LOCATION" ? "Issued To (Location / Center)" : "Issued To (Employee)";

    container.innerHTML = `
      <div class="border border-slate-300 rounded-xl p-6 bg-white text-slate-800 shadow-sm font-sans">
        <div class="flex items-center justify-between border-b-2 border-slate-900 pb-4 mb-5">
          <div class="flex items-center gap-3">
            <img src="assets/images/logo.svg" onerror="this.style.display='none'" alt="Eximius" class="h-11 w-auto object-contain">
            <div>
              <h1 class="text-lg font-black text-slate-900 tracking-tight">EXIMIUS POWER AND ENERGY</h1>
              <p class="text-xs text-slate-500 uppercase tracking-widest font-semibold">Procurement Management &bull; Goods Issue Note (GIN)</p>
            </div>
          </div>
          <div class="text-right">
            <div class="text-[10px] font-bold text-slate-400 uppercase">GIN No</div>
            <div class="inline-block px-3 py-1 bg-slate-900 text-white rounded font-mono font-bold text-sm">
              ${EximusUtils.escapeHTML(rec.gin_no || rec.id)}
            </div>
            <div class="text-xs text-slate-500 mt-1">Date: <strong class="text-slate-800">${EximusUtils.escapeHTML(rec.date_issued)}</strong></div>
            <div class="text-xs text-emerald-700 font-bold uppercase mt-0.5">Status: ${EximusUtils.escapeHTML(rec.status)}</div>
          </div>
        </div>

        <div class="grid grid-cols-2 gap-4 mb-5 text-xs">
          <div class="bg-slate-50 border border-slate-200 rounded-lg p-3">
            <div class="text-[10px] font-bold uppercase text-slate-500 mb-1">${targetLabel}</div>
            <div class="font-bold text-slate-900 text-sm">${EximusUtils.escapeHTML(rec.issue_target_name || rec.issued_to)}</div>
            <div class="text-[11px] text-slate-500 mt-0.5">Issue Mode: <strong>${tType === "LOCATION" ? "Location / Center" : "Employee"}</strong></div>
          </div>
          <div class="bg-slate-50 border border-slate-200 rounded-lg p-3">
            <div class="text-[10px] font-bold uppercase text-slate-500 mb-1">Return Tracking</div>
            <div class="text-slate-700">Expected / Return Date: <strong>${EximusUtils.escapeHTML(rec.returned_date || "Open")}</strong></div>
            <div class="text-slate-700 mt-0.5">Returned Qty: <strong>${rec.returned_quantity || 0} / ${rec.quantity}</strong></div>
          </div>
        </div>

        <div class="mb-5 border border-slate-200 rounded-lg overflow-hidden">
          <table class="w-full text-xs text-left">
            <thead class="bg-slate-100 text-slate-700 font-bold border-b border-slate-200 uppercase text-[11px]">
              <tr>
                <th class="py-2.5 px-3">#</th>
                <th class="py-2.5 px-3">Item Code</th>
                <th class="py-2.5 px-3">Item Description</th>
                <th class="py-2.5 px-3 text-right">Issued Qty</th>
                <th class="py-2.5 px-3">Unit</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td class="py-2.5 px-3 text-slate-500 font-mono">01</td>
                <td class="py-2.5 px-3 font-mono font-bold text-blue-700">${EximusUtils.escapeHTML(rec.item_code || rec.item_id || "-")}</td>
                <td class="py-2.5 px-3 font-semibold text-slate-900">${EximusUtils.escapeHTML(rec.item_name)}</td>
                <td class="py-2.5 px-3 text-right font-mono font-bold text-slate-900">${rec.quantity}</td>
                <td class="py-2.5 px-3 text-slate-600">${EximusUtils.escapeHTML(rec.unit || "Pcs")}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs mb-6">
          <span class="text-slate-500">Purpose / Remarks:</span>
          <span class="text-slate-700 italic ml-1">${EximusUtils.escapeHTML(rec.description || "Official Goods Issue Note.")}</span>
        </div>

        <div class="grid grid-cols-3 gap-6 pt-5 border-t-2 border-slate-200 text-center text-xs">
          <div><div class="h-10 border-b border-dashed border-slate-400 mb-2"></div><div class="font-bold text-slate-800">Issued By</div></div>
          <div><div class="h-10 border-b border-dashed border-slate-400 mb-2"></div><div class="font-bold text-slate-800">Authorized By</div></div>
          <div><div class="h-10 border-b border-dashed border-slate-400 mb-2"></div><div class="font-bold text-slate-800">Received By</div></div>
        </div>
      </div>
    `;

    EximusUtils.openModal("procurementPrintModal");
  },

  // Open Return Modal (supports both issued_items and permanent_returnable Temporary Issuance)
  async openReturnModal(issueId, storeName = "issued_items") {
      const issueRecord = await EximusStorage.getById(storeName, issueId);
      if (!issueRecord) return;

      document.getElementById("returnModalIssueId").value = issueRecord.id;
      const storeField = document.getElementById("returnModalStore");
      if (storeField) storeField.value = storeName;
      document.getElementById("returnModalItemName").textContent = issueRecord.item_name;
      document.getElementById("returnModalIssuedTo").textContent = issueRecord.issued_to;
      document.getElementById("returnModalIssuedQty").textContent = `${issueRecord.quantity} (Returned so far: ${issueRecord.returned_quantity || 0})`;

      const pendingQty = issueRecord.quantity - (issueRecord.returned_quantity || 0);
      document.getElementById("returnModalQuantity").value = pendingQty;
      document.getElementById("returnModalQuantity").max = pendingQty;

      document.getElementById("returnModalDate").value = new Date().toISOString().slice(0, 10);
      document.getElementById("returnModalCondition").value = "USABLE";
      document.getElementById("returnModalNotes").value = "";

      EximusUtils.openModal("returnItemModal");
    },

  // Handle Return submission
  async handleProcessReturn(e) {
      e.preventDefault();

      const issueId = document.getElementById("returnModalIssueId").value;
      const storeName = document.getElementById("returnModalStore")?.value || "issued_items";
      const returnQty = Number(document.getElementById("returnModalQuantity").value);
      const returnDate = document.getElementById("returnModalDate").value || new Date().toISOString().slice(0, 10);
      const returnCondition = document.getElementById("returnModalCondition").value;
      const notes = document.getElementById("returnModalNotes").value.trim();

      const issueRecord = await EximusStorage.getById(storeName, issueId);
      if (!issueRecord) return;

      const pendingQty = issueRecord.quantity - (issueRecord.returned_quantity || 0);
      if (isNaN(returnQty) || returnQty <= 0 || returnQty > pendingQty) {
        EximusUtils.showToast("Invalid Quantity", `Return quantity must be between 1 and ${pendingQty}.`, "warning");
        return;
      }

      // Update return record
      const newReturnedTotal = (issueRecord.returned_quantity || 0) + returnQty;
      issueRecord.returned_quantity = newReturnedTotal;
      issueRecord.returned_date = returnDate;

      if (newReturnedTotal >= issueRecord.quantity) {
        issueRecord.status = "RETURNED";
      } else {
        issueRecord.status = "PARTIALLY_RETURNED";
      }

      await EximusStorage.put(storeName, issueRecord);

      // Controlled stock replenishment in master table
      const masterItems = await EximusStorage.getAll("master_items");
      const master = masterItems.find((i) => i.id === issueRecord.item_id || i.item_name === issueRecord.item_name);

      if (master) {
        master.quantity += returnQty;
        const primaryCenter = master.center_id || master.warehouse_id || "CTR-HO-UP";
        if (!master.warehouse_stock) master.warehouse_stock = { [primaryCenter]: master.quantity - returnQty };
        master.warehouse_stock[primaryCenter] = Number(master.warehouse_stock[primaryCenter] || 0) + returnQty;
        if (master.status === "OUT_OF_STOCK" && master.quantity > 0) {
          master.status = "AVAILABLE";
        }
        if (returnCondition === "UNUSABLE") {
          master.condition = "UNUSABLE";
          master.status = "AWAITING REPAIR";
        }
        await EximusStorage.put("master_items", master);
      }

      // Audit log
      await EximusStorage.add("stock_movements", {
        id: "MOV-" + Date.now(),
        timestamp: new Date().toISOString(),
        item_id: issueRecord.item_id || "ISSUE_RETURN",
        item_name: issueRecord.item_name,
        center_id: master?.center_id || "CTR-HO-UP",
        center_name: master?.center_name || "Union Place",
        type: "RETURN",
        quantity_change: returnQty,
        balance_after: master ? master.quantity : returnQty,
        performed_by: "Store Administrator",
        reference_id: issueRecord.gin_no || issueRecord.id,
        notes: `Returned ${returnQty} units by ${issueRecord.issued_to}. Condition: ${returnCondition}. Notes: ${notes || "None"}`
      });

      EximusUtils.closeModal("returnItemModal");
      EximusUtils.showToast("Return Processed", `Successfully recorded return of ${returnQty} ${issueRecord.item_name}.`, "success");
      if (storeName === "permanent_returnable") {
        await this.loadPermanentItems();
      } else {
        await this.loadIssuedItems();
      }
    },

  // ==========================================
  // SECTION 2: TEMPORARY ISSUANCE (GIN • Returnable Loans)
  // ==========================================

  normalizeTempIssueType(rawType) {
    return rawType === "RETURNABLE_SHORT" ? "RETURNABLE_SHORT" : "RETURNABLE_LONG";
  },

  formatTempIssueTypeLabel(rawType) {
    return this.normalizeTempIssueType(rawType) === "RETURNABLE_SHORT"
      ? "RETURNABLE (Short-Term Loan)"
      : "RETURNABLE (Long-Term Loan)";
  },

  async loadPermanentItems() {
      this.permanentItems = await EximusStorage.getAll("permanent_returnable");
      this.renderTempMetrics();
      this.renderPermanentTable();
    },

  renderTempMetrics() {
    const sorted = [...this.permanentItems].sort(
      (a, b) => new Date(b.date_issued || 0) - new Date(a.date_issued || 0)
    );
    const longCount = this.permanentItems.filter((i) => this.normalizeTempIssueType(i.issue_type) === "RETURNABLE_LONG").length;
    const shortCount = this.permanentItems.filter((i) => this.normalizeTempIssueType(i.issue_type) === "RETURNABLE_SHORT").length;
    const latestGin = sorted[0]?.gin_no || sorted[0]?.id || "-";

    const elTotal = document.getElementById("kpiTempTotal");
    const elLong = document.getElementById("kpiTempLong");
    const elShort = document.getElementById("kpiTempShort");
    const elLatest = document.getElementById("kpiTempLatestGin");
    const badge = document.getElementById("navBadgeProc_TEMP");

    if (elTotal) elTotal.textContent = this.permanentItems.length;
    if (elLong) elLong.textContent = longCount;
    if (elShort) elShort.textContent = shortCount;
    if (elLatest) elLatest.textContent = latestGin;
    if (badge) badge.textContent = this.permanentItems.length;
  },

    renderPermanentTable() {
      const tbody = document.getElementById("permanentItemsTableBody");
      if (!tbody) return;

      const search = (document.getElementById("permSearchInput")?.value || "").toLowerCase();
      const typeFilter = document.getElementById("permTypeFilter")?.value || "";
      const targetFilter = document.getElementById("permTargetFilter")?.value || "";

      const filtered = this.permanentItems.filter((i) => {
        const normType = this.normalizeTempIssueType(i.issue_type);
        const targetType = (i.issue_target_type || "EMPLOYEE").toUpperCase();
        if (search) {
          const text = `${i.gin_no || ""} ${i.item_code || ""} ${i.item_name} ${i.issued_to} ${i.term_period || ""} ${i.description || ""}`.toLowerCase();
          if (!text.includes(search)) return false;
        }
        if (typeFilter && normType !== typeFilter) return false;
        if (targetFilter && targetType !== targetFilter) return false;
        return true;
      });

      if (!filtered.length) {
        tbody.innerHTML = `<tr><td colspan="10" class="py-10 text-center text-slate-400">No temporary issuance (GIN) records found.</td></tr>`;
        return;
      }

      tbody.innerHTML = filtered
        .map((item) => {
          const normType = this.normalizeTempIssueType(item.issue_type);
          const isShort = normType === "RETURNABLE_SHORT";
          const typeLabel = this.formatTempIssueTypeLabel(normType);
          const targetType = (item.issue_target_type || "EMPLOYEE").toUpperCase();
          const isLocation = targetType === "LOCATION";
          const targetBadge = isLocation
            ? `<span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">LOCATION</span>`
            : `<span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-bold">EMPLOYEE</span>`;
          const ginRef = item.gin_no || item.id;
          const isReturned = item.status === "RETURNED" || ((item.returned_quantity || 0) >= item.quantity);

          return `
        <tr class="hover:bg-slate-50/70 border-b border-slate-100 transition-colors">
          <td class="py-3 px-3">
            <button onclick="EximusTransactions.viewTempIssuanceDocument('${item.id}')" class="font-mono font-bold text-xs text-blue-700 hover:underline">${EximusUtils.escapeHTML(ginRef)}</button>
          </td>
          <td class="py-3 px-3 text-xs text-slate-500">${EximusUtils.formatDate(item.date_issued)}</td>
          <td class="py-3 px-4">
            <div class="flex items-center gap-1.5 flex-wrap">
              ${targetBadge}
              <span class="font-semibold text-xs text-slate-900">${EximusUtils.escapeHTML(item.issue_target_name || item.issued_to)}</span>
            </div>
          </td>
          <td class="py-3 px-3 font-mono text-xs font-semibold text-slate-700">${EximusUtils.escapeHTML(item.item_code || item.item_id || "-")}</td>
          <td class="py-3 px-4">
            <span class="text-sm font-bold text-slate-900">${EximusUtils.escapeHTML(item.item_name)}</span>
            ${item.remarks ? `<p class="text-xs text-slate-400 truncate max-w-xs">${EximusUtils.escapeHTML(item.remarks)}</p>` : ""}
          </td>
          <td class="py-3 px-3 font-mono font-bold text-sm text-slate-800 text-center">${item.quantity}</td>
          <td class="py-3 px-3 text-center">
            <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${isShort ? "bg-sky-50 text-sky-700 border border-sky-200" : "bg-indigo-50 text-indigo-700 border border-indigo-200"}">
              <i data-lucide="${isShort ? "timer" : "calendar-range"}" class="w-3 h-3"></i>
              ${typeLabel}
            </span>
          </td>
          <td class="py-3 px-3 text-center">
            <span class="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 font-mono text-xs font-bold">
              ${EximusUtils.escapeHTML(item.term_period || "3 Months")}
            </span>
          </td>
          <td class="py-3 px-3 text-xs text-center">
            ${isReturned
              ? `<span class="inline-flex items-center px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">Returned ${item.returned_date ? EximusUtils.formatDate(item.returned_date) : ""}</span>`
              : `<span class="inline-flex items-center px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 font-semibold">Active Loan</span>`}
          </td>
          <td class="py-3 px-3 text-right">
            <div class="flex items-center justify-end gap-1.5">
              ${!isReturned ? `<button onclick="EximusTransactions.openReturnModal('${item.id}', 'permanent_returnable')" class="px-2.5 py-1 text-xs font-semibold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 rounded-lg border border-emerald-200 transition">Return</button>` : ""}
              <button onclick="EximusTransactions.viewTempIssuanceDocument('${item.id}')" class="p-1.5 text-slate-500 hover:text-blue-700 hover:bg-blue-50 rounded-lg transition" title="View / Print Temporary Issuance GIN">
                <i data-lucide="printer" class="w-3.5 h-3.5"></i>
              </button>
            </div>
          </td>
        </tr>
      `;
        })
        .join("");

      if (window.lucide) lucide.createIcons();
    },

  async refreshTempGinRefNo() {
    const dateVal = document.getElementById("permFormDate")?.value || new Date().toISOString().slice(0, 10);
    const ginNo = await EximusStorage.generateProcurementRefNo("GIN", dateVal);
    const input = document.getElementById("permFormGinNo");
    if (input) input.value = ginNo;
  },

  onPermTargetTypeChange() {
    this._toggleTargetType({
      typeSel: "permFormTargetType",
      empWrap: "permTargetEmployeeWrap",
      locWrap: "permTargetLocationWrap",
      empInput: "permFormRecipient",
      locSelect: "permFormTargetLocation",
      customWrap: "permFormCustomLocationWrap",
      customInput: "permFormCustomLocation"
    });
  },

  onPermTargetLocationChange() {
    this._toggleTargetCustomLocation({
      typeSel: "permFormTargetType",
      locSelect: "permFormTargetLocation",
      customWrap: "permFormCustomLocationWrap",
      customInput: "permFormCustomLocation"
    });
  },

  onPermTypeChange() {
    const issueType = document.getElementById("permFormIssueType")?.value || "RETURNABLE_LONG";
    const termInput = document.getElementById("permFormTermPeriod");
    if (!termInput) return;
    const current = termInput.value.trim();
    if (!current || current === "6 Months" || current === "14 Days") {
      termInput.value = issueType === "RETURNABLE_SHORT" ? "14 Days" : "6 Months";
    }
  },

    // Open Temporary Issuance (GIN) Modal
  async openPermanentIssueModal() {
        const form = document.getElementById("permIssueForm");
        if (form) form.reset();

        await this.populateItemSelectDropdowns();
        await this._populateTargetLocationSelect("permFormTargetLocation");

        const dateInput = document.getElementById("permFormDate");
        if (dateInput) dateInput.value = new Date().toISOString().slice(0, 10);

        const targetSel = document.getElementById("permFormTargetType");
        if (targetSel) targetSel.value = "EMPLOYEE";
        this.onPermTargetTypeChange();

        const typeSel = document.getElementById("permFormIssueType");
        if (typeSel) typeSel.value = "RETURNABLE_LONG";
        const termInput = document.getElementById("permFormTermPeriod");
        if (termInput) termInput.value = "6 Months";

        await this.refreshTempGinRefNo();

        EximusUtils.openModal("permanentIssueModal");
      },

  // Handle Temporary Issuance (GIN)
  async handlePermanentIssue(e) {
        e.preventDefault();

        const ginNo = document.getElementById("permFormGinNo")?.value.trim();
        const itemId = document.getElementById("permFormItemId").value;
        const targetType = document.getElementById("permFormTargetType")?.value || "EMPLOYEE";
        const empName = document.getElementById("permFormRecipient").value.trim();
        const locChoice = document.getElementById("permFormTargetLocation")?.value || "";
        const customLoc = document.getElementById("permFormCustomLocation")?.value.trim() || "";
        const recipient = targetType === "LOCATION" ? (locChoice === "__CUSTOM__" ? customLoc : locChoice) : empName;

        const qty = Number(document.getElementById("permFormQuantity").value);
        const dateIssued = document.getElementById("permFormDate").value || new Date().toISOString().slice(0, 10);
        const issueType = this.normalizeTempIssueType(document.getElementById("permFormIssueType").value);
        const termPeriod = document.getElementById("permFormTermPeriod")?.value.trim() || "";
        const notes = document.getElementById("permFormNotes").value.trim();

        if (!itemId || !recipient || isNaN(qty) || qty <= 0 || !termPeriod) {
          EximusUtils.showToast("Validation Error", "Please choose an item, recipient/location, quantity, and term period.", "warning");
          return;
        }

        const masterItem = await EximusStorage.getById("master_items", itemId);
        if (!masterItem) return;

        if (qty > masterItem.quantity) {
          EximusUtils.showToast("Stock Insufficient", `Only ${masterItem.quantity} units in stock.`, "error");
          return;
        }

        masterItem.quantity -= qty;
        const primaryCenter = masterItem.center_id || masterItem.warehouse_id || "CTR-HO-UP";
        if (!masterItem.warehouse_stock) masterItem.warehouse_stock = { [primaryCenter]: masterItem.quantity + qty };
        masterItem.warehouse_stock[primaryCenter] = Math.max(0, Number(masterItem.warehouse_stock[primaryCenter] || 0) - qty);
        if (masterItem.quantity === 0) masterItem.status = "OUT_OF_STOCK";
        await EximusStorage.put("master_items", masterItem);

        const finalGinNo = ginNo || (await EximusStorage.generateProcurementRefNo("GIN", dateIssued));
        const typeLabel = this.formatTempIssueTypeLabel(issueType);
        const prId = EximusUtils.generateId("TMP");
        const prRecord = {
          id: prId,
          gin_no: finalGinNo,
          date_issued: dateIssued,
          issue_target_type: targetType,
          issue_target_name: recipient,
          issued_to: recipient,
          item_id: masterItem.id,
          item_code: masterItem.item_code || masterItem.id,
          item_name: masterItem.item_name,
          unit: masterItem.unit || "Pcs",
          description: typeLabel,
          issue_type: issueType,
          term_period: termPeriod,
          quantity: qty,
          returned_quantity: 0,
          returned_date: null,
          status: "PENDING",
          remarks: notes || `${typeLabel} (${termPeriod}) to ${recipient}`
        };

        await EximusStorage.put("permanent_returnable", prRecord);

        // Audit trail
        await EximusStorage.add("stock_movements", {
          id: "MOV-" + Date.now(),
          timestamp: new Date().toISOString(),
          item_id: masterItem.id,
          item_name: masterItem.item_name,
          center_id: primaryCenter,
          center_name: masterItem.center_name || "Union Place",
          type: "TEMPORARY_ISSUE",
          quantity_change: -qty,
          balance_after: masterItem.quantity,
          performed_by: "Administrator",
          reference_id: finalGinNo,
          notes: `Temporary Issuance GIN (${finalGinNo}): ${qty} ${masterItem.unit} to ${targetType === "LOCATION" ? "Location" : "Employee"} '${recipient}' • ${typeLabel} • Term: ${termPeriod}.`
        });

        EximusUtils.closeModal("permanentIssueModal");
        EximusUtils.showToast("Temporary Issuance Created", `Issued ${finalGinNo} (${typeLabel} • ${termPeriod}) to ${recipient}.`, "success");
        await this.loadPermanentItems();
        this.viewTempIssuanceDocument(prRecord.id);
      },

  viewTempIssuanceDocument(prId) {
    const rec = this.permanentItems.find((i) => i.id === prId);
    if (!rec) return;
    const container = document.getElementById("procurementPrintContent");
    if (!container) return;

    const tType = (rec.issue_target_type || "EMPLOYEE").toUpperCase();
    const targetLabel = tType === "LOCATION" ? "Assigned To (Location / Center)" : "Assigned To (Employee)";
    const typeLabel = this.formatTempIssueTypeLabel(rec.issue_type);
    const isReturned = rec.status === "RETURNED" || ((rec.returned_quantity || 0) >= rec.quantity);

    container.innerHTML = `
      <div class="border border-slate-300 rounded-xl p-6 bg-white text-slate-800 shadow-sm font-sans">
        <div class="flex items-center justify-between border-b-2 border-slate-900 pb-4 mb-5">
          <div class="flex items-center gap-3">
            <img src="assets/images/logo.svg" onerror="this.style.display='none'" alt="Eximius" class="h-11 w-auto object-contain">
            <div>
              <h1 class="text-lg font-black text-slate-900 tracking-tight">EXIMIUS POWER AND ENERGY</h1>
              <p class="text-xs text-slate-500 uppercase tracking-widest font-semibold">Procurement Management &bull; Temporary Issuance (GIN)</p>
            </div>
          </div>
          <div class="text-right">
            <div class="text-[10px] font-bold text-slate-400 uppercase">GIN No</div>
            <div class="inline-block px-3 py-1 bg-slate-900 text-white rounded font-mono font-bold text-sm">
              ${EximusUtils.escapeHTML(rec.gin_no || rec.id)}
            </div>
            <div class="text-xs text-slate-500 mt-1">Date: <strong class="text-slate-800">${EximusUtils.escapeHTML(rec.date_issued)}</strong></div>
            <div class="text-xs ${isReturned ? "text-emerald-700" : "text-amber-700"} font-bold uppercase mt-0.5">${isReturned ? "RETURNED" : "ACTIVE LOAN"}</div>
          </div>
        </div>

        <div class="grid grid-cols-2 gap-4 mb-5 text-xs">
          <div class="bg-slate-50 border border-slate-200 rounded-lg p-3">
            <div class="text-[10px] font-bold uppercase text-slate-500 mb-1">${targetLabel}</div>
            <div class="font-bold text-slate-900 text-sm">${EximusUtils.escapeHTML(rec.issue_target_name || rec.issued_to)}</div>
            <div class="text-[11px] text-slate-500 mt-0.5">Issue Mode: <strong>${tType === "LOCATION" ? "Location / Center" : "Employee"}</strong></div>
          </div>
          <div class="bg-slate-50 border border-slate-200 rounded-lg p-3">
            <div class="text-[10px] font-bold uppercase text-slate-500 mb-1">Loan Classification &amp; Term</div>
            <div class="text-slate-800 font-bold">${EximusUtils.escapeHTML(typeLabel)}</div>
            <div class="text-slate-700 mt-0.5">Term Period: <strong class="font-mono text-amber-800">${EximusUtils.escapeHTML(rec.term_period || "3 Months")}</strong></div>
          </div>
        </div>

        <div class="mb-5 border border-slate-200 rounded-lg overflow-hidden">
          <table class="w-full text-xs text-left">
            <thead class="bg-slate-100 text-slate-700 font-bold border-b border-slate-200 uppercase text-[11px]">
              <tr>
                <th class="py-2.5 px-3">#</th>
                <th class="py-2.5 px-3">Item Code</th>
                <th class="py-2.5 px-3">Item Description</th>
                <th class="py-2.5 px-3">Term Period</th>
                <th class="py-2.5 px-3 text-right">Qty</th>
                <th class="py-2.5 px-3">Unit</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td class="py-2.5 px-3 text-slate-500 font-mono">01</td>
                <td class="py-2.5 px-3 font-mono font-bold text-blue-700">${EximusUtils.escapeHTML(rec.item_code || rec.item_id || "-")}</td>
                <td class="py-2.5 px-3 font-semibold text-slate-900">${EximusUtils.escapeHTML(rec.item_name)}</td>
                <td class="py-2.5 px-3 font-mono font-bold text-amber-800">${EximusUtils.escapeHTML(rec.term_period || "3 Months")}</td>
                <td class="py-2.5 px-3 text-right font-mono font-bold text-slate-900">${rec.quantity}</td>
                <td class="py-2.5 px-3 text-slate-600">${EximusUtils.escapeHTML(rec.unit || "Pcs")}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs mb-6">
          <span class="text-slate-500">Remarks:</span>
          <span class="text-slate-700 italic ml-1">${EximusUtils.escapeHTML(rec.remarks || "Official Temporary Issuance Note (GIN).")}</span>
        </div>

        <div class="grid grid-cols-3 gap-6 pt-5 border-t-2 border-slate-200 text-center text-xs">
          <div><div class="h-10 border-b border-dashed border-slate-400 mb-2"></div><div class="font-bold text-slate-800">Issued By</div></div>
          <div><div class="h-10 border-b border-dashed border-slate-400 mb-2"></div><div class="font-bold text-slate-800">Authorized By</div></div>
          <div><div class="h-10 border-b border-dashed border-slate-400 mb-2"></div><div class="font-bold text-slate-800">Received By (Returnable)</div></div>
        </div>
      </div>
    `;

    EximusUtils.openModal("procurementPrintModal");
  },

  // ==========================================
  // SECTION 3: NEW PURCHASES (Worksheet 05)
  // ==========================================

  async loadPurchases() {
        this.purchases = await EximusStorage.getAll("new_purchases");
        this.renderPurchasesTable();
        this.renderPurchaseStats();
      },

      renderPurchasesTable() {
        const tbody = document.getElementById("purchasesTableBody");
        if (!tbody) return;

        const search = (document.getElementById("purchaseSearchInput")?.value || "").toLowerCase();

        const filtered = this.purchases.filter((p) => {
          if (search) {
            const text = `${p.item_name} ${p.supplier || ""} ${p.description || ""}`.toLowerCase();
            if (!text.includes(search)) return false;
          }
          return true;
        });

        if (!filtered.length) {
          tbody.innerHTML = `<tr><td colspan="7" class="py-10 text-center text-slate-400">No purchase records recorded yet.</td></tr>`;
          return;
        }

        tbody.innerHTML = filtered
          .map(
            (pur) => `
      <tr class="hover:bg-slate-50/70 border-b border-slate-100 transition-colors">
        <td class="py-3 px-3 text-xs text-slate-500">${EximusUtils.formatDate(pur.purchase_date)}</td>
        <td class="py-3 px-4">
          <span class="text-sm font-bold text-slate-900">${EximusUtils.escapeHTML(pur.item_name)}</span>
          ${pur.description ? `<p class="text-xs text-slate-400 truncate max-w-xs">${EximusUtils.escapeHTML(pur.description)}</p>` : ""}
        </td>
        <td class="py-3 px-3 font-mono font-bold text-sm text-slate-800 text-center">${pur.quantity} <span class="text-xs font-normal text-slate-500">${pur.unit || "Pcs"}</span></td>
        <td class="py-3 px-3 text-xs text-slate-700">${EximusUtils.escapeHTML(pur.supplier || "Vendor Purchase")}</td>
        <td class="py-3 px-3 text-xs text-slate-600">${EximusUtils.escapeHTML(pur.stored_location || "Store Room")}</td>
        <td class="py-3 px-3 text-right font-mono text-xs font-semibold text-slate-900">${EximusUtils.formatCurrency(pur.total_amount || 0)}</td>
        <td class="py-3 px-3 text-center">
          <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <i data-lucide="check" class="w-3 h-3 text-emerald-600"></i> Stocked
          </span>
        </td>
      </tr>
    `
          )
          .join("");

        if (window.lucide) lucide.createIcons();
      },

      renderPurchaseStats() {
        const totalSpend = this.purchases.reduce((sum, p) => sum + (Number(p.total_amount) || 0), 0);
        const totalItems = this.purchases.reduce((sum, p) => sum + (Number(p.quantity) || 0), 0);

        const spendEl = document.getElementById("purchaseTotalSpend");
        if (spendEl) spendEl.textContent = EximusUtils.formatCurrency(totalSpend);

        const countEl = document.getElementById("purchaseTotalItemsCount");
        if (countEl) countEl.textContent = `${totalItems} units in ${this.purchases.length} purchase batches`;
      },

      // Open Add Purchase Modal
  async openPurchaseModal() {
          const form = document.getElementById("newPurchaseForm");
          if (form) form.reset();

          await this.populateItemSelectDropdowns();

          const dateInput = document.getElementById("purchaseFormDate");
          if (dateInput) dateInput.value = new Date().toISOString().slice(0, 10);

          EximusUtils.openModal("newPurchaseModal");
        },

  // Handle Save Purchase
  async handleSavePurchase(e) {
          e.preventDefault();

          const itemId = document.getElementById("purchaseFormItemId").value;
          const itemNameCustom = document.getElementById("purchaseFormCustomName").value.trim();
          const date = document.getElementById("purchaseFormDate").value || new Date().toISOString().slice(0, 10);
          const qty = Number(document.getElementById("purchaseFormQuantity").value);
          const unitPrice = Number(document.getElementById("purchaseFormUnitPrice").value) || 0;
          const supplier = document.getElementById("purchaseFormSupplier").value.trim();
          const location = document.getElementById("purchaseFormLocation").value.trim();
          const desc = document.getElementById("purchaseFormDescription").value.trim();

          let finalItemName = "";
          let finalMasterId = itemId;
          let unit = "Pcs";

          if (itemId) {
            const master = await EximusStorage.getById("master_items", itemId);
            if (master) {
              finalItemName = master.item_name;
              unit = master.unit;
            }
          } else {
            finalItemName = itemNameCustom;
          }

          if (!finalItemName || isNaN(qty) || qty <= 0) {
            EximusUtils.showToast("Validation Error", "Please provide a valid item name and purchase quantity.", "warning");
            return;
          }

          const totalAmount = unitPrice * qty;
          const purId = EximusUtils.generateId("PUR");

          const purchaseObj = {
            id: purId,
            purchase_date: date,
            item_id: finalMasterId || "NEW",
            item_name: finalItemName,
            description: desc || "Procurement of inventory stock",
            quantity: qty,
            unit,
            supplier: supplier || "Direct Purchase",
            unit_price: unitPrice,
            total_amount: totalAmount,
            stored_location: location || "Office Electrical Storage",
            status: "COMPLETED"
          };

          await EximusStorage.put("new_purchases", purchaseObj);

          // Controlled stock addition into Master Items
          let masterItem = null;
          if (finalMasterId) {
            masterItem = await EximusStorage.getById("master_items", finalMasterId);
          } else {
            // Find matching item by name
            const allItems = await EximusStorage.getAll("master_items");
            masterItem = allItems.find((i) => i.item_name.toLowerCase() === finalItemName.toLowerCase());
          }

          if (masterItem) {
            masterItem.quantity += qty;
            const primaryCenter = masterItem.center_id || masterItem.warehouse_id || "CTR-HO-UP";
            if (!masterItem.warehouse_stock) masterItem.warehouse_stock = { [primaryCenter]: masterItem.quantity - qty };
            masterItem.warehouse_stock[primaryCenter] = Number(masterItem.warehouse_stock[primaryCenter] || 0) + qty;
            if (masterItem.status === "OUT_OF_STOCK") masterItem.status = "AVAILABLE";
            await EximusStorage.put("master_items", masterItem);
          } else {
            // Create new master item
            const newItemId = EximusUtils.generateId("EPE");
            masterItem = {
              id: newItemId,
              major_category: "OFFICE_ENGINEERING",
              category: "Engineering Materials",
              handling_point: "HEAD_OFFICE",
              center_id: "CTR-HO-UP",
              center_name: "Union Place",
              warehouse_id: "CTR-HO-UP",
              warehouse_stock: { "CTR-HO-UP": qty },
              item_code: "EPE-" + Math.floor(100 + Math.random() * 900),
              item_name: finalItemName,
              description: desc || "New purchased item",
              brand_name: "",
              model: "",
              item_specs: "-",
              location: location || "General Store",
              unit,
              quantity: qty,
              condition: "NEW",
              status: "AVAILABLE",
              min_threshold: 3,
              remarks: `Purchased on ${date}`,
              date_added: date
            };
            await EximusStorage.put("master_items", masterItem);
          }

          // Audit trail
          await EximusStorage.add("stock_movements", {
            id: "MOV-" + Date.now(),
            timestamp: new Date().toISOString(),
            item_id: masterItem.id,
            item_name: masterItem.item_name,
            center_id: masterItem.center_id || "CTR-HO-UP",
            center_name: masterItem.center_name || "Union Place",
            type: "PURCHASE",
            quantity_change: qty,
            balance_after: masterItem.quantity,
            performed_by: "Purchasing Officer",
            reference_id: purId,
            notes: `New purchase of ${qty} ${unit} from ${supplier || "Vendor"}. Total amount: ${EximusUtils.formatCurrency(totalAmount)}.`
          });

          EximusUtils.closeModal("newPurchaseModal");
          EximusUtils.showToast("Purchase Recorded", `Added ${qty} ${unit} of ${finalItemName} to inventory stock.`, "success");
          await this.loadPurchases();
        }
      };

      window.EximusTransactions = EximusTransactions;


