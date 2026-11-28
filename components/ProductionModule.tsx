"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  Factory,
  Layers,
  Plus,
  Search,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Trash2,
  Edit,
  Play,
  RotateCcw,
  Printer,
  ChevronLeft,
  ChevronRight,
  Boxes,
  ArrowRight,
  Package,
  Calendar,
  Building,
  User,
  Hash,
  X,
  FileCheck,
  AlertCircle,
  ExternalLink,
  PackageCheck,
  FileText,
  ArrowLeftRight,
  Undo2,
  MoreVertical,
  Eye,
} from "lucide-react";

interface ProductionModuleProps {
  inventory?: Array<{
    id: string;
    sku: string;
    description: string;
    quantity: number;
    cost?: number;
    price?: number;
  }>;
  customers?: Array<{
    id: string;
    name: string;
  }>;
  warehouses?: Array<{
    id: string;
    name: string;
  }>;
  defaultCurrencySymbol?: string;
  defaultCurrencyCode?: string;
  currentView?: string;
  initialTab?: "work-orders" | "boms";
  autoOpenWorkOrderCreate?: boolean;
  onAutoOpenWorkOrderCreateConsumed?: () => void;
  onChangeTab?: (tab: "work-orders" | "boms") => void;
  onNavigateToDashboard?: () => void;
  onNavigateToSalesOrders?: () => void;
  prefilledSalesOrder?: {
    id: string;
    orderNumber: string;
    customerName: string;
    items?: Array<{
      productName: string;
      sku?: string | null;
      quantityOrdered: number;
    }>;
  } | null;
  onClearPrefilledSalesOrder?: () => void;
}

export default function ProductionModule({
  inventory = [],
  customers = [],
  warehouses = [],
  defaultCurrencySymbol = "$",
  defaultCurrencyCode = "USD",
  currentView,
  initialTab,
  autoOpenWorkOrderCreate,
  onAutoOpenWorkOrderCreateConsumed,
  onChangeTab,
  onNavigateToDashboard,
  onNavigateToSalesOrders,
  prefilledSalesOrder,
  onClearPrefilledSalesOrder,
}: ProductionModuleProps) {
  // Tabs: 'work-orders' | 'boms'
  const [activeTab, setActiveTab] = useState<"work-orders" | "boms">(
    currentView === "boms" || initialTab === "boms" ? "boms" : "work-orders"
  );

  useEffect(() => {
    if (currentView === "boms") {
      setActiveTab("boms");
      setSearchQuery("");
    } else if (currentView === "ordenes-trabajo") {
      setActiveTab("work-orders");
      setSearchQuery("");
    }
  }, [currentView]);

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  // State: Data
  const [workOrders, setWorkOrders] = useState<any[]>([]);
  const [boms, setBoms] = useState<any[]>([]);
  const [salesOrdersList, setSalesOrdersList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [priorityFilter, setPriorityFilter] = useState("ALL");

  // Next suggested numbers
  const [nextWorkOrderNumber, setNextWorkOrderNumber] = useState("");
  const [nextBomCode, setNextBomCode] = useState("");

  // Modals
  const [showWorkOrderModal, setShowWorkOrderModal] = useState(false);
  const [editingWorkOrder, setEditingWorkOrder] = useState<any | null>(null);

  const [showBomModal, setShowBomModal] = useState(false);
  const [editingBom, setEditingBom] = useState<any | null>(null);

  const [viewingWorkOrder, setViewingWorkOrder] = useState<any | null>(null);
  const [closingWorkOrder, setClosingWorkOrder] = useState<any | null>(null);
  const [closingProducedQty, setClosingProducedQty] = useState<number>(0);
  const [closingNotes, setClosingNotes] = useState("");
  const [closeValidationResult, setCloseValidationResult] = useState<{
    hasMissing: boolean;
    missingItems: any[];
  } | null>(null);

  // Form states for Work Order
  const [woCreationMode, setWoCreationMode] = useState<"manual" | "sales_order">("manual");
  const [generateWorkOrdersForAllItems, setGenerateWorkOrdersForAllItems] = useState(false);
  const [woModalTab, setWoModalTab] = useState<"item" | "bom" | "notas">("item");
  const [productSearchInput, setProductSearchInput] = useState("");
  const [isProductDropdownOpen, setIsProductDropdownOpen] = useState(false);
  const [highlightedProductIndex, setHighlightedProductIndex] = useState(-1);
  const productDropdownRef = useRef<HTMLDivElement>(null);

  const [skuSearchInput, setSkuSearchInput] = useState("");
  const [isSkuDropdownOpen, setIsSkuDropdownOpen] = useState(false);
  const [highlightedSkuIndex, setHighlightedSkuIndex] = useState(-1);
  const skuDropdownRef = useRef<HTMLDivElement>(null);

  const [selectedSalesOrderId, setSelectedSalesOrderId] = useState("");
  const [selectedBomId, setSelectedBomId] = useState("");
  const [bomSearchInput, setBomSearchInput] = useState("");
  const [isBomDropdownOpen, setIsBomDropdownOpen] = useState(false);
  const [highlightedBomIndex, setHighlightedBomIndex] = useState(-1);
  const bomDropdownRef = useRef<HTMLDivElement>(null);
  const [woOrderNumber, setWoOrderNumber] = useState("");
  const [woProductName, setWoProductName] = useState("");
  const [woProductSku, setWoProductSku] = useState("");
  const [woCustomerName, setWoCustomerName] = useState("");
  const [woQuantityPlanned, setWoQuantityPlanned] = useState<number>(1);
  const [woUnit, setWoUnit] = useState("Unidades");
  const [woStartDate, setWoStartDate] = useState(new Date().toISOString().split("T")[0]);
  const [woDueDate, setWoDueDate] = useState("");
  const [woPriority, setWoPriority] = useState("MEDIA");
  const [woWarehouse, setWoWarehouse] = useState(warehouses[0]?.name || "Bodega Principal Zip Búfalo");
  const [woNotes, setWoNotes] = useState("");

  // Substitutions / customized materials for Work Order
  // Record<originalBomItemId, { inventoryItemId: string; sku: string; description: string; unitCost: number; unit?: string; quantityRequired?: number }>
  const [woSubstitutions, setWoSubstitutions] = useState<Record<string, any>>({});
  const [substitutingItemId, setSubstitutingItemId] = useState<string | null>(null);
  const [substituteSearchQuery, setSubstituteSearchQuery] = useState("");

  // Company settings for printable work order
  const [companySettings, setCompanySettings] = useState<any>({
    nombre: "PRADO ERP",
    nombreLegal: "PRADO ERP S.A. DE C.V.",
    direccion: "Honduras",
    telefono: "",
    email: "",
    taxId: "",
  });
  const [printingWorkOrder, setPrintingWorkOrder] = useState<any | null>(null);
  const [openWorkOrderActionMenuId, setOpenWorkOrderActionMenuId] = useState<string | null>(null);
  const [menuPosition, setMenuPosition] = useState<{ top: number; right: number }>({ top: 0, right: 0 });

  const getBomSearchLabel = (bom: any) =>
    `${bom.code} • ${bom.name} (${bom.finishedProductName})`;

  const filteredSkuSuggestions = useMemo(() => {
    const query = skuSearchInput.trim();
    if (!query) return inventory.slice(0, 15);
    const normalize = (value: string) =>
      value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const normalizedQuery = normalize(query);

    return inventory
      .filter((inv) =>
        [inv.sku || "", inv.description || ""].some((value) =>
          normalize(value).includes(normalizedQuery)
        )
      )
      .slice(0, 15);
  }, [inventory, skuSearchInput]);

  useEffect(() => {
    if (!isSkuDropdownOpen) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (skuDropdownRef.current && !skuDropdownRef.current.contains(event.target as Node)) {
        setIsSkuDropdownOpen(false);
        setHighlightedSkuIndex(-1);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [isSkuDropdownOpen]);

  const filteredProductSuggestions = useMemo(() => {
    const query = productSearchInput.trim();
    if (!query) return inventory.slice(0, 15);
    const normalize = (value: string) =>
      value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const normalizedQuery = normalize(query);

    return inventory
      .filter((inv) =>
        [inv.sku || "", inv.description || ""].some((value) =>
          normalize(value).includes(normalizedQuery)
        )
      )
      .slice(0, 15);
  }, [inventory, productSearchInput]);

  useEffect(() => {
    if (!isProductDropdownOpen) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (productDropdownRef.current && !productDropdownRef.current.contains(event.target as Node)) {
        setIsProductDropdownOpen(false);
        setHighlightedProductIndex(-1);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [isProductDropdownOpen]);

  const filteredBomSuggestions = useMemo(() => {
    const query = bomSearchInput.trim();
    if (!query) return boms.slice(0, 15);
    const normalize = (value: string) =>
      value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const normalizedQuery = normalize(query);

    return boms
      .filter((bom) =>
        [
          bom.code || "",
          bom.name || "",
          bom.finishedProductName || "",
          bom.finishedProductSku || "",
        ].some((value) => normalize(value).includes(normalizedQuery))
      )
      .slice(0, 15);
  }, [boms, bomSearchInput]);

  useEffect(() => {
    if (!isBomDropdownOpen) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (bomDropdownRef.current && !bomDropdownRef.current.contains(event.target as Node)) {
        setIsBomDropdownOpen(false);
        setHighlightedBomIndex(-1);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [isBomDropdownOpen]);

  useEffect(() => {
    if (!openWorkOrderActionMenuId) return;
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest("[data-wo-action-menu]")) {
        setOpenWorkOrderActionMenuId(null);
      }
    };
    const handleScrollOrResize = () => {
      setOpenWorkOrderActionMenuId(null);
    };
    document.addEventListener("mousedown", handleOutsideClick);
    window.addEventListener("scroll", handleScrollOrResize, true);
    window.addEventListener("resize", handleScrollOrResize);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      window.removeEventListener("scroll", handleScrollOrResize, true);
      window.removeEventListener("resize", handleScrollOrResize);
    };
  }, [openWorkOrderActionMenuId]);

  // Form states for BOM
  const [bomCode, setBomCode] = useState("");
  const [bomName, setBomName] = useState("");
  const [bomDescription, setBomDescription] = useState("");
  const [bomFinishedProductName, setBomFinishedProductName] = useState("");
  const [bomFinishedProductSku, setBomFinishedProductSku] = useState("");
  const [bomOutputQuantity, setBomOutputQuantity] = useState<number>(1);
  const [bomOutputUnit, setBomOutputUnit] = useState("Unidades");
  const [bomVersion, setBomVersion] = useState("1.0");
  const [bomIsActive, setBomIsActive] = useState(true);
  const [bomNotes, setBomNotes] = useState("");
  const [bomItems, setBomItems] = useState<
    Array<{
      inventoryItemId: string;
      sku: string;
      description: string;
      quantityRequired: number;
      unit: string;
      estimatedCost: number;
      notes: string;
    }>
  >([]);

  // Fetch initial data
  const fetchData = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [woRes, bomRes, soRes, compRes] = await Promise.all([
        fetch("/api/production/work-orders").then((r) => r.json()),
        fetch("/api/production/boms").then((r) => r.json()),
        fetch("/api/sales-orders?status=CONFIRMADO").then((r) => r.json()).catch(() => ({ data: [] })),
        fetch("/api/company").then((r) => r.json()).catch(() => ({ data: null })),
      ]);

      if (compRes?.data) {
        setCompanySettings(compRes.data);
      }

      if (woRes.success) {
        setWorkOrders(woRes.data || []);
        if (woRes.nextOrderNumber) setNextWorkOrderNumber(woRes.nextOrderNumber);
      }
      if (bomRes.success) {
        setBoms(bomRes.data || []);
        if (bomRes.nextCode) setNextBomCode(bomRes.nextCode);
      }
      if (soRes.success) {
        setSalesOrdersList(soRes.data || []);
      }
    } catch (err: any) {
      console.error("Error loading production data:", err);
      setErrorMsg("No se pudieron cargar los datos de producción. Verifique su conexión.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Handle prefilled sales order navigation
  useEffect(() => {
    if (prefilledSalesOrder) {
      setActiveTab("work-orders");
      openNewWorkOrderModalWithSalesOrder(prefilledSalesOrder);
      if (onClearPrefilledSalesOrder) onClearPrefilledSalesOrder();
    }
  }, [prefilledSalesOrder]);

  // Toast auto-clear
  useEffect(() => {
    if (successMsg) {
      const t = setTimeout(() => setSuccessMsg(null), 4000);
      return () => clearTimeout(t);
    }
  }, [successMsg]);

  // Quick print handler for Work Order
  const handlePrintWorkOrder = (wo: any) => {
    setPrintingWorkOrder(wo);
    // Use timeout to allow state to render printable DOM before print dialog opens
    setTimeout(() => {
      window.print();
    }, 150);
  };

  // Open modal for new Work Order
  const openNewWorkOrderModal = () => {
    setEditingWorkOrder(null);
    setWoCreationMode("manual");
    setWoModalTab("item");
    setGenerateWorkOrdersForAllItems(false);
    setSelectedSalesOrderId("");
    setSelectedBomId("");
    setBomSearchInput("");
    setIsBomDropdownOpen(false);
    setHighlightedBomIndex(-1);
    setWoOrderNumber(nextWorkOrderNumber);
    setWoProductName("");
    setWoProductSku("");
    setProductSearchInput("");
    setIsProductDropdownOpen(false);
    setHighlightedProductIndex(-1);
    setWoCustomerName("");
    setWoQuantityPlanned(1);
    setWoUnit("Unidades");
    setWoStartDate(new Date().toISOString().split("T")[0]);
    setWoDueDate("");
    setWoPriority("MEDIA");
    setWoWarehouse(warehouses[0]?.name || "Bodega Principal Zip Búfalo");
    setWoNotes("");
    setWoSubstitutions({});
    setSubstitutingItemId(null);
    setSubstituteSearchQuery("");
    setShowWorkOrderModal(true);
  };

  useEffect(() => {
    if (!autoOpenWorkOrderCreate) return;
    setActiveTab("work-orders");
    openNewWorkOrderModal();
    onAutoOpenWorkOrderCreateConsumed?.();
  }, [autoOpenWorkOrderCreate]);

  const openNewWorkOrderModalWithSalesOrder = (so: any) => {
    setEditingWorkOrder(null);
    setWoCreationMode("sales_order");
    setWoModalTab("item");
    setSelectedSalesOrderId(so.id);
    setWoOrderNumber(nextWorkOrderNumber);
    setWoCustomerName(so.customerName || "");
    const firstItem = so.items && so.items.length > 0 ? so.items[0] : null;
    if (firstItem) {
      setWoProductName(firstItem.productName || "");
      setWoProductSku(firstItem.sku || "");
      setWoQuantityPlanned(Number(firstItem.quantityOrdered) || 1);
    }
    // Attempt auto-match BOM by sku or product name
    const matchedBom = boms.find(
      (b) =>
        (firstItem?.sku && b.finishedProductSku === firstItem.sku) ||
        b.finishedProductName.toLowerCase() === (firstItem?.productName || "").toLowerCase()
    );
    if (matchedBom) {
      setSelectedBomId(matchedBom.id);
      setBomSearchInput(getBomSearchLabel(matchedBom));
      setWoUnit(matchedBom.outputUnit || "Unidades");
    } else {
      setSelectedBomId("");
      setBomSearchInput("");
    }
    setWoStartDate(new Date().toISOString().split("T")[0]);
    setWoDueDate("");
    setWoPriority("MEDIA");
    setWoWarehouse(warehouses[0]?.name || "Bodega Principal Zip Búfalo");
    setWoNotes(`Generada desde Pedido de Venta ${so.orderNumber}`);
    setWoSubstitutions({});
    setSubstitutingItemId(null);
    setSubstituteSearchQuery("");
    setShowWorkOrderModal(true);
  };

  // Open modal for editing Work Order
  const openEditWorkOrderModal = (wo: any) => {
    setEditingWorkOrder(wo);
    setWoCreationMode(wo.salesOrderId ? "sales_order" : "manual");
    setWoModalTab("item");
    setSelectedSalesOrderId(wo.salesOrderId || "");
    setSelectedBomId(wo.bomId);
    const selectedBom = boms.find((bom) => bom.id === wo.bomId);
    setBomSearchInput(selectedBom ? getBomSearchLabel(selectedBom) : "");
    setIsBomDropdownOpen(false);
    setHighlightedBomIndex(-1);
    setWoOrderNumber(wo.orderNumber);
    setWoProductName(wo.productName);
    setWoProductSku(wo.productSku || "");
    setWoCustomerName(wo.customerName || "");
    setWoQuantityPlanned(wo.quantityPlanned);
    setWoUnit(wo.unit || "Unidades");
    setWoStartDate(wo.startDate || "");
    setWoDueDate(wo.dueDate || "");
    setWoPriority(wo.priority || "MEDIA");
    setWoWarehouse(wo.warehouse || "Bodega Principal Zip Búfalo");
    setWoNotes(wo.notes || "");
    setWoSubstitutions({});
    setSubstitutingItemId(null);
    setSubstituteSearchQuery("");
    setShowWorkOrderModal(true);
  };

  // When a product is selected from inventory or typed
  const handleSelectProduct = (inv: { id: string; sku: string; description: string }) => {
    setWoProductName(inv.description);
    setWoProductSku(inv.sku);
    setProductSearchInput(inv.description);
    setSkuSearchInput(inv.sku);
    setIsProductDropdownOpen(false);
    setIsSkuDropdownOpen(false);
    setHighlightedProductIndex(-1);
    setHighlightedSkuIndex(-1);

    // Auto-poblar la lista de materiales (BOM) correspondiente al producto seleccionado
    const matchedBom = boms.find(
      (b) =>
        (inv.sku && b.finishedProductSku?.toLowerCase() === inv.sku.toLowerCase()) ||
        b.finishedProductName?.toLowerCase() === inv.description.toLowerCase()
    );
    if (matchedBom) {
      setSelectedBomId(matchedBom.id);
      setBomSearchInput(getBomSearchLabel(matchedBom));
      setWoUnit(matchedBom.outputUnit || "Unidades");
    } else {
      setSelectedBomId("");
      setBomSearchInput("");
    }
  };

  const handleSkuSearchKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!isSkuDropdownOpen) {
        setIsSkuDropdownOpen(true);
        setHighlightedSkuIndex(
          event.key === "ArrowDown" ? 0 : Math.max(filteredSkuSuggestions.length - 1, 0)
        );
      } else if (filteredSkuSuggestions.length > 0) {
        setHighlightedSkuIndex((current) =>
          event.key === "ArrowDown"
            ? (current + 1) % filteredSkuSuggestions.length
            : current <= 0
              ? filteredSkuSuggestions.length - 1
              : current - 1
        );
      }
    } else if (event.key === "Enter" && isSkuDropdownOpen) {
      event.preventDefault();
      const prod = filteredSkuSuggestions[highlightedSkuIndex] || filteredSkuSuggestions[0];
      if (prod) handleSelectProduct(prod);
    } else if (event.key === "Escape" && isSkuDropdownOpen) {
      event.preventDefault();
      setIsSkuDropdownOpen(false);
      setHighlightedSkuIndex(-1);
    }
  };

  const handleProductSearchKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!isProductDropdownOpen) {
        setIsProductDropdownOpen(true);
        setHighlightedProductIndex(
          event.key === "ArrowDown" ? 0 : Math.max(filteredProductSuggestions.length - 1, 0)
        );
      } else if (filteredProductSuggestions.length > 0) {
        setHighlightedProductIndex((current) =>
          event.key === "ArrowDown"
            ? (current + 1) % filteredProductSuggestions.length
            : current <= 0
              ? filteredProductSuggestions.length - 1
              : current - 1
        );
      }
    } else if (event.key === "Enter" && isProductDropdownOpen) {
      event.preventDefault();
      const prod = filteredProductSuggestions[highlightedProductIndex] || filteredProductSuggestions[0];
      if (prod) handleSelectProduct(prod);
    } else if (event.key === "Escape" && isProductDropdownOpen) {
      event.preventDefault();
      setIsProductDropdownOpen(false);
      setHighlightedProductIndex(-1);
    }
  };

  // When selected BOM changes in Work Order modal
  const handleSelectBom = (bomId: string) => {
    setSelectedBomId(bomId);
    setWoSubstitutions({});
    setSubstitutingItemId(null);
    setSubstituteSearchQuery("");
    const selected = boms.find((b) => b.id === bomId);
    if (selected) {
      setBomSearchInput(getBomSearchLabel(selected));
      if (!woProductName) setWoProductName(selected.finishedProductName);
      if (!woProductSku && selected.finishedProductSku) setWoProductSku(selected.finishedProductSku);
      setWoUnit(selected.outputUnit || "Unidades");
    }
    setIsBomDropdownOpen(false);
    setHighlightedBomIndex(-1);
  };

  const handleBomSearchKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!isBomDropdownOpen) {
        setIsBomDropdownOpen(true);
        setHighlightedBomIndex(
          event.key === "ArrowDown" ? 0 : Math.max(filteredBomSuggestions.length - 1, 0)
        );
      } else if (filteredBomSuggestions.length > 0) {
        setHighlightedBomIndex((current) =>
          event.key === "ArrowDown"
            ? (current + 1) % filteredBomSuggestions.length
            : current <= 0
              ? filteredBomSuggestions.length - 1
              : current - 1
        );
      }
    } else if (event.key === "Enter" && isBomDropdownOpen) {
      event.preventDefault();
      const bom = filteredBomSuggestions[highlightedBomIndex] || filteredBomSuggestions[0];
      if (bom) handleSelectBom(bom.id);
    } else if (event.key === "Escape" && isBomDropdownOpen) {
      event.preventDefault();
      setIsBomDropdownOpen(false);
      setHighlightedBomIndex(-1);
    }
  };

  // When selected Sales Order changes in Work Order modal
  const handleSelectSalesOrder = (soId: string) => {
    setSelectedSalesOrderId(soId);
    const so = salesOrdersList.find((s) => s.id === soId);
    if (so) {
      setWoCustomerName(so.customerName || "");
      if (so.items && so.items.length > 0) {
        const item = so.items[0];
        setWoProductName(item.productName || "");
        setWoProductSku(item.sku || "");
        setWoQuantityPlanned(Number(item.quantityOrdered) || 1);
        const match = boms.find(
          (b) =>
            (item.sku && b.finishedProductSku === item.sku) ||
            b.finishedProductName.toLowerCase() === (item.productName || "").toLowerCase()
        );
        if (match) {
          setSelectedBomId(match.id);
          setBomSearchInput(getBomSearchLabel(match));
          setWoUnit(match.outputUnit || "Unidades");
        }
      }
    }
  };

  // Calculated BOM items for current planned quantity with active substitutions
  const calculatedWorkOrderComponents = useMemo(() => {
    if (!selectedBomId) return [];
    const bom = boms.find((b) => b.id === selectedBomId);
    if (!bom || !bom.items) return [];

    const factor = bom.outputQuantity > 0 ? (Number(woQuantityPlanned) || 1) / bom.outputQuantity : 1;

    return bom.items.map((it: any) => {
      const originalRequired = it.quantityRequired * factor;
      const substitution = woSubstitutions[it.id || it.sku];

      // Active component item (either original or substituted)
      const activeSku = substitution ? substitution.sku : it.sku;
      const activeDescription = substitution ? substitution.description : it.description;
      const activeInventoryItemId = substitution ? substitution.inventoryItemId : it.inventoryItemId;
      const activeUnit = substitution?.unit || it.unit || "Unidades";
      const activeRequired = substitution?.quantityRequired !== undefined ? Number(substitution.quantityRequired) : originalRequired;
      const activeUnitCost = substitution ? substitution.unitCost : it.estimatedCost;

      // Find current stock from inventory
      const invMatch = inventory.find(
        (inv) => (activeInventoryItemId && inv.id === activeInventoryItemId) || inv.sku === activeSku
      );
      const available = invMatch ? Number(invMatch.quantity) : 0;
      const isSufficient = available >= activeRequired;

      return {
        ...it,
        originalSku: it.sku,
        originalDescription: it.description,
        originalRequired,
        sku: activeSku,
        description: activeDescription,
        inventoryItemId: activeInventoryItemId,
        unit: activeUnit,
        unitCost: activeUnitCost,
        calculatedRequired: activeRequired,
        availableStock: available,
        isSufficient,
        missing: isSufficient ? 0 : activeRequired - available,
        isSubstituted: Boolean(substitution),
      };
    });
  }, [selectedBomId, woQuantityPlanned, boms, inventory, woSubstitutions]);

  // Handle substitute component selection
  const handleApplySubstitution = (originalItemKey: string, invItem: any) => {
    const originalComponent = calculatedWorkOrderComponents.find(
      (c: any) => (c.id || c.originalSku) === originalItemKey
    );
    const qty = originalComponent ? originalComponent.calculatedRequired : 1;

    setWoSubstitutions((prev) => ({
      ...prev,
      [originalItemKey]: {
        inventoryItemId: invItem.id,
        sku: invItem.sku,
        description: invItem.description,
        unitCost: invItem.cost || 0,
        unit: originalComponent?.unit || "Unidades",
        quantityRequired: qty,
      },
    }));
    setSubstitutingItemId(null);
    setSubstituteSearchQuery("");
  };

  const handleRemoveSubstitution = (originalItemKey: string) => {
    setWoSubstitutions((prev) => {
      const updated = { ...prev };
      delete updated[originalItemKey];
      return updated;
    });
    if (substitutingItemId === originalItemKey) {
      setSubstitutingItemId(null);
      setSubstituteSearchQuery("");
    }
  };

  const handleUpdateSubstituteQuantity = (originalItemKey: string, newQty: number) => {
    setWoSubstitutions((prev) => {
      if (!prev[originalItemKey]) return prev;
      return {
        ...prev,
        [originalItemKey]: {
          ...prev[originalItemKey],
          quantityRequired: Math.max(0.001, newQty),
        },
      };
    });
  };

  // Save Work Order
  const handleSaveWorkOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingWorkOrder && woCreationMode === "sales_order" && generateWorkOrdersForAllItems) {
      if (!selectedSalesOrderId) {
        setErrorMsg("Debe seleccionar un pedido de venta.");
        return;
      }
      setActionLoading(true);
      setErrorMsg(null);
      try {
        const res = await fetch("/api/production/work-orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            generateForAllSalesOrderItems: true,
            salesOrderId: selectedSalesOrderId,
            priority: woPriority,
            warehouse: woWarehouse,
            startDate: woStartDate,
            dueDate: woDueDate || undefined,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          const details = [
            data.unmatchedItems?.length
              ? `Sin BOM activa: ${data.unmatchedItems.join(", ")}`
              : "",
            data.alreadyPlannedItems?.length
              ? `Ya planificadas: ${data.alreadyPlannedItems.join(", ")}`
              : "",
          ].filter(Boolean);
          throw new Error([data.error || "Error al generar órdenes", ...details].join(" "));
        }
        setSuccessMsg(data.message);
        setShowWorkOrderModal(false);
        fetchData();
      } catch (err: any) {
        setErrorMsg(err.message || "Error al generar órdenes desde el pedido.");
      } finally {
        setActionLoading(false);
      }
      return;
    }
    if (!selectedBomId) {
      setErrorMsg("Debe seleccionar una lista de materiales (BOM) obligatoriamente.");
      return;
    }
    if (!woProductName.trim()) {
      setErrorMsg("Debe especificar el nombre del producto a fabricar.");
      return;
    }

    setActionLoading(true);
    setErrorMsg(null);
    try {
      const payload: any = {
        orderNumber: woOrderNumber,
        bomId: selectedBomId,
        salesOrderId: selectedSalesOrderId || null,
        salesOrderNumber: salesOrdersList.find((s) => s.id === selectedSalesOrderId)?.orderNumber || null,
        customerName: woCustomerName || null,
        productSku: woProductSku || null,
        productName: woProductName.trim(),
        quantityPlanned: Number(woQuantityPlanned) || 1,
        unit: woUnit,
        startDate: woStartDate,
        dueDate: woDueDate || null,
        priority: woPriority,
        warehouse: woWarehouse,
        notes: woNotes,
      };

      // Si hay sustituciones de materiales, enviar customItems / items
      const hasSubstitutions = Object.keys(woSubstitutions).length > 0;
      if (hasSubstitutions) {
        const customItems = calculatedWorkOrderComponents.map((c: any) => ({
          inventoryItemId: c.inventoryItemId || null,
          sku: c.sku,
          description: c.description,
          quantityRequired: c.calculatedRequired,
          unit: c.unit,
          unitCost: c.unitCost || 0,
          notes: c.isSubstituted
            ? `Sustituto de insumo original BOM: ${c.originalSku} (${c.originalDescription})`
            : null,
        }));
        payload.customItems = customItems;
        payload.items = customItems;
      }

      const url = editingWorkOrder
        ? `/api/production/work-orders/${editingWorkOrder.id}`
        : "/api/production/work-orders";
      const method = editingWorkOrder ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Error al guardar la orden de trabajo");
      }

      setSuccessMsg(
        editingWorkOrder
          ? "Orden de trabajo actualizada con éxito."
          : `Orden de trabajo ${data.data.orderNumber} creada con éxito.`
      );
      setShowWorkOrderModal(false);
      fetchData();
    } catch (err: any) {
      setErrorMsg(err.message || "Error al guardar la orden de trabajo.");
    } finally {
      setActionLoading(false);
    }
  };

  // Change Status of Work Order (e.g. Iniciar Producción)
  const handleChangeStatus = async (wo: any, newStatus: string) => {
    setActionLoading(true);
    try {
      const res = await fetch(`/api/production/work-orders/${wo.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Error al actualizar estado");
      }
      setSuccessMsg(`Estado actualizado a ${newStatus}`);
      fetchData();
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  // Open Close Work Order Modal with Real-time Stock Check
  const openCloseWorkOrderModal = (wo: any) => {
    setClosingWorkOrder(wo);
    setClosingProducedQty(wo.quantityPlanned);
    setClosingNotes("");

    // Real-time stock validation check
    const missing: any[] = [];
    if (wo.items && wo.items.length > 0) {
      wo.items.forEach((item: any) => {
        const required = Number(item.quantityRequired) || 0;
        const invMatch = inventory.find(
          (inv) => (item.inventoryItemId && inv.id === item.inventoryItemId) || inv.sku === item.sku
        );
        const available = invMatch ? Number(invMatch.quantity) : 0;
        if (!invMatch || available < required) {
          missing.push({
            sku: item.sku,
            description: item.description,
            required,
            available,
            missing: required - available,
            unit: item.unit || "Unidades",
          });
        }
      });
    }

    setCloseValidationResult({
      hasMissing: missing.length > 0,
      missingItems: missing,
    });
  };

  // Execute Close Work Order (deducts raw materials inventory)
  const handleExecuteCloseWorkOrder = async () => {
    if (!closingWorkOrder) return;
    if (closeValidationResult?.hasMissing) {
      setErrorMsg(
        "No se puede cerrar la orden: hay materias primas con existencias insuficientes. Se debe abastecer el inventario primero."
      );
      return;
    }

    setActionLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/production/work-orders/${closingWorkOrder.id}/close`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          quantityProduced: Number(closingProducedQty) || closingWorkOrder.quantityPlanned,
          notes: closingNotes.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        if (data.missingStock && data.missingStock.length > 0) {
          setCloseValidationResult({
            hasMissing: true,
            missingItems: data.missingStock,
          });
          throw new Error("Stock insuficiente detectado en el servidor para cerrar la orden.");
        }
        throw new Error(data.error || "Error al cerrar la orden de trabajo");
      }

      setSuccessMsg(
        `¡Orden de trabajo ${closingWorkOrder.orderNumber} cerrada exitosamente! Se rebajó el inventario de materias primas.`
      );
      setClosingWorkOrder(null);
      fetchData();
    } catch (err: any) {
      setErrorMsg(err.message || "Error al cerrar la orden de trabajo");
    } finally {
      setActionLoading(false);
    }
  };

  const handleCancelWorkOrder = async (wo: any) => {
    const reason = prompt(`Motivo para cancelar la orden ${wo.orderNumber}:`);
    if (!reason?.trim()) return;

    setActionLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/production/work-orders/${wo.id}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: reason.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Error al cancelar la orden");
      }
      setSuccessMsg(`Orden ${wo.orderNumber} cancelada.`);
      fetchData();
    } catch (err: any) {
      setErrorMsg(err.message || "Error al cancelar la orden.");
    } finally {
      setActionLoading(false);
    }
  };

  // Delete Work Order
  const handleDeleteWorkOrder = async (wo: any) => {
    if (
      !confirm(
        `¿Está seguro de eliminar la Orden de Trabajo ${wo.orderNumber}? Esta acción no se puede deshacer.`
      )
    ) {
      return;
    }

    setActionLoading(true);
    try {
      const res = await fetch(`/api/production/work-orders/${wo.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Error al eliminar la orden de trabajo");
      }
      setSuccessMsg("Orden de trabajo eliminada exitosamente.");
      fetchData();
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  // Open BOM modal
  const openNewBomModal = () => {
    setEditingBom(null);
    setBomCode(nextBomCode);
    setBomName("");
    setBomDescription("");
    setBomFinishedProductName("");
    setBomFinishedProductSku("");
    setBomOutputQuantity(1);
    setBomOutputUnit("Unidades");
    setBomVersion("1.0");
    setBomIsActive(true);
    setBomNotes("");
    setBomItems([
      {
        inventoryItemId: "",
        sku: "",
        description: "",
        quantityRequired: 1,
        unit: "Unidades",
        estimatedCost: 0,
        notes: "",
      },
    ]);
    setShowBomModal(true);
  };

  const openEditBomModal = (bom: any) => {
    setEditingBom(bom);
    setBomCode(bom.code);
    setBomName(bom.name);
    setBomDescription(bom.description || "");
    setBomFinishedProductName(bom.finishedProductName);
    setBomFinishedProductSku(bom.finishedProductSku || "");
    setBomOutputQuantity(bom.outputQuantity);
    setBomOutputUnit(bom.outputUnit);
    setBomVersion(bom.version);
    setBomIsActive(bom.isActive);
    setBomNotes(bom.notes || "");
    setBomItems(
      bom.items && bom.items.length > 0
        ? bom.items.map((it: any) => ({
            inventoryItemId: it.inventoryItemId || "",
            sku: it.sku || "",
            description: it.description || "",
            quantityRequired: it.quantityRequired || 1,
            unit: it.unit || "Unidades",
            estimatedCost: it.estimatedCost || 0,
            notes: it.notes || "",
          }))
        : [
            {
              inventoryItemId: "",
              sku: "",
              description: "",
              quantityRequired: 1,
              unit: "Unidades",
              estimatedCost: 0,
              notes: "",
            },
          ]
    );
    setShowBomModal(true);
  };

  // Add Item line in BOM modal
  const addBomItemLine = () => {
    setBomItems((prev) => [
      ...prev,
      {
        inventoryItemId: "",
        sku: "",
        description: "",
        quantityRequired: 1,
        unit: "Unidades",
        estimatedCost: 0,
        notes: "",
      },
    ]);
  };

  const removeBomItemLine = (idx: number) => {
    setBomItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const updateBomItemLine = (idx: number, field: string, value: any) => {
    setBomItems((prev) => {
      const copy = [...prev];
      copy[idx] = { ...copy[idx], [field]: value };

      // If user selected an inventory item, auto-fill sku, description, unit cost
      if (field === "inventoryItemId") {
        const inv = inventory.find((i) => i.id === value);
        if (inv) {
          copy[idx].sku = inv.sku;
          copy[idx].description = inv.description;
          copy[idx].estimatedCost = inv.cost || 0;
        }
      }
      return copy;
    });
  };

  // Save BOM
  const handleSaveBom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bomName.trim() || !bomFinishedProductName.trim()) {
      setErrorMsg("El nombre de la BOM y el producto terminado son obligatorios.");
      return;
    }
    if (bomItems.length === 0) {
      setErrorMsg("Debe agregar al menos un componente o materia prima.");
      return;
    }
    const hasInvalid = bomItems.some((it) => !it.sku.trim() || Number(it.quantityRequired) <= 0);
    if (hasInvalid) {
      setErrorMsg("Todos los componentes deben tener un SKU y cantidad requerida mayor a cero.");
      return;
    }

    setActionLoading(true);
    setErrorMsg(null);
    try {
      const payload = {
        code: bomCode,
        name: bomName.trim(),
        description: bomDescription.trim() || undefined,
        finishedProductSku: bomFinishedProductSku.trim() || undefined,
        finishedProductName: bomFinishedProductName.trim(),
        outputQuantity: Number(bomOutputQuantity) || 1,
        outputUnit: bomOutputUnit,
        version: bomVersion,
        isActive: bomIsActive,
        notes: bomNotes.trim() || undefined,
        items: bomItems.map((it) => ({
          inventoryItemId: it.inventoryItemId || null,
          sku: it.sku.trim(),
          description: it.description.trim() || it.sku,
          quantityRequired: Number(it.quantityRequired),
          unit: it.unit,
          estimatedCost: Number(it.estimatedCost) || 0,
          notes: it.notes.trim() || null,
        })),
      };

      const url = editingBom ? `/api/production/boms/${editingBom.id}` : "/api/production/boms";
      const method = editingBom ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Error al guardar la lista de materiales");
      }

      setSuccessMsg(
        editingBom
          ? "Lista de materiales actualizada con éxito."
          : `Lista de materiales ${data.data.code} creada con éxito.`
      );
      setShowBomModal(false);
      fetchData();
    } catch (err: any) {
      setErrorMsg(err.message || "Error al guardar la lista de materiales.");
    } finally {
      setActionLoading(false);
    }
  };

  // Delete BOM
  const handleDeleteBom = async (bom: any) => {
    if (
      !confirm(
        `¿Está seguro de eliminar la Lista de Materiales ${bom.code} (${bom.name})? Esta acción no se puede deshacer.`
      )
    ) {
      return;
    }

    setActionLoading(true);
    try {
      const res = await fetch(`/api/production/boms/${bom.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Error al eliminar la BOM");
      }
      setSuccessMsg("Lista de materiales eliminada exitosamente.");
      fetchData();
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setActionLoading(false);
    }
  };

  // Filtered lists
  const filteredWorkOrders = useMemo(() => {
    return workOrders.filter((wo) => {
      const matchSearch =
        !searchQuery ||
        wo.orderNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
        wo.productName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (wo.productSku && wo.productSku.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (wo.customerName && wo.customerName.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (wo.salesOrderNumber && wo.salesOrderNumber.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (wo.bom?.name && wo.bom.name.toLowerCase().includes(searchQuery.toLowerCase()));

      const matchStatus = statusFilter === "ALL" || wo.status === statusFilter;
      const matchPriority = priorityFilter === "ALL" || wo.priority === priorityFilter;

      return matchSearch && matchStatus && matchPriority;
    });
  }, [workOrders, searchQuery, statusFilter, priorityFilter]);

  const filteredBoms = useMemo(() => {
    return boms.filter((b) => {
      if (!searchQuery) return true;
      const q = searchQuery.toLowerCase();
      return (
        b.code.toLowerCase().includes(q) ||
        b.name.toLowerCase().includes(q) ||
        b.finishedProductName.toLowerCase().includes(q) ||
        (b.finishedProductSku && b.finishedProductSku.toLowerCase().includes(q))
      );
    });
  }, [boms, searchQuery]);

  // KPI Calculations
  const woKpis = useMemo(() => {
    return {
      total: workOrders.length,
      planificadas: workOrders.filter((w) => w.status === "PLANIFICADA").length,
      enProceso: workOrders.filter((w) => w.status === "EN_PROCESO").length,
      completadas: workOrders.filter((w) => w.status === "COMPLETADA").length,
      canceladas: workOrders.filter((w) => w.status === "CANCELADA").length,
    };
  }, [workOrders]);

  const activePrintOrder = printingWorkOrder || viewingWorkOrder;

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* ================= PRINT CSS STYLES ================= */}
      <style jsx global>{`
        @media print {
          html, body {
            margin: 0 !important;
            padding: 0 !important;
            background: #ffffff !important;
            color: #0f172a !important;
            font-size: 10pt !important;
          }
          /* Hide all screen UI when printing */
          nav, aside, header, footer, #main-sidebar, [role="navigation"], .print\\:hidden, #screen-production-view {
            display: none !important;
          }
          /* Hide all modal backdrops on screen */
          .fixed.inset-0 {
            display: none !important;
          }
          /* Display only official print container with tight, clean margins */
          #printable-work-order-document {
            display: block !important;
            position: static !important;
            width: 100% !important;
            max-width: 100% !important;
            margin: 0 !important;
            padding: 0 !important;
            box-sizing: border-box !important;
          }
          @page {
            size: letter portrait;
            margin: 8mm 10mm;
          }
        }
      `}</style>

      {/* Screen view wrapper - completely hidden during print */}
      <div id="screen-production-view" className="space-y-4 sm:space-y-6 print:hidden">
      {/* ================= SCREEN HEADER ================= */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {/* Breadcrumbs */}
        <div className="flex items-center gap-1.5 sm:gap-2 text-xs flex-wrap whitespace-nowrap">
          <button
            type="button"
            onClick={onNavigateToDashboard}
            className="font-semibold text-slate-600 hover:text-slate-900 transition flex items-center gap-1 cursor-pointer shrink-0"
          >
            <ChevronLeft className="w-4 h-4 text-slate-500" />
            <span>Regresar a Dashboard</span>
          </button>
          <span className="text-slate-300 select-none">/</span>
          <span className="font-semibold text-slate-500 shrink-0">Producción</span>
          <span className="text-slate-300 select-none">/</span>
          <span className="font-bold text-slate-900 shrink-0">
            {activeTab === "work-orders" ? "Órdenes de Producción" : "Listas de Materiales (BOM)"}
          </span>
        </div>

        {/* Action buttons + Tab Switcher */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {/* Tab switcher */}
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
            <button
              type="button"
              onClick={() => {
                setActiveTab("work-orders");
                setSearchQuery("");
                onChangeTab?.("work-orders");
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                activeTab === "work-orders"
                  ? "bg-white text-slate-900 shadow-xs font-bold"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Boxes className="w-3.5 h-3.5 text-[#1b426e]" />
              Órdenes ({workOrders.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab("boms");
                setSearchQuery("");
                onChangeTab?.("boms");
              }}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                activeTab === "boms"
                  ? "bg-white text-slate-900 shadow-xs font-bold"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Layers className="w-3.5 h-3.5 text-indigo-600" />
              BOMs ({boms.length})
            </button>
          </div>

          {/* Main Action Button */}
          <button
            type="button"
            onClick={activeTab === "work-orders" ? openNewWorkOrderModal : openNewBomModal}
            className="px-4 py-2 rounded-xl bg-[#1b426e] hover:bg-[#143355] text-white text-xs font-bold transition flex items-center gap-1.5 shadow-md shadow-[#1b426e]/20 cursor-pointer"
          >
            <span className="text-sm leading-none">+</span>
            <span>
              {activeTab === "work-orders"
                ? "Crear Orden de Trabajo"
                : "Crear Lista de Materiales (BOM)"}
            </span>
          </button>
        </div>
      </div>

      {/* Notifications */}
      {successMsg && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-xl text-xs flex items-center justify-between shadow-sm animate-in fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successMsg}</span>
          </div>
          <button onClick={() => setSuccessMsg(null)} className="text-emerald-500 hover:text-emerald-700">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="bg-rose-50 border border-rose-200 text-rose-800 px-4 py-3 rounded-xl text-xs flex items-center justify-between shadow-sm animate-in fade-in">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button onClick={() => setErrorMsg(null)} className="text-rose-500 hover:text-rose-700">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ================= TAB 1: ÓRDENES DE TRABAJO ================= */}
      {activeTab === "work-orders" && (
        <div className="space-y-4 sm:space-y-6">
          {/* KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-4">
            <div className="bg-white p-3 sm:p-4 rounded-2xl border border-slate-200 shadow-sm">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Total Órdenes</span>
              <p className="text-2xl font-black text-slate-900 mt-1">{woKpis.total}</p>
              <span className="text-[10px] text-slate-400">Registradas en el sistema</span>
            </div>
            <div className="bg-white p-3 sm:p-4 rounded-2xl border border-blue-200 bg-blue-50/20 shadow-sm">
              <span className="text-[11px] font-bold text-blue-700 uppercase tracking-wider">Planificadas</span>
              <p className="text-2xl font-black text-blue-700 mt-1">{woKpis.planificadas}</p>
              <span className="text-[10px] text-blue-600">Por iniciar en planta</span>
            </div>
            <div className="bg-white p-3 sm:p-4 rounded-2xl border border-amber-200 bg-amber-50/20 shadow-sm">
              <span className="text-[11px] font-bold text-amber-700 uppercase tracking-wider">En Proceso</span>
              <p className="text-2xl font-black text-amber-700 mt-1">{woKpis.enProceso}</p>
              <span className="text-[10px] text-amber-600">Fabricación en curso</span>
            </div>
            <div className="bg-white p-3 sm:p-4 rounded-2xl border border-emerald-200 bg-emerald-50/20 shadow-sm">
              <span className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider">Cerradas / Listas</span>
              <p className="text-2xl font-black text-emerald-700 mt-1">{woKpis.completadas}</p>
              <span className="text-[10px] text-emerald-600">Stock rebajado</span>
            </div>
          </div>

          {/* Search, Filters, and New Button */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200 shadow-sm">
            <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
              {/* Search input */}
              <div className="relative flex-1 sm:w-64">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Buscar por OT, producto, cliente, BOM..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500"
                />
              </div>

              {/* Status filter */}
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="text-xs py-1.5 px-3 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500/20 text-slate-700 cursor-pointer"
              >
                <option value="ALL">Todos los Estados</option>
                <option value="PLANIFICADA">Planificadas</option>
                <option value="EN_PROCESO">En Proceso</option>
                <option value="COMPLETADA">Completadas (Cerradas)</option>
                <option value="CANCELADA">Canceladas</option>
              </select>

              {/* Priority filter */}
              <select
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value)}
                className="text-xs py-1.5 px-3 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500/20 text-slate-700 cursor-pointer"
              >
                <option value="ALL">Todas las Prioridades</option>
                <option value="URGENTE">Urgente</option>
                <option value="ALTA">Alta</option>
                <option value="MEDIA">Media</option>
                <option value="BAJA">Baja</option>
              </select>
            </div>
          </div>

          {/* Work Orders Table */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-visible">
            {loading ? (
              <div className="p-12 text-center text-slate-400 text-xs flex flex-col items-center gap-2">
                <div className="w-6 h-6 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />
                <span>Cargando órdenes de trabajo...</span>
              </div>
            ) : filteredWorkOrders.length === 0 ? (
              <div className="p-12 text-center text-slate-500 text-xs">
                <Factory className="w-10 h-10 mx-auto text-slate-300 mb-2" />
                <p className="font-semibold text-slate-700">No se encontraron órdenes de trabajo</p>
                <p className="text-slate-400 mt-1">
                  Crea una nueva orden de trabajo manual o generada desde un pedido de venta.
                </p>
                <button
                  onClick={openNewWorkOrderModal}
                  className="mt-4 inline-flex items-center gap-1.5 bg-[#1b426e] hover:bg-[#143355] text-white px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Crear primera orden
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto min-h-[300px] pb-16">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase text-[10px] tracking-wider">
                      <th className="py-3 px-4">N° Orden</th>
                      <th className="py-3 px-4">Producto a Fabricar</th>
                      <th className="py-3 px-4">SKU</th>
                      <th className="py-3 px-4 text-right">Cantidad</th>
                      <th className="py-3 px-4 text-center">Unidad</th>
                      <th className="py-3 px-4">Fecha Inicio</th>
                      <th className="py-3 px-4">Fecha Entrega</th>
                      <th className="py-3 px-4">Fecha Cierre</th>
                      <th className="py-3 px-4">Estado</th>
                      <th className="py-3 px-4 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredWorkOrders.map((wo) => {
                      const isCompleted = wo.status === "COMPLETADA";
                      const isCancelled = wo.status === "CANCELADA";
                      const isInProgress = wo.status === "EN_PROCESO";
                      const isPlanned = wo.status === "PLANIFICADA";

                      return (
                        <tr key={wo.id} className="hover:bg-slate-50/80 transition">
                          {/* Order Number */}
                          <td className="py-3 px-4">
                            <button
                              onClick={() => setViewingWorkOrder(wo)}
                              className="font-medium text-slate-700 hover:text-indigo-600 hover:underline cursor-pointer text-left"
                              title="Ver detalle de la orden"
                            >
                              {wo.orderNumber}
                            </button>
                          </td>

                          {/* Product */}
                          <td className="py-3 px-4 text-slate-700">
                            {wo.productName}
                          </td>

                          {/* SKU */}
                          <td className="py-3 px-4 text-slate-700">
                            {wo.productSku || <span className="text-slate-400">—</span>}
                          </td>

                          {/* Quantity */}
                          <td className="py-3 px-4 text-right text-slate-700">
                            <div>{wo.quantityPlanned}</div>
                            {wo.quantityProduced != null && wo.quantityProduced > 0 && wo.quantityProduced !== wo.quantityPlanned && (
                              <div className="text-[11px] text-slate-500">
                                Prod: {wo.quantityProduced}
                              </div>
                            )}
                          </td>

                          {/* Unit */}
                          <td className="py-3 px-4 text-center text-slate-700">
                            {wo.unit || "unid."}
                          </td>

                          {/* Start Date */}
                          <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                            {wo.startDate || <span className="text-slate-400">—</span>}
                          </td>

                          {/* Due Date */}
                          <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                            {wo.dueDate || <span className="text-slate-400">—</span>}
                          </td>

                          {/* Completion Date */}
                          <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                            {wo.completionDate || <span className="text-slate-400">—</span>}
                          </td>

                          {/* Status */}
                          <td className="py-3 px-4">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold tracking-wide ${
                                isCompleted
                                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                  : isInProgress
                                  ? "bg-amber-50 text-amber-700 border border-amber-200"
                                  : isPlanned
                                  ? "bg-blue-50 text-blue-700 border border-blue-200"
                                  : "bg-slate-100 text-slate-600 border border-slate-200"
                              }`}
                            >
                              {wo.status}
                            </span>
                          </td>

                          {/* Actions (Agrupadas en menú de tres puntos) */}
                          <td className="py-3 px-4 text-right">
                            <div className="relative inline-block text-left" data-wo-action-menu>
                              <button
                                type="button"
                                onClick={(e) => {
                                  if (openWorkOrderActionMenuId === wo.id) {
                                    setOpenWorkOrderActionMenuId(null);
                                  } else {
                                    const rect = e.currentTarget.getBoundingClientRect();
                                    setMenuPosition({
                                      top: rect.bottom + 4,
                                      right: window.innerWidth - rect.right,
                                    });
                                    setOpenWorkOrderActionMenuId(wo.id);
                                  }
                                }}
                                className={`p-1.5 rounded-lg transition cursor-pointer inline-flex items-center justify-center ${
                                  openWorkOrderActionMenuId === wo.id
                                    ? "bg-slate-200 text-slate-900"
                                    : "text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                                }`}
                                title="Opciones"
                                aria-label="Opciones"
                              >
                                <MoreVertical className="w-4 h-4" />
                              </button>

                              {openWorkOrderActionMenuId === wo.id && (
                                <div
                                  style={{
                                    top: `${menuPosition.top}px`,
                                    right: `${menuPosition.right}px`,
                                  }}
                                  className="fixed w-48 bg-white rounded-xl shadow-2xl border border-slate-200 py-1.5 z-50 animate-in fade-in zoom-in-95 duration-100 divide-y divide-slate-100 text-left"
                                >
                                  {/* Grupo 1: Ver y Documento */}
                                  <div className="py-1">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenWorkOrderActionMenuId(null);
                                        setViewingWorkOrder(wo);
                                      }}
                                      className="w-full text-left px-3 py-2 text-xs text-slate-700 hover:bg-slate-50 flex items-center gap-2 transition cursor-pointer"
                                    >
                                      <Eye className="w-3.5 h-3.5 text-slate-500" />
                                      <span>Ver Detalle</span>
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenWorkOrderActionMenuId(null);
                                        handlePrintWorkOrder(wo);
                                      }}
                                      className="w-full text-left px-3 py-2 text-xs text-slate-700 hover:bg-slate-50 flex items-center gap-2 transition cursor-pointer"
                                    >
                                      <Printer className="w-3.5 h-3.5 text-slate-500" />
                                      <span>Imprimir / PDF</span>
                                    </button>
                                  </div>

                                  {/* Grupo 2: Acciones operativas de estado */}
                                  {(isPlanned || (!isCompleted && !isCancelled)) && (
                                    <div className="py-1">
                                      {/* Iniciar producción */}
                                      {isPlanned && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setOpenWorkOrderActionMenuId(null);
                                            handleChangeStatus(wo, "EN_PROCESO");
                                          }}
                                          className="w-full text-left px-3 py-2 text-xs text-blue-700 hover:bg-blue-50 flex items-center gap-2 transition cursor-pointer font-medium"
                                        >
                                          <Play className="w-3.5 h-3.5 text-blue-600" />
                                          <span>Iniciar Producción</span>
                                        </button>
                                      )}

                                      {/* Cerrar orden */}
                                      {!isCompleted && !isCancelled && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setOpenWorkOrderActionMenuId(null);
                                            openCloseWorkOrderModal(wo);
                                          }}
                                          className="w-full text-left px-3 py-2 text-xs text-emerald-700 hover:bg-emerald-50 flex items-center gap-2 transition cursor-pointer font-medium"
                                        >
                                          <FileCheck className="w-3.5 h-3.5 text-emerald-600" />
                                          <span>Cerrar Orden</span>
                                        </button>
                                      )}
                                    </div>
                                  )}

                                  {/* Grupo 3: Edición y Administración */}
                                  <div className="py-1">
                                    {!isCompleted && !isCancelled && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenWorkOrderActionMenuId(null);
                                          openEditWorkOrderModal(wo);
                                        }}
                                        className="w-full text-left px-3 py-2 text-xs text-slate-700 hover:bg-slate-50 flex items-center gap-2 transition cursor-pointer"
                                      >
                                        <Edit className="w-3.5 h-3.5 text-slate-500" />
                                        <span>Editar Orden</span>
                                      </button>
                                    )}

                                    {!isCompleted && !isCancelled && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenWorkOrderActionMenuId(null);
                                          handleDeleteWorkOrder(wo);
                                        }}
                                        className="w-full text-left px-3 py-2 text-xs text-rose-600 hover:bg-rose-50 flex items-center gap-2 transition cursor-pointer font-medium"
                                      >
                                        <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                                        <span>Eliminar Orden</span>
                                      </button>
                                    )}
                                  </div>
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================= TAB 2: LISTAS DE MATERIALES (BOM) ================= */}
      {activeTab === "boms" && (
        <div className="space-y-6">
          {/* Header & New BOM Button */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
            <div className="relative flex-1 sm:w-72 w-full">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Buscar por código, nombre o producto final..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
              />
            </div>
          </div>

          {/* BOM Cards Grid */}
          {loading ? (
            <div className="p-12 text-center text-slate-400 text-xs flex flex-col items-center gap-2">
              <div className="w-6 h-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
              <span>Cargando listas de materiales...</span>
            </div>
          ) : filteredBoms.length === 0 ? (
            <div className="bg-white p-12 rounded-xl border border-slate-200 text-center text-slate-500 text-xs">
              <Layers className="w-10 h-10 mx-auto text-slate-300 mb-2" />
              <p className="font-semibold text-slate-700">No se encontraron Listas de Materiales (BOM)</p>
              <p className="text-slate-400 mt-1">
                Las BOMs definen la receta o lista de materias primas requeridas para fabricar cada producto.
              </p>
              <button
                onClick={openNewBomModal}
                className="mt-4 inline-flex items-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Crear primera BOM
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredBoms.map((bom) => {
                const totalCost = (bom.items || []).reduce(
                  (sum: number, it: any) => sum + (it.quantityRequired || 0) * (it.estimatedCost || 0),
                  0
                );

                return (
                  <div
                    key={bom.id}
                    className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition flex flex-col justify-between"
                  >
                    <div>
                      {/* Code, version, status */}
                      <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3 mb-3">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-100">
                            {bom.code}
                          </span>
                          <span className="text-[10px] text-slate-400 font-medium">v{bom.version}</span>
                        </div>
                        <span
                          className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
                            bom.isActive
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {bom.isActive ? "Activa" : "Inactiva"}
                        </span>
                      </div>

                      {/* BOM Name */}
                      <h3 className="font-bold text-slate-900 text-sm">{bom.name}</h3>
                      {bom.description && (
                        <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">{bom.description}</p>
                      )}

                      {/* Target product */}
                      <div className="mt-3 p-2.5 rounded-lg bg-slate-50 border border-slate-200/60">
                        <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                          Producto Terminado
                        </span>
                        <div className="font-semibold text-slate-800 text-xs mt-0.5">
                          {bom.finishedProductName}
                        </div>
                        <div className="text-[10px] text-slate-500 flex items-center justify-between mt-1">
                          <span>
                            {bom.finishedProductSku ? `SKU: ${bom.finishedProductSku}` : "Sin SKU asignado"}
                          </span>
                          <span className="font-bold text-indigo-700">
                            Lote base: {bom.outputQuantity} {bom.outputUnit}
                          </span>
                        </div>
                      </div>

                      {/* Items list preview */}
                      <div className="mt-3">
                        <div className="flex items-center justify-between text-[11px] text-slate-600 mb-1.5">
                          <span className="font-semibold">Insumos ({bom.items?.length || 0})</span>
                          <span className="text-slate-500">
                            Costo estimado:{" "}
                            <strong className="text-slate-800">
                              {defaultCurrencySymbol}
                              {totalCost.toFixed(2)}
                            </strong>
                          </span>
                        </div>
                        <div className="space-y-1 max-h-28 overflow-y-auto pr-1">
                          {bom.items?.map((it: any) => (
                            <div
                              key={it.id || it.sku}
                              className="text-[10px] text-slate-600 flex items-center justify-between bg-slate-50/50 px-2 py-1 rounded"
                            >
                              <span className="truncate max-w-[170px]">
                                <strong className="text-slate-700">{it.sku}</strong> - {it.description}
                              </span>
                              <span className="font-mono text-slate-700 shrink-0">
                                {it.quantityRequired} {it.unit}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Card Actions */}
                    <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                      <button
                        onClick={() => {
                          setSelectedBomId(bom.id);
                          setWoProductName(bom.finishedProductName);
                          setWoProductSku(bom.finishedProductSku || "");
                          setWoUnit(bom.outputUnit);
                          setWoQuantityPlanned(bom.outputQuantity);
                          setWoOrderNumber(nextWorkOrderNumber);
                          setShowWorkOrderModal(true);
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-orange-600 hover:text-orange-700 transition cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                        Crear Orden con esta BOM
                      </button>

                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => openEditBomModal(bom)}
                          className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded transition cursor-pointer"
                          title="Editar BOM"
                        >
                          <Edit className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteBom(bom)}
                          className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded transition cursor-pointer"
                          title="Eliminar BOM"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ================= PANTALLA COMPLETA: NUEVA / EDITAR ORDEN DE TRABAJO (ESTILO FACTURACIÓN) ================= */}
      {showWorkOrderModal && (
        <div className="fixed inset-0 z-40 flex flex-col bg-slate-100 text-slate-800 animate-in fade-in duration-150 overflow-hidden">
          {/* TOP HEADER BAR */}
          <header className="bg-white border-b border-slate-200 px-6 py-3.5 flex items-center justify-between sticky top-0 z-30 shadow-2xs shrink-0">
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => {
                  setShowWorkOrderModal(false);
                  setErrorMsg(null);
                }}
                className="text-xs font-semibold text-slate-600 hover:text-slate-900 transition flex items-center gap-1.5 cursor-pointer w-fit"
              >
                <ChevronLeft className="w-4 h-4 text-slate-500" />
                <span>Regresar</span>
              </button>
              <div className="border-l border-slate-200 pl-4 flex items-center gap-3">
                <div>
                  <h1 className="text-base font-bold text-slate-900 leading-tight">
                    {editingWorkOrder ? `Editar Orden ${editingWorkOrder.orderNumber}` : "Nueva Orden de Trabajo"}
                  </h1>
                  <p className="text-[11px] text-slate-500">
                    Planifique la producción y consumo de materias primas vinculando una lista de materiales (BOM).
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setShowWorkOrderModal(false);
                  setErrorMsg(null);
                }}
                className="px-4 py-2 rounded-lg border border-slate-300 hover:bg-slate-100 text-slate-700 font-semibold text-xs transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                form="work-order-editor-form"
                disabled={actionLoading}
                className="px-5 py-2 rounded-lg bg-[#1b426e] hover:bg-[#143355] text-white font-bold text-xs transition cursor-pointer shadow-xs disabled:opacity-50 flex items-center gap-1.5"
              >
                {actionLoading
                  ? "Procesando..."
                  : editingWorkOrder
                    ? "Guardar Cambios"
                    : generateWorkOrdersForAllItems && woCreationMode === "sales_order"
                      ? "Generar órdenes por línea"
                      : "Crear Orden de Trabajo"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowWorkOrderModal(false);
                  setErrorMsg(null);
                }}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer ml-1"
                title="Cerrar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </header>

          {/* MAIN WORKSPACE */}
          <div className="flex-1 overflow-y-auto p-6 lg:p-8 space-y-6">
            <div className="bg-white border border-slate-200 rounded-2xl p-6 lg:p-8 shadow-xs max-w-5xl mx-auto space-y-6">
              {/* Error Banner */}
              {errorMsg && (
                <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xl flex items-center justify-between shadow-xs">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                    <span className="font-semibold">{errorMsg}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setErrorMsg(null)}
                    className="text-rose-500 hover:text-rose-700 text-xs font-bold ml-2 cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
              )}

              {/* SHEET HEADER */}
              <div className="flex flex-col sm:flex-row justify-between items-start gap-4 border-b border-slate-100 pb-5">
                <div>
                  <h2 className="text-2xl font-black text-slate-900 tracking-tight font-mono">
                    {woOrderNumber || "OT-NUEVA"}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Módulo de Fabricación y Transformación • Prado ERP
                  </p>
                </div>
                <div className="flex items-center gap-2 self-start sm:self-center">
                  <div className="text-right">
                    <span className="text-[10px] text-slate-400 font-semibold block uppercase tracking-wider">Prioridad</span>
                    <span className={`text-xs font-black uppercase px-2 py-0.5 rounded ${
                      woPriority === "URGENTE"
                        ? "bg-rose-100 text-rose-700"
                        : woPriority === "ALTA"
                        ? "bg-amber-100 text-amber-700"
                        : woPriority === "MEDIA"
                        ? "bg-blue-100 text-blue-700"
                        : "bg-slate-100 text-slate-600"
                    }`}>
                      {woPriority}
                    </span>
                  </div>
                </div>
              </div>

              {/* FORM */}
              <form id="work-order-editor-form" onSubmit={handleSaveWorkOrder} className="space-y-6">
                {/* Horizontal Navigation Tabs */}
                <div className="flex items-center gap-2 border-b border-slate-200">
                  <button
                    type="button"
                    onClick={() => setWoModalTab("item")}
                    className={`px-4 py-2.5 text-xs font-bold transition-all border-b-2 cursor-pointer flex items-center gap-2 ${
                      woModalTab === "item"
                        ? "border-[#1b426e] text-[#1b426e] bg-blue-50/40"
                        : "border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300"
                    }`}
                  >
                    <PackageCheck className="w-4 h-4" />
                    <span>Ítem</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setWoModalTab("bom")}
                    className={`px-4 py-2.5 text-xs font-bold transition-all border-b-2 cursor-pointer flex items-center gap-2 ${
                      woModalTab === "bom"
                        ? "border-[#1b426e] text-[#1b426e] bg-blue-50/40"
                        : "border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300"
                    }`}
                  >
                    <Layers className="w-4 h-4" />
                    <span>BOM</span>
                    {selectedBomId && (
                      <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setWoModalTab("notas")}
                    className={`px-4 py-2.5 text-xs font-bold transition-all border-b-2 cursor-pointer flex items-center gap-2 ${
                      woModalTab === "notas"
                        ? "border-[#1b426e] text-[#1b426e] bg-blue-50/40"
                        : "border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300"
                    }`}
                  >
                    <FileText className="w-4 h-4" />
                    <span>Notas</span>
                    {woNotes.trim() && (
                      <span className="w-2 h-2 rounded-full bg-blue-500" />
                    )}
                  </button>
                </div>

                {/* TAB 1: ITEM (SECCIONES 1, 2 Y 3) */}
                {woModalTab === "item" && (
                  <div className="space-y-6 animate-in fade-in duration-150">
                    {/* Mode Selector (Manual vs Sales Order) */}
                    {!editingWorkOrder && (
                      <div className="bg-slate-50 p-4 rounded-xl border border-slate-200/80 space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                            Origen de la Orden de Trabajo
                          </span>
                          <span className="text-[11px] text-slate-400">
                            Seleccione cómo desea originar los requerimientos de producción
                          </span>
                        </div>

                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => {
                              setWoCreationMode("manual");
                              setSelectedSalesOrderId("");
                            }}
                            className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold transition cursor-pointer text-center border ${
                              woCreationMode === "manual"
                                ? "bg-white text-[#1b426e] border-[#1b426e] shadow-xs"
                                : "bg-white/60 text-slate-600 border-slate-200 hover:bg-white"
                            }`}
                          >
                            Creación Manual Directa
                          </button>
                          <button
                            type="button"
                            onClick={() => setWoCreationMode("sales_order")}
                            className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold transition cursor-pointer text-center border ${
                              woCreationMode === "sales_order"
                                ? "bg-white text-[#1b426e] border-[#1b426e] shadow-xs"
                                : "bg-white/60 text-slate-600 border-slate-200 hover:bg-white"
                            }`}
                          >
                            Desde Pedido de Ventas (Sales Order)
                          </button>
                        </div>

                        {/* Sales Order Picker */}
                        {woCreationMode === "sales_order" && (
                          <div className="pt-2 border-t border-slate-200/60">
                            <label className="block text-xs font-bold text-slate-700 mb-1">
                              Seleccionar Pedido de Venta Confirmado: <span className="text-rose-500">*</span>
                            </label>
                            <select
                              value={selectedSalesOrderId}
                              onChange={(e) => handleSelectSalesOrder(e.target.value)}
                              className="w-full text-xs p-2.5 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-orange-500/20 font-medium text-slate-800"
                              required
                            >
                              <option value="">-- Seleccione un Pedido de Venta --</option>
                              {salesOrdersList.map((so) => (
                                <option key={so.id} value={so.id}>
                                  {so.orderNumber} • {so.customerName} ({so.items?.length || 0} ítems)
                                </option>
                              ))}
                            </select>
                            <label className="mt-3 flex items-start gap-2 text-xs text-slate-700">
                              <input
                                type="checkbox"
                                checked={generateWorkOrdersForAllItems}
                                onChange={(e) => setGenerateWorkOrdersForAllItems(e.target.checked)}
                                className="mt-0.5 rounded border-slate-300 text-[#1b426e] focus:ring-[#1b426e]"
                              />
                              <span>Crear una orden de trabajo por cada línea del pedido que tenga una BOM activa</span>
                            </label>
                          </div>
                        )}
                      </div>
                    )}

                    {/* SECTION 1: Orden y Producto a Fabricar */}
                    <div className="space-y-3">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 border-b border-slate-100 pb-1.5">
                        1. Identificación y Producto a Fabricar
                      </h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                        {/* Order Number */}
                        <div>
                          <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                            N° de Orden de Trabajo <span className="text-rose-500">*</span>
                          </label>
                          <input
                            type="text"
                            value={woOrderNumber}
                            onChange={(e) => setWoOrderNumber(e.target.value)}
                            required
                            className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg font-mono font-bold text-slate-800 focus:ring-2 focus:ring-orange-500/20"
                          />
                        </div>

                        {/* Product SKU con búsqueda interactiva */}
                        <div>
                          <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                            SKU Producto Terminado
                          </label>
                          <div className="relative" ref={skuDropdownRef}>
                            <input
                              type="text"
                              role="combobox"
                              aria-label="Buscar por SKU"
                              aria-expanded={isSkuDropdownOpen}
                              value={woProductSku}
                              onChange={(e) => {
                                const skuVal = e.target.value;
                                setWoProductSku(skuVal);
                                setSkuSearchInput(skuVal);
                                setIsSkuDropdownOpen(true);
                                setHighlightedSkuIndex(-1);

                                // Si coincide exactamente con un producto de inventario, sincronizar
                                const matchedInv = inventory.find(
                                  (i) => i.sku && i.sku.toLowerCase() === skuVal.trim().toLowerCase()
                                );
                                if (matchedInv) {
                                  handleSelectProduct(matchedInv);
                                }
                              }}
                              onFocus={() => setIsSkuDropdownOpen(true)}
                              onKeyDown={handleSkuSearchKeyDown}
                              placeholder="ej. PROD-CAJA-001"
                              autoComplete="off"
                              className="w-full text-xs p-2.5 bg-white border border-slate-200 rounded-lg font-mono focus:ring-2 focus:ring-orange-500/20"
                            />

                            {isSkuDropdownOpen && (
                              <div className="absolute z-50 top-full left-0 right-0 mt-1 max-h-56 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-xl">
                                {filteredSkuSuggestions.length > 0 ? (
                                  filteredSkuSuggestions.map((inv, index) => (
                                    <button
                                      key={inv.id}
                                      type="button"
                                      onMouseEnter={() => setHighlightedSkuIndex(index)}
                                      onClick={() => handleSelectProduct(inv)}
                                      className={`w-full rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                                        highlightedSkuIndex === index
                                          ? "bg-slate-100 text-slate-900"
                                          : "text-slate-700 hover:bg-slate-50"
                                      }`}
                                    >
                                      <span className="block truncate font-mono font-bold text-[#1b426e]">
                                        {inv.sku}
                                      </span>
                                      <span className="block truncate text-[10px] text-slate-500">
                                        {inv.description}
                                      </span>
                                    </button>
                                  ))
                                ) : (
                                  <p className="px-2.5 py-1.5 text-xs text-slate-400 italic">
                                    Sin coincidencias de SKU
                                  </p>
                                )}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Product Name (Búsqueda reactiva de producto de inventario) */}
                        <div className="lg:col-span-2">
                          <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                            Producto a Fabricar <span className="text-rose-500">*</span>
                          </label>
                          <div className="relative" ref={productDropdownRef}>
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
                            <input
                              type="text"
                              role="combobox"
                              aria-label="Buscar producto de inventario a fabricar"
                              aria-expanded={isProductDropdownOpen}
                              value={woProductName}
                              onChange={(e) => {
                                const val = e.target.value;
                                setWoProductName(val);
                                setProductSearchInput(val);
                                setIsProductDropdownOpen(true);
                                setHighlightedProductIndex(-1);

                                // Intento de auto-poblado de BOM si coincide
                                const matchedBom = boms.find(
                                  (b) =>
                                    (woProductSku && b.finishedProductSku?.toLowerCase() === woProductSku.toLowerCase()) ||
                                    b.finishedProductName?.toLowerCase() === val.trim().toLowerCase()
                                );
                                if (matchedBom) {
                                  setSelectedBomId(matchedBom.id);
                                  setBomSearchInput(getBomSearchLabel(matchedBom));
                                  setWoUnit(matchedBom.outputUnit || "Unidades");
                                }
                              }}
                              onFocus={() => setIsProductDropdownOpen(true)}
                              onKeyDown={handleProductSearchKeyDown}
                              placeholder="-- Buscar o escribir producto a fabricar --"
                              required
                              autoComplete="off"
                              className="w-full pl-9 pr-3 text-xs p-2.5 bg-white border-2 border-[#1b426e]/40 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1b426e]/20 font-semibold text-slate-900 shadow-2xs"
                            />

                            {isProductDropdownOpen && (
                              <div className="absolute z-50 top-full left-0 right-0 mt-1 max-h-60 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-xl">
                                {filteredProductSuggestions.length > 0 ? (
                                  filteredProductSuggestions.map((inv, index) => (
                                    <button
                                      key={inv.id}
                                      type="button"
                                      onMouseEnter={() => setHighlightedProductIndex(index)}
                                      onClick={() => handleSelectProduct(inv)}
                                      className={`w-full rounded-lg px-3 py-2 text-left text-xs transition ${
                                        highlightedProductIndex === index
                                          ? "bg-slate-100 text-slate-900"
                                          : "text-slate-700 hover:bg-slate-50"
                                      }`}
                                    >
                                      <span className="block truncate font-semibold text-slate-900">
                                        {inv.description}
                                      </span>
                                      <span className="mt-0.5 block truncate text-[10px] text-slate-500 font-mono">
                                        SKU: {inv.sku} • Stock actual: {inv.quantity}
                                      </span>
                                    </button>
                                  ))
                                ) : (
                                  <p className="px-3 py-2 text-xs text-slate-500">
                                    No se encontraron productos. Puede escribir un nombre personalizado.
                                  </p>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* SECTION 2: Parámetros de Fabricación y Cantidad */}
                    <div className="space-y-3">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 border-b border-slate-100 pb-1.5">
                        2. Parámetros de Fabricación y Cantidad
                      </h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                        {/* BOM Selector (Poblado automáticamente por el producto) */}
                        <div className="lg:col-span-2">
                          <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                            Lista de Materiales (BOM) <span className="text-rose-500">*</span>
                          </label>
                          <div className="relative" ref={bomDropdownRef}>
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
                            <input
                              type="text"
                              role="combobox"
                              aria-label="Buscar lista de materiales"
                              aria-required="true"
                              aria-autocomplete="list"
                              aria-expanded={isBomDropdownOpen}
                              aria-controls="work-order-bom-options"
                              aria-activedescendant={
                                highlightedBomIndex >= 0
                                  ? `work-order-bom-option-${highlightedBomIndex}`
                                  : undefined
                              }
                              value={bomSearchInput}
                              onChange={(event) => {
                                setBomSearchInput(event.target.value);
                                setSelectedBomId("");
                                setIsBomDropdownOpen(true);
                                setHighlightedBomIndex(-1);
                              }}
                              onFocus={() => setIsBomDropdownOpen(true)}
                              onKeyDown={handleBomSearchKeyDown}
                              placeholder={
                                selectedBomId
                                  ? "-- Lista de materiales asignada --"
                                  : "-- Seleccione o busque la lista de materiales (BOM) --"
                              }
                              autoComplete="off"
                              className="w-full pl-9 pr-3 text-xs p-2.5 bg-slate-50/70 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1b426e]/20 font-semibold text-slate-800 shadow-2xs"
                            />

                            {isBomDropdownOpen && (
                              <div
                                id="work-order-bom-options"
                                role="listbox"
                                className="absolute z-50 top-full left-0 right-0 mt-1 max-h-60 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-xl"
                              >
                                {filteredBomSuggestions.length > 0 ? (
                                  filteredBomSuggestions.map((bom, index) => (
                                    <button
                                      key={bom.id}
                                      id={`work-order-bom-option-${index}`}
                                      type="button"
                                      role="option"
                                      aria-selected={selectedBomId === bom.id}
                                      onMouseEnter={() => setHighlightedBomIndex(index)}
                                      onClick={() => handleSelectBom(bom.id)}
                                      className={`w-full rounded-lg px-3 py-2 text-left text-xs transition ${
                                        selectedBomId === bom.id
                                          ? "bg-blue-50 text-[#1b426e] font-semibold"
                                          : highlightedBomIndex === index
                                            ? "bg-slate-100 text-slate-900"
                                            : "text-slate-700 hover:bg-slate-50"
                                      }`}
                                    >
                                      <span className="block truncate font-semibold">
                                        {bom.code} • {bom.name}
                                      </span>
                                      <span className="mt-0.5 block truncate text-[10px] text-slate-500">
                                        {bom.finishedProductName}
                                        {bom.finishedProductSku ? ` · ${bom.finishedProductSku}` : ""}
                                      </span>
                                    </button>
                                  ))
                                ) : (
                                  <p className="px-3 py-2 text-xs text-slate-500">
                                    No se encontraron listas de materiales para este producto.
                                  </p>
                                )}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Quantity & Unit */}
                        <div>
                          <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                            Cantidad a Producir <span className="text-rose-500">*</span>
                          </label>
                          <div className="flex gap-2">
                            <input
                              type="number"
                              min="0.01"
                              step="any"
                              value={woQuantityPlanned}
                              onChange={(e) => setWoQuantityPlanned(Number(e.target.value))}
                              required
                              className="w-full text-xs p-2.5 bg-white border border-slate-200 rounded-lg font-bold text-slate-900 focus:ring-2 focus:ring-orange-500/20"
                            />
                            <input
                              type="text"
                              value={woUnit}
                              onChange={(e) => setWoUnit(e.target.value)}
                              placeholder="Unidades"
                              className="w-24 text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-600 font-semibold text-center"
                            />
                          </div>
                        </div>

                        {/* Priority */}
                        <div>
                          <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                            Prioridad
                          </label>
                          <select
                            value={woPriority}
                            onChange={(e) => setWoPriority(e.target.value)}
                            className="w-full text-xs p-2.5 bg-white border border-slate-200 rounded-lg focus:ring-2 focus:ring-orange-500/20 font-semibold text-slate-800"
                          >
                            <option value="BAJA">Baja</option>
                            <option value="MEDIA">Media</option>
                            <option value="ALTA">Alta</option>
                            <option value="URGENTE">Urgente</option>
                          </select>
                        </div>
                      </div>
                    </div>

                    {/* SECTION 3: Fechas y Cronograma */}
                    <div className="space-y-3">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 border-b border-slate-100 pb-1.5">
                        3. Fechas y Cronograma
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {/* Start Date */}
                        <div>
                          <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                            Fecha de Inicio
                          </label>
                          <input
                            type="date"
                            value={woStartDate}
                            onChange={(e) => setWoStartDate(e.target.value)}
                            className="w-full text-xs p-2.5 bg-white border border-slate-200 rounded-lg focus:ring-2 focus:ring-orange-500/20"
                          />
                        </div>

                        {/* Due Date */}
                        <div>
                          <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                            Fecha de Entrega / Límite
                          </label>
                          <input
                            type="date"
                            value={woDueDate}
                            onChange={(e) => setWoDueDate(e.target.value)}
                            className="w-full text-xs p-2.5 bg-white border border-slate-200 rounded-lg focus:ring-2 focus:ring-orange-500/20"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 2: BOM (SECCIÓN 4: INSUMOS Y MATERIAS PRIMAS) */}
                {woModalTab === "bom" && (
                  <div className="space-y-6 animate-in fade-in duration-150">
                    <div className="space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-2">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                          4. Insumos y Materias Primas Requeridas según BOM
                        </h3>
                        {selectedBomId && (
                          <span className="text-[11px] font-semibold text-[#1b426e] bg-blue-50 px-2 py-0.5 rounded border border-blue-200 self-start sm:self-auto">
                            BOM: {boms.find((b) => b.id === selectedBomId)?.name || bomSearchInput}
                          </span>
                        )}
                      </div>

                      {selectedBomId && calculatedWorkOrderComponents.length > 0 ? (
                        <div className="border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
                          <div className="bg-slate-50 px-4 py-2.5 border-b border-slate-200 flex items-center justify-between">
                            <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                              Insumos Requeridos ({calculatedWorkOrderComponents.length} materias primas)
                            </span>
                            <span className="text-[10px] text-slate-500">
                              Verificación en tiempo real de existencias en almacén
                            </span>
                          </div>
                          <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                              <thead>
                                <tr className="bg-slate-50/70 text-slate-500 text-[10px] uppercase border-b border-slate-200">
                                  <th className="py-2.5 px-4">Materia Prima / SKU</th>
                                  <th className="py-2.5 px-4 text-right">Cant. Requerida</th>
                                  <th className="py-2.5 px-4 text-right">Stock Actual</th>
                                  <th className="py-2.5 px-4 text-center">Disponibilidad</th>
                                  <th className="py-2.5 px-4 text-center">Acciones</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {calculatedWorkOrderComponents.map((it: any) => {
                                  const itemKey = it.id || it.originalSku;
                                  const isCurrentlySubstituting = substitutingItemId === itemKey;
                                  const filteredInventorySubstitutes = isCurrentlySubstituting
                                    ? inventory.filter((inv) => {
                                        const query = substituteSearchQuery.toLowerCase().trim();
                                        if (!query) return true;
                                        return (
                                          inv.sku.toLowerCase().includes(query) ||
                                          inv.description.toLowerCase().includes(query)
                                        );
                                      }).slice(0, 10)
                                    : [];

                                  return (
                                    <React.Fragment key={itemKey}>
                                      <tr className={`hover:bg-slate-50/60 transition ${it.isSubstituted ? "bg-amber-50/40" : ""}`}>
                                        <td className="py-2.5 px-4">
                                          <div className="flex items-center gap-2">
                                            <div>
                                              <div className="flex items-center gap-1.5 flex-wrap">
                                                <span className="font-semibold text-slate-800">{it.sku}</span>
                                                {it.isSubstituted && (
                                                  <span className="inline-flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-200">
                                                    <ArrowLeftRight className="w-2.5 h-2.5" />
                                                    Sustituto
                                                  </span>
                                                )}
                                              </div>
                                              <span className="text-[10px] text-slate-500 block">{it.description}</span>
                                              {it.isSubstituted && (
                                                <span className="text-[9px] text-slate-400 block mt-0.5 italic">
                                                  Original BOM: {it.originalSku} ({it.originalDescription}) • {it.originalRequired.toFixed(2)} {it.unit}
                                                </span>
                                              )}
                                            </div>
                                          </div>
                                        </td>
                                        <td className="py-2.5 px-4 text-right">
                                          {it.isSubstituted ? (
                                            <div className="flex items-center justify-end gap-1">
                                              <input
                                                type="number"
                                                min="0.001"
                                                step="any"
                                                value={it.calculatedRequired}
                                                onChange={(e) =>
                                                  handleUpdateSubstituteQuantity(itemKey, parseFloat(e.target.value) || 0)
                                                }
                                                className="w-20 text-right font-mono font-bold text-xs p-1 bg-white border border-amber-300 rounded focus:ring-1 focus:ring-amber-500 text-slate-800"
                                              />
                                              <span className="text-slate-500 text-[10px] font-medium">{it.unit}</span>
                                            </div>
                                          ) : (
                                            <span className="font-mono font-bold text-slate-800">
                                              {it.calculatedRequired.toFixed(2)} {it.unit}
                                            </span>
                                          )}
                                        </td>
                                        <td className="py-2.5 px-4 text-right font-mono text-slate-600">
                                          {it.availableStock.toFixed(2)} {it.unit}
                                        </td>
                                        <td className="py-2.5 px-4 text-center">
                                          {it.isSufficient ? (
                                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[9px] font-bold">
                                              <CheckCircle2 className="w-2.5 h-2.5 text-emerald-600" />
                                              Disponible
                                            </span>
                                          ) : (
                                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[9px] font-bold">
                                              <AlertTriangle className="w-2.5 h-2.5 text-rose-600" />
                                              Faltan {it.missing.toFixed(2)} {it.unit}
                                            </span>
                                          )}
                                        </td>
                                        <td className="py-2.5 px-4 text-center">
                                          <div className="flex items-center justify-center gap-1.5">
                                            {it.isSubstituted ? (
                                              <button
                                                type="button"
                                                onClick={() => handleRemoveSubstitution(itemKey)}
                                                className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-600 hover:text-slate-900 bg-white hover:bg-slate-100 px-2 py-1 rounded border border-slate-200 transition cursor-pointer"
                                                title="Revertir al insumo original de la BOM"
                                              >
                                                <Undo2 className="w-3 h-3 text-slate-500" />
                                                Revertir
                                              </button>
                                            ) : (
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  if (isCurrentlySubstituting) {
                                                    setSubstitutingItemId(null);
                                                    setSubstituteSearchQuery("");
                                                  } else {
                                                    setSubstitutingItemId(itemKey);
                                                    setSubstituteSearchQuery("");
                                                  }
                                                }}
                                                className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#1b426e] hover:text-[#143355] bg-blue-50 hover:bg-blue-100 px-2.5 py-1 rounded-lg border border-blue-200 transition cursor-pointer"
                                                title="Sustituir por otro material de almacén"
                                              >
                                                <ArrowLeftRight className="w-3 h-3" />
                                                Sustituir
                                              </button>
                                            )}
                                          </div>
                                        </td>
                                      </tr>

                                      {/* Sub-row for searching and selecting substitute */}
                                      {isCurrentlySubstituting && (
                                        <tr className="bg-blue-50/40 border-b border-blue-100 animate-in fade-in duration-100">
                                          <td colSpan={5} className="p-3">
                                            <div className="bg-white border border-blue-200 rounded-xl p-3 shadow-xs space-y-2.5">
                                              <div className="flex items-center justify-between">
                                                <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                                                  <ArrowLeftRight className="w-3.5 h-3.5 text-[#1b426e]" />
                                                  Seleccionar material sustituto para:{" "}
                                                  <strong className="text-[#1b426e]">{it.originalSku}</strong>
                                                </span>
                                                <button
                                                  type="button"
                                                  onClick={() => {
                                                    setSubstitutingItemId(null);
                                                    setSubstituteSearchQuery("");
                                                  }}
                                                  className="text-slate-400 hover:text-slate-600 p-1"
                                                >
                                                  <X className="w-3.5 h-3.5" />
                                                </button>
                                              </div>

                                              <div className="relative">
                                                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                                <input
                                                  type="text"
                                                  autoFocus
                                                  value={substituteSearchQuery}
                                                  onChange={(e) => setSubstituteSearchQuery(e.target.value)}
                                                  placeholder="Buscar por código SKU o descripción en inventario..."
                                                  className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1b426e]/20"
                                                />
                                              </div>

                                              <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 border border-slate-100 rounded-lg">
                                                {filteredInventorySubstitutes.length > 0 ? (
                                                  filteredInventorySubstitutes.map((inv) => {
                                                    const isStockSufficient = Number(inv.quantity) >= it.calculatedRequired;
                                                    return (
                                                      <div
                                                        key={inv.id}
                                                        className="p-2 hover:bg-slate-50 flex items-center justify-between gap-3 text-xs"
                                                      >
                                                        <div className="min-w-0">
                                                          <div className="flex items-center gap-2">
                                                            <span className="font-bold text-slate-800">{inv.sku}</span>
                                                            <span className="text-slate-600 truncate">{inv.description}</span>
                                                          </div>
                                                          <div className="text-[10px] text-slate-400">
                                                            Stock disponible:{" "}
                                                            <strong className={isStockSufficient ? "text-emerald-600" : "text-amber-600"}>
                                                              {Number(inv.quantity).toFixed(2)}
                                                            </strong>{" "}
                                                            • Costo unit: {defaultCurrencySymbol}
                                                            {Number(inv.cost || 0).toFixed(2)}
                                                          </div>
                                                        </div>

                                                        <button
                                                          type="button"
                                                          onClick={() => handleApplySubstitution(itemKey, inv)}
                                                          className="shrink-0 px-2.5 py-1 bg-[#1b426e] hover:bg-[#143355] text-white text-[11px] font-bold rounded-md transition cursor-pointer"
                                                        >
                                                          Usar como Sustituto
                                                        </button>
                                                      </div>
                                                    );
                                                  })
                                                ) : (
                                                  <div className="p-3 text-center text-xs text-slate-500">
                                                    No se encontraron materiales en inventario que coincidan con la búsqueda.
                                                  </div>
                                                )}
                                              </div>
                                            </div>
                                          </td>
                                        </tr>
                                      )}
                                    </React.Fragment>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      ) : (
                        <div className="p-8 bg-slate-50 border border-slate-200 border-dashed rounded-xl text-center space-y-2">
                          <p className="text-xs font-semibold text-slate-600">
                            {selectedBomId
                              ? "La lista de materiales seleccionada no contiene materias primas registradas."
                              : "No se ha seleccionado ninguna Lista de Materiales (BOM)."}
                          </p>
                          <p className="text-[11px] text-slate-400 max-w-md mx-auto">
                            Regrese a la pestaña <strong>Ítem</strong> y seleccione el producto o BOM a fabricar para calcular automáticamente el consumo de insumos en tiempo real.
                          </p>
                          <button
                            type="button"
                            onClick={() => setWoModalTab("item")}
                            className="mt-2 px-3 py-1.5 rounded-lg bg-[#1b426e] hover:bg-[#143355] text-white text-xs font-bold transition cursor-pointer"
                          >
                            Ir a pestaña Ítem
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* TAB 3: NOTAS */}
                {woModalTab === "notas" && (
                  <div className="space-y-4 animate-in fade-in duration-150">
                    <div className="space-y-2">
                      <label className="block text-[11px] font-bold text-slate-600 uppercase">
                        Notas / Instrucciones Especiales de Producción
                      </label>
                      <textarea
                        rows={6}
                        value={woNotes}
                        onChange={(e) => setWoNotes(e.target.value)}
                        placeholder="Detalles sobre especificaciones técnicas, corte, troquel, embalaje especial, tolerancias, etc."
                        className="w-full text-xs p-3.5 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-orange-500/20 text-slate-800 leading-relaxed"
                      />
                      <p className="text-[11px] text-slate-400">
                        Estas notas se incluirán en la orden técnica de trabajo impresa y en el expediente de fabricación.
                      </p>
                    </div>
                  </div>
                )}

                {/* BOTTOM ACTION BUTTONS */}
                <div className="pt-5 border-t border-slate-200 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => {
                      setShowWorkOrderModal(false);
                      setErrorMsg(null);
                    }}
                    className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 font-semibold text-xs transition cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={actionLoading}
                    className="px-6 py-2 rounded-lg bg-[#1b426e] hover:bg-[#143355] text-white font-bold text-xs transition cursor-pointer shadow-xs disabled:opacity-50 flex items-center gap-2"
                  >
                    {actionLoading
                      ? "Procesando..."
                      : editingWorkOrder
                        ? "Guardar Cambios"
                        : generateWorkOrdersForAllItems && woCreationMode === "sales_order"
                          ? "Generar órdenes por línea"
                          : "Crear Orden de Trabajo"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: CERRAR ORDEN DE TRABAJO (REBAJA DE INVENTARIO) ================= */}
      {closingWorkOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-xl overflow-hidden animate-in fade-in zoom-in-95">
            {/* Header */}
            <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">
                  Cerrar Orden de Trabajo: {closingWorkOrder.orderNumber}
                </h3>
                <p className="text-[11px] text-slate-500">
                  Al confirmar, se descontarán las materias primas del inventario según la BOM utilizada.
                </p>
              </div>
              <button
                onClick={() => setClosingWorkOrder(null)}
                className="text-slate-400 hover:text-slate-600 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              {/* Product summary card */}
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800 text-sm">{closingWorkOrder.productName}</span>
                </div>
                <div className="text-[11px] text-slate-500">
                  Lista de Materiales: <strong className="text-slate-700">{closingWorkOrder.bom?.name}</strong> (
                  {closingWorkOrder.bom?.code})
                </div>
              </div>

              {/* Validation Alert: If Missing Stock, BLOCK closure */}
              {closeValidationResult?.hasMissing ? (
                <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl space-y-2">
                  <div className="flex items-center gap-2 text-rose-800 font-bold text-xs">
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                    <span>Cierre Bloqueado: Stock insuficiente de materias primas</span>
                  </div>
                  <p className="text-[11px] text-rose-700 leading-relaxed">
                    No es posible cerrar la orden de trabajo porque los siguientes insumos no tienen suficiente
                    existencia en el inventario. Debe abastecer o realizar una compra de estos insumos antes de
                    cerrar:
                  </p>
                  <div className="space-y-1.5 mt-2 bg-white/70 p-2.5 rounded-lg border border-rose-200">
                    {closeValidationResult.missingItems.map((m: any) => (
                      <div
                        key={m.sku}
                        className="flex items-center justify-between text-[11px] border-b border-rose-100 last:border-0 pb-1"
                      >
                        <span className="font-semibold text-rose-900">
                          {m.sku} - {m.description}
                        </span>
                        <span className="font-mono text-rose-700">
                          Requiere: <strong>{m.required.toFixed(2)}</strong> | Disponible:{" "}
                          <strong>{m.available.toFixed(2)}</strong> (Faltan {m.missing.toFixed(2)} {m.unit})
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-2.5 text-emerald-800">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span className="text-[11px] font-medium">
                    Todas las materias primas cuentan con existencias suficientes en el inventario para ser
                    rebajadas.
                  </span>
                </div>
              )}

              {/* Items to be deducted list */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="bg-slate-50 px-3 py-2 border-b border-slate-200 font-bold text-slate-700 text-[11px] flex items-center justify-between">
                  <span>Materias Primas a Rebajar del Inventario:</span>
                  <span className="text-[10px] text-slate-500 font-normal">
                    {closingWorkOrder.items?.length || 0} insumos
                  </span>
                </div>
                <div className="divide-y divide-slate-100 max-h-40 overflow-y-auto">
                  {closingWorkOrder.items?.map((it: any) => (
                    <div key={it.id || it.sku} className="px-3 py-2 flex items-center justify-between text-[11px]">
                      <div>
                        <span className="font-semibold text-slate-800">{it.sku}</span>
                        <span className="text-slate-400 ml-1.5">({it.description})</span>
                      </div>
                      <span className="font-mono font-bold text-rose-600">
                        -{Number(it.quantityRequired).toFixed(2)} {it.unit}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Real produced quantity */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                    Cantidad Real Producida
                  </label>
                  <input
                    type="number"
                    min="0.01"
                    step="any"
                    value={closingProducedQty}
                    onChange={(e) => setClosingProducedQty(Number(e.target.value))}
                    className="w-full text-xs p-2 bg-white border border-slate-200 rounded-lg focus:ring-2 focus:ring-emerald-500/20 font-bold text-emerald-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                    Nota de Cierre (Opcional)
                  </label>
                  <input
                    type="text"
                    value={closingNotes}
                    onChange={(e) => setClosingNotes(e.target.value)}
                    placeholder="ej. Turno A, control de calidad aprobado"
                    className="w-full text-xs p-2 bg-white border border-slate-200 rounded-lg focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
              </div>

              {/* Modal footer */}
              <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setClosingWorkOrder(null)}
                  className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={actionLoading || closeValidationResult?.hasMissing}
                  onClick={handleExecuteCloseWorkOrder}
                  className={`px-5 py-2 rounded-lg text-xs font-semibold text-white transition flex items-center gap-1.5 shadow-sm ${
                    closeValidationResult?.hasMissing
                      ? "bg-slate-300 text-slate-500 cursor-not-allowed"
                      : "bg-emerald-600 hover:bg-emerald-700 cursor-pointer"
                  }`}
                >
                  {actionLoading
                    ? "Procesando inventario..."
                    : "Confirmar Cierre y Actualizar Inventario (+ PT / - Insumos)"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: DETALLES DE ORDEN DE TRABAJO ================= */}
      {viewingWorkOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl overflow-hidden animate-in fade-in zoom-in-95">
            <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-slate-200 text-slate-700 flex items-center justify-center">
                  <Factory className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">
                    Ficha Técnica de Orden: {viewingWorkOrder.orderNumber}
                  </h3>
                  <span className="text-[11px] text-slate-500">
                    Estado: <strong className="text-slate-800">{viewingWorkOrder.status}</strong>
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handlePrintWorkOrder(viewingWorkOrder)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg shadow-2xs transition cursor-pointer"
                  title="Imprimir Hoja de Trabajo / PDF"
                >
                  <Printer className="w-4 h-4 text-slate-600" />
                  <span>Imprimir / PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewingWorkOrder(null)}
                  className="text-slate-400 hover:text-slate-600 transition p-1"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Producto</span>
                  <p className="font-bold text-slate-900 text-sm">{viewingWorkOrder.productName}</p>
                  <p className="text-slate-500 text-[11px]">
                    SKU: {viewingWorkOrder.productSku || "N/A"} • Cantidad:{" "}
                    <strong>
                      {viewingWorkOrder.quantityPlanned} {viewingWorkOrder.unit}
                    </strong>
                  </p>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Lista de Materiales</span>
                  <p className="font-bold text-indigo-700">{viewingWorkOrder.bom?.name}</p>
                  <p className="text-slate-500 text-[11px]">Código: {viewingWorkOrder.bom?.code}</p>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Almacén de Planta</span>
                  <p className="text-slate-700 font-medium">{viewingWorkOrder.warehouse}</p>
                </div>
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase">Pedido / Cliente</span>
                  <p className="text-slate-700 font-medium">
                    {viewingWorkOrder.salesOrderNumber || "Orden Directa"}
                    {viewingWorkOrder.customerName ? ` (${viewingWorkOrder.customerName})` : ""}
                  </p>
                </div>
              </div>

              {/* Items detail */}
              <div>
                <h4 className="font-bold text-slate-800 text-xs mb-2">Desglose de Materias Primas Requeridas:</h4>
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-slate-50 text-slate-500 text-[10px] uppercase border-b border-slate-200">
                        <th className="py-2.5 px-3">SKU</th>
                        <th className="py-2.5 px-3">Descripción</th>
                        <th className="py-2.5 px-3 text-right">Cant. Requerida</th>
                        <th className="py-2.5 px-3 text-right">Cant. Consumida</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {viewingWorkOrder.items?.map((it: any) => (
                        <tr key={it.id || it.sku}>
                          <td className="py-2 px-3 font-semibold text-slate-800">{it.sku}</td>
                          <td className="py-2 px-3 text-slate-600">{it.description}</td>
                          <td className="py-2 px-3 text-right font-mono font-bold text-slate-800">
                            {Number(it.quantityRequired).toFixed(2)} {it.unit}
                          </td>
                          <td className="py-2 px-3 text-right font-mono text-emerald-700 font-bold">
                            {Number(it.quantityConsumed).toFixed(2)} {it.unit}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div>
                <h4 className="font-bold text-slate-800 text-xs mb-2">Historial de Movimientos de Inventario:</h4>
                {viewingWorkOrder.inventoryMovements?.length ? (
                  <div className="border border-slate-200 rounded-xl overflow-x-auto">
                    <table className="w-full min-w-[560px] text-left text-xs">
                      <thead>
                        <tr className="bg-slate-50 text-slate-500 text-[10px] uppercase border-b border-slate-200">
                          <th className="py-2.5 px-3">Fecha</th>
                          <th className="py-2.5 px-3">Tipo</th>
                          <th className="py-2.5 px-3">Artículo</th>
                          <th className="py-2.5 px-3 text-right">Cambio</th>
                          <th className="py-2.5 px-3 text-right">Antes / Después</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {viewingWorkOrder.inventoryMovements.map((movement: any) => (
                          <tr key={movement.id}>
                            <td className="py-2 px-3 text-slate-500">
                              {new Date(movement.createdAt).toLocaleString("es-HN")}
                            </td>
                            <td className="py-2 px-3 font-medium text-slate-700">
                              {movement.movementType === "MATERIAL_CONSUMPTION"
                                ? "Consumo de material"
                                : "Ingreso de producto terminado"}
                            </td>
                            <td className="py-2 px-3 text-slate-700">
                              <span className="font-semibold">{movement.sku}</span>
                              <span className="block text-[10px] text-slate-500">{movement.description}</span>
                            </td>
                            <td className={`py-2 px-3 text-right font-mono font-bold ${movement.quantityDelta < 0 ? "text-rose-700" : "text-emerald-700"}`}>
                              {movement.quantityDelta > 0 ? "+" : ""}
                              {Number(movement.quantityDelta).toFixed(2)} {movement.unit}
                            </td>
                            <td className="py-2 px-3 text-right font-mono text-slate-600">
                              {Number(movement.quantityBefore).toFixed(2)} / {Number(movement.quantityAfter).toFixed(2)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="rounded-lg border border-dashed border-slate-200 px-3 py-4 text-center text-[11px] text-slate-500">
                    Esta orden todavía no tiene movimientos de inventario registrados.
                  </p>
                )}
              </div>

              {viewingWorkOrder.notes && (
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-slate-600">
                  <span className="font-bold text-slate-700 block text-[10px] uppercase mb-0.5">Notas:</span>
                  {viewingWorkOrder.notes}
                </div>
              )}
            </div>

            <div className="px-6 py-3 border-t border-slate-200 bg-slate-50 flex justify-end">
              <button
                onClick={() => setViewingWorkOrder(null)}
                className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-slate-200 hover:bg-slate-300 text-slate-700 transition cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: NUEVA / EDITAR BOM ================= */}
      {showBomModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-4xl overflow-hidden my-8 animate-in fade-in zoom-in-95">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center">
                  <Layers className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">
                    {editingBom ? `Editar Lista de Materiales ${editingBom.code}` : "Nueva Lista de Materiales (BOM)"}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Defina la receta técnica de insumos requeridos para producir este artículo.
                  </p>
                </div>
              </div>
              <button onClick={() => setShowBomModal(false)} className="text-slate-400 hover:text-slate-600 transition">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSaveBom} className="p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {/* Code */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                    Código de BOM <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={bomCode}
                    onChange={(e) => setBomCode(e.target.value)}
                    required
                    placeholder="BOM-2026-0001"
                    className="w-full text-xs p-2 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>

                {/* Name */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                    Nombre Descriptivo <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={bomName}
                    onChange={(e) => setBomName(e.target.value)}
                    required
                    placeholder="ej. Caja Corrugada 12x12x12 Kraft"
                    className="w-full text-xs p-2 bg-white border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>

                {/* Version */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">Versión</label>
                  <input
                    type="text"
                    value={bomVersion}
                    onChange={(e) => setBomVersion(e.target.value)}
                    placeholder="1.0"
                    className="w-full text-xs p-2 bg-white border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>

                {/* Finished product selector from inventory or manual */}
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                    Producto Terminado Resultante <span className="text-rose-500">*</span>
                  </label>
                  <div className="flex gap-2">
                    <select
                      value={bomFinishedProductSku}
                      onChange={(e) => {
                        const val = e.target.value;
                        setBomFinishedProductSku(val);
                        const inv = inventory.find((i) => i.sku === val);
                        if (inv) setBomFinishedProductName(inv.description);
                      }}
                      className="w-1/2 text-xs p-2 bg-white border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500/20"
                    >
                      <option value="">-- Vincular con Inventario (Opcional) --</option>
                      {inventory.map((inv) => (
                        <option key={inv.id} value={inv.sku}>
                          {inv.sku} - {inv.description}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={bomFinishedProductName}
                      onChange={(e) => setBomFinishedProductName(e.target.value)}
                      placeholder="Nombre del producto terminado"
                      required
                      className="flex-1 text-xs p-2 bg-white border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500/20"
                    />
                  </div>
                </div>

                {/* Base batch output quantity */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                    Lote Base Resultante
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min="0.01"
                      step="any"
                      value={bomOutputQuantity}
                      onChange={(e) => setBomOutputQuantity(Number(e.target.value))}
                      required
                      className="w-full text-xs p-2 bg-white border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500/20"
                    />
                    <input
                      type="text"
                      value={bomOutputUnit}
                      onChange={(e) => setBomOutputUnit(e.target.value)}
                      placeholder="Unidades"
                      className="w-28 text-xs p-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-600"
                    />
                  </div>
                </div>
              </div>

              {/* Items / Raw materials table */}
              <div className="space-y-2 pt-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-indigo-600" />
                    Materias Primas e Insumos de la Receta (para producir {bomOutputQuantity} {bomOutputUnit})
                  </label>
                  <button
                    type="button"
                    onClick={addBomItemLine}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Agregar Materia Prima
                  </button>
                </div>

                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px] border-b border-slate-200">
                        <th className="py-2.5 px-3">Materia Prima (Inventario)</th>
                        <th className="py-2.5 px-3">SKU</th>
                        <th className="py-2.5 px-3 w-28">Cant. Requerida</th>
                        <th className="py-2.5 px-3 w-24">Unidad</th>
                        <th className="py-2.5 px-3 w-28">Costo Est.</th>
                        <th className="py-2.5 px-2 w-10 text-center"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {bomItems.map((item, idx) => (
                        <tr key={idx} className="hover:bg-slate-50/50">
                          {/* Inventory item selector */}
                          <td className="py-2 px-3">
                            <select
                              value={item.inventoryItemId}
                              onChange={(e) => updateBomItemLine(idx, "inventoryItemId", e.target.value)}
                              className="w-full text-xs p-1.5 bg-white border border-slate-200 rounded focus:ring-1 focus:ring-indigo-500"
                            >
                              <option value="">-- Seleccionar insumo de inventario --</option>
                              {inventory.map((inv) => (
                                <option key={inv.id} value={inv.id}>
                                  {inv.sku} - {inv.description} (Stock: {inv.quantity})
                                </option>
                              ))}
                            </select>
                          </td>

                          {/* SKU & Description */}
                          <td className="py-2 px-3">
                            <input
                              type="text"
                              value={item.sku}
                              onChange={(e) => updateBomItemLine(idx, "sku", e.target.value)}
                              placeholder="SKU"
                              required
                              className="w-full text-xs p-1.5 bg-white border border-slate-200 rounded focus:ring-1 focus:ring-indigo-500 font-mono"
                            />
                          </td>

                          {/* Quantity Required */}
                          <td className="py-2 px-3">
                            <input
                              type="number"
                              min="0.0001"
                              step="any"
                              value={item.quantityRequired}
                              onChange={(e) =>
                                updateBomItemLine(idx, "quantityRequired", Number(e.target.value))
                              }
                              required
                              className="w-full text-xs p-1.5 bg-white border border-slate-200 rounded focus:ring-1 focus:ring-indigo-500 text-right font-mono"
                            />
                          </td>

                          {/* Unit */}
                          <td className="py-2 px-3">
                            <input
                              type="text"
                              value={item.unit}
                              onChange={(e) => updateBomItemLine(idx, "unit", e.target.value)}
                              placeholder="Unidades"
                              className="w-full text-xs p-1.5 bg-white border border-slate-200 rounded focus:ring-1 focus:ring-indigo-500"
                            />
                          </td>

                          {/* Estimated Cost */}
                          <td className="py-2 px-3">
                            <input
                              type="number"
                              min="0"
                              step="any"
                              value={item.estimatedCost}
                              onChange={(e) =>
                                updateBomItemLine(idx, "estimatedCost", Number(e.target.value))
                              }
                              className="w-full text-xs p-1.5 bg-white border border-slate-200 rounded focus:ring-1 focus:ring-indigo-500 text-right font-mono"
                            />
                          </td>

                          {/* Delete Line */}
                          <td className="py-2 px-2 text-center">
                            {bomItems.length > 1 && (
                              <button
                                type="button"
                                onClick={() => removeBomItemLine(idx)}
                                className="p-1 text-slate-400 hover:text-rose-600 transition cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Description & Active status */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                    Descripción / Especificaciones
                  </label>
                  <textarea
                    rows={2}
                    value={bomDescription}
                    onChange={(e) => setBomDescription(e.target.value)}
                    placeholder="Instrucciones o notas de la fórmula..."
                    className="w-full text-xs p-2 bg-white border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
                <div className="flex flex-col justify-center">
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={bomIsActive}
                      onChange={(e) => setBomIsActive(e.target.checked)}
                      className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <span>Lista de Materiales Activa para Producción</span>
                  </label>
                  <p className="text-[10px] text-slate-400 mt-1">
                    Si está inactiva, no se podrá seleccionar para nuevas órdenes de trabajo.
                  </p>
                </div>
              </div>

              {/* Modal Footer */}
              <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowBomModal(false)}
                  className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-5 py-2 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white transition cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                >
                  {actionLoading ? "Guardando..." : editingBom ? "Guardar Cambios" : "Crear Lista de Materiales"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      </div>

      {/* ================= OFFICIAL PRINTABLE WORK ORDER SHEET ================= */}
      {/* Hidden on screen; strictly displayed when triggering window.print() */}
      {activePrintOrder && (
        <div
          id="printable-work-order-document"
          className="hidden print:block bg-white text-slate-900 font-sans"
        >
          {/* Header */}
          <div className="border-b-2 border-slate-800 pb-4 mb-5 flex justify-between items-start">
            <div>
              <h1 className="text-xl font-black uppercase tracking-tight text-slate-900">
                {companySettings.nombreLegal || companySettings.nombre || "PRADO ERP"}
              </h1>
              <p className="text-xs text-slate-600 mt-0.5">{companySettings.direccion}</p>
              <p className="text-xs text-slate-600">
                {companySettings.taxId ? `RTN: ${companySettings.taxId}` : ""}
                {companySettings.telefono ? ` • Tel: ${companySettings.telefono}` : ""}
                {companySettings.email ? ` • ${companySettings.email}` : ""}
              </p>
              <div className="mt-2 inline-block px-2.5 py-0.5 rounded bg-slate-100 text-[11px] font-bold text-slate-700 border border-slate-300">
                DEPARTAMENTO DE PRODUCCIÓN Y PLANIFICACIÓN
              </div>
            </div>

            <div className="text-right">
              <h2 className="text-2xl font-black text-slate-900 tracking-tight">
                ORDEN DE TRABAJO
              </h2>
              <p className="text-base font-mono font-bold text-indigo-900 mt-0.5">
                N° {activePrintOrder.orderNumber}
              </p>
              <div className="mt-1">
                <span
                  className={`inline-block px-2 py-0.5 text-[10px] font-bold rounded uppercase border ${
                    activePrintOrder.status === "COMPLETADA"
                      ? "bg-emerald-50 text-emerald-800 border-emerald-300"
                      : activePrintOrder.status === "EN_PROCESO"
                      ? "bg-amber-50 text-amber-800 border-amber-300"
                      : "bg-blue-50 text-blue-800 border-blue-300"
                  }`}
                >
                  ESTADO: {activePrintOrder.status}
                </span>
              </div>
            </div>
          </div>

          {/* Key Information Summary Grid */}
          <div className="grid grid-cols-2 gap-6 mb-5">
            {/* Left box: Product & Batch info */}
            <div className="border-b border-slate-200 pb-2">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200 pb-1 mb-2">
                Datos del Producto a Fabricar
              </div>
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500 font-medium">Producto Terminado:</span>
                  <span className="font-bold text-slate-900 text-right">{activePrintOrder.productName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 font-medium">Código SKU:</span>
                  <span className="font-mono font-bold text-slate-800">{activePrintOrder.productSku || "N/A"}</span>
                </div>
                <div className="flex justify-between items-center pt-1 border-t border-slate-100">
                  <span className="text-slate-700 font-bold">Cantidad a Producir:</span>
                  <span className="font-mono font-black text-sm text-slate-900">
                    {activePrintOrder.quantityPlanned} {activePrintOrder.unit}
                  </span>
                </div>
                {activePrintOrder.quantityProduced > 0 && (
                  <div className="flex justify-between text-slate-700">
                    <span className="font-semibold">Cantidad Fabricada:</span>
                    <span className="font-mono font-bold">
                      {activePrintOrder.quantityProduced} {activePrintOrder.unit}
                    </span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-slate-500 font-medium">BOM Asociada:</span>
                  <span className="font-semibold text-slate-800">
                    {activePrintOrder.bom?.name || "Fórmula Estándar"} ({activePrintOrder.bom?.code || "N/A"})
                  </span>
                </div>
              </div>
            </div>

            {/* Right box: Logistics & Dates */}
            <div className="border-b border-slate-200 pb-2">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200 pb-1 mb-2">
                Logística y Cronograma
              </div>
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500 font-medium">Prioridad de Planta:</span>
                  <span
                    className={`font-bold ${
                      activePrintOrder.priority === "URGENTE"
                        ? "text-rose-700"
                        : activePrintOrder.priority === "ALTA"
                        ? "text-orange-700"
                        : "text-slate-800"
                    }`}
                  >
                    {activePrintOrder.priority || "MEDIA"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 font-medium">Almacén / Planta:</span>
                  <span className="font-semibold text-slate-800">{activePrintOrder.warehouse || "Planta Principal"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 font-medium">Pedido Vinculado:</span>
                  <span className="font-semibold text-slate-800">
                    {activePrintOrder.salesOrderNumber || "Orden Directa de Inventario"}
                    {activePrintOrder.customerName ? ` (${activePrintOrder.customerName})` : ""}
                  </span>
                </div>
                <div className="flex justify-between pt-1 border-t border-slate-100">
                  <span className="text-slate-500 font-medium">Fecha de Inicio:</span>
                  <span className="font-medium text-slate-800">{activePrintOrder.startDate || "Inmediata"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 font-medium">Fecha Límite / Entrega:</span>
                  <span className="font-bold text-slate-900">{activePrintOrder.dueDate || "Sin fecha fija"}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Raw Materials / Components Table */}
          <div className="mb-5">
            <div className="flex items-center justify-between mb-1.5 border-b border-slate-800 pb-1">
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-800">
                Lista de Insumos y Materias Primas Requeridas
              </h3>
              <span className="text-[10px] text-slate-500">
                Total de materias primas: {activePrintOrder.items?.length || 0}
              </span>
            </div>

            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b-2 border-slate-300 text-slate-800 text-[10px] uppercase font-bold">
                  <th className="py-2 px-2 w-10 text-center">N°</th>
                  <th className="py-2 px-2 w-32">Código SKU</th>
                  <th className="py-2 px-2">Descripción del Material</th>
                  <th className="py-2 px-2 w-28 text-right">Cant. Requerida</th>
                  <th className="py-2 px-2 w-28 text-right">Cant. Real Consumida</th>
                  <th className="py-2 px-2 w-24 text-center">Verificación</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activePrintOrder.items && activePrintOrder.items.length > 0 ? (
                  activePrintOrder.items.map((it: any, index: number) => {
                    const isSubstituted = it.notes && it.notes.includes("Sustituto de");
                    return (
                      <tr key={it.id || it.sku} className="text-slate-800">
                        <td className="py-2 px-2 text-center text-slate-400 font-mono text-[11px]">
                          {index + 1}
                        </td>
                        <td className="py-2 px-2 font-mono font-bold">
                          {it.sku}
                        </td>
                        <td className="py-2 px-2">
                          <span className="font-semibold block">{it.description}</span>
                          {isSubstituted && (
                            <span className="text-[9px] text-amber-800 block italic font-medium">
                              ★ {it.notes}
                            </span>
                          )}
                        </td>
                        <td className="py-2 px-2 text-right font-mono font-bold">
                          {Number(it.quantityRequired).toFixed(2)} {it.unit}
                        </td>
                        <td className="py-2 px-2 text-right font-mono text-slate-600">
                          {it.quantityConsumed > 0 ? `${Number(it.quantityConsumed).toFixed(2)} ${it.unit}` : "__________"}
                        </td>
                        <td className="py-2 px-2 text-center">
                          <span className="inline-block w-4 h-4 border border-slate-400 rounded-sm"></span>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={6} className="py-3 px-4 text-center text-slate-500 italic">
                      No hay insumos desglosados en esta orden.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Special Notes & Observations */}
          <div className="border-t border-b border-slate-200 py-3 mb-6">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              Instrucciones Técnicas / Notas Especiales de Producción:
            </div>
            <p className="text-xs text-slate-800 whitespace-pre-line min-h-[30px]">
              {activePrintOrder.notes || "Sin instrucciones especiales adicionales registradas para este lote."}
            </p>
          </div>

          {/* Signatures & Quality Control Section */}
          <div className="mt-8 pt-4 border-t-2 border-slate-300">
            <div className="grid grid-cols-3 gap-6 text-center text-xs">
              <div>
                <div className="border-b border-slate-400 h-14 mb-1"></div>
                <span className="font-bold text-slate-900 block">Supervisor de Planta</span>
                <span className="text-[10px] text-slate-500">Autorización y Planificación</span>
              </div>
              <div>
                <div className="border-b border-slate-400 h-14 mb-1"></div>
                <span className="font-bold text-slate-900 block">Operario Responsable</span>
                <span className="text-[10px] text-slate-500">Ejecución y Despacho</span>
              </div>
              <div>
                <div className="border-b border-slate-400 h-14 mb-1"></div>
                <span className="font-bold text-slate-900 block">Control de Calidad</span>
                <span className="text-[10px] text-slate-500">Inspección y Aprobación</span>
              </div>
            </div>

            <div className="flex justify-between items-center text-[9px] text-slate-400 mt-6 pt-2 border-t border-slate-200">
              <span>PRADO ERP • Sistema de Fabricación y Control de Planta</span>
              <span>Impreso el: {new Date().toLocaleString("es-HN")}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
