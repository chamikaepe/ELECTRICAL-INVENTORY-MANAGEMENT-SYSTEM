// EXIMIUS POWER AND ENERGY — EPE-INVENTORY [INVENTORY MANAGEMENT]
// storage.js - IndexedDB & LocalStorage Enterprise Data Engine

const DB_NAME = "EximusInventoryDB";
const DB_VERSION = 4;

class StorageEngine {
  constructor() {
    this.db = null;
    this.isReady = false;
    this.readyPromise = null;
  }

  // Initialize IndexedDB with fallbacks
  async init() {
    if (this.readyPromise) return this.readyPromise;

    this.readyPromise = new Promise((resolve, reject) => {
      if (!window.indexedDB) {
        console.warn("IndexedDB not supported. Falling back to LocalStorage.");
        this.fallbackToLocalStorage();
        this.isReady = true;
        resolve(this);
        return;
      }

      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = event.target.result;

        // 1. Master Inventory Store
        if (!db.objectStoreNames.contains("master_items")) {
          const masterStore = db.createObjectStore("master_items", { keyPath: "id" });
          masterStore.createIndex("category", "category", { unique: false });
          masterStore.createIndex("location", "location", { unique: false });
          masterStore.createIndex("condition", "condition", { unique: false });
          masterStore.createIndex("status", "status", { unique: false });
          masterStore.createIndex("item_name", "item_name", { unique: false });
        }

        // 2. Worksheet 01 Records
        if (!db.objectStoreNames.contains("record_2026_07_01")) {
          const ws1Store = db.createObjectStore("record_2026_07_01", { autoIncrement: true });
          ws1Store.createIndex("location", "location", { unique: false });
          ws1Store.createIndex("item_code", "item_code", { unique: false });
        }

        // 3. Issued Items
        if (!db.objectStoreNames.contains("issued_items")) {
          const issueStore = db.createObjectStore("issued_items", { keyPath: "id" });
          issueStore.createIndex("status", "status", { unique: false });
          issueStore.createIndex("issued_to", "issued_to", { unique: false });
        }

        // 4. Permanent & Returnable Items
        if (!db.objectStoreNames.contains("permanent_returnable")) {
          const permStore = db.createObjectStore("permanent_returnable", { keyPath: "id" });
          permStore.createIndex("issue_type", "issue_type", { unique: false });
          permStore.createIndex("issued_to", "issued_to", { unique: false });
        }

        // 5. New Purchases
        if (!db.objectStoreNames.contains("new_purchases")) {
          const purStore = db.createObjectStore("new_purchases", { keyPath: "id" });
          purStore.createIndex("purchase_date", "purchase_date", { unique: false });
        }

        // 6. Locations
        if (!db.objectStoreNames.contains("locations")) {
          db.createObjectStore("locations", { keyPath: "id" });
        }

        // 7. Stock Movements Audit Trail
        if (!db.objectStoreNames.contains("stock_movements")) {
          const moveStore = db.createObjectStore("stock_movements", { keyPath: "id" });
          moveStore.createIndex("timestamp", "timestamp", { unique: false });
          moveStore.createIndex("type", "type", { unique: false });
          moveStore.createIndex("item_id", "item_id", { unique: false });
        }

        // 8. Location Photos
        if (!db.objectStoreNames.contains("location_photos")) {
          db.createObjectStore("location_photos", { keyPath: "location_id" });
        }

        // 9. Categories
        if (!db.objectStoreNames.contains("categories")) {
          db.createObjectStore("categories", { keyPath: "id" });
        }

        // 10. App Settings & Meta
        if (!db.objectStoreNames.contains("app_settings")) {
          db.createObjectStore("app_settings", { keyPath: "key" });
        }

        // 11. Warehouses (5 Warehouses Configuration)
        if (!db.objectStoreNames.contains("warehouses")) {
          const whStore = db.createObjectStore("warehouses", { keyPath: "id" });
          whStore.createIndex("code", "code", { unique: true });
          whStore.createIndex("name", "name", { unique: false });
        }

        // 12. Inter-Warehouse / Goods Transfers (GTN)
        if (!db.objectStoreNames.contains("warehouse_transfers")) {
          const trfStore = db.createObjectStore("warehouse_transfers", { keyPath: "id" });
          trfStore.createIndex("transfer_no", "transfer_no", { unique: false });
          trfStore.createIndex("from_warehouse_id", "from_warehouse_id", { unique: false });
          trfStore.createIndex("to_warehouse_id", "to_warehouse_id", { unique: false });
          trfStore.createIndex("item_id", "item_id", { unique: false });
          trfStore.createIndex("date", "date", { unique: false });
        }

        // 13. Procurement Management Documents (MRF, DN, GDN, GRN, GRT, BOM)
        if (!db.objectStoreNames.contains("procurement_docs")) {
          const procStore = db.createObjectStore("procurement_docs", { keyPath: "id" });
          procStore.createIndex("doc_type", "doc_type", { unique: false });
          procStore.createIndex("doc_no", "doc_no", { unique: false });
          procStore.createIndex("date", "date", { unique: false });
          procStore.createIndex("status", "status", { unique: false });
        }
      };

      request.onsuccess = async (event) => {
        this.db = event.target.result;
        this.isReady = true;

        try {
          const itemCount = await this.count("master_items");
          if (itemCount === 0) {
            console.log("Database empty. Seeding EPE-INVENTORY baseline data...");
            await this.seedInitialData();
          } else {
            console.log(`Database loaded with ${itemCount} master items.`);
            await this.migrateToV2Schema();
            await this.migrateToV3Procurement();
            await this.migrateToV4Gin();
            await this.migrateToV5TempIssuance();
          }
          await this.loadCustomConfigs();
        } catch (initErr) {
          console.warn("Storage init non-fatal warning:", initErr);
        }

        resolve(this);
      };

                  request.onerror = (event) => {
                    console.error("IndexedDB error:", event.target.error);
                    this.fallbackToLocalStorage();
                    this.isReady = true;
                    resolve(this);
                  };
                });

    return this.readyPromise;
  }

  // Seed data from preloaded objects
  async seedInitialData() {
    try {
      const data = window.EXIMUS_PRELOADED_DATA;
      if (!data) {
        console.error("EXIMUS_PRELOADED_DATA not found!");
        return;
      }

      // Seed categories
      if (data.categories && data.categories.length) {
        for (const cat of data.categories) {
          await this.put("categories", cat);
        }
      }

      // Seed locations
      if (data.locations && data.locations.length) {
        for (const loc of data.locations) {
          await this.put("locations", loc);
        }
      }

      // Seed master items
      if (data.master_items && data.master_items.length) {
        for (const item of data.master_items) {
          await this.put("master_items", item);
        }
      }

      // Seed worksheet 01 records
      if (data.record_2026_07_01 && data.record_2026_07_01.length) {
        for (const rec of data.record_2026_07_01) {
          await this.add("record_2026_07_01", rec);
        }
      }

      // Seed issued items
      if (data.issued_items && data.issued_items.length) {
        for (const iss of data.issued_items) {
          await this.put("issued_items", iss);
        }
      }

      // Seed permanent returnable
      if (data.permanent_returnable && data.permanent_returnable.length) {
        for (const pr of data.permanent_returnable) {
          await this.put("permanent_returnable", pr);
        }
      }

      // Seed new purchases
      if (data.new_purchases && data.new_purchases.length) {
        for (const pur of data.new_purchases) {
          await this.put("new_purchases", pur);
        }
      }

      // Seed stock movements
      if (data.stock_movements && data.stock_movements.length) {
        for (const mov of data.stock_movements) {
          await this.put("stock_movements", mov);
        }
      }

      // Seed 5 Warehouses
      if (data.warehouses && data.warehouses.length) {
        for (const wh of data.warehouses) {
          await this.put("warehouses", wh);
        }
      }

      // Seed warehouse transfers
      if (data.warehouse_transfers && data.warehouse_transfers.length) {
        for (const trf of data.warehouse_transfers) {
          await this.put("warehouse_transfers", trf);
        }
      }

      // Seed procurement docs
      if (data.procurement_docs && data.procurement_docs.length) {
        for (const doc of data.procurement_docs) {
          await this.put("procurement_docs", doc);
        }
      }

      // Save initial system info
      await this.put("app_settings", {
        key: "system_info",
        value: data.system_info
      });

      await this.put("app_settings", {
        key: "import_status",
        value: {
          is_seeded: true,
          seeded_at: new Date().toISOString(),
          source: data.system_info.source_file,
          summary: data.system_info.summary
        }
      });

      await this.put("app_settings", {
        key: "schema_version",
        value: "3.0.0"
      });

      console.log("Seeding complete successfully.");
    } catch (err) {
      console.error("Error during seedInitialData:", err);
    }
  }

  // Migrate legacy v1/v2 data to EPE-INVENTORY 2.0 (3 Major Parts, 19 Sub-Categories, 5 Stock Handling Points)
  async migrateToV2Schema() {
    const schemaSetting = await this.getById("app_settings", "schema_version");
    if (schemaSetting && schemaSetting.value === "2.0.0") return;

    console.log("Migrating existing database to EPE-INVENTORY v2.0 schema...");
    const data = window.EXIMUS_PRELOADED_DATA;
    if (!data) return;

    // 1. Upgrade Categories (replace legacy 4 categories with 19 structured categories, preserving any custom ones)
    const legacyCatNames = new Set(["HAND TOOLS", "MATERIALS", "POWER EQUIPMENT", "SWITCH GEARS"]);
    const existingCats = await this.getAll("categories");
    const customCats = existingCats.filter(
      (c) => !legacyCatNames.has((c.name || "").toUpperCase()) && !(data.categories || []).some((nc) => nc.id === c.id)
    );
    await this.clear("categories");
    for (const cat of data.categories || []) {
      await this.put("categories", cat);
    }
    for (const c of customCats) {
      if (!c.major_category && window.EPE_TAXONOMY) {
        c.major_category = window.EPE_TAXONOMY.getMajorPartForCategory(c.name);
      }
      await this.put("categories", c);
    }

    // 2. Upgrade Warehouses -> Stock Handling Centers (replace legacy WH-01..WH-05, preserve custom)
    const legacyWhIds = new Set(["WH-01", "WH-02", "WH-03", "WH-04", "WH-05"]);
    const existingWhs = await this.getAll("warehouses");
    const customWhs = existingWhs.filter((w) => !legacyWhIds.has(w.id));
    await this.clear("warehouses");
    for (const wh of data.warehouses || []) {
      await this.put("warehouses", wh);
    }
    for (const w of customWhs) {
      if (!w.handling_point) w.handling_point = "BRANCHES";
      if (!w.center_type) w.center_type = "PHYSICAL";
      await this.put("warehouses", w);
    }

    // 3. Migrate Master Items (classify into 19 sub-categories & remap WH-01..WH-05 -> new centers)
    const whRemap = {
      "WH-01": "CTR-HO-UP",
      "WH-02": "CTR-WH-MTK",
      "WH-03": "CTR-WH-KTH",
      "WH-04": "CTR-KSR-KLN",
      "WH-05": "CTR-HO-UP"
    };
    const allItems = await this.getAll("master_items");
    for (const item of allItems) {
      if (window.EPE_TAXONOMY) {
        const classified = window.EPE_TAXONOMY.classifyItemCategory(item);
        item.category = classified.category;
        item.major_category = classified.major_category;
      }
      if (!item.handling_point) item.handling_point = "HEAD_OFFICE";
      if (!item.center_id || legacyWhIds.has(item.center_id)) {
        item.center_id = whRemap[item.center_id] || "CTR-HO-UP";
      }
      if (!item.center_name) item.center_name = "Union Place";
      item.warehouse_id = item.center_id;

      const newStock = {};
      if (item.warehouse_stock) {
        for (const [k, v] of Object.entries(item.warehouse_stock)) {
          const targetId = whRemap[k] || k;
          newStock[targetId] = (newStock[targetId] || 0) + (Number(v) || 0);
        }
      } else {
        newStock[item.center_id] = Number(item.quantity) || 0;
      }
      item.warehouse_stock = newStock;
      await this.put("master_items", item);
    }

    // 4. Tag Storage Locations with Head Office -> Union Place
    const allLocs = await this.getAll("locations");
    for (const loc of allLocs) {
      if (!loc.handling_point) loc.handling_point = "HEAD_OFFICE";
      if (!loc.center_id) loc.center_id = "CTR-HO-UP";
      if (!loc.center_name) loc.center_name = "Union Place";
      await this.put("locations", loc);
    }

    // 5. Update system_info & mark schema_version = 2.0.0
    await this.put("app_settings", {
      key: "system_info",
      value: data.system_info
    });
    await this.put("app_settings", {
      key: "schema_version",
      value: "2.0.0"
    });
    console.log("Migration to EPE-INVENTORY v2.0 complete.");
  }

  // Migrate GTN reference numbers & Procurement Management store to v3.0
  async migrateToV3Procurement() {
    const procFlag = await this.getById("app_settings", "procurement_schema_version");
    if (procFlag && procFlag.value === "3.0.0") return;

    const transfers = await this.getAll("warehouse_transfers");
    for (const trf of transfers) {
      if (trf.transfer_no && trf.transfer_no.startsWith("TRF-")) {
        const d = trf.date || "2026-07-15";
        trf.transfer_no = this.buildDatedDocNo("EPEGTN", d, [trf.transfer_no]);
        await this.put("warehouse_transfers", trf);
      }
    }

    await this.put("app_settings", {
      key: "procurement_schema_version",
      value: "3.0.0"
    });
  }

  // Migrate existing issued_items to Goods Issue Note (GIN) format with EPEGIN(yy)(mm)(dd)-Sq & target type
  async migrateToV4Gin() {
    const ginFlag = await this.getById("app_settings", "gin_schema_version");
    if (ginFlag && ginFlag.value === "4.0.0") return;

    const [issued, masterItems] = await Promise.all([
      this.getAll("issued_items"),
      this.getAll("master_items")
    ]);
    const usedNos = issued.map((i) => i.gin_no).filter(Boolean);

    for (const iss of issued) {
      let changed = false;
      if (!iss.gin_no) {
        const d = iss.date_issued || "2026-07-02";
        iss.gin_no = this.buildDatedDocNo("EPEGIN", d, usedNos);
        usedNos.push(iss.gin_no);
        changed = true;
      }
      if (!iss.issue_target_type) {
        iss.issue_target_type = "EMPLOYEE";
        iss.issue_target_name = iss.issued_to || "Staff";
        changed = true;
      }
      if (!iss.item_code) {
        const m = masterItems.find((x) => x.id === iss.item_id || x.item_name === iss.item_name);
        if (m) {
          iss.item_code = m.item_code || m.id;
          changed = true;
        }
      }
      if (changed) await this.put("issued_items", iss);
    }

    await this.put("app_settings", {
      key: "gin_schema_version",
      value: "4.0.0"
    });
  }

  // Migrate legacy Permanent & Returnable records to Temporary Issuance (GIN) with Long/Short-Term Loan & Term Period
  async migrateToV5TempIssuance() {
    const tempFlag = await this.getById("app_settings", "temp_issuance_schema_version");
    if (tempFlag && tempFlag.value === "5.0.0") return;

    const [tempList, issuedList, masterItems] = await Promise.all([
      this.getAll("permanent_returnable"),
      this.getAll("issued_items"),
      this.getAll("master_items")
    ]);
    const usedNos = [
      ...issuedList.map((i) => i.gin_no),
      ...tempList.map((t) => t.gin_no)
    ].filter(Boolean);

    for (const rec of tempList) {
      let changed = false;
      if (!rec.gin_no) {
        const d = rec.date_issued || "2026-07-10";
        rec.gin_no = this.buildDatedDocNo("EPEGIN", d, usedNos);
        usedNos.push(rec.gin_no);
        changed = true;
      }
      if (rec.issue_type !== "RETURNABLE_LONG" && rec.issue_type !== "RETURNABLE_SHORT") {
        rec.issue_type = "RETURNABLE_LONG";
        rec.description = "RETURNABLE (Long-Term Loan)";
        if (rec.status === "PERMANENTLY_ISSUED") rec.status = "PENDING";
        changed = true;
      }
      if (!rec.term_period) {
        rec.term_period = rec.issue_type === "RETURNABLE_SHORT" ? "14 Days" : "6 Months";
        changed = true;
      }
      if (!rec.issue_target_type) {
        rec.issue_target_type = "EMPLOYEE";
        rec.issue_target_name = rec.issued_to || "Staff";
        changed = true;
      }
      if (!rec.item_code) {
        const m = masterItems.find((x) => x.id === rec.item_id || x.item_name === rec.item_name);
        if (m) {
          rec.item_code = m.item_code || m.id;
          changed = true;
        }
      }
      if (changed) await this.put("permanent_returnable", rec);
    }

    await this.put("app_settings", {
      key: "temp_issuance_schema_version",
      value: "5.0.0"
    });
  }

  // Load customizable filter/taxonomy lists from app_settings into window.EPE_CONFIG
  async loadCustomConfigs() {
    if (!window.EPE_CONFIG) return;
    try {
      const [mp, hp, conds, stats] = await Promise.all([
        this.getById("app_settings", "config_major_parts"),
        this.getById("app_settings", "config_handling_points"),
        this.getById("app_settings", "config_conditions"),
        this.getById("app_settings", "config_statuses")
      ]);
      if (mp && Array.isArray(mp.value) && mp.value.length) window.EPE_CONFIG.MAJOR_PARTS = mp.value;
      if (hp && Array.isArray(hp.value) && hp.value.length) window.EPE_CONFIG.HANDLING_POINTS = hp.value;
      if (conds && Array.isArray(conds.value) && conds.value.length) window.EPE_CONFIG.CONDITIONS = conds.value;
      if (stats && Array.isArray(stats.value) && stats.value.length) window.EPE_CONFIG.STATUSES = stats.value;
    } catch (e) {
      console.warn("loadCustomConfigs warning:", e);
    }
  }

  async saveCustomConfig(key, value) {
    await this.put("app_settings", { key, value });
    await this.loadCustomConfigs();
    this.dispatchStorageChange("app_settings", "config_update", { key });
  }

  // Build EPE dated document reference: <PREFIX>(yy)(mm)(dd)-Sq
  buildDatedDocNo(prefix, dateStr, existingNumbers = []) {
    const cleanDate = dateStr && /^\d{4}-\d{2}-\d{2}/.test(dateStr) ? dateStr.slice(0, 10) : new Date().toISOString().slice(0, 10);
    const [yyyy, mm, dd] = cleanDate.split("-");
    const yy = yyyy.slice(-2);
    const base = `${prefix}${yy}${mm}${dd}-`;

    let maxSeq = 0;
    existingNumbers.forEach((num) => {
      if (typeof num === "string" && num.startsWith(base)) {
        const tail = parseInt(num.slice(base.length), 10);
        if (!isNaN(tail) && tail > maxSeq) maxSeq = tail;
      }
    });

    return `${base}${String(maxSeq + 1).padStart(2, "0")}`;
  }

  // Generate next reference number for any of the 7 Procurement Management document types
  async generateProcurementRefNo(docType, dateStr, customerRef5 = "") {
    const cleanDate = dateStr && /^\d{4}-\d{2}-\d{2}/.test(dateStr) ? dateStr.slice(0, 10) : new Date().toISOString().slice(0, 10);
    const yy = cleanDate.slice(2, 4);

    if (docType === "BOM") {
      const digits = String(customerRef5 || "").replace(/\D/g, "").slice(0, 5);
      const padded = (digits || "00001").padStart(5, "0");
      return `CRN${yy}${padded}-BOM`;
    }

    if (docType === "GTN") {
      const transfers = await this.getAll("warehouse_transfers");
      return this.buildDatedDocNo("EPEGTN", cleanDate, transfers.map((t) => t.transfer_no));
    }

    if (docType === "GIN") {
      const [issued, temp] = await Promise.all([
        this.getAll("issued_items"),
        this.getAll("permanent_returnable")
      ]);
      const allGinNos = [
        ...issued.map((i) => i.gin_no),
        ...temp.map((t) => t.gin_no)
      ].filter(Boolean);
      return this.buildDatedDocNo("EPEGIN", cleanDate, allGinNos);
    }

    const prefixMap = {
      MRF: "EPEMRF",
      DN: "EPEDN",
      GDN: "EPEGDN",
      GRN: "EPEGRN",
      GRT: "EPEGRT"
    };
    const prefix = prefixMap[docType] || `EPE${docType}`;
    const docs = await this.getAll("procurement_docs");
    const sameTypeNos = docs.filter((d) => d.doc_type === docType).map((d) => d.doc_no);
    return this.buildDatedDocNo(prefix, cleanDate, sameTypeNos);
  }

  // Fallback to LocalStorage if IndexedDB unavailable
  fallbackToLocalStorage() {
    this.useLocalStorage = true;
    if (!localStorage.getItem("eximus_master_items") && window.EXIMUS_PRELOADED_DATA) {
      const d = window.EXIMUS_PRELOADED_DATA;
      localStorage.setItem("eximus_master_items", JSON.stringify(d.master_items || []));
      localStorage.setItem("eximus_categories", JSON.stringify(d.categories || []));
      localStorage.setItem("eximus_locations", JSON.stringify(d.locations || []));
      localStorage.setItem("eximus_issued_items", JSON.stringify(d.issued_items || []));
      localStorage.setItem("eximus_permanent_returnable", JSON.stringify(d.permanent_returnable || []));
      localStorage.setItem("eximus_new_purchases", JSON.stringify(d.new_purchases || []));
      localStorage.setItem("eximus_stock_movements", JSON.stringify(d.stock_movements || []));
      localStorage.setItem("eximus_record_2026_07_01", JSON.stringify(d.record_2026_07_01 || []));
      localStorage.setItem("eximus_warehouses", JSON.stringify(d.warehouses || []));
      localStorage.setItem("eximus_warehouse_transfers", JSON.stringify(d.warehouse_transfers || []));
      localStorage.setItem("eximus_procurement_docs", JSON.stringify(d.procurement_docs || []));
    }
  }

  // Count records in store
  async count(storeName) {
    if (this.useLocalStorage) {
      const items = JSON.parse(localStorage.getItem(`eximus_${storeName}`) || "[]");
      return items.length;
    }

    return new Promise((resolve) => {
      try {
        const tx = this.db.transaction([storeName], "readonly");
        const store = tx.objectStore(storeName);
        const req = store.count();
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(0);
      } catch (e) {
        resolve(0);
      }
    });
  }

  // Get all records from store
  async getAll(storeName) {
    if (this.useLocalStorage) {
      return JSON.parse(localStorage.getItem(`eximus_${storeName}`) || "[]");
    }

    return new Promise((resolve, reject) => {
      try {
        const tx = this.db.transaction([storeName], "readonly");
        const store = tx.objectStore(storeName);
        const req = store.getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => reject(req.error);
      } catch (e) {
        reject(e);
      }
    });
  }

  // Get record by ID
  async getById(storeName, id) {
    if (this.useLocalStorage) {
      const items = JSON.parse(localStorage.getItem(`eximus_${storeName}`) || "[]");
      return items.find((i) => i.id === id || i.key === id) || null;
    }

    return new Promise((resolve, reject) => {
      try {
        const tx = this.db.transaction([storeName], "readonly");
        const store = tx.objectStore(storeName);
        const req = store.get(id);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      } catch (e) {
        reject(e);
      }
    });
  }

  // Put / Update record
  async put(storeName, item) {
    if (this.useLocalStorage) {
      const items = JSON.parse(localStorage.getItem(`eximus_${storeName}`) || "[]");
      const key = item.id || item.key;
      const idx = items.findIndex((i) => (i.id && i.id === key) || (i.key && i.key === key));
      if (idx >= 0) {
        items[idx] = item;
      } else {
        items.push(item);
      }
      localStorage.setItem(`eximus_${storeName}`, JSON.stringify(items));
      this.dispatchStorageChange(storeName, "put", item);
      return item;
    }

    return new Promise((resolve, reject) => {
      try {
        const tx = this.db.transaction([storeName], "readwrite");
        const store = tx.objectStore(storeName);
        const req = store.put(item);
        req.onsuccess = () => {
          this.dispatchStorageChange(storeName, "put", item);
          resolve(item);
        };
        req.onerror = () => reject(req.error);
      } catch (e) {
        reject(e);
      }
    });
  }

  // Add record (fails if exists for keyed store)
  async add(storeName, item) {
    if (this.useLocalStorage) {
      const items = JSON.parse(localStorage.getItem(`eximus_${storeName}`) || "[]");
      items.push(item);
      localStorage.setItem(`eximus_${storeName}`, JSON.stringify(items));
      this.dispatchStorageChange(storeName, "add", item);
      return item;
    }

    return new Promise((resolve, reject) => {
      try {
        const tx = this.db.transaction([storeName], "readwrite");
        const store = tx.objectStore(storeName);
        const req = store.add(item);
        req.onsuccess = () => {
          this.dispatchStorageChange(storeName, "add", item);
          resolve(item);
        };
        req.onerror = () => reject(req.error);
      } catch (e) {
        reject(e);
      }
    });
  }

  // Delete record by ID
  async delete(storeName, id) {
    if (this.useLocalStorage) {
      const items = JSON.parse(localStorage.getItem(`eximus_${storeName}`) || "[]");
      const filtered = items.filter((i) => i.id !== id && i.key !== id);
      localStorage.setItem(`eximus_${storeName}`, JSON.stringify(filtered));
      this.dispatchStorageChange(storeName, "delete", { id });
      return true;
    }

    return new Promise((resolve, reject) => {
      try {
        const tx = this.db.transaction([storeName], "readwrite");
        const store = tx.objectStore(storeName);
        const req = store.delete(id);
        req.onsuccess = () => {
          this.dispatchStorageChange(storeName, "delete", { id });
          resolve(true);
        };
        req.onerror = () => reject(req.error);
      } catch (e) {
        reject(e);
      }
    });
  }

  // Clear store
  async clear(storeName) {
    if (this.useLocalStorage) {
      localStorage.removeItem(`eximus_${storeName}`);
      this.dispatchStorageChange(storeName, "clear", null);
      return true;
    }

    return new Promise((resolve, reject) => {
      try {
        const tx = this.db.transaction([storeName], "readwrite");
        const store = tx.objectStore(storeName);
        const req = store.clear();
        req.onsuccess = () => {
          this.dispatchStorageChange(storeName, "clear", null);
          resolve(true);
        };
        req.onerror = () => reject(req.error);
      } catch (e) {
        reject(e);
      }
    });
  }

  // Save location photo
  async saveLocationPhoto(locationId, base64Data) {
    return this.put("location_photos", {
      location_id: locationId,
      photo_data: base64Data,
      updated_at: new Date().toISOString()
    });
  }

  // Get location photo
  async getLocationPhoto(locationId) {
    const res = await this.getById("location_photos", locationId);
    return res ? res.photo_data : "";
  }

  // Dispatch storage change event for reactive updates
  dispatchStorageChange(storeName, action, payload) {
    window.dispatchEvent(
      new CustomEvent("eximus:storage_changed", {
        detail: { storeName, action, payload }
      })
    );
  }

  // Stock Handling Centers (Warehouses / Head Office / Kelaniya / Branches / Projects)
  async getWarehouses() {
    const list = await this.getAll("warehouses");
    return list.sort((a, b) => (a.code || a.id).localeCompare(b.code || b.id));
  }

  async getWarehouseById(id) {
    return await this.getById("warehouses", id);
  }

  async saveWarehouse(wh) {
    if (!wh.id) wh.id = "CTR-" + Date.now();
    await this.put("warehouses", wh);
    this.dispatchStorageChange("warehouses", "save", wh);
    return wh;
  }

  async deleteWarehouse(id) {
    await this.delete("warehouses", id);
    this.dispatchStorageChange("warehouses", "delete", { id });
    return true;
  }

  async getWarehouseTransfers() {
    const list = await this.getAll("warehouse_transfers");
    return list.sort((a, b) => new Date(b.date || b.created_at || 0) - new Date(a.date || a.created_at || 0));
  }

  // Inter-Warehouse Stock Transfer Transaction
  async executeWarehouseTransfer(transferData) {
    const {
      from_warehouse_id,
      to_warehouse_id,
      item_id,
      quantity,
      authorized_by = "Store Admin",
      driver_info = "",
      notes = "",
      date = new Date().toISOString().split("T")[0]
    } = transferData;

    const qty = Number(quantity);
    if (!qty || qty <= 0) {
      throw new Error("Transfer quantity must be greater than zero.");
    }

    if (from_warehouse_id === to_warehouse_id) {
      throw new Error("Source warehouse and destination warehouse cannot be the same.");
    }

    // 1. Fetch item
    const item = await this.getById("master_items", item_id);
    if (!item) {
      throw new Error(`Item ${item_id} not found in master inventory.`);
    }

    // Ensure warehouse_stock structure exists
    if (!item.warehouse_stock) {
      item.warehouse_stock = {};
      item.warehouse_stock[item.center_id || item.warehouse_id || "CTR-HO-UP"] = Number(item.quantity) || 0;
    }

    const availableSrcStock = Number(item.warehouse_stock[from_warehouse_id] || 0);
    if (availableSrcStock < qty) {
      throw new Error(
        `Insufficient stock in source warehouse! Available: ${availableSrcStock} ${item.unit || "units"}, Requested: ${qty} ${item.unit || "units"}.`
      );
    }

    // 2. Fetch warehouse details
    const fromWh = (await this.getById("warehouses", from_warehouse_id)) || { name: from_warehouse_id };
    const toWh = (await this.getById("warehouses", to_warehouse_id)) || { name: to_warehouse_id };

    // 3. Deduct from source and add to destination
    item.warehouse_stock[from_warehouse_id] = availableSrcStock - qty;
    item.warehouse_stock[to_warehouse_id] = Number(item.warehouse_stock[to_warehouse_id] || 0) + qty;

    // Recalculate total quantity across all warehouses
    let totalQty = 0;
    for (const whKey in item.warehouse_stock) {
      totalQty += Number(item.warehouse_stock[whKey]) || 0;
    }
    item.quantity = totalQty;

    // Save updated item
    await this.put("master_items", item);

    // 4. Create Goods Transfer Record (EPEGTN(yy)(mm)(dd)-Sq)
    const trfDate = date || new Date().toISOString().split("T")[0];
    const trfId = "GTN-" + Date.now();
    const trfNumber = await this.generateProcurementRefNo("GTN", trfDate);

    const transferRecord = {
      id: trfId,
      transfer_no: trfNumber,
      date: trfDate,
      created_at: new Date().toISOString(),
      from_warehouse_id,
      from_warehouse_name: fromWh.name,
      to_warehouse_id,
      to_warehouse_name: toWh.name,
      item_id: item.id,
      item_code: item.item_code || "",
      item_name: item.item_name,
      category: item.category || "",
      quantity: qty,
      unit: item.unit || "Pcs",
      authorized_by,
      driver_info,
      notes,
      status: "COMPLETED"
    };

    await this.put("warehouse_transfers", transferRecord);

    // 5. Add to Stock Movements Audit Trail
    await this.add("stock_movements", {
      id: "MOV-" + Date.now(),
      timestamp: new Date().toISOString(),
      item_id: item.id,
      item_name: item.item_name,
      center_id: from_warehouse_id,
      to_center_id: to_warehouse_id,
      center_name: `${fromWh.name} → ${toWh.name}`,
      type: "WAREHOUSE_TRANSFER",
      quantity_change: 0,
      balance_after: totalQty,
      performed_by: authorized_by,
      reference_id: trfNumber,
      notes: `Goods Transfer (${trfNumber}): Moved ${qty} ${item.unit || "units"} from '${fromWh.name}' to '${toWh.name}'. Logistics: ${driver_info || "Direct Handover"}`
    });

    this.dispatchStorageChange("warehouse_transfers", "execute", transferRecord);
    this.dispatchStorageChange("master_items", "update", item);

    return transferRecord;
  }

  // Export full JSON database dump
  async exportFullJSON() {
    const backup = {
      system_info: {
        export_date: new Date().toISOString(),
        system: "EXIMIUS POWER AND ENERGY — EPE-INVENTORY [INVENTORY MANAGEMENT]",
        company: "EXIMIUS POWER AND ENERGY",
        version: "2.0.0"
      },
      warehouses: await this.getAll("warehouses"),
      warehouse_transfers: await this.getAll("warehouse_transfers"),
      procurement_docs: await this.getAll("procurement_docs"),
      categories: await this.getAll("categories"),
      locations: await this.getAll("locations"),
      master_items: await this.getAll("master_items"),
      record_2026_07_01: await this.getAll("record_2026_07_01"),
      issued_items: await this.getAll("issued_items"),
      permanent_returnable: await this.getAll("permanent_returnable"),
      new_purchases: await this.getAll("new_purchases"),
      stock_movements: await this.getAll("stock_movements"),
      location_photos: await this.getAll("location_photos"),
      app_settings: await this.getAll("app_settings")
    };

    return backup;
  }

  // Restore from JSON dump
  async restoreFullJSON(jsonData, mode = "replace") {
    if (!jsonData || !jsonData.master_items) {
      throw new Error("Invalid backup JSON format: 'master_items' array missing.");
    }

    if (mode === "replace") {
      await this.clear("master_items");
      await this.clear("categories");
      await this.clear("locations");
      await this.clear("warehouses");
      await this.clear("warehouse_transfers");
      await this.clear("procurement_docs");
      await this.clear("issued_items");
      await this.clear("permanent_returnable");
      await this.clear("new_purchases");
      await this.clear("stock_movements");
      await this.clear("record_2026_07_01");
      await this.clear("location_photos");
    }

    // Insert warehouses
    if (jsonData.warehouses) {
      for (const wh of jsonData.warehouses) await this.put("warehouses", wh);
    }

    // Insert warehouse transfers
    if (jsonData.warehouse_transfers) {
      for (const trf of jsonData.warehouse_transfers) await this.put("warehouse_transfers", trf);
    }

    // Insert procurement docs
    if (jsonData.procurement_docs) {
      for (const doc of jsonData.procurement_docs) await this.put("procurement_docs", doc);
    }

    // Insert categories
    if (jsonData.categories) {
      for (const cat of jsonData.categories) await this.put("categories", cat);
    }

    // Insert locations
    if (jsonData.locations) {
      for (const loc of jsonData.locations) await this.put("locations", loc);
    }

    // Insert master items
    if (jsonData.master_items) {
      for (const item of jsonData.master_items) await this.put("master_items", item);
    }

    // Insert issued items
    if (jsonData.issued_items) {
      for (const iss of jsonData.issued_items) await this.put("issued_items", iss);
    }

    // Insert permanent returnable
    if (jsonData.permanent_returnable) {
      for (const pr of jsonData.permanent_returnable) await this.put("permanent_returnable", pr);
    }

    // Insert new purchases
    if (jsonData.new_purchases) {
      for (const pur of jsonData.new_purchases) await this.put("new_purchases", pur);
    }

    // Insert movements
    if (jsonData.stock_movements) {
      for (const mov of jsonData.stock_movements) await this.put("stock_movements", mov);
    }

    // Insert photos
    if (jsonData.location_photos) {
      for (const p of jsonData.location_photos) await this.put("location_photos", p);
    }

    // Insert worksheet 1 records
    if (jsonData.record_2026_07_01) {
      for (const r of jsonData.record_2026_07_01) await this.add("record_2026_07_01", r);
    }

    // Record restore movement
    await this.add("stock_movements", {
      id: "MOV-" + Date.now(),
      timestamp: new Date().toISOString(),
      item_id: "BACKUP_RESTORE",
      item_name: "Full System JSON Restore",
      type: "BACKUP_RESTORE",
      quantity_change: 0,
      balance_after: 0,
      performed_by: "Administrator",
      reference_id: "JSON_RESTORE",
      notes: `Restored ${jsonData.master_items.length} master items using mode: ${mode}.`
    });

    // Auto-upgrade legacy backup snapshots to v2.0-v5.0 schemas if needed
    await this.migrateToV2Schema();
    await this.migrateToV3Procurement();
    await this.migrateToV4Gin();
    await this.migrateToV5TempIssuance();
    await this.loadCustomConfigs();

    this.dispatchStorageChange("all", "restore", null);
    return true;
  }

  // Reset to factory preloaded data
  async resetToFactoryData() {
    await this.clear("master_items");
    await this.clear("categories");
    await this.clear("locations");
    await this.clear("warehouses");
    await this.clear("warehouse_transfers");
    await this.clear("procurement_docs");
    await this.clear("issued_items");
    await this.clear("permanent_returnable");
    await this.clear("new_purchases");
    await this.clear("stock_movements");
    await this.clear("record_2026_07_01");
    await this.clear("location_photos");
    await this.clear("app_settings");

    await this.seedInitialData();
    this.dispatchStorageChange("all", "reset", null);
    return true;
  }
}

// Global Storage Instance
window.EximusStorage = new StorageEngine();

