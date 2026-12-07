"use client";

import React from "react";
import { CompanyProfile, TemplateTheme } from "@/types";
import {
  Plus,
  Check,
  Edit3,
  Trash2,
  MapPin,
  Phone,
  Mail,
  Landmark,
  UploadCloud,
} from "lucide-react";

interface CompaniesViewProps {
  companies: CompanyProfile[];
  activeCompany: CompanyProfile;
  templates?: TemplateTheme[];
  onSelectCompany: (companyId: string) => void;
  onOpenCompanyModal: () => void;
  onManageTemplates?: (companyId: string) => void;
  onDeleteCompany: (companyId: string) => Promise<void>;
}

export const CompaniesView: React.FC<CompaniesViewProps> = ({
  companies,
  activeCompany,
  templates = [],
  onSelectCompany,
  onOpenCompanyModal,
  onManageTemplates,
  onDeleteCompany,
}) => {
  return (
    <div className="flex-1 overflow-y-auto">
      <div className="max-w-5xl mx-auto px-5 sm:px-8 py-8 space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-outfit text-2xl font-bold text-slate-900 tracking-tight">
              Company Profiles
            </h1>
            <p className="text-sm text-[#5B6777] mt-0.5">
              Manage your business entities, letterheads, bank details and 3
              linked Word (.docx) templates (Quotation, Invoice &amp; Delivery
              Challan).
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenCompanyModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0D6E66] hover:bg-[#095952] text-white font-semibold text-xs shadow-sm transition self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>Add / Edit Companies</span>
          </button>
        </div>

        {/* Empty State or Company Cards Grid */}
        {companies.length === 0 ? (
          <div className="rounded-3xl bg-white border border-[#DCE6EC] p-10 text-center space-y-4 shadow-2xs">
            <div className="w-14 h-14 rounded-2xl bg-[#EAF8F3] text-[#0D6E66] font-bold text-xl flex items-center justify-center mx-auto">
              +
            </div>
            <div className="max-w-md mx-auto space-y-1.5">
              <h2 className="font-outfit text-xl font-bold text-slate-900">
                No Company Profiles Yet
              </h2>
              <p className="text-sm text-[#5B6777]">
                Add your business profile manually or upload a Word (.docx)
                template to start creating Quotations, Invoices and Delivery
                Challans.
              </p>
            </div>
            <div className="pt-1">
              <button
                type="button"
                onClick={onOpenCompanyModal}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0D6E66] hover:bg-[#095952] text-white font-semibold text-xs shadow-sm transition"
              >
                <Plus className="w-4 h-4" />
                <span>Add Company Profile</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {companies.map((comp) => {
              const isActive = comp.id === activeCompany.id;
              const hasQt = Boolean(
                comp.linkedTemplates?.quotation &&
                  templates.some(
                    (t) =>
                      t.id === comp.linkedTemplates?.quotation &&
                      t.isCustomImported
                  )
              );
              const hasInv = Boolean(
                comp.linkedTemplates?.invoice &&
                  templates.some(
                    (t) =>
                      t.id === comp.linkedTemplates?.invoice &&
                      t.isCustomImported
                  )
              );
              const hasDc = Boolean(
                comp.linkedTemplates?.dc &&
                  templates.some(
                    (t) =>
                      t.id === comp.linkedTemplates?.dc && t.isCustomImported
                  )
              );

              return (
                <div
                  key={comp.id}
                  className={`rounded-2xl bg-white p-6 border transition flex flex-col justify-between gap-5 ${
                    isActive
                      ? "border-[#0D6E66] ring-2 ring-[#0D6E66]/15"
                      : "border-[#E4E9EE] hover:border-[#C5EBE0]"
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-[#EAF8F3] text-[#0D6E66] font-bold text-base flex items-center justify-center shrink-0">
                          {comp.name.charAt(0)}
                        </div>
                        <div className="min-w-0">
                          <h2 className="font-outfit text-base font-bold text-slate-900 truncate">
                            {comp.name}
                          </h2>
                          {comp.tagline && (
                            <p className="text-xs text-[#5B6777] truncate">
                              {comp.tagline}
                            </p>
                          )}
                        </div>
                      </div>

                      {isActive && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#EAF8F3] text-[#0D6E66] text-[11px] font-semibold shrink-0">
                          <Check className="w-3.5 h-3.5" />
                          <span>Active</span>
                        </span>
                      )}
                    </div>

                    <div className="space-y-1.5 text-xs text-[#5B6777] pt-1">
                      {comp.address && (
                        <p className="flex items-center gap-2">
                          <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="truncate">{comp.address}</span>
                        </p>
                      )}
                      {comp.phone && (
                        <p className="flex items-center gap-2">
                          <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>{comp.phone}</span>
                        </p>
                      )}
                      {comp.email && (
                        <p className="flex items-center gap-2">
                          <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="truncate">{comp.email}</span>
                        </p>
                      )}
                      {comp.bankDetails?.bankName && (
                        <p className="flex items-center gap-2 text-slate-700 font-medium">
                          <Landmark className="w-3.5 h-3.5 text-[#109E78] shrink-0" />
                          <span className="truncate">
                            {comp.bankDetails.bankName}
                            {comp.bankDetails.accountNumber
                              ? ` • A/C ${comp.bankDetails.accountNumber}`
                              : ""}
                          </span>
                        </p>
                      )}
                      {comp.ntnNumber && (
                        <p className="font-mono text-[11px] font-semibold text-slate-700 pt-0.5">
                          NTN: {comp.ntnNumber}
                        </p>
                      )}
                    </div>

                    {/* Linked 3-Template Status Pills */}
                    <div className="pt-2 space-y-1.5">
                      <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 block">
                        Linked Templates
                      </span>
                      <div className="flex flex-wrap gap-1.5 text-[11px]">
                        {[
                          { label: "Quotation", uploaded: hasQt },
                          { label: "Invoice", uploaded: hasInv },
                          { label: "Challan (DC)", uploaded: hasDc },
                        ].map((slot) => (
                          <span
                            key={slot.label}
                            className={`px-2.5 py-1 rounded-lg font-semibold border ${
                              slot.uploaded
                                ? "bg-[#EAF8F3] border-[#C5EBE0] text-[#073B3A]"
                                : "bg-slate-50 border-slate-200 text-slate-500"
                            }`}
                          >
                            {slot.uploaded ? "✓ " : ""}
                            {slot.label}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectCompany(comp.id);
                          onOpenCompanyModal();
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F4F7F8] hover:bg-[#EAF0F2] text-slate-700 text-xs font-semibold transition"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>

                      {onManageTemplates && (
                        <button
                          type="button"
                          onClick={() => onManageTemplates(comp.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#EAF8F3] hover:bg-[#D5F0E6] text-[#073B3A] text-xs font-semibold transition"
                        >
                          <UploadCloud className="w-3.5 h-3.5 text-[#0D6E66]" />
                          <span>3 Templates</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => onDeleteCompany(comp.id)}
                        className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
                        title="Delete Company"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    {!isActive && (
                      <button
                        type="button"
                        onClick={() => onSelectCompany(comp.id)}
                        className="px-3.5 py-1.5 rounded-xl bg-[#0D6E66] hover:bg-[#095952] text-white text-xs font-semibold transition"
                      >
                        Set Active
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
