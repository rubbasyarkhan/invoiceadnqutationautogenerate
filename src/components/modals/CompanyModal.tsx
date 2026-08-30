"use client";

import React, { useState } from "react";
import { CompanyProfile } from "@/types";
import { X, Building2, Plus, Trash2, Check, ShieldCheck, Edit3 } from "lucide-react";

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

  if (!isOpen) return null;

  const currentComp = companies.find((c) => c.id === selectedCompId) || companies[0];

  const handleStartEdit = (comp?: CompanyProfile) => {
    if (comp) {
      setForm({ ...comp, defaultTerms: comp.defaultTerms ? [...comp.defaultTerms] : [] });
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
      email: form.email || "",
      website: form.website || "",
      ntnNumber: form.ntnNumber || "",
      strnNumber: form.strnNumber || "",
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
            <Building2 className="w-5 h-5 text-indigo-600" />
            <h2 className="text-lg font-bold text-slate-900">
              Company Profiles & Branding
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
                  Registered Companies
                </span>
                <button
                  type="button"
                  onClick={() => handleStartEdit()}
                  className="flex items-center space-x-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition shadow"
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
                          ? "bg-indigo-50/70 border-indigo-500 ring-2 ring-indigo-200"
                          : "bg-slate-50 border-slate-200 hover:bg-slate-100"
                      }`}
                    >
                      <div className="flex items-start justify-between">
                        <div>
                          <h3 className="font-bold text-sm text-slate-900">{comp.name}</h3>
                          <p className="text-xs text-slate-500 line-clamp-1">{comp.tagline || comp.address}</p>
                          {comp.ntnNumber && (
                            <p className="text-[11px] font-mono font-bold text-slate-700 mt-1">
                              NTN: {comp.ntnNumber}
                            </p>
                          )}
                        </div>
                        {isActive && (
                          <span className="w-5 h-5 rounded-full bg-indigo-600 text-white flex items-center justify-center">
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
                  <div className="flex justify-between items-center">
                    <div>
                      <h4 className="font-bold text-base text-slate-900">{currentComp.name}</h4>
                      <p className="text-xs text-slate-500">{currentComp.address}</p>
                    </div>
                    <div className="flex items-center space-x-2">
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
                        className="px-4 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow"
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
                  <label className="block text-slate-700 font-bold mb-1">Company Name *</label>
                  <input
                    type="text"
                    required
                    value={form.name || ""}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g. Naim Engineering Concerns"
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-bold focus:outline-none focus:bg-white focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-medium mb-1">Tagline</label>
                  <input
                    type="text"
                    value={form.tagline || ""}
                    onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                    placeholder="e.g. Precision Engineering & Industrial Machinery"
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 focus:outline-none focus:bg-white focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-medium mb-1">Phone</label>
                  <input
                    type="text"
                    value={form.phone || ""}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="+92 300 1234567"
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 focus:outline-none focus:bg-white focus:border-indigo-500"
                  />
                </div>

                <div className="col-span-2">
                  <label className="block text-slate-700 font-medium mb-1">Address / Plot Number</label>
                  <input
                    type="text"
                    value={form.address || ""}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                    placeholder="e.g. Plot 43, Industrial Area, Kot Lakhpat, Lahore"
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 focus:outline-none focus:bg-white focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-medium mb-1">NTN Number (Optional)</label>
                  <input
                    type="text"
                    value={form.ntnNumber || ""}
                    onChange={(e) => setForm({ ...form, ntnNumber: e.target.value })}
                    placeholder="4198234-7"
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 focus:outline-none focus:bg-white focus:border-indigo-500 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-medium mb-1">Email</label>
                  <input
                    type="email"
                    value={form.email || ""}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="info@naimengineering.pk"
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 focus:outline-none focus:bg-white focus:border-indigo-500"
                  />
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
                  className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold shadow"
                >
                  Save Company
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
