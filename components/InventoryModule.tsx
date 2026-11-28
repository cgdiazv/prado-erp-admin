"use client";

import React, { useState, useMemo, useEffect, useRef } from "react";
import { InventoryItem, ItemLot, ItemSerial, Account } from "@/types/dashboard";
import { TableRowsSkeleton } from "@/components/Skeleton";
import {
  Package,
  Tag,
  Plus,
  Search,
  Download,
  CheckCircle2,
  Clock,
  AlertCircle,
  ChevronDown,
  Settings,
  Printer,
  FileSpreadsheet,
  Calendar,
  X,
  Layers,
  ImageIcon,
  Upload,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  FileText,
  Building2,
  ShieldCheck,
  Filter,
  Eye,
  SlidersHorizontal,
  RefreshCw,
  Pencil,
  Check,
  FileCheck,
  Trash2,
  Lock
} from "lucide-react";

interface InventoryModuleProps {
  inventory: InventoryItem[];
  setInventory?: React.Dispatch<React.SetStateAction<InventoryItem[]>>;
  onRefreshInventory?: () => Promise<void> | void;
  inventoryError?: string;
  accounts?: Account[];
  productCategories?: string[];
  onAddCategory?: (name: string) => Promise<boolean | any> | boolean | any;
  currentSubView?: "inventario" | "lotes" | "series";
  onChangeSubView?: (view: "inventario" | "lotes" | "series") => void;
  onBack?: () => void;
  autoOpenCreate?: boolean;
  onAutoOpenCreateConsumed?: () => void;
  formatCurrency?: (val: number) => string;
  loading?: boolean;
  companySettings?: {
    nombre?: string;
    nombreLegal?: string;
    taxId?: string;
    direccion?: string;
    telefono?: string;
    email?: string;
    [key: string]: any;
  };
  companyLogo?: string | null;
  hasStockControl?: boolean;
  onUpgradeClick?: () => void;
}

export type InventoryColumnKey =
  | "sku"
  | "description"
  | "category"
  | "tracking"
  | "quantity"
  | "cost"
  | "price"
  | "inventoryValue"
  | "actions";

export interface InventoryColumnDef {
  key: InventoryColumnKey;
  label: string;
}

export const INVENTORY_COLUMNS: InventoryColumnDef[] = [
  { key: "sku", label: "SKU / Código" },
  { key: "description", label: "Descripción del artículo" },
  { key: "category", label: "Categoría" },
  { key: "tracking", label: "Rastreo (Lote / Serie)" },
  { key: "quantity", label: "Existencias" },
  { key: "cost", label: "Costo promedio" },
  { key: "price", label: "Precio venta" },
  { key: "inventoryValue", label: "Valor inventario" },
  { key: "actions", label: "Acciones" },
];

export const DEFAULT_VISIBLE_COLUMNS: Record<InventoryColumnKey, boolean> = {
  sku: true,
  description: true,
  category: true,
  tracking: true,
  quantity: true,
  cost: true,
  price: true,
  inventoryValue: true,
  actions: true,
};

export default function InventoryModule({
  inventory: initialInventory,
  setInventory,
  onRefreshInventory,
  inventoryError = "",
  accounts = [],
  productCategories = [],
  onAddCategory,
  currentSubView = "inventario",
  onChangeSubView,
  onBack,
  autoOpenCreate = false,
  onAutoOpenCreateConsumed,
  formatCurrency = (val: number) => `$${Number(val || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
  loading = false,
  companySettings,
  companyLogo,
  hasStockControl = true,
  onUpgradeClick,
}: InventoryModuleProps) {
  // Local active sub-view state
  const [activeTab, setActiveTab] = useState<"inventario" | "lotes" | "series">(currentSubView);

  // Official Company Settings & Branding state with fallback fetch
  const [internalCompanySettings, setInternalCompanySettings] = useState<any>(companySettings || null);
  const [internalCompanyLogo, setInternalCompanyLogo] = useState<string | null>(companyLogo || null);

  useEffect(() => {
    if (companySettings) setInternalCompanySettings(companySettings);
    if (companyLogo) setInternalCompanyLogo(companyLogo);
  }, [companySettings, companyLogo]);

  useEffect(() => {
    if (!companySettings) {
      fetch("/api/company")
        .then((r) => r.json())
        .then((res) => {
          if (res.success && res.data) {
            setInternalCompanySettings(res.data);
            if (res.data.logoUrl && !internalCompanyLogo) {
              setInternalCompanyLogo(res.data.logoUrl);
            }
          }
        })
        .catch(() => {});
    }
  }, [companySettings, internalCompanyLogo]);

  // Símbolo de moneda dinámico tomado de la configuración del sistema
  const currencySymbol = useMemo(() => {
    try {
      const formatted = formatCurrency(0);
      const symbolMatch = formatted.match(/^([^\d\s-]+)/);
      if (symbolMatch && symbolMatch[1]) {
        return symbolMatch[1];
      }
    } catch {}
    try {
      const appSettings: any = internalCompanySettings?.appSettings;
      const main = appSettings?.monedas?.monedaPrincipal || "";
      if (main.includes("HNL") || main.includes("(L)") || main.includes("Lempira")) return "L";
      if (main.includes("EUR") || main.includes("(€)") || main.includes("Euro")) return "€";
      if (main.includes("USD") || main.includes("($)") || main.includes("Dólar")) return "$";
    } catch {}
    try {
      if (typeof window !== "undefined") {
        const saved = localStorage.getItem("wayne_monedas_settings");
        if (saved) {
          const parsed = JSON.parse(saved);
          const main = parsed?.monedaPrincipal || "";
          if (main.includes("HNL") || main.includes("(L)") || main.includes("Lempira")) return "L";
          if (main.includes("EUR") || main.includes("(€)") || main.includes("Euro")) return "€";
          if (main.includes("USD") || main.includes("($)") || main.includes("Dólar")) return "$";
        }
      }
    } catch {}
    return "$";
  }, [formatCurrency, internalCompanySettings]);

  // Printable Report State & Configuration
  const [showPrintReportModal, setShowPrintReportModal] = useState(false);
  const [printReportType, setPrintReportType] = useState<"inventario" | "lotes" | "series">("inventario");
  const [printReportScope, setPrintReportScope] = useState<"filtrados" | "todos" | "con-stock" | "bajo-stock">("filtrados");
  const [printIncludeValuation, setPrintIncludeValuation] = useState(true);
  const [printPhysicalCountMode, setPrintPhysicalCountMode] = useState(false);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);

  const openPrintReport = (type?: "inventario" | "lotes" | "series") => {
    setPrintReportType(type || activeTab);
    setShowPrintReportModal(true);
  };

  useEffect(() => {
    if (currentSubView) {
      setActiveTab(currentSubView);
    }
  }, [currentSubView]);

  const handleTabChange = (tab: "inventario" | "lotes" | "series") => {
    setActiveTab(tab);
    if (onChangeSubView) {
      onChangeSubView(tab);
    }
  };

  // Local inventory mirror for immediate optimistic UI updates
  const [localInventory, setLocalInventory] = useState<InventoryItem[]>(initialInventory);
  const [inventoryRefreshing, setInventoryRefreshing] = useState(false);
  const [inventoryRefreshError, setInventoryRefreshError] = useState("");
  useEffect(() => {
    setLocalInventory(initialInventory);
  }, [initialInventory]);

  const refreshInventory = async () => {
    if (!onRefreshInventory) return;
    setInventoryRefreshing(true);
    setInventoryRefreshError("");
    try {
      await onRefreshInventory();
    } catch (error) {
      console.error("Error refreshing inventory:", error);
      setInventoryRefreshError(
        error instanceof Error ? error.message : "No se pudo actualizar el catálogo de productos."
      );
    } finally {
      setInventoryRefreshing(false);
    }
  };

  // Filters for Catalog
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState<"todos" | "con-stock" | "bajo-stock" | "macola">("todos");
  const [selectedCategory, setSelectedCategory] = useState<string>("todas");

  // Filters for Lotes
  const [lotesFilter, setLotesFilter] = useState<"todos" | "vencidos" | "por-vencer" | "vigentes">("todos");
  const [lotesSearch, setLotesSearch] = useState("");

  // Filters for Serials
  const [seriesFilterView, setSeriesFilterView] = useState("TODOS");
  const [seriesSearchView, setSeriesSearchView] = useState("");

  // New Product Drawer State
  const [showNewProductDrawer, setShowNewProductDrawer] = useState(false);
  const [showProductSaveDropdown, setShowProductSaveDropdown] = useState(false);
  const [productDrawerLoading, setProductDrawerLoading] = useState(false);
  const [productDrawerSuccess, setProductDrawerSuccess] = useState("");
  const [productSectionsOpen, setProductSectionsOpen] = useState({
    basic: true,
    sales: true,
    purchases: false,
  });

  const defaultProductForm = {
    name: "",
    type: "Servicio",
    sku: "",
    category: "",
    isSold: true,
    salesDescription: "",
    price: 0,
    price2: 0,
    price3: 0,
    incomeAccountId: "7000",
    isPurchased: false,
    purchaseDescription: "",
    cost: 0,
    expenseAccountId: "5000",
    imageUrl: "",
  };
  const [newProductForm, setNewProductForm] = useState(defaultProductForm);
  const [imageUploading, setImageUploading] = useState(false);
  const [imageUploadError, setImageUploadError] = useState("");

  // Edit Product Modal State
  const [editingProduct, setEditingProduct] = useState<InventoryItem | null>(null);
  const [productForm, setProductForm] = useState({
    sku: "",
    description: "",
    quantity: 0,
    cost: 0,
    price: 0,
    price2: 0,
    price3: 0,
    isSold: true,
    trackingType: "NONE",
    category: "",
    imageUrl: "",
  });

  // Local product categories list for instant optimistic updates
  const [localCategories, setLocalCategories] = useState<string[]>(productCategories);
  useEffect(() => {
    if (productCategories && productCategories.length > 0) {
      setLocalCategories((prev) => {
        const set = new Set([...prev, ...productCategories]);
        return Array.from(set).sort((a, b) => a.localeCompare(b));
      });
    }
  }, [productCategories]);

  // Quick Category Creation State
  const [quickCategoryInputNewProduct, setQuickCategoryInputNewProduct] = useState(false);
  const [quickCategoryInputEditProduct, setQuickCategoryInputEditProduct] = useState(false);
  const [showCatalogCategoryModal, setShowCatalogCategoryModal] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [categorySaving, setCategorySaving] = useState(false);
  const [categoryError, setCategoryError] = useState("");

  const handleCreateCategory = async (target: "new" | "edit" | "filter") => {
    const trimmed = newCategoryName.trim();
    if (!trimmed) {
      setCategoryError("El nombre no puede estar vacío");
      return;
    }
    setCategorySaving(true);
    setCategoryError("");
    try {
      if (onAddCategory) {
        const ok = await onAddCategory(trimmed);
        if (!ok) throw new Error("No se pudo guardar la categoría");
      } else {
        const res = await fetch("/api/product-categories", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: trimmed }),
        });
        const json = await res.json();
        if (!json.success) throw new Error(json.error || "Error al crear la categoría");
      }

      setLocalCategories((prev) => {
        if (!prev.includes(trimmed)) {
          return [...prev, trimmed].sort((a, b) => a.localeCompare(b));
        }
        return prev;
      });

      if (target === "new") {
        setNewProductForm((prev) => ({ ...prev, category: trimmed }));
        setQuickCategoryInputNewProduct(false);
      } else if (target === "edit") {
        setProductForm((prev) => ({ ...prev, category: trimmed }));
        setQuickCategoryInputEditProduct(false);
      } else if (target === "filter") {
        setSelectedCategory(trimmed);
      }

      setNewCategoryName("");
    } catch (err: any) {
      setCategoryError(err.message || "Error al crear la categoría");
    } finally {
      setCategorySaving(false);
    }
  };
  const [modalLoading, setModalLoading] = useState(false);
  const [modalError, setModalError] = useState("");
  const [modalSuccess, setModalSuccess] = useState("");

  // Lotes Modal State
  const [activeLotItem, setActiveLotItem] = useState<InventoryItem | null>(null);
  const [showLotModal, setShowLotModal] = useState(false);
  const [lotList, setLotList] = useState<ItemLot[]>([]);
  const [lotLoading, setLotLoading] = useState(false);
  const [lotError, setLotError] = useState("");
  const [lotSuccess, setLotSuccess] = useState("");
  const [newLotForm, setNewLotForm] = useState({
    lotNumber: "",
    quantity: 0,
    manufactureDate: "",
    expirationDate: "",
    notes: "",
  });

  // Serials Modal State
  const [activeSerialItem, setActiveSerialItem] = useState<InventoryItem | null>(null);
  const [showSerialModal, setShowSerialModal] = useState(false);
  const [serialList, setSerialList] = useState<ItemSerial[]>([]);
  const [serialLoading, setSerialLoading] = useState(false);
  const [serialError, setSerialError] = useState("");
  const [serialSuccess, setSerialSuccess] = useState("");
  const [serialInputMode, setSerialInputMode] = useState<"single" | "bulk">("single");
  const [singleSerialForm, setSingleSerialForm] = useState({
    serialNumber: "",
    status: "DISPONIBLE",
    notes: "",
  });
  const [bulkSerialText, setBulkSerialText] = useState("");

  // Handle external autoOpenCreate trigger
  useEffect(() => {
    if (autoOpenCreate) {
      setShowNewProductDrawer(true);
      if (onAutoOpenCreateConsumed) {
        onAutoOpenCreateConsumed();
      }
    }
  }, [autoOpenCreate, onAutoOpenCreateConsumed]);

  // Derived: All Lots
  const allLots = useMemo(() => {
    const list: {
      lot: ItemLot;
      item: InventoryItem;
      daysLeft: number | null;
      status: "vencido" | "por-vencer" | "vigente" | "sin-fecha";
    }[] = [];

    localInventory.forEach((item) => {
      if (item.lots && item.lots.length > 0) {
        item.lots.forEach((lot) => {
          const expDate = lot.expirationDate ? new Date(lot.expirationDate) : null;
          const today = new Date();
          const daysLeft = expDate ? Math.ceil((expDate.getTime() - today.getTime()) / (1000 * 3600 * 24)) : null;

          let status: "vencido" | "por-vencer" | "vigente" | "sin-fecha" = "sin-fecha";
          if (daysLeft !== null) {
            if (daysLeft < 0) status = "vencido";
            else if (daysLeft <= 30) status = "por-vencer";
            else status = "vigente";
          }

          list.push({ lot, item, daysLeft, status });
        });
      }
    });

    return list;
  }, [localInventory]);

  const filteredAllLots = useMemo(() => {
    return allLots.filter((entry) => {
      const q = lotesSearch.toLowerCase();
      const matchesSearch =
        !q ||
        entry.lot.lotNumber.toLowerCase().includes(q) ||
        entry.item.sku.toLowerCase().includes(q) ||
        entry.item.description.toLowerCase().includes(q);

      const matchesFilter =
        lotesFilter === "todos" ||
        (lotesFilter === "vencidos" && entry.status === "vencido") ||
        (lotesFilter === "por-vencer" && entry.status === "por-vencer") ||
        (lotesFilter === "vigentes" && entry.status === "vigente");

      return matchesSearch && matchesFilter;
    });
  }, [allLots, lotesSearch, lotesFilter]);

  // Derived: All Serials
  const allSerials = useMemo(() => {
    const list: {
      serial: ItemSerial;
      item: InventoryItem;
    }[] = [];

    localInventory.forEach((item) => {
      if (item.serials && item.serials.length > 0) {
        item.serials.forEach((serial) => {
          list.push({ serial, item });
        });
      }
    });

    return list;
  }, [localInventory]);

  const filteredAllSerials = useMemo(() => {
    return allSerials.filter((entry) => {
      const q = seriesSearchView.toLowerCase();
      const matchesSearch =
        !q ||
        entry.serial.serialNumber.toLowerCase().includes(q) ||
        entry.item.sku.toLowerCase().includes(q) ||
        entry.item.description.toLowerCase().includes(q);

      const matchesFilter =
        seriesFilterView === "TODOS" || entry.serial.status === seriesFilterView;

      return matchesSearch && matchesFilter;
    });
  }, [allSerials, seriesSearchView, seriesFilterView]);

  // Filtered Catalog
  const filteredInventory = useMemo(() => {
    return localInventory.filter((i) => {
      const matchesSearch =
        !search ||
        i.sku.toLowerCase().includes(search.toLowerCase()) ||
        i.description.toLowerCase().includes(search.toLowerCase()) ||
        (i.category && i.category.toLowerCase().includes(search.toLowerCase()));

      if (!matchesSearch) return false;

      if (filterType === "con-stock") return i.quantity > 0;
      if (filterType === "bajo-stock") return i.quantity <= 5;
      if (filterType === "macola") return Boolean(i.sku && i.sku.trim() !== "");

      if (selectedCategory !== "todas") {
        if (selectedCategory === "sin-categoria") {
          return !i.category || i.category.trim() === "";
        }
        return (i.category || "").toLowerCase() === selectedCategory.toLowerCase();
      }

      return true;
    });
  }, [localInventory, search, filterType, selectedCategory]);

  // Pagination State for Inventory Catalog
  const [pageSize, setPageSize] = useState<number | "all">(50);
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Reset page when filters or page size change
  useEffect(() => {
    setCurrentPage(1);
  }, [search, filterType, selectedCategory, pageSize]);

  const totalCatalogItems = filteredInventory.length;
  const totalPages = pageSize === "all" ? 1 : Math.max(1, Math.ceil(totalCatalogItems / pageSize));
  const safeCurrentPage = Math.min(Math.max(1, currentPage), totalPages);

  const paginatedInventory = useMemo(() => {
    if (pageSize === "all") return filteredInventory;
    const start = (safeCurrentPage - 1) * pageSize;
    return filteredInventory.slice(start, start + pageSize);
  }, [filteredInventory, safeCurrentPage, pageSize]);

  // Selection State for Inventory Table Rows
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);
  const headerCheckboxRef = useRef<HTMLInputElement>(null);

  const selectedSet = useMemo(() => new Set(selectedItemIds), [selectedItemIds]);

  const allPageSelected = useMemo(() => {
    if (paginatedInventory.length === 0) return false;
    return paginatedInventory.every((item) => selectedSet.has(item.id));
  }, [paginatedInventory, selectedSet]);

  const somePageSelected = useMemo(() => {
    return paginatedInventory.some((item) => selectedSet.has(item.id));
  }, [paginatedInventory, selectedSet]);

  useEffect(() => {
    if (headerCheckboxRef.current) {
      headerCheckboxRef.current.indeterminate = !allPageSelected && somePageSelected;
    }
  }, [allPageSelected, somePageSelected]);

  const toggleSelectAllPage = () => {
    if (allPageSelected) {
      const pageIdSet = new Set(paginatedInventory.map((i) => i.id));
      setSelectedItemIds((prev) => prev.filter((id) => !pageIdSet.has(id)));
    } else {
      const combined = new Set([...selectedItemIds, ...paginatedInventory.map((i) => i.id)]);
      setSelectedItemIds(Array.from(combined));
    }
  };

  const toggleSelectItem = (id: string) => {
    setSelectedItemIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  // Column Selection State
  const [visibleColumns, setVisibleColumns] = useState<Record<InventoryColumnKey, boolean>>(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem("prado_inventory_visible_columns");
        if (saved) {
          return { ...DEFAULT_VISIBLE_COLUMNS, ...JSON.parse(saved) };
        }
      } catch {
        // fallback
      }
    }
    return DEFAULT_VISIBLE_COLUMNS;
  });
  const [showColumnSelector, setShowColumnSelector] = useState(false);
  const columnSelectorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      localStorage.setItem("prado_inventory_visible_columns", JSON.stringify(visibleColumns));
    } catch {
      // fallback
    }
  }, [visibleColumns]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (columnSelectorRef.current && !columnSelectorRef.current.contains(event.target as Node)) {
        setShowColumnSelector(false);
      }
    };
    if (showColumnSelector) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [showColumnSelector]);

  const toggleColumn = (key: InventoryColumnKey) => {
    setVisibleColumns((prev) => {
      if (prev[key]) {
        const activeCount = Object.values(prev).filter(Boolean).length;
        if (activeCount <= 1) return prev;
      }
      return { ...prev, [key]: !prev[key] };
    });
  };

  const resetVisibleColumns = () => {
    setVisibleColumns(DEFAULT_VISIBLE_COLUMNS);
  };

  const effectiveVisibleColumns = useMemo(() => {
    if (!hasStockControl) {
      return {
        ...visibleColumns,
        tracking: false,
        quantity: false,
        cost: false,
        inventoryValue: false,
      };
    }
    return visibleColumns;
  }, [hasStockControl, visibleColumns]);

  const visibleColumnCount = useMemo(() => {
    return 1 + Object.values(effectiveVisibleColumns).filter(Boolean).length;
  }, [effectiveVisibleColumns]);

  // Bulk Delete State & Handlers
  const [showDeleteBulkModal, setShowDeleteBulkModal] = useState(false);
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);
  const [bulkDeleteError, setBulkDeleteError] = useState("");

  const selectedPreviewItems = useMemo(() => {
    if (selectedItemIds.length === 0) return [];
    const previewIds = new Set(selectedItemIds.slice(0, 5));
    return localInventory.filter((item) => previewIds.has(item.id));
  }, [selectedItemIds, localInventory]);

  const handleConfirmBulkDelete = async () => {
    if (selectedItemIds.length === 0) return;
    setIsBulkDeleting(true);
    setBulkDeleteError("");
    try {
      const res = await fetch("/api/inventory", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: selectedItemIds }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Error al eliminar los artículos seleccionados");
      }
      const deletedSet = new Set(selectedItemIds);
      setLocalInventory((prev) => prev.filter((item) => !deletedSet.has(item.id)));
      if (setInventory) {
        setInventory((prev) => prev.filter((item) => !deletedSet.has(item.id)));
      }
      setSelectedItemIds([]);
      setShowDeleteBulkModal(false);
      if (onRefreshInventory) {
        await onRefreshInventory();
      }
    } catch (err: any) {
      setBulkDeleteError(err.message || "Error al eliminar los artículos seleccionados");
    } finally {
      setIsBulkDeleting(false);
    }
  };

  const handleExportInventoryCsv = (onlySelected: boolean = false) => {
    const targetItems = onlySelected && selectedItemIds.length > 0
      ? filteredInventory.filter((item) => selectedSet.has(item.id))
      : filteredInventory;

    if (targetItems.length === 0) {
      alert("No hay artículos en la lista para exportar.");
      return;
    }
    const headers = ["SKU", "Descripcion", "Categoria", "Rastreo", "Existencias", "Costo", "Precio", "Valor_Inventario"];
    const rows = targetItems.map((item) => [
      `"${item.sku.replace(/"/g, '""')}"`,
      `"${item.description.replace(/"/g, '""')}"`,
      `"${(item.category || "").replace(/"/g, '""')}"`,
      `"${item.trackingType || "NONE"}"`,
      item.quantity,
      item.cost,
      item.price,
      (item.quantity * item.cost).toFixed(2),
    ]);
    const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    const prefix = onlySelected ? "Articulos_Seleccionados" : "Catalogo_Inventario";
    link.setAttribute("download", `${prefix}_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Items for the Inventory Report
  const reportInventoryItems = useMemo(() => {
    if (printReportScope === "todos") return localInventory;
    if (printReportScope === "con-stock") return localInventory.filter((i) => i.quantity > 0);
    if (printReportScope === "bajo-stock") return localInventory.filter((i) => i.quantity <= 5);
    return filteredInventory;
  }, [printReportScope, localInventory, filteredInventory]);

  // Items for the Lotes Report
  const reportLotsItems = useMemo(() => {
    if (printReportScope === "todos") return allLots;
    if (printReportScope === "con-stock") return allLots.filter((l) => l.lot.quantity > 0);
    if (printReportScope === "bajo-stock") return allLots.filter((l) => l.status === "por-vencer" || l.status === "vencido");
    return filteredAllLots;
  }, [printReportScope, allLots, filteredAllLots]);

  // Items for the Series Report
  const reportSerialsItems = useMemo(() => {
    if (printReportScope === "todos") return allSerials;
    if (printReportScope === "con-stock") return allSerials.filter((s) => s.serial.status === "DISPONIBLE");
    return filteredAllSerials;
  }, [printReportScope, allSerials, filteredAllSerials]);

  // Inventory Report Metrics
  const invStats = useMemo(() => {
    const totalItems = reportInventoryItems.length;
    const totalUnits = reportInventoryItems.reduce((acc, i) => acc + (Number(i.quantity) || 0), 0);
    const totalCostValue = reportInventoryItems.reduce((acc, i) => acc + ((Number(i.quantity) || 0) * (Number(i.cost) || 0)), 0);
    const totalRetailValue = reportInventoryItems.reduce((acc, i) => acc + ((Number(i.quantity) || 0) * (Number(i.price) || 0)), 0);
    const potentialGrossProfit = totalRetailValue - totalCostValue;
    const grossMarginPct = totalRetailValue > 0 ? ((potentialGrossProfit / totalRetailValue) * 100).toFixed(1) : "0.0";
    return { totalItems, totalUnits, totalCostValue, totalRetailValue, potentialGrossProfit, grossMarginPct };
  }, [reportInventoryItems]);

  // Lots Report Metrics
  const lotsStats = useMemo(() => {
    const totalLots = reportLotsItems.length;
    const totalUnits = reportLotsItems.reduce((acc, l) => acc + (Number(l.lot.quantity) || 0), 0);
    const vigentes = reportLotsItems.filter((l) => l.status === "vigente").length;
    const porVencer = reportLotsItems.filter((l) => l.status === "por-vencer").length;
    const vencidos = reportLotsItems.filter((l) => l.status === "vencido").length;
    const totalCostValue = reportLotsItems.reduce((acc, l) => acc + ((Number(l.lot.quantity) || 0) * (Number(l.item.cost) || 0)), 0);
    return { totalLots, totalUnits, vigentes, porVencer, vencidos, totalCostValue };
  }, [reportLotsItems]);

  // Serials Report Metrics
  const serialsStats = useMemo(() => {
    const totalSerials = reportSerialsItems.length;
    const disponibles = reportSerialsItems.filter((s) => s.serial.status === "DISPONIBLE").length;
    const vendidos = reportSerialsItems.filter((s) => s.serial.status === "VENDIDO").length;
    const otros = reportSerialsItems.filter((s) => s.serial.status !== "DISPONIBLE" && s.serial.status !== "VENDIDO").length;
    return { totalSerials, disponibles, vendidos, otros };
  }, [reportSerialsItems]);

  // PDF Download Handler
  const handleDownloadReportPdf = async () => {
    setIsGeneratingPdf(true);
    try {
      const printableElem = document.getElementById("printable-inventory-report-content");
      if (!printableElem) {
        window.print();
        return;
      }

      const wrapper = document.createElement("div");
      wrapper.style.position = "fixed";
      wrapper.style.left = "-9999px";
      wrapper.style.top = "0";
      wrapper.style.width = "1100px";
      wrapper.style.background = "#ffffff";
      wrapper.style.color = "#000000";
      wrapper.style.zIndex = "-9999";

      const clone = printableElem.cloneNode(true) as HTMLElement;
      clone.style.display = "block";
      clone.style.width = "100%";
      clone.style.background = "#ffffff";
      clone.style.color = "#000000";
      clone.style.padding = "32px";
      clone.style.boxSizing = "border-box";

      wrapper.appendChild(clone);
      document.body.appendChild(wrapper);

      const html2canvasModule = await import("html2canvas");
      const html2canvas = html2canvasModule.default || html2canvasModule;
      const { jsPDF } = await import("jspdf");

      const canvas = await html2canvas(clone, {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: "#ffffff",
        windowWidth: 1100,
      });

      document.body.removeChild(wrapper);

      const imgData = canvas.toDataURL("image/jpeg", 0.95);
      const pdf = new jsPDF({
        orientation: "landscape",
        unit: "mm",
        format: "letter",
      });

      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      const imgHeight = (canvas.height * pdfWidth) / canvas.width;

      let position = 0;
      pdf.addImage(imgData, "JPEG", 0, position, pdfWidth, imgHeight);
      let heightLeft = imgHeight - pdfHeight;

      while (heightLeft > 5) {
        position -= pdfHeight;
        pdf.addPage();
        pdf.addImage(imgData, "JPEG", 0, position, pdfWidth, imgHeight);
        heightLeft -= pdfHeight;
      }

      const dateStr = new Date().toISOString().slice(0, 10);
      const prefix =
        printReportType === "lotes"
          ? "Reporte_Lotes_FEFO"
          : printReportType === "series"
          ? "Reporte_Series_Trazabilidad"
          : "Reporte_Inventario_Valorizado";
      pdf.save(`${prefix}_${dateStr}.pdf`);
    } catch (error) {
      console.error("Error al generar PDF del reporte:", error);
      window.print();
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  // Handlers for Products
  const uploadProductImage = async (file: File): Promise<string | null> => {
    setImageUploadError("");
    setImageUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/inventory/upload-image", { method: "POST", body: fd });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || "Error al subir la imagen");
      return json.data.url as string;
    } catch (err: any) {
      setImageUploadError(err.message || "Error al subir la imagen");
      return null;
    } finally {
      setImageUploading(false);
    }
  };

  const handleCreateProduct = async (e?: React.FormEvent, createAnother: boolean = false) => {
    if (e) e.preventDefault();
    if (!newProductForm.name.trim()) return;

    setProductDrawerLoading(true);
    try {
      const generatedSku = newProductForm.sku.trim() || `SKU-${Date.now().toString().slice(-6)}`;
      const descriptionText = `${newProductForm.name.trim()}${newProductForm.salesDescription ? ` - ${newProductForm.salesDescription.trim()}` : ""}`;

      const res = await fetch("/api/inventory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sku: generatedSku,
          description: descriptionText,
          quantity: newProductForm.type === "Servicio" ? 1 : 10,
          cost: newProductForm.cost || 0,
          price: newProductForm.price || 0,
          price2: newProductForm.price2 || 0,
          price3: newProductForm.price3 || 0,
          isSold: newProductForm.isSold,
          category: newProductForm.category || null,
          imageUrl: newProductForm.imageUrl || null,
        }),
      });

      const json = await res.json();
      if (json.success && json.data) {
        setLocalInventory((prev) => [...prev, json.data]);
        if (onRefreshInventory) await onRefreshInventory();
        setProductDrawerSuccess("¡Producto / servicio registrado correctamente!");
        setTimeout(() => setProductDrawerSuccess(""), 4000);

        if (createAnother) {
          setNewProductForm({ ...defaultProductForm });
        } else {
          setShowNewProductDrawer(false);
        }
      } else {
        alert(json.error || "Error al crear el producto en la base de datos");
      }
    } catch (err) {
      console.error("Error creating product:", err);
    } finally {
      setProductDrawerLoading(false);
    }
  };

  const handleOpenEditProduct = (prod: InventoryItem) => {
    setEditingProduct(prod);
    setProductForm({
      sku: prod.sku,
      description: prod.description,
      quantity: prod.quantity,
      cost: prod.cost,
      price: prod.price,
      price2: prod.price2 ?? 0,
      price3: prod.price3 ?? 0,
      isSold: prod.isSold !== false,
      trackingType: prod.trackingType || "NONE",
      category: prod.category || "",
      imageUrl: prod.imageUrl || "",
    });
    setImageUploadError("");
    setModalError("");
    setModalSuccess("");
  };

  const handleSaveEditProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    setModalLoading(true);
    setModalError("");
    setModalSuccess("");
    try {
      const res = await fetch(`/api/inventory/${editingProduct.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(productForm),
      });
      const json = await res.json();
      if (json.success && json.data) {
        setLocalInventory((prev) =>
          prev.map((item) => (item.id === editingProduct.id ? { ...item, ...json.data } : item))
        );
      } else {
        setLocalInventory((prev) =>
          prev.map((item) => (item.id === editingProduct.id ? { ...item, ...productForm } : item))
        );
      }
      if (onRefreshInventory) await onRefreshInventory();
      setModalSuccess("¡Producto de inventario actualizado correctamente!");
      setTimeout(() => {
        setEditingProduct(null);
        setModalSuccess("");
      }, 1000);
    } catch (err: any) {
      setModalError(err.message || "Error al actualizar producto");
    } finally {
      setModalLoading(false);
    }
  };

  const handleDeleteProduct = async () => {
    if (!editingProduct) return;
    if (
      !confirm(
        `¿Eliminar el artículo "${editingProduct.description || editingProduct.sku}"? Esta acción no se puede deshacer.`
      )
    )
      return;
    setModalLoading(true);
    setModalError("");
    try {
      const res = await fetch(`/api/inventory/${editingProduct.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Error al eliminar artículo de inventario");
      }
      setLocalInventory((prev) => prev.filter((item) => item.id !== editingProduct.id));
      if (setInventory) {
        setInventory((prev) => prev.filter((item) => item.id !== editingProduct.id));
      }
      if (onRefreshInventory) await onRefreshInventory();
      setModalSuccess("¡Artículo de inventario eliminado!");
      setTimeout(() => {
        setEditingProduct(null);
        setModalSuccess("");
      }, 1000);
    } catch (err: any) {
      setModalError(err.message || "Error al eliminar artículo de inventario");
    } finally {
      setModalLoading(false);
    }
  };

  // Handlers for Lots
  const openLotManagementModal = async (item: InventoryItem) => {
    setActiveLotItem(item);
    setShowLotModal(true);
    setLotLoading(true);
    setLotError("");
    setLotSuccess("");
    try {
      const res = await fetch(`/api/inventory/${item.id}/lots`);
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setLotList(json.data);
      } else {
        setLotList(item.lots || []);
      }
    } catch (err) {
      console.error("Error loading lots:", err);
      setLotList(item.lots || []);
    } finally {
      setLotLoading(false);
    }
  };

  const handleCreateLot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeLotItem || !newLotForm.lotNumber) return;
    setLotLoading(true);
    setLotError("");
    setLotSuccess("");
    try {
      const res = await fetch(`/api/inventory/${activeLotItem.id}/lots`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newLotForm),
      });
      const json = await res.json();
      if (json.success && json.data) {
        const updatedLots = [...lotList, json.data];
        setLotList(updatedLots);
        const newTotalQty = lotList.reduce((acc, l) => acc + l.quantity, 0) + Number(newLotForm.quantity);
        setLocalInventory((prev) =>
          prev.map((i) =>
            i.id === activeLotItem.id
              ? { ...i, quantity: newTotalQty, trackingType: "LOT", lots: updatedLots }
              : i
          )
        );
        if (onRefreshInventory) await onRefreshInventory();
        setLotSuccess(`Lote ${newLotForm.lotNumber} agregado con éxito.`);
        setNewLotForm({ lotNumber: "", quantity: 0, manufactureDate: "", expirationDate: "", notes: "" });
      } else {
        setLotError(json.error || "Error al agregar el lote");
      }
    } catch (err: any) {
      setLotError(err.message || "Error al conectar con la API de lotes");
    } finally {
      setLotLoading(false);
    }
  };

  const handleDeleteLot = async (lotId: string) => {
    if (!activeLotItem) return;
    try {
      const res = await fetch(`/api/inventory/lots/${lotId}`, { method: "DELETE" });
      if (res.ok) {
        const updatedLots = lotList.filter((l) => l.id !== lotId);
        setLotList(updatedLots);
        const newTotalQty = updatedLots.reduce((acc, l) => acc + l.quantity, 0);
        setLocalInventory((prev) =>
          prev.map((i) => (i.id === activeLotItem.id ? { ...i, quantity: newTotalQty, lots: updatedLots } : i))
        );
        if (onRefreshInventory) await onRefreshInventory();
      }
    } catch (err) {
      console.error("Error deleting lot:", err);
    }
  };

  // Handlers for Serials
  const openSerialManagementModal = async (item: InventoryItem) => {
    setActiveSerialItem(item);
    setShowSerialModal(true);
    setSerialLoading(true);
    setSerialError("");
    setSerialSuccess("");
    try {
      const res = await fetch(`/api/inventory/${item.id}/serials`);
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setSerialList(json.data);
      } else {
        setSerialList(item.serials || []);
      }
    } catch (err) {
      console.error("Error loading serials:", err);
      setSerialList(item.serials || []);
    } finally {
      setSerialLoading(false);
    }
  };

  const handleCreateSerial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSerialItem) return;
    setSerialLoading(true);
    setSerialError("");
    setSerialSuccess("");
    try {
      const payload =
        serialInputMode === "bulk"
          ? { serialNumber: bulkSerialText }
          : { ...singleSerialForm };

      const res = await fetch(`/api/inventory/${activeSerialItem.id}/serials`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        const updatedSerials = [...serialList, ...json.data];
        setSerialList(updatedSerials);
        const availCount = updatedSerials.filter((s) => s.status === "DISPONIBLE").length;
        setLocalInventory((prev) =>
          prev.map((i) =>
            i.id === activeSerialItem.id
              ? { ...i, quantity: availCount, trackingType: "SERIAL", serials: updatedSerials }
              : i
          )
        );
        if (onRefreshInventory) await onRefreshInventory();
        setSerialSuccess(`Se agregaron ${json.addedCount || json.data.length} números de serie.`);
        setSingleSerialForm({ serialNumber: "", status: "DISPONIBLE", notes: "" });
        setBulkSerialText("");
      } else {
        setSerialError(json.error || "Error al agregar números de serie");
      }
    } catch (err: any) {
      setSerialError(err.message || "Error al conectar con API de series");
    } finally {
      setSerialLoading(false);
    }
  };

  const handleUpdateSerialStatus = async (serialId: string, newStatus: string) => {
    if (!activeSerialItem) return;
    try {
      const res = await fetch(`/api/inventory/serials/${serialId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      const json = await res.json();
      if (json.success && json.data) {
        const updatedList = serialList.map((s) => (s.id === serialId ? json.data : s));
        setSerialList(updatedList);
        const availCount = updatedList.filter((s) => s.status === "DISPONIBLE").length;
        setLocalInventory((prev) =>
          prev.map((i) => (i.id === activeSerialItem.id ? { ...i, quantity: availCount, serials: updatedList } : i))
        );
        if (onRefreshInventory) await onRefreshInventory();
      }
    } catch (err) {
      console.error("Error updating serial status:", err);
    }
  };

  const handleDeleteSerial = async (serialId: string) => {
    if (!activeSerialItem) return;
    try {
      const res = await fetch(`/api/inventory/serials/${serialId}`, { method: "DELETE" });
      const json = await res.json();
      if (json.success) {
        const updatedList = serialList.filter((s) => s.id !== serialId);
        setSerialList(updatedList);
        const availCount = updatedList.filter((s) => s.status === "DISPONIBLE").length;
        setLocalInventory((prev) =>
          prev.map((i) => (i.id === activeSerialItem.id ? { ...i, quantity: availCount, serials: updatedList } : i))
        );
        if (onRefreshInventory) await onRefreshInventory();
      }
    } catch (err) {
      console.error("Error deleting serial:", err);
    }
  };

  return (
    <div className={`space-y-5 ${showPrintReportModal ? "print:hidden" : ""}`}>
      {/* Tab Navigation Header (Catálogo, Lotes, Series) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
        <div className="flex items-center gap-2">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-slate-900 transition cursor-pointer mr-1"
              title="Regresar al Dashboard"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          )}
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
            <button
              type="button"
              onClick={() => handleTabChange("inventario")}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer flex items-center gap-1.5 ${
                activeTab === "inventario"
                  ? "bg-white text-[#1b426e] shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Package className="w-3.5 h-3.5" />
              <span>{hasStockControl ? `Catálogo (${localInventory.length})` : `Productos y Servicios (${localInventory.length})`}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (!hasStockControl && onUpgradeClick) {
                  onUpgradeClick();
                } else {
                  handleTabChange("lotes");
                }
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer flex items-center gap-1.5 ${
                activeTab === "lotes"
                  ? "bg-white text-amber-700 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Clock className="w-3.5 h-3.5 text-amber-600" />
              <span>Control de Lotes</span>
              {!hasStockControl ? (
                <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                  PRO
                </span>
              ) : (
                <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                  {allLots.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                if (!hasStockControl && onUpgradeClick) {
                  onUpgradeClick();
                } else {
                  handleTabChange("series");
                }
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer flex items-center gap-1.5 ${
                activeTab === "series"
                  ? "bg-white text-purple-700 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Tag className="w-3.5 h-3.5 text-purple-600" />
              <span>Números de Serie</span>
              {!hasStockControl ? (
                <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                  PRO
                </span>
              ) : (
                <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-purple-100 text-purple-800">
                  {allSerials.length}
                </span>
              )}
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto">
          <button
            type="button"
            onClick={() => openPrintReport(activeTab)}
            className="px-3.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs transition cursor-pointer flex items-center gap-1.5 shadow-2xs"
            title="Generar e imprimir reporte formal de inventario"
          >
            <Printer className="w-3.5 h-3.5 text-slate-500" />
            <span>Imprimir Reporte</span>
          </button>
          <button
            type="button"
            onClick={() => setShowNewProductDrawer(true)}
            className="px-4 py-1.5 rounded-xl bg-[#1b426e] hover:bg-[#143355] text-white text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shadow-md shadow-[#1b426e]/20"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{hasStockControl ? "Nuevo producto" : "Nuevo producto / servicio"}</span>
          </button>
        </div>
      </div>

      {/* ================= VIEW 1: CATALOGO DE PRODUCTOS ================= */}
      {activeTab === "inventario" && (
        <div className="space-y-4">
          {!hasStockControl && (
            <div className="bg-gradient-to-r from-blue-50/90 to-indigo-50/70 border border-blue-200/80 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs shadow-2xs">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-blue-100 text-[#1b426e] flex items-center justify-center shrink-0 shadow-2xs">
                  <Package className="w-4 h-4" />
                </div>
                <div>
                  <p className="font-bold text-slate-900 text-xs">Catálogo de Productos y Servicios (Plan Básico)</p>
                  <p className="text-slate-600 text-[11px] mt-0.5">
                    Registre sus artículos, tarifas y servicios para autocompletar automáticamente en facturas y cotizaciones. El control de existencias en bodega, lotes y números de serie está disponible en el <strong>Plan Profesional</strong>.
                  </p>
                </div>
              </div>
              {onUpgradeClick && (
                <button
                  type="button"
                  onClick={onUpgradeClick}
                  className="self-start sm:self-auto px-3.5 py-1.5 rounded-xl bg-[#1b426e] hover:bg-[#143355] text-white font-bold text-xs shadow-xs transition cursor-pointer whitespace-nowrap shrink-0"
                >
                  Ver Plan Profesional &rarr;
                </button>
              )}
            </div>
          )}
          {/* Toolbar Card (Search, filter, export) */}
          <div className="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              {/* Search Input */}
              <div className="relative min-w-[240px]">
                <input
                  type="text"
                  placeholder="Filtrar por nombre o SKU"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl bg-slate-50 border border-slate-200 text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#1b426e] focus:ring-1 focus:ring-[#1b426e]"
                />
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              </div>

              {/* Dropdown Filter Select */}
              <div className="relative">
                <select
                  value={filterType}
                  onChange={(e) => setFilterType(e.target.value as any)}
                  className="px-3.5 py-1.5 text-xs rounded-xl bg-slate-50 border border-slate-200 text-slate-800 focus:outline-none focus:border-[#1b426e] cursor-pointer pr-8 font-medium appearance-none"
                >
                  <option value="todos">{hasStockControl ? "Todos los productos" : "Todos los artículos y servicios"}</option>
                  {hasStockControl && <option value="con-stock">Con inventario disponible</option>}
                  {hasStockControl && <option value="bajo-stock">Bajo inventario / Alerta</option>}
                  <option value="macola">Con código / SKU</option>
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-2.5 pointer-events-none" />
              </div>

              {/* Category Filter Select */}
              <div className="relative">
                <select
                  value={selectedCategory}
                  onChange={(e) => {
                    if (e.target.value === "__NEW_CATEGORY__") {
                      setShowCatalogCategoryModal(true);
                      setNewCategoryName("");
                      setCategoryError("");
                    } else {
                      setSelectedCategory(e.target.value);
                    }
                  }}
                  className="px-3.5 py-1.5 text-xs rounded-xl bg-slate-50 border border-slate-200 text-slate-800 focus:outline-none focus:border-[#1b426e] cursor-pointer pr-8 font-medium appearance-none"
                >
                  <option value="todas">Todas las categorías</option>
                  <option value="sin-categoria">Sin categoría</option>
                  {localCategories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                  <option value="__NEW_CATEGORY__" className="font-bold text-[#1b426e]">
                    ➕ Crear nueva categoría...
                  </option>
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-2.5 pointer-events-none" />
              </div>
            </div>

            {/* Right Action Icons */}
            <div className="flex items-center gap-1.5 self-end md:self-auto text-slate-400">
              <button
                type="button"
                onClick={() => handleExportInventoryCsv(false)}
                className="p-1.5 hover:bg-slate-100 hover:text-slate-600 rounded-lg transition cursor-pointer"
                title="Exportar catálogo en CSV"
              >
                <Download className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => openPrintReport("inventario")}
                className="p-1.5 hover:bg-slate-100 hover:text-[#1b426e] rounded-lg transition cursor-pointer"
                title="Generar e imprimir reporte formal de inventario"
              >
                <Printer className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Table Card */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
            {(inventoryError || inventoryRefreshError) && (
              <div className="m-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex flex-wrap items-center justify-between gap-2">
                <span>{inventoryRefreshError || inventoryError}</span>
                <button
                  type="button"
                  onClick={() => void refreshInventory()}
                  disabled={inventoryRefreshing}
                  className="font-semibold underline underline-offset-2 cursor-pointer disabled:opacity-50"
                >
                  Reintentar
                </button>
              </div>
            )}
            <div className="p-3.5 sm:p-4 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="font-semibold text-sm text-slate-900">
                  {hasStockControl
                    ? `Control Maestro de Inventario (${filteredInventory.length})`
                    : `Catálogo de Productos y Servicios (${filteredInventory.length})`}
                </h2>
                {onRefreshInventory && (
                  <button
                    type="button"
                    onClick={() => void refreshInventory()}
                    disabled={inventoryRefreshing}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 shadow-2xs transition cursor-pointer disabled:opacity-50"
                    title="Volver a cargar productos desde la base de datos"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${inventoryRefreshing ? "animate-spin" : ""}`} />
                    <span>{inventoryRefreshing ? "Cargando..." : "Actualizar"}</span>
                  </button>
                )}
                {pageSize !== "all" && totalPages > 1 && (
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-semibold font-mono">
                    Pág. {safeCurrentPage} / {totalPages}
                  </span>
                )}

                {/* Selector de columnas a mostrar */}
                <div className="relative" ref={columnSelectorRef}>
                  <button
                    type="button"
                    onClick={() => setShowColumnSelector((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 shadow-2xs transition cursor-pointer"
                    title="Seleccionar columnas a mostrar"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500" />
                    <span>Columnas</span>
                    <ChevronDown className={`w-3 h-3 text-slate-400 transition-transform ${showColumnSelector ? "rotate-180" : ""}`} />
                  </button>

                  {showColumnSelector && (
                    <div className="absolute left-0 mt-1.5 w-60 bg-white rounded-xl shadow-xl border border-slate-200 p-2.5 z-40 animate-in fade-in zoom-in-95 duration-100">
                      <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100 px-1">
                        <span className="text-xs font-bold text-slate-800">Columnas visibles</span>
                        <button
                          type="button"
                          onClick={resetVisibleColumns}
                          className="text-[10px] font-semibold text-[#1b426e] hover:underline cursor-pointer"
                        >
                          Restablecer
                        </button>
                      </div>
                      <div className="space-y-0.5 max-h-64 overflow-y-auto">
                        {INVENTORY_COLUMNS.map((col) => {
                          const isStockOnly = !hasStockControl && ["tracking", "quantity", "cost", "inventoryValue"].includes(col.key);
                          return (
                            <label
                              key={col.key}
                              className={`flex items-center gap-2.5 px-2 py-1.5 rounded-lg text-xs select-none transition ${
                                isStockOnly ? "opacity-50 cursor-not-allowed bg-slate-50" : "hover:bg-slate-50 cursor-pointer text-slate-700"
                              }`}
                            >
                              <input
                                type="checkbox"
                                disabled={isStockOnly}
                                checked={effectiveVisibleColumns[col.key]}
                                onChange={() => !isStockOnly && toggleColumn(col.key)}
                                className="w-3.5 h-3.5 rounded text-[#1b426e] focus:ring-[#1b426e] border-slate-300 cursor-pointer accent-[#1b426e]"
                              />
                              <span className={effectiveVisibleColumns[col.key] ? "font-medium text-slate-900" : "text-slate-400"}>
                                {col.label} {isStockOnly && <span className="text-[9px] font-bold text-amber-700 ml-1">(PRO)</span>}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 self-end md:self-auto">
                {/* Selector de registros por página superior */}
                {totalCatalogItems > 0 && (
                  <div className="flex items-center gap-1.5">
                    <span className="text-slate-500 text-[11px] font-medium hidden sm:inline">Mostrar:</span>
                    <select
                      value={pageSize}
                      onChange={(e) => {
                        const val = e.target.value;
                        setPageSize(val === "all" ? "all" : Number(val));
                      }}
                      className="px-2 py-1 text-xs font-semibold rounded-lg border border-slate-200 bg-slate-50 text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#1b426e] cursor-pointer"
                    >
                      <option value={25}>25 por pág.</option>
                      <option value={50}>50 por pág.</option>
                      <option value={100}>100 por pág.</option>
                      <option value={250}>250 por pág.</option>
                      <option value="all">Todos ({totalCatalogItems})</option>
                    </select>
                  </div>
                )}

                {/* Controles de navegación superior */}
                {pageSize !== "all" && totalPages > 1 && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setCurrentPage(1)}
                      disabled={safeCurrentPage <= 1}
                      title="Primera página"
                      className="p-1 rounded-md border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed transition text-slate-700 cursor-pointer shadow-2xs"
                    >
                      <ChevronsLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      disabled={safeCurrentPage <= 1}
                      title="Página anterior"
                      className="p-1 rounded-md border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed transition text-slate-700 cursor-pointer shadow-2xs"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>

                    <span className="px-2 py-0.5 text-xs font-bold text-slate-800 bg-slate-50 rounded-md border border-slate-200 font-mono">
                      {safeCurrentPage} / {totalPages}
                    </span>

                    <button
                      type="button"
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      disabled={safeCurrentPage >= totalPages}
                      title="Página siguiente"
                      className="p-1 rounded-md border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed transition text-slate-700 cursor-pointer shadow-2xs"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setCurrentPage(totalPages)}
                      disabled={safeCurrentPage >= totalPages}
                      title="Última página"
                      className="p-1 rounded-md border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed transition text-slate-700 cursor-pointer shadow-2xs"
                    >
                      <ChevronsRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                <div className="h-4 w-px bg-slate-200 hidden sm:block" />

                <span className="text-xs text-slate-500">
                  Total Valorizado:{" "}
                  <span className="font-mono font-bold text-slate-800">
                    {formatCurrency(
                      filteredInventory.reduce((acc, item) => acc + (item.quantity * item.cost), 0)
                    )}
                  </span>
                </span>
              </div>
            </div>

            {/* Active Selection Toolbar Banner */}
            {selectedItemIds.length > 0 && (
              <div className="px-4 py-2.5 bg-blue-50/90 border-b border-blue-200/80 flex flex-wrap items-center justify-between gap-3 text-xs text-[#1b426e]">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1.5 font-semibold">
                    <span className="w-2 h-2 rounded-full bg-[#1b426e] inline-block" />
                    <span>
                      {selectedItemIds.length}{" "}
                      {selectedItemIds.length === 1 ? "artículo seleccionado" : "artículos seleccionados"}
                    </span>
                  </div>
                  {selectedItemIds.length < filteredInventory.length && (
                    <button
                      type="button"
                      onClick={() => setSelectedItemIds(filteredInventory.map((i) => i.id))}
                      className="text-xs text-[#1b426e] hover:underline cursor-pointer font-medium ml-1 bg-white/80 hover:bg-white px-2 py-0.5 rounded border border-blue-200 transition"
                    >
                      Seleccionar los {filteredInventory.length} artículos filtrados
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleExportInventoryCsv(true)}
                    className="px-2.5 py-1 rounded-lg bg-white border border-blue-200 text-[#1b426e] hover:bg-blue-100/60 font-semibold text-[11px] cursor-pointer transition flex items-center gap-1.5 shadow-2xs"
                    title="Exportar sólo los artículos seleccionados en CSV"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Exportar ({selectedItemIds.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setBulkDeleteError("");
                      setShowDeleteBulkModal(true);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100 hover:border-rose-300 font-semibold text-[11px] cursor-pointer transition flex items-center gap-1.5 shadow-2xs"
                    title="Eliminar los artículos seleccionados del inventario"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                    <span>Eliminar seleccionados ({selectedItemIds.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedItemIds([])}
                    className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-800 font-semibold text-[11px] cursor-pointer transition"
                  >
                    Deseleccionar todo
                  </button>
                </div>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200/80 font-bold text-slate-600 whitespace-nowrap">
                  <tr>
                    <th className="p-3.5 w-10 text-center">
                      <div className="flex items-center justify-center">
                        <input
                          ref={headerCheckboxRef}
                          type="checkbox"
                          checked={allPageSelected}
                          onChange={toggleSelectAllPage}
                          aria-label="Seleccionar todos los artículos de esta página"
                          className="w-4 h-4 rounded text-[#1b426e] focus:ring-[#1b426e] border-slate-300 cursor-pointer accent-[#1b426e]"
                        />
                      </div>
                    </th>
                    {effectiveVisibleColumns.sku && <th className="p-3.5">SKU / CÓDIGO</th>}
                    {effectiveVisibleColumns.description && <th className="p-3.5">DESCRIPCIÓN DEL ARTÍCULO</th>}
                    {effectiveVisibleColumns.category && <th className="p-3.5">CATEGORÍA</th>}
                    {effectiveVisibleColumns.tracking && <th className="p-3.5">RASTREO</th>}
                    {effectiveVisibleColumns.quantity && <th className="p-3.5 text-right">EXISTENCIAS</th>}
                    {effectiveVisibleColumns.cost && <th className="p-3.5 text-right">COSTO PROM.</th>}
                    {effectiveVisibleColumns.price && <th className="p-3.5 text-right">PRECIO VENTA</th>}
                    {effectiveVisibleColumns.inventoryValue && <th className="p-3.5 text-right">VALOR INVENTARIO</th>}
                    {effectiveVisibleColumns.actions && <th className="p-3.5 text-right">ACCIONES</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <TableRowsSkeleton cols={visibleColumnCount} rows={8} />
                  ) : (
                    <>
                      {paginatedInventory.map((item) => {
                        const isSelected = selectedSet.has(item.id);
                        return (
                          <tr
                            key={item.id}
                            className={`transition group ${
                              isSelected
                                ? "bg-blue-50/40 hover:bg-blue-50/70"
                                : "hover:bg-slate-50/80"
                            }`}
                          >
                            <td className="p-3.5 w-10 text-center">
                              <div className="flex items-center justify-center">
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  onChange={() => toggleSelectItem(item.id)}
                                  aria-label={`Seleccionar artículo ${item.sku}`}
                                  className="w-4 h-4 rounded text-[#1b426e] focus:ring-[#1b426e] border-slate-300 cursor-pointer accent-[#1b426e]"
                                />
                              </div>
                            </td>
                            {effectiveVisibleColumns.sku && (
                              <td className="p-3.5 font-mono font-bold text-[#1b426e] whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => handleOpenEditProduct(item)}
                                  className="hover:underline cursor-pointer flex items-center gap-1.5 group whitespace-nowrap"
                                  title="Haz clic para editar producto"
                                >
                                  <span>{item.sku}</span>
                                </button>
                              </td>
                            )}
                            {effectiveVisibleColumns.description && (
                              <td className="p-3.5 font-medium text-slate-900 whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => handleOpenEditProduct(item)}
                                  className="hover:text-[#1b426e] hover:underline cursor-pointer text-left font-medium flex items-center gap-2.5 whitespace-nowrap"
                                  title="Haz clic para editar producto"
                                >
                                  {item.imageUrl ? (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img
                                      src={item.imageUrl}
                                      alt=""
                                      className="w-8 h-8 rounded-md object-cover border border-slate-200 shrink-0"
                                    />
                                  ) : (
                                    <span className="w-8 h-8 rounded-md bg-slate-50 border border-slate-200 flex items-center justify-center shrink-0">
                                      <ImageIcon className="w-3.5 h-3.5 text-slate-300" />
                                    </span>
                                  )}
                                  <span className="whitespace-nowrap">{item.description}</span>
                                </button>
                              </td>
                            )}
                            {effectiveVisibleColumns.category && (
                              <td className="p-3.5 font-medium whitespace-nowrap">
                                {item.category ? (
                                  <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200/80 whitespace-nowrap">
                                    {item.category}
                                  </span>
                                ) : (
                                  <span className="text-slate-400 text-[11px] italic whitespace-nowrap">Sin categoría</span>
                                )}
                              </td>
                            )}
                            {effectiveVisibleColumns.tracking && (
                              <td className="p-3.5 whitespace-nowrap">
                                {item.trackingType === "LOT" ? (
                                  <button
                                    type="button"
                                    onClick={() => openLotManagementModal(item)}
                                    className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200 font-semibold text-[11px] hover:bg-amber-100 transition cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                                  >
                                    <Package className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                                    <span className="whitespace-nowrap">Por Lote</span>
                                    <span className="bg-amber-200 text-amber-900 px-1.5 py-0.2 text-[10px] rounded-full font-bold shrink-0">
                                      {item.lots?.length || 0}
                                    </span>
                                  </button>
                                ) : item.trackingType === "SERIAL" ? (
                                  <button
                                    type="button"
                                    onClick={() => openSerialManagementModal(item)}
                                    className="px-2.5 py-1 rounded-full bg-purple-50 text-purple-700 border border-purple-200 font-semibold text-[11px] hover:bg-purple-100 transition cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                                  >
                                    <Tag className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                                    <span className="whitespace-nowrap">Por N.º Serie</span>
                                    <span className="bg-purple-200 text-purple-900 px-1.5 py-0.2 text-[10px] rounded-full font-bold shrink-0">
                                      {item.serials?.length || 0}
                                    </span>
                                  </button>
                                ) : (
                                  <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-500 font-medium text-[11px] whitespace-nowrap">
                                    Sin rastreo
                                  </span>
                                )}
                              </td>
                            )}
                            {effectiveVisibleColumns.quantity && (
                              <td className="p-3.5 text-right font-mono font-medium whitespace-nowrap">
                                <span className={item.quantity <= 0 ? "text-rose-600 font-bold" : "text-slate-800"}>
                                  {item.quantity}
                                </span>
                              </td>
                            )}
                            {effectiveVisibleColumns.cost && (
                              <td className="p-3.5 text-right font-mono font-medium whitespace-nowrap">{formatCurrency(item.cost)}</td>
                            )}
                            {effectiveVisibleColumns.price && (
                              <td className="p-3.5 text-right font-mono font-semibold text-slate-900 whitespace-nowrap">
                                {formatCurrency(item.price)}
                              </td>
                            )}
                            {effectiveVisibleColumns.inventoryValue && (
                              <td className="p-3.5 text-right font-mono text-slate-900 font-bold whitespace-nowrap">
                                {formatCurrency(item.quantity * item.cost)}
                              </td>
                            )}
                            {effectiveVisibleColumns.actions && (
                              <td className="p-3.5 text-right font-sans whitespace-nowrap">
                                <div className="flex items-center justify-end gap-1.5">
                                  {item.trackingType === "LOT" ? (
                                    <button
                                      type="button"
                                      onClick={() => openLotManagementModal(item)}
                                      className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-semibold cursor-pointer transition text-[11px] inline-flex items-center gap-1 shadow-xs"
                                      title="Gestionar Lotes y Vencimientos"
                                    >
                                      <span>Lotes</span>
                                    </button>
                                  ) : item.trackingType === "SERIAL" ? (
                                    <button
                                      type="button"
                                      onClick={() => openSerialManagementModal(item)}
                                      className="px-2.5 py-1 rounded-lg bg-purple-600 hover:bg-purple-700 text-white font-semibold cursor-pointer transition text-[11px] inline-flex items-center gap-1 shadow-xs"
                                      title="Gestionar Números de Serie"
                                    >
                                      <span>Series</span>
                                    </button>
                                  ) : null}

                                  <button
                                    type="button"
                                    onClick={() => handleOpenEditProduct(item)}
                                    className="p-1.5 rounded-lg text-slate-500 hover:text-[#1b426e] transition cursor-pointer inline-flex items-center justify-center"
                                    title="Editar producto"
                                    aria-label={`Editar producto ${item.description || item.sku}`}
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            )}
                          </tr>
                        );
                      })}
                      {paginatedInventory.length === 0 && (
                        <tr>
                          <td colSpan={visibleColumnCount} className="p-8 text-center text-slate-400">
                            No se encontraron artículos en inventario
                          </td>
                        </tr>
                      )}
                    </>
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Controls Bar */}
            {totalCatalogItems > 0 && (
              <div className="px-4 py-3 border-t border-slate-200/80 bg-slate-50/60 rounded-b-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-600">
                {/* Left: Record count info */}
                <div className="flex items-center gap-2">
                  <span>
                    Mostrando{" "}
                    <strong className="text-slate-900 font-bold">
                      {pageSize === "all" ? 1 : (safeCurrentPage - 1) * pageSize + 1}
                    </strong>{" "}
                    -{" "}
                    <strong className="text-slate-900 font-bold">
                      {pageSize === "all" ? totalCatalogItems : Math.min(safeCurrentPage * pageSize, totalCatalogItems)}
                    </strong>{" "}
                    de{" "}
                    <strong className="text-slate-900 font-bold">
                      {totalCatalogItems.toLocaleString()}
                    </strong>{" "}
                    artículos
                    {totalCatalogItems !== localInventory.length && (
                      <span className="text-slate-400 ml-1">
                        (filtrados de {localInventory.length.toLocaleString()})
                      </span>
                    )}
                  </span>
                </div>

                {/* Right: Page Size & Navigation */}
                <div className="flex flex-wrap items-center gap-3 self-end sm:self-auto">
                  <div className="flex items-center gap-1.5">
                    <span className="text-slate-500 text-[11px] font-medium">Por página:</span>
                    <select
                      value={pageSize}
                      onChange={(e) => {
                        const val = e.target.value;
                        setPageSize(val === "all" ? "all" : Number(val));
                      }}
                      className="px-2 py-1 text-xs font-semibold rounded-lg border border-slate-200 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#1b426e]/30 cursor-pointer shadow-2xs"
                    >
                      <option value={25}>25</option>
                      <option value={50}>50</option>
                      <option value={100}>100</option>
                      <option value={250}>250</option>
                      <option value="all">Todos ({totalCatalogItems})</option>
                    </select>
                  </div>

                  {pageSize !== "all" && totalPages > 1 && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setCurrentPage(1)}
                        disabled={safeCurrentPage <= 1}
                        title="Primera página"
                        className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition text-slate-700 cursor-pointer shadow-2xs"
                      >
                        <ChevronsLeft className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                        disabled={safeCurrentPage <= 1}
                        title="Página anterior"
                        className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition text-slate-700 cursor-pointer shadow-2xs"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>

                      <span className="px-2.5 py-0.5 text-xs font-bold text-slate-800 bg-white rounded-md border border-slate-200 shadow-2xs font-mono">
                        {safeCurrentPage} / {totalPages}
                      </span>

                      <button
                        type="button"
                        onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                        disabled={safeCurrentPage >= totalPages}
                        title="Página siguiente"
                        className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition text-slate-700 cursor-pointer shadow-2xs"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setCurrentPage(totalPages)}
                        disabled={safeCurrentPage >= totalPages}
                        title="Última página"
                        className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition text-slate-700 cursor-pointer shadow-2xs"
                      >
                        <ChevronsRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

          </div>
        </div>
      )}

      {/* ================= VIEW 2: CONTROL DE LOTES Y VENCIMIENTOS ================= */}
      {activeTab === "lotes" && (
        <div className="space-y-5">

          {/* KPI Summary Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div
              onClick={() => setLotesFilter("todos")}
              className={`bg-white p-5 rounded-2xl border transition-all cursor-pointer shadow-xs hover:shadow-md relative overflow-hidden ${
                lotesFilter === "todos" ? "border-amber-500 ring-2 ring-amber-200" : "border-slate-200/80"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">Total Lotes</span>
                <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                  <Package className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2">
                <span className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">{allLots.length}</span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1">Lotes en catálogo activo</p>
              <div className="absolute bottom-0 left-0 right-0 h-1 bg-amber-500" />
            </div>

            <div
              onClick={() => setLotesFilter("vencidos")}
              className={`bg-white p-5 rounded-2xl border transition-all cursor-pointer shadow-xs hover:shadow-md relative overflow-hidden ${
                lotesFilter === "vencidos" ? "border-rose-500 ring-2 ring-rose-200" : "border-slate-200/80 hover:border-rose-300"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-rose-600">Lotes Vencidos</span>
                <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                  <AlertCircle className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2">
                <span className="text-2xl sm:text-3xl font-black text-rose-600 tracking-tight">
                  {allLots.filter((l) => l.status === "vencido").length}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1">Caducados / Retirar de stock</p>
              <div className="absolute bottom-0 left-0 right-0 h-1 bg-rose-500" />
            </div>

            <div
              onClick={() => setLotesFilter("por-vencer")}
              className={`bg-white p-5 rounded-2xl border transition-all cursor-pointer shadow-xs hover:shadow-md relative overflow-hidden ${
                lotesFilter === "por-vencer" ? "border-amber-500 ring-2 ring-amber-200" : "border-slate-200/80 hover:border-amber-300"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-amber-700">Por Vencer (&le; 30 días)</span>
                <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                  <Clock className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2">
                <span className="text-2xl sm:text-3xl font-black text-amber-600 tracking-tight">
                  {allLots.filter((l) => l.status === "por-vencer").length}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1">Prioridad de despacho FEFO</p>
              <div className="absolute bottom-0 left-0 right-0 h-1 bg-amber-500" />
            </div>

            <div
              onClick={() => setLotesFilter("vigentes")}
              className={`bg-white p-5 rounded-2xl border transition-all cursor-pointer shadow-xs hover:shadow-md relative overflow-hidden ${
                lotesFilter === "vigentes" ? "border-emerald-500 ring-2 ring-emerald-200" : "border-slate-200/80 hover:border-emerald-300"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-emerald-700">Vigentes (&gt; 30 días)</span>
                <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2">
                <span className="text-2xl sm:text-3xl font-black text-emerald-600 tracking-tight">
                  {allLots.filter((l) => l.status === "vigente").length}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1">Stock en condiciones óptimas</p>
              <div className="absolute bottom-0 left-0 right-0 h-1 bg-emerald-500" />
            </div>
          </div>

          {/* Table Card */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
            <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setLotesFilter("todos")}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                    lotesFilter === "todos" ? "bg-white text-slate-900 font-bold shadow-xs border border-slate-200" : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Todos ({allLots.length})
                </button>
                <button
                  type="button"
                  onClick={() => setLotesFilter("vencidos")}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                    lotesFilter === "vencidos" ? "bg-red-600 text-white font-bold shadow-xs" : "text-red-700 hover:bg-red-50"
                  }`}
                >
                  Vencidos ({allLots.filter((l) => l.status === "vencido").length})
                </button>
                <button
                  type="button"
                  onClick={() => setLotesFilter("por-vencer")}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                    lotesFilter === "por-vencer" ? "bg-amber-500 text-white font-bold shadow-xs" : "text-amber-800 hover:bg-amber-50"
                  }`}
                >
                  Por Vencer ({allLots.filter((l) => l.status === "por-vencer").length})
                </button>
                <button
                  type="button"
                  onClick={() => setLotesFilter("vigentes")}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                    lotesFilter === "vigentes" ? "bg-emerald-600 text-white font-bold shadow-xs" : "text-emerald-800 hover:bg-emerald-50"
                  }`}
                >
                  Vigentes ({allLots.filter((l) => l.status === "vigente").length})
                </button>
              </div>

              <div className="relative min-w-[240px]">
                <input
                  type="text"
                  placeholder="Buscar por lote, SKU o descripción..."
                  value={lotesSearch}
                  onChange={(e) => setLotesSearch(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl bg-slate-50 border border-slate-200 text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#1b426e]"
                />
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200/80 font-bold text-slate-600">
                  <tr>
                    <th className="p-3.5">Nº DE LOTE</th>
                    <th className="p-3.5">PRODUCTO / SKU</th>
                    <th className="p-3.5 text-right">CANTIDAD</th>
                    <th className="p-3.5">FECHA FABRICACIÓN</th>
                    <th className="p-3.5">FECHA VENCIMIENTO</th>
                    <th className="p-3.5">ESTADO / DÍAS RESTANTES</th>
                    <th className="p-3.5">NOTAS</th>
                    <th className="p-3.5 text-right">ACCIONES</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredAllLots.map(({ lot, item, daysLeft, status }) => (
                    <tr key={lot.id} className="hover:bg-slate-50/80 transition group">
                      <td className="p-3.5 font-mono font-bold text-amber-900">
                        <span className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200">
                          {lot.lotNumber}
                        </span>
                      </td>
                      <td className="p-3.5">
                        <div className="font-semibold text-slate-900">{item.sku}</div>
                        <div className="text-slate-500 text-[11px] truncate max-w-xs">{item.description}</div>
                      </td>
                      <td className="p-3.5 text-right font-mono font-bold text-slate-800">{lot.quantity}</td>
                      <td className="p-3.5 font-mono text-slate-600">{lot.manufactureDate || "-"}</td>
                      <td className="p-3.5 font-mono font-semibold text-slate-900">{lot.expirationDate || "-"}</td>
                      <td className="p-3.5">
                        {status === "vencido" ? (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200 inline-flex items-center gap-1">
                            <AlertCircle className="w-3 h-3 text-rose-600" />
                            <span>Vencido hace {Math.abs(daysLeft || 0)} días</span>
                          </span>
                        ) : status === "por-vencer" ? (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200 inline-flex items-center gap-1">
                            <Clock className="w-3 h-3 text-amber-600" />
                            <span>Vence en {daysLeft} días</span>
                          </span>
                        ) : status === "vigente" ? (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            <span>Vigente ({daysLeft} días)</span>
                          </span>
                        ) : (
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-600">
                            Sin fecha
                          </span>
                        )}
                      </td>
                      <td className="p-3.5 text-slate-500 text-[11px] italic truncate max-w-xs">{lot.notes || "-"}</td>
                      <td className="p-3.5 text-right font-sans">
                        <button
                          type="button"
                          onClick={() => openLotManagementModal(item)}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-amber-50 hover:text-amber-800 text-slate-700 font-semibold cursor-pointer transition text-[11px] inline-flex items-center gap-1 border border-slate-200"
                        >
                          Gestionar
                        </button>
                      </td>
                    </tr>
                  ))}
                  {filteredAllLots.length === 0 && (
                    <tr>
                      <td colSpan={8} className="p-8 text-center text-slate-400">
                        No se encontraron lotes registrados con los filtros aplicados.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ================= VIEW 3: CONTROL DE NÚMEROS DE SERIE ================= */}
      {activeTab === "series" && (
        <div className="space-y-5">

          {/* KPI Summary Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div
              onClick={() => setSeriesFilterView("TODOS")}
              className={`bg-white p-5 rounded-2xl border transition-all cursor-pointer shadow-xs hover:shadow-md relative overflow-hidden ${
                seriesFilterView === "TODOS" ? "border-purple-600 ring-2 ring-purple-200" : "border-slate-200/80"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">Total Series</span>
                <div className="w-8 h-8 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
                  <Tag className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2">
                <span className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">{allSerials.length}</span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1">en historial de inventario</p>
              <div className="absolute bottom-0 left-0 right-0 h-1 bg-purple-600" />
            </div>

            <div
              onClick={() => setSeriesFilterView("DISPONIBLE")}
              className={`bg-white p-5 rounded-2xl border transition-all cursor-pointer shadow-xs hover:shadow-md relative overflow-hidden ${
                seriesFilterView === "DISPONIBLE" ? "border-emerald-500 ring-2 ring-emerald-200" : "border-slate-200/80 hover:border-emerald-300"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-emerald-700">Disponibles</span>
                <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2">
                <span className="text-2xl sm:text-3xl font-black text-emerald-600 tracking-tight">
                  {allSerials.filter((s) => s.serial.status === "DISPONIBLE").length}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1">Listos para facturar/despachar</p>
              <div className="absolute bottom-0 left-0 right-0 h-1 bg-emerald-500" />
            </div>

            <div
              onClick={() => setSeriesFilterView("VENDIDO")}
              className={`bg-white p-5 rounded-2xl border transition-all cursor-pointer shadow-xs hover:shadow-md relative overflow-hidden ${
                seriesFilterView === "VENDIDO" ? "border-blue-500 ring-2 ring-blue-200" : "border-slate-200/80 hover:border-blue-300"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-blue-700">Vendidos / Entregados</span>
                <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                  <Package className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2">
                <span className="text-2xl sm:text-3xl font-black text-blue-600 tracking-tight">
                  {allSerials.filter((s) => s.serial.status === "VENDIDO").length}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1">Con clientes / Garantía activa</p>
              <div className="absolute bottom-0 left-0 right-0 h-1 bg-blue-500" />
            </div>

            <div
              onClick={() => setSeriesFilterView("DEFECTUOSO")}
              className={`bg-white p-5 rounded-2xl border transition-all cursor-pointer shadow-xs hover:shadow-md relative overflow-hidden ${
                seriesFilterView === "DEFECTUOSO" ? "border-rose-500 ring-2 ring-rose-200" : "border-slate-200/80 hover:border-rose-300"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-rose-700">Defectuosos / RMA</span>
                <div className="w-8 h-8 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                  <AlertCircle className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2">
                <span className="text-2xl sm:text-3xl font-black text-rose-600 tracking-tight">
                  {allSerials.filter((s) => s.serial.status === "DEFECTUOSO").length}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1">En cuarentena o reparación</p>
              <div className="absolute bottom-0 left-0 right-0 h-1 bg-rose-500" />
            </div>
          </div>

          {/* Table Card */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
            <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {["TODOS", "DISPONIBLE", "VENDIDO", "RESERVADO", "DEFECTUOSO"].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setSeriesFilterView(st)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                      seriesFilterView === st
                        ? "bg-purple-600 text-white font-bold shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {st} ({st === "TODOS" ? allSerials.length : allSerials.filter((s) => s.serial.status === st).length})
                  </button>
                ))}
              </div>

              <div className="relative min-w-[240px]">
                <input
                  type="text"
                  placeholder="Buscar por serie, SKU o producto..."
                  value={seriesSearchView}
                  onChange={(e) => setSeriesSearchView(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl bg-slate-50 border border-slate-200 text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#1b426e]"
                />
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 border-b border-slate-200/80 font-bold text-slate-600">
                  <tr>
                    <th className="p-3.5">Nº DE SERIE</th>
                    <th className="p-3.5">PRODUCTO / SKU</th>
                    <th className="p-3.5">ESTADO</th>
                    <th className="p-3.5">NOTAS / OBSERVACIONES</th>
                    <th className="p-3.5 text-right">ACCIONES</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredAllSerials.map(({ serial, item }) => (
                    <tr key={serial.id} className="hover:bg-slate-50/80 transition group">
                      <td className="p-3.5 font-mono font-bold text-purple-900">
                        <span className="px-2 py-0.5 rounded-md bg-purple-50 border border-purple-200">
                          {serial.serialNumber}
                        </span>
                      </td>
                      <td className="p-3.5">
                        <div className="font-semibold text-slate-900">{item.sku}</div>
                        <div className="text-slate-500 text-[11px] truncate max-w-xs">{item.description}</div>
                      </td>
                      <td className="p-3.5">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold inline-flex items-center gap-1 ${
                            serial.status === "DISPONIBLE"
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : serial.status === "VENDIDO"
                              ? "bg-blue-50 text-blue-700 border border-blue-200"
                              : serial.status === "RESERVADO"
                              ? "bg-amber-50 text-amber-700 border border-amber-200"
                              : "bg-rose-50 text-rose-700 border border-rose-200"
                          }`}
                        >
                          {serial.status}
                        </span>
                      </td>
                      <td className="p-3.5 text-slate-500 text-[11px] italic truncate max-w-xs">{serial.notes || "-"}</td>
                      <td className="p-3.5 text-right font-sans">
                        <button
                          type="button"
                          onClick={() => openSerialManagementModal(item)}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-purple-50 hover:text-purple-800 text-slate-700 font-semibold cursor-pointer transition text-[11px] inline-flex items-center gap-1 border border-slate-200"
                        >
                          Gestionar
                        </button>
                      </td>
                    </tr>
                  ))}
                  {filteredAllSerials.length === 0 && (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-slate-400">
                        No se encontraron números de serie con los filtros aplicados.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: EDITAR PRODUCTO ================= */}
      {editingProduct && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl max-w-3xl w-full p-6 shadow-2xl border border-slate-200 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="text-[11px] font-semibold text-[#1b426e] uppercase tracking-wider">
                  {hasStockControl ? "Control de Inventario" : "Catálogo de Productos y Servicios"}
                </span>
                <h3 className="text-base font-bold text-slate-900">Editar Producto / Artículo</h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="text-slate-400 hover:text-slate-600 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {modalError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                {modalError}
              </div>
            )}
            {modalSuccess && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold">
                {modalSuccess}
              </div>
            )}

            <form onSubmit={handleSaveEditProduct} className="space-y-4 text-xs">
              <div className="flex items-center gap-3">
                {productForm.imageUrl ? (
                  <div className="relative w-16 h-16 shrink-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={productForm.imageUrl}
                      alt="Foto del producto"
                      className="w-16 h-16 rounded-lg object-cover border border-slate-200"
                    />
                    <button
                      type="button"
                      onClick={() => setProductForm({ ...productForm, imageUrl: "" })}
                      className="absolute -top-1.5 -right-1.5 bg-rose-500 hover:bg-rose-600 text-white rounded-full p-0.5 cursor-pointer shadow"
                      title="Quitar foto"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ) : (
                  <div className="w-16 h-16 shrink-0 rounded-lg bg-slate-50 border border-dashed border-slate-300 flex items-center justify-center">
                    <ImageIcon className="w-5 h-5 text-slate-300" />
                  </div>
                )}
                <div>
                  <label className="px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold cursor-pointer inline-flex items-center gap-1.5">
                    <Upload className="w-3.5 h-3.5" />
                    {imageUploading ? "Subiendo..." : productForm.imageUrl ? "Cambiar foto" : "Subir foto"}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      className="hidden"
                      disabled={imageUploading}
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        if (!file) return;
                        const url = await uploadProductImage(file);
                        if (url) setProductForm((prev) => ({ ...prev, imageUrl: url }));
                      }}
                    />
                  </label>
                  {imageUploadError && (
                    <p className="mt-1 text-[11px] font-semibold text-rose-600">{imageUploadError}</p>
                  )}
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Descripción del Artículo *</label>
                <input
                  type="text"
                  required
                  value={productForm.description}
                  onChange={(e) => setProductForm({ ...productForm, description: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:border-[#1b426e] text-slate-900"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">SKU / Código</label>
                  <input
                    type="text"
                    required
                    value={productForm.sku}
                    onChange={(e) => setProductForm({ ...productForm, sku: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:border-[#1b426e] text-slate-900 font-mono"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block font-semibold text-slate-700">Existencias (Stock)</label>
                    {!hasStockControl && (
                      <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200 flex items-center gap-1">
                        <Lock className="w-2.5 h-2.5" /> Plan Pro
                      </span>
                    )}
                  </div>
                  {hasStockControl ? (
                    <input
                      type="number"
                      required
                      value={productForm.quantity}
                      onChange={(e) => setProductForm({ ...productForm, quantity: Number(e.target.value) })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:border-[#1b426e] text-slate-900 font-mono font-bold"
                    />
                  ) : (
                    <div className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 border border-slate-200 text-slate-500 text-xs flex items-center justify-between">
                      <span>Sin control de stock (Catálogo)</span>
                      {onUpgradeClick && (
                        <button
                          type="button"
                          onClick={onUpgradeClick}
                          className="text-[#1b426e] font-semibold hover:underline text-[11px] cursor-pointer"
                        >
                          Activar inventario
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block font-semibold text-slate-700">Categoría</label>
                    {!quickCategoryInputEditProduct && (
                      <button
                        type="button"
                        onClick={() => {
                          setQuickCategoryInputEditProduct(true);
                          setNewCategoryName("");
                          setCategoryError("");
                        }}
                        className="text-[11px] font-semibold text-[#1b426e] hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Nueva categoría</span>
                      </button>
                    )}
                  </div>

                  {quickCategoryInputEditProduct ? (
                    <div className="p-2.5 rounded-xl border border-[#1b426e]/30 bg-blue-50/50 space-y-2 animate-in fade-in duration-150">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-[#1b426e] flex items-center gap-1">
                          <Plus className="w-3 h-3" /> Crear nueva categoría
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setQuickCategoryInputEditProduct(false);
                            setNewCategoryName("");
                            setCategoryError("");
                          }}
                          className="text-slate-400 hover:text-slate-600 text-[11px] cursor-pointer"
                        >
                          Cancelar
                        </button>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          autoFocus
                          value={newCategoryName}
                          onChange={(e) => setNewCategoryName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleCreateCategory("edit");
                            } else if (e.key === "Escape") {
                              setQuickCategoryInputEditProduct(false);
                            }
                          }}
                          placeholder="Nombre de la categoría (ej. Empaques)"
                          className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#1b426e] text-slate-800"
                        />
                        <button
                          type="button"
                          disabled={!newCategoryName.trim() || categorySaving}
                          onClick={() => handleCreateCategory("edit")}
                          className="px-3 py-2 text-xs font-semibold rounded-lg bg-[#1b426e] hover:bg-[#143355] text-white disabled:opacity-50 cursor-pointer shadow-xs shrink-0 flex items-center gap-1"
                        >
                          {categorySaving ? "Guardando..." : "Guardar"}
                        </button>
                      </div>
                      {categoryError && (
                        <p className="text-[11px] text-rose-600 font-semibold">{categoryError}</p>
                      )}
                    </div>
                  ) : (
                    <select
                      value={productForm.category}
                      onChange={(e) => {
                        if (e.target.value === "__NEW_CATEGORY__") {
                          setQuickCategoryInputEditProduct(true);
                          setNewCategoryName("");
                          setCategoryError("");
                        } else {
                          setProductForm({ ...productForm, category: e.target.value });
                        }
                      }}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:outline-none focus:border-[#1b426e] text-slate-800 cursor-pointer"
                    >
                      <option value="">Sin categoría</option>
                      {productForm.category && !localCategories.includes(productForm.category) && (
                        <option value={productForm.category}>{productForm.category}</option>
                      )}
                      {localCategories.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                      <option value="__NEW_CATEGORY__" className="font-bold text-[#1b426e]">
                        ➕ Crear nueva categoría...
                      </option>
                    </select>
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block font-semibold text-slate-700">
                      Tipo de Rastreo de Inventario *
                    </label>
                    {!hasStockControl && (
                      <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200 flex items-center gap-1">
                        <Lock className="w-2.5 h-2.5" /> Plan Pro
                      </span>
                    )}
                  </div>
                  <select
                    value={productForm.trackingType}
                    disabled={!hasStockControl}
                    onChange={(e) => setProductForm({ ...productForm, trackingType: e.target.value })}
                    className={`w-full px-3.5 py-2.5 rounded-xl border focus:outline-none focus:border-[#1b426e] font-semibold ${
                      !hasStockControl
                        ? "bg-slate-100 border-slate-200 text-slate-500 cursor-not-allowed"
                        : "bg-amber-50/50 border-amber-300 text-slate-900 cursor-pointer"
                    }`}
                  >
                    <option value="NONE">Sin rastreo (Catálogo Estándar)</option>
                    <option value="LOT" disabled={!hasStockControl}>
                      Control por Lotes y Vencimientos {hasStockControl ? "" : "(Plan Pro)"}
                    </option>
                    <option value="SERIAL" disabled={!hasStockControl}>
                      Control por Números de Serie {hasStockControl ? "" : "(Plan Pro)"}
                    </option>
                  </select>
                </div>
              </div>

              <div className="space-y-3 p-4 bg-slate-50/80 rounded-2xl border border-slate-200">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                    <Tag className="w-3.5 h-3.5 text-[#1b426e]" />
                    Estructura de Precios y Márgenes
                  </span>
                  <span className="text-[11px] text-slate-500 font-medium">Moneda: {currencySymbol}</span>
                </div>

                <label className="flex items-start gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={productForm.isSold}
                    onChange={(e) => setProductForm({ ...productForm, isSold: e.target.checked })}
                    className="mt-0.5 rounded text-[#1b426e] focus:ring-[#1b426e]"
                  />
                  <span>
                    Vendo este producto / servicio a mis clientes
                    <span className="block mt-0.5 font-normal text-slate-500">
                      Desactívalo para ocultar materias primas e insumos del punto de venta.
                    </span>
                  </span>
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Costo del producto</label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      value={productForm.cost}
                      onChange={(e) => setProductForm({ ...productForm, cost: Number(e.target.value) })}
                      className="w-full px-3 py-2 text-xs rounded-xl bg-white border border-slate-200 focus:outline-none focus:border-[#1b426e] text-slate-900 font-mono shadow-2xs"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1 gap-1">
                      <label className="text-xs font-bold text-[#1b426e] whitespace-nowrap">Precio 1 (General)</label>
                      {productForm.price > 0 && productForm.cost > 0 && (
                        <span className="text-[10px] text-emerald-600 font-semibold font-mono bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200 shrink-0">
                          +{(((productForm.price - productForm.cost) / productForm.cost) * 100).toFixed(0)}%
                        </span>
                      )}
                    </div>
                    <input
                      type="number"
                      step="0.01"
                      required
                      value={productForm.price}
                      onChange={(e) => setProductForm({ ...productForm, price: Number(e.target.value) })}
                      className="w-full px-3 py-2 text-xs rounded-xl bg-white border border-blue-200 focus:outline-none focus:border-[#1b426e] text-slate-900 font-mono font-bold shadow-2xs"
                      placeholder="0.00"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1 gap-1">
                      <label className="text-xs font-bold text-slate-700 whitespace-nowrap">Precio 2 (Mayorista)</label>
                      {productForm.price2 > 0 && productForm.cost > 0 && (
                        <span className="text-[10px] text-blue-600 font-semibold font-mono bg-blue-50 px-1.5 py-0.5 rounded border border-blue-200 shrink-0">
                          +{(((productForm.price2 - productForm.cost) / productForm.cost) * 100).toFixed(0)}%
                        </span>
                      )}
                    </div>
                    <input
                      type="number"
                      step="0.01"
                      value={productForm.price2}
                      onChange={(e) => setProductForm({ ...productForm, price2: Number(e.target.value) })}
                      className="w-full px-3 py-2 text-xs rounded-xl bg-white border border-slate-200 focus:outline-none focus:border-[#1b426e] text-slate-900 font-mono shadow-2xs"
                      placeholder="Opcional"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1 gap-1">
                      <label className="text-xs font-bold text-slate-700 whitespace-nowrap">Precio 3 (Especial)</label>
                      {productForm.price3 > 0 && productForm.cost > 0 && (
                        <span className="text-[10px] text-amber-600 font-semibold font-mono bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200 shrink-0">
                          +{(((productForm.price3 - productForm.cost) / productForm.cost) * 100).toFixed(0)}%
                        </span>
                      )}
                    </div>
                    <input
                      type="number"
                      step="0.01"
                      value={productForm.price3}
                      onChange={(e) => setProductForm({ ...productForm, price3: Number(e.target.value) })}
                      className="w-full px-3 py-2 text-xs rounded-xl bg-white border border-slate-200 focus:outline-none focus:border-[#1b426e] text-slate-900 font-mono shadow-2xs"
                      placeholder="Opcional"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-2 flex justify-between items-center">
                <button
                  type="button"
                  onClick={handleDeleteProduct}
                  disabled={modalLoading}
                  className="px-3.5 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 font-semibold cursor-pointer border border-red-200 transition disabled:opacity-50"
                >
                  Eliminar
                </button>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingProduct(null)}
                    className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={modalLoading}
                    className="px-5 py-2 rounded-xl bg-[#1b426e] hover:bg-[#143355] text-white font-semibold cursor-pointer shadow-md shadow-[#1b426e]/20 disabled:opacity-50"
                  >
                    {modalLoading ? "Guardando..." : "Guardar cambios"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= DRAWER: AÑADIR NUEVO PRODUCTO O SERVICIO ================= */}
      {showNewProductDrawer && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-slate-900/30 backdrop-blur-xs transition-opacity z-50"
            onClick={() => setShowNewProductDrawer(false)}
          />

          <aside className="relative z-50 w-full max-w-xl bg-slate-50 border-l border-slate-200 shadow-2xl flex flex-col h-full animate-in slide-in-from-right duration-200">
            {/* Header */}
            <div className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between sticky top-0 z-10 shadow-2xs">
              <h2 className="text-base font-bold text-slate-800">Añadir un nuevo producto o servicio</h2>
              <button
                type="button"
                onClick={() => setShowNewProductDrawer(false)}
                className="text-slate-400 hover:text-slate-600 transition cursor-pointer p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Success alert banner */}
            {productDrawerSuccess && (
              <div className="mx-6 mt-4 p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="font-semibold">{productDrawerSuccess}</span>
              </div>
            )}

            {/* Scrollable Form Body */}
            <form onSubmit={(e) => handleCreateProduct(e, false)} className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* SECTION: BASIC INFO */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
                <div
                  className="flex items-center justify-between cursor-pointer select-none"
                  onClick={() =>
                    setProductSectionsOpen((prev) => ({ ...prev, basic: !prev.basic }))
                  }
                >
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Información básica
                  </h3>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 transition-transform ${
                      productSectionsOpen.basic ? "rotate-180" : ""
                    }`}
                  />
                </div>

                {productSectionsOpen.basic && (
                  <div className="space-y-4 pt-2 border-t border-slate-100">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Nombre del artículo / servicio *
                      </label>
                      <input
                        type="text"
                        required
                        value={newProductForm.name}
                        onChange={(e) => setNewProductForm({ ...newProductForm, name: e.target.value })}
                        placeholder="Ej. Bobina BOPP Transparente 25 micras"
                        className="w-full px-3.5 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#1b426e] text-slate-900"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Tipo de ítem</label>
                        <select
                          value={newProductForm.type}
                          onChange={(e) => {
                            const type = e.target.value;
                            setNewProductForm((prev) => ({
                              ...prev,
                              type,
                              ...(type === "Insumo" ? { isSold: false } : {}),
                            }));
                          }}
                          className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#1b426e] text-slate-800"
                        >
                          <option value="Servicio">Servicio</option>
                          <option value="Producto">Producto / Inventario</option>
                          <option value="Insumo">Materia Prima / Insumo</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">SKU / Código</label>
                        <input
                          type="text"
                          value={newProductForm.sku}
                          onChange={(e) => setNewProductForm({ ...newProductForm, sku: e.target.value })}
                          placeholder="Autogenerado si está vacío"
                          className="w-full px-3.5 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#1b426e] text-slate-900 font-mono"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-xs font-semibold text-slate-700">Categoría</label>
                        {!quickCategoryInputNewProduct && (
                          <button
                            type="button"
                            onClick={() => {
                              setQuickCategoryInputNewProduct(true);
                              setNewCategoryName("");
                              setCategoryError("");
                            }}
                            className="text-[11px] font-semibold text-[#1b426e] hover:underline flex items-center gap-1 cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                            <span>Nueva categoría</span>
                          </button>
                        )}
                      </div>

                      {quickCategoryInputNewProduct ? (
                        <div className="p-2.5 rounded-xl border border-[#1b426e]/30 bg-blue-50/50 space-y-2 animate-in fade-in duration-150">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-[#1b426e] flex items-center gap-1">
                              <Plus className="w-3 h-3" /> Crear nueva categoría
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setQuickCategoryInputNewProduct(false);
                                setNewCategoryName("");
                                setCategoryError("");
                              }}
                              className="text-slate-400 hover:text-slate-600 text-[11px] cursor-pointer"
                            >
                              Cancelar
                            </button>
                          </div>
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              autoFocus
                              value={newCategoryName}
                              onChange={(e) => setNewCategoryName(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  handleCreateCategory("new");
                                } else if (e.key === "Escape") {
                                  setQuickCategoryInputNewProduct(false);
                                }
                              }}
                              placeholder="Nombre de la categoría (ej. Empaques)"
                              className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#1b426e] text-slate-800"
                            />
                            <button
                              type="button"
                              disabled={!newCategoryName.trim() || categorySaving}
                              onClick={() => handleCreateCategory("new")}
                              className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#1b426e] hover:bg-[#143355] text-white disabled:opacity-50 cursor-pointer shadow-xs shrink-0 flex items-center gap-1"
                            >
                              {categorySaving ? "Guardando..." : "Guardar"}
                            </button>
                          </div>
                          {categoryError && (
                            <p className="text-[11px] text-rose-600 font-semibold">{categoryError}</p>
                          )}
                        </div>
                      ) : (
                        <select
                          value={newProductForm.category}
                          onChange={(e) => {
                            if (e.target.value === "__NEW_CATEGORY__") {
                              setQuickCategoryInputNewProduct(true);
                              setNewCategoryName("");
                              setCategoryError("");
                            } else {
                              setNewProductForm({ ...newProductForm, category: e.target.value });
                            }
                          }}
                          className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#1b426e] text-slate-800 cursor-pointer"
                        >
                          <option value="">Sin categoría</option>
                          {localCategories.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                          <option value="__NEW_CATEGORY__" className="font-bold text-[#1b426e]">
                            ➕ Crear nueva categoría...
                          </option>
                        </select>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Foto del producto</label>
                      <div className="flex items-center gap-3">
                        {newProductForm.imageUrl ? (
                          <div className="relative w-16 h-16 shrink-0">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={newProductForm.imageUrl}
                              alt="Foto del producto"
                              className="w-16 h-16 rounded-lg object-cover border border-slate-200"
                            />
                            <button
                              type="button"
                              onClick={() => setNewProductForm({ ...newProductForm, imageUrl: "" })}
                              className="absolute -top-1.5 -right-1.5 bg-rose-500 hover:bg-rose-600 text-white rounded-full p-0.5 cursor-pointer shadow"
                              title="Quitar foto"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        ) : (
                          <div className="w-16 h-16 shrink-0 rounded-lg bg-slate-50 border border-dashed border-slate-300 flex items-center justify-center">
                            <ImageIcon className="w-5 h-5 text-slate-300" />
                          </div>
                        )}
                        <label className="px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold cursor-pointer inline-flex items-center gap-1.5">
                          <Upload className="w-3.5 h-3.5" />
                          {imageUploading ? "Subiendo..." : "Subir imagen"}
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp,image/gif"
                            className="hidden"
                            disabled={imageUploading}
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              e.target.value = "";
                              if (!file) return;
                              const url = await uploadProductImage(file);
                              if (url) setNewProductForm((prev) => ({ ...prev, imageUrl: url }));
                            }}
                          />
                        </label>
                      </div>
                      {imageUploadError && (
                        <p className="mt-1 text-[11px] font-semibold text-rose-600">{imageUploadError}</p>
                      )}
                      <p className="mt-1 text-[11px] text-slate-400">JPG, PNG, WEBP o GIF. Máx. 5 MB.</p>
                    </div>
                  </div>
                )}
              </div>

              {/* SECTION: SALES INFO */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
                <div
                  className="flex items-center justify-between cursor-pointer select-none"
                  onClick={() =>
                    setProductSectionsOpen((prev) => ({ ...prev, sales: !prev.sales }))
                  }
                >
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Información de ventas
                  </h3>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 transition-transform ${
                      productSectionsOpen.sales ? "rotate-180" : ""
                    }`}
                  />
                </div>

                {productSectionsOpen.sales && (
                  <div className="space-y-4 pt-2 border-t border-slate-100">
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        id="isSold"
                        checked={newProductForm.isSold}
                        onChange={(e) => setNewProductForm({ ...newProductForm, isSold: e.target.checked })}
                        className="rounded text-[#1b426e] focus:ring-[#1b426e]"
                      />
                      <label htmlFor="isSold" className="text-xs font-semibold text-slate-700 cursor-pointer">
                        Vendo este producto / servicio a mis clientes
                      </label>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Costo del producto ({currencySymbol})
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        value={newProductForm.cost}
                        onChange={(e) => setNewProductForm({ ...newProductForm, cost: parseFloat(e.target.value) || 0 })}
                        className="w-full px-3.5 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#1b426e] text-slate-900 font-mono"
                      />
                    </div>

                    {newProductForm.isSold && (
                      <div className="space-y-3 pl-6 border-l-2 border-slate-200">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Precio de venta base — P1 General ({currencySymbol}) *
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            value={newProductForm.price}
                            onChange={(e) => setNewProductForm({ ...newProductForm, price: parseFloat(e.target.value) || 0 })}
                            className="w-full px-3.5 py-2 text-xs rounded-lg border border-blue-200 bg-white focus:outline-none focus:border-[#1b426e] text-slate-900 font-mono font-bold"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-2.5 pt-1">
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                              Precio 2 — Mayorista ({currencySymbol})
                            </label>
                            <input
                              type="number"
                              step="0.01"
                              value={newProductForm.price2}
                              onChange={(e) => setNewProductForm({ ...newProductForm, price2: parseFloat(e.target.value) || 0 })}
                              placeholder="Opcional"
                              className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#1b426e] text-slate-900 font-mono"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                              Precio 3 — Especial ({currencySymbol})
                            </label>
                            <input
                              type="number"
                              step="0.01"
                              value={newProductForm.price3}
                              onChange={(e) => setNewProductForm({ ...newProductForm, price3: parseFloat(e.target.value) || 0 })}
                              placeholder="Opcional"
                              className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-white focus:outline-none focus:border-[#1b426e] text-slate-900 font-mono"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Descripción para facturas
                          </label>
                          <textarea
                            rows={2}
                            value={newProductForm.salesDescription}
                            onChange={(e) => setNewProductForm({ ...newProductForm, salesDescription: e.target.value })}
                            placeholder="Texto descriptivo que aparecerá en la factura"
                            className="w-full px-3.5 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#1b426e] text-slate-900"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Cuenta de ingresos
                          </label>
                          <select
                            value={newProductForm.incomeAccountId}
                            onChange={(e) => setNewProductForm({ ...newProductForm, incomeAccountId: e.target.value })}
                            className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#1b426e] text-slate-800"
                          >
                            <option value="7000">7000 - Ingresos por Ventas</option>
                            <option value="7100">7100 - Ventas de Servicios de Impresión</option>
                            {accounts
                              .filter((a) => a.type === "INGRESOS" || a.type === "INGRESOS_OPERATIVOS" || a.type === "REVENUE")
                              .map((acc) => (
                                <option key={acc.id} value={acc.code}>
                                  {acc.code} - {acc.name}
                                </option>
                              ))}
                          </select>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* SECTION: PURCHASES INFO */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
                <div
                  className="flex items-center justify-between cursor-pointer select-none"
                  onClick={() =>
                    setProductSectionsOpen((prev) => ({ ...prev, purchases: !prev.purchases }))
                  }
                >
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Información de compras
                  </h3>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 transition-transform ${
                      productSectionsOpen.purchases ? "rotate-180" : ""
                    }`}
                  />
                </div>

                {productSectionsOpen.purchases && (
                  <div className="space-y-4 pt-2 border-t border-slate-100">
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        id="isPurchased"
                        checked={newProductForm.isPurchased}
                        onChange={(e) => setNewProductForm({ ...newProductForm, isPurchased: e.target.checked })}
                        className="rounded text-[#1b426e] focus:ring-[#1b426e]"
                      />
                      <label htmlFor="isPurchased" className="text-xs font-semibold text-slate-700 cursor-pointer">
                        Compro este producto / insumo a un proveedor
                      </label>
                    </div>

                    {newProductForm.isPurchased && (
                      <div className="space-y-3 pl-6 border-l-2 border-slate-200">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Descripción para órdenes de compra
                          </label>
                          <textarea
                            rows={2}
                            value={newProductForm.purchaseDescription}
                            onChange={(e) => setNewProductForm({ ...newProductForm, purchaseDescription: e.target.value })}
                            placeholder="Descripción para órdenes de compra al proveedor"
                            className="w-full px-3.5 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#1b426e] text-slate-900"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Cuenta de gastos / costo
                          </label>
                          <select
                            value={newProductForm.expenseAccountId}
                            onChange={(e) => setNewProductForm({ ...newProductForm, expenseAccountId: e.target.value })}
                            className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-[#1b426e] text-slate-800"
                          >
                            <option value="5000">5000 - Costo de Ventas</option>
                            <option value="6000">6000 - Gastos Operativos</option>
                            {accounts
                              .filter((a) => a.type === "COSTOS" || a.type === "GASTOS" || a.type === "EXPENSE")
                              .map((acc) => (
                                <option key={acc.id} value={acc.code}>
                                  {acc.code} - {acc.name}
                                </option>
                              ))}
                          </select>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </form>

            {/* Footer Buttons */}
            <div className="bg-white border-t border-slate-200 px-6 py-4 flex items-center justify-between sticky bottom-0 z-10">
              <button
                type="button"
                onClick={() => setShowNewProductDrawer(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 font-semibold text-xs transition cursor-pointer"
              >
                Cancelar
              </button>

              <div className="relative inline-flex rounded-lg shadow-sm">
                <button
                  type="button"
                  onClick={(e) => handleCreateProduct(e, false)}
                  disabled={productDrawerLoading}
                  className="px-4 py-2 rounded-l-lg bg-[#1b426e] hover:bg-[#143355] text-white font-semibold text-xs transition cursor-pointer disabled:opacity-50 flex items-center gap-1"
                >
                  {productDrawerLoading ? "Guardando..." : "Guardar"}
                </button>
                <button
                  type="button"
                  onClick={() => setShowProductSaveDropdown(!showProductSaveDropdown)}
                  className="px-2.5 py-2 rounded-r-lg bg-[#143355] hover:bg-[#d06512] text-white border-l border-white/20 transition cursor-pointer flex items-center justify-center"
                >
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showProductSaveDropdown ? "rotate-180" : ""}`} />
                </button>

                {showProductSaveDropdown && (
                  <div className="absolute bottom-full right-0 mb-2 w-52 bg-white rounded-xl shadow-2xl border border-slate-200 py-1 z-30 animate-in fade-in zoom-in-95 duration-150">
                    <button
                      type="button"
                      onClick={() => {
                        setShowProductSaveDropdown(false);
                        handleCreateProduct(undefined, false);
                      }}
                      className="w-full text-left px-4 py-2.5 text-xs text-slate-700 hover:bg-[#fff7ed] hover:text-[#1b426e] font-semibold transition cursor-pointer flex items-center gap-2"
                    >
                      <span>Guardar y cerrar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowProductSaveDropdown(false);
                        handleCreateProduct(undefined, true);
                      }}
                      className="w-full text-left px-4 py-2.5 text-xs text-slate-700 hover:bg-[#fff7ed] hover:text-[#1b426e] font-semibold transition cursor-pointer flex items-center gap-2"
                    >
                      <Plus className="w-4 h-4 text-[#1b426e]" />
                      <span>Guardar y crear nuevo</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* ================= MODAL: GESTIÓN DE LOTES Y VENCIMIENTOS ================= */}
      {showLotModal && activeLotItem && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 space-y-5">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 font-bold text-xs border border-amber-200 inline-flex items-center gap-1.5">
                    <Package className="w-3.5 h-3.5 text-amber-600" />
                    <span>Lotes & Vencimientos</span>
                  </span>
                  <h3 className="text-base font-bold text-slate-900">{activeLotItem.sku}</h3>
                </div>
                <p className="text-xs text-slate-500 mt-1">{activeLotItem.description}</p>
              </div>
              <button
                type="button"
                onClick={() => setShowLotModal(false)}
                className="text-slate-400 hover:text-slate-600 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Alerts */}
            {lotError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                {lotError}
              </div>
            )}
            {lotSuccess && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold">
                {lotSuccess}
              </div>
            )}

            {/* Form: Add Lot */}
            <form onSubmit={handleCreateLot} className="bg-slate-50 border border-slate-200 p-4 rounded-xl space-y-3 text-xs">
              <h4 className="font-bold text-slate-800 text-xs">Registrar Nuevo Lote</h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Nº de Lote *</label>
                  <input
                    type="text"
                    required
                    placeholder="Ej. LOT-2026-001"
                    value={newLotForm.lotNumber}
                    onChange={(e) => setNewLotForm({ ...newLotForm, lotNumber: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-white border border-slate-200 font-mono text-slate-900 focus:outline-none focus:border-[#1b426e]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Cantidad *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={newLotForm.quantity}
                    onChange={(e) => setNewLotForm({ ...newLotForm, quantity: Number(e.target.value) })}
                    className="w-full px-3 py-2 rounded-lg bg-white border border-slate-200 font-mono font-bold text-slate-900 focus:outline-none focus:border-[#1b426e]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Fecha Vencimiento</label>
                  <input
                    type="date"
                    value={newLotForm.expirationDate}
                    onChange={(e) => setNewLotForm({ ...newLotForm, expirationDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-white border border-slate-200 text-slate-900 focus:outline-none focus:border-[#1b426e]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Fecha Fabricación</label>
                  <input
                    type="date"
                    value={newLotForm.manufactureDate}
                    onChange={(e) => setNewLotForm({ ...newLotForm, manufactureDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-white border border-slate-200 text-slate-900 focus:outline-none focus:border-[#1b426e]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Notas / Proveedor</label>
                  <input
                    type="text"
                    placeholder="Ej. Insumo importado..."
                    value={newLotForm.notes}
                    onChange={(e) => setNewLotForm({ ...newLotForm, notes: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-white border border-slate-200 text-slate-900 focus:outline-none focus:border-[#1b426e]"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={lotLoading}
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-semibold cursor-pointer shadow-xs disabled:opacity-50"
                >
                  {lotLoading ? "Agregando..." : "+ Agregar Lote"}
                </button>
              </div>
            </form>

            {/* List of Lots */}
            <div className="space-y-2">
              <h4 className="font-bold text-slate-800 text-xs">Lotes Registrados ({lotList.length})</h4>
              <div className="max-h-60 overflow-y-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 font-bold text-slate-600 sticky top-0">
                    <tr>
                      <th className="p-2.5">LOTE</th>
                      <th className="p-2.5 text-right">CANTIDAD</th>
                      <th className="p-2.5">VENCIMIENTO</th>
                      <th className="p-2.5">NOTAS</th>
                      <th className="p-2.5 text-right">ACCIONES</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {lotList.map((lot) => (
                      <tr key={lot.id} className="hover:bg-slate-50">
                        <td className="p-2.5 font-mono font-bold text-slate-900">{lot.lotNumber}</td>
                        <td className="p-2.5 text-right font-mono font-bold text-amber-700">{lot.quantity}</td>
                        <td className="p-2.5 font-mono text-slate-700">{lot.expirationDate || "-"}</td>
                        <td className="p-2.5 text-slate-500 truncate max-w-[150px]">{lot.notes || "-"}</td>
                        <td className="p-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteLot(lot.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer inline-flex items-center justify-center"
                            title="Eliminar lote"
                            aria-label="Eliminar lote"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                    {lotList.length === 0 && (
                      <tr>
                        <td colSpan={5} className="p-6 text-center text-slate-400">
                          No hay lotes registrados para este producto.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex justify-end pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowLotModal(false)}
                className="px-5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs transition cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: GESTIÓN DE NÚMEROS DE SERIE ================= */}
      {showSerialModal && activeSerialItem && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 space-y-5">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-purple-50 text-purple-700 font-bold text-xs border border-purple-200 inline-flex items-center gap-1.5">
                    <Tag className="w-3.5 h-3.5 text-purple-600" />
                    <span>Números de Serie</span>
                  </span>
                  <h3 className="text-base font-bold text-slate-900">{activeSerialItem.sku}</h3>
                </div>
                <p className="text-xs text-slate-500 mt-1">{activeSerialItem.description}</p>
              </div>
              <button
                type="button"
                onClick={() => setShowSerialModal(false)}
                className="text-slate-400 hover:text-slate-600 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Alerts */}
            {serialError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                {serialError}
              </div>
            )}
            {serialSuccess && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold">
                {serialSuccess}
              </div>
            )}

            {/* Form: Add Serial */}
            <form onSubmit={handleCreateSerial} className="bg-slate-50 border border-slate-200 p-4 rounded-xl space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-slate-800 text-xs">Registrar Números de Serie</h4>
                <div className="flex bg-slate-200 p-0.5 rounded-lg text-[11px]">
                  <button
                    type="button"
                    onClick={() => setSerialInputMode("single")}
                    className={`px-2.5 py-0.5 rounded-md font-semibold cursor-pointer ${
                      serialInputMode === "single" ? "bg-white text-purple-900 shadow-xs" : "text-slate-600"
                    }`}
                  >
                    Individual
                  </button>
                  <button
                    type="button"
                    onClick={() => setSerialInputMode("bulk")}
                    className={`px-2.5 py-0.5 rounded-md font-semibold cursor-pointer ${
                      serialInputMode === "bulk" ? "bg-white text-purple-900 shadow-xs" : "text-slate-600"
                    }`}
                  >
                    Masivo (Lector)
                  </button>
                </div>
              </div>

              {serialInputMode === "single" ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Nº de Serie *</label>
                    <input
                      type="text"
                      required
                      placeholder="SN-998822..."
                      value={singleSerialForm.serialNumber}
                      onChange={(e) => setSingleSerialForm({ ...singleSerialForm, serialNumber: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg bg-white border border-slate-200 font-mono text-slate-900 focus:outline-none focus:border-[#1b426e]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Estado Inicial</label>
                    <select
                      value={singleSerialForm.status}
                      onChange={(e) => setSingleSerialForm({ ...singleSerialForm, status: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg bg-white border border-slate-200 text-slate-900 focus:outline-none focus:border-[#1b426e]"
                    >
                      <option value="DISPONIBLE">DISPONIBLE</option>
                      <option value="RESERVADO">RESERVADO</option>
                      <option value="DEFECTUOSO">DEFECTUOSO</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Notas / Ubicación</label>
                    <input
                      type="text"
                      placeholder="Estante A3..."
                      value={singleSerialForm.notes}
                      onChange={(e) => setSingleSerialForm({ ...singleSerialForm, notes: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg bg-white border border-slate-200 text-slate-900 focus:outline-none focus:border-[#1b426e]"
                    />
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Pegar o escanear números de serie (separados por salto de línea o coma):
                  </label>
                  <textarea
                    rows={3}
                    required
                    placeholder="SN-1001&#10;SN-1002&#10;SN-1003"
                    value={bulkSerialText}
                    onChange={(e) => setBulkSerialText(e.target.value)}
                    className="w-full p-2.5 rounded-lg bg-white border border-slate-200 font-mono text-slate-900 focus:outline-none focus:border-[#1b426e]"
                  />
                </div>
              )}

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={serialLoading}
                  className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-semibold cursor-pointer shadow-xs disabled:opacity-50"
                >
                  {serialLoading ? "Registrando..." : "+ Agregar Números de Serie"}
                </button>
              </div>
            </form>

            {/* List of Serials */}
            <div className="space-y-2">
              <h4 className="font-bold text-slate-800 text-xs">Series Registradas ({serialList.length})</h4>
              <div className="max-h-60 overflow-y-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 font-bold text-slate-600 sticky top-0">
                    <tr>
                      <th className="p-2.5">SERIE</th>
                      <th className="p-2.5">ESTADO</th>
                      <th className="p-2.5 text-right">ACCIONES</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {serialList.map((serial) => (
                      <tr key={serial.id} className="hover:bg-slate-50">
                        <td className="p-2.5 font-mono font-bold text-slate-900">{serial.serialNumber}</td>
                        <td className="p-2.5">
                          <select
                            value={serial.status}
                            onChange={(e) => handleUpdateSerialStatus(serial.id, e.target.value)}
                            className="px-2 py-1 rounded bg-white border border-slate-200 text-xs font-semibold cursor-pointer"
                          >
                            <option value="DISPONIBLE">DISPONIBLE</option>
                            <option value="VENDIDO">VENDIDO</option>
                            <option value="RESERVADO">RESERVADO</option>
                            <option value="DEFECTUOSO">DEFECTUOSO</option>
                          </select>
                        </td>
                        <td className="p-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteSerial(serial.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer inline-flex items-center justify-center"
                            title="Eliminar número de serie"
                            aria-label="Eliminar número de serie"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                    {serialList.length === 0 && (
                      <tr>
                        <td colSpan={3} className="p-6 text-center text-slate-400">
                          No hay números de serie registrados para este producto.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex justify-end pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowSerialModal(false)}
                className="px-5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs transition cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: REPORTE OFICIAL DE INVENTARIO / IMPRESIÓN ================= */}
      {showPrintReportModal && (
        <div className="fixed inset-0 z-50 flex flex-col bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200 overflow-y-auto print:static print:inset-auto print:bg-white print:overflow-visible print:block print:p-0">
          {/* TOP CONTROL BAR (HIDDEN DURING PRINT) */}
          <div className="bg-white border-b border-slate-200 px-4 sm:px-6 py-3 sticky top-0 z-30 shadow-md print:hidden flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-[#1b426e] text-white flex items-center justify-center">
                  <FileText className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 leading-tight">
                    {printReportType === "lotes"
                      ? "Reporte Oficial de Lotes y Vencimientos (FEFO)"
                      : printReportType === "series"
                      ? "Reporte de Números de Serie y Trazabilidad"
                      : "Reporte de Inventario y Valorización de Existencias"}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Formato ejecutivo oficial listo para impresión y exportación en PDF
                  </p>
                </div>
              </div>

              {/* Selector de tipo de reporte */}
              <div className="flex items-center bg-slate-100 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setPrintReportType("inventario")}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    printReportType === "inventario"
                      ? "bg-white text-[#1b426e] shadow-2xs font-bold"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Inventario
                </button>
                <button
                  type="button"
                  onClick={() => setPrintReportType("lotes")}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    printReportType === "lotes"
                      ? "bg-white text-amber-700 shadow-2xs font-bold"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Lotes
                </button>
                <button
                  type="button"
                  onClick={() => setPrintReportType("series")}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    printReportType === "series"
                      ? "bg-white text-purple-700 shadow-2xs font-bold"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Series
                </button>
              </div>

              {/* Selector de Alcance (Filtro) */}
              <div className="flex items-center gap-1.5 text-xs">
                <span className="text-slate-500 font-medium hidden sm:inline">Alcance:</span>
                <select
                  value={printReportScope}
                  onChange={(e) => setPrintReportScope(e.target.value as any)}
                  className="px-2.5 py-1 text-xs font-semibold rounded-xl border border-slate-200 bg-slate-50 text-slate-800 focus:outline-none focus:ring-1 focus:ring-[#1b426e] cursor-pointer"
                >
                  <option value="filtrados">
                    Filtro actual ({printReportType === "lotes" ? filteredAllLots.length : printReportType === "series" ? filteredAllSerials.length : filteredInventory.length} ítems)
                  </option>
                  <option value="todos">
                    Todo el catálogo ({printReportType === "lotes" ? allLots.length : printReportType === "series" ? allSerials.length : localInventory.length} ítems)
                  </option>
                  <option value="con-stock">Solo con existencias disponibles</option>
                  <option value="bajo-stock">Solo bajo stock / alerta</option>
                </select>
              </div>

              {/* Opciones especiales para Inventario */}
              {printReportType === "inventario" && (
                <div className="flex items-center gap-3 border-l border-slate-200 pl-3">
                  <label className="flex items-center gap-1.5 text-xs text-slate-700 font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={printIncludeValuation}
                      onChange={(e) => setPrintIncludeValuation(e.target.checked)}
                      className="rounded text-[#1b426e] focus:ring-[#1b426e] cursor-pointer"
                    />
                    <span>Ver costos y valores</span>
                  </label>
                  <label className="flex items-center gap-1.5 text-xs text-slate-700 font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={printPhysicalCountMode}
                      onChange={(e) => setPrintPhysicalCountMode(e.target.checked)}
                      className="rounded text-[#1b426e] focus:ring-[#1b426e] cursor-pointer"
                    />
                    <span>Modo toma física (auditoría)</span>
                  </label>
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-2 self-end lg:self-auto">
              <button
                type="button"
                onClick={handleDownloadReportPdf}
                disabled={isGeneratingPdf}
                className="px-3.5 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs transition cursor-pointer flex items-center gap-1.5 shadow-2xs disabled:opacity-50"
                title="Descargar archivo PDF oficial del reporte"
              >
                <Download className="w-3.5 h-3.5 text-emerald-600" />
                <span>{isGeneratingPdf ? "Generando..." : "Descargar PDF"}</span>
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-1.5 rounded-xl bg-[#1b426e] hover:bg-[#143355] text-white font-bold text-xs transition cursor-pointer flex items-center gap-1.5 shadow-md shadow-[#1b426e]/20"
                title="Imprimir documento oficial en impresora o guardar como PDF"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Imprimir Documento</span>
              </button>

              <button
                type="button"
                onClick={() => setShowPrintReportModal(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                title="Cerrar vista previa"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* REPORT DOCUMENT CANVAS */}
          <div className="flex-1 p-4 sm:p-6 lg:p-8 flex justify-center print:p-0 print:m-0 print:block">
            <div
              id="printable-inventory-report"
              className="printable-document bg-white w-full max-w-5xl rounded-2xl shadow-xl p-8 sm:p-12 border border-slate-200 print:border-none print:shadow-none print:rounded-none print:p-0 print:m-0 print:max-w-none text-slate-900"
            >
              <div id="printable-inventory-report-content" className="space-y-6">
                {/* Header: Company Info and Official Report Title Box */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6 pb-6 border-b-2 border-slate-900">
                  <div className="space-y-1 max-w-md">
                    {internalCompanyLogo ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={internalCompanyLogo}
                        alt="Logo"
                        className="h-12 max-w-[200px] object-contain mb-2"
                      />
                    ) : (
                      <div className="flex items-center gap-2 mb-2">
                        <div className="w-9 h-9 rounded-lg bg-[#1b426e] text-white flex items-center justify-center font-bold text-sm">
                          {((internalCompanySettings?.nombreLegal || internalCompanySettings?.nombre || "P").charAt(0)).toUpperCase()}
                        </div>
                        <span className="font-extrabold text-sm tracking-tight text-[#1b426e]">
                          PRADO ERP
                        </span>
                      </div>
                    )}
                    <h1 className="text-base font-black text-slate-900 uppercase tracking-tight leading-snug">
                      {internalCompanySettings?.nombreLegal || internalCompanySettings?.nombre || "EMPRESA PRADO"}
                    </h1>
                    {internalCompanySettings?.taxId && (
                      <p className="text-xs font-mono font-bold text-slate-700">
                        RTN: {internalCompanySettings.taxId}
                      </p>
                    )}
                    {internalCompanySettings?.direccion && (
                      <p className="text-[11px] text-slate-600 leading-tight">
                        {internalCompanySettings.direccion}
                      </p>
                    )}
                    {(internalCompanySettings?.telefono || internalCompanySettings?.email) && (
                      <p className="text-[11px] text-slate-500">
                        {[
                          internalCompanySettings?.telefono ? `Tel: ${internalCompanySettings.telefono}` : "",
                          internalCompanySettings?.email ? `Correo: ${internalCompanySettings.email}` : "",
                        ].filter(Boolean).join(" • ")}
                      </p>
                    )}
                  </div>

                  {/* Right Document Box */}
                  <div className="text-right border border-slate-300 rounded-xl p-3.5 bg-slate-50/80 min-w-[260px] space-y-1">
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                      DOCUMENTO OFICIAL DE CONTROL
                    </span>
                    <h2 className="text-sm font-black text-[#1b426e] uppercase tracking-tight">
                      {printReportType === "lotes"
                        ? "CONTROL DE LOTES & FEFO"
                        : printReportType === "series"
                        ? "TRAZABILIDAD DE SERIES"
                        : "EXISTENCIAS Y VALORIZACIÓN"}
                    </h2>
                    <div className="text-[11px] text-slate-600 pt-1 space-y-0.5 font-medium">
                      <p>
                        <b>Fecha emisión:</b> {new Date().toLocaleDateString("es-HN", { year: "numeric", month: "long", day: "numeric" })}
                      </p>
                      <p>
                        <b>Hora:</b> {new Date().toLocaleTimeString("es-HN", { hour: "2-digit", minute: "2-digit" })}
                      </p>
                      <p>
                        <b>Alcance:</b> {printReportScope === "todos" ? "Catálogo Completo" : printReportScope === "con-stock" ? "Solo con Stock" : printReportScope === "bajo-stock" ? "Bajo Stock / Alerta" : "Filtro Seleccionado"}
                      </p>
                      <p className="text-[10px] text-slate-400 font-mono">
                        PRADO-REP-{new Date().toISOString().slice(0, 10).replace(/-/g, "")}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Executive Summary Bar */}
                {printReportType === "inventario" && (
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-xs">
                    <div>
                      <span className="text-[10px] font-semibold text-slate-500 uppercase block">Artículos</span>
                      <span className="text-base font-black text-slate-900 font-mono">{invStats.totalItems}</span>
                    </div>
                    <div>
                      <span className="text-[10px] font-semibold text-slate-500 uppercase block">Existencias Totales</span>
                      <span className="text-base font-black text-[#1b426e] font-mono">{invStats.totalUnits.toLocaleString("es-HN")}</span>
                    </div>
                    {printIncludeValuation && !printPhysicalCountMode && (
                      <>
                        <div>
                          <span className="text-[10px] font-semibold text-slate-500 uppercase block">Valor al Costo</span>
                          <span className="text-base font-black text-slate-900 font-mono">{formatCurrency(invStats.totalCostValue)}</span>
                        </div>
                        <div>
                          <span className="text-[10px] font-semibold text-slate-500 uppercase block">Valor a Precio Venta</span>
                          <span className="text-base font-black text-emerald-700 font-mono">{formatCurrency(invStats.totalRetailValue)}</span>
                        </div>
                        <div>
                          <span className="text-[10px] font-semibold text-slate-500 uppercase block">Margen Proyectado</span>
                          <span className="text-base font-black text-indigo-700 font-mono">{invStats.grossMarginPct}%</span>
                        </div>
                      </>
                    )}
                    {printPhysicalCountMode && (
                      <div className="col-span-3 text-right flex items-center justify-end text-[11px] font-semibold text-amber-700">
                        <span className="px-2.5 py-1 rounded-lg bg-amber-100/70 border border-amber-200">
                          Modo Auditoría Física — Espacios habilitados para conteo manual
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {printReportType === "lotes" && (
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 p-3.5 bg-amber-50/50 rounded-xl border border-amber-200/80 text-xs">
                    <div>
                      <span className="text-[10px] font-semibold text-slate-500 uppercase block">Total Lotes</span>
                      <span className="text-base font-black text-slate-900 font-mono">{lotsStats.totalLots}</span>
                    </div>
                    <div>
                      <span className="text-[10px] font-semibold text-slate-500 uppercase block">Unidades en Lotes</span>
                      <span className="text-base font-black text-[#1b426e] font-mono">{lotsStats.totalUnits.toLocaleString("es-HN")}</span>
                    </div>
                    <div>
                      <span className="text-[10px] font-semibold text-emerald-700 uppercase block">Lotes Vigentes</span>
                      <span className="text-base font-black text-emerald-700 font-mono">{lotsStats.vigentes}</span>
                    </div>
                    <div>
                      <span className="text-[10px] font-semibold text-rose-700 uppercase block">Vencidos / Por Vencer</span>
                      <span className="text-base font-black text-rose-700 font-mono">{lotsStats.porVencer + lotsStats.vencidos}</span>
                    </div>
                    <div>
                      <span className="text-[10px] font-semibold text-slate-500 uppercase block">Valor Total en Lotes</span>
                      <span className="text-base font-black text-slate-900 font-mono">{formatCurrency(lotsStats.totalCostValue)}</span>
                    </div>
                  </div>
                )}

                {printReportType === "series" && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 bg-purple-50/50 rounded-xl border border-purple-200/80 text-xs">
                    <div>
                      <span className="text-[10px] font-semibold text-slate-500 uppercase block">Series Registradas</span>
                      <span className="text-base font-black text-slate-900 font-mono">{serialsStats.totalSerials}</span>
                    </div>
                    <div>
                      <span className="text-[10px] font-semibold text-emerald-700 uppercase block">Disponibles</span>
                      <span className="text-base font-black text-emerald-700 font-mono">{serialsStats.disponibles}</span>
                    </div>
                    <div>
                      <span className="text-[10px] font-semibold text-[#1b426e] uppercase block">Vendidas</span>
                      <span className="text-base font-black text-[#1b426e] font-mono">{serialsStats.vendidos}</span>
                    </div>
                    <div>
                      <span className="text-[10px] font-semibold text-slate-500 uppercase block">En Garantía / Otros</span>
                      <span className="text-base font-black text-slate-800 font-mono">{serialsStats.otros}</span>
                    </div>
                  </div>
                )}

                {/* INVENTORY REPORT TABLE */}
                {printReportType === "inventario" && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse border border-slate-300">
                      <thead>
                        <tr className="bg-slate-100 border-b border-slate-300 text-slate-800 font-bold uppercase text-[10px] tracking-wider">
                          <th className="py-2.5 px-3 w-8 text-center border-r border-slate-200">#</th>
                          <th className="py-2.5 px-3 w-28 border-r border-slate-200">SKU / Código</th>
                          <th className="py-2.5 px-3 border-r border-slate-200">Descripción del Artículo</th>
                          <th className="py-2.5 px-3 w-24 border-r border-slate-200">Categoría</th>
                          <th className="py-2.5 px-3 w-20 text-center border-r border-slate-200">Control</th>
                          <th className="py-2.5 px-3 w-20 text-right border-r border-slate-200">Existencias</th>
                          {printIncludeValuation && !printPhysicalCountMode && (
                            <>
                              <th className="py-2.5 px-3 w-24 text-right border-r border-slate-200">Costo Unit.</th>
                              <th className="py-2.5 px-3 w-24 text-right border-r border-slate-200">Precio Venta</th>
                              <th className="py-2.5 px-3 w-28 text-right border-r border-slate-200">Valor Total</th>
                            </>
                          )}
                          {printPhysicalCountMode && (
                            <>
                              <th className="py-2.5 px-3 w-28 text-center border-r border-slate-200 bg-amber-50/60">Conteo Real</th>
                              <th className="py-2.5 px-3 w-24 text-center border-r border-slate-200 bg-amber-50/60">Diferencia</th>
                              <th className="py-2.5 px-3 border-r border-slate-200">Observaciones</th>
                            </>
                          )}
                          <th className="py-2.5 px-3 w-20 text-center">Estado</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 text-slate-800">
                        {reportInventoryItems.map((item, idx) => {
                          const valorTotal = (Number(item.quantity) || 0) * (Number(item.cost) || 0);
                          const isLowStock = item.quantity <= 5 && item.quantity > 0;
                          const isOutOfStock = item.quantity <= 0;

                          return (
                            <tr key={item.id || idx} className="hover:bg-slate-50/60 transition-colors">
                              <td className="py-2 px-3 text-center text-[10px] text-slate-500 border-r border-slate-200">
                                {idx + 1}
                              </td>
                              <td className="py-2 px-3 font-mono font-bold text-slate-900 border-r border-slate-200">
                                {item.sku}
                              </td>
                              <td className="py-2 px-3 font-medium text-slate-900 border-r border-slate-200">
                                {item.description}
                              </td>
                              <td className="py-2 px-3 text-slate-600 border-r border-slate-200">
                                {item.category || "-"}
                              </td>
                              <td className="py-2 px-3 text-center border-r border-slate-200">
                                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                                  {item.trackingType === "LOT" ? "Lote" : item.trackingType === "SERIAL" ? "Serie" : "Estándar"}
                                </span>
                              </td>
                              <td className="py-2 px-3 text-right font-mono font-bold text-slate-900 border-r border-slate-200">
                                {item.quantity}
                              </td>
                              {printIncludeValuation && !printPhysicalCountMode && (
                                <>
                                  <td className="py-2 px-3 text-right font-mono text-slate-700 border-r border-slate-200">
                                    {formatCurrency(item.cost)}
                                  </td>
                                  <td className="py-2 px-3 text-right font-mono text-slate-700 border-r border-slate-200">
                                    {formatCurrency(item.price)}
                                  </td>
                                  <td className="py-2 px-3 text-right font-mono font-bold text-[#1b426e] border-r border-slate-200">
                                    {formatCurrency(valorTotal)}
                                  </td>
                                </>
                              )}
                              {printPhysicalCountMode && (
                                <>
                                  <td className="py-2 px-3 border-r border-slate-200 text-center">
                                    <div className="h-6 w-16 mx-auto border border-dashed border-slate-400 rounded bg-white" />
                                  </td>
                                  <td className="py-2 px-3 border-r border-slate-200 text-center">
                                    <div className="h-6 w-16 mx-auto border border-dashed border-slate-400 rounded bg-white" />
                                  </td>
                                  <td className="py-2 px-3 border-r border-slate-200 text-slate-400 text-[10px]">
                                    ________________________
                                  </td>
                                </>
                              )}
                              <td className="py-2 px-3 text-center">
                                <span
                                  className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                    isOutOfStock
                                      ? "bg-rose-100 text-rose-800"
                                      : isLowStock
                                      ? "bg-amber-100 text-amber-800"
                                      : "bg-emerald-100 text-emerald-800"
                                  }`}
                                >
                                  {isOutOfStock ? "Agotado" : isLowStock ? "Bajo Stock" : "Normal"}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                      {/* Table Footer Totals */}
                      <tfoot>
                        <tr className="bg-slate-100 border-t-2 border-slate-800 font-bold text-slate-900">
                          <td colSpan={5} className="py-3 px-3 text-right uppercase text-[11px] border-r border-slate-200">
                            TOTALES CONSOLIDADOS:
                          </td>
                          <td className="py-3 px-3 text-right font-mono font-black text-sm border-r border-slate-200">
                            {invStats.totalUnits.toLocaleString("es-HN")}
                          </td>
                          {printIncludeValuation && !printPhysicalCountMode && (
                            <>
                              <td className="py-3 px-3 text-right font-mono text-xs border-r border-slate-200">
                                -
                              </td>
                              <td className="py-3 px-3 text-right font-mono text-xs border-r border-slate-200">
                                -
                              </td>
                              <td className="py-3 px-3 text-right font-mono font-black text-sm text-[#1b426e] border-r border-slate-200">
                                {formatCurrency(invStats.totalCostValue)}
                              </td>
                            </>
                          )}
                          {printPhysicalCountMode && (
                            <>
                              <td colSpan={3} className="py-3 px-3 border-r border-slate-200 text-center text-xs text-slate-500 italic">
                                Total Verificado en Toma Física
                              </td>
                            </>
                          )}
                          <td className="py-3 px-3 text-center text-[10px] text-slate-500">
                            {reportInventoryItems.length} registros
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                )}

                {/* LOTS REPORT TABLE */}
                {printReportType === "lotes" && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse border border-slate-300">
                      <thead>
                        <tr className="bg-slate-100 border-b border-slate-300 text-slate-800 font-bold uppercase text-[10px] tracking-wider">
                          <th className="py-2.5 px-3 w-8 text-center border-r border-slate-200">#</th>
                          <th className="py-2.5 px-3 w-28 border-r border-slate-200">SKU</th>
                          <th className="py-2.5 px-3 border-r border-slate-200">Producto</th>
                          <th className="py-2.5 px-3 w-28 border-r border-slate-200">Lote N.º</th>
                          <th className="py-2.5 px-3 w-24 text-center border-r border-slate-200">Fabricación</th>
                          <th className="py-2.5 px-3 w-24 text-center border-r border-slate-200">Vencimiento</th>
                          <th className="py-2.5 px-3 w-20 text-center border-r border-slate-200">Días</th>
                          <th className="py-2.5 px-3 w-24 text-center border-r border-slate-200">Estado FEFO</th>
                          <th className="py-2.5 px-3 w-20 text-right border-r border-slate-200">Stock Lote</th>
                          <th className="py-2.5 px-3 w-24 text-right border-r border-slate-200">Costo Unit.</th>
                          <th className="py-2.5 px-3 w-28 text-right">Valor Lote</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 text-slate-800">
                        {reportLotsItems.map((entry, idx) => {
                          const lotVal = (Number(entry.lot.quantity) || 0) * (Number(entry.item.cost) || 0);
                          return (
                            <tr key={entry.lot.id || idx} className="hover:bg-slate-50/60 transition-colors">
                              <td className="py-2 px-3 text-center text-[10px] text-slate-500 border-r border-slate-200">{idx + 1}</td>
                              <td className="py-2 px-3 font-mono font-bold text-slate-900 border-r border-slate-200">{entry.item.sku}</td>
                              <td className="py-2 px-3 font-medium text-slate-900 border-r border-slate-200">{entry.item.description}</td>
                              <td className="py-2 px-3 font-mono font-bold text-amber-800 border-r border-slate-200">{entry.lot.lotNumber}</td>
                              <td className="py-2 px-3 text-center text-slate-600 border-r border-slate-200">{entry.lot.manufactureDate || "-"}</td>
                              <td className="py-2 px-3 text-center font-semibold text-slate-800 border-r border-slate-200">{entry.lot.expirationDate || "-"}</td>
                              <td className="py-2 px-3 text-center font-mono font-bold text-slate-700 border-r border-slate-200">{entry.daysLeft !== null ? `${entry.daysLeft} d` : "-"}</td>
                              <td className="py-2 px-3 text-center border-r border-slate-200">
                                <span className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                  entry.status === "vencido" ? "bg-rose-100 text-rose-800" : entry.status === "por-vencer" ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"
                                }`}>
                                  {entry.status === "vencido" ? "Vencido" : entry.status === "por-vencer" ? "Por Vencer" : "Vigente"}
                                </span>
                              </td>
                              <td className="py-2 px-3 text-right font-mono font-bold text-slate-900 border-r border-slate-200">{entry.lot.quantity}</td>
                              <td className="py-2 px-3 text-right font-mono text-slate-700 border-r border-slate-200">{formatCurrency(entry.item.cost)}</td>
                              <td className="py-2 px-3 text-right font-mono font-bold text-slate-900">{formatCurrency(lotVal)}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                      <tfoot>
                        <tr className="bg-slate-100 border-t-2 border-slate-800 font-bold text-slate-900">
                          <td colSpan={8} className="py-3 px-3 text-right uppercase text-[11px] border-r border-slate-200">TOTALES LOTES:</td>
                          <td className="py-3 px-3 text-right font-mono font-black text-sm border-r border-slate-200">{lotsStats.totalUnits.toLocaleString("es-HN")}</td>
                          <td className="py-3 px-3 text-right font-mono text-xs border-r border-slate-200">-</td>
                          <td className="py-3 px-3 text-right font-mono font-black text-sm text-[#1b426e]">{formatCurrency(lotsStats.totalCostValue)}</td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                )}

                {/* SERIALS REPORT TABLE */}
                {printReportType === "series" && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse border border-slate-300">
                      <thead>
                        <tr className="bg-slate-100 border-b border-slate-300 text-slate-800 font-bold uppercase text-[10px] tracking-wider">
                          <th className="py-2.5 px-3 w-8 text-center border-r border-slate-200">#</th>
                          <th className="py-2.5 px-3 w-36 border-r border-slate-200">Número de Serie</th>
                          <th className="py-2.5 px-3 w-28 border-r border-slate-200">SKU</th>
                          <th className="py-2.5 px-3 border-r border-slate-200">Descripción del Artículo</th>
                          <th className="py-2.5 px-3 w-24 border-r border-slate-200">Categoría</th>
                          <th className="py-2.5 px-3 w-28 text-center border-r border-slate-200">Estado Serie</th>
                          <th className="py-2.5 px-3 w-24 text-right border-r border-slate-200">Costo Unit.</th>
                          <th className="py-2.5 px-3 w-24 text-right">Precio Venta</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 text-slate-800">
                        {reportSerialsItems.map((entry, idx) => (
                          <tr key={entry.serial.id || idx} className="hover:bg-slate-50/60 transition-colors">
                            <td className="py-2 px-3 text-center text-[10px] text-slate-500 border-r border-slate-200">{idx + 1}</td>
                            <td className="py-2 px-3 font-mono font-bold text-purple-900 border-r border-slate-200">{entry.serial.serialNumber}</td>
                            <td className="py-2 px-3 font-mono text-slate-900 border-r border-slate-200">{entry.item.sku}</td>
                            <td className="py-2 px-3 font-medium text-slate-900 border-r border-slate-200">{entry.item.description}</td>
                            <td className="py-2 px-3 text-slate-600 border-r border-slate-200">{entry.item.category || "-"}</td>
                            <td className="py-2 px-3 text-center border-r border-slate-200">
                              <span className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                entry.serial.status === "DISPONIBLE" ? "bg-emerald-100 text-emerald-800" : entry.serial.status === "VENDIDO" ? "bg-slate-200 text-slate-800" : "bg-amber-100 text-amber-800"
                              }`}>
                                {entry.serial.status}
                              </span>
                            </td>
                            <td className="py-2 px-3 text-right font-mono text-slate-700 border-r border-slate-200">{formatCurrency(entry.item.cost)}</td>
                            <td className="py-2 px-3 text-right font-mono font-bold text-slate-900">{formatCurrency(entry.item.price)}</td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="bg-slate-100 border-t-2 border-slate-800 font-bold text-slate-900">
                          <td colSpan={5} className="py-3 px-3 text-right uppercase text-[11px] border-r border-slate-200">TOTAL SERIES REGISTRADAS:</td>
                          <td className="py-3 px-3 text-center font-mono font-black text-sm border-r border-slate-200">{serialsStats.totalSerials}</td>
                          <td colSpan={2} className="py-3 px-3 text-center text-[11px] text-slate-600">
                            {serialsStats.disponibles} disponibles • {serialsStats.vendidos} vendidas
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                )}

                {/* Formal Declarations & Audit Signatures */}
                <div className="pt-6 border-t border-slate-200 space-y-8 break-inside-avoid">
                  <p className="text-[11px] text-slate-500 italic text-justify leading-relaxed">
                    Certificamos que el presente informe refleja fielmente las existencias físicas y valorizaciones monetarias
                    asentadas en el sistema de gestión contable e inventarios al momento de su generación.
                  </p>

                  <div className="grid grid-cols-3 gap-8 text-center text-xs pt-4">
                    <div className="border-t border-slate-400 pt-2 space-y-0.5">
                      <span className="font-bold text-slate-900 block">Responsable de Bodega / Almacén</span>
                      <span className="text-slate-500 text-[10px] block">Control Físico y Custodia</span>
                      <span className="text-slate-400 text-[9px]">Firma & Sello</span>
                    </div>

                    <div className="border-t border-slate-400 pt-2 space-y-0.5">
                      <span className="font-bold text-slate-900 block">Contador General / Auditor</span>
                      <span className="text-slate-500 text-[10px] block">Revisión y Cuadre Contable</span>
                      <span className="text-slate-400 text-[9px]">Firma & Sello</span>
                    </div>

                    <div className="border-t border-slate-400 pt-2 space-y-0.5">
                      <span className="font-bold text-slate-900 block">Gerencia General / Dirección</span>
                      <span className="text-slate-500 text-[10px] block">Aprobación y Visto Bueno</span>
                      <span className="text-slate-400 text-[9px]">Firma & Sello</span>
                    </div>
                  </div>
                </div>

                {/* Footer Notes */}
                <div className="pt-4 border-t border-slate-200 flex items-center justify-between text-[10px] text-slate-400">
                  <span>Prado ERP • Sistema Integrado de Planificación y Control de Recursos Empresariales</span>
                  <span>Documento Confidencial para Uso Interno y Fiscal</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: ELIMINAR ARTÍCULOS SELECCIONADOS ================= */}
      {showDeleteBulkModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-5">
            {/* Header */}
            <div className="flex items-start justify-between border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center shrink-0">
                  <Trash2 className="w-5 h-5 text-rose-600" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    ¿Eliminar {selectedItemIds.length}{" "}
                    {selectedItemIds.length === 1 ? "artículo seleccionado" : "artículos seleccionados"}?
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Esta acción es irreversible y eliminará definitivamente estos registros del catálogo.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!isBulkDeleting) setShowDeleteBulkModal(false);
                }}
                disabled={isBulkDeleting}
                className="text-slate-400 hover:text-slate-600 transition cursor-pointer disabled:opacity-30"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Error Message */}
            {bulkDeleteError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{bulkDeleteError}</span>
              </div>
            )}

            {/* Warning & Item Preview */}
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-700 flex items-center justify-between">
                <span>Artículos a eliminar:</span>
                <span className="text-slate-400 font-mono text-[11px]">{selectedItemIds.length} en total</span>
              </div>
              <div className="bg-slate-50 rounded-xl p-3 border border-slate-200/80 max-h-48 overflow-y-auto space-y-2 text-xs">
                {selectedPreviewItems.map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-2 border-b border-slate-100 pb-1.5 last:border-0 last:pb-0">
                    <div className="truncate flex items-center gap-2">
                      <span className="font-mono font-bold text-[#1b426e] shrink-0">{item.sku}</span>
                      <span className="text-slate-600 truncate">{item.description}</span>
                    </div>
                    <span className="font-mono text-slate-500 shrink-0 text-[11px]">{item.quantity} unids.</span>
                  </div>
                ))}
                {selectedItemIds.length > selectedPreviewItems.length && (
                  <div className="text-slate-400 italic text-[11px] pt-1 text-center">
                    ... y {selectedItemIds.length - selectedPreviewItems.length} artículo(s) más.
                  </div>
                )}
              </div>
              <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200/70 p-2.5 rounded-lg">
                <strong>Atención:</strong> Si alguno de estos artículos tiene lotes o números de serie registrados, también serán eliminados de manera permanente.
              </p>
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowDeleteBulkModal(false)}
                disabled={isBulkDeleting}
                className="px-4 py-2 rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 font-semibold text-xs transition cursor-pointer disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmBulkDelete}
                disabled={isBulkDeleting}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs transition cursor-pointer disabled:opacity-50 flex items-center gap-2 shadow-xs"
              >
                {isBulkDeleting ? (
                  <>
                    <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Eliminando...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Eliminar {selectedItemIds.length} {selectedItemIds.length === 1 ? "artículo" : "artículos"}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Quick Category Modal from Catalog Filter Toolbar */}
      {showCatalogCategoryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-slate-900/30 backdrop-blur-xs transition-opacity"
            onClick={() => setShowCatalogCategoryModal(false)}
          />
          <div className="relative bg-white rounded-2xl shadow-xl border border-slate-200 max-w-sm w-full p-5 space-y-4 animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
                <Tag className="w-4 h-4 text-[#1b426e]" />
                <span>Nueva Categoría de Producto</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowCatalogCategoryModal(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Ingresa el nombre de la nueva categoría para organizar tus productos e insumos.
            </p>
            <div className="space-y-3">
              <input
                type="text"
                autoFocus
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleCreateCategory("filter").then(() => setShowCatalogCategoryModal(false));
                  } else if (e.key === "Escape") {
                    setShowCatalogCategoryModal(false);
                  }
                }}
                placeholder="Ej. Líquidos, Tapas, Cajas..."
                className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-300 bg-white focus:outline-none focus:border-[#1b426e] text-slate-800"
              />
              {categoryError && (
                <p className="text-[11px] text-rose-600 font-semibold">{categoryError}</p>
              )}
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowCatalogCategoryModal(false)}
                className="px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={!newCategoryName.trim() || categorySaving}
                onClick={async () => {
                  await handleCreateCategory("filter");
                  setShowCatalogCategoryModal(false);
                }}
                className="px-4 py-2 text-xs font-semibold rounded-xl bg-[#1b426e] hover:bg-[#143355] text-white disabled:opacity-50 cursor-pointer shadow-xs"
              >
                {categorySaving ? "Guardando..." : "Guardar Categoría"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
