"use client";

import React, { useState } from "react";
import { InvoiceDocument, TemplateTheme, LineItem } from "@/types";
import { AIPromptBox } from "./AIPromptBox";
import {
  calculateLineItem,
  recalculateDocument,
  DEFAULT_CURRENCIES,
} from "@/lib/math-engine";
import {
  ListPlus,
  User,
  Settings2,
  FileText,
  Trash2,
  Plus,
  Palette,
  Check,
  ChevronDown,
  Layers,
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
  { name: "Indigo (Modern)", hex: "#4f46e5" },
  { name: "Slate (Classic)", hex: "#1e293b" },
  { name: "Emerald (Finance)", hex: "#059669" },
  { name: "Sky (Industrial)", hex: "#0284c7" },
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
  const [activeTab, setActiveTab] = useState<"items" | "client" | "meta" | "style">("items");

  const updateDoc = (updatedPartial: Partial<InvoiceDocument>) => {
    const recalculated = recalculateDocument({
      ...doc,
      ...updatedPartial,
    });
    onUpdateDocument(recalculated);
  };

  const handleAddItem = () => {
    const newItem: LineItem = {
      id: `item_${Date.now()}`,
      itemCode: `ITM-${(doc.items.length + 1).toString().padStart(3, "0")}`,
      description: "",
      specification: "",
      quantity: 1,
      unit: "pcs",
      unitPrice: 0,
      discountPercent: 0,
      total: 0,
    };
    updateDoc({ items: [...doc.items, newItem] });
  };

  const handleUpdateItem = (index: number, updatedFields: Partial<LineItem>) => {
    const newItems = [...doc.items];
    newItems[index] = calculateLineItem({
      ...newItems[index],
      ...updatedFields,
    });
    updateDoc({ items: newItems });
  };

  const handleRemoveItem = (index: number) => {
    if (doc.items.length <= 1) return;
    const newItems = doc.items.filter((_, i) => i !== index);
    updateDoc({ items: newItems });
  };

  return (
    <div className="flex flex-col h-full bg-slate-50 border-r border-slate-200 overflow-hidden">
      {/* Top AI & Voice Section */}
      <div className="p-4 sm:p-5 border-b border-slate-200 bg-white shadow-sm">
        <AIPromptBox
          onGenerate={onGenerateAI}
          isGenerating={isGeneratingAI}
          companyName={doc.company.name}
        />
      </div>

      {/* Tabs Navigation */}
      <div className="flex border-b border-slate-200 bg-slate-100 text-xs font-bold">
        <button
          type="button"
          onClick={() => setActiveTab("items")}
          className={`flex-1 py-3 px-2 text-center border-b-2 transition flex items-center justify-center space-x-1.5 ${
            activeTab === "items"
              ? "border-indigo-600 text-indigo-700 bg-white font-black"
              : "border-transparent text-slate-600 hover:text-slate-900"
          }`}
        >
          <ListPlus className="w-4 h-4" />
          <span>Items ({doc.items.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("client")}
          className={`flex-1 py-3 px-2 text-center border-b-2 transition flex items-center justify-center space-x-1.5 ${
            activeTab === "client"
              ? "border-indigo-600 text-indigo-700 bg-white font-black"
              : "border-transparent text-slate-600 hover:text-slate-900"
          }`}
        >
          <User className="w-4 h-4" />
          <span>Buyer</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("meta")}
          className={`flex-1 py-3 px-2 text-center border-b-2 transition flex items-center justify-center space-x-1.5 ${
            activeTab === "meta"
              ? "border-indigo-600 text-indigo-700 bg-white font-black"
              : "border-transparent text-slate-600 hover:text-slate-900"
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>Taxes & Terms</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("style")}
          className={`flex-1 py-3 px-2 text-center border-b-2 transition flex items-center justify-center space-x-1.5 ${
            activeTab === "style"
              ? "border-indigo-600 text-indigo-700 bg-white font-black"
              : "border-transparent text-slate-600 hover:text-slate-900"
          }`}
        >
          <Palette className="w-4 h-4" />
          <span>Style</span>
        </button>
      </div>

      {/* Tab Contents */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 text-xs">
        {activeTab === "items" && (
          <div className="space-y-3.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-800 uppercase tracking-wider text-xs">
                Line Items & Materials
              </span>
              <button
                type="button"
                onClick={handleAddItem}
                className="flex items-center space-x-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold shadow transition"
              >
                <Plus className="w-4 h-4" />
                <span>Add New Item</span>
              </button>
            </div>

            {/* Items List Cards */}
            <div className="space-y-3">
              {doc.items.map((item, idx) => (
                <div
                  key={item.id || idx}
                  className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-2.5 relative hover:border-slate-300 transition"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-slate-500 text-xs">
                      Item #{idx + 1}
                    </span>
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
                      className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-semibold focus:outline-none focus:bg-white focus:border-indigo-500"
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
                        className="w-full px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 text-xs focus:outline-none focus:bg-white focus:border-indigo-500"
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
                        className="w-full px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-mono font-bold text-center focus:outline-none focus:bg-white focus:border-indigo-500"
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
                        className="w-full px-2 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-semibold text-center focus:outline-none focus:bg-white focus:border-indigo-500"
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
                        className="w-full px-2 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-mono font-bold text-right focus:outline-none focus:bg-white focus:border-indigo-500"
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
                        className="w-full px-2 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-mono text-center focus:outline-none focus:bg-white focus:border-indigo-500"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === "client" && (
          <div className="space-y-3.5 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
            <span className="font-bold text-slate-900 uppercase tracking-wider text-xs block">
              Client / Buyer Details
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
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-semibold focus:outline-none focus:bg-white focus:border-indigo-500"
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
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 focus:outline-none focus:bg-white focus:border-indigo-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-700 font-medium mb-1">Phone / Mobile</label>
                <input
                  type="text"
                  value={doc.client.phone || ""}
                  onChange={(e) =>
                    updateDoc({
                      client: { ...doc.client, phone: e.target.value },
                    })
                  }
                  placeholder="+92 321 0000000"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 focus:outline-none focus:bg-white focus:border-indigo-500"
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
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 focus:outline-none focus:bg-white focus:border-indigo-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-slate-700 font-medium mb-1">Address / Location</label>
              <input
                type="text"
                value={doc.client.address || ""}
                onChange={(e) =>
                  updateDoc({
                    client: { ...doc.client, address: e.target.value },
                  })
                }
                placeholder="Plot 88, Sundar Industrial Estate, Lahore"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 focus:outline-none focus:bg-white focus:border-indigo-500"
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
                placeholder="3298412-1"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 focus:outline-none focus:bg-white focus:border-indigo-500 font-mono"
              />
            </div>
          </div>
        )}

        {activeTab === "meta" && (
          <div className="space-y-3.5 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
            <span className="font-bold text-slate-900 uppercase tracking-wider text-xs block">
              Taxes, Discounts & Remarks
            </span>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-700 font-bold mb-1">Document #</label>
                <input
                  type="text"
                  value={doc.docNumber}
                  onChange={(e) => updateDoc({ docNumber: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-mono font-bold focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">Ref / RFQ #</label>
                <input
                  type="text"
                  value={doc.referenceNo || ""}
                  onChange={(e) => updateDoc({ referenceNo: e.target.value })}
                  placeholder="RFQ-994"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-mono focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">Date</label>
                <input
                  type="date"
                  value={doc.issueDate}
                  onChange={(e) => updateDoc({ issueDate: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-medium mb-1">Validity</label>
                <input
                  type="date"
                  value={doc.validUntil || ""}
                  onChange={(e) => updateDoc({ validUntil: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 focus:outline-none"
                />
              </div>
            </div>

            {/* Discount & Shipping */}
            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100">
              <div>
                <label className="text-[11px] font-bold text-slate-700 block mb-1">
                  Overall Discount (%)
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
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
              <label className="text-[11px] font-bold text-slate-700 block">
                Sales Tax / GST Rates
              </label>
              {doc.taxes.map((t, idx) => (
                <div key={idx} className="flex items-center space-x-2">
                  <input
                    type="text"
                    value={t.name}
                    onChange={(e) => {
                      const newTaxes = [...doc.taxes];
                      newTaxes[idx].name = e.target.value;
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
                        const newTaxes = [...doc.taxes];
                        newTaxes[idx].rate = parseFloat(e.target.value) || 0;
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
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            {/* Remarks */}
            <div className="pt-2 border-t border-slate-100">
              <label className="block text-slate-700 font-bold mb-1">Special Remarks / Notes</label>
              <textarea
                value={doc.notes || ""}
                onChange={(e) => updateDoc({ notes: e.target.value })}
                rows={2}
                placeholder="Additional notes for client..."
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-xs focus:outline-none"
              />
            </div>
          </div>
        )}

        {activeTab === "style" && (
          <div className="space-y-3.5 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
            <span className="font-bold text-slate-900 uppercase tracking-wider text-xs block">
              Layout & Visual Styling
            </span>

            {/* Template Selector */}
            <div>
              <label className="block text-slate-700 font-bold mb-1.5">Template Layout</label>
              <div className="grid grid-cols-1 gap-2">
                {templates.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      onUpdateTheme(tpl);
                      updateDoc({ templateId: tpl.id, themeColor: tpl.primaryColor });
                    }}
                    className={`p-3 rounded-xl border text-left flex items-start justify-between transition ${
                      theme.id === tpl.id
                        ? "bg-indigo-50 border-indigo-500 ring-2 ring-indigo-200 font-bold"
                        : "bg-slate-50 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    <div>
                      <p className="font-bold text-slate-900 text-xs">{tpl.name}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">
                        {tpl.description || "Custom Layout"}
                      </p>
                    </div>
                    {theme.id === tpl.id && (
                      <Check className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Accent Color */}
            <div>
              <label className="block text-slate-700 font-bold mb-1.5">Color Accent</label>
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

            {/* Currency */}
            <div>
              <label className="block text-slate-700 font-bold mb-1.5">Currency Format</label>
              <select
                value={doc.currency.code}
                onChange={(e) => {
                  const curr = DEFAULT_CURRENCIES[e.target.value] || DEFAULT_CURRENCIES.PKR;
                  updateDoc({ currency: curr });
                }}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-bold focus:outline-none"
              >
                <option value="PKR">Pakistani Rupee (₨ / PKR) - Lakhs & Crores</option>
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
