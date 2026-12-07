"use client";

import React from "react";
import { InvoiceDocument, TemplateTheme } from "@/types";
import {
  extractSerialCore,
  formatCurrency,
  recalculateDocument,
} from "@/lib/math-engine";
import { normalizeManualReferenceNumber } from "@/lib/sequence-manager";
import { Phone, Mail, MapPin, Truck } from "lucide-react";

interface TemplateProps {
  document: InvoiceDocument;
  theme: TemplateTheme;
  isEditable?: boolean;
  onUpdateDocument?: (doc: InvoiceDocument) => void;
}

export const EngineeringCorporateTemplate: React.FC<TemplateProps> = ({
  document: doc,
  theme,
  isEditable = true,
  onUpdateDocument,
}) => {
  const { company, client, items, currency, deliveryDetails } = doc;
  const isDC = doc.type === "dc";
  const isInvoice = doc.type === "invoice";
  const primaryColor = theme.primaryColor || "#0f766e";

  const commitUpdate = (partial: Partial<InvoiceDocument>) => {
    if (!onUpdateDocument) return;
    onUpdateDocument(recalculateDocument({ ...doc, ...partial }));
  };

  const handleUpdateCompany = (field: string, value: string) => {
    commitUpdate({ company: { ...doc.company, [field]: value.trim() } });
  };

  const handleUpdateClient = (field: string, value: string) => {
    const clean = value.trim();
    if (field === "companyName") {
      commitUpdate({ client: { ...doc.client, companyName: clean, name: clean } });
    } else {
      commitUpdate({ client: { ...doc.client, [field]: clean } });
    }
  };

  const handleUpdateDocField = (field: string, value: string) => {
    const clean = value.trim();
    if (field === "docNumber") {
      const normalizedRef = normalizeManualReferenceNumber(doc.type, clean);
      if (doc.type === "invoice") {
        commitUpdate({ invoiceNo: normalizedRef });
      } else if (doc.type === "dc") {
        commitUpdate({ dcNo: normalizedRef });
      } else {
        commitUpdate({ quotationNo: normalizedRef });
      }
    } else if (field === "serialNumber") {
      commitUpdate({ serialNumber: extractSerialCore(clean) });
    } else {
      commitUpdate({ [field]: clean });
    }
  };

  const handleUpdateItem = (index: number, field: string, value: any) => {
    const newItems = [...doc.items];
    newItems[index] = { ...newItems[index], [field]: value };
    commitUpdate({ items: newItems });
  };

  const totalQty = items.reduce((s, it) => s + (Number(it.quantity) || 0), 0);
  const badgeLabel = isDC
    ? "Delivery Challan (DC)"
    : isInvoice
    ? doc.taxes.length > 0
      ? "Tax Invoice"
      : "Commercial Invoice"
    : "Commercial Quotation";

  return (
    <div
      data-doc-type={doc.type}
      className="a4-page shadow-2xl rounded-sm font-sans flex flex-col justify-between"
      style={{
        fontFamily:
          theme.fontFamily === "outfit" ? "var(--font-outfit)" : "var(--font-inter)",
      }}
    >
      <div>
        {/* Header Section */}
        <div className="border-b-2 pb-5" style={{ borderColor: primaryColor }}>
          <div className="flex justify-between items-start gap-4">
            {/* Company Info */}
            <div className="max-w-[60%]">
              <div className="flex items-center space-x-3">
                {theme.showLogo && company.logoUrl ? (
                  <img
                    src={company.logoUrl}
                    alt={company.name}
                    className="h-14 w-auto object-contain rounded"
                  />
                ) : theme.showLogo ? (
                  <div
                    className="w-12 h-12 rounded-xl flex items-center justify-center text-white font-black text-xl shadow-md shrink-0"
                    style={{ backgroundColor: primaryColor }}
                  >
                    {(company.name || "C").charAt(0)}
                  </div>
                ) : null}
                <div>
                  <h2
                    contentEditable={isEditable}
                    suppressContentEditableWarning
                    onBlur={(e) =>
                      handleUpdateCompany("name", e.currentTarget.textContent || "")
                    }
                    className="text-2xl font-black text-slate-900 tracking-tight leading-tight editable-field"
                    title="Click to edit Company Name"
                  >
                    {company.name}
                  </h2>
                  {company.tagline && (
                    <p
                      contentEditable={isEditable}
                      suppressContentEditableWarning
                      onBlur={(e) =>
                        handleUpdateCompany("tagline", e.currentTarget.textContent || "")
                      }
                      className="text-xs font-semibold text-slate-500 uppercase tracking-wider mt-0.5 editable-field"
                    >
                      {company.tagline}
                    </p>
                  )}
                </div>
              </div>

              {/* Company Contact Details */}
              <div className="mt-3 text-xs text-slate-600 space-y-1">
                {company.address && (
                  <div className="flex items-center space-x-1.5">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span
                      contentEditable={isEditable}
                      suppressContentEditableWarning
                      onBlur={(e) =>
                        handleUpdateCompany("address", e.currentTarget.textContent || "")
                      }
                      className="editable-field"
                    >
                      {company.address}
                      {company.city && !company.address.includes(company.city)
                        ? `, ${company.city}`
                        : ""}
                    </span>
                  </div>
                )}

                <div className="flex flex-wrap gap-x-4 gap-y-1">
                  {company.phone && (
                    <div className="flex items-center space-x-1.5">
                      <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span
                        contentEditable={isEditable}
                        suppressContentEditableWarning
                        onBlur={(e) =>
                          handleUpdateCompany("phone", e.currentTarget.textContent || "")
                        }
                        className="editable-field"
                      >
                        {company.phone}
                      </span>
                    </div>
                  )}

                  {company.email && (
                    <div className="flex items-center space-x-1.5">
                      <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span
                        contentEditable={isEditable}
                        suppressContentEditableWarning
                        onBlur={(e) =>
                          handleUpdateCompany("email", e.currentTarget.textContent || "")
                        }
                        className="editable-field"
                      >
                        {company.email}
                      </span>
                    </div>
                  )}
                </div>

                {(company.ntnNumber || company.strnNumber) && (
                  <div className="flex space-x-4 pt-1 font-mono text-[11px] text-slate-800 font-semibold">
                    {company.ntnNumber && (
                      <span>
                        NTN:{" "}
                        <span
                          contentEditable={isEditable}
                          suppressContentEditableWarning
                          onBlur={(e) =>
                            handleUpdateCompany(
                              "ntnNumber",
                              e.currentTarget.textContent || ""
                            )
                          }
                          className="editable-field"
                        >
                          {company.ntnNumber}
                        </span>
                      </span>
                    )}
                    {company.strnNumber && (
                      <span>
                        STRN/GST:{" "}
                        <span
                          contentEditable={isEditable}
                          suppressContentEditableWarning
                          onBlur={(e) =>
                            handleUpdateCompany(
                              "strnNumber",
                              e.currentTarget.textContent || ""
                            )
                          }
                          className="editable-field"
                        >
                          {company.strnNumber}
                        </span>
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Document Title & Aligned Serial Meta Box */}
            <div className="text-right">
              <span
                className="inline-block px-3.5 py-1.5 rounded-lg text-xs font-black uppercase tracking-widest text-white mb-2 shadow-sm"
                style={{ backgroundColor: primaryColor }}
              >
                {badgeLabel}
              </span>

              <table className="text-xs text-right ml-auto border-separate border-spacing-y-0.5">
                <tbody>
                  <tr>
                    <td className="text-slate-400 font-medium pr-3">
                      {isDC ? "DC Challan #:" : isInvoice ? "Invoice #:" : "Quotation #:"}
                    </td>
                    <td
                      contentEditable={isEditable}
                      suppressContentEditableWarning
                      onBlur={(e) =>
                        handleUpdateDocField(
                          "docNumber",
                          e.currentTarget.textContent || ""
                        )
                      }
                      className="font-mono font-black text-slate-900 editable-field"
                      title="Aligned Set Serial — editing updates Quotation, Invoice & DC together"
                    >
                      {doc.docNumber}
                    </td>
                  </tr>

                  {/* Aligned Set Cross-References */}
                  {isInvoice && (
                    <tr>
                      <td className="text-slate-400 font-medium pr-3">Aligned Quote / DC:</td>
                      <td className="font-mono text-[11px] font-semibold text-slate-700">
                        {doc.quotationNo} • {doc.dcNo}
                      </td>
                    </tr>
                  )}
                  {isDC && (
                    <tr>
                      <td className="text-slate-400 font-medium pr-3">Aligned Inv / Quote:</td>
                      <td className="font-mono text-[11px] font-semibold text-slate-700">
                        {doc.invoiceNo} • {doc.quotationNo}
                      </td>
                    </tr>
                  )}
                  {!isInvoice && !isDC && (
                    <tr>
                      <td className="text-slate-400 font-medium pr-3">Set Serial #:</td>
                      <td className="font-mono text-[11px] font-semibold text-slate-700">
                        {doc.serialNumber}
                      </td>
                    </tr>
                  )}

                  {doc.referenceNo && (
                    <tr>
                      <td className="text-slate-400 font-medium pr-3">PO / Ref #:</td>
                      <td
                        contentEditable={isEditable}
                        suppressContentEditableWarning
                        onBlur={(e) =>
                          handleUpdateDocField(
                            "referenceNo",
                            e.currentTarget.textContent || ""
                          )
                        }
                        className="font-mono font-semibold text-slate-800 editable-field"
                      >
                        {doc.referenceNo}
                      </td>
                    </tr>
                  )}

                  <tr>
                    <td className="text-slate-400 font-medium pr-3">
                      {isDC ? "Dispatch Date:" : "Issue Date:"}
                    </td>
                    <td
                      contentEditable={isEditable}
                      suppressContentEditableWarning
                      onBlur={(e) =>
                        handleUpdateDocField(
                          "issueDate",
                          e.currentTarget.textContent || ""
                        )
                      }
                      className="font-semibold text-slate-900 editable-field font-mono"
                    >
                      {isDC
                        ? deliveryDetails?.deliveryDate || doc.issueDate
                        : doc.issueDate}
                    </td>
                  </tr>

                  {!isDC && doc.validUntil && (
                    <tr>
                      <td className="text-slate-400 font-medium pr-3">
                        {isInvoice ? "Due Date:" : "Valid Until:"}
                      </td>
                      <td
                        contentEditable={isEditable}
                        suppressContentEditableWarning
                        onBlur={(e) =>
                          handleUpdateDocField(
                            "validUntil",
                            e.currentTarget.textContent || ""
                          )
                        }
                        className="font-semibold text-slate-900 editable-field font-mono"
                      >
                        {isInvoice ? doc.dueDate || doc.validUntil : doc.validUntil}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Client / Consignee Details Banner */}
        <div className="my-4 p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex justify-between items-start gap-4 text-xs">
          <div className="space-y-1 max-w-[60%]">
            <span
              className="text-[10px] font-bold uppercase tracking-wider block"
              style={{ color: primaryColor }}
            >
              {isDC
                ? "Deliver To / Consignee:"
                : isInvoice
                ? "Bill To / Buyer:"
                : "Quotation Prepared For (Buyer):"}
            </span>
            <p
              contentEditable={isEditable}
              suppressContentEditableWarning
              onBlur={(e) =>
                handleUpdateClient("companyName", e.currentTarget.textContent || "")
              }
              className="font-bold text-sm text-slate-900 editable-field"
            >
              {client.companyName || client.name}
            </p>
            {client.contactPerson && (
              <p className="text-slate-700">
                Attn:{" "}
                <span
                  contentEditable={isEditable}
                  suppressContentEditableWarning
                  onBlur={(e) =>
                    handleUpdateClient(
                      "contactPerson",
                      e.currentTarget.textContent || ""
                    )
                  }
                  className="editable-field"
                >
                  {client.contactPerson}
                </span>
              </p>
            )}
            {(deliveryDetails?.deliveryAddress || client.address) && (
              <p
                contentEditable={isEditable}
                suppressContentEditableWarning
                onBlur={(e) =>
                  handleUpdateClient("address", e.currentTarget.textContent || "")
                }
                className="text-slate-600 editable-field"
              >
                {isDC && deliveryDetails?.deliveryAddress
                  ? deliveryDetails.deliveryAddress
                  : client.address}
              </p>
            )}
          </div>

          <div className="text-right space-y-1 text-slate-600">
            {client.phone && (
              <p>
                Phone:{" "}
                <span
                  contentEditable={isEditable}
                  suppressContentEditableWarning
                  onBlur={(e) =>
                    handleUpdateClient("phone", e.currentTarget.textContent || "")
                  }
                  className="editable-field"
                >
                  {client.phone}
                </span>
              </p>
            )}
            {client.email && (
              <p>
                Email:{" "}
                <span
                  contentEditable={isEditable}
                  suppressContentEditableWarning
                  onBlur={(e) =>
                    handleUpdateClient("email", e.currentTarget.textContent || "")
                  }
                  className="editable-field"
                >
                  {client.email}
                </span>
              </p>
            )}
            {client.ntnNumber && (
              <p className="font-mono text-[11px] font-semibold text-slate-800">
                Buyer NTN:{" "}
                <span
                  contentEditable={isEditable}
                  suppressContentEditableWarning
                  onBlur={(e) =>
                    handleUpdateClient("ntnNumber", e.currentTarget.textContent || "")
                  }
                  className="editable-field"
                >
                  {client.ntnNumber}
                </span>
              </p>
            )}
            {isDC &&
              (deliveryDetails?.dispatchThrough ||
                deliveryDetails?.vehicleNo ||
                deliveryDetails?.driverName) && (
                <div className="pt-1 mt-1 border-t border-slate-200 text-[11px] text-slate-700 space-y-0.5">
                  {deliveryDetails?.dispatchThrough && (
                    <p className="flex items-center justify-end gap-1 font-semibold">
                      <Truck className="w-3 h-3 text-slate-500" />
                      <span>{deliveryDetails.dispatchThrough}</span>
                    </p>
                  )}
                  {deliveryDetails?.vehicleNo && (
                    <p className="font-mono">Vehicle #: {deliveryDetails.vehicleNo}</p>
                  )}
                  {deliveryDetails?.driverName && (
                    <p>Driver: {deliveryDetails.driverName}</p>
                  )}
                </div>
              )}
          </div>
        </div>

        {/* Line Items Table */}
        <div className="mt-4 overflow-hidden rounded-xl border border-slate-200 shadow-sm">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr
                className="text-white uppercase font-bold tracking-wider text-[11px]"
                style={{ backgroundColor: primaryColor }}
              >
                <th className="py-2.5 px-3 w-12 text-center">Sr.#</th>
                {theme.showItemCode && (
                  <th className="py-2.5 px-3 w-28">Serial / Code</th>
                )}
                <th className="py-2.5 px-3">Description & Technical Specifications</th>
                <th className="py-2.5 px-3 w-16 text-center">
                  {isDC ? "Qty" : "Qty"}
                </th>
                {theme.showUnit && (
                  <th className="py-2.5 px-3 w-16 text-center">Unit</th>
                )}
                {isDC ? (
                  <th className="py-2.5 px-3 w-36 text-left">Condition / Remarks</th>
                ) : (
                  <>
                    <th className="py-2.5 px-3 w-28 text-right">
                      Unit Rate ({currency.code})
                    </th>
                    {theme.showLineDiscount && (
                      <th className="py-2.5 px-3 w-16 text-center">Disc %</th>
                    )}
                    <th className="py-2.5 px-3 w-32 text-right">
                      Amount ({currency.code})
                    </th>
                  </>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-slate-800">
              {items.map((item, idx) => (
                <tr
                  key={item.id || idx}
                  className={idx % 2 === 0 ? "bg-white" : "bg-slate-50/70"}
                >
                  <td className="py-2.5 px-3 text-center font-mono font-bold text-slate-600">
                    {item.serialNo || idx + 1}
                  </td>
                  {theme.showItemCode && (
                    <td
                      contentEditable={isEditable}
                      suppressContentEditableWarning
                      onBlur={(e) =>
                        handleUpdateItem(
                          idx,
                          "itemCode",
                          e.currentTarget.textContent || ""
                        )
                      }
                      className="py-2.5 px-3 font-mono font-semibold text-slate-700 text-[11px] editable-field"
                    >
                      {item.itemCode || `SN-${(idx + 1).toString().padStart(3, "0")}`}
                    </td>
                  )}
                  <td className="py-2.5 px-3">
                    <p
                      contentEditable={isEditable}
                      suppressContentEditableWarning
                      onBlur={(e) =>
                        handleUpdateItem(
                          idx,
                          "description",
                          e.currentTarget.textContent || ""
                        )
                      }
                      className="font-bold text-slate-900 editable-field leading-snug"
                    >
                      {item.description}
                    </p>
                    {theme.showSpecifications && item.specification && (
                      <p
                        contentEditable={isEditable}
                        suppressContentEditableWarning
                        onBlur={(e) =>
                          handleUpdateItem(
                            idx,
                            "specification",
                            e.currentTarget.textContent || ""
                          )
                        }
                        className="text-[11px] text-slate-500 mt-0.5 whitespace-pre-line leading-relaxed font-sans editable-field"
                      >
                        {item.specification}
                      </p>
                    )}
                  </td>
                  <td
                    contentEditable={isEditable}
                    suppressContentEditableWarning
                    onBlur={(e) =>
                      handleUpdateItem(
                        idx,
                        "quantity",
                        parseFloat(e.currentTarget.textContent || "0") || 0
                      )
                    }
                    className="py-2.5 px-3 text-center font-mono font-bold text-slate-900 editable-field"
                  >
                    {item.quantity}
                  </td>
                  {theme.showUnit && (
                    <td
                      contentEditable={isEditable}
                      suppressContentEditableWarning
                      onBlur={(e) =>
                        handleUpdateItem(
                          idx,
                          "unit",
                          e.currentTarget.textContent || "pcs"
                        )
                      }
                      className="py-2.5 px-3 text-center text-slate-600 editable-field"
                    >
                      {item.unit}
                    </td>
                  )}
                  {isDC ? (
                    <td
                      contentEditable={isEditable}
                      suppressContentEditableWarning
                      onBlur={(e) =>
                        handleUpdateItem(
                          idx,
                          "remarks",
                          e.currentTarget.textContent || ""
                        )
                      }
                      className="py-2.5 px-3 text-slate-700 font-medium editable-field"
                    >
                      {item.remarks || "Delivered in Good Order"}
                    </td>
                  ) : (
                    <>
                      <td
                        contentEditable={isEditable}
                        suppressContentEditableWarning
                        onBlur={(e) => {
                          const cleanNum =
                            parseFloat(
                              e.currentTarget.textContent?.replace(/[^0-9.]/g, "") || "0"
                            ) || 0;
                          handleUpdateItem(idx, "unitPrice", cleanNum);
                        }}
                        className="py-2.5 px-3 text-right font-mono font-bold text-slate-800 editable-field"
                      >
                        {formatCurrency(item.unitPrice, currency)}
                      </td>
                      {theme.showLineDiscount && (
                        <td
                          contentEditable={isEditable}
                          suppressContentEditableWarning
                          onBlur={(e) =>
                            handleUpdateItem(
                              idx,
                              "discountPercent",
                              parseFloat(
                                e.currentTarget.textContent?.replace(/[^0-9.]/g, "") || "0"
                              ) || 0
                            )
                          }
                          className="py-2.5 px-3 text-center font-mono text-slate-600 editable-field"
                        >
                          {item.discountPercent ? `${item.discountPercent}%` : "-"}
                        </td>
                      )}
                      <td className="py-2.5 px-3 text-right font-mono font-black text-slate-900">
                        {formatCurrency(item.total, currency)}
                      </td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Summary Section: DC Dispatch Summary vs Financial Summary */}
        {isDC ? (
          <div className="mt-4 grid grid-cols-12 gap-4 items-start">
            <div className="col-span-7 text-xs text-slate-600">
              <span className="font-bold text-slate-700 block mb-1">
                Delivery Declaration & Instructions:
              </span>
              <p
                contentEditable={isEditable}
                suppressContentEditableWarning
                onBlur={(e) =>
                  handleUpdateDocField("dcNotes", e.currentTarget.textContent || "")
                }
                className="leading-relaxed bg-amber-50/70 p-3 rounded-xl border border-amber-200 text-slate-800 editable-field"
              >
                {doc.dcNotes ||
                  "Please receive the above-mentioned goods/materials in good order and condition and return signed copy."}
              </p>
            </div>
            <div className="col-span-5 rounded-xl bg-slate-50 border border-slate-200 overflow-hidden shadow-sm text-xs">
              <table className="w-full">
                <tbody className="divide-y divide-slate-200">
                  <tr>
                    <td className="py-2 px-3 font-medium text-slate-600">
                      Total Line Items:
                    </td>
                    <td className="py-2 px-3 text-right font-mono font-bold text-slate-900">
                      {items.length}
                    </td>
                  </tr>
                  <tr
                    className="text-white font-black text-sm"
                    style={{ backgroundColor: primaryColor }}
                  >
                    <td className="py-2.5 px-3 uppercase tracking-wider">
                      Total Qty Delivered:
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono">{totalQty}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="mt-4 flex justify-between items-start gap-4">
            {/* Amount in Words, Bank Details & Notes */}
            <div className="w-[56%] space-y-2.5">
              {theme.showAmountInWords && (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                    Amount in Words:
                  </span>
                  <p className="text-xs font-bold text-slate-900 italic mt-0.5 leading-relaxed">
                    {doc.amountInWords}
                  </p>
                </div>
              )}

              {theme.showBankDetails &&
                company.bankDetails &&
                company.bankDetails.bankName && (
                  <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 block">
                      Bank Remittance Details:
                    </span>
                    <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 text-slate-700 mt-1 font-mono text-[11px]">
                      <div>
                        Bank:{" "}
                        <strong className="text-slate-900">
                          {company.bankDetails.bankName}
                        </strong>
                      </div>
                      {company.bankDetails.accountTitle && (
                        <div>
                          Title:{" "}
                          <strong className="text-slate-900">
                            {company.bankDetails.accountTitle}
                          </strong>
                        </div>
                      )}
                      {company.bankDetails.accountNumber && (
                        <div>
                          A/C:{" "}
                          <strong className="text-slate-900">
                            {company.bankDetails.accountNumber}
                          </strong>
                        </div>
                      )}
                      {company.bankDetails.iban && (
                        <div>
                          IBAN:{" "}
                          <strong className="text-slate-900">
                            {company.bankDetails.iban}
                          </strong>
                        </div>
                      )}
                    </div>
                  </div>
                )}

              {doc.notes && (
                <div className="text-xs text-slate-600">
                  <span className="font-bold text-slate-700 block mb-0.5">
                    Special Remarks:
                  </span>
                  <p
                    contentEditable={isEditable}
                    suppressContentEditableWarning
                    onBlur={(e) =>
                      handleUpdateDocField("notes", e.currentTarget.textContent || "")
                    }
                    className="leading-relaxed bg-amber-50/60 p-2.5 rounded-xl border border-amber-200 text-slate-800 editable-field"
                  >
                    {doc.notes}
                  </p>
                </div>
              )}
            </div>

            {/* Subtotals & Taxes Table */}
            <div className="w-[40%] rounded-xl bg-slate-50 border border-slate-200 overflow-hidden shadow-sm">
              <table className="w-full text-xs">
                <tbody className="divide-y divide-slate-200 text-slate-700">
                  <tr>
                    <td className="py-2 px-3 font-medium text-slate-600">Subtotal:</td>
                    <td className="py-2 px-3 text-right font-mono font-bold text-slate-900">
                      {formatCurrency(doc.subtotal, currency)}
                    </td>
                  </tr>

                  {doc.overallDiscountAmount ? (
                    <tr className="text-rose-600">
                      <td className="py-2 px-3 font-medium">
                        {doc.overallDiscountType === "fixed"
                          ? "Discount:"
                          : `Discount (${doc.overallDiscountValue}%):`}
                      </td>
                      <td className="py-2 px-3 text-right font-mono font-bold">
                        -{formatCurrency(doc.overallDiscountAmount, currency)}
                      </td>
                    </tr>
                  ) : null}

                  {doc.taxes.map((t, i) => (
                    <tr key={t.id || i}>
                      <td className="py-2 px-3 font-medium text-slate-600">
                        {t.name} ({t.rate}%):
                      </td>
                      <td className="py-2 px-3 text-right font-mono font-bold text-slate-900">
                        +{formatCurrency(t.amount, currency)}
                      </td>
                    </tr>
                  ))}

                  {doc.shippingFee ? (
                    <tr>
                      <td className="py-2 px-3 font-medium text-slate-600">
                        Freight / Shipping:
                      </td>
                      <td className="py-2 px-3 text-right font-mono font-bold text-slate-900">
                        +{formatCurrency(doc.shippingFee, currency)}
                      </td>
                    </tr>
                  ) : null}

                  <tr
                    className="text-white font-black text-sm"
                    style={{ backgroundColor: primaryColor }}
                  >
                    <td className="py-2.5 px-3 uppercase tracking-wider">Grand Total:</td>
                    <td className="py-2.5 px-3 text-right font-mono">
                      {formatCurrency(doc.grandTotal, currency)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Footer: DC Dual Signatures vs Quotation/Invoice Terms & Signatory */}
      <div className="mt-6 pt-4 border-t border-slate-200">
        {isDC ? (
          <div className="grid grid-cols-2 gap-8 items-end pt-4">
            <div className="text-center">
              <div className="h-14 flex items-end justify-center">
                <div className="border-b-2 border-dashed border-slate-400 w-48 mx-auto" />
              </div>
              <p className="text-xs font-bold text-slate-900 mt-1.5">
                Received By (Name, Sign & Stamp)
              </p>
              <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">
                For {client.companyName || client.name}
              </p>
            </div>

            <div className="text-center">
              <div className="h-14 flex items-end justify-center">
                {company.digitalStampUrl || company.signatureUrl ? (
                  <img
                    src={company.digitalStampUrl || company.signatureUrl}
                    alt="Authorized Stamp"
                    className="max-h-14 object-contain"
                  />
                ) : (
                  <div className="border-b-2 border-dashed border-slate-400 w-48 mx-auto" />
                )}
              </div>
              <p className="text-xs font-bold text-slate-900 mt-1.5">
                Dispatched By • For {company.name}
              </p>
              <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">
                {company.signatoryTitle || "Authorized Signatory"}
              </p>
            </div>
          </div>
        ) : (
          <div className="flex justify-between items-end">
            <div className="w-[60%]">
              {theme.showTerms &&
                doc.termsAndConditions &&
                doc.termsAndConditions.length > 0 && (
                  <div className="space-y-1">
                    <span
                      className="text-[10px] font-bold uppercase tracking-wider block"
                      style={{ color: primaryColor }}
                    >
                      Terms & Conditions:
                    </span>
                    <ul className="text-[11px] text-slate-700 space-y-0.5 list-disc list-inside leading-relaxed">
                      {doc.termsAndConditions.map((term, i) => (
                        <li key={i}>{term}</li>
                      ))}
                    </ul>
                  </div>
                )}
            </div>

            {theme.showSignatureStamp && (
              <div className="w-[35%] text-center">
                <div className="h-14 flex items-center justify-center">
                  {company.digitalStampUrl || company.signatureUrl ? (
                    <img
                      src={company.digitalStampUrl || company.signatureUrl}
                      alt="Authorized Stamp"
                      className="max-h-14 object-contain"
                    />
                  ) : (
                    <div className="border-b-2 border-dashed border-slate-300 w-40 mx-auto mt-8" />
                  )}
                </div>
                <p className="text-xs font-bold text-slate-900 mt-1">
                  For {company.name}
                </p>
                <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">
                  {company.signatoryTitle || "Authorized Signatory"}
                </p>
              </div>
            )}
          </div>
        )}

        <div className="mt-3 pt-2 border-t border-slate-100 flex justify-between items-center text-[10px] text-slate-400">
          <span>
            Aligned Set Serial #{doc.serialNumber} ({doc.quotationNo} | {doc.invoiceNo} |{" "}
            {doc.dcNo})
          </span>
          <span>Computer-generated commercial document</span>
        </div>
      </div>
    </div>
  );
};
