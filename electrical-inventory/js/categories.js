// EXIMUS POWER AND ENERGY — EPE-INVENTORY [INVENTORY MANAGEMENT]
// categories.js - 3 Major Parts & 19 Sub-Categories Management

const EximusCategories = {
  categories: [],
  selectedCategory: null,
  majorPartFilter: "",

  async init() {
    await this.loadCategories();

    window.addEventListener("eximus:storage_changed", (e) => {
      if (e.detail.storeName === "categories" || e.detail.storeName === "master_items" || e.detail.storeName === "all") {
        this.loadCategories();
      }
    });
  },

  setMajorPartFilter(majorId) {
    this.majorPartFilter = majorId || "";
    document.querySelectorAll(".cat-part-tab").forEach((btn) => {
      const target = btn.getAttribute("data-cat-tab") || "";
      if (target === this.majorPartFilter) {
        btn.className = "cat-part-tab px-3 py-1.5 rounded-lg text-xs font-semibold bg-white text-blue-700 shadow-xs transition";
      } else {
        btn.className = "cat-part-tab px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 transition";
      }
    });
    this.loadCategories();
  },

  async loadCategories() {
    this.categories = await EximusStorage.getAll("categories");
    const masterItems = await EximusStorage.getAll("master_items");
    this.renderCategoryCards(this.categories, masterItems);
  },

  renderCategoryCard(cat, items) {
    const catItems = items.filter((i) => (i.category || "").toLowerCase() === cat.name.toLowerCase());
    const totalUnits = catItems.reduce((acc, i) => acc + (Number(i.quantity) || 0), 0);
    const usableCount = catItems.filter((i) => i.condition === "NEW" || i.condition === "USABLE").length;
    const lowStockCount = catItems.filter((i) => (Number(i.quantity) || 0) <= (Number(i.min_threshold) || 3)).length;
    const safeName = EximusUtils.escapeHTML(cat.name).replace(/'/g, "&#39;");

    return `
      <div class="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 flex flex-col justify-between hover:shadow-md transition-all group border-t-4" style="border-top-color: ${cat.color || "#2563eb"}">
        <div>
          <div class="flex items-center justify-between mb-3">
            <div class="w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-sm" style="background-color: ${cat.color || "#2563eb"}">
              <i data-lucide="${cat.icon || "package"}" class="w-5 h-5"></i>
            </div>
            <span class="text-[11px] font-mono font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">${EximusUtils.escapeHTML(cat.code || cat.name.slice(0, 3).toUpperCase())}</span>
          </div>

          <h4 class="text-sm font-bold text-slate-900 group-hover:text-blue-600 transition-colors">${EximusUtils.escapeHTML(cat.name)}</h4>
          <p class="text-[11px] text-slate-500 mt-1 leading-relaxed min-h-[32px] line-clamp-2">${EximusUtils.escapeHTML(cat.description || "Inventory sub-category.")}</p>

          <div class="grid grid-cols-2 gap-2 my-4 py-3 border-y border-slate-100">
            <div class="bg-slate-50 p-2 rounded-xl">
              <span class="text-[10px] text-slate-500 block">Total SKUs</span>
              <span class="text-base font-extrabold text-slate-900">${catItems.length}</span>
            </div>
            <div class="bg-slate-50 p-2 rounded-xl">
              <span class="text-[10px] text-slate-500 block">Total Units</span>
              <span class="text-base font-extrabold text-slate-900">${EximusUtils.formatNumber(totalUnits)}</span>
            </div>
            <div class="bg-slate-50 p-2 rounded-xl">
              <span class="text-[10px] text-slate-500 block">Ready/Usable</span>
              <span class="text-xs font-bold text-emerald-600">${usableCount} SKUs</span>
            </div>
            <div class="bg-slate-50 p-2 rounded-xl">
              <span class="text-[10px] text-slate-500 block">Low Stock</span>
              <span class="text-xs font-bold ${lowStockCount > 0 ? "text-amber-600" : "text-slate-400"}">${lowStockCount} SKUs</span>
            </div>
          </div>
        </div>

        <div class="flex items-center gap-1.5 pt-1">
          <button onclick="EximusCategories.filterMasterByCategory('${safeName}')" class="flex-1 py-2 px-2.5 text-[11px] font-semibold text-center text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-xl transition-colors flex items-center justify-center gap-1">
            <i data-lucide="filter" class="w-3.5 h-3.5"></i>
            Master File
          </button>
          <button onclick="EximusCategories.quickAddItemToCategory('${safeName}', '${cat.major_category || "OFFICE_ENGINEERING"}')" class="p-2 text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-xl transition-colors" title="Add Item to this Category">
            <i data-lucide="plus" class="w-3.5 h-3.5"></i>
          </button>
          <button onclick="EximusCategories.viewCategoryItems('${safeName}')" class="p-2 text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors" title="Quick Items View">
            <i data-lucide="eye" class="w-3.5 h-3.5"></i>
          </button>
        </div>
      </div>
    `;
  },

  renderCategoryCards(categories, items) {
    const container = document.getElementById("categoryCardsContainer");
    if (!container) return;

    if (!categories.length) {
      container.innerHTML = `<p class="py-8 text-center text-slate-400">No categories found.</p>`;
      return;
    }

    const majorParts = (window.EPE_CONFIG?.MAJOR_PARTS || []).filter(
      (p) => !this.majorPartFilter || p.id === this.majorPartFilter
    );

    container.innerHTML = majorParts
      .map((part) => {
        const partCats = categories.filter(
          (c) => (c.major_category || window.EPE_TAXONOMY?.getMajorPartForCategory(c.name)) === part.id
        );
        const partItems = items.filter(
          (i) => (i.major_category || window.EPE_TAXONOMY?.getMajorPartForCategory(i.category)) === part.id
        );
        const partUnits = partItems.reduce((acc, i) => acc + (Number(i.quantity) || 0), 0);

        return `
        <div class="space-y-4">
          <div class="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-l-4" style="border-left-color: ${part.color}">
            <div class="flex items-center gap-3">
              <div class="w-10 h-10 rounded-xl flex items-center justify-center text-white flex-shrink-0" style="background-color: ${part.color}">
                <i data-lucide="${part.icon}" class="w-5 h-5"></i>
              </div>
              <div>
                <div class="flex items-center gap-2 flex-wrap">
                  <h3 class="text-sm sm:text-base font-extrabold text-slate-900">${EximusUtils.escapeHTML(part.fullName)}</h3>
                  <span class="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">${partCats.length} Sub-Categories</span>
                </div>
                <p class="text-xs text-slate-500 mt-0.5">${EximusUtils.escapeHTML(part.description)}</p>
              </div>
            </div>
            <div class="flex items-center gap-3 flex-shrink-0">
              <div class="text-right bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200">
                <span class="text-[10px] uppercase text-slate-400 font-semibold block">Part Stock</span>
                <span class="text-xs font-extrabold text-slate-900">${partItems.length} SKUs &bull; ${EximusUtils.formatNumber(partUnits)} Units</span>
              </div>
              <button onclick="EximusCategories.filterMasterByMajorPart('${part.id}')" class="btn-secondary text-xs py-1.5 px-3">
                View in Master File
              </button>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
            ${partCats.map((cat) => this.renderCategoryCard(cat, items)).join("")}
          </div>
        </div>
      `;
      })
      .join("");

    if (window.lucide) lucide.createIcons();
  },

  quickAddItemToCategory(categoryName, majorCategory) {
    if (window.EximusInventory) {
      EximusInventory.openAddItemModal({ category: categoryName, major_category: majorCategory });
    }
  },

  filterMasterByMajorPart(majorId) {
    if (window.EximusApp) {
      window.EximusApp.navigate("master-inventory");
      const majorSelect = document.getElementById("inventoryMajorPartFilter");
      if (majorSelect) {
        majorSelect.value = majorId;
        EximusInventory.filters.majorPart = majorId;
        EximusInventory.filters.category = "";
        EximusInventory.populateCategoryFilterOptions();
        EximusInventory.currentPage = 1;
        EximusInventory.applyFilters();
      }
    }
  },

  // Switch to Master Inventory filtered by category
  filterMasterByCategory(categoryName) {
    if (window.EximusApp) {
      window.EximusApp.navigate("master-inventory");
      const filterSelect = document.getElementById("inventoryCategoryFilter");
      if (filterSelect) {
        filterSelect.value = categoryName;
        EximusInventory.filters.category = categoryName;
        EximusInventory.currentPage = 1;
        EximusInventory.applyFilters();
      }
    }
  },

  // View Category Items Modal
  async viewCategoryItems(categoryName) {
    const items = await EximusStorage.getAll("master_items");
    const catItems = items.filter((i) => (i.category || "").toLowerCase() === categoryName.toLowerCase());

    const titleEl = document.getElementById("categoryDetailModalTitle");
    const contentEl = document.getElementById("categoryDetailModalContent");
    const safeName = EximusUtils.escapeHTML(categoryName).replace(/'/g, "&#39;");

    if (titleEl) titleEl.textContent = `${categoryName} (${catItems.length} Items)`;

    if (contentEl) {
      contentEl.innerHTML = `
        <div class="space-y-4">
          <div class="flex items-center justify-between pb-2 border-b border-slate-200">
            <span class="text-xs text-slate-500">Showing all records belonging to <strong class="text-slate-800">${EximusUtils.escapeHTML(categoryName)}</strong></span>
            <button onclick="EximusCategories.filterMasterByCategory('${safeName}'); EximusUtils.closeModal('categoryDetailModal');" class="text-xs text-blue-600 hover:underline font-medium">
              Open in Master File &rarr;
            </button>
          </div>
          <div class="max-h-[60vh] overflow-y-auto border border-slate-200 rounded-xl">
            <table class="w-full text-left text-xs">
              <thead class="bg-slate-50 border-b border-slate-200 sticky top-0 text-slate-600">
                <tr>
                  <th class="py-2.5 px-3">Code</th>
                  <th class="py-2.5 px-3">Item Name</th>
                  <th class="py-2.5 px-3">Center / Bin</th>
                  <th class="py-2.5 px-3 text-right">Quantity</th>
                  <th class="py-2.5 px-3 text-center">Condition</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100">
                ${
                  catItems.length === 0
                    ? `<tr><td colspan="5" class="py-8 text-center text-slate-400">No items recorded in this sub-category yet.</td></tr>`
                    : catItems
                        .map(
                          (item) => `
                  <tr class="hover:bg-slate-50">
                    <td class="py-2.5 px-3 font-mono text-blue-600 font-semibold">${EximusUtils.escapeHTML(item.item_code || item.id)}</td>
                    <td class="py-2.5 px-3 font-medium text-slate-900">${EximusUtils.escapeHTML(item.item_name)}</td>
                    <td class="py-2.5 px-3 text-slate-600">${EximusUtils.escapeHTML(item.center_name || "Union Place")} &bull; ${EximusUtils.escapeHTML(item.location || "-")}</td>
                    <td class="py-2.5 px-3 text-right font-bold text-slate-800">${item.quantity} ${item.unit}</td>
                    <td class="py-2.5 px-3 text-center">${EximusUtils.getConditionBadge(item.condition)}</td>
                  </tr>
                `
                        )
                        .join("")
                }
              </tbody>
            </table>
          </div>
        </div>
      `;
    }

    EximusUtils.openModal("categoryDetailModal");
  },

  // Open Add Category Modal
  openAddCategoryModal() {
    const form = document.getElementById("addCategoryForm");
    if (form) form.reset();
    EximusUtils.openModal("addCategoryModal");
  },

  // Handle Add Category
  async handleSaveCategory(e) {
    e.preventDefault();

    const majorCategory = document.getElementById("catFormMajorCategory")?.value || "OFFICE_ENGINEERING";
    const name = document.getElementById("catFormName").value.trim();
    const code = document.getElementById("catFormCode").value.trim().toUpperCase();
    const desc = document.getElementById("catFormDescription").value.trim();
    const color = document.getElementById("catFormColor").value || "#2563eb";
    const icon = document.getElementById("catFormIcon").value || "package";

    if (!name || !code) {
      EximusUtils.showToast("Error", "Category Name and Code are required.", "warning");
      return;
    }

    // Check duplicate
    const existing = await EximusStorage.getAll("categories");
    if (existing.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
      EximusUtils.showToast("Duplicate Error", `A sub-category named "${name}" already exists.`, "error");
      return;
    }

    const catObj = {
      id: "CAT-" + Date.now().toString().slice(-4),
      major_category: majorCategory,
      name,
      code,
      description: desc,
      color,
      icon
    };

    await EximusStorage.put("categories", catObj);
    EximusUtils.closeModal("addCategoryModal");
    EximusUtils.showToast("Sub-Category Created", `Sub-category "${name}" created successfully.`, "success");
    await this.loadCategories();
  }
};

window.EximusCategories = EximusCategories;


