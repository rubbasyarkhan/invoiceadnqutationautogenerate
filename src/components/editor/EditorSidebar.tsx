"use client";

import React, { useState } from "react";
import { InvoiceDocument, TemplateTheme, LineItem } from "@/types";
import { AIPromptBox } from "./AIPromptBox";
import {
  calculateLineItem,
  extractSerialCore,
  recalculateDocument,
  DEFAULT_CURRENCIES,
} from "@/lib/math-engine";
import {
  ListPlus,
  User,
  FileText,
  Trash2,
  Plus,
  Palette,
  Check,
  Truck,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
} from "lucide-react";

interface EditorSidebarProps {
  document: InvoiceDocument;
  theme: TemplateTheme;
  templates: TemplateTheme[];
  onUpdateDocument: (doc: InvoiceDocument) => void;
  onUpdateTheme: (theme: TemplateTheme) => void;
  onGenerateAI: (prompt: string) => Promise<void>;
  isGeneratingAI: boolean;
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
  onGenerateAI,
  isGeneratingAI,
}) => {
  const [activeTab, setActiveTab] = useState<
    "items" | "client" | "meta" | "style"
  >("items");
  const [expandedItemIds, setExpandedItemIds] = useState<
    Record<string, boolean>
  >({});
  const [isDcOpen, setIsDcOpen] = useState<boolean>(true);
  const [isTermsOpen, setIsTermsOpen] = useState<boolean>(false);
  const [newTermText, setNewTermText] = useState("");

  const updateDoc = (updatedPartial: Partial<InvoiceDocument>) => {
    const recalculated = recalculateDocument({
      ...doc,
      ...updatedPartial,
    });
    onUpdateDocument(recalculated);
  };

  const toggleItemDetails = (key: string) => {
    setExpandedItemIds((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleAddItem = () => {
    const nextIdx = doc.items.length + 1;
    const newId = `item_${Date.now()}`;
    const newItem: LineItem = {
      id: newId,
      serialNo: nextIdx,
      itemCode: `SN-${nextIdx.toString().padStart(3, "0")}`,
      description: "",
      specification: "",
      quantity: 1,
      unit: "pcs",
      unitPrice: 0,
      discountPercent: 0,
      total: 0,
      remarks: "Delivered in Good Order",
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

  return (
    <div className="flex flex-col h-full bg-[#F4F7F8] border-r border-[#E4E9EE] overflow-hidden">
      {/* Top Status & Aligned Master Serial Card */}
      <div className="px-4 pt-4 pb-3 space-y-3 bg-white border-b border-[#E4E9EE]">
        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-[#EAF8F3] border border-[#C5EBE0]">
          <div className="flex items-center gap-2.5 min-w-0">
            <CheckCircle2 className="w-4 h-4 text-[#109E78] shrink-0" />
            <div className="leading-tight min-w-0">
              <span className="text-xs font-bold text-[#073B3A] block">
                3-in-1 Set Synchronized
              </span>
              <span className="text-[11px] text-[#0D6E66] font-mono truncate block">
                {doc.quotationNo} • {doc.invoiceNo} • {doc.dcNo}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <label
              htmlFor="aligned-serial-input"
              className="text-[11px] font-semibold text-[#073B3A]"
            >
              Serial:
            </label>
            <input
              type="text"
              id="aligned-serial-input"
              value={doc.serialNumber}
              onChange={(e) =>
                updateDoc({ serialNumber: extractSerialCore(e.target.value) })
              }
              className="w-24 px-2.5 py-1 rounded-lg bg-white border border-[#C5EBE0] text-[#073B3A] font-mono font-bold text-xs focus:outline-none focus:border-[#0D6E66]"
              title="Master Set Serial Number"
            />
          </div>
        </div>

        {/* Organized Section Tabs */}
        <div className="grid grid-cols-4 gap-1 bg-[#F4F7F8] p-1 rounded-xl border border-[#E4E9EE] text-xs">
          {[
            {
              id: "items",
              label: `Items (${doc.items.length})`,
              icon: ListPlus,
            },
            { id: "client", label: "Buyer & DC", icon: User },
            { id: "meta", label: "Taxes & Terms", icon: FileText },
            { id: "style", label: "Style", icon: Palette },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as any)}
                className={`py-2 px-2 rounded-lg flex items-center justify-center gap-1.5 transition ${
                  active
                    ? "bg-[#073B3A] text-white font-semibold shadow-sm"
                    : "text-[#5B6777] hover:text-slate-900 font-medium"
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable Form Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
        {/* TAB 1: LINE ITEMS */}
        {activeTab === "items" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-outfit text-sm font-bold text-slate-900">
                  Line Items & Materials
                </h2>
                <p className="text-[11px] text-[#5B6777]">
                  Shared across Quotation, Invoice & Delivery Challan
                </p>
              </div>
              <button
                type="button"
                id="add-item-btn"
                onClick={handleAddItem}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0D6E66] hover:bg-[#095952] text-white font-semibold shadow-sm transition"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Item</span>
              </button>
            </div>

            <div className="space-y-2.5">
              {doc.items.map((item, idx) => {
                const rowKey = item.id || String(idx);
                const isExpanded = Boolean(expandedItemIds[rowKey]);

                return (
                  <div
                    key={rowKey}
                    className="p-3.5 rounded-2xl bg-white border border-[#E4E9EE] space-y-3 transition hover:border-[#CBD5E1]"
                  >
                    {/* Row Header */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded-md bg-[#EAF8F3] text-[#073B3A] font-mono font-bold text-[11px]">
                          #{idx + 1}
                        </span>
                        <input
                          type="text"
                          value={item.itemCode || ""}
                          onChange={(e) =>
                            handleUpdateItem(idx, { itemCode: e.target.value })
                          }
                          placeholder="Serial / Part Code"
                          className="w-32 px-2.5 py-1 rounded-lg bg-[#F4F7F8] border border-[#E4E9EE] font-mono text-[11px] font-semibold text-slate-700 focus:outline-none focus:bg-white focus:border-[#0D6E66]"
                          title="Aligned Item Serial / Part Code"
                        />
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => toggleItemDetails(rowKey)}
                          className="px-2 py-1 rounded-lg text-[11px] font-medium text-[#5B6777] hover:text-slate-900 hover:bg-slate-100 inline-flex items-center gap-1 transition"
                        >
                          <span>{isExpanded ? "Less" : "Specs & DC"}</span>
                          {isExpanded ? (
                            <ChevronUp className="w-3 h-3" />
                          ) : (
                            <ChevronDown className="w-3 h-3" />
                          )}
                        </button>

                        {doc.items.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(idx)}
                            className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                            title="Delete Item"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Primary Description */}
                    <div>
                      <input
                        type="text"
                        value={item.description}
                        onChange={(e) =>
                          handleUpdateItem(idx, { description: e.target.value })
                        }
                        placeholder="Item or service description..."
                        className="w-full px-3 py-2 rounded-xl bg-[#F4F7F8] border border-[#E4E9EE] text-slate-900 font-semibold focus:outline-none focus:bg-white focus:border-[#0D6E66]"
                      />
                    </div>

                    {/* Qty, Unit, Rate Grid */}
                    <div className="grid grid-cols-12 gap-2">
                      <div className="col-span-3">
                        <label className="text-[10.5px] font-semibold text-[#5B6777] block mb-1">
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
                          className="w-full px-2.5 py-1.5 rounded-xl bg-[#F4F7F8] border border-[#E4E9EE] text-slate-900 font-mono font-semibold text-center focus:outline-none focus:bg-white focus:border-[#0D6E66]"
                        />
                      </div>

                      <div className="col-span-3">
                        <label className="text-[10.5px] font-semibold text-[#5B6777] block mb-1">
                          Unit
                        </label>
                        <input
                          type="text"
                          value={item.unit}
                          onChange={(e) =>
                            handleUpdateItem(idx, { unit: e.target.value })
                          }
                          placeholder="pcs"
                          className="w-full px-2.5 py-1.5 rounded-xl bg-[#F4F7F8] border border-[#E4E9EE] text-slate-800 font-medium text-center focus:outline-none focus:bg-white focus:border-[#0D6E66]"
                        />
                      </div>

                      <div className="col-span-6">
                        <label className="text-[10.5px] font-semibold text-[#5B6777] block mb-1">
                          Unit Rate ({doc.currency.code})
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
                          className="w-full px-3 py-1.5 rounded-xl bg-[#F4F7F8] border border-[#E4E9EE] text-slate-900 font-mono font-semibold text-right focus:outline-none focus:bg-white focus:border-[#0D6E66]"
                        />
                      </div>
                    </div>

                    {/* Collapsible Extra Details: Specs, Line Discount %, DC Condition */}
                    {isExpanded && (
                      <div className="pt-2.5 border-t border-slate-100 space-y-2.5">
                        {theme.showSpecifications && (
                          <div>
                            <label className="block text-[10.5px] font-semibold text-[#5B6777] mb-1">
                              Technical Specifications
                            </label>
                            <input
                              type="text"
                              value={item.specification || ""}
                              onChange={(e) =>
                                handleUpdateItem(idx, {
                                  specification: e.target.value,
                                })
                              }
                              placeholder="e.g. 3-Phase, 1440 RPM, IP55 Enclosure"
                              className="w-full px-3 py-1.5 rounded-xl bg-[#F4F7F8] border border-[#E4E9EE] text-slate-700 focus:outline-none focus:bg-white focus:border-[#0D6E66]"
                            />
                          </div>
                        )}

                        <div className="grid grid-cols-12 gap-2">
                          <div className="col-span-4">
                            <label className="block text-[10.5px] font-semibold text-[#5B6777] mb-1">
                              Line Disc %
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
                              className="w-full px-2.5 py-1.5 rounded-xl bg-[#F4F7F8] border border-[#E4E9EE] text-slate-800 font-mono text-center focus:outline-none focus:bg-white focus:border-[#0D6E66]"
                            />
                          </div>

                          <div className="col-span-8">
                            <label className="block text-[10.5px] font-semibold text-[#5B6777] mb-1">
                              DC Challan Condition / Remarks
                            </label>
                            <input
                              type="text"
                              value={item.remarks || ""}
                              onChange={(e) =>
                                handleUpdateItem(idx, {
                                  remarks: e.target.value,
                                })
                              }
                              placeholder="Delivered in Good Order"
                              className="w-full px-3 py-1.5 rounded-xl bg-[#F4F7F8] border border-[#E4E9EE] text-slate-700 focus:outline-none focus:bg-white focus:border-[#0D6E66]"
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 2: BUYER & DELIVERY CHALLAN DETAILS */}
        {activeTab === "client" && (
          <div className="space-y-3.5">
            {/* Buyer Card */}
            <div className="p-4 rounded-2xl bg-white border border-[#E4E9EE] space-y-3">
              <h2 className="font-outfit text-sm font-bold text-slate-900">
                Buyer / Client Information
              </h2>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">
                  Company / Buyer Name *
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
                  placeholder="e.g. Millat Engineering Works"
                  className="w-full px-3 py-2 rounded-xl bg-[#F4F7F8] border border-[#E4E9EE] text-slate-900 font-semibold focus:outline-none focus:bg-white focus:border-[#0D6E66]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[#5B6777] font-medium mb-1">
                    Contact Person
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
                    placeholder="Mr. Tariq Mehmood"
                    className="w-full px-3 py-2 rounded-xl bg-[#F4F7F8] border border-[#E4E9EE] text-slate-900 focus:outline-none focus:bg-white focus:border-[#0D6E66]"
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
                    placeholder="+92 321 0000000"
                    className="w-full px-3 py-2 rounded-xl bg-[#F4F7F8] border border-[#E4E9EE] text-slate-900 focus:outline-none focus:bg-white focus:border-[#0D6E66]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[#5B6777] font-medium mb-1">
                  Address
                </label>
                <input
                  type="text"
                  value={doc.client.address || ""}
                  onChange={(e) =>
                    updateDoc({
                      client: { ...doc.client, address: e.target.value },
                    })
                  }
                  placeholder="Plot 88, Sundar Industrial Estate, Lahore"
                  className="w-full px-3 py-2 rounded-xl bg-[#F4F7F8] border border-[#E4E9EE] text-slate-900 focus:outline-none focus:bg-white focus:border-[#0D6E66]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[#5B6777] font-medium mb-1">
                    Email (Optional)
                  </label>
                  <input
                    type="email"
                    value={doc.client.email || ""}
                    onChange={(e) =>
                      updateDoc({
                        client: { ...doc.client, email: e.target.value },
                      })
                    }
                    placeholder="buyer@client.com"
                    className="w-full px-3 py-2 rounded-xl bg-[#F4F7F8] border border-[#E4E9EE] text-slate-900 focus:outline-none focus:bg-white focus:border-[#0D6E66]"
                  />
                </div>

                <div>
                  <label className="block text-[#5B6777] font-medium mb-1">
                    Buyer NTN (Optional)
                  </label>
                  <input
                    type="text"
                    value={doc.client.ntnNumber || ""}
                    onChange={(e) =>
                      updateDoc({
                        client: { ...doc.client, ntnNumber: e.target.value },
                      })
                    }
                    placeholder="Optional"
                    className="w-full px-3 py-2 rounded-xl bg-[#F4F7F8] border border-[#E4E9EE] text-slate-900 font-mono focus:outline-none focus:bg-white focus:border-[#0D6E66]"
                  />
                </div>
              </div>
            </div>

            {/* Collapsible Delivery Challan Dispatch Card */}
            <div className="rounded-2xl bg-white border border-[#E4E9EE] overflow-hidden">
              <button
                type="button"
                onClick={() => setIsDcOpen((prev) => !prev)}
                className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-slate-50 transition"
              >
                <div className="flex items-center gap-2">
                  <Truck className="w-4 h-4 text-[#0D6E66]" />
                  <span className="font-outfit text-sm font-bold text-slate-900">
                    Delivery Challan (DC) Dispatch Details
                  </span>
                </div>
                {isDcOpen ? (
                  <ChevronUp className="w-4 h-4 text-slate-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                )}
              </button>

              {isDcOpen && (
                <div className="px-4 pb-4 pt-1 space-y-3 border-t border-slate-100">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[#5B6777] font-medium mb-1">
                        Dispatch Carrier
                      </label>
                      <input
                        type="text"
                        value={doc.deliveryDetails?.dispatchThrough || ""}
                        onChange={(e) =>
                          updateDoc({
                            deliveryDetails: {
                              ...doc.deliveryDetails,
                              dispatchThrough: e.target.value,
                            },
                          })
                        }
                        placeholder="Company Transport"
                        className="w-full px-3 py-2 rounded-xl bg-[#F4F7F8] border border-[#E4E9EE] text-slate-900 focus:outline-none focus:bg-white focus:border-[#0D6E66]"
                      />
                    </div>

                    <div>
                      <label className="block text-[#5B6777] font-medium mb-1">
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
                        placeholder="e.g. LEA-2026"
                        className="w-full px-3 py-2 rounded-xl bg-[#F4F7F8] border border-[#E4E9EE] text-slate-900 font-mono focus:outline-none focus:bg-white focus:border-[#0D6E66]"
                      />
                    </div>

                    <div>
                      <label className="block text-[#5B6777] font-medium mb-1">
                        Driver Name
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
                        className="w-full px-3 py-2 rounded-xl bg-[#F4F7F8] border border-[#E4E9EE] text-slate-900 focus:outline-none focus:bg-white focus:border-[#0D6E66]"
                      />
                    </div>

                    <div>
                      <label className="block text-[#5B6777] font-medium mb-1">
                        Dispatch Date
                      </label>
                      <input
                        type="date"
                        value={
                          doc.deliveryDetails?.deliveryDate || doc.issueDate
                        }
                        onChange={(e) =>
                          updateDoc({
                            deliveryDetails: {
                              ...doc.deliveryDetails,
                              deliveryDate: e.target.value,
                            },
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-[#F4F7F8] border border-[#E4E9EE] text-slate-900 focus:outline-none focus:bg-white focus:border-[#0D6E66]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[#5B6777] font-medium mb-1">
                      Site / Warehouse Delivery Address (Optional override)
                    </label>
                    <input
                      type="text"
                      value={doc.deliveryDetails?.deliveryAddress || ""}
                      onChange={(e) =>
                        updateDoc({
                          deliveryDetails: {
                            ...doc.deliveryDetails,
                            deliveryAddress: e.target.value,
                          },
                        })
                      }
                      placeholder="Uses Buyer Address if left blank"
                      className="w-full px-3 py-2 rounded-xl bg-[#F4F7F8] border border-[#E4E9EE] text-slate-900 focus:outline-none focus:bg-white focus:border-[#0D6E66]"
                    />
                  </div>

                  <div>
                    <label className="block text-[#5B6777] font-medium mb-1">
                      DC Receiving Declaration
                    </label>
                    <textarea
                      rows={2}
                      value={doc.dcNotes || ""}
                      onChange={(e) => updateDoc({ dcNotes: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-[#F4F7F8] border border-[#E4E9EE] text-slate-900 focus:outline-none focus:bg-white focus:border-[#0D6E66]"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: DATES, TAXES, DISCOUNTS & TERMS */}
        {activeTab === "meta" && (
          <div className="space-y-3.5">
            {/* Dates & Reference Card */}
            <div className="p-4 rounded-2xl bg-white border border-[#E4E9EE] space-y-3">
              <h2 className="font-outfit text-sm font-bold text-slate-900">
                Dates & Reference
              </h2>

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
                    placeholder="PO-2026-104"
                    className="w-full px-2.5 py-2 rounded-xl bg-[#F4F7F8] border border-[#E4E9EE] text-slate-900 font-mono focus:outline-none focus:bg-white focus:border-[#0D6E66]"
                  />
                </div>

                <div>
                  <label className="block text-[#5B6777] font-medium mb-1">
                    Issue Date
                  </label>
                  <input
                    type="date"
                    value={doc.issueDate}
                    onChange={(e) => updateDoc({ issueDate: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-xl bg-[#F4F7F8] border border-[#E4E9EE] text-slate-900 focus:outline-none"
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
                    className="w-full px-2.5 py-2 rounded-xl bg-[#F4F7F8] border border-[#E4E9EE] text-slate-900 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Discounts, Taxes & Freight Card */}
            <div className="p-4 rounded-2xl bg-white border border-[#E4E9EE] space-y-3.5">
              <h2 className="font-outfit text-sm font-bold text-slate-900">
                Discounts, Taxes & Freight
              </h2>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-semibold text-slate-700">
                      Overall Discount
                    </label>
                    <div className="flex bg-[#F4F7F8] rounded-lg p-0.5 border border-[#E4E9EE] text-[10px] font-semibold">
                      <button
                        type="button"
                        onClick={() =>
                          updateDoc({ overallDiscountType: "percent" })
                        }
                        className={`px-1.5 py-0.5 rounded ${
                          doc.overallDiscountType !== "fixed"
                            ? "bg-white text-slate-900 shadow-sm"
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
                            ? "bg-white text-slate-900 shadow-sm"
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
                    className="w-full px-3 py-2 rounded-xl bg-[#F4F7F8] border border-[#E4E9EE] text-slate-900 font-mono font-semibold focus:outline-none focus:bg-white focus:border-[#0D6E66]"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-700 block mb-1">
                    Shipping / Freight ({doc.currency.code})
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
                    className="w-full px-3 py-2 rounded-xl bg-[#F4F7F8] border border-[#E4E9EE] text-slate-900 font-mono font-semibold focus:outline-none focus:bg-white focus:border-[#0D6E66]"
                  />
                </div>
              </div>

              {/* Taxes List */}
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-semibold text-slate-700">
                    Sales Tax / GST
                  </label>
                  <button
                    type="button"
                    onClick={handleAddTax}
                    className="text-[11px] font-semibold text-[#0D6E66] hover:text-[#073B3A] inline-flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Tax</span>
                  </button>
                </div>

                {doc.taxes.length === 0 && (
                  <p className="text-[11px] text-slate-400">
                    No tax applied (0%). Click &ldquo;Add Tax&rdquo; to include
                    GST.
                  </p>
                )}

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
                      className="flex-1 px-3 py-1.5 rounded-xl bg-[#F4F7F8] border border-[#E4E9EE] text-slate-900 font-medium focus:outline-none"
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
                        className="w-full px-2.5 py-1.5 rounded-xl bg-[#F4F7F8] border border-[#E4E9EE] text-slate-900 font-mono font-semibold text-center focus:outline-none"
                      />
                      <span className="text-slate-500 font-semibold">%</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const newTaxes = doc.taxes.filter((_, i) => i !== idx);
                        updateDoc({ taxes: newTaxes });
                      }}
                      className="text-slate-400 hover:text-rose-600 p-1"
                      title="Remove Tax"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Collapsible Notes & Terms Card */}
            <div className="rounded-2xl bg-white border border-[#E4E9EE] overflow-hidden">
              <button
                type="button"
                onClick={() => setIsTermsOpen((prev) => !prev)}
                className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-slate-50 transition"
              >
                <span className="font-outfit text-sm font-bold text-slate-900">
                  Remarks & Terms ({doc.termsAndConditions?.length || 0})
                </span>
                {isTermsOpen ? (
                  <ChevronUp className="w-4 h-4 text-slate-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                )}
              </button>

              {isTermsOpen && (
                <div className="px-4 pb-4 pt-2 space-y-3 border-t border-slate-100">
                  <div>
                    <label className="block text-[#5B6777] font-medium mb-1">
                      Special Remarks / Notes
                    </label>
                    <textarea
                      value={doc.notes ?? ""}
                      onChange={(e) => updateDoc({ notes: e.target.value })}
                      rows={2}
                      placeholder="Additional remarks..."
                      className="w-full px-3 py-2 rounded-xl bg-[#F4F7F8] border border-[#E4E9EE] text-slate-900 focus:outline-none focus:bg-white focus:border-[#0D6E66]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-[#5B6777] font-medium">
                      Terms & Conditions
                    </label>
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
                          className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#F4F7F8] border border-[#E4E9EE] text-slate-800 text-[11px]"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const next = (
                              doc.termsAndConditions || []
                            ).filter((_, i) => i !== idx);
                            updateDoc({ termsAndConditions: next });
                          }}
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
                        placeholder="Add new term..."
                        className="flex-1 px-2.5 py-1.5 rounded-lg bg-[#F4F7F8] border border-[#E4E9EE] text-xs"
                      />
                      <button
                        type="button"
                        onClick={handleAddTerm}
                        className="px-3 py-1.5 rounded-lg bg-[#0D6E66] text-white font-semibold text-xs"
                      >
                        Add
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: STYLE & TEMPLATE OPTIONS */}
        {activeTab === "style" && (
          <div className="space-y-3.5 bg-white p-4 rounded-2xl border border-[#E4E9EE]">
            <h2 className="font-outfit text-sm font-bold text-slate-900">
              Template & Visual Styling
            </h2>

            {/* Template Selector */}
            <div className="space-y-1.5">
              <label className="block text-[#5B6777] font-medium">
                Active Pre-Built Template
              </label>
              <div className="grid grid-cols-1 gap-2">
                {templates.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      onUpdateTheme(tpl);
                      updateDoc({
                        templateId: tpl.id,
                        themeColor: tpl.primaryColor,
                      });
                    }}
                    className={`p-3 rounded-xl border text-left flex items-center justify-between transition ${
                      theme.id === tpl.id
                        ? "bg-[#EAF8F3] border-[#0D6E66] font-semibold"
                        : "bg-[#F4F7F8] border-[#E4E9EE] hover:bg-slate-100"
                    }`}
                  >
                    <div>
                      <p className="font-semibold text-slate-900 text-xs">
                        {tpl.name}
                      </p>
                      <p className="text-[11px] text-[#5B6777] line-clamp-1">
                        {tpl.description || "Unified 3-in-1 Layout"}
                      </p>
                    </div>
                    {theme.id === tpl.id && (
                      <Check className="w-4 h-4 text-[#0D6E66] shrink-0" />
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Accent Color */}
            <div>
              <label className="block text-[#5B6777] font-medium mb-1.5">
                Accent Colour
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
                    className="w-7 h-7 rounded-full flex items-center justify-center transition hover:scale-110 shadow-sm"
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

            {/* Column & Section Toggles */}
            <div className="pt-2 border-t border-slate-100 space-y-2">
              <label className="block text-[#5B6777] font-medium">
                Visible Columns & Sections
              </label>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                {[
                  { key: "showItemCode", label: "Serial / Part Code" },
                  { key: "showSpecifications", label: "Technical Specs" },
                  { key: "showLineDiscount", label: "Line Discount %" },
                  { key: "showBankDetails", label: "Bank Details" },
                  { key: "showSignatureStamp", label: "Sign & Stamp" },
                  { key: "showTerms", label: "Terms & Conditions" },
                ].map((opt) => (
                  <label
                    key={opt.key}
                    className="flex items-center gap-2 p-2 rounded-xl bg-[#F4F7F8] border border-[#E4E9EE] cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean((theme as any)[opt.key])}
                      onChange={(e) =>
                        onUpdateTheme({
                          ...theme,
                          [opt.key]: e.target.checked,
                        })
                      }
                      className="rounded accent-[#0D6E66]"
                    />
                    <span className="font-medium text-slate-700">
                      {opt.label}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            {/* Currency */}
            <div>
              <label className="block text-[#5B6777] font-medium mb-1">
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
                className="w-full px-3 py-2 rounded-xl bg-[#F4F7F8] border border-[#E4E9EE] text-slate-900 font-semibold focus:outline-none"
              >
                <option value="PKR">
                  Pakistani Rupee (Rs. / PKR) — Lakhs & Crores
                </option>
                <option value="USD">US Dollar ($ / USD)</option>
                <option value="AED">UAE Dirham (AED)</option>
                <option value="SAR">Saudi Riyal (SAR)</option>
                <option value="EUR">Euro (€ / EUR)</option>
                <option value="GBP">British Pound (£ / GBP)</option>
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Docked AI Assistant Bar (Matches Concept 1 Left Bottom Panel) */}
      <div className="p-3.5 bg-white border-t border-[#E4E9EE]">
        <AIPromptBox
          onGenerate={onGenerateAI}
          isGenerating={isGeneratingAI}
          companyName={doc.company.name}
        />
      </div>
    </div>
  );
};
