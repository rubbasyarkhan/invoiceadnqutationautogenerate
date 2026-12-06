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
  Link2,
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
  { name: "Teal (Engineering)", hex: "#0f766e" },
  { name: "Slate (Corporate)", hex: "#1e293b" },
  { name: "Emerald (Commercial)", hex: "#059669" },
  { name: "Sky (Industrial)", hex: "#0284c7" },
  { name: "Blue (Classic)", hex: "#1d4ed8" },
  { name: "Rose (Bold)", hex: "#e11d48" },
  { name: "Amber (Warm)", hex: "#d97706" },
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
  const [activeTab, setActiveTab] = useState<"items" | "client" | "meta" | "style">(
    "items"
  );
  const [newTermText, setNewTermText] = useState("");

  const updateDoc = (updatedPartial: Partial<InvoiceDocument>) => {
    const recalculated = recalculateDocument({
      ...doc,
      ...updatedPartial,
    });
    onUpdateDocument(recalculated);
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
      termsAndConditions: [...(doc.termsAndConditions || []), newTermText.trim()],
    });
    setNewTermText("");
  };

  return (
    <div className="flex flex-col h-full bg-slate-50 border-r border-slate-200 overflow-hidden">
      {/* Top AI & Voice Section */}
      <div className="p-4 border-b border-slate-200 bg-white shadow-sm">
        <AIPromptBox
          onGenerate={onGenerateAI}
          isGenerating={isGeneratingAI}
          companyName={doc.company.name}
        />
      </div>

      {/* Aligned Set Serial Strip */}
      <div className="px-4 py-2.5 bg-teal-950 text-white flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center space-x-2">
          <Link2 className="w-3.5 h-3.5 text-teal-300 shrink-0" />
          <span className="font-bold text-teal-100">Aligned Set Serial:</span>
          <input
            type="text"
            id="aligned-serial-input"
            value={doc.serialNumber}
            onChange={(e) =>
              updateDoc({ serialNumber: extractSerialCore(e.target.value) })
            }
            className="w-28 px-2 py-0.5 rounded bg-teal-900 border border-teal-600 text-white font-mono font-bold text-xs focus:outline-none focus:border-amber-400"
            title="Master Serial Number — aligns Quotation, Invoice & DC Challan"
          />
        </div>
        <div className="font-mono text-[11px] text-teal-200 flex items-center space-x-2">
          <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-200">
            {doc.quotationNo}
          </span>
          <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-200">
            {doc.invoiceNo}
          </span>
          <span className="px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-200">
            {doc.dcNo}
          </span>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex border-b border-slate-200 bg-slate-100 text-xs font-bold">
        <button
          type="button"
          onClick={() => setActiveTab("items")}
          className={`flex-1 py-2.5 px-2 text-center border-b-2 transition flex items-center justify-center space-x-1.5 ${
            activeTab === "items"
              ? "border-teal-700 text-teal-800 bg-white font-black"
              : "border-transparent text-slate-600 hover:text-slate-900"
          }`}
        >
          <ListPlus className="w-4 h-4" />
          <span>Items ({doc.items.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("client")}
          className={`flex-1 py-2.5 px-2 text-center border-b-2 transition flex items-center justify-center space-x-1.5 ${
            activeTab === "client"
              ? "border-teal-700 text-teal-800 bg-white font-black"
              : "border-transparent text-slate-600 hover:text-slate-900"
          }`}
        >
          <User className="w-4 h-4" />
          <span>Buyer & DC</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("meta")}
          className={`flex-1 py-2.5 px-2 text-center border-b-2 transition flex items-center justify-center space-x-1.5 ${
            activeTab === "meta"
              ? "border-teal-700 text-teal-800 bg-white font-black"
              : "border-transparent text-slate-600 hover:text-slate-900"
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>Taxes & Terms</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("style")}
          className={`flex-1 py-2.5 px-2 text-center border-b-2 transition flex items-center justify-center space-x-1.5 ${
            activeTab === "style"
              ? "border-teal-700 text-teal-800 bg-white font-black"
              : "border-transparent text-slate-600 hover:text-slate-900"
          }`}
        >
          <Palette className="w-4 h-4" />
          <span>Templates</span>
        </button>
      </div>

      {/* Tab Contents */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
        {activeTab === "items" && (
          <div className="space-y-3.5">
            <div className="flex items-center justify-between">
              <div>
                <span className="font-bold text-slate-800 uppercase tracking-wider text-xs block">
                  Shared Line Items & Serials
                </span>
                <span className="text-[11px] text-slate-500">
                  Synced across Quotation, Invoice & DC Challan
                </span>
              </div>
              <button
                type="button"
                id="add-item-btn"
                onClick={handleAddItem}
                className="flex items-center space-x-1.5 px-3.5 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold shadow transition"
              >
                <Plus className="w-4 h-4" />
                <span>Add Item</span>
              </button>
            </div>

            {/* Items List Cards */}
            <div className="space-y-3">
              {doc.items.map((item, idx) => (
                <div
                  key={item.id || idx}
                  className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-2.5 relative hover:border-slate-300 transition"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center space-x-2">
                      <span className="px-2 py-0.5 rounded-md bg-slate-900 text-white font-mono font-bold text-[11px]">
                        Sr. #{idx + 1}
                      </span>
                      <input
                        type="text"
                        value={item.itemCode || ""}
                        onChange={(e) =>
                          handleUpdateItem(idx, { itemCode: e.target.value })
                        }
                        placeholder="Part / Serial Code"
                        className="w-36 px-2 py-1 rounded-lg bg-slate-50 border border-slate-200 font-mono text-[11px] font-bold text-slate-700 focus:outline-none focus:bg-white focus:border-teal-600"
                        title="Item Serial / Part Code (aligned across Quote, Invoice & DC)"
                      />
                    </div>
                    {doc.items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(idx)}
                        className="text-slate-400 hover:text-rose-600 p-1 transition"
                        title="Delete Item"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Item Description *
                    </label>
                    <input
                      type="text"
                      value={item.description}
                      onChange={(e) =>
                        handleUpdateItem(idx, { description: e.target.value })
                      }
                      placeholder="e.g. 5HP Industrial Induction Motor"
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-semibold focus:outline-none focus:bg-white focus:border-teal-600"
                    />
                  </div>

                  {theme.showSpecifications && (
                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 mb-1">
                        Technical Specs (Optional)
                      </label>
                      <input
                        type="text"
                        value={item.specification || ""}
                        onChange={(e) =>
                          handleUpdateItem(idx, { specification: e.target.value })
                        }
                        placeholder="e.g. 3-Phase, 1440 RPM, Class F Insulation"
                        className="w-full px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 text-xs focus:outline-none focus:bg-white focus:border-teal-600"
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-4 gap-2 text-xs">
                    <div>
                      <label className="text-[11px] font-bold text-slate-600 block mb-1">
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
                        className="w-full px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-mono font-bold text-center focus:outline-none focus:bg-white focus:border-teal-600"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] font-bold text-slate-600 block mb-1">
                        Unit
                      </label>
                      <input
                        type="text"
                        value={item.unit}
                        onChange={(e) =>
                          handleUpdateItem(idx, { unit: e.target.value })
                        }
                        placeholder="pcs"
                        className="w-full px-2 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-semibold text-center focus:outline-none focus:bg-white focus:border-teal-600"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] font-bold text-slate-600 block mb-1">
                        Rate ({doc.currency.code})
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
                        className="w-full px-2 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-mono font-bold text-right focus:outline-none focus:bg-white focus:border-teal-600"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] font-bold text-slate-600 block mb-1">
                        Disc %
                      </label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={item.discountPercent || 0}
                        onChange={(e) =>
                          handleUpdateItem(idx, {
                            discountPercent: parseFloat(e.target.value) || 0,
                          })
                        }
                        className="w-full px-2 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-mono text-center focus:outline-none focus:bg-white focus:border-teal-600"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">
                      DC Challan Condition / Remarks
                    </label>
                    <input
                      type="text"
                      value={item.remarks || ""}
                      onChange={(e) =>
                        handleUpdateItem(idx, { remarks: e.target.value })
                      }
                      placeholder="e.g. Delivered in Good Order / Tested"
                      className="w-full px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 text-xs focus:outline-none focus:bg-white focus:border-teal-600"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === "client" && (
          <div className="space-y-4">
            <div className="space-y-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
              <span className="font-bold text-slate-900 uppercase tracking-wider text-xs block">
                Client / Buyer / Consignee Details
              </span>

              <div>
                <label className="block text-slate-700 font-bold mb-1">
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
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-semibold focus:outline-none focus:bg-white focus:border-teal-600"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">
                  Contact Person (Optional)
                </label>
                <input
                  type="text"
                  value={doc.client.contactPerson || ""}
                  onChange={(e) =>
                    updateDoc({
                      client: { ...doc.client, contactPerson: e.target.value },
                    })
                  }
                  placeholder="e.g. Mr. Tariq Mehmood"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 focus:outline-none focus:bg-white focus:border-teal-600"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-medium mb-1">
                    Phone / Mobile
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
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 focus:outline-none focus:bg-white focus:border-teal-600"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-medium mb-1">Email</label>
                  <input
                    type="email"
                    value={doc.client.email || ""}
                    onChange={(e) =>
                      updateDoc({
                        client: { ...doc.client, email: e.target.value },
                      })
                    }
                    placeholder="buyer@client.com"
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 focus:outline-none focus:bg-white focus:border-teal-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">
                  Address / Location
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
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 focus:outline-none focus:bg-white focus:border-teal-600"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">
                  Client NTN (Optional)
                </label>
                <input
                  type="text"
                  value={doc.client.ntnNumber || ""}
                  onChange={(e) =>
                    updateDoc({
                      client: { ...doc.client, ntnNumber: e.target.value },
                    })
                  }
                  placeholder="Leave blank if not applicable"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 focus:outline-none focus:bg-white focus:border-teal-600 font-mono"
                />
              </div>
            </div>

            {/* Delivery Challan (DC) Dispatch Metadata */}
            <div className="space-y-3 bg-white p-4 rounded-2xl border border-sky-200 shadow-sm">
              <div className="flex items-center space-x-1.5">
                <Truck className="w-4 h-4 text-sky-600" />
                <span className="font-bold text-slate-900 uppercase tracking-wider text-xs">
                  Delivery Challan (DC) Dispatch Details
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-medium mb-1">
                    Dispatch Mode / Carrier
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
                    placeholder="Company Transport / By Hand"
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 focus:outline-none focus:bg-white focus:border-sky-500"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-medium mb-1">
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
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-mono focus:outline-none focus:bg-white focus:border-sky-500"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-medium mb-1">
                    Driver / Dispatcher Name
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
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 focus:outline-none focus:bg-white focus:border-sky-500"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-medium mb-1">
                    Dispatch Date
                  </label>
                  <input
                    type="date"
                    value={doc.deliveryDetails?.deliveryDate || doc.issueDate}
                    onChange={(e) =>
                      updateDoc({
                        deliveryDetails: {
                          ...doc.deliveryDetails,
                          deliveryDate: e.target.value,
                        },
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 focus:outline-none focus:bg-white focus:border-sky-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">
                  Warehouse / Site Delivery Address (Optional override)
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
                  placeholder="Defaults to Buyer Address if left empty"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 focus:outline-none focus:bg-white focus:border-sky-500"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">
                  DC Receiving Declaration
                </label>
                <textarea
                  rows={2}
                  value={doc.dcNotes || ""}
                  onChange={(e) => updateDoc({ dcNotes: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 focus:outline-none focus:bg-white focus:border-sky-500"
                />
              </div>
            </div>
          </div>
        )}

        {activeTab === "meta" && (
          <div className="space-y-3.5 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
            <span className="font-bold text-slate-900 uppercase tracking-wider text-xs block">
              Aligned Serials, Taxes & Terms
            </span>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  Master Set Serial #
                </label>
                <input
                  type="text"
                  value={doc.serialNumber}
                  onChange={(e) =>
                    updateDoc({ serialNumber: extractSerialCore(e.target.value) })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-mono font-bold focus:outline-none focus:border-teal-600"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">
                  PO / RFQ Ref #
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
                  placeholder="e.g. PO-2026-104"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-mono focus:outline-none focus:border-teal-600"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">
                  Issue Date
                </label>
                <input
                  type="date"
                  value={doc.issueDate}
                  onChange={(e) => updateDoc({ issueDate: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">
                  Validity / Due Date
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
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 focus:outline-none"
                />
              </div>
            </div>

            {/* Discount & Shipping */}
            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-bold text-slate-700">
                    Overall Discount
                  </label>
                  <div className="flex bg-slate-100 rounded-lg p-0.5 text-[10px] font-bold">
                    <button
                      type="button"
                      onClick={() => updateDoc({ overallDiscountType: "percent" })}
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
                      onClick={() => updateDoc({ overallDiscountType: "fixed" })}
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
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-mono font-bold focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-700 block mb-1">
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
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-mono font-bold focus:outline-none"
                />
              </div>
            </div>

            {/* Taxes */}
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-bold text-slate-700">
                  Sales Tax / GST Rates
                </label>
                <button
                  type="button"
                  onClick={handleAddTax}
                  className="text-[11px] font-bold text-teal-700 hover:text-teal-900 flex items-center space-x-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Tax</span>
                </button>
              </div>
              {doc.taxes.length === 0 && (
                <p className="text-[11px] text-slate-400 italic">
                  No taxes applied (0% tax). Click &ldquo;Add Tax&rdquo; to include GST/Sales Tax.
                </p>
              )}
              {doc.taxes.map((t, idx) => (
                <div key={t.id || idx} className="flex items-center space-x-2">
                  <input
                    type="text"
                    value={t.name}
                    onChange={(e) => {
                      const newTaxes = doc.taxes.map((tx, i) =>
                        i === idx ? { ...tx, name: e.target.value } : tx
                      );
                      updateDoc({ taxes: newTaxes });
                    }}
                    className="flex-1 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-xs font-semibold focus:outline-none"
                  />
                  <div className="flex items-center space-x-1 w-24">
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={t.rate}
                      onChange={(e) => {
                        const newTaxes = doc.taxes.map((tx, i) =>
                          i === idx
                            ? { ...tx, rate: parseFloat(e.target.value) || 0 }
                            : tx
                        );
                        updateDoc({ taxes: newTaxes });
                      }}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-xs font-mono font-bold text-center focus:outline-none"
                    />
                    <span className="text-slate-500 font-bold">%</span>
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

            {/* Remarks */}
            <div className="pt-2 border-t border-slate-100">
              <label className="block text-slate-700 font-bold mb-1">
                Special Remarks / Notes
              </label>
              <textarea
                value={doc.notes ?? ""}
                onChange={(e) => updateDoc({ notes: e.target.value })}
                rows={2}
                placeholder="Additional notes for Quotation & Invoice..."
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-xs focus:outline-none"
              />
            </div>

            {/* Terms & Conditions */}
            <div className="pt-2 border-t border-slate-100 space-y-2">
              <label className="block text-slate-700 font-bold">
                Terms & Conditions
              </label>
              <div className="space-y-1.5">
                {(doc.termsAndConditions || []).map((term, idx) => (
                  <div key={idx} className="flex items-center space-x-1.5">
                    <input
                      type="text"
                      value={term}
                      onChange={(e) => {
                        const next = [...(doc.termsAndConditions || [])];
                        next[idx] = e.target.value;
                        updateDoc({ termsAndConditions: next });
                      }}
                      className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-800 text-[11px]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const next = (doc.termsAndConditions || []).filter(
                          (_, i) => i !== idx
                        );
                        updateDoc({ termsAndConditions: next });
                      }}
                      className="text-slate-400 hover:text-rose-600 p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              <div className="flex items-center space-x-1.5">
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
                  placeholder="Add new term & condition..."
                  className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs"
                />
                <button
                  type="button"
                  onClick={handleAddTerm}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 text-white font-bold text-xs"
                >
                  Add
                </button>
              </div>
            </div>
          </div>
        )}

        {activeTab === "style" && (
          <div className="space-y-3.5 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
            <span className="font-bold text-slate-900 uppercase tracking-wider text-xs block">
              Pre-Built Templates & Visual Theme
            </span>

            {/* Template Selector */}
            <div>
              <label className="block text-slate-700 font-bold mb-1.5">
                Choose Pre-Built Template (Applies to All 3 Documents)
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
                    className={`p-3 rounded-xl border text-left flex items-start justify-between transition ${
                      theme.id === tpl.id
                        ? "bg-teal-50 border-teal-600 ring-2 ring-teal-200 font-bold"
                        : "bg-slate-50 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    <div>
                      <p className="font-bold text-slate-900 text-xs">{tpl.name}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">
                        {tpl.description || "Unified Quotation, Invoice & DC Layout"}
                      </p>
                    </div>
                    {theme.id === tpl.id && (
                      <Check className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Accent Color */}
            <div>
              <label className="block text-slate-700 font-bold mb-1.5">
                Brand Accent Color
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
                    className="w-8 h-8 rounded-full flex items-center justify-center transition shadow-md hover:scale-110"
                    style={{ backgroundColor: c.hex }}
                    title={c.name}
                  >
                    {theme.primaryColor === c.hex && (
                      <Check className="w-4 h-4 text-white" />
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Column & Section Toggles */}
            <div className="pt-2 border-t border-slate-100 space-y-2">
              <label className="block text-slate-700 font-bold">
                Template Sections & Columns
              </label>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                {[
                  { key: "showItemCode", label: "Serial / Part Code" },
                  { key: "showSpecifications", label: "Technical Specs" },
                  { key: "showLineDiscount", label: "Item Discount %" },
                  { key: "showBankDetails", label: "Bank Details" },
                  { key: "showSignatureStamp", label: "Sign & Stamp" },
                  { key: "showTerms", label: "Terms & Conditions" },
                ].map((opt) => (
                  <label
                    key={opt.key}
                    className="flex items-center space-x-2 p-2 rounded-lg bg-slate-50 border border-slate-200 cursor-pointer"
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
                      className="rounded text-teal-700"
                    />
                    <span className="font-semibold text-slate-700">{opt.label}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Currency */}
            <div>
              <label className="block text-slate-700 font-bold mb-1.5">
                Currency Format
              </label>
              <select
                value={doc.currency.code}
                onChange={(e) => {
                  const curr =
                    DEFAULT_CURRENCIES[e.target.value] || DEFAULT_CURRENCIES.PKR;
                  updateDoc({ currency: curr });
                }}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-bold focus:outline-none"
              >
                <option value="PKR">
                  Pakistani Rupee (Rs. / PKR) - Lakhs & Crores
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
    </div>
  );
};
