// EXIMUS POWER AND ENERGY — EPE-INVENTORY [SETTINGS & MASTER LISTS]
// settings.js - Manage Major Parts, Sub-Categories, Handling Points, Centers, Storage Bins, Conditions & Statuses

class SettingsManager {
  constructor() {
    this.activeTab = "major_parts";
    this.tabs = [
      { id: "major_parts", label: "Major Parts", icon: "layers" },
      { id: "categories", label: "Sub-Categories", icon: "folders" },
      { id: "handling_points", label: "Handling Points", icon: "network" },
      { id: "centers", label: "Centers", icon: "building-2" },
      { id: "locations", label: "Storage Bins", icon: "map-pin" },
      { id: "conditions", label: "Conditions", icon: "check-square" },
      { id: "statuses", label: "Statuses", icon: "activity" }
    ];
  }

  async init() {
    await this.render();

    window.addEventListener("eximus:storage_changed", (e) => {
      const s = e.detail?.storeName;
      if (["app_settings", "categories", "warehouses", "locations", "master_items", "all"].includes(s)) {
        const sec = document.getElementById("section-settings");
        if (sec && !sec.classList.contains("hidden")) {
          this.render();
        }
      }
    });
  }

  switchTab(tabId) {
    this.activeTab = tabId;
    this.render();
  }

  async render() {
    const container = document.getElementById("settingsListsManagerContainer");
    if (!container) return;

    const [categories, centers, locations] = await Promise.all([
      EximusStorage.getAll("categories"),
      EximusStorage.getWarehouses(),
      EximusStorage.getAll("locations")
    ]);
    const majorParts = window.EPE_CONFIG?.MAJOR_PARTS || [];
    const handlingPoints = window.EPE_CONFIG?.HANDLING_POINTS || [];
    const conditions = window.EPE_CONFIG?.CONDITIONS || [];
    const statuses = window.EPE_CONFIG?.STATUSES || [];

    const counts = {
      major_parts: majorParts.length,
      categories: categories.length,
      handling_points: handlingPoints.length,
      centers: centers.length,
      locations: locations.length,
      conditions: conditions.length,
      statuses: statuses.length
    };

    const currentMeta = this.tabs.find((t) => t.id === this.activeTab) || this.tabs[0];

    container.innerHTML = `
      <div class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div class="p-5 sm:p-6 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <i data-lucide="sliders" class="w-5 h-5"></i>
            </div>
            <div>
              <h3 class="text-base font-bold text-slate-900">Master Filter &amp; Dropdown Options Manager</h3>
              <p class="text-xs text-slate-400">Add, edit, or remove Major Parts, Sub-Categories, Handling Points, Centers, Storage Bins, Conditions &amp; Statuses</p>
            </div>
          </div>
          <button onclick="EximusSettings.openAddModal('${this.activeTab}')" class="btn-primary text-xs font-semibold py-2 px-3.5 flex-shrink-0">
            <i data-lucide="plus-circle" class="w-4 h-4"></i>
            + Add ${EximusUtils.escapeHTML(currentMeta.label.replace(/s$/, ""))}
          </button>
        </div>

        <!-- Tabs Bar -->
        <div class="px-4 sm:px-6 pt-3 bg-slate-50/70 border-b border-slate-200 flex items-center gap-1.5 overflow-x-auto">
          ${this.tabs
            .map((t) => {
              const isActive = t.id === this.activeTab;
              return `
              <button onclick="EximusSettings.switchTab('${t.id}')" class="px-3.5 py-2 text-xs font-semibold rounded-t-xl border-b-2 transition whitespace-nowrap flex items-center gap-1.5 ${
                isActive
                  ? "bg-white text-emerald-800 border-emerald-700 shadow-xs"
                  : "text-slate-500 hover:text-slate-800 border-transparent"
              }">
                <i data-lucide="${t.icon}" class="w-3.5 h-3.5"></i>
                ${EximusUtils.escapeHTML(t.label)}
                <span class="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">${counts[t.id]}</span>
              </button>
            `;
            })
            .join("")}
        </div>

        <!-- Tab Body -->
        <div class="p-4 sm:p-6">
          ${this.renderTabTable({ majorParts, categories, handlingPoints, centers, locations, conditions, statuses })}
        </div>
      </div>
    `;

    if (window.lucide) lucide.createIcons();
  }

  renderTabTable({ majorParts, categories, handlingPoints, centers, locations, conditions, statuses }) {
    if (this.activeTab === "major_parts") {
      return this.buildTable(
        ["Part #", "Name", "Short Label", "Description", "Actions"],
        majorParts.map((mp, idx) => `
          <tr class="border-b border-slate-100 hover:bg-slate-50/70 text-xs">
            <td class="py-2.5 px-3 font-mono font-bold text-slate-500">${mp.part_no || idx + 1}</td>
            <td class="py-2.5 px-3 font-bold text-slate-900">
              <span class="inline-block w-2.5 h-2.5 rounded-full mr-1.5" style="background-color: ${mp.color || "#2563eb"}"></span>
              ${EximusUtils.escapeHTML(mp.name)}
            </td>
            <td class="py-2.5 px-3 text-slate-600">${EximusUtils.escapeHTML(mp.shortLabel || mp.name)}</td>
            <td class="py-2.5 px-3 text-slate-500 max-w-md truncate">${EximusUtils.escapeHTML(mp.description || "-")}</td>
            <td class="py-2.5 px-3 text-right whitespace-nowrap">
              <button onclick="EximusSettings.openEditModal('major_parts', '${EximusUtils.escapeHTML(mp.id)}')" class="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-md" title="Edit"><i data-lucide="pencil" class="w-3.5 h-3.5"></i></button>
              <button onclick="EximusSettings.deleteItem('major_parts', '${EximusUtils.escapeHTML(mp.id)}')" class="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-md" title="Delete"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
            </td>
          </tr>
        `)
      );
    }

    if (this.activeTab === "categories") {
      return this.buildTable(
        ["Code", "Sub-Category Name", "Major Part", "Description", "Actions"],
        categories.map((c) => {
          const mpId = c.major_category || window.EPE_TAXONOMY?.getMajorPartForCategory(c.name);
          const mp = majorParts.find((m) => m.id === mpId);
          return `
            <tr class="border-b border-slate-100 hover:bg-slate-50/70 text-xs">
              <td class="py-2.5 px-3 font-mono font-bold text-blue-700">${EximusUtils.escapeHTML(c.code || "-")}</td>
              <td class="py-2.5 px-3 font-bold text-slate-900">${EximusUtils.escapeHTML(c.name)}</td>
              <td class="py-2.5 px-3">${EximusUtils.getMajorPartBadge(mpId) || EximusUtils.escapeHTML(mp?.name || mpId)}</td>
              <td class="py-2.5 px-3 text-slate-500 max-w-md truncate">${EximusUtils.escapeHTML(c.description || "-")}</td>
              <td class="py-2.5 px-3 text-right whitespace-nowrap">
                <button onclick="EximusSettings.openEditModal('categories', '${EximusUtils.escapeHTML(c.id)}')" class="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-md" title="Edit"><i data-lucide="pencil" class="w-3.5 h-3.5"></i></button>
                <button onclick="EximusSettings.deleteItem('categories', '${EximusUtils.escapeHTML(c.id)}')" class="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-md" title="Delete"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
              </td>
            </tr>
          `;
        })
      );
    }

    if (this.activeTab === "handling_points") {
      return this.buildTable(
        ["#", "Handling Point Name", "Description", "Actions"],
        handlingPoints.map((hp, idx) => `
          <tr class="border-b border-slate-100 hover:bg-slate-50/70 text-xs">
            <td class="py-2.5 px-3 font-mono font-bold text-slate-500">${hp.no || idx + 1}</td>
            <td class="py-2.5 px-3 font-bold text-slate-900">
              <span class="inline-block w-2.5 h-2.5 rounded-full mr-1.5" style="background-color: ${hp.color || "#2563eb"}"></span>
              ${EximusUtils.escapeHTML(hp.name)}
            </td>
            <td class="py-2.5 px-3 text-slate-500 max-w-md truncate">${EximusUtils.escapeHTML(hp.description || "-")}</td>
            <td class="py-2.5 px-3 text-right whitespace-nowrap">
              <button onclick="EximusSettings.openEditModal('handling_points', '${EximusUtils.escapeHTML(hp.id)}')" class="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-md" title="Edit"><i data-lucide="pencil" class="w-3.5 h-3.5"></i></button>
              <button onclick="EximusSettings.deleteItem('handling_points', '${EximusUtils.escapeHTML(hp.id)}')" class="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-md" title="Delete"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
            </td>
          </tr>
        `)
      );
    }

    if (this.activeTab === "centers") {
      return this.buildTable(
        ["Ref / Code", "Center Name", "Handling Point", "Mode", "Custodian", "Actions"],
        centers.map((c) => `
          <tr class="border-b border-slate-100 hover:bg-slate-50/70 text-xs">
            <td class="py-2.5 px-3 font-mono font-bold text-slate-800">${EximusUtils.escapeHTML(c.ref_number || c.code || c.id)}</td>
            <td class="py-2.5 px-3 font-bold text-slate-900">${EximusUtils.escapeHTML(c.name)}</td>
            <td class="py-2.5 px-3">${EximusUtils.getHandlingPointBadge(c.handling_point || "HEAD_OFFICE")}</td>
            <td class="py-2.5 px-3">${EximusUtils.getCenterTypeBadge(c.center_type)}</td>
            <td class="py-2.5 px-3 text-slate-500">${EximusUtils.escapeHTML(c.manager || "-")}</td>
            <td class="py-2.5 px-3 text-right whitespace-nowrap">
              <button onclick="EximusTransfers.openEditWarehouseModal('${EximusUtils.escapeHTML(c.id)}')" class="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-md" title="Edit"><i data-lucide="pencil" class="w-3.5 h-3.5"></i></button>
              <button onclick="EximusTransfers.deleteCenter('${EximusUtils.escapeHTML(c.id)}')" class="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-md" title="Delete"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
            </td>
          </tr>
        `)
      );
    }

    if (this.activeTab === "locations") {
      return this.buildTable(
        ["#", "Storage Bin Name", "Sub-Location", "Type", "Actions"],
        locations.map((loc, idx) => `
          <tr class="border-b border-slate-100 hover:bg-slate-50/70 text-xs">
            <td class="py-2.5 px-3 font-mono text-slate-500">${loc.no || idx + 1}</td>
            <td class="py-2.5 px-3 font-bold text-slate-900">${EximusUtils.escapeHTML(loc.name)}</td>
            <td class="py-2.5 px-3 text-slate-600">${EximusUtils.escapeHTML(loc.sub_location || "-")}</td>
            <td class="py-2.5 px-3"><span class="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">${EximusUtils.escapeHTML(loc.type || "Storage")}</span></td>
            <td class="py-2.5 px-3 text-right whitespace-nowrap">
              <button onclick="EximusLocations.openEditLocationModal('${EximusUtils.escapeHTML(loc.id)}')" class="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-md" title="Edit"><i data-lucide="pencil" class="w-3.5 h-3.5"></i></button>
              <button onclick="EximusSettings.deleteItem('locations', '${EximusUtils.escapeHTML(loc.id)}')" class="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-md" title="Delete"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
            </td>
          </tr>
        `)
      );
    }

    if (this.activeTab === "conditions") {
      return this.buildTable(
        ["#", "Condition Label", "Preview Badge", "Actions"],
        conditions.map((cond, idx) => `
          <tr class="border-b border-slate-100 hover:bg-slate-50/70 text-xs">
            <td class="py-2.5 px-3 font-mono text-slate-500">${idx + 1}</td>
            <td class="py-2.5 px-3 font-bold text-slate-900">${EximusUtils.escapeHTML(cond)}</td>
            <td class="py-2.5 px-3">${EximusUtils.getConditionBadge(cond)}</td>
            <td class="py-2.5 px-3 text-right whitespace-nowrap">
              <button onclick="EximusSettings.openEditModal('conditions', ${idx})" class="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-md" title="Edit"><i data-lucide="pencil" class="w-3.5 h-3.5"></i></button>
              <button onclick="EximusSettings.deleteItem('conditions', ${idx})" class="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-md" title="Delete"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
            </td>
          </tr>
        `)
      );
    }

    if (this.activeTab === "statuses") {
      return this.buildTable(
        ["#", "Operational Status Label", "Preview Badge", "Actions"],
        statuses.map((st, idx) => `
          <tr class="border-b border-slate-100 hover:bg-slate-50/70 text-xs">
            <td class="py-2.5 px-3 font-mono text-slate-500">${idx + 1}</td>
            <td class="py-2.5 px-3 font-bold text-slate-900">${EximusUtils.escapeHTML(st)}</td>
            <td class="py-2.5 px-3">${EximusUtils.getStatusBadge(st)}</td>
            <td class="py-2.5 px-3 text-right whitespace-nowrap">
              <button onclick="EximusSettings.openEditModal('statuses', ${idx})" class="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-md" title="Edit"><i data-lucide="pencil" class="w-3.5 h-3.5"></i></button>
              <button onclick="EximusSettings.deleteItem('statuses', ${idx})" class="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-md" title="Delete"><i data-lucide="trash-2" class="w-3.5 h-3.5"></i></button>
            </td>
          </tr>
        `)
      );
    }

    return "";
  }

  buildTable(headers, rowsHtml) {
    return `
      <div class="overflow-x-auto border border-slate-200 rounded-xl">
        <table class="w-full text-left enterprise-table">
          <thead>
            <tr>
              ${headers.map((h, i) => `<th class="${i === headers.length - 1 ? "text-right" : ""}">${h}</th>`).join("")}
            </tr>
          </thead>
          <tbody>
            ${rowsHtml.length ? rowsHtml.join("") : `<tr><td colspan="${headers.length}" class="py-8 text-center text-slate-400 text-xs">No options configured.</td></tr>`}
          </tbody>
        </table>
      </div>
    `;
  }

  openAddModal(type = this.activeTab) {
    if (type === "centers") {
      EximusTransfers.openCreateCenterModal();
      return;
    }
    if (type === "locations") {
      EximusLocations.openAddLocationModal();
      return;
    }
    this.openConfigModal(type, null);
  }

  async openEditModal(type, key) {
    await this.openConfigModal(type, key);
  }

  async openConfigModal(type, editKey) {
    const form = document.getElementById("settingsConfigForm");
    if (form) form.reset();

    const isEdit = editKey !== null && editKey !== undefined && editKey !== "";
    document.getElementById("cfgFormType").value = type;
    document.getElementById("cfgFormKey").value = isEdit ? String(editKey) : "";

    const majorWrap = document.getElementById("cfgFormMajorWrap");
    const codeWrap = document.getElementById("cfgFormCodeWrap");
    const descWrap = document.getElementById("cfgFormDescWrap");
    const colorWrap = document.getElementById("cfgFormColorWrap");
    const majorSelect = document.getElementById("cfgFormMajor");

    if (majorSelect) {
      majorSelect.innerHTML = (window.EPE_CONFIG?.MAJOR_PARTS || [])
        .map((m) => `<option value="${EximusUtils.escapeHTML(m.id)}">${EximusUtils.escapeHTML(m.name)}</option>`)
        .join("");
    }

    const showMajor = type === "categories";
    const showCode = type === "categories" || type === "major_parts" || type === "handling_points";
    const showDesc = type === "categories" || type === "major_parts" || type === "handling_points";
    const showColor = type === "categories" || type === "major_parts" || type === "handling_points";

    majorWrap?.classList.toggle("hidden", !showMajor);
    codeWrap?.classList.toggle("hidden", !showCode);
    descWrap?.classList.toggle("hidden", !showDesc);
    colorWrap?.classList.toggle("hidden", !showColor);

    const titles = {
      major_parts: isEdit ? "Edit Major Part" : "Add New Major Part",
      categories: isEdit ? "Edit Sub-Category" : "Add New Sub-Category",
      handling_points: isEdit ? "Edit Stock Handling Point" : "Add New Stock Handling Point",
      conditions: isEdit ? "Edit Condition Option" : "Add New Condition Option",
      statuses: isEdit ? "Edit Status Option" : "Add New Status Option"
    };
    document.getElementById("cfgModalTitle").textContent = titles[type] || "Configure Option";

    const nameInput = document.getElementById("cfgFormName");
    const codeInput = document.getElementById("cfgFormCode");
    const descInput = document.getElementById("cfgFormDesc");
    const colorInput = document.getElementById("cfgFormColor");

    if (isEdit) {
      if (type === "major_parts") {
        const mp = (window.EPE_CONFIG?.MAJOR_PARTS || []).find((m) => m.id === editKey);
        if (mp) {
          nameInput.value = mp.name || "";
          codeInput.value = mp.shortLabel || "";
          descInput.value = mp.description || "";
          colorInput.value = mp.color || "#2563eb";
        }
      } else if (type === "categories") {
        const cat = await EximusStorage.getById("categories", editKey);
        if (cat) {
          nameInput.value = cat.name || "";
          codeInput.value = cat.code || "";
          descInput.value = cat.description || "";
          colorInput.value = cat.color || "#2563eb";
          if (majorSelect) majorSelect.value = cat.major_category || "OFFICE_ENGINEERING";
        }
      } else if (type === "handling_points") {
        const hp = (window.EPE_CONFIG?.HANDLING_POINTS || []).find((h) => h.id === editKey);
        if (hp) {
          nameInput.value = hp.name || "";
          codeInput.value = hp.refPlaceholder || "";
          descInput.value = hp.description || "";
          colorInput.value = hp.color || "#2563eb";
        }
      } else if (type === "conditions") {
        const list = window.EPE_CONFIG?.CONDITIONS || [];
        nameInput.value = list[Number(editKey)] || "";
      } else if (type === "statuses") {
        const list = window.EPE_CONFIG?.STATUSES || [];
        nameInput.value = list[Number(editKey)] || "";
      }
    }

    EximusUtils.openModal("settingsConfigModal");
  }

  async handleSaveConfig(e) {
    e.preventDefault();

    const type = document.getElementById("cfgFormType").value;
    const key = document.getElementById("cfgFormKey").value;
    const isEdit = key !== "";
    const name = document.getElementById("cfgFormName").value.trim();
    const code = document.getElementById("cfgFormCode").value.trim();
    const desc = document.getElementById("cfgFormDesc").value.trim();
    const color = document.getElementById("cfgFormColor").value || "#2563eb";
    const majorId = document.getElementById("cfgFormMajor")?.value || "OFFICE_ENGINEERING";

    if (!name) {
      EximusUtils.showToast("Validation Error", "Name / Label is required.", "warning");
      return;
    }

    if (type === "major_parts") {
      const list = [...(window.EPE_CONFIG?.MAJOR_PARTS || [])];
      if (isEdit) {
        const idx = list.findIndex((m) => m.id === key);
        if (idx >= 0) {
          list[idx] = {
            ...list[idx],
            name,
            fullName: `${list[idx].part_no || idx + 1}. ${name}`,
            shortLabel: code || name,
            description: desc || list[idx].description,
            color
          };
        }
      } else {
        const newId = name.toUpperCase().replace(/[^A-Z0-9]+/g, "_") + "_" + Date.now().toString().slice(-3);
        list.push({
          id: newId,
          part_no: list.length + 1,
          name,
          fullName: `${list.length + 1}. ${name}`,
          shortLabel: code || name,
          description: desc || `Custom inventory major part: ${name}.`,
          color,
          badgeClass: "bg-slate-100 text-slate-800 border-slate-200",
          icon: "layers"
        });
      }
      await EximusStorage.saveCustomConfig("config_major_parts", list);
    } else if (type === "categories") {
      if (isEdit) {
        const existing = await EximusStorage.getById("categories", key);
        if (!existing) return;
        const oldName = existing.name;
        const updated = {
          ...existing,
          name,
          code: (code || name.slice(0, 3)).toUpperCase(),
          major_category: majorId,
          description: desc,
          color
        };
        await EximusStorage.put("categories", updated);
        if (oldName !== name || existing.major_category !== majorId) {
          const items = await EximusStorage.getAll("master_items");
          for (const it of items) {
            if ((it.category || "").toLowerCase() === oldName.toLowerCase()) {
              it.category = name;
              it.major_category = majorId;
              await EximusStorage.put("master_items", it);
            }
          }
        }
      } else {
        const existingAll = await EximusStorage.getAll("categories");
        if (existingAll.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
          EximusUtils.showToast("Duplicate", `Sub-category "${name}" already exists.`, "error");
          return;
        }
        await EximusStorage.put("categories", {
          id: "CAT-" + Date.now().toString().slice(-5),
          major_category: majorId,
          name,
          code: (code || name.slice(0, 3)).toUpperCase(),
          description: desc || `${name} inventory sub-category.`,
          color,
          icon: "package"
        });
      }
    } else if (type === "handling_points") {
      const list = [...(window.EPE_CONFIG?.HANDLING_POINTS || [])];
      if (isEdit) {
        const idx = list.findIndex((h) => h.id === key);
        if (idx >= 0) {
          list[idx] = {
            ...list[idx],
            name,
            refPlaceholder: code || list[idx].refPlaceholder,
            description: desc || list[idx].description,
            color
          };
        }
      } else {
        const newId = name.toUpperCase().replace(/[^A-Z0-9]+/g, "_") + "_" + Date.now().toString().slice(-3);
        list.push({
          id: newId,
          no: list.length + 1,
          name,
          description: desc || `Stock handling point: ${name}.`,
          centerNameLabel: "Center Name",
          centerNamePlaceholder: "e.g. Center Name",
          refLabel: "Reference / Code",
          refPlaceholder: code || "e.g. CTR-01",
          icon: "map-pin",
          color,
          badgeClass: "bg-slate-100 text-slate-800 border-slate-200"
        });
      }
      await EximusStorage.saveCustomConfig("config_handling_points", list);
    } else if (type === "conditions") {
      const upperName = name.toUpperCase();
      const list = [...(window.EPE_CONFIG?.CONDITIONS || [])];
      if (isEdit) {
        const idx = Number(key);
        const oldVal = list[idx];
        list[idx] = upperName;
        if (oldVal && oldVal !== upperName) {
          const items = await EximusStorage.getAll("master_items");
          for (const it of items) {
            if ((it.condition || "").toUpperCase() === oldVal.toUpperCase()) {
              it.condition = upperName;
              await EximusStorage.put("master_items", it);
            }
          }
        }
      } else {
        if (list.includes(upperName)) {
          EximusUtils.showToast("Duplicate", `Condition "${upperName}" already exists.`, "error");
          return;
        }
        list.push(upperName);
      }
      await EximusStorage.saveCustomConfig("config_conditions", list);
    } else if (type === "statuses") {
      const upperName = name.toUpperCase();
      const list = [...(window.EPE_CONFIG?.STATUSES || [])];
      if (isEdit) {
        const idx = Number(key);
        const oldVal = list[idx];
        list[idx] = upperName;
        if (oldVal && oldVal !== upperName) {
          const items = await EximusStorage.getAll("master_items");
          for (const it of items) {
            if ((it.status || "").toUpperCase() === oldVal.toUpperCase()) {
              it.status = upperName;
              await EximusStorage.put("master_items", it);
            }
          }
        }
      } else {
        if (list.includes(upperName)) {
          EximusUtils.showToast("Duplicate", `Status "${upperName}" already exists.`, "error");
          return;
        }
        list.push(upperName);
      }
      await EximusStorage.saveCustomConfig("config_statuses", list);
    }

    EximusUtils.closeModal("settingsConfigModal");
    EximusUtils.showToast("Saved", `${name} updated across system filters & forms.`, "success");
    await this.render();
  }

  async deleteItem(type, key) {
    const confirmed = await EximusUtils.confirm({
      title: "Delete Option",
      message: "Are you sure you want to remove this option from the filter and dropdown lists?",
      confirmText: "Yes, Delete",
      cancelText: "Cancel",
      variant: "danger"
    });
    if (!confirmed) return;

    if (type === "major_parts") {
      const list = (window.EPE_CONFIG?.MAJOR_PARTS || []).filter((m) => m.id !== key);
      if (!list.length) {
        EximusUtils.showToast("Restricted", "At least one Major Part must remain.", "warning");
        return;
      }
      await EximusStorage.saveCustomConfig("config_major_parts", list);
    } else if (type === "categories") {
      await EximusStorage.delete("categories", key);
    } else if (type === "handling_points") {
      const list = (window.EPE_CONFIG?.HANDLING_POINTS || []).filter((h) => h.id !== key);
      if (!list.length) {
        EximusUtils.showToast("Restricted", "At least one Handling Point must remain.", "warning");
        return;
      }
      await EximusStorage.saveCustomConfig("config_handling_points", list);
    } else if (type === "locations") {
      await EximusStorage.delete("locations", key);
    } else if (type === "conditions") {
      const list = (window.EPE_CONFIG?.CONDITIONS || []).filter((_, i) => i !== Number(key));
      if (!list.length) {
        EximusUtils.showToast("Restricted", "At least one Condition must remain.", "warning");
        return;
      }
      await EximusStorage.saveCustomConfig("config_conditions", list);
    } else if (type === "statuses") {
      const list = (window.EPE_CONFIG?.STATUSES || []).filter((_, i) => i !== Number(key));
      if (!list.length) {
        EximusUtils.showToast("Restricted", "At least one Status must remain.", "warning");
        return;
      }
      await EximusStorage.saveCustomConfig("config_statuses", list);
    }

    EximusUtils.showToast("Removed", "Option removed successfully.", "info");
    await this.render();
  }
}

window.EximusSettings = new SettingsManager();
