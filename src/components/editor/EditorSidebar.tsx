"use client";

import React, { useState, useEffect } from "react";
import { DocumentType, InvoiceDocument, TemplateTheme, LineItem } from "@/types";
import { AIPromptBox } from "./AIPromptBox";
import {
  calculateLineItem,
  formatCurrency,
  recalculateDocument,
  DEFAULT_CURRENCIES,
} from "@/lib/math-engine";
import { normalizeManualReferenceNumber } from "@/lib/sequence-manager";
import {
  Trash2,
  Plus,
  Check,
  ChevronDown,
  ChevronRight,
  User,
  Package,
  Calculator,
  SlidersHorizontal,
  UploadCloud,
} from "lucide-react";

export type AccordionSection = "customer" | "items" | "tax" | "options";

interface EditorSidebarProps {
  document: InvoiceDocument;
  theme: TemplateTheme;
  templates: TemplateTheme[];
  onUpdateDocument: (doc: InvoiceDocument) => void;
  onUpdateTheme: (theme: TemplateTheme) => void;
  onOpenTemplateImporter?: (docType?: DocumentType) => void;
  onClearData?: () => void;
  onGenerateAI: (prompt: string) => Promise<void>;
  isGeneratingAI: boolean;
  initialSection?: AccordionSection;
  aiFocusTrigger?: number;
}

const THEME_COLORS = [
  { name: "Deep Teal", hex: "#0f766e" },
  { name: "Corporate Slate", hex: "#1e293b" },
  { name: "Commercial Emerald", hex: "#059669" },
  { name: "Industrial Sky", hex: "#0284c7" },
  { name: "Executive Blue", hex: "#1d4ed8" },
  { name: "Warm Amber", hex: "#d97706" },
];

export const EditorSidebar: React.FC<EditorSidebarProps> = ({
  document: doc,
  theme,
  templates,
  onUpdateDocument,
  onUpdateTheme,
  onOpenTemplateImporter,
  onClearData,
  onGenerateAI,
  isGeneratingAI,
  initialSection = "items",
  aiFocusTrigger = 0,
}) => {
  const [openSection, setOpenSection] =
    useState<AccordionSection | null>(initialSection);
  const [showMoreCustomer, setShowMoreCustomer] = useState(false);
  const [expandedItemIds, setExpandedItemIds] = useState<
    Record<string, boolean>
  >({});
  const [showTermsList, setShowTermsList] = useState(false);
  const [newTermText, setNewTermText] = useState("");

  useEffect(() => {
    setOpenSection(initialSection);
  }, [initialSection]);

  const updateDoc = (updatedPartial: Partial<InvoiceDocument>) => {
    const recalculated = recalculateDocument({
      ...doc,
      ...updatedPartial,
    });
    onUpdateDocument(recalculated);
  };

  const toggleSection = (sec: AccordionSection) => {
    setOpenSection((prev) => (prev === sec ? null : sec));
  };

  const toggleItemDetails = (key: string) => {
    setExpandedItemIds((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleAddItem = () => {
    const nextIdx = doc.items.length + 1;
    const newItem: LineItem = {
      id: `item_${Date.now()}`,
      serialNo: nextIdx,
      itemCode: `SN-${nextIdx.toString().padStart(3, "0")}`,
      description: "",
      specification: "",
      quantity: 1,
      unit: "pcs",
      unitPrice: 0,
      discountPercent: 0,
      total: 0,
      remarks: theme.isCustomImported ? "" : "Delivered in Good Order",
    };
    updateDoc({ items: [...doc.items, newItem] });
  };

  const handleUpdateItem = (index: number, updatedFields: Partial<LineItem>) => {
    const newItems = [...doc.items];
    newItems[index] = calculateLineItem(
      {
        ...newItems[index],
        ...updatedFields,
      },
      index
    );
    updateDoc({ items: newItems });
  };

  const handleRemoveItem = (index: number) => {
    if (doc.items.length <= 1) return;
    const newItems = doc.items.filter((_, i) => i !== index);
    updateDoc({ items: newItems });
  };

  const handleAddTax = () => {
    updateDoc({
      taxes: [
        ...doc.taxes,
        {
          id: `tax_${Date.now()}`,
          name: "Sales Tax (GST)",
          rate: 18,
          amount: 0,
        },
      ],
    });
  };

  const handleAddTerm = () => {
    if (!newTermText.trim()) return;
    updateDoc({
      termsAndConditions: [
        ...(doc.termsAndConditions || []),
        newTermText.trim(),
      ],
    });
    setNewTermText("");
  };

  const taxSummary =
    doc.taxes.length > 0
      ? doc.taxes.map((t) => `${t.rate}%`).join(" + ") + " Tax"
      : "No Tax";

  return (
    <div className="flex flex-col h-full bg-[#F6F8F9] border-r border-[#E4E9EE] overflow-y-auto">
      <div className="p-4 sm:p-5 space-y-4">
        {/* 1. HERO FEATURE: Prominent AI & Voice Assistant */}
        <AIPromptBox
          onGenerate={onGenerateAI}
          isGenerating={isGeneratingAI}
          autoFocusTrigger={aiFocusTrigger}
        />

        {/* Divider Label + Clear All Data Action */}
        <div className="flex items-center justify-between gap-2 px-1 pt-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 whitespace-nowrap">
            Or Edit Manually
          </span>
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="text-[11px] font-mono font-semibold text-[#0D6E66] whitespace-nowrap truncate">
              {doc.quotationNo} • {doc.invoiceNo} • {doc.dcNo}
            </span>
            {onClearData && (
              <button
                type="button"
                onClick={onClearData}
                className="px-2 py-1 rounded-lg bg-white border border-[#E4E9EE] hover:border-rose-300 hover:bg-rose-50 text-[11px] font-semibold text-slate-600 hover:text-rose-700 inline-flex items-center gap-1 transition shrink-0"
                title="Clear all customer, item, tax, and note fields"
              >
                <Trash2 className="w-3 h-3" />
                <span>Clear Data</span>
              </button>
            )}
          </div>
        </div>

        {/* 2. CLEAN SINGLE-OPEN ACCORDION SECTIONS */}
        <div className="space-y-2.5 text-xs">
          {/* SECTION 1: CUSTOMER & INDEPENDENT REFERENCE NUMBERS */}
          <div className="rounded-2xl bg-white border border-[#E4E9EE] overflow-hidden shadow-2xs">
            <button
              type="button"
              onClick={() => toggleSection("customer")}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 transition"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                    openSection === "customer"
                      ? "bg-[#0D6E66] text-white"
                      : "bg-[#F4F7F8] text-slate-600"
                  }`}
                >
                  <User className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0">
                  <span className="font-outfit font-bold text-sm text-slate-900 block">
                    1. Customer &amp; Reference Numbers
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[11px] text-[#5B6777] font-medium max-w-[120px] truncate">
                  {doc.client.companyName ||
                    doc.client.name ||
                    doc.client.contactPerson ||
                    "Set buyer"}
                </span>
                {openSection === "customer" ? (
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                )}
              </div>
            </button>

            {openSection === "customer" && (
              <div className="px-4 pb-4 pt-2 border-t border-slate-100 space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="sm:col-span-2">
                    <label className="block font-semibold text-slate-700 mb-1.5">
                      Customer / Company Name
                    </label>
                    <input
                      type="text"
                      value={doc.client.companyName || doc.client.name}
                      onChange={(e) =>
                        updateDoc({
                          client: {
                            ...doc.client,
                            companyName: e.target.value,
                            name: e.target.value,
                          },
                        })
                      }
                      placeholder="Enter customer or business name"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F9FA] border border-[#E4E9EE] text-slate-900 font-medium focus:outline-none focus:bg-white focus:border-[#0D6E66]"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1.5">
                      Date
                    </label>
                    <input
                      type="date"
                      value={doc.issueDate}
                      onChange={(e) => updateDoc({ issueDate: e.target.value })}
                      className="w-full px-3 py-2.5 rounded-xl bg-[#F7F9FA] border border-[#E4E9EE] text-slate-900 focus:outline-none focus:bg-white focus:border-[#0D6E66]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1.5">
                      Attention / Contact (ATT:)
                    </label>
                    <input
                      type="text"
                      value={doc.client.contactPerson || ""}
                      onChange={(e) =>
                        updateDoc({
                          client: {
                            ...doc.client,
                            contactPerson: e.target.value,
                          },
                        })
                      }
                      placeholder="e.g. Procurement Manager"
                      className="w-full px-3 py-2 rounded-xl bg-[#F7F9FA] border border-[#E4E9EE] text-slate-900 focus:outline-none focus:bg-white focus:border-[#0D6E66]"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1.5">
                      Designation / Title
                    </label>
                    <input
                      type="text"
                      value={doc.client.designation || ""}
                      onChange={(e) =>
                        updateDoc({
                          client: {
                            ...doc.client,
                            designation: e.target.value,
                          },
                        })
                      }
                      placeholder="Optional"
                      className="w-full px-3 py-2 rounded-xl bg-[#F7F9FA] border border-[#E4E9EE] text-slate-900 focus:outline-none focus:bg-white focus:border-[#0D6E66]"
                    />
                  </div>
                </div>

                {/* 3 Independent Reference Numbers */}
                <div>
                  <span className="block font-semibold text-slate-700 mb-1.5">
                    Separate Document Reference Numbers
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label
                        htmlFor="ref-input-quotation"
                        className="block text-[10.5px] text-slate-500 mb-1"
                      >
                        Quotation #
                      </label>
                      <input
                        type="text"
                        id="ref-input-quotation"
                        value={doc.quotationNo}
                        onChange={(e) =>
                          updateDoc({ quotationNo: e.target.value })
                        }
                        onBlur={(e) =>
                          updateDoc({
                            quotationNo: normalizeManualReferenceNumber(
                              "quotation",
                              e.target.value
                            ),
                          })
                        }
                        className="w-full px-2.5 py-2 rounded-xl bg-[#F7F9FA] border border-[#E4E9EE] font-mono font-bold text-slate-900 focus:outline-none focus:bg-white focus:border-[#0D6E66]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="ref-input-invoice"
                        className="block text-[10.5px] text-slate-500 mb-1"
                      >
                        Invoice #
                      </label>
                      <input
                        type="text"
                        id="ref-input-invoice"
                        value={doc.invoiceNo}
                        onChange={(e) =>
                          updateDoc({ invoiceNo: e.target.value })
                        }
                        onBlur={(e) =>
                          updateDoc({
                            invoiceNo: normalizeManualReferenceNumber(
                              "invoice",
                              e.target.value
                            ),
                          })
                        }
                        className="w-full px-2.5 py-2 rounded-xl bg-[#F7F9FA] border border-[#E4E9EE] font-mono font-bold text-slate-900 focus:outline-none focus:bg-white focus:border-[#0D6E66]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="ref-input-dc"
                        className="block text-[10.5px] text-slate-500 mb-1"
                      >
                        Challan (DC) #
                      </label>
                      <input
                        type="text"
                        id="ref-input-dc"
                        value={doc.dcNo}
                        onChange={(e) => updateDoc({ dcNo: e.target.value })}
                        onBlur={(e) =>
                          updateDoc({
                            dcNo: normalizeManualReferenceNumber(
                              "dc",
                              e.target.value
                            ),
                          })
                        }
                        className="w-full px-2.5 py-2 rounded-xl bg-[#F7F9FA] border border-[#E4E9EE] font-mono font-bold text-slate-900 focus:outline-none focus:bg-white focus:border-[#0D6E66]"
                      />
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowMoreCustomer((prev) => !prev)}
                  className="text-xs font-semibold text-[#0D6E66] hover:text-[#073B3A] inline-flex items-center gap-1"
                >
                  <span>
                    {showMoreCustomer
                      ? "Hide extra customer fields"
                      : "+ Phone, Address, PO # & Validity"}
                  </span>
                </button>

                {showMoreCustomer && (
                  <div className="pt-2 border-t border-slate-100 space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[#5B6777] font-medium mb-1">
                          Customer Email
                        </label>
                        <input
                          type="email"
                          value={doc.client.email || ""}
                          onChange={(e) =>
                            updateDoc({
                              client: {
                                ...doc.client,
                                email: e.target.value,
                              },
                            })
                          }
                          placeholder="Optional"
                          className="w-full px-3 py-2 rounded-xl bg-[#F7F9FA] border border-[#E4E9EE] text-slate-900 focus:outline-none focus:bg-white focus:border-[#0D6E66]"
                        />
                      </div>

                      <div>
                        <label className="block text-[#5B6777] font-medium mb-1">
                          Phone / WhatsApp
                        </label>
                        <input
                          type="text"
                          value={doc.client.phone || ""}
                          onChange={(e) =>
                            updateDoc({
                              client: { ...doc.client, phone: e.target.value },
                            })
                          }
                          placeholder="+92 300 0000000"
                          className="w-full px-3 py-2 rounded-xl bg-[#F7F9FA] border border-[#E4E9EE] text-slate-900 focus:outline-none focus:bg-white focus:border-[#0D6E66]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[#5B6777] font-medium mb-1">
                        Customer Address
                      </label>
                      <input
                        type="text"
                        value={doc.client.address || ""}
                        onChange={(e) =>
                          updateDoc({
                            client: { ...doc.client, address: e.target.value },
                          })
                        }
                        placeholder="Street, area, city"
                        className="w-full px-3 py-2 rounded-xl bg-[#F7F9FA] border border-[#E4E9EE] text-slate-900 focus:outline-none focus:bg-white focus:border-[#0D6E66]"
                      />
                    </div>

                    <div className="grid grid-cols-3 gap-2.5">
                      <div>
                        <label className="block text-[#5B6777] font-medium mb-1">
                          PO / Ref #
                        </label>
                        <input
                          type="text"
                          value={doc.referenceNo || ""}
                          onChange={(e) =>
                            updateDoc({
                              referenceNo: e.target.value,
                              poNumber: e.target.value,
                            })
                          }
                          placeholder="Optional"
                          className="w-full px-2.5 py-2 rounded-xl bg-[#F7F9FA] border border-[#E4E9EE] text-slate-900 font-mono focus:outline-none focus:bg-white focus:border-[#0D6E66]"
                        />
                      </div>

                      <div>
                        <label className="block text-[#5B6777] font-medium mb-1">
                          Valid / Due
                        </label>
                        <input
                          type="date"
                          value={doc.validUntil || ""}
                          onChange={(e) =>
                            updateDoc({
                              validUntil: e.target.value,
                              dueDate: e.target.value,
                            })
                          }
                          className="w-full px-2.5 py-2 rounded-xl bg-[#F7F9FA] border border-[#E4E9EE] text-slate-900 focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[#5B6777] font-medium mb-1">
                          Customer NTN
                        </label>
                        <input
                          type="text"
                          value={doc.client.ntnNumber || ""}
                          onChange={(e) =>
                            updateDoc({
                              client: {
                                ...doc.client,
                                ntnNumber: e.target.value,
                              },
                            })
                          }
                          placeholder="Optional"
                          className="w-full px-2.5 py-2 rounded-xl bg-[#F7F9FA] border border-[#E4E9EE] text-slate-900 font-mono focus:outline-none focus:bg-white focus:border-[#0D6E66]"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* SECTION 2: ITEMS & PRICES */}
          <div className="rounded-2xl bg-white border border-[#E4E9EE] overflow-hidden shadow-2xs">
            <button
              type="button"
              onClick={() => toggleSection("items")}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 transition"
            >
              <div className="flex items-center gap-3">
                <div
                  className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                    openSection === "items"
                      ? "bg-[#0D6E66] text-white"
                      : "bg-[#F4F7F8] text-slate-600"
                  }`}
                >
                  <Package className="w-3.5 h-3.5" />
                </div>
                <span className="font-outfit font-bold text-sm text-slate-900">
                  2. Items &amp; Prices
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[11px] text-[#5B6777] font-medium">
                  {doc.items.length} {doc.items.length === 1 ? "item" : "items"}
                </span>
                {openSection === "items" ? (
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                )}
              </div>
            </button>

            {openSection === "items" && (
              <div className="px-4 pb-4 pt-2 border-t border-slate-100 space-y-3">
                {doc.items.map((item, idx) => {
                  const rowKey = item.id || String(idx);
                  const isExpanded = Boolean(expandedItemIds[rowKey]);

                  return (
                    <div
                      key={rowKey}
                      className="p-3.5 rounded-xl bg-[#F8FAFB] border border-[#E4E9EE] space-y-2.5"
                    >
                      {/* Item Name & Delete */}
                      <div className="flex items-center gap-2">
                        <span className="w-6 h-6 rounded-md bg-white border border-[#E4E9EE] text-slate-600 font-mono font-bold text-[11px] flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        <input
                          type="text"
                          value={item.description}
                          onChange={(e) =>
                            handleUpdateItem(idx, {
                              description: e.target.value,
                            })
                          }
                          placeholder="Item name or service..."
                          className="flex-1 px-3 py-2 rounded-lg bg-white border border-[#E4E9EE] text-slate-900 font-medium focus:outline-none focus:border-[#0D6E66]"
                        />
                        {doc.items.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(idx)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                            title="Remove item"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {/* Clean 3-Column Qty / Unit / Rate */}
                      <div className="grid grid-cols-12 gap-2 items-end">
                        <div className="col-span-3">
                          <label className="text-[10.5px] font-medium text-[#5B6777] block mb-1">
                            Qty
                          </label>
                          <input
                            type="number"
                            min="0"
                            step="any"
                            value={item.quantity}
                            onChange={(e) =>
                              handleUpdateItem(idx, {
                                quantity: parseFloat(e.target.value) || 0,
                              })
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#E4E9EE] text-slate-900 font-mono font-semibold text-center focus:outline-none focus:border-[#0D6E66]"
                          />
                        </div>

                        <div className="col-span-3">
                          <label className="text-[10.5px] font-medium text-[#5B6777] block mb-1">
                            Unit
                          </label>
                          <input
                            type="text"
                            value={item.unit}
                            onChange={(e) =>
                              handleUpdateItem(idx, { unit: e.target.value })
                            }
                            placeholder="pcs"
                            className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#E4E9EE] text-slate-800 text-center focus:outline-none focus:border-[#0D6E66]"
                          />
                        </div>

                        <div className="col-span-6">
                          <label className="text-[10.5px] font-medium text-[#5B6777] block mb-1">
                            Unit Price ({doc.currency.code})
                          </label>
                          <input
                            type="number"
                            min="0"
                            step="any"
                            value={item.unitPrice}
                            onChange={(e) =>
                              handleUpdateItem(idx, {
                                unitPrice: parseFloat(e.target.value) || 0,
                              })
                            }
                            className="w-full px-3 py-1.5 rounded-lg bg-white border border-[#E4E9EE] text-slate-900 font-mono font-semibold text-right focus:outline-none focus:border-[#0D6E66]"
                          />
                        </div>
                      </div>

                      {/* Subtle Footer Line: Toggle Optional Specs + Calculated Row Total */}
                      <div className="flex items-center justify-between pt-0.5">
                        <button
                          type="button"
                          onClick={() => toggleItemDetails(rowKey)}
                          className="text-[11px] font-medium text-[#0D6E66] hover:underline"
                        >
                          {isExpanded
                            ? "Hide extra details"
                            : "+ Part code, specs & discount"}
                        </button>
                        <span className="text-[11px] font-mono font-semibold text-slate-600">
                          {formatCurrency(item.total, doc.currency)}
                        </span>
                      </div>

                      {isExpanded && (
                        <div className="pt-2.5 border-t border-slate-200/70 space-y-2.5">
                          <div className="grid grid-cols-12 gap-2">
                            <div className="col-span-5">
                              <label className="block text-[10.5px] font-medium text-[#5B6777] mb-1">
                                Part / Serial Code
                              </label>
                              <input
                                type="text"
                                value={item.itemCode || ""}
                                onChange={(e) =>
                                  handleUpdateItem(idx, {
                                    itemCode: e.target.value,
                                  })
                                }
                                className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#E4E9EE] font-mono text-[11px]"
                              />
                            </div>
                            <div className="col-span-3">
                              <label className="block text-[10.5px] font-medium text-[#5B6777] mb-1">
                                Disc %
                              </label>
                              <input
                                type="number"
                                min="0"
                                max="100"
                                value={item.discountPercent || 0}
                                onChange={(e) =>
                                  handleUpdateItem(idx, {
                                    discountPercent:
                                      parseFloat(e.target.value) || 0,
                                  })
                                }
                                className="w-full px-2 py-1.5 rounded-lg bg-white border border-[#E4E9EE] font-mono text-center"
                              />
                            </div>
                            <div className="col-span-4">
                              <label className="block text-[10.5px] font-medium text-[#5B6777] mb-1">
                                Delivery Note
                              </label>
                              <input
                                type="text"
                                value={item.remarks || ""}
                                onChange={(e) =>
                                  handleUpdateItem(idx, {
                                    remarks: e.target.value,
                                  })
                                }
                                className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#E4E9EE]"
                              />
                            </div>
                          </div>

                          {theme.showSpecifications && (
                            <div>
                              <label className="block text-[10.5px] font-medium text-[#5B6777] mb-1">
                                Specifications (Optional)
                              </label>
                              <input
                                type="text"
                                value={item.specification || ""}
                                onChange={(e) =>
                                  handleUpdateItem(idx, {
                                    specification: e.target.value,
                                  })
                                }
                                placeholder="Size, model, material or details"
                                className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#E4E9EE]"
                              />
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}

                <button
                  type="button"
                  id="add-item-btn"
                  onClick={handleAddItem}
                  className="w-full py-2.5 rounded-xl border border-dashed border-[#0D6E66]/40 hover:border-[#0D6E66] bg-[#EAF8F3]/50 hover:bg-[#EAF8F3] text-[#0D6E66] font-semibold inline-flex items-center justify-center gap-1.5 transition"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Another Item</span>
                </button>
              </div>
            )}
          </div>

          {/* SECTION 3: TAX, DISCOUNT & TERMS */}
          <div className="rounded-2xl bg-white border border-[#E4E9EE] overflow-hidden shadow-2xs">
            <button
              type="button"
              onClick={() => toggleSection("tax")}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 transition"
            >
              <div className="flex items-center gap-3">
                <div
                  className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                    openSection === "tax"
                      ? "bg-[#0D6E66] text-white"
                      : "bg-[#F4F7F8] text-slate-600"
                  }`}
                >
                  <Calculator className="w-3.5 h-3.5" />
                </div>
                <span className="font-outfit font-bold text-sm text-slate-900">
                  3. Tax, Discount &amp; Terms
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[11px] text-[#5B6777] font-medium">
                  {taxSummary}
                </span>
                {openSection === "tax" ? (
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                )}
              </div>
            </button>

            {openSection === "tax" && (
              <div className="px-4 pb-4 pt-2 border-t border-slate-100 space-y-3.5">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="font-semibold text-slate-700">
                        Discount
                      </label>
                      <div className="flex bg-[#F4F7F8] rounded-md p-0.5 border border-[#E4E9EE] text-[10px] font-semibold">
                        <button
                          type="button"
                          onClick={() =>
                            updateDoc({ overallDiscountType: "percent" })
                          }
                          className={`px-1.5 py-0.5 rounded ${
                            doc.overallDiscountType !== "fixed"
                              ? "bg-white text-slate-900 shadow-2xs"
                              : "text-slate-500"
                          }`}
                        >
                          %
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateDoc({ overallDiscountType: "fixed" })
                          }
                          className={`px-1.5 py-0.5 rounded ${
                            doc.overallDiscountType === "fixed"
                              ? "bg-white text-slate-900 shadow-2xs"
                              : "text-slate-500"
                          }`}
                        >
                          {doc.currency.symbol}
                        </button>
                      </div>
                    </div>
                    <input
                      type="number"
                      min="0"
                      value={doc.overallDiscountValue || 0}
                      onChange={(e) =>
                        updateDoc({
                          overallDiscountValue: parseFloat(e.target.value) || 0,
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-[#F7F9FA] border border-[#E4E9EE] font-mono font-semibold"
                    />
                  </div>

                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">
                      Delivery / Shipping Fee
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={doc.shippingFee || 0}
                      onChange={(e) =>
                        updateDoc({
                          shippingFee: parseFloat(e.target.value) || 0,
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-[#F7F9FA] border border-[#E4E9EE] font-mono font-semibold"
                    />
                  </div>
                </div>

                {/* Taxes */}
                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <div className="flex items-center justify-between">
                    <label className="font-semibold text-slate-700">
                      Tax / GST
                    </label>
                    <button
                      type="button"
                      onClick={handleAddTax}
                      className="text-[11px] font-semibold text-[#0D6E66] inline-flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Tax</span>
                    </button>
                  </div>

                  {doc.taxes.map((t, idx) => (
                    <div key={t.id || idx} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={t.name}
                        onChange={(e) => {
                          const newTaxes = doc.taxes.map((tx, i) =>
                            i === idx ? { ...tx, name: e.target.value } : tx
                          );
                          updateDoc({ taxes: newTaxes });
                        }}
                        className="flex-1 px-3 py-1.5 rounded-xl bg-[#F7F9FA] border border-[#E4E9EE]"
                      />
                      <div className="flex items-center gap-1 w-24">
                        <input
                          type="number"
                          min="0"
                          max="100"
                          value={t.rate}
                          onChange={(e) => {
                            const newTaxes = doc.taxes.map((tx, i) =>
                              i === idx
                                ? {
                                    ...tx,
                                    rate: parseFloat(e.target.value) || 0,
                                  }
                                : tx
                            );
                            updateDoc({ taxes: newTaxes });
                          }}
                          className="w-full px-2 py-1.5 rounded-xl bg-[#F7F9FA] border border-[#E4E9EE] font-mono font-semibold text-center"
                        />
                        <span className="text-slate-500">%</span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          updateDoc({
                            taxes: doc.taxes.filter((_, i) => i !== idx),
                          })
                        }
                        className="text-slate-400 hover:text-rose-600 p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                {/* Notes & Optional Terms */}
                <div className="pt-2 border-t border-slate-100 space-y-2.5">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Note on Document
                    </label>
                    <textarea
                      rows={2}
                      value={doc.notes ?? ""}
                      onChange={(e) => updateDoc({ notes: e.target.value })}
                      placeholder="Optional note for your customer..."
                      className="w-full px-3 py-2 rounded-xl bg-[#F7F9FA] border border-[#E4E9EE]"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowTermsList((prev) => !prev)}
                    className="text-xs font-semibold text-[#0D6E66] hover:underline"
                  >
                    {showTermsList
                      ? "Hide Terms & Conditions"
                      : `Edit Terms & Conditions (${doc.termsAndConditions?.length || 0})`}
                  </button>

                  {showTermsList && (
                    <div className="space-y-1.5 pt-1">
                      {(doc.termsAndConditions || []).map((term, idx) => (
                        <div key={idx} className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={term}
                            onChange={(e) => {
                              const next = [...(doc.termsAndConditions || [])];
                              next[idx] = e.target.value;
                              updateDoc({ termsAndConditions: next });
                            }}
                            className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#F7F9FA] border border-[#E4E9EE] text-[11px]"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              updateDoc({
                                termsAndConditions: (
                                  doc.termsAndConditions || []
                                ).filter((_, i) => i !== idx),
                              })
                            }
                            className="text-slate-400 hover:text-rose-600 p-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                      <div className="flex items-center gap-1.5 pt-1">
                        <input
                          type="text"
                          value={newTermText}
                          onChange={(e) => setNewTermText(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleAddTerm();
                            }
                          }}
                          placeholder="Add another term..."
                          className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#F7F9FA] border border-[#E4E9EE]"
                        />
                        <button
                          type="button"
                          onClick={handleAddTerm}
                          className="px-3 py-1.5 rounded-lg bg-[#0D6E66] text-white font-semibold"
                        >
                          Add
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* SECTION 4: DELIVERY CHALLAN & DESIGN OPTIONS */}
          <div className="rounded-2xl bg-white border border-[#E4E9EE] overflow-hidden shadow-2xs">
            <button
              type="button"
              onClick={() => toggleSection("options")}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 transition"
            >
              <div className="flex items-center gap-3">
                <div
                  className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                    openSection === "options"
                      ? "bg-[#0D6E66] text-white"
                      : "bg-[#F4F7F8] text-slate-600"
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                </div>
                <span className="font-outfit font-bold text-sm text-slate-900">
                  4. Delivery &amp; Design Options
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[11px] text-[#5B6777] font-medium max-w-[110px] truncate">
                  {theme.isCustomImported ? theme.name : "Upload .docx"}
                </span>
                {openSection === "options" ? (
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                )}
              </div>
            </button>

            {openSection === "options" && (
              <div className="px-4 pb-4 pt-2 border-t border-slate-100 space-y-4">
                {/* Delivery Challan Dispatch Fields */}
                <div className="space-y-2.5">
                  <span className="font-semibold text-slate-800 block">
                    Delivery Challan Info (Optional)
                  </span>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[#5B6777] mb-1">
                        Vehicle / Bilty #
                      </label>
                      <input
                        type="text"
                        value={doc.deliveryDetails?.vehicleNo || ""}
                        onChange={(e) =>
                          updateDoc({
                            deliveryDetails: {
                              ...doc.deliveryDetails,
                              vehicleNo: e.target.value,
                            },
                          })
                        }
                        placeholder="Optional"
                        className="w-full px-3 py-2 rounded-xl bg-[#F7F9FA] border border-[#E4E9EE] font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[#5B6777] mb-1">
                        Driver / Carrier
                      </label>
                      <input
                        type="text"
                        value={doc.deliveryDetails?.driverName || ""}
                        onChange={(e) =>
                          updateDoc({
                            deliveryDetails: {
                              ...doc.deliveryDetails,
                              driverName: e.target.value,
                            },
                          })
                        }
                        placeholder="Optional"
                        className="w-full px-3 py-2 rounded-xl bg-[#F7F9FA] border border-[#E4E9EE]"
                      />
                    </div>
                  </div>
                </div>

                {/* Template & Currency */}
                <div className="pt-3 border-t border-slate-100 space-y-2.5">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        Uploaded Template
                      </label>
                      {templates.some((t) => t.isCustomImported) ? (
                        <select
                          value={theme.id}
                          onChange={(e) => {
                            const tpl = templates.find(
                              (t) => t.id === e.target.value
                            );
                            if (tpl) {
                              onUpdateTheme(tpl);
                              const slot =
                                tpl.targetDocType && tpl.targetDocType !== "all"
                                  ? tpl.targetDocType
                                  : undefined;
                              updateDoc({
                                templateId: tpl.id,
                                templateIds: slot
                                  ? {
                                      ...(doc.templateIds || {}),
                                      [slot]: tpl.id,
                                    }
                                  : doc.templateIds,
                                themeColor: tpl.primaryColor,
                              });
                            }
                          }}
                          className="w-full px-3 py-2 rounded-xl bg-[#F7F9FA] border border-[#E4E9EE] font-medium text-slate-900"
                        >
                          {templates
                            .filter((t) => t.isCustomImported)
                            .map((tpl) => (
                              <option key={tpl.id} value={tpl.id}>
                                {tpl.name}
                              </option>
                            ))}
                        </select>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onOpenTemplateImporter?.()}
                          className="w-full px-3 py-2 rounded-xl bg-[#EAF8F3] hover:bg-[#D5F0E6] border border-[#C5EBE0] font-semibold text-[#073B3A] inline-flex items-center justify-center gap-1.5 transition"
                        >
                          <UploadCloud className="w-3.5 h-3.5 text-[#0D6E66]" />
                          <span>Upload .docx</span>
                        </button>
                      )}
                    </div>

                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        Currency
                      </label>
                      <select
                        value={doc.currency.code}
                        onChange={(e) => {
                          const curr =
                            DEFAULT_CURRENCIES[e.target.value] ||
                            DEFAULT_CURRENCIES.PKR;
                          updateDoc({ currency: curr });
                        }}
                        className="w-full px-3 py-2 rounded-xl bg-[#F7F9FA] border border-[#E4E9EE] font-medium text-slate-900"
                      >
                        <option value="PKR">PKR (Rs.)</option>
                        <option value="USD">USD ($)</option>
                        <option value="EUR">EUR (€)</option>
                        <option value="AED">AED</option>
                        <option value="SAR">SAR</option>
                        <option value="GBP">GBP (£)</option>
                      </select>
                    </div>
                  </div>

                  {onOpenTemplateImporter && (
                    <button
                      type="button"
                      id="sidebar-upload-docx-btn"
                      onClick={() => onOpenTemplateImporter()}
                      className="w-full py-2 px-3 rounded-xl bg-[#EAF8F3] hover:bg-[#D7F3E9] border border-[#C5EBE0] text-[#073B3A] font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition"
                    >
                      <UploadCloud className="w-3.5 h-3.5 text-[#0D6E66]" />
                      <span>Upload Word (.docx) Template</span>
                    </button>
                  )}
                </div>

                {/* Accent Swatches */}
                <div>
                  <label className="block text-[#5B6777] mb-1.5">
                    Brand Colour
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {THEME_COLORS.map((c) => (
                      <button
                        key={c.hex}
                        type="button"
                        onClick={() => {
                          onUpdateTheme({ ...theme, primaryColor: c.hex });
                          updateDoc({ themeColor: c.hex });
                        }}
                        className="w-6 h-6 rounded-full flex items-center justify-center transition hover:scale-110"
                        style={{ backgroundColor: c.hex }}
                        title={c.name}
                      >
                        {theme.primaryColor === c.hex && (
                          <Check className="w-3.5 h-3.5 text-white" />
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
