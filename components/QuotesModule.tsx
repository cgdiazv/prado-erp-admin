"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import { CardSkeleton, TableRowsSkeleton } from "@/components/Skeleton";
import {
  FileText,
  Plus,
  Search,
  RefreshCw,
  Download,
  Printer,
  CheckCircle2,
  Clock,
  AlertCircle,
  XCircle,
  ArrowRight,
  ChevronLeft,
  ExternalLink,
  ChevronRight,
  Building2,
  DollarSign,
  Calendar,
  User,
  Trash2,
  Pencil,
  BookOpen,
  ArrowUpRight,
  Send,
  Check,
  Percent,
  Info,
  PackageCheck,
} from "lucide-react";

interface QuoteLine {
  id?: string;
  productName: string;
  sku?: string | null;
  description?: string | null;
  quantity: number;
  rate: number;
  amount: number;
}

interface Quote {
  id: string;
  quoteNumber: string;
  customerId?: string | null;
  customerName: string;
  customerRtn?: string | null;
  customerAddress?: string | null;
  customerEmail?: string | null;
  customerPhone?: string | null;
  quoteDate: string;
  validUntil: string;
  paymentTerms: string;
  currency: string;
  salesRepId?: string | null;
  salesRepName?: string | null;
  notes?: string | null;
  termsConditions?: string | null;
  subtotal: number;
  discount: number;
  taxRate: number;
  tax: number;
  total: number;
  status: "Borrador" | "Enviada" | "Aprobada" | "Facturada" | "Rechazada" | string;
  invoiceNumber?: string | null;
  salesInvoiceId?: string | null;
  salesInvoice?: {
    id: string;
    invoiceNumber: string;
    invoiceDate: string;
    total: number;
    status: string;
    journalEntryId?: string | null;
  } | null;
  lines: QuoteLine[];
  createdAt: string;
}

interface QuotesModuleProps {
  onBack?: () => void;
  autoOpenCreate?: boolean;
  onAutoOpenCreateConsumed?: () => void;
  onOpenInvoiceEditor?: (prefilledData: any) => void;
  onNavigateToAccounting?: () => void;
  onNavigateToInvoices?: () => void;
  onNavigateToSalesOrders?: () => void;
  customers?: Array<{
    id: string;
    name: string;
    email: string | null;
    phone: string | null;
    address: string | null;
    currency: string;
    rtn?: string | null;
  }>;
  inventory?: Array<{
    id: string;
    sku: string;
    description: string;
    price: number;
    price2?: number | null;
    price3?: number | null;
    price4?: number | null;
    autoTierPricing?: boolean | null;
    minQty2?: number | null;
    minQty3?: number | null;
    minQty4?: number | null;
    quantity: number;
  }>;
  salesReps?: Array<{
    id: string;
    name: string;
    code: string;
  }>;
  defaultCurrencySymbol?: string;
  defaultCurrencyCode?: string;
  companySettings?: {
    nombre?: string;
    nombreLegal?: string;
    taxId?: string;
    direccion?: string;
    telefono?: string;
    email?: string;
  };
}

export default function QuotesModule({
  onBack,
  autoOpenCreate,
  onAutoOpenCreateConsumed,
  onOpenInvoiceEditor,
  onNavigateToAccounting,
  onNavigateToInvoices,
  onNavigateToSalesOrders,
  customers = [],
  inventory = [],
  salesReps = [],
  defaultCurrencySymbol = "$",
  defaultCurrencyCode = "USD",
  companySettings,
}: QuotesModuleProps) {
  // Resolver la moneda seleccionada en configuración (con fallback a localStorage y USD)
  const { effectiveCurrencySymbol, effectiveCurrencyCode } = useMemo(() => {
    if (defaultCurrencySymbol && defaultCurrencyCode && (defaultCurrencySymbol !== "$" || defaultCurrencyCode !== "USD")) {
      return { effectiveCurrencySymbol: defaultCurrencySymbol, effectiveCurrencyCode: defaultCurrencyCode };
    }
    try {
      const saved = typeof window !== "undefined" ? localStorage.getItem("wayne_monedas_settings") : null;
      if (saved) {
        const parsed = JSON.parse(saved);
        const main = parsed?.monedaPrincipal || "";
        if (main.includes("HNL") || main.includes("(L)") || main.includes("Lempira")) {
          return { effectiveCurrencySymbol: "L", effectiveCurrencyCode: "HNL" };
        }
        if (main.includes("EUR") || main.includes("(€)") || main.includes("Euro")) {
          return { effectiveCurrencySymbol: "€", effectiveCurrencyCode: "EUR" };
        }
        if (main.includes("USD") || main.includes("($)") || main.includes("Dólar")) {
          return { effectiveCurrencySymbol: "$", effectiveCurrencyCode: "USD" };
        }
      }
    } catch { }
    return {
      effectiveCurrencySymbol: defaultCurrencySymbol || "$",
      effectiveCurrencyCode: defaultCurrencyCode || (defaultCurrencySymbol === "L" ? "HNL" : defaultCurrencySymbol === "€" ? "EUR" : "USD"),
    };
  }, [defaultCurrencySymbol, defaultCurrencyCode]);

  // Helper unificado para resolver símbolo de moneda dinámicamente
  const getCurrencySymbol = (curr?: string | null): string => {
    if (!curr) return effectiveCurrencySymbol || "$";
    const c = curr.toUpperCase().trim();
    if (c === "HNL" || c === "L" || c.includes("LEMPIRA")) return "L";
    if (c === "EUR" || c === "€" || c.includes("EURO")) return "€";
    if (c === "USD" || c === "$" || c.includes("DOLAR") || c.includes("DÓLAR")) return "$";
    return effectiveCurrencySymbol || "$";
  };

  const compName = companySettings?.nombreLegal || companySettings?.nombre || "EMPRESA";
  const compRtn = companySettings?.taxId ? `RTN: ${companySettings.taxId}` : "";
  const compAddress = companySettings?.direccion || "";
  const compContact = [companySettings?.telefono ? `Tel: ${companySettings.telefono}` : "", companySettings?.email].filter(Boolean).join(" | ");
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [nextQuoteNumber, setNextQuoteNumber] = useState("COT-2026-0001");

  // Alertas / Mensajes
  const [successAlert, setSuccessAlert] = useState<string | null>(null);
  const [errorAlert, setErrorAlert] = useState<string | null>(null);

  // Modales
  const [showEditorModal, setShowEditorModal] = useState(false);
  const [activeEditorTab, setActiveEditorTab] = useState<"Editar" | "Vista de correo electrónico" | "Vista de PDF">("Editar");
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [showConvertConfirmModal, setShowConvertConfirmModal] = useState(false);
  const [quoteToConvert, setQuoteToConvert] = useState<Quote | null>(null);
  const [activePrintQuote, setActivePrintQuote] = useState<Quote | null>(null);
  const [converting, setConverting] = useState(false);

  // Formulario de Cotización
  const initialFormState = {
    id: "",
    quoteNumber: "",
    customerId: "",
    customerName: "",
    customerRtn: "",
    customerAddress: "",
    customerEmail: "",
    customerPhone: "",
    quoteDate: new Date().toISOString().split("T")[0],
    validUntil: new Date(Date.now() + 30 * 86400000).toISOString().split("T")[0],
    paymentTerms: "Neto 30 días",
    currency: effectiveCurrencyCode || "HNL",
    salesRepId: "",
    salesRepName: "",
    notes: "Precios sujetos a confirmación de volumen y especificaciones de arte flexográfico.",
    termsConditions: "Validez de la oferta: 30 días calendario. Entrega estimada en 10-15 días laborables.",
    discount: 0,
    taxRate: 15,
    status: "Borrador",
    lines: [
      {
        productName: "",
        sku: "",
        description: "",
        quantity: 1,
        rate: 0,
        amount: 0,
      },
    ],
  };

  const [formData, setFormData] = useState(initialFormState);
  const [customerSearchInput, setCustomerSearchInput] = useState("");
  const [isCustomerDropdownOpen, setIsCustomerDropdownOpen] = useState(false);
  const [highlightedCustomerIndex, setHighlightedCustomerIndex] = useState(-1);
  const customerDropdownRef = useRef<HTMLDivElement>(null);
  const [activeSkuDropdownIndex, setActiveSkuDropdownIndex] = useState<number | null>(null);
  const [highlightedSkuIndex, setHighlightedSkuIndex] = useState(-1);
  const printAreaRef = useRef<HTMLDivElement>(null);
  const printDropdownRef = useRef<HTMLDivElement>(null);
  const [showPrintDownloadDropdown, setShowPrintDownloadDropdown] = useState(false);
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false);
  const quoteSaveDropdownRef = useRef<HTMLDivElement>(null);
  const [showQuoteSaveDropdown, setShowQuoteSaveDropdown] = useState(false);
  const quoteSendDropdownRef = useRef<HTMLDivElement>(null);
  const [showQuoteSendDropdown, setShowQuoteSendDropdown] = useState(false);
  const [sendingQuoteEmail, setSendingQuoteEmail] = useState(false);

  const filteredCustomers = useMemo(() => {
    const query = customerSearchInput.trim();
    if (!query) return customers.slice(0, 15);

    const normalize = (value: string) =>
      value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const normalizedQuery = normalize(query);

    return customers
      .filter((customer) =>
        [customer.name, customer.rtn || "", customer.email || "", customer.phone || ""]
          .some((value) => normalize(value).includes(normalizedQuery))
      )
      .slice(0, 15);
  }, [customers, customerSearchInput]);

  const filteredSkuInventory = useMemo(() => {
    if (activeSkuDropdownIndex === null) return [];
    const query = formData.lines[activeSkuDropdownIndex]?.sku?.trim() || "";
    if (!query) return inventory.slice(0, 15);

    const normalizedQuery = query.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    return inventory
      .filter((item) =>
        [item.sku, item.description]
          .some((value) =>
            value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().includes(normalizedQuery)
          )
      )
      .slice(0, 15);
  }, [activeSkuDropdownIndex, formData.lines, inventory]);

  // Cerrar dropdowns al hacer clic fuera
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (printDropdownRef.current && !printDropdownRef.current.contains(e.target as Node)) {
        setShowPrintDownloadDropdown(false);
      }
      if (quoteSaveDropdownRef.current && !quoteSaveDropdownRef.current.contains(e.target as Node)) {
        setShowQuoteSaveDropdown(false);
      }
      if (quoteSendDropdownRef.current && !quoteSendDropdownRef.current.contains(e.target as Node)) {
        setShowQuoteSendDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (!isCustomerDropdownOpen) return;

    const handleCustomerOutsideClick = (e: MouseEvent) => {
      if (
        customerDropdownRef.current &&
        !customerDropdownRef.current.contains(e.target as Node)
      ) {
        setIsCustomerDropdownOpen(false);
        setHighlightedCustomerIndex(-1);
      }
    };

    document.addEventListener("mousedown", handleCustomerOutsideClick);
    return () => document.removeEventListener("mousedown", handleCustomerOutsideClick);
  }, [isCustomerDropdownOpen]);

  useEffect(() => {
    if (activeSkuDropdownIndex === null) return;

    const handleSkuOutsideClick = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest("[data-quote-sku-autocomplete]")) {
        setActiveSkuDropdownIndex(null);
        setHighlightedSkuIndex(-1);
      }
    };

    document.addEventListener("mousedown", handleSkuOutsideClick);
    return () => document.removeEventListener("mousedown", handleSkuOutsideClick);
  }, [activeSkuDropdownIndex]);

  // Cargar Cotizaciones desde la API
  const fetchQuotes = async () => {
    try {
      setRefreshing(true);
      const res = await fetch("/api/quotes");
      const json = await res.json();
      if (json.success) {
        setQuotes(json.data || []);
        if (json.nextQuoteNumber) {
          setNextQuoteNumber(json.nextQuoteNumber);
        }
      }
    } catch (err) {
      console.error("Error al cargar cotizaciones:", err);
      setErrorAlert("No se pudieron cargar las cotizaciones del servidor.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchQuotes();
  }, []);

  useEffect(() => {
    if (autoOpenCreate) {
      handleOpenCreate();
      if (onAutoOpenCreateConsumed) {
        onAutoOpenCreateConsumed();
      }
    }
  }, [autoOpenCreate]);

  // Cálculos de formulario
  const formCalculations = useMemo(() => {
    const linesTotal = formData.lines.reduce((acc, line) => {
      const q = Number(line.quantity) || 0;
      const r = Number(line.rate) || 0;
      return acc + q * r;
    }, 0);

    const discount = Math.max(0, Number(formData.discount) || 0);
    const taxableBase = Math.max(0, linesTotal - discount);
    const taxRate = Number(formData.taxRate) || 0;
    const tax = Math.round(((taxableBase * taxRate) / 100) * 100) / 100;
    const total = Math.round((taxableBase + tax) * 100) / 100;

    return {
      subtotal: Math.round(linesTotal * 100) / 100,
      taxableBase,
      tax,
      total,
    };
  }, [formData.lines, formData.discount, formData.taxRate]);

  // Símbolo de moneda dinámico para el formulario actual
  const formCurrencySymbol = useMemo(() => {
    return getCurrencySymbol(formData.currency);
  }, [formData.currency, effectiveCurrencySymbol]);

  // Manejar apertura de editor (Nuevo o Edición)
  const handleOpenCreate = () => {
    setCustomerSearchInput("");
    setIsCustomerDropdownOpen(false);
    setHighlightedCustomerIndex(-1);
    setFormData({
      ...initialFormState,
      quoteNumber: nextQuoteNumber,
      quoteDate: new Date().toISOString().split("T")[0],
      validUntil: new Date(Date.now() + 30 * 86400000).toISOString().split("T")[0],
      currency: effectiveCurrencyCode || "HNL",
      lines: [
        {
          productName: "",
          sku: "",
          description: "",
          quantity: 1,
          rate: 0,
          amount: 0,
        },
      ],
    });
    setActiveEditorTab("Editar");
    setShowEditorModal(true);
  };

  const handleOpenEdit = (quote: Quote) => {
    setActiveEditorTab("Editar");
    setCustomerSearchInput(quote.customerId ? quote.customerName : "");
    setIsCustomerDropdownOpen(false);
    setHighlightedCustomerIndex(-1);
    setFormData({
      id: quote.id,
      quoteNumber: quote.quoteNumber,
      customerId: quote.customerId || "",
      customerName: quote.customerName,
      customerRtn: quote.customerRtn || "",
      customerAddress: quote.customerAddress || "",
      customerEmail: quote.customerEmail || "",
      customerPhone: quote.customerPhone || "",
      quoteDate: quote.quoteDate,
      validUntil: quote.validUntil,
      paymentTerms: quote.paymentTerms || "Neto 30 días",
      currency: quote.currency || effectiveCurrencyCode || "HNL",
      salesRepId: quote.salesRepId || "",
      salesRepName: quote.salesRepName || "",
      notes: quote.notes || "",
      termsConditions: quote.termsConditions || "",
      discount: quote.discount || 0,
      taxRate: quote.taxRate || 15,
      status: quote.status || "Borrador",
      lines:
        quote.lines && quote.lines.length > 0
          ? quote.lines.map((l) => ({
              productName: l.productName,
              sku: l.sku || "",
              description: l.description || "",
              quantity: l.quantity,
              rate: l.rate,
              amount: l.amount,
            }))
          : [
              {
                productName: "",
                sku: "",
                description: "",
                quantity: 1,
                rate: 0,
                amount: 0,
              },
            ],
    });
    setShowEditorModal(true);
  };

  // Selección de cliente autocompleta datos
  const handleCustomerSelect = (customerId: string) => {
    const cust = customers.find((c) => c.id === customerId);
    if (cust) {
      setFormData((prev) => ({
        ...prev,
        customerId: cust.id,
        customerName: cust.name,
        customerRtn: (cust as any).rtn || prev.customerRtn || "",
        customerEmail: cust.email || "",
        customerPhone: cust.phone || "",
        customerAddress: cust.address || "",
        currency: cust.currency || prev.currency || effectiveCurrencyCode || "HNL",
      }));
      setCustomerSearchInput(cust.name);
      setIsCustomerDropdownOpen(false);
      setHighlightedCustomerIndex(-1);
    } else {
      setFormData((prev) => ({
        ...prev,
        customerId: "",
      }));
    }
  };

  const handleCustomerSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!isCustomerDropdownOpen) {
        setIsCustomerDropdownOpen(true);
        setHighlightedCustomerIndex(
          e.key === "ArrowDown" ? 0 : Math.max(filteredCustomers.length - 1, 0)
        );
      } else if (filteredCustomers.length > 0) {
        setHighlightedCustomerIndex((current) =>
          e.key === "ArrowDown"
            ? (current + 1) % filteredCustomers.length
            : current <= 0
              ? filteredCustomers.length - 1
              : current - 1
        );
      }
    } else if (e.key === "Enter" && isCustomerDropdownOpen) {
      e.preventDefault();
      const customer = filteredCustomers[highlightedCustomerIndex] || filteredCustomers[0];
      if (customer) handleCustomerSelect(customer.id);
    } else if (e.key === "Escape" && isCustomerDropdownOpen) {
      e.preventDefault();
      setIsCustomerDropdownOpen(false);
      setHighlightedCustomerIndex(-1);
      setCustomerSearchInput(formData.customerId ? formData.customerName : "");
    }
  };

  // Selección de producto en línea por SKU
  const handleProductSelect = (index: number, sku: string) => {
    if (!sku) return;
    const prod = inventory.find((p) => p.sku.toLowerCase() === sku.toLowerCase());
    if (prod) {
      setFormData((prev) => {
        const lines = [...prev.lines];
        const qty = lines[index]?.quantity || 1;
        const rate = prod.price || 0;
        lines[index] = {
          ...lines[index],
          sku: prod.sku,
          productName: prod.description,
          description: prod.description,
          rate: rate,
          amount: Math.round(qty * rate * 100) / 100,
        };
        return { ...prev, lines };
      });
    }
  };

  // Helper para resolver precio automático por escala de volumen/peso
  const resolveQuoteAutoPrice = (item: any, qty: number): number => {
    if (!item.autoTierPricing) return Number(item.price || 0);
    const p1 = Number(item.price || 0);
    const p2 = item.price2 != null && item.price2 > 0 ? Number(item.price2) : null;
    const p3 = item.price3 != null && item.price3 > 0 ? Number(item.price3) : null;
    const p4 = item.price4 != null && item.price4 > 0 ? Number(item.price4) : null;
    const min2 = Number(item.minQty2 || 0);
    const min3 = Number(item.minQty3 || 0);
    const min4 = Number(item.minQty4 || 0);

    if (min4 > 0 && p4 !== null && qty >= min4) return p4;
    if (min3 > 0 && p3 !== null && qty >= min3) return p3;
    if (min2 > 0 && p2 !== null && qty >= min2) return p2;
    return p1;
  };

  // Búsqueda y cambio reactivo por SKU
  const handleSkuChange = (index: number, skuValue: string) => {
    const cleanSku = skuValue.trim();
    const prod = inventory.find((p) => p.sku && p.sku.toLowerCase() === cleanSku.toLowerCase());
    setFormData((prev) => {
      const lines = [...prev.lines];
      const qty = Number(lines[index]?.quantity) || 1;
      if (prod) {
        const rate = resolveQuoteAutoPrice(prod, qty);
        lines[index] = {
          ...lines[index],
          sku: prod.sku,
          productName: prod.description,
          description: prod.description,
          rate: rate,
          amount: Math.round(qty * rate * 100) / 100,
        };
      } else {
        lines[index] = {
          ...lines[index],
          sku: skuValue,
        };
      }
      return { ...prev, lines };
    });
  };

  const handleSkuSearchKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    index: number
  ) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (activeSkuDropdownIndex !== index) {
        setActiveSkuDropdownIndex(index);
        setHighlightedSkuIndex(
          e.key === "ArrowDown" ? 0 : Math.max(filteredSkuInventory.length - 1, 0)
        );
      } else if (filteredSkuInventory.length > 0) {
        setHighlightedSkuIndex((current) =>
          e.key === "ArrowDown"
            ? (current + 1) % filteredSkuInventory.length
            : current <= 0
              ? filteredSkuInventory.length - 1
              : current - 1
        );
      }
    } else if (e.key === "Enter" && activeSkuDropdownIndex === index) {
      e.preventDefault();
      const item =
        (highlightedSkuIndex >= 0 && filteredSkuInventory[highlightedSkuIndex]) ||
        (formData.lines[index]?.sku?.trim() ? filteredSkuInventory[0] : undefined);
      if (item) {
        handleProductSelect(index, item.sku);
        setActiveSkuDropdownIndex(null);
        setHighlightedSkuIndex(-1);
      }
    } else if (e.key === "Escape" && activeSkuDropdownIndex === index) {
      e.preventDefault();
      setActiveSkuDropdownIndex(null);
      setHighlightedSkuIndex(-1);
    }
  };

  // Actualizar línea
  const handleLineChange = (index: number, field: keyof QuoteLine, value: any) => {
    setFormData((prev) => {
      const lines = [...prev.lines];
      const updated = { ...lines[index], [field]: value };
      if (field === "quantity") {
        const q = Number(value) || 0;
        let r = Number(updated.rate) || 0;
        const matchedItem = inventory.find(
          (p) => p.sku && updated.sku && p.sku.toLowerCase() === updated.sku.toLowerCase()
        );
        if (matchedItem && matchedItem.autoTierPricing) {
          r = resolveQuoteAutoPrice(matchedItem, q);
          updated.rate = r;
        }
        updated.amount = Math.round(q * r * 100) / 100;
      } else if (field === "rate") {
        const q = Number(updated.quantity) || 0;
        const r = Number(value) || 0;
        updated.amount = Math.round(q * r * 100) / 100;
      }
      lines[index] = updated;
      return { ...prev, lines };
    });
  };

  const handleAddLine = () => {
    setFormData((prev) => ({
      ...prev,
      lines: [
        ...prev.lines,
        {
          productName: "",
          sku: "",
          description: "",
          quantity: 1,
          rate: 0,
          amount: 0,
        },
      ],
    }));
  };

  const handleRemoveLine = (index: number) => {
    if (formData.lines.length <= 1) return;
    setFormData((prev) => ({
      ...prev,
      lines: prev.lines.filter((_, i) => i !== index),
    }));
  };

  // Guardar Cotización (POST)
  const handleSaveQuote = async (closeModal = true): Promise<boolean> => {
    if (!formData.customerName.trim()) {
      setErrorAlert("Debe ingresar o seleccionar un cliente.");
      return false;
    }
    if (!formData.salesRepId && !formData.salesRepName) {
      setErrorAlert("Debe seleccionar un vendedor para la cotización.");
      return false;
    }
    const hasValidLine = formData.lines.some(
      (l) => l.productName.trim() && l.quantity > 0 && l.rate > 0
    );
    if (!hasValidLine) {
      setErrorAlert("Debe incluir al menos un ítem con descripción, cantidad y precio.");
      return false;
    }

    try {
      const res = await fetch("/api/quotes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formData,
          subtotal: formCalculations.subtotal,
          tax: formCalculations.tax,
          total: formCalculations.total,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setSuccessAlert(`Cotización ${formData.quoteNumber} guardada exitosamente.`);
        if (closeModal) {
          setShowEditorModal(false);
        }
        fetchQuotes();
        return true;
      } else {
        setErrorAlert(data.error || "Error al guardar la cotización.");
        return false;
      }
    } catch (err) {
      console.error(err);
      setErrorAlert("Error de conexión al guardar la cotización.");
      return false;
    }
  };

  const handleSaveAndNewQuote = async () => {
    const saved = await handleSaveQuote(false);
    if (saved) {
      handleOpenCreate();
    }
  };

  // Revisar y enviar cotización (idéntico al de Facturas)
  const handleReviewAndSendQuote = async () => {
    if (!formData.customerName.trim()) {
      setErrorAlert("Debe ingresar o seleccionar un cliente.");
      setActiveEditorTab("Editar");
      return;
    }
    if (!formData.salesRepId && !formData.salesRepName) {
      setErrorAlert("Debe seleccionar un vendedor para la cotización.");
      setActiveEditorTab("Editar");
      return;
    }
    const hasValidLine = formData.lines.some(
      (l) => l.productName.trim() && l.quantity > 0 && l.rate > 0
    );
    if (!hasValidLine) {
      setErrorAlert("Debe incluir al menos un ítem con descripción, cantidad y precio.");
      setActiveEditorTab("Editar");
      return;
    }

    const targetEmail = formData.customerEmail || customers.find((c) => c.name === formData.customerName)?.email || companySettings?.email || "";
    setSendingQuoteEmail(true);
    try {
      // 1. Envío de correo electrónico vía Resend
      try {
        const emailRes = await fetch("/api/send-quote", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            to: targetEmail,
            quoteNumber: formData.quoteNumber,
            customerName: formData.customerName || "Estimado cliente",
            quoteDate: formData.quoteDate,
            validUntil: formData.validUntil,
            paymentTerms: formData.paymentTerms,
            lines: formData.lines,
            currency: formCurrencySymbol,
            currencyCode: formData.currency,
            subtotal: formCalculations.subtotal,
            taxRate: formData.taxRate,
            tax: formCalculations.tax,
            total: formCalculations.total,
            notes: formData.notes,
            termsConditions: formData.termsConditions,
            salesRepName: formData.salesRepName,
          }),
        });
        const emailData = await emailRes.json();
        if (!emailRes.ok) {
          console.warn("Aviso al enviar correo por Resend:", emailData?.error);
        }
      } catch (emailErr) {
        console.warn("Fallo en llamada a /api/send-quote:", emailErr);
      }

      // 2. Guardar cotización con estado "Enviada"
      const res = await fetch("/api/quotes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formData,
          status: "Enviada",
          subtotal: formCalculations.subtotal,
          tax: formCalculations.tax,
          total: formCalculations.total,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setSuccessAlert(`¡Cotización N.º ${formData.quoteNumber} enviada exitosamente a ${targetEmail}!`);
        setShowEditorModal(false);
        fetchQuotes();
      } else {
        setErrorAlert(data.error || "Error al enviar la cotización.");
      }
    } catch (err: any) {
      console.error(err);
      setErrorAlert(`Error al procesar envío: ${err?.message || "Error desconocido"}`);
    } finally {
      setSendingQuoteEmail(false);
    }
  };

  // Cambiar estado rápido
  const handleStatusChange = async (quoteId: string, newStatus: string) => {
    try {
      const res = await fetch("/api/quotes", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: quoteId, status: newStatus }),
      });
      const data = await res.json();
      if (data.success) {
        setSuccessAlert(data.message);
        fetchQuotes();
      } else {
        setErrorAlert(data.error || "No se pudo actualizar el estado.");
      }
    } catch (err) {
      console.error(err);
      setErrorAlert("Error de conexión al actualizar el estado.");
    }
  };

  // Eliminar cotización
  const handleDeleteQuote = async (quote: Quote) => {
    if (quote.status === "Facturada") {
      setErrorAlert("No se puede eliminar una cotización que ya fue facturada.");
      return;
    }
    if (!window.confirm(`¿Seguro que deseas eliminar la cotización ${quote.quoteNumber}?`)) {
      return;
    }

    try {
      const res = await fetch(`/api/quotes/${quote.id}`, { method: "DELETE" });
      const data = await res.json();
      if (data.success) {
        setSuccessAlert(`Cotización ${quote.quoteNumber} eliminada correctamente.`);
        fetchQuotes();
      } else {
        setErrorAlert(data.error || "No se pudo eliminar la cotización.");
      }
    } catch (err) {
      console.error(err);
      setErrorAlert("Error al intentar eliminar la cotización.");
    }
  };

  // CONVERTIR A FACTURA CON CONTABILIZACIÓN AUTOMÁTICA
  const handleExecuteConvertToInvoice = async () => {
    if (!quoteToConvert) return;

    if (!quoteToConvert.salesRepId && !quoteToConvert.salesRepName) {
      setErrorAlert("No se puede facturar una cotización sin vendedor asignado. Por favor edite la cotización y asigne un vendedor antes de facturarla.");
      setShowConvertConfirmModal(false);
      return;
    }

    setConverting(true);
    setErrorAlert(null);

    try {
      const res = await fetch(`/api/quotes/${quoteToConvert.id}/convert-to-invoice`, {
        method: "POST",
      });
      const data = await res.json();

      if (data.success) {
        setShowConvertConfirmModal(false);
        const jEntryMsg = data.journalEntryNumber
          ? ` Asiento contable registrado en el Libro Diario: #${data.journalEntryNumber}.`
          : "";
        setSuccessAlert(
          `¡Éxito! ${data.message}${jEntryMsg} Las cuentas por cobrar y los ingresos se han actualizado en tiempo real.`
        );
        fetchQuotes();
      } else {
        setErrorAlert(data.error || "Error al convertir la cotización a factura.");
      }
    } catch (err) {
      console.error(err);
      setErrorAlert("Error de conexión al procesar la facturación.");
    } finally {
      setConverting(false);
    }
  };

  // Abrir en editor de facturas para revisión previa
  const handleOpenInInvoiceEditor = (quote: Quote) => {
    if (onOpenInvoiceEditor) {
      onOpenInvoiceEditor({
        num: "",
        customer: quote.customerName,
        email: quote.customerEmail,
        date: new Date().toISOString().split("T")[0],
        due: quote.validUntil,
        paymentTerms: quote.paymentTerms,
        currency: quote.currency || effectiveCurrencyCode || "HNL",
        salesRepId: quote.salesRepId || "",
        salesRepName: quote.salesRepName || "",
        total: quote.total,
        status: "Pendiente",
        lines: quote.lines.map((l, i) => ({
          id: `line-cot-${i + 1}`,
          serviceDate: new Date().toISOString().split("T")[0],
          productId: "",
          productName: l.productName,
          sku: l.sku || "",
          description: l.description || "",
          quantity: l.quantity,
          rate: l.rate,
          amount: l.amount,
        })),
      });
    }
  };

  // Convertir cotización en Pedido de Venta (Sales Order)
  const handleConvertToSalesOrder = async (quote: Quote) => {
    try {
      const res = await fetch("/api/sales-orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          quoteId: quote.id,
          quoteNumber: quote.quoteNumber,
          customerPoNumber: "",
          customerId: quote.customerId,
          customerName: quote.customerName,
          customerRtn: quote.customerRtn,
          customerAddress: quote.customerAddress,
          customerEmail: quote.customerEmail,
          customerPhone: quote.customerPhone,
          orderDate: new Date().toISOString().split("T")[0],
          expectedDeliveryDate: quote.validUntil,
          paymentTerms: quote.paymentTerms,
          currency: quote.currency,
          salesRepId: quote.salesRepId,
          salesRepName: quote.salesRepName,
          warehouse: "Bodega Principal Zip Búfalo",
          notes: `Generado a partir de la Cotización ${quote.quoteNumber}. ${quote.notes || ""}`,
          discount: quote.discount,
          subtotal: quote.subtotal,
          taxRate: quote.taxRate,
          tax: quote.tax,
          total: quote.total,
          status: "CONFIRMADO",
          items: quote.lines.map((l) => ({
            productName: l.productName,
            sku: l.sku,
            description: l.description,
            quantityOrdered: l.quantity,
            quantityCommitted: l.quantity,
            rate: l.rate,
            amount: l.amount,
          })),
        }),
      });
      const json = await res.json();
      if (json.success) {
        setSuccessAlert(`¡Pedido de Venta ${json.data?.orderNumber || ""} creado exitosamente para almacén!`);
        fetchQuotes();
        if (onNavigateToSalesOrders) {
          onNavigateToSalesOrders();
        }
      } else {
        setErrorAlert(json.error || "No se pudo crear el pedido de venta.");
      }
    } catch (err: any) {
      console.error("Error al convertir a pedido:", err);
      setErrorAlert("Ocurrió un error al generar el pedido de venta.");
    }
  };

  // Filtrado de tabla
  const filteredQuotes = useMemo(() => {
    return quotes.filter((q) => {
      const matchesSearch =
        searchTerm === "" ||
        q.quoteNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
        q.customerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (q.salesRepName && q.salesRepName.toLowerCase().includes(searchTerm.toLowerCase())) ||
        q.lines.some((l) => l.productName.toLowerCase().includes(searchTerm.toLowerCase()));

      const matchesStatus =
        statusFilter === "ALL" || q.status.toLowerCase() === statusFilter.toLowerCase();

      return matchesSearch && matchesStatus;
    });
  }, [quotes, searchTerm, statusFilter]);

  // Métricas calculadas
  const metrics = useMemo(() => {
    const totalQuoted = quotes.reduce((acc, q) => acc + (q.total || 0), 0);
    const approved = quotes.filter((q) => q.status === "Aprobada" || q.status === "Facturada");
    const totalApproved = approved.reduce((acc, q) => acc + (q.total || 0), 0);
    const facturadas = quotes.filter((q) => q.status === "Facturada");
    const countBorrador = quotes.filter((q) => q.status === "Borrador").length;
    const countEnviada = quotes.filter((q) => q.status === "Enviada").length;

    return {
      totalQuoted,
      totalApproved,
      facturadasCount: facturadas.length,
      pendingCount: countBorrador + countEnviada,
    };
  }, [quotes]);

  // Exportar a CSV
  const handleExportCSV = () => {
    const headers = [
      "Numero",
      "Fecha",
      "Valido_Hasta",
      "Cliente",
      "Vendedor",
      "Subtotal",
      "Descuento",
      "ISV",
      "Total",
      "Moneda",
      "Estado",
      "Factura_Vinculada",
    ];

    const rows = filteredQuotes.map((q) => [
      q.quoteNumber,
      q.quoteDate,
      q.validUntil,
      `"${q.customerName.replace(/"/g, '""')}"`,
      `"${(q.salesRepName || "Sin asignar").replace(/"/g, '""')}"`,
      q.subtotal.toFixed(2),
      q.discount.toFixed(2),
      q.tax.toFixed(2),
      q.total.toFixed(2),
      q.currency,
      q.status,
      q.invoiceNumber || "N/A",
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Cotizaciones_${new Date().toISOString().split("T")[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const downloadQuotePDF = async () => {
    setShowPrintDownloadDropdown(false);
    setIsGeneratingPDF(true);
    try {
      const printableElem = document.getElementById("printable-quote-editor-document");
      if (!printableElem) {
        window.print();
        return;
      }

      const wrapper = document.createElement("div");
      wrapper.style.position = "fixed";
      wrapper.style.left = "-9999px";
      wrapper.style.top = "0";
      wrapper.style.width = "816px";
      wrapper.style.background = "#ffffff";
      wrapper.style.minHeight = "1056px";
      wrapper.style.color = "#000000";
      wrapper.style.zIndex = "-9999";

      const clone = printableElem.cloneNode(true) as HTMLElement;
      clone.classList.remove("hidden");
      clone.classList.remove("print:block");
      clone.classList.remove("print:flex");
      clone.style.display = "flex";
      clone.style.flexDirection = "column";
      clone.style.justifyContent = "space-between";
      clone.style.minHeight = "1056px";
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
        windowWidth: 816,
      });

      document.body.removeChild(wrapper);

      const imgData = canvas.toDataURL("image/jpeg", 0.95);
      const pdf = new jsPDF({
        orientation: "portrait",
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

      const cleanNum = (formData.quoteNumber || "cotizacion").replace(/[^a-zA-Z0-9_-]/g, "_");
      pdf.save(`Cotizacion_${cleanNum}.pdf`);
    } catch (error) {
      console.error("Error al generar PDF de cotización:", error);
      window.print();
    } finally {
      setIsGeneratingPDF(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "Aprobada":
        return (
          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            Aprobada
          </span>
        );
      case "Facturada":
        return (
          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
            Facturada
          </span>
        );
      case "Enviada":
        return (
          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
            Enviada
          </span>
        );
      case "Rechazada":
        return (
          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
            Rechazada
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200">
            Borrador
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Alertas de Notificación */}
      {successAlert && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-start justify-between shadow-xs animate-in fade-in">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <span className="text-sm font-medium">{successAlert}</span>
          </div>
          <button
            onClick={() => setSuccessAlert(null)}
            className="text-emerald-500 hover:text-emerald-800 text-xs font-semibold ml-4"
          >
            ✕
          </button>
        </div>
      )}

      {errorAlert && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 flex items-start justify-between shadow-xs animate-in fade-in">
          <div className="flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
            <span className="text-sm font-medium">{errorAlert}</span>
          </div>
          <button
            onClick={() => setErrorAlert(null)}
            className="text-rose-500 hover:text-rose-800 text-xs font-semibold ml-4"
          >
            ✕
          </button>
        </div>
      )}

      {/* ================= SCREEN HEADER ================= */}
      <div className="print:hidden flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="text-xs font-semibold text-slate-600 hover:text-slate-900 transition flex items-center gap-1.5 cursor-pointer w-fit"
          >
            <ChevronLeft className="w-4 h-4 text-slate-500" />
            <span>Regresar a Dashboard</span>
          </button>
          <span className="text-slate-300">/</span>
          <span className="text-xs font-semibold text-slate-500">Ventas</span>
          <span className="text-slate-300">/</span>
          <span className="text-xs font-bold text-slate-900">Historial de Cotizaciones</span>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={fetchQuotes}
            disabled={refreshing}
            className="px-3 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition flex items-center gap-1.5 shadow-2xs cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-slate-500 ${refreshing ? "animate-spin" : ""}`} />
            <span>Actualizar</span>
          </button>

          <button
            type="button"
            onClick={handleExportCSV}
            className="px-3 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition flex items-center gap-1.5 shadow-2xs cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span>Exportar CSV</span>
          </button>

          <button
            type="button"
            onClick={handleOpenCreate}
            className="px-4 py-2 rounded-xl bg-[#1b426e] hover:bg-[#143355] text-white text-xs font-bold transition flex items-center gap-1.5 shadow-md shadow-[#1b426e]/20 cursor-pointer"
          >
            <span className="text-sm leading-none">+</span>
            <span>Crear cotización</span>
          </button>
        </div>
      </div>

      {/* Tarjetas de Métricas (KPIs) */}
      {/* Tarjetas de Métricas (KPIs) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {loading ? (
          <>
            <CardSkeleton />
            <CardSkeleton />
            <CardSkeleton />
            <CardSkeleton />
          </>
        ) : (
          <>
            {/* Total Cotizado */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">Total Cotizado</span>
                <div className="w-8 h-8 rounded-xl bg-orange-50 text-[#1b426e] flex items-center justify-center font-bold text-xs">
                  {effectiveCurrencySymbol === "$" ? <DollarSign className="w-4 h-4" /> : effectiveCurrencySymbol}
                </div>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-black text-slate-900 tracking-tight">
                  {effectiveCurrencySymbol}{metrics.totalQuoted.toLocaleString("es-HN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                {quotes.length} cotizaciones generadas
              </p>
              <div className="absolute bottom-0 left-0 right-0 h-1 bg-[#1b426e]" />
            </div>

            {/* Total Aprobado */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">Monto Aprobado</span>
                <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-black text-slate-900 tracking-tight">
                  {effectiveCurrencySymbol}{metrics.totalApproved.toLocaleString("es-HN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                Listas o procesadas para despacho
              </p>
              <div className="absolute bottom-0 left-0 right-0 h-1 bg-emerald-500" />
            </div>

            {/* Facturadas / Conectadas a Libros */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">Convertidas a Factura</span>
                <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                  <BookOpen className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-black text-slate-900 tracking-tight">
                  {metrics.facturadasCount}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1 flex items-center gap-1">
                <Check className="w-3 h-3 text-blue-500" />
                Contabilizadas en Libro Diario
              </p>
              <div className="absolute bottom-0 left-0 right-0 h-1 bg-blue-500" />
            </div>

            {/* En Proceso / Borrador */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs relative overflow-hidden">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">En Seguimiento</span>
                <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                  <Clock className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-black text-slate-900 tracking-tight">
                  {metrics.pendingCount}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1">
                Borrador o enviadas a cliente
              </p>
              <div className="absolute bottom-0 left-0 right-0 h-1 bg-amber-500" />
            </div>
          </>
        )}
      </div>

      {/* Barra de Búsqueda y Filtros */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Buscar por N.º, cliente o producto..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-[#1b426e]/30 focus:border-[#1b426e] transition"
          />
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto overflow-x-auto pb-1 md:pb-0">
          {[
            { id: "ALL", label: "Todas" },
            { id: "Borrador", label: "Borrador" },
            { id: "Enviada", label: "Enviadas" },
            { id: "Aprobada", label: "Aprobadas" },
            { id: "Facturada", label: "Facturadas" },
            { id: "Rechazada", label: "Rechazadas" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                statusFilter === tab.id
                  ? "bg-[#fff7ed] text-[#1b426e] font-semibold border border-[#ffedd5]"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tabla Principal de Cotizaciones */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600 border-collapse">
            <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-semibold">
              <tr>
                <th className="py-3.5 px-4">N.º Cotización</th>
                <th className="py-3.5 px-4">Fecha</th>
                <th className="py-3.5 px-4">Cliente</th>
                <th className="py-3.5 px-4">Correo</th>
                <th className="py-3.5 px-4">Vendedor</th>
                <th className="py-3.5 px-4 text-right">Total</th>
                <th className="py-3.5 px-4 text-center">Factura</th>
                <th className="py-3.5 px-4 text-center">Estado Comercial</th>
                <th className="py-3.5 px-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <TableRowsSkeleton rows={6} cols={9} />
              ) : filteredQuotes.length === 0 ? (
                <tr>
                  <td colSpan={9} className="text-center py-12 text-slate-400">
                    No se encontraron cotizaciones con los criterios seleccionados.
                  </td>
                </tr>
              ) : (
                filteredQuotes.map((quote) => {
                  const isExpired =
                    new Date(quote.validUntil) < new Date() &&
                    quote.status !== "Facturada" &&
                    quote.status !== "Aprobada";

                  return (
                    <tr
                      key={quote.id}
                      className="hover:bg-slate-50/60 transition group"
                    >
                      {/* N.º Cotización */}
                      <td className="py-3.5 px-4 font-semibold text-slate-900">
                        {quote.quoteNumber}
                      </td>

                      {/* Fecha */}
                      <td className="py-3.5 px-4 text-slate-800 whitespace-nowrap">
                        {quote.quoteDate}
                      </td>

                      {/* Cliente */}
                      <td className="py-3.5 px-4 font-medium text-slate-900">
                        {quote.customerName}
                      </td>

                      {/* Correo */}
                      <td className="py-3.5 px-4 text-slate-600 truncate max-w-[200px]" title={quote.customerEmail || ""}>
                        {quote.customerEmail || <span className="text-slate-400">—</span>}
                      </td>

                      {/* Vendedor */}
                      <td className="py-3.5 px-4 text-slate-600">
                        {quote.salesRepName || "Sin asignar"}
                      </td>

                      {/* Total */}
                      <td className="py-3.5 px-4 text-right font-bold text-slate-900">
                        {getCurrencySymbol(quote.currency)}{" "}
                        {quote.total.toLocaleString("es-HN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>

                      {/* Factura */}
                      <td className="py-3.5 px-4 text-center font-medium">
                        {quote.invoiceNumber ? (
                          <span className="text-slate-800 text-xs">
                            #{quote.invoiceNumber}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>

                      {/* Estado Comercial */}
                      <td className="py-3.5 px-4 text-center">
                        {getStatusBadge(quote.status)}
                      </td>

                      {/* Acciones */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* Botón de Pedido de Venta (Sales Order) */}
                          {quote.status !== "Facturada" && (
                            <button
                              onClick={() => handleConvertToSalesOrder(quote)}
                              className="p-1.5 rounded-lg text-[#1b426e] bg-orange-50 hover:bg-orange-100 border border-orange-200 transition cursor-pointer inline-flex items-center justify-center"
                              title="Convertir esta cotización en un Pedido de Venta para Almacén"
                              aria-label="Convertir a Pedido de Venta"
                            >
                              <PackageCheck className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {/* Botón de Conversión a Factura */}
                          {quote.status !== "Facturada" ? (
                            <button
                              onClick={() => {
                                setQuoteToConvert(quote);
                                setShowConvertConfirmModal(true);
                              }}
                              className="p-1.5 rounded-lg text-white bg-emerald-600 hover:bg-emerald-700 transition cursor-pointer inline-flex items-center justify-center"
                              title="Convertir a Factura y contabilizar en Libros"
                              aria-label="Facturar cotización"
                            >
                              <FileText className="w-3.5 h-3.5" />
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                if (onNavigateToInvoices) onNavigateToInvoices();
                              }}
                              className="p-1.5 text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded-lg transition cursor-pointer"
                              title="Ver en facturas"
                              aria-label="Ver en facturas"
                            >
                              <ExternalLink className="w-4 h-4" />
                            </button>
                          )}

                          {/* Ver / Imprimir */}
                          <button
                            onClick={() => {
                              setActivePrintQuote(quote);
                              setShowPrintModal(true);
                            }}
                            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition cursor-pointer"
                            title="Vista previa e impresión"
                          >
                            <Printer className="w-4 h-4" />
                          </button>

                          {/* Editar */}
                          {quote.status !== "Facturada" && (
                            <button
                              onClick={() => handleOpenEdit(quote)}
                              className="p-1.5 rounded-lg bg-slate-100 hover:bg-[#fff7ed] hover:text-[#1b426e] text-slate-700 cursor-pointer transition border border-slate-200"
                              title="Editar cotización"
                              aria-label="Editar cotización"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {/* Eliminar */}
                          {quote.status !== "Facturada" && (
                            <button
                              onClick={() => handleDeleteQuote(quote)}
                              className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                              title="Eliminar cotización"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ================= PÁGINA COMPLETA: CREAR / EDITAR COTIZACIÓN ================= */}
      {showEditorModal && (
        <div className="fixed inset-0 z-40 flex flex-col bg-slate-100 text-slate-800 animate-in fade-in duration-150 overflow-hidden print:static print:inset-auto print:bg-white print:overflow-visible print:block print:p-0">
          {/* TOP HEADER BAR */}
          <header className="bg-white border-b border-slate-200 px-6 py-3 flex items-center justify-between sticky top-0 z-30 shadow-2xs print:hidden">
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setShowEditorModal(false)}
                className="text-xs font-semibold text-slate-600 hover:text-slate-900 transition flex items-center gap-1.5 cursor-pointer w-fit"
              >
                <svg className="w-4 h-4 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
                </svg>
                <span>Regresar</span>
              </button>

              <h1 className="text-base font-bold text-slate-900 flex items-center gap-2 border-l border-slate-200 pl-4">
                <span>{formData.id ? `Editar Cotización ${formData.quoteNumber}` : `Cotización ${formData.quoteNumber}`}</span>
              </h1>

              {/* Sub-tabs: Editar vs Vista de correo electrónico vs Vista de PDF */}
              <div className="flex items-center gap-1 border-l border-slate-200 pl-6">
                {(["Editar", "Vista de correo electrónico", "Vista de PDF"] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setActiveEditorTab(tab)}
                    className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition cursor-pointer ${
                      activeEditorTab === tab
                        ? "bg-[#fff7ed] text-[#1b426e] border border-[#1b426e]/30"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setShowEditorModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                title="Cerrar editor"
              >
                ✕
              </button>
            </div>
          </header>

          {/* MAIN CONTENT WORKSPACE */}
          <div className="flex-1 flex overflow-hidden print:hidden">
            <div className="flex-1 overflow-y-auto p-6 lg:p-8 space-y-6">

              {/* PESTAÑA: EDITAR */}
              {activeEditorTab === "Editar" && (
                <div className="bg-white border border-slate-200 rounded-2xl p-8 shadow-xs max-w-5xl mx-auto space-y-8">
                  {/* Fila Superior: Membrete corporativo y Correlativo */}
                  <div className="flex flex-col sm:flex-row justify-between items-start gap-6 border-b border-slate-100 pb-6">
                    <div>
                      <div>
                        <h2 className="text-lg font-black text-slate-900 tracking-tight">
                          {compName}
                        </h2>
                        {compRtn && (
                          <p className="text-xs text-slate-500">
                            {compRtn}
                          </p>
                        )}
                      </div>
                      {(compAddress || compContact) && (
                        <p className="text-xs text-slate-500 mt-2">
                          {[compAddress, compContact].filter(Boolean).join(" • ")}
                        </p>
                      )}
                    </div>

                    <div className="text-right sm:w-72 space-y-2">
                      <div className="inline-block px-3 py-1 bg-[#fff7ed] border border-[#ffedd5] text-[#1b426e] font-bold text-xs rounded-lg uppercase tracking-wider">
                        Cotización Comercial
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                          N.º Cotización
                        </label>
                        <input
                          type="text"
                          required
                          value={formData.quoteNumber}
                          onChange={(e) => setFormData({ ...formData, quoteNumber: e.target.value })}
                          className="w-full px-3 py-1.5 text-right font-mono font-bold text-sm bg-slate-50 border border-slate-200 rounded-xl focus:border-[#1b426e]"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Datos del Cliente y Condiciones Comerciales */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-slate-50/70 p-5 rounded-2xl border border-slate-200/70 text-xs">
                    {/* Columna Izquierda: Cliente */}
                    <div className="space-y-3">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                        Información del Cliente
                      </span>

                      <div>
                        <label htmlFor="quote-customer-search" className="block text-[11px] font-semibold text-slate-700 mb-1">
                          Seleccionar Cliente
                        </label>
                        <div className="relative" ref={customerDropdownRef}>
                          <div className="relative flex items-center">
                            <Search className="absolute left-3 h-4 w-4 text-slate-400 pointer-events-none" />
                            <input
                              id="quote-customer-search"
                              type="text"
                              role="combobox"
                              aria-autocomplete="list"
                              aria-expanded={isCustomerDropdownOpen}
                              aria-controls="quote-customer-options"
                              aria-activedescendant={
                                highlightedCustomerIndex >= 0
                                  ? `quote-customer-option-${highlightedCustomerIndex}`
                                  : undefined
                              }
                              value={customerSearchInput}
                              onChange={(e) => {
                                setCustomerSearchInput(e.target.value);
                                setIsCustomerDropdownOpen(true);
                                setHighlightedCustomerIndex(-1);
                              }}
                              onFocus={() => setIsCustomerDropdownOpen(true)}
                              onKeyDown={handleCustomerSearchKeyDown}
                              placeholder="Buscar cliente por nombre, RTN, correo o teléfono..."
                              autoComplete="off"
                              className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#1b426e]/30 focus:border-[#1b426e]"
                            />
                          </div>

                          {isCustomerDropdownOpen && (
                            <div
                              id="quote-customer-options"
                              role="listbox"
                              className="absolute z-50 left-0 right-0 top-full mt-1 max-h-60 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-xl"
                            >
                              {filteredCustomers.length > 0 ? (
                                filteredCustomers.map((customer, index) => (
                                  <button
                                    key={customer.id}
                                    id={`quote-customer-option-${index}`}
                                    type="button"
                                    role="option"
                                    aria-selected={formData.customerId === customer.id}
                                    onMouseEnter={() => setHighlightedCustomerIndex(index)}
                                    onClick={() => handleCustomerSelect(customer.id)}
                                    className={`w-full rounded-lg px-3 py-2 text-left text-xs transition ${
                                      formData.customerId === customer.id
                                        ? "bg-blue-50 text-[#1b426e] font-semibold"
                                        : highlightedCustomerIndex === index
                                          ? "bg-slate-100 text-slate-900"
                                          : "text-slate-700 hover:bg-slate-50"
                                    }`}
                                  >
                                    <span className="block truncate font-semibold">{customer.name}</span>
                                    {(customer.rtn || customer.email || customer.phone) && (
                                      <span className="mt-0.5 block truncate text-[10px] text-slate-500">
                                        {[customer.rtn, customer.email, customer.phone]
                                          .filter(Boolean)
                                          .join(" · ")}
                                      </span>
                                    )}
                                  </button>
                                ))
                              ) : (
                                <p className="px-3 py-2 text-xs text-slate-500">
                                  No se encontraron clientes.
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          Nombre o Razón Social *
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="Nombre completo del cliente..."
                          value={formData.customerName}
                          onChange={(e) => setFormData({ ...formData, customerName: e.target.value })}
                          className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl font-bold text-slate-900 focus:border-[#1b426e]"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                            RTN / ID Fiscal
                          </label>
                          <input
                            type="text"
                            placeholder="0501..."
                            value={formData.customerRtn}
                            onChange={(e) => setFormData({ ...formData, customerRtn: e.target.value })}
                            className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl focus:border-[#1b426e]"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                            Teléfono
                          </label>
                          <input
                            type="text"
                            placeholder="+504..."
                            value={formData.customerPhone}
                            onChange={(e) => setFormData({ ...formData, customerPhone: e.target.value })}
                            className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl focus:border-[#1b426e]"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                            Correo Electrónico
                          </label>
                          <input
                            type="email"
                            placeholder="correo@empresa.hn"
                            value={formData.customerEmail}
                            onChange={(e) => setFormData({ ...formData, customerEmail: e.target.value })}
                            className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl focus:border-[#1b426e]"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                            Dirección Fiscal
                          </label>
                          <input
                            type="text"
                            placeholder="Ciudad, parque industrial..."
                            value={formData.customerAddress}
                            onChange={(e) => setFormData({ ...formData, customerAddress: e.target.value })}
                            className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl focus:border-[#1b426e]"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Columna Derecha: Condiciones */}
                    <div className="space-y-3">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                        Términos & Fechas
                      </span>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                            Fecha de Emisión
                          </label>
                          <input
                            type="date"
                            required
                            value={formData.quoteDate}
                            onChange={(e) => setFormData({ ...formData, quoteDate: e.target.value })}
                            className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl focus:border-[#1b426e]"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                            Válida Hasta
                          </label>
                          <input
                            type="date"
                            required
                            value={formData.validUntil}
                            onChange={(e) => setFormData({ ...formData, validUntil: e.target.value })}
                            className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl focus:border-[#1b426e]"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                            Términos de Pago
                          </label>
                          <select
                            value={formData.paymentTerms}
                            onChange={(e) => setFormData({ ...formData, paymentTerms: e.target.value })}
                            className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl focus:border-[#1b426e]"
                          >
                            <option value="Contado">Contado</option>
                            <option value="Neto 15 días">Neto 15 días</option>
                            <option value="Neto 30 días">Neto 30 días</option>
                            <option value="Neto 45 días">Neto 45 días</option>
                            <option value="Neto 60 días">Neto 60 días</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                            Moneda
                          </label>
                          <select
                            value={formData.currency}
                            onChange={(e) => setFormData({ ...formData, currency: e.target.value })}
                            className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl focus:border-[#1b426e]"
                          >
                            <option value="HNL">HNL (L - Lempira Hondureño)</option>
                            <option value="USD">USD ($ - Dólar Estadounidense)</option>
                            <option value="EUR">EUR (€ - Euro)</option>
                            {effectiveCurrencyCode && !["HNL", "USD", "EUR"].includes(effectiveCurrencyCode) && (
                              <option value={effectiveCurrencyCode}>{effectiveCurrencyCode} ({effectiveCurrencySymbol})</option>
                            )}
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                            Vendedor Asignado <span className="text-red-500 font-bold">*</span>
                          </label>
                          <select
                            value={formData.salesRepId}
                            onChange={(e) => {
                              const rep = salesReps.find((r) => r.id === e.target.value);
                              setFormData({
                                ...formData,
                                salesRepId: e.target.value,
                                salesRepName: rep ? rep.name : "",
                              });
                            }}
                            className={`w-full px-3 py-2 text-xs bg-white border rounded-xl focus:border-[#1b426e] ${
                              !formData.salesRepId ? "border-amber-400 bg-amber-50/20" : "border-slate-300"
                            }`}
                          >
                            <option value="">-- Seleccionar Vendedor (Obligatorio) --</option>
                            {salesReps.map((r) => (
                              <option key={r.id} value={r.id}>
                                {r.name}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                            Estado Comercial
                          </label>
                          <select
                            value={formData.status}
                            onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                            className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl focus:border-[#1b426e]"
                          >
                            <option value="Borrador">Borrador</option>
                            <option value="Enviada">Enviada al Cliente</option>
                            <option value="Aprobada">Aprobada</option>
                            <option value="Rechazada">Rechazada</option>
                          </select>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Tabla de Productos / Servicios */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-slate-900">
                        Producto o servicio
                      </h3>
                      <span className="text-[11px] text-slate-500">
                        Búsqueda ágil por código o SKU de inventario
                      </span>
                    </div>

                    <div className="overflow-x-auto border border-slate-200 rounded-2xl shadow-2xs">
                      <table className="w-full min-w-[800px] table-fixed text-left text-xs text-slate-700">
                        <thead className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200">
                          <tr>
                            <th className="px-2 py-2 w-[4%] text-center">#</th>
                            <th className="px-2 py-2 w-[19%]">Buscar por SKU / Código</th>
                            <th className="px-2 py-2 w-[19%]">Producto / Descripción</th>
                            <th className="px-2 py-2 w-[19%]">Especificaciones</th>
                            <th className="px-2 py-2 w-[8%] text-right">Cant.</th>
                            <th className="px-2 py-2 w-[12%] text-right">Precio Unit. ({formCurrencySymbol})</th>
                            <th className="px-2 py-2 w-[12%] text-right">Importe ({formCurrencySymbol})</th>
                            <th className="px-2 py-2 w-[7%] text-center"></th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 bg-white">
                          {formData.lines.map((line, idx) => (
                            <tr key={idx} className="hover:bg-slate-50/60 transition">
                              <td className="px-2 py-2 text-center text-slate-400 font-mono text-[11px]">{idx + 1}</td>

                              {/* Búsqueda prioritaria por SKU */}
                              <td className="px-2 py-2">
                                <div className="relative" data-quote-sku-autocomplete>
                                  <input
                                    type="text"
                                    role="combobox"
                                    aria-autocomplete="list"
                                    aria-expanded={activeSkuDropdownIndex === idx}
                                    aria-controls={`quote-sku-options-${idx}`}
                                    aria-activedescendant={
                                      activeSkuDropdownIndex === idx && highlightedSkuIndex >= 0
                                        ? `quote-sku-option-${idx}-${highlightedSkuIndex}`
                                        : undefined
                                    }
                                    placeholder="Buscar por SKU o producto..."
                                    required
                                    value={line.sku || ""}
                                    onChange={(e) => {
                                      handleSkuChange(idx, e.target.value);
                                      setActiveSkuDropdownIndex(idx);
                                      setHighlightedSkuIndex(-1);
                                    }}
                                    onFocus={() => {
                                      setActiveSkuDropdownIndex(idx);
                                      setHighlightedSkuIndex(-1);
                                    }}
                                    onKeyDown={(e) => handleSkuSearchKeyDown(e, idx)}
                                    autoComplete="off"
                                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 font-mono font-semibold text-[#1b426e] focus:outline-none focus:border-[#1b426e] focus:ring-2 focus:ring-[#1b426e]/15 bg-white"
                                  />
                                  {activeSkuDropdownIndex === idx && (
                                    <div
                                      id={`quote-sku-options-${idx}`}
                                      role="listbox"
                                      className="absolute z-50 left-0 right-0 top-full mt-1 max-h-60 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-xl"
                                    >
                                      {filteredSkuInventory.length > 0 ? (
                                        filteredSkuInventory.map((item, itemIndex) => (
                                          <button
                                            key={item.id}
                                            id={`quote-sku-option-${idx}-${itemIndex}`}
                                            type="button"
                                            role="option"
                                            aria-selected={line.sku === item.sku}
                                            onMouseEnter={() => setHighlightedSkuIndex(itemIndex)}
                                            onClick={() => {
                                              handleProductSelect(idx, item.sku);
                                              setActiveSkuDropdownIndex(null);
                                              setHighlightedSkuIndex(-1);
                                            }}
                                            className={`w-full rounded-lg px-2.5 py-2 text-left transition ${
                                              line.sku === item.sku
                                                ? "bg-blue-50 text-[#1b426e]"
                                                : highlightedSkuIndex === itemIndex
                                                  ? "bg-slate-100 text-slate-900"
                                                  : "text-slate-700 hover:bg-slate-50"
                                            }`}
                                          >
                                            <span className="block truncate font-mono text-[11px] font-bold">
                                              {item.sku}
                                            </span>
                                            <span className="block truncate text-[10px] text-slate-500">
                                              {item.description} · {formCurrencySymbol} {item.price}
                                              {item.price2 ? ` · P2: ${item.price2}` : ""}
                                              {item.price3 ? ` · P3: ${item.price3}` : ""}
                                            </span>
                                          </button>
                                        ))
                                      ) : (
                                        <p className="px-3 py-2 text-[11px] text-slate-500">
                                          No se encontraron productos.
                                        </p>
                                      )}
                                    </div>
                                  )}
                                </div>
                              </td>

                              {/* Producto / Nombre */}
                              <td className="px-2 py-2">
                                <input
                                  type="text"
                                  placeholder="Nombre del producto o servicio..."
                                  required
                                  value={line.productName}
                                  onChange={(e) => handleLineChange(idx, "productName", e.target.value)}
                                  className="w-full px-2.5 py-1 text-xs rounded-lg border border-slate-200 font-semibold text-slate-900 focus:border-[#1b426e]"
                                />
                              </td>

                              {/* Especificaciones */}
                              <td className="px-2 py-2">
                                <input
                                  type="text"
                                  placeholder="Especificaciones (tintas, acabado)..."
                                  value={line.description || ""}
                                  onChange={(e) => handleLineChange(idx, "description", e.target.value)}
                                  className="w-full px-2.5 py-1 text-xs rounded-lg border border-slate-200 focus:border-[#1b426e]"
                                />
                              </td>

                              {/* Cantidad */}
                              <td className="px-2 py-2 text-right">
                                <input
                                  type="number"
                                  min="1"
                                  step="any"
                                  value={line.quantity}
                                  onChange={(e) => handleLineChange(idx, "quantity", e.target.value)}
                                  className="w-14 px-1.5 py-1 text-xs rounded-lg border border-slate-200 text-right font-mono focus:border-[#1b426e]"
                                />
                              </td>

                              {/* Precio Unitario */}
                              <td className="px-2 py-2 text-right">
                                {(() => {
                                  const prod = inventory.find((p) => p.sku && p.sku.toLowerCase() === (line.sku || "").toLowerCase());
                                  if (prod) {
                                    const p1 = Number(prod.price || 0);
                                    const p2 = prod.price2 != null && prod.price2 > 0 ? Number(prod.price2) : null;
                                    const p3 = prod.price3 != null && prod.price3 > 0 ? Number(prod.price3) : null;
                                    const p4 = prod.price4 != null && prod.price4 > 0 ? Number(prod.price4) : null;
                                    const currentRate = Number(line.rate || 0);

                                    let selectedVal = "custom";
                                    if (currentRate === p1) selectedVal = "P1";
                                    else if (p2 !== null && currentRate === p2) selectedVal = "P2";
                                    else if (p3 !== null && currentRate === p3) selectedVal = "P3";
                                    else if (p4 !== null && currentRate === p4) selectedVal = "P4";

                                    return (
                                      <select
                                        value={selectedVal}
                                        onChange={(e) => {
                                          const val = e.target.value;
                                          if (val === "P1") handleLineChange(idx, "rate", p1);
                                          else if (val === "P2" && p2 !== null) handleLineChange(idx, "rate", p2);
                                          else if (val === "P3" && p3 !== null) handleLineChange(idx, "rate", p3);
                                          else if (val === "P4" && p4 !== null) handleLineChange(idx, "rate", p4);
                                        }}
                                        className="w-full min-w-[130px] max-w-[160px] px-2 py-1 text-xs rounded-lg border border-slate-200 bg-white font-semibold text-slate-800 focus:outline-none focus:border-[#1b426e] cursor-pointer shadow-2xs"
                                      >
                                        <option value="P1">
                                          P1: {formCurrencySymbol} {p1.toLocaleString("es-HN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                        </option>
                                        {p2 !== null ? (
                                          <option value="P2">
                                            P2: {formCurrencySymbol} {p2.toLocaleString("es-HN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                          </option>
                                        ) : (
                                          <option value="P2" disabled>
                                            P2 (No asignado)
                                          </option>
                                        )}
                                        {p3 !== null ? (
                                          <option value="P3">
                                            P3: {formCurrencySymbol} {p3.toLocaleString("es-HN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                          </option>
                                        ) : (
                                          <option value="P3" disabled>
                                            P3 (No asignado)
                                          </option>
                                        )}
                                        {p4 !== null ? (
                                          <option value="P4">
                                            P4: {formCurrencySymbol} {p4.toLocaleString("es-HN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                          </option>
                                        ) : (
                                          <option value="P4" disabled>
                                            P4 (No asignado)
                                          </option>
                                        )}
                                        {selectedVal === "custom" && (
                                          <option value="custom">
                                            Personalizado: {formCurrencySymbol} {currentRate.toLocaleString("es-HN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                          </option>
                                        )}
                                      </select>
                                    );
                                  }

                                  return (
                                    <input
                                      type="number"
                                      min="0"
                                      step="0.01"
                                      value={line.rate}
                                      onChange={(e) => handleLineChange(idx, "rate", e.target.value)}
                                      className="w-20 px-1.5 py-1 text-xs rounded-lg border border-slate-200 text-right font-mono focus:border-[#1b426e]"
                                      placeholder="0.00"
                                    />
                                  );
                                })()}
                              </td>

                              {/* Importe */}
                              <td className="px-2 py-2 text-right font-bold text-slate-900 font-mono">
                                {line.amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </td>

                              <td className="px-2 py-2 text-center">
                                <button
                                  type="button"
                                  onClick={() => handleRemoveLine(idx)}
                                  disabled={formData.lines.length <= 1}
                                  className="text-slate-400 hover:text-red-600 text-xs font-bold p-1 cursor-pointer disabled:opacity-20"
                                  title="Eliminar línea"
                                >
                                  ✕
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="flex items-center gap-3 pt-1">
                      <button
                        type="button"
                        onClick={handleAddLine}
                        className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition cursor-pointer flex items-center gap-1.5 border border-slate-300/80"
                      >
                        <span>+ Agregar producto o servicio</span>
                      </button>
                    </div>
                  </div>

                  {/* Sección Inferior: Notas y Desglose de Totales */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-4 border-t border-slate-100">
                    <div className="space-y-4 text-xs">
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">
                          Condiciones Comerciales & Validez
                        </label>
                        <textarea
                          rows={3}
                          value={formData.termsConditions || ""}
                          onChange={(e) => setFormData({ ...formData, termsConditions: e.target.value })}
                          className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 focus:border-[#1b426e]"
                        />
                      </div>

                      <div>
                        <label className="block font-bold text-slate-700 mb-1">
                          Nota para el cliente
                        </label>
                        <textarea
                          rows={2}
                          value={formData.notes || ""}
                          onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                          className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 focus:border-[#1b426e]"
                        />
                      </div>

                      {/* Tarjeta de Impacto Contable Proyectado */}
                      <div className="p-4 bg-blue-50/70 border border-blue-200/80 rounded-2xl text-blue-900 space-y-2">
                        <div className="flex items-center gap-2 font-semibold text-xs text-blue-800">
                          <BookOpen className="w-4 h-4 text-blue-600" />
                          <span>Partida Doble Automática en Libros (al Facturar)</span>
                        </div>
                        <p className="text-[11px] text-blue-700">
                          Al convertir esta cotización en factura, el sistema generará de forma automática el asiento en el Libro Diario:
                        </p>
                        <div className="space-y-1 font-mono text-[11px] bg-white p-2.5 rounded-xl border border-blue-100">
                          <div className="flex justify-between text-slate-700">
                            <span>[Débito] 1200 - CxC Clientes</span>
                            <span className="font-semibold text-emerald-700">+{formCurrencySymbol}{formCalculations.total.toFixed(2)}</span>
                          </div>
                          <div className="flex justify-between text-slate-700">
                            <span>[Crédito] 4000 - Ingresos Ventas</span>
                            <span className="font-semibold text-slate-900">-{formCurrencySymbol}{formCalculations.taxableBase.toFixed(2)}</span>
                          </div>
                          <div className="flex justify-between text-slate-700">
                            <span>[Crédito] 2150 - Débito Fiscal ISV</span>
                            <span className="font-semibold text-slate-900">-{formCurrencySymbol}{formCalculations.tax.toFixed(2)}</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Desglose de Totales */}
                    <div className="space-y-4">
                      <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 text-xs space-y-3">
                        <div className="flex justify-between items-center text-slate-600">
                          <span className="font-bold text-slate-700 uppercase tracking-wider text-[11px]">Subtotal:</span>
                          <span className="font-mono font-bold text-slate-900 text-sm">
                            {formCurrencySymbol} {formCalculations.subtotal.toFixed(2)}
                          </span>
                        </div>

                        <div className="flex justify-between items-center text-slate-600">
                          <span className="font-semibold text-slate-500 uppercase text-[10px] tracking-wider">
                            Descuento Comercial ({formCurrencySymbol}):
                          </span>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={formData.discount}
                            onChange={(e) => setFormData({ ...formData, discount: Number(e.target.value) })}
                            className="w-24 px-2 py-1 text-right text-xs bg-white border border-slate-300 rounded-lg focus:border-[#1b426e]"
                          />
                        </div>

                        <div className="flex justify-between items-center text-slate-600">
                          <span className="font-semibold text-slate-500 uppercase text-[10px] tracking-wider">
                            Tasa de Impuesto (I.S.V.):
                          </span>
                          <select
                            value={formData.taxRate}
                            onChange={(e) => setFormData({ ...formData, taxRate: Number(e.target.value) })}
                            className="w-24 px-2 py-1 text-xs bg-white border border-slate-300 rounded-lg"
                          >
                            <option value={15}>15% (SAR)</option>
                            <option value={18}>18% (Especial)</option>
                            <option value={0}>0% (Exento)</option>
                          </select>
                        </div>

                        <div className="flex justify-between items-center text-slate-600">
                          <span className="font-semibold text-slate-500 uppercase text-[10px] tracking-wider">
                            Total I.S.V. ({formData.taxRate}%):
                          </span>
                          <span className="font-mono font-medium text-slate-800">
                            {formCurrencySymbol} {formCalculations.tax.toFixed(2)}
                          </span>
                        </div>

                        <div className="border-t border-slate-300 pt-3">
                          <div className="flex justify-between items-center py-2 px-3 bg-slate-200 border border-slate-300 text-slate-900 rounded-xl shadow-xs">
                            <span className="font-black text-xs uppercase tracking-wider text-slate-700">Total Cotización:</span>
                            <span className="font-mono font-black text-xl text-[#1b426e]">
                              {formCurrencySymbol} {formCalculations.total.toFixed(2)} <span className="text-xs font-normal text-slate-600">{formData.currency}</span>
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* PESTAÑA: VISTA DE CORREO ELECTRÓNICO */}
              {activeEditorTab === "Vista de correo electrónico" && (
                <div className="bg-white border border-slate-200 rounded-2xl p-8 shadow-xs max-w-3xl mx-auto space-y-6 animate-in fade-in duration-150">
                  <div className="border-b border-slate-200 pb-4">
                    <h3 className="font-bold text-base text-slate-900">Vista previa del correo electrónico para el cliente</h3>
                    <p className="text-xs text-slate-500">Así es como el cliente visualizará el correo de la cotización comercial.</p>
                  </div>

                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs space-y-2 text-slate-700">
                    <p><strong>De:</strong> {companySettings?.email || ""}</p>
                    <p><strong>Para:</strong> {formData.customerEmail || customers.find((c) => c.name === formData.customerName)?.email || "cliente@empresa.hn"}</p>
                    <p><strong>Asunto:</strong> Cotización Comercial {formData.quoteNumber} de {compName}</p>
                  </div>

                  <div className="p-6 border border-slate-200 rounded-2xl space-y-4 bg-white text-xs text-slate-700 leading-relaxed">
                    <p className="font-semibold text-slate-900">Estimado(a) {formData.customerName || "Cliente"},</p>
                    <p>
                      Es un placer saludarle de parte de <strong>{compName}</strong> Adjunto encontrará la cotización formal <strong>{formData.quoteNumber}</strong> con la propuesta y detalle de precios para su requerimiento.
                    </p>

                    <div className="my-4 p-4 rounded-xl bg-[#fff7ed] border border-[#1b426e]/30 flex justify-between items-center">
                      <div>
                        <span className="text-xs font-bold text-[#1b426e] block uppercase tracking-wider">Monto Total Cotizado</span>
                        <span className="text-2xl font-black text-slate-900">
                          {formCurrencySymbol} {formCalculations.total.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {formData.currency}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-xs font-semibold text-slate-600 block">Válida hasta:</span>
                        <span className="text-xs font-bold text-slate-900">{formData.validUntil || "30 días posteriores a emisión"}</span>
                      </div>
                    </div>

                    {formData.notes && (
                      <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                        <p className="font-semibold text-slate-700 mb-1">Nota adicional:</p>
                        <p className="text-slate-600 italic">{formData.notes}</p>
                      </div>
                    )}

                    <p>
                      Para aprobar esta cotización o coordinar la corrida de muestras y producción, puede responder a este correo o comunicarse directamente con su ejecutivo asignado ({formData.salesRepName || "Ventas"}).
                    </p>

                    <p className="pt-4 border-t border-slate-100 text-slate-500">
                      Atentamente,<br />
                      <strong>{compName}</strong><br />
                      {compAddress}<br />
                      {compContact}
                    </p>
                  </div>
                </div>
              )}

              {/* PESTAÑA: VISTA DE PDF (Carta 8.5" × 11") */}
              {activeEditorTab === "Vista de PDF" && (
                <div className="overflow-x-auto pb-12 flex flex-col items-center">
                  <div
                    className="w-[8.5in] min-h-[11in] bg-white border border-slate-300 rounded-xs shadow-xl p-12 flex flex-col justify-between text-slate-800 text-xs shrink-0 my-2 animate-in fade-in duration-150"
                    style={{ width: "8.5in", minHeight: "11in" }}
                  >
                    <div className="space-y-6">
                  {/* Membrete formal */}
                  <div className="flex justify-between items-start border-b border-slate-200 pb-6">
                    <div>
                      <h1 className="text-lg font-bold text-slate-900 tracking-tight">
                        {compName}
                      </h1>
                      {compRtn && <p className="text-xs text-slate-500 mt-1">{compRtn}</p>}
                      {compAddress && <p className="text-xs text-slate-500">{compAddress}</p>}
                      {compContact && <p className="text-xs text-slate-500">{compContact}</p>}
                    </div>

                    <div className="text-right">
                      <h2 className="text-xl font-bold text-slate-900">COTIZACIÓN</h2>
                      <p className="font-mono font-bold text-slate-700 text-sm mt-1">{formData.quoteNumber}</p>
                      <p className="text-xs text-slate-500 mt-0.5">Fecha: {formData.quoteDate}</p>
                      <p className="text-xs text-slate-500">Válida hasta: {formData.validUntil}</p>
                    </div>
                  </div>

                  {/* Datos del Cliente */}
                  <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200/80 text-xs">
                    <div>
                      <p className="text-slate-400 font-semibold uppercase text-[10px]">Cotizado Para:</p>
                      <p className="text-sm font-bold text-slate-900 mt-0.5">{formData.customerName || "Cliente Contado"}</p>
                      {formData.customerRtn && <p className="text-slate-600 mt-0.5">RTN: {formData.customerRtn}</p>}
                      {formData.customerAddress && <p className="text-slate-500 mt-0.5">{formData.customerAddress}</p>}
                    </div>
                    <div className="text-right">
                      <p className="text-slate-400 font-semibold uppercase text-[10px]">Condiciones:</p>
                      <p className="text-slate-700 mt-0.5"><span className="font-semibold">Términos:</span> {formData.paymentTerms}</p>
                      <p className="text-slate-700 mt-0.5"><span className="font-semibold">Moneda:</span> {formData.currency}</p>
                      <p className="text-slate-700 mt-0.5"><span className="font-semibold">Vendedor:</span> {formData.salesRepName || "Sin asignar"}</p>
                    </div>
                  </div>

                  {/* Tabla de Productos */}
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b-2 border-slate-300 text-slate-600 font-bold">
                        <th className="py-2 px-2 w-12 text-center">Ítem</th>
                        <th className="py-2 px-2">Descripción</th>
                        <th className="py-2 px-2 w-20 text-center">Cantidad</th>
                        <th className="py-2 px-2 w-24 text-right">Precio Unit. ({formCurrencySymbol})</th>
                        <th className="py-2 px-2 w-28 text-right">Importe ({formCurrencySymbol})</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {formData.lines.map((l, i) => (
                        <tr key={i}>
                          <td className="py-2.5 px-2 text-center text-slate-400">{i + 1}</td>
                          <td className="py-2.5 px-2">
                            <div className="font-bold text-slate-900">{l.productName || "Artículo"}</div>
                            {l.sku && <div className="text-[#1b426e] font-mono text-[10px]">SKU: {l.sku}</div>}
                            {l.description && <div className="text-slate-500 text-[11px]">{l.description}</div>}
                          </td>
                          <td className="py-2.5 px-2 text-center font-medium">{l.quantity}</td>
                          <td className="py-2.5 px-2 text-right">{formCurrencySymbol} {(Number(l.rate) || 0).toFixed(2)}</td>
                          <td className="py-2.5 px-2 text-right font-bold text-slate-900">{formCurrencySymbol} {(Number(l.amount) || 0).toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {/* Totales */}
                  <div className="flex justify-end pt-2">
                    <div className="w-64 space-y-1.5 text-xs text-slate-700">
                      <div className="flex justify-between">
                        <span>Subtotal:</span>
                        <span className="font-semibold">{formCurrencySymbol} {formCalculations.subtotal.toFixed(2)}</span>
                      </div>
                      {formCalculations.taxableBase < formCalculations.subtotal && (
                        <div className="flex justify-between text-slate-500">
                          <span>Descuento:</span>
                          <span>-{formCurrencySymbol} {(Number(formData.discount) || 0).toFixed(2)}</span>
                        </div>
                      )}
                      <div className="flex justify-between">
                        <span>I.S.V. ({formData.taxRate}%):</span>
                        <span className="font-semibold">{formCurrencySymbol} {formCalculations.tax.toFixed(2)}</span>
                      </div>
                      <div className="border-t-2 border-slate-900 pt-2 flex justify-between text-sm font-extrabold text-slate-900">
                        <span>Total General ({formData.currency}):</span>
                        <span>{formCurrencySymbol} {formCalculations.total.toFixed(2)}</span>
                      </div>
                    </div>
                  </div>

                    </div>

                    {/* Firmas al pie de página */}
                    <div className="pt-12 grid grid-cols-2 gap-12 text-center text-xs text-slate-600">
                      <div className="border-t border-slate-300 pt-2">
                        <p className="font-semibold text-slate-900">{compName}</p>
                        <p className="text-[11px] text-slate-400">Firma y Sello Autorizado</p>
                      </div>
                      <div className="border-t border-slate-300 pt-2">
                        <p className="font-semibold text-slate-900">{formData.customerName || "Cliente"}</p>
                        <p className="text-[11px] text-slate-400">Aceptación de Cotización</p>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* DOCUMENTO IMPRIMIBLE Y PARA EXPORTAR A PDF (Oculto en pantalla, visible al imprimir o al generar PDF) */}
          <div
            id="printable-quote-editor-document"
            className="hidden print:block bg-white p-8 text-slate-800 space-y-6 text-xs print:p-0"
          >
            {/* Membrete formal */}
            <div className="flex justify-between items-start border-b border-slate-200 pb-6">
              <div>
                <h1 className="text-lg font-bold text-slate-900 tracking-tight">
                  {compName}
                </h1>
                {compRtn && <p className="text-xs text-slate-500 mt-1">{compRtn}</p>}
                {compAddress && <p className="text-xs text-slate-500">{compAddress}</p>}
                {compContact && <p className="text-xs text-slate-500">{compContact}</p>}
              </div>

              <div className="text-right">
                <h2 className="text-xl font-bold text-slate-900">COTIZACIÓN</h2>
                <p className="font-mono font-bold text-slate-700 text-sm mt-1">{formData.quoteNumber}</p>
                <p className="text-xs text-slate-500 mt-0.5">Fecha: {formData.quoteDate}</p>
                <p className="text-xs text-slate-500">Válida hasta: {formData.validUntil}</p>
              </div>
            </div>

            {/* Datos del Cliente */}
            <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200/80 text-xs">
              <div>
                <p className="text-slate-400 font-semibold uppercase text-[10px]">Cotizado Para:</p>
                <p className="text-sm font-bold text-slate-900 mt-0.5">{formData.customerName || "Cliente Contado"}</p>
                {formData.customerRtn && <p className="text-slate-600 mt-0.5">RTN: {formData.customerRtn}</p>}
                {formData.customerAddress && <p className="text-slate-500 mt-0.5">{formData.customerAddress}</p>}
              </div>
              <div className="text-right">
                <p className="text-slate-400 font-semibold uppercase text-[10px]">Condiciones:</p>
                <p className="text-slate-700 mt-0.5"><span className="font-semibold">Términos:</span> {formData.paymentTerms}</p>
                <p className="text-slate-700 mt-0.5"><span className="font-semibold">Moneda:</span> {formData.currency}</p>
                <p className="text-slate-700 mt-0.5"><span className="font-semibold">Vendedor:</span> {formData.salesRepName || "Sin asignar"}</p>
              </div>
            </div>

            {/* Tabla de Productos */}
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b-2 border-slate-300 text-slate-600 font-bold">
                  <th className="py-2 px-2 w-12 text-center">Ítem</th>
                  <th className="py-2 px-2">Descripción</th>
                  <th className="py-2 px-2 w-20 text-center">Cantidad</th>
                  <th className="py-2 px-2 w-24 text-right">Precio Unit. ({formCurrencySymbol})</th>
                  <th className="py-2 px-2 w-28 text-right">Importe ({formCurrencySymbol})</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {formData.lines.map((l, i) => (
                  <tr key={i}>
                    <td className="py-2.5 px-2 text-center text-slate-400">{i + 1}</td>
                    <td className="py-2.5 px-2">
                      <div className="font-bold text-slate-900">{l.productName || "Artículo"}</div>
                      {l.sku && <div className="text-[#1b426e] font-mono text-[10px]">SKU: {l.sku}</div>}
                      {l.description && <div className="text-slate-500 text-[11px]">{l.description}</div>}
                    </td>
                    <td className="py-2.5 px-2 text-center font-medium">{l.quantity}</td>
                    <td className="py-2.5 px-2 text-right">{formCurrencySymbol} {(Number(l.rate) || 0).toFixed(2)}</td>
                    <td className="py-2.5 px-2 text-right font-bold text-slate-900">{formCurrencySymbol} {(Number(l.amount) || 0).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Totales */}
            <div className="flex justify-end pt-2">
              <div className="w-64 space-y-1.5 text-xs text-slate-700">
                <div className="flex justify-between">
                  <span>Subtotal:</span>
                  <span className="font-semibold">{formCurrencySymbol} {formCalculations.subtotal.toFixed(2)}</span>
                </div>
                {formCalculations.taxableBase < formCalculations.subtotal && (
                  <div className="flex justify-between text-slate-500">
                    <span>Descuento:</span>
                    <span>-{formCurrencySymbol} {(Number(formData.discount) || 0).toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>I.S.V. ({formData.taxRate}%):</span>
                  <span className="font-semibold">{formCurrencySymbol} {formCalculations.tax.toFixed(2)}</span>
                </div>
                <div className="border-t-2 border-slate-900 pt-2 flex justify-between text-sm font-extrabold text-slate-900">
                  <span>Total General ({formData.currency}):</span>
                  <span>{formCurrencySymbol} {formCalculations.total.toFixed(2)}</span>
                </div>
              </div>
            </div>

            {/* Firmas */}
            <div className="pt-12 grid grid-cols-2 gap-12 text-center text-xs text-slate-600">
              <div className="border-t border-slate-300 pt-2">
                <p className="font-semibold text-slate-900">{compName}</p>
                <p className="text-[11px] text-slate-400">Firma y Sello Autorizado</p>
              </div>
              <div className="border-t border-slate-300 pt-2">
                <p className="font-semibold text-slate-900">{formData.customerName || "Cliente"}</p>
                <p className="text-[11px] text-slate-400">Aceptación de Cotización</p>
              </div>
            </div>
          </div>

          {/* FIXED BOTTOM ACTION BAR */}
          <footer className="bg-white border-t border-slate-200 px-6 py-3 flex items-center justify-between z-30 shadow-md print:hidden">
            <div ref={printDropdownRef} className="relative">
              <button
                type="button"
                onClick={() => setShowPrintDownloadDropdown(!showPrintDownloadDropdown)}
                disabled={isGeneratingPDF}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs transition cursor-pointer flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5 text-slate-600" />
                {isGeneratingPDF ? (
                  <>
                    <span className="inline-block w-3 h-3 border-2 border-slate-600 border-t-transparent rounded-full animate-spin"></span>
                    <span>Generando PDF...</span>
                  </>
                ) : (
                  <span>Imprimir o descargar</span>
                )}
              </button>

              {showPrintDownloadDropdown && (
                <div className="absolute bottom-full left-0 mb-2 w-56 bg-white rounded-xl shadow-2xl border border-slate-200 py-1.5 z-40 animate-in fade-in zoom-in-95 duration-150 text-xs font-normal text-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      setShowPrintDownloadDropdown(false);
                      window.print();
                    }}
                    className="w-full text-left px-4 py-2.5 hover:bg-slate-50 transition cursor-pointer font-medium text-slate-800 flex items-center justify-between"
                  >
                    <span>Imprimir</span>
                    <Printer className="w-3.5 h-3.5 text-slate-400" />
                  </button>
                  <button
                    type="button"
                    onClick={downloadQuotePDF}
                    disabled={isGeneratingPDF}
                    className="w-full text-left px-4 py-2.5 hover:bg-slate-50 transition cursor-pointer font-medium text-slate-800 flex items-center justify-between"
                  >
                    <span>Descargar PDF</span>
                    {isGeneratingPDF ? (
                      <span className="text-[10px] text-amber-600 font-semibold animate-pulse">Generando...</span>
                    ) : (
                      <Download className="w-3.5 h-3.5 text-slate-400" />
                    )}
                  </button>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setShowEditorModal(false)}
                className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 font-semibold text-xs transition cursor-pointer"
              >
                Cancelar
              </button>

              {/* Split Button 1: Guardar v (Idéntico a Crear Factura) */}
              <div ref={quoteSaveDropdownRef} className="relative inline-flex rounded-lg shadow-sm">
                <button
                  type="button"
                  onClick={() => handleSaveQuote(false)}
                  className="px-4 py-2 rounded-l-lg bg-[#1b426e] hover:bg-[#143355] text-white font-semibold text-xs transition cursor-pointer"
                >
                  Guardar
                </button>
                <button
                  type="button"
                  onClick={() => setShowQuoteSaveDropdown(!showQuoteSaveDropdown)}
                  className="px-2.5 py-2 rounded-r-lg bg-[#143355] hover:bg-[#d06512] text-white border-l border-white/20 transition cursor-pointer flex items-center justify-center"
                >
                  <svg
                    className={`w-3.5 h-3.5 transition-transform ${showQuoteSaveDropdown ? "rotate-180" : "rotate-0"}`}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                  </svg>
                </button>

                {showQuoteSaveDropdown && (
                  <div className="absolute bottom-full right-0 mb-2 w-52 bg-white rounded-xl shadow-2xl border border-slate-200 py-1 z-40 animate-in fade-in zoom-in-95 duration-150">
                    <button
                      type="button"
                      onClick={() => {
                        setShowQuoteSaveDropdown(false);
                        handleSaveQuote(true);
                      }}
                      className="w-full text-left px-4 py-2.5 text-xs text-slate-700 hover:bg-[#fff7ed] hover:text-[#1b426e] font-semibold transition cursor-pointer"
                    >
                      Guardar y cerrar
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowQuoteSaveDropdown(false);
                        handleSaveAndNewQuote();
                      }}
                      className="w-full text-left px-4 py-2.5 text-xs text-slate-700 hover:bg-[#fff7ed] hover:text-[#1b426e] font-semibold transition cursor-pointer"
                    >
                      Guardar y crear nueva
                    </button>
                  </div>
                )}
              </div>

              {/* Split Button 2: Revisar y enviar v (Idéntico a Crear Factura) */}
              <div ref={quoteSendDropdownRef} className="relative inline-flex rounded-lg shadow-sm">
                <button
                  type="button"
                  disabled={sendingQuoteEmail}
                  onClick={handleReviewAndSendQuote}
                  className="px-5 py-2 rounded-l-lg bg-[#004d40] hover:bg-[#00382e] text-white font-bold text-xs transition cursor-pointer flex items-center gap-2 disabled:opacity-50"
                >
                  {sendingQuoteEmail ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Enviando...</span>
                    </>
                  ) : (
                    <span>Revisar y enviar</span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setShowQuoteSendDropdown(!showQuoteSendDropdown)}
                  className="px-2.5 py-2 rounded-r-lg bg-[#00382e] hover:bg-[#002821] text-white border-l border-white/20 transition cursor-pointer flex items-center justify-center"
                >
                  <svg
                    className={`w-3.5 h-3.5 transition-transform ${showQuoteSendDropdown ? "rotate-180" : "rotate-0"}`}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                  </svg>
                </button>

                {showQuoteSendDropdown && (
                  <div className="absolute bottom-full right-0 mb-2 w-52 bg-white rounded-xl shadow-2xl border border-slate-200 py-1 z-40 animate-in fade-in zoom-in-95 duration-150">
                    <button
                      type="button"
                      onClick={() => {
                        setShowQuoteSendDropdown(false);
                        setActiveEditorTab("Vista de PDF");
                      }}
                      className="w-full text-left px-4 py-2.5 text-xs text-slate-700 hover:bg-[#fff7ed] hover:text-[#1b426e] font-semibold transition cursor-pointer"
                    >
                      Vista previa PDF
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowQuoteSendDropdown(false);
                        setActiveEditorTab("Vista de correo electrónico");
                      }}
                      className="w-full text-left px-4 py-2.5 text-xs text-slate-700 hover:bg-[#fff7ed] hover:text-[#1b426e] font-semibold transition cursor-pointer"
                    >
                      Vista previa correo
                    </button>
                  </div>
                )}
              </div>
            </div>
          </footer>
        </div>
      )}

      {/* MODAL: CONFIRMACIÓN DE CONVERSIÓN A FACTURA */}
      {showConvertConfirmModal && quoteToConvert && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full border border-slate-200 shadow-2xl p-6 space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center gap-3 text-emerald-700">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center border border-emerald-200 shrink-0">
                <FileText className="w-5 h-5 text-emerald-600" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm">
                  Convertir a Factura Oficial
                </h3>
                <p className="text-xs text-slate-500">
                  Cotización {quoteToConvert.quoteNumber}
                </p>
              </div>
            </div>

            <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 text-xs space-y-2 text-slate-700">
              <div className="flex justify-between">
                <span className="text-slate-500">Cliente:</span>
                <span className="font-semibold">{quoteToConvert.customerName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Monto Total:</span>
                <span className="font-bold text-slate-900">
                  ${quoteToConvert.total.toFixed(2)} {quoteToConvert.currency}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Ítems a Facturar:</span>
                <span>{quoteToConvert.lines.length} productos</span>
              </div>
            </div>

            <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-900 flex items-start gap-2">
              <BookOpen className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-blue-800">Contabilización Automática en Libros:</p>
                <p className="text-[11px] text-blue-700 mt-0.5">
                  Al confirmar, se emitirá la Factura de Ventas y se generará inmediatamente el asiento de partida doble en el Libro Diario (Débito en CxC Clientes 1200 y Crédito en Ventas 4000 e ISV 2150).
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                onClick={() => setShowConvertConfirmModal(false)}
                disabled={converting}
                className="px-3.5 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 transition cursor-pointer"
              >
                Cancelar
              </button>

              <button
                onClick={() => {
                  setShowConvertConfirmModal(false);
                  handleOpenInInvoiceEditor(quoteToConvert);
                }}
                disabled={converting}
                className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl transition cursor-pointer"
                title="Abrir en el editor para modificar antes de emitir"
              >
                Revisar en Editor
              </button>

              <button
                onClick={handleExecuteConvertToInvoice}
                disabled={converting}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition shadow-sm cursor-pointer disabled:opacity-50"
              >
                {converting ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    Facturando...
                  </>
                ) : (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    Convertir y Contabilizar
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: VISTA PREVIA E IMPRESIÓN FORMAL DE COTIZACIÓN (8.5x11 CARTA) */}
      {showPrintModal && activePrintQuote && (
        <div className="fixed inset-0 z-50 flex flex-col items-center p-4 sm:p-6 bg-slate-900/70 backdrop-blur-xs overflow-y-auto overflow-x-auto">
          {/* Header de herramientas */}
          <div className="w-full max-w-[8.5in] mb-4 flex items-center justify-between bg-white px-5 py-3 rounded-2xl border border-slate-200 shadow-xl no-print shrink-0">
            <div className="flex items-center gap-2">
              <Printer className="w-4 h-4 text-[#1b426e]" />
              <span className="text-xs font-bold text-slate-800">
                Vista Previa de Impresión / PDF
              </span>
              <span className="text-[11px] font-bold text-[#1b426e] bg-orange-50 px-2.5 py-0.5 rounded-full border border-orange-200">
                8.5&quot; × 11&quot; Carta
              </span>
              <span className="text-[11px] text-slate-400 font-mono hidden sm:inline">
                {activePrintQuote.quoteNumber}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#1b426e] hover:bg-[#e06f12] rounded-xl transition cursor-pointer shadow-md shadow-[#1b426e]/20"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Imprimir / Guardar PDF</span>
              </button>
              <button
                type="button"
                onClick={() => setShowPrintModal(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer font-bold text-sm"
              >
                ✕
              </button>
            </div>
          </div>

          {/* Documento Imprimible 8.5in x 11in */}
          <div
            ref={printAreaRef}
            id="printable-quote-document"
            className="w-[8.5in] min-h-[11in] bg-white border border-slate-300 rounded-xs shadow-2xl p-12 flex flex-col justify-between text-slate-800 text-xs shrink-0 my-2 print:my-0 print:border-none print:shadow-none print:p-8 printable-document"
            style={{ width: "8.5in", minHeight: "11in" }}
          >
            <div className="space-y-6">
              {/* Membrete */}
              <div className="flex justify-between items-start border-b border-slate-200 pb-6">
                <div>
                  <h1 className="text-lg font-bold text-slate-900 tracking-tight">
                    {compName}
                  </h1>
                  {compRtn && <p className="text-xs text-slate-500 mt-1">{compRtn}</p>}
                  {compAddress && <p className="text-xs text-slate-500">{compAddress}</p>}
                  {compContact && <p className="text-xs text-slate-500">{compContact}</p>}
                </div>

                <div className="text-right">
                  <h2 className="text-xl font-bold text-slate-900">COTIZACIÓN</h2>
                  <p className="font-mono font-bold text-slate-700 text-sm mt-1">
                    {activePrintQuote.quoteNumber}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">Fecha: {activePrintQuote.quoteDate}</p>
                  <p className="text-xs text-slate-500">Válida hasta: {activePrintQuote.validUntil}</p>
                </div>
              </div>

              {/* Datos del Cliente */}
              <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200/80 text-xs">
                <div>
                  <p className="text-slate-400 font-semibold uppercase text-[10px]">Cotizado Para:</p>
                  <p className="text-sm font-bold text-slate-900 mt-0.5">{activePrintQuote.customerName}</p>
                  {activePrintQuote.customerRtn && (
                    <p className="text-slate-600 mt-0.5">RTN: {activePrintQuote.customerRtn}</p>
                  )}
                  {activePrintQuote.customerAddress && (
                    <p className="text-slate-500 mt-0.5">{activePrintQuote.customerAddress}</p>
                  )}
                </div>
                <div className="text-right">
                  <p className="text-slate-400 font-semibold uppercase text-[10px]">Condiciones:</p>
                  <p className="text-slate-700 mt-0.5">
                    <span className="font-semibold">Términos de Pago:</span> {activePrintQuote.paymentTerms}
                  </p>
                  <p className="text-slate-700 mt-0.5">
                    <span className="font-semibold">Moneda:</span> {activePrintQuote.currency}
                  </p>
                  <p className="text-slate-700 mt-0.5">
                    <span className="font-semibold">Vendedor:</span> {activePrintQuote.salesRepName || "Sin asignar"}
                  </p>
                </div>
              </div>

              {/* Tabla de Productos */}
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b-2 border-slate-300 text-slate-600 font-bold">
                    <th className="py-2 px-2 w-12 text-center">Ítem</th>
                    <th className="py-2 px-2">Descripción</th>
                    <th className="py-2 px-2 w-20 text-center">Cantidad</th>
                    <th className="py-2 px-2 w-24 text-right">Precio Unit. ({getCurrencySymbol(activePrintQuote.currency)})</th>
                    <th className="py-2 px-2 w-28 text-right">Importe ({getCurrencySymbol(activePrintQuote.currency)})</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {activePrintQuote.lines.map((l, i) => (
                    <tr key={i}>
                      <td className="py-2.5 px-2 text-center text-slate-400">{i + 1}</td>
                      <td className="py-2.5 px-2">
                        <div className="font-bold text-slate-900">{l.productName}</div>
                        {l.sku && <div className="text-[#1b426e] font-mono text-[10px]">SKU: {l.sku}</div>}
                        {l.description && <div className="text-slate-500 text-[11px]">{l.description}</div>}
                      </td>
                      <td className="py-2.5 px-2 text-center font-medium">{l.quantity}</td>
                      <td className="py-2.5 px-2 text-right">
                        {getCurrencySymbol(activePrintQuote.currency)} {l.rate.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                      <td className="py-2.5 px-2 text-right font-bold text-slate-900">
                        {getCurrencySymbol(activePrintQuote.currency)} {l.amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Totales */}
              <div className="flex justify-end pt-2">
                <div className="w-64 space-y-1.5 text-xs text-slate-700">
                  <div className="flex justify-between">
                    <span>Subtotal:</span>
                    <span className="font-semibold">{getCurrencySymbol(activePrintQuote.currency)} {activePrintQuote.subtotal.toFixed(2)}</span>
                  </div>
                  {activePrintQuote.discount > 0 && (
                    <div className="flex justify-between text-slate-500">
                      <span>Descuento Comercial:</span>
                      <span>-{getCurrencySymbol(activePrintQuote.currency)} {activePrintQuote.discount.toFixed(2)}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span>I.S.V. ({activePrintQuote.taxRate || 15}%):</span>
                    <span className="font-semibold">{getCurrencySymbol(activePrintQuote.currency)} {activePrintQuote.tax.toFixed(2)}</span>
                  </div>
                  <div className="border-t-2 border-slate-900 pt-2 flex justify-between text-sm font-extrabold text-slate-900">
                    <span>Total General ({activePrintQuote.currency}):</span>
                    <span>{getCurrencySymbol(activePrintQuote.currency)} {activePrintQuote.total.toFixed(2)}</span>
                  </div>
                </div>
              </div>

              {/* Notas y Términos */}
              <div className="border-t border-slate-200 pt-4 text-xs text-slate-500 space-y-1">
                <p className="font-semibold text-slate-700">Observaciones y Condiciones:</p>
                <p>{activePrintQuote.termsConditions || "Oferta sujeta a especificaciones de arte y corrida."}</p>
                {activePrintQuote.notes && <p className="text-slate-400">{activePrintQuote.notes}</p>}
              </div>

            </div>

            {/* Firmas al pie de página */}
            <div className="pt-12 grid grid-cols-2 gap-12 text-center text-xs text-slate-600">
              <div className="border-t border-slate-300 pt-2">
                <p className="font-semibold text-slate-900">{compName}</p>
                <p className="text-[11px] text-slate-400">Firma y Sello Autorizado</p>
              </div>
              <div className="border-t border-slate-300 pt-2">
                <p className="font-semibold text-slate-900">{activePrintQuote.customerName}</p>
                <p className="text-[11px] text-slate-400">Aceptación de Cotización</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
