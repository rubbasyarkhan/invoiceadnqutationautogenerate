"use client";

import React, { useState } from "react";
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
  ChevronDown,
  ChevronRight,
  ArrowRight,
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
  onOpenPreview?: () => void;
  onGenerateAI: (prompt: string) => Promise<void>;
  isGeneratingAI: boolean;
  initialSection?: AccordionSection;
  aiFocusTrigger?: number;
}

export const EditorSidebar: React.FC<EditorSidebarProps> = ({
  document: doc,
  theme,
  templates,
  onUpdateDocument,
  onClearData,
  onOpenPreview,
  onGenerateAI,
  isGeneratingAI,
  aiFocusTrigger = 0,
}) => {
  const [showMoreCustomer, setShowMoreCustomer] = useState(false);
  const [showExtras, setShowExtras] = useState(false);

  // Collect all custom template fields from the active template + any linked uploaded templates
  const detectedTemplateFields = React.useMemo(() => {
    const seen = new Set<string>();
    const out: { key: string; label: string; defaultValue?: string }[] = [];
    const candidateIds = new Set<string>([
      theme.id,
      doc.templateId,
      doc.templateIds?.quotation || "",
      doc.templateIds?.invoice || "",
      doc.templateIds?.dc || "",
    ]);
    const sources: TemplateTheme[] = [
      theme,
      ...templates.filter((t) => t.isCustomImported && candidateIds.has(t.id)),
      ...templates.filter((t) => t.isCustomImported),
    ];
    for (const tpl of sources) {
      for (const f of tpl.docxBlueprint?.detectedTemplateFields || []) {
        if (!seen.has(f.key)) {
          seen.add(f.key);
          out.push(f);
        }
      }
    }
    return out;
  }, [theme, templates, doc.templateId, doc.templateIds]);

  const updateDoc = (updatedPartial: Partial<InvoiceDocument>) => {
    onUpdateDocument(
      recalculateDocument({
        ...doc,
        ...updatedPartial,
      })
    );
  };

  const handleAddItem = () => {
    const nextIdx = doc.items.length + 1;
    const newItem: LineItem = {
      id: `item_${Date.now()}`,
      serialNo: nextIdx,
      itemCode: "",
      description: "",
      specification: "",
      quantity: 1,
      unit: "pcs",
      unitPrice: 0,
      discountPercent: 0,
      total: 0,
      remarks: "",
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
    updateDoc({ items: doc.items.filter((_, i) => i !== index) });
  };

  const handleAddTax = () => {
    updateDoc({
      taxes: [
        ...doc.taxes,
        {
          id: `tax_${Date.now()}`,
          name: "Sales Tax",
          rate: 18,
          amount: 0,
        },
      ],
    });
  };

  return (
    <div className="flex flex-col h-full bg-[#F6F8F9] border-r border-[#E4E9EE] overflow-y-auto overflow-x-hidden">
      <div className="p-3.5 sm:p-4 pb-24 lg:pb-6 space-y-4">
        {/* 1. Compact AI / Voice Bar */}
        <AIPromptBox
          onGenerate={onGenerateAI}
          isGenerating={isGeneratingAI}
          autoFocusTrigger={aiFocusTrigger}
        />

        {/* 2. Customer Details — Always Open & Simple (Only 3 Main Fields) */}
        <div className="rounded-2xl bg-white border border-[#E4E9EE] p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <h3 className="font-outfit font-bold text-sm text-slate-900">
              Customer
            </h3>
            {onClearData && (
              <button
                type="button"
                onClick={onClearData}
                className="text-[11px] font-semibold text-slate-400 hover:text-rose-600 inline-flex items-center gap-1 transition"
                title="Clear all fields"
              >
                <Trash2 className="w-3 h-3" />
                <span>Clear</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Customer / Company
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
                placeholder="e.g. Hanif Textile"
                className="w-full px-3 py-2 rounded-xl bg-[#F7F9FA] border border-[#E4E9EE] text-base sm:text-xs text-slate-900 font-medium focus:outline-none focus:bg-white focus:border-[#0D6E66]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Attention (ATT:)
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
                placeholder="e.g. Mr. Aftab Sab"
                className="w-full px-3 py-2 rounded-xl bg-[#F7F9FA] border border-[#E4E9EE] text-base sm:text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-[#0D6E66]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => setShowMoreCustomer((p) => !p)}
              className="text-[11px] font-semibold text-[#0D6E66] hover:underline inline-flex items-center gap-1"
            >
              {showMoreCustomer ? (
                <ChevronDown className="w-3.5 h-3.5" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5" />
              )}
              <span>
                {showMoreCustomer
                  ? "Hide Dates, Ref # & Designation"
                  : "Dates (QT / INV / DC), Ref # & Designation"}
              </span>
            </button>

            <span className="text-[11px] font-mono text-slate-400">
              {doc.quotationNo} • {doc.invoiceNo} • {doc.dcNo}
            </span>
          </div>

          {showMoreCustomer && (
            <div className="pt-2.5 border-t border-slate-100 space-y-3">
              {/* Separate Dates for Quotation, Invoice & Delivery Challan */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div>
                  <label className="block text-[10.5px] font-semibold text-slate-500 mb-1">
                    Quotation Date
                  </label>
                  <input
                    type="date"
                    value={doc.quotationDate || doc.issueDate}
                    onChange={(e) =>
                      updateDoc({
                        quotationDate: e.target.value,
                        ...(doc.type === "quotation"
                          ? { issueDate: e.target.value }
                          : {}),
                      })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#F7F9FA] border border-[#E4E9EE] text-base sm:text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-[#0D6E66]"
                  />
                </div>
                <div>
                  <label className="block text-[10.5px] font-semibold text-slate-500 mb-1">
                    Invoice Date
                  </label>
                  <input
                    type="date"
                    value={doc.invoiceDate || doc.issueDate}
                    onChange={(e) =>
                      updateDoc({
                        invoiceDate: e.target.value,
                        ...(doc.type === "invoice"
                          ? { issueDate: e.target.value }
                          : {}),
                      })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#F7F9FA] border border-[#E4E9EE] text-base sm:text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-[#0D6E66]"
                  />
                </div>
                <div>
                  <label className="block text-[10.5px] font-semibold text-slate-500 mb-1">
                    Challan (DC) Date
                  </label>
                  <input
                    type="date"
                    value={doc.dcDate || doc.issueDate}
                    onChange={(e) =>
                      updateDoc({
                        dcDate: e.target.value,
                        ...(doc.type === "dc"
                          ? { issueDate: e.target.value }
                          : {}),
                      })
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#F7F9FA] border border-[#E4E9EE] text-base sm:text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-[#0D6E66]"
                  />
                </div>
              </div>

              {/* Separate Editable Ref Numbers */}
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[10.5px] font-semibold text-slate-500 mb-1">
                    Quotation Ref #
                  </label>
                  <input
                    type="text"
                    id="ref-input-quotation"
                    value={doc.quotationNo}
                    onChange={(e) => updateDoc({ quotationNo: e.target.value })}
                    placeholder="e.g. QT-001"
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#F7F9FA] border border-[#E4E9EE] text-base sm:text-xs font-mono font-bold text-slate-900 focus:outline-none focus:bg-white focus:border-[#0D6E66]"
                  />
                </div>
                <div>
                  <label className="block text-[10.5px] font-semibold text-slate-500 mb-1">
                    Invoice Ref #
                  </label>
                  <input
                    type="text"
                    id="ref-input-invoice"
                    value={doc.invoiceNo}
                    onChange={(e) => updateDoc({ invoiceNo: e.target.value })}
                    placeholder="e.g. INV-001"
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#F7F9FA] border border-[#E4E9EE] text-base sm:text-xs font-mono font-bold text-slate-900 focus:outline-none focus:bg-white focus:border-[#0D6E66]"
                  />
                </div>
                <div>
                  <label className="block text-[10.5px] font-semibold text-slate-500 mb-1">
                    Challan Ref #
                  </label>
                  <input
                    type="text"
                    id="ref-input-dc"
                    value={doc.dcNo}
                    onChange={(e) => updateDoc({ dcNo: e.target.value })}
                    placeholder="e.g. DC-001"
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#F7F9FA] border border-[#E4E9EE] text-base sm:text-xs font-mono font-bold text-slate-900 focus:outline-none focus:bg-white focus:border-[#0D6E66]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  Designation / Title
                </label>
                <input
                  type="text"
                  value={doc.client.designation || ""}
                  onChange={(e) =>
                    updateDoc({
                      client: { ...doc.client, designation: e.target.value },
                    })
                  }
                  placeholder="e.g. Electrical Manager"
                  className="w-full px-3 py-2 rounded-xl bg-[#F7F9FA] border border-[#E4E9EE] text-base sm:text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-[#0D6E66]"
                />
              </div>
            </div>
          )}
        </div>

        {/* 2b. Interactive Template Fields (auto-detected from Word file + user can Add or Remove any field) */}
        <div className="rounded-2xl bg-white border border-[#E4E9EE] p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-outfit font-bold text-sm text-slate-900">
                Template Fields
              </h3>
              <p className="text-[10.5px] text-slate-400">
                Add, edit, or remove fields on your document
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {(doc.hiddenTemplateBlockIds?.length || 0) > 0 && (
                <button
                  type="button"
                  onClick={() => updateDoc({ hiddenTemplateBlockIds: [] })}
                  className="text-[11px] font-semibold text-amber-700 hover:underline"
                >
                  Restore ({doc.hiddenTemplateBlockIds!.length})
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  updateDoc({
                    extraCustomFields: [
                      ...(doc.extraCustomFields || []),
                      {
                        id: `extra_${Date.now()}`,
                        label: "",
                        value: "",
                      },
                    ],
                  })
                }
                className="px-2.5 py-1 rounded-lg bg-[#EAF8F3] hover:bg-[#D7F3E9] border border-[#C5EBE0] text-[#073B3A] font-semibold text-[11px] inline-flex items-center gap-1 transition"
              >
                <Plus className="w-3 h-3 text-[#0D6E66]" />
                <span>Add Field</span>
              </button>
            </div>
          </div>

          {detectedTemplateFields.filter(
            (f) =>
              !(doc.hiddenTemplateBlockIds || []).includes(`field_${f.key}`)
          ).length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {detectedTemplateFields
                .filter(
                  (f) =>
                    !(doc.hiddenTemplateBlockIds || []).includes(
                      `field_${f.key}`
                    )
                )
                .map((field) => {
                  const val =
                    doc.customFieldValues?.[field.key] ??
                    field.defaultValue ??
                    "";
                  return (
                    <div key={field.key}>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-semibold text-slate-600">
                          {field.label}
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            updateDoc({
                              hiddenTemplateBlockIds: Array.from(
                                new Set([
                                  ...(doc.hiddenTemplateBlockIds || []),
                                  `field_${field.key}`,
                                ])
                              ),
                            })
                          }
                          title={`Remove ${field.label} from document`}
                          className="text-[10.5px] text-slate-400 hover:text-rose-600 font-semibold transition"
                        >
                          Remove
                        </button>
                      </div>
                      <input
                        type="text"
                        value={val}
                        onChange={(e) =>
                          updateDoc({
                            customFieldValues: {
                              ...(doc.customFieldValues || {}),
                              [field.key]: e.target.value,
                            },
                          })
                        }
                        placeholder={`Enter ${field.label.toLowerCase()}...`}
                        className="w-full px-3 py-2 rounded-xl bg-[#F7F9FA] border border-[#E4E9EE] text-base sm:text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-[#0D6E66]"
                      />
                    </div>
                  );
                })}
            </div>
          )}

          {/* User-Added Extra Custom Fields */}
          {doc.extraCustomFields && doc.extraCustomFields.length > 0 && (
            <div className="space-y-2 pt-1 border-t border-slate-100">
              {doc.extraCustomFields.map((ef, eIdx) => (
                <div key={ef.id} className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={ef.label}
                    onChange={(e) => {
                      const next = [...(doc.extraCustomFields || [])];
                      next[eIdx] = { ...next[eIdx], label: e.target.value };
                      updateDoc({ extraCustomFields: next });
                    }}
                    placeholder="Field name (e.g. P.O. No)"
                    className="w-[42%] px-2.5 py-1.5 rounded-lg bg-[#F7F9FA] border border-[#E4E9EE] text-base sm:text-xs font-semibold text-slate-700 focus:outline-none focus:bg-white focus:border-[#0D6E66]"
                  />
                  <input
                    type="text"
                    value={ef.value}
                    onChange={(e) => {
                      const next = [...(doc.extraCustomFields || [])];
                      next[eIdx] = { ...next[eIdx], value: e.target.value };
                      updateDoc({ extraCustomFields: next });
                    }}
                    placeholder="Value..."
                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[#F7F9FA] border border-[#E4E9EE] text-base sm:text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-[#0D6E66]"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      updateDoc({
                        extraCustomFields: (doc.extraCustomFields || []).filter(
                          (_, i) => i !== eIdx
                        ),
                      })
                    }
                    title="Delete field"
                    className="p-1.5 text-slate-400 hover:text-rose-600 transition shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 3. Items — Always Open, Just Description + Qty + Rate */}
        <div className="rounded-2xl bg-white border border-[#E4E9EE] p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <h3 className="font-outfit font-bold text-sm text-slate-900">
              Items
            </h3>
            <span className="font-mono font-bold text-xs text-[#0D6E66]">
              Total: {formatCurrency(doc.grandTotal, doc.currency)}
            </span>
          </div>

          <div className="space-y-2.5">
            {doc.items.map((item, idx) => (
              <div
                key={item.id || idx}
                className="rounded-xl bg-[#F8FAFB] border border-[#E4E9EE] p-2.5 space-y-2"
              >
                <div className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-md bg-white border border-[#DCE4EC] text-[10.5px] font-bold text-slate-500 flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <input
                    type="text"
                    value={item.description}
                    onChange={(e) =>
                      handleUpdateItem(idx, { description: e.target.value })
                    }
                    placeholder="Item description..."
                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-white border border-[#E4E9EE] text-base sm:text-xs text-slate-900 font-medium focus:outline-none focus:border-[#0D6E66]"
                  />
                  {doc.items.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveItem(idx)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 transition shrink-0"
                      title="Remove item"
                    >
                      <Trash2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2 items-center">
                  <div>
                    <label className="block text-[10px] text-slate-500 mb-0.5">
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
                      className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#E4E9EE] text-base sm:text-xs font-mono font-semibold text-slate-900 focus:outline-none focus:border-[#0D6E66]"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500 mb-0.5">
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
                      className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-[#E4E9EE] text-base sm:text-xs font-mono font-semibold text-slate-900 focus:outline-none focus:border-[#0D6E66]"
                    />
                  </div>
                  <div className="text-right pt-3.5">
                    <span className="font-mono font-bold text-xs text-slate-800">
                      {formatCurrency(item.total, doc.currency)}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            id="add-line-item-btn"
            onClick={handleAddItem}
            className="w-full py-2.5 rounded-xl bg-[#EAF8F3] hover:bg-[#D7F3E9] border border-[#C5EBE0] text-[#073B3A] font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition"
          >
            <Plus className="w-4 h-4 text-[#0D6E66]" />
            <span>Add Item</span>
          </button>
        </div>

        {/* 4. Single Quiet Optional Toggle for Tax, Discount, Note & Currency */}
        <div className="rounded-2xl bg-white border border-[#E4E9EE] overflow-hidden text-xs">
          <button
            type="button"
            onClick={() => setShowExtras((p) => !p)}
            className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-slate-50 transition"
          >
            <span className="font-semibold text-slate-700">
              Tax, Discount, Note &amp; Currency (Optional)
            </span>
            {showExtras ? (
              <ChevronDown className="w-4 h-4 text-slate-400" />
            ) : (
              <ChevronRight className="w-4 h-4 text-slate-400" />
            )}
          </button>

          {showExtras && (
            <div className="px-4 pb-4 pt-2 border-t border-slate-100 space-y-3">
              {/* Discount & Currency */}
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">
                    Discount (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="any"
                    value={doc.overallDiscountValue || 0}
                    onChange={(e) =>
                      updateDoc({
                        overallDiscountType: "percent",
                        overallDiscountValue: parseFloat(e.target.value) || 0,
                      })
                    }
                    className="w-full px-3 py-1.5 rounded-lg bg-[#F7F9FA] border border-[#E4E9EE] text-base sm:text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">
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
                    className="w-full px-3 py-1.5 rounded-lg bg-[#F7F9FA] border border-[#E4E9EE] text-base sm:text-xs font-semibold"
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

              {/* Optional Taxes */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium text-slate-500">
                    Sales Tax
                  </span>
                  <button
                    type="button"
                    onClick={handleAddTax}
                    className="text-[11px] font-semibold text-[#0D6E66] hover:underline"
                  >
                    + Add Tax
                  </button>
                </div>
                {doc.taxes.map((tx, tIdx) => (
                  <div key={tx.id} className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={tx.name}
                      onChange={(e) => {
                        const next = [...doc.taxes];
                        next[tIdx] = { ...next[tIdx], name: e.target.value };
                        updateDoc({ taxes: next });
                      }}
                      className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[#F7F9FA] border border-[#E4E9EE] text-base sm:text-xs"
                    />
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="any"
                      value={tx.rate}
                      onChange={(e) => {
                        const next = [...doc.taxes];
                        next[tIdx] = {
                          ...next[tIdx],
                          rate: parseFloat(e.target.value) || 0,
                        };
                        updateDoc({ taxes: next });
                      }}
                      className="w-16 px-2 py-1.5 rounded-lg bg-[#F7F9FA] border border-[#E4E9EE] text-base sm:text-xs font-mono text-right"
                    />
                    <span className="text-slate-400">%</span>
                    <button
                      type="button"
                      onClick={() =>
                        updateDoc({
                          taxes: doc.taxes.filter((_, i) => i !== tIdx),
                        })
                      }
                      className="p-1 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              {/* Note */}
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  Note
                </label>
                <textarea
                  rows={2}
                  value={doc.notes || ""}
                  onChange={(e) =>
                    updateDoc({ notes: e.target.value, dcNotes: e.target.value })
                  }
                  placeholder="Optional note on document..."
                  className="w-full px-3 py-2 rounded-lg bg-[#F7F9FA] border border-[#E4E9EE] text-base sm:text-xs resize-none"
                />
              </div>
            </div>
          )}
        </div>

        {/* Mobile-Only Next Step CTA to Jump Straight to Preview */}
        {onOpenPreview && (
          <button
            type="button"
            onClick={onOpenPreview}
            className="lg:hidden w-full py-3.5 px-4 rounded-2xl bg-[#0D6E66] hover:bg-[#095952] text-white font-bold text-sm shadow-md inline-flex items-center justify-center gap-2 transition"
          >
            <span>View Document &amp; Download PDF</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
};
