"use client";

import React, { useState, useEffect } from "react";
import { CompanyProfile } from "@/types";
import { X, Building2, Plus, Trash2, Check, Edit3 } from "lucide-react";

interface CompanyModalProps {
  isOpen: boolean;
  onClose: () => void;
  companies: CompanyProfile[];
  activeCompanyId: string;
  onSelectCompany: (id: string) => void;
  onSaveCompany: (company: CompanyProfile) => Promise<void>;
  onDeleteCompany: (id: string) => Promise<void>;
}

export const CompanyModal: React.FC<CompanyModalProps> = ({
  isOpen,
  onClose,
  companies,
  activeCompanyId,
  onSelectCompany,
  onSaveCompany,
  onDeleteCompany,
}) => {
  const [selectedCompId, setSelectedCompId] = useState<string>(activeCompanyId);
  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [form, setForm] = useState<Partial<CompanyProfile>>({});
  const [newTerm, setNewTerm] = useState<string>("");

  useEffect(() => {
    setSelectedCompId(activeCompanyId);
  }, [activeCompanyId, isOpen]);

  if (!isOpen) return null;

  const currentComp =
    companies.find((c) => c.id === selectedCompId) || companies[0];

  const handleStartEdit = (comp?: CompanyProfile) => {
    if (comp) {
      setForm({
        ...comp,
        bankDetails: { ...(comp.bankDetails || {}) },
        defaultTerms: comp.defaultTerms ? [...comp.defaultTerms] : [],
      });
    } else {
      setForm({
        id: `comp_${Date.now()}`,
        name: "",
        tagline: "",
        phone: "",
        email: "",
        address: "",
        city: "",
        country: "Pakistan",
        ntnNumber: "",
        strnNumber: "",
        bankDetails: {
          bankName: "",
          accountTitle: "",
          accountNumber: "",
          iban: "",
        },
        defaultCurrency: "PKR",
        signatoryTitle: "Authorized Signatory",
        defaultTerms: [
          "Validity: 15 days from issuance.",
          "Payment: 50% advance, 50% on delivery.",
        ],
      });
    }
    setIsEditing(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name?.trim()) return;

    const saved: CompanyProfile = {
      id: form.id || `comp_${Date.now()}`,
      name: form.name.trim(),
      tagline: form.tagline || "",
      logoUrl: form.logoUrl || "",
      address: form.address || "",
      city: form.city || "",
      country: form.country || "Pakistan",
      phone: form.phone || "",
      whatsapp: form.whatsapp || form.phone || "",
      email: form.email || "",
      website: form.website || "",
      ntnNumber: form.ntnNumber || "",
      strnNumber: form.strnNumber || "",
      bankDetails: form.bankDetails?.bankName
        ? {
            bankName: form.bankDetails.bankName || "",
            accountTitle: form.bankDetails.accountTitle || "",
            accountNumber: form.bankDetails.accountNumber || "",
            iban: form.bankDetails.iban || "",
          }
        : undefined,
      isDefault: Boolean(form.isDefault),
      defaultCurrency: form.defaultCurrency || "PKR",
      signatoryTitle: form.signatoryTitle || "Authorized Signatory",
      signatureUrl: form.signatureUrl || "",
      digitalStampUrl: form.digitalStampUrl || "",
      defaultTerms: form.defaultTerms || [],
      defaultNotes: form.defaultNotes || "",
    };

    await onSaveCompany(saved);
    setSelectedCompId(saved.id);
    setIsEditing(false);
  };

  const handleAddTerm = () => {
    if (!newTerm.trim()) return;
    setForm((prev) => ({
      ...prev,
      defaultTerms: [...(prev.defaultTerms || []), newTerm.trim()],
    }));
    setNewTerm("");
  };

  const handleRemoveTerm = (index: number) => {
    setForm((prev) => ({
      ...prev,
      defaultTerms: (prev.defaultTerms || []).filter((_, i) => i !== index),
    }));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
      <div className="relative w-full max-w-3xl rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
          <div className="flex items-center space-x-2">
            <Building2 className="w-5 h-5 text-teal-700" />
            <h2 className="text-lg font-bold text-slate-900">
              Company Profiles, Banking & Branding
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 hover:bg-slate-200 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 text-slate-900">
          {!isEditing ? (
            <>
              {/* Companies List Selector */}
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Registered Companies ({companies.length})
                </span>
                <button
                  type="button"
                  onClick={() => handleStartEdit()}
                  className="flex items-center space-x-1.5 px-3.5 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold transition shadow"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add New Company</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {companies.map((comp) => {
                  const isActive = comp.id === selectedCompId;
                  return (
                    <div
                      key={comp.id}
                      onClick={() => setSelectedCompId(comp.id)}
                      className={`p-4 rounded-2xl border cursor-pointer transition-all ${
                        isActive
                          ? "bg-teal-50/70 border-teal-600 ring-2 ring-teal-200"
                          : "bg-slate-50 border-slate-200 hover:bg-slate-100"
                      }`}
                    >
                      <div className="flex items-start justify-between">
                        <div>
                          <h3 className="font-bold text-sm text-slate-900">
                            {comp.name}
                          </h3>
                          <p className="text-xs text-slate-500 line-clamp-1">
                            {comp.tagline || comp.address}
                          </p>
                          {comp.ntnNumber && (
                            <p className="text-[11px] font-mono font-bold text-slate-700 mt-1">
                              NTN: {comp.ntnNumber}
                            </p>
                          )}
                        </div>
                        {isActive && (
                          <span className="w-5 h-5 rounded-full bg-teal-700 text-white flex items-center justify-center shrink-0">
                            <Check className="w-3.5 h-3.5" />
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {currentComp && (
                <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
                  <div className="flex flex-wrap justify-between items-center gap-3">
                    <div>
                      <h4 className="font-bold text-base text-slate-900">
                        {currentComp.name}
                      </h4>
                      <p className="text-xs text-slate-500">{currentComp.address}</p>
                    </div>
                    <div className="flex items-center space-x-2">
                      {companies.length > 1 && (
                        <button
                          type="button"
                          onClick={async () => {
                            await onDeleteCompany(currentComp.id);
                          }}
                          className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition flex items-center space-x-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleStartEdit(currentComp)}
                        className="px-3 py-1.5 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold transition flex items-center space-x-1"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectCompany(currentComp.id);
                          onClose();
                        }}
                        className="px-4 py-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold shadow"
                      >
                        Use This Company
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </>
          ) : (
            <form onSubmit={handleSave} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <label className="block text-slate-700 font-bold mb-1">
                    Company Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name || ""}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. Naim Engineering Concerns"
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-bold focus:outline-none focus:bg-white focus:border-teal-600"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-medium mb-1">
                    Tagline
                  </label>
                  <input
                    type="text"
                    value={form.tagline || ""}
                    onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                    placeholder="e.g. Precision Engineering & Industrial Machinery"
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 focus:outline-none focus:bg-white focus:border-teal-600"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-medium mb-1">
                    Signatory Title
                  </label>
                  <input
                    type="text"
                    value={form.signatoryTitle || ""}
                    onChange={(e) =>
                      setForm({ ...form, signatoryTitle: e.target.value })
                    }
                    placeholder="Managing Director / Authorized Signatory"
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 focus:outline-none focus:bg-white focus:border-teal-600"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-medium mb-1">
                    Phone
                  </label>
                  <input
                    type="text"
                    value={form.phone || ""}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="+92 300 1234567"
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 focus:outline-none focus:bg-white focus:border-teal-600"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-medium mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    value={form.email || ""}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="info@company.com"
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 focus:outline-none focus:bg-white focus:border-teal-600"
                  />
                </div>

                <div className="col-span-2">
                  <label className="block text-slate-700 font-medium mb-1">
                    Address / Plot Number
                  </label>
                  <input
                    type="text"
                    value={form.address || ""}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                    placeholder="e.g. Plot 42, Industrial Area, Kot Lakhpat, Lahore"
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 focus:outline-none focus:bg-white focus:border-teal-600"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-medium mb-1">
                    NTN Number (Optional)
                  </label>
                  <input
                    type="text"
                    value={form.ntnNumber || ""}
                    onChange={(e) =>
                      setForm({ ...form, ntnNumber: e.target.value })
                    }
                    placeholder="Optional"
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 focus:outline-none focus:bg-white focus:border-teal-600 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-medium mb-1">
                    STRN / GST Number (Optional)
                  </label>
                  <input
                    type="text"
                    value={form.strnNumber || ""}
                    onChange={(e) =>
                      setForm({ ...form, strnNumber: e.target.value })
                    }
                    placeholder="Optional"
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 focus:outline-none focus:bg-white focus:border-teal-600 font-mono"
                  />
                </div>
              </div>

              {/* Bank Account Details */}
              <div className="pt-3 border-t border-slate-200">
                <span className="font-bold text-slate-800 block mb-2">
                  Bank Account Details (Shown on Quotations & Invoices)
                </span>
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={form.bankDetails?.bankName || ""}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        bankDetails: {
                          ...(form.bankDetails || {}),
                          bankName: e.target.value,
                        },
                      })
                    }
                    placeholder="Bank Name (e.g. Meezan Bank)"
                    className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                  />
                  <input
                    type="text"
                    value={form.bankDetails?.accountTitle || ""}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        bankDetails: {
                          ...(form.bankDetails || {}),
                          accountTitle: e.target.value,
                        },
                      })
                    }
                    placeholder="Account Title"
                    className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200"
                  />
                  <input
                    type="text"
                    value={form.bankDetails?.accountNumber || ""}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        bankDetails: {
                          ...(form.bankDetails || {}),
                          accountNumber: e.target.value,
                        },
                      })
                    }
                    placeholder="Account Number"
                    className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono"
                  />
                  <input
                    type="text"
                    value={form.bankDetails?.iban || ""}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        bankDetails: {
                          ...(form.bankDetails || {}),
                          iban: e.target.value,
                        },
                      })
                    }
                    placeholder="IBAN (e.g. PK89MEZN...)"
                    className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-mono"
                  />
                </div>
              </div>

              {/* Default Terms */}
              <div className="pt-3 border-t border-slate-200 space-y-2">
                <span className="font-bold text-slate-800 block">
                  Default Terms & Conditions
                </span>
                <div className="space-y-1.5">
                  {(form.defaultTerms || []).map((t, idx) => (
                    <div key={idx} className="flex items-center space-x-2">
                      <span className="flex-1 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-700">
                        {t}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveTerm(idx)}
                        className="text-slate-400 hover:text-rose-600 p-1"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
                <div className="flex space-x-2">
                  <input
                    type="text"
                    value={newTerm}
                    onChange={(e) => setNewTerm(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddTerm();
                      }
                    }}
                    placeholder="Add default term..."
                    className="flex-1 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200"
                  />
                  <button
                    type="button"
                    onClick={handleAddTerm}
                    className="px-3.5 py-1.5 rounded-xl bg-slate-900 text-white font-bold"
                  >
                    Add
                  </button>
                </div>
              </div>

              <div className="flex justify-end space-x-2 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="px-4 py-2 rounded-xl bg-slate-200 text-slate-700 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold shadow"
                >
                  Save Company Profile
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
