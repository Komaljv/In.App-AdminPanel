"use client";

import { useState, useEffect } from "react";
import { X, FileText, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/Input/Input";
import {
  editExtractedInvoice,
  getExtractedInvoice,
  type ReportDocumentItem,
  type EditExtractedInvoicePayload,
} from "@/lib/api";
import { useToast } from "@/lib/toast-context";
import styles from "./EditInvoiceModal.module.css";

interface EditInvoiceModalProps {
  isOpen: boolean;
  document: ReportDocumentItem | null;
  authToken: string;
  onClose: () => void;
  onSuccess: () => void;
}

export default function EditInvoiceModal({
  isOpen,
  document,
  authToken,
  onClose,
  onSuccess,
}: EditInvoiceModalProps) {
  const { showToast } = useToast();

  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [counterpartyName, setCounterpartyName] = useState("");
  const [counterpartyNif, setCounterpartyNif] = useState("");
  const [issueDate, setIssueDate] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [total, setTotal] = useState("");
  const [taxAmount, setTaxAmount] = useState("");
  const [retentionAmount, setRetentionAmount] = useState("");
  const [workerTax, setWorkerTax] = useState("");
  const [paidInCash, setPaidInCash] = useState(false);

  const [fetchingDetails, setFetchingDetails] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (document && isOpen) {
      // 1. Pre-fill immediately with current document row data
      setInvoiceNumber(document.invoice_number || "");
      setCounterpartyName(document.counterparty_name || document.counterparty || "");
      setCounterpartyNif(document.counterparty_nif || "");
      setIssueDate(document.issue_date ? document.issue_date.split("T")[0] : "");
      setDueDate(document.due_date ? document.due_date.split("T")[0] : "");
      setTotal(document.total || "");
      setTaxAmount(document.tax_amount || "");
      setRetentionAmount(document.retention_amount || "");
      setWorkerTax(document.worker_tax || "0.00");
      setPaidInCash(Boolean(document.paid_in_cash));
      setError(null);

      // 2. Fetch authoritative extracted details from ledger API if available
      if (authToken && document.document_id) {
        setFetchingDetails(true);
        getExtractedInvoice(authToken, document.document_id)
          .then((res) => {
            if (res.success && res.data) {
              const data = res.data;
              if (data.invoice_number) setInvoiceNumber(data.invoice_number);
              if (data.counterparty_name) setCounterpartyName(data.counterparty_name);
              if (data.counterparty_nif || data.counterparty_nit) {
                setCounterpartyNif(data.counterparty_nif || data.counterparty_nit);
              }
              if (data.issue_date) setIssueDate(data.issue_date.split("T")[0]);
              if (data.due_date) setDueDate(data.due_date.split("T")[0]);
              if (data.total !== undefined && data.total !== null) setTotal(String(data.total));
              if (data.tax_amount !== undefined && data.tax_amount !== null) setTaxAmount(String(data.tax_amount));
              if (data.retention_amount !== undefined && data.retention_amount !== null) {
                setRetentionAmount(String(data.retention_amount));
              }
              if (data.worker_tax !== undefined && data.worker_tax !== null) {
                setWorkerTax(String(data.worker_tax));
              }
              if (data.paid_in_cash !== undefined) {
                setPaidInCash(Boolean(data.paid_in_cash));
              }
            }
          })
          .catch((err) => {
            console.warn("Could not fetch ledger details for document:", err);
          })
          .finally(() => {
            setFetchingDetails(false);
          });
      }
    }
  }, [document, isOpen, authToken]);

  if (!isOpen || !document) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken || !document.document_id) return;

    setSaving(true);
    setError(null);

    try {
      const payload: EditExtractedInvoicePayload = {
        invoice_number: invoiceNumber || undefined,
        counterparty_name: counterpartyName || undefined,
        counterparty_nif: counterpartyNif || undefined,
        counterparty_nit: counterpartyNif || undefined,
        issue_date: issueDate || undefined,
        due_date: dueDate || undefined,
        total: total || undefined,
        tax_amount: taxAmount || undefined,
        retention_amount: retentionAmount || undefined,
        worker_tax: workerTax || undefined,
        paid_in_cash: paidInCash,
      };

      const res = await editExtractedInvoice(authToken, document.document_id, payload);

      if (res.success) {
        showToast("Invoice fields updated and report recalculated successfully", "success");
        onSuccess();
        onClose();
      } else {
        setError(res.error || "Failed to update extracted invoice");
      }
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred while saving invoice changes");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className={styles.overlay}
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className={styles.modal} role="dialog" aria-modal="true">
        {/* Modal Header */}
        <div className={styles.header}>
          <div className={styles.headerTitle}>
            <div className={styles.iconCircle}>
              <FileText size={22} />
            </div>
            <div>
              <h2>Edit Extracted Invoice</h2>
              <p className={styles.docSubtitle} title={document.document_id}>
                {document.document_id}
              </p>
            </div>
          </div>
          <button
            type="button"
            className={styles.closeBtn}
            onClick={onClose}
            disabled={saving}
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        </div>

        {/* Modal Body */}
        <form onSubmit={handleSubmit} className={styles.form}>
          {error && (
            <div className={styles.errorBox}>
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          )}

          {/* Row 1: Invoice Number & Total Amount */}
          <div className={styles.grid2}>
            <div className={styles.formGroup}>
              <label htmlFor="modal-invoice-number">Invoice Number</label>
              <Input
                id="modal-invoice-number"
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                placeholder="e.g. FT 2026/1046"
              />
            </div>

            <div className={styles.formGroup}>
              <label htmlFor="modal-total-amount">
                Total Amount ({document.currency || "AOA"})
              </label>
              <Input
                id="modal-total-amount"
                type="text"
                value={total}
                onChange={(e) => setTotal(e.target.value)}
                placeholder="0.00"
              />
            </div>
          </div>

          {/* Row 2: Counterparty Name & NIF */}
          <div className={styles.grid2}>
            <div className={styles.formGroup}>
              <label htmlFor="modal-counterparty-name">Counterparty / Supplier Name</label>
              <Input
                id="modal-counterparty-name"
                value={counterpartyName}
                onChange={(e) => setCounterpartyName(e.target.value)}
                placeholder="e.g. Angola Telecom"
              />
            </div>

            <div className={styles.formGroup}>
              <label htmlFor="modal-counterparty-nif">Counterparty NIF</label>
              <Input
                id="modal-counterparty-nif"
                value={counterpartyNif}
                onChange={(e) => setCounterpartyNif(e.target.value)}
                placeholder="e.g. 500123456"
              />
            </div>
          </div>

          {/* Row 3: Issue Date & Due Date */}
          <div className={styles.grid2}>
            <div className={styles.formGroup}>
              <label htmlFor="modal-issue-date">Issue Date</label>
              <Input
                id="modal-issue-date"
                type="date"
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
              />
            </div>

            <div className={styles.formGroup}>
              <label htmlFor="modal-due-date">Due Date</label>
              <Input
                id="modal-due-date"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>
          </div>

          {/* Row 4: VAT, Retention, Worker Tax */}
          <div className={styles.grid3}>
            <div className={styles.formGroup}>
              <label htmlFor="modal-vat-amount">VAT / Tax Amount</label>
              <Input
                id="modal-vat-amount"
                type="text"
                value={taxAmount}
                onChange={(e) => setTaxAmount(e.target.value)}
                placeholder="0.00"
              />
            </div>

            <div className={styles.formGroup}>
              <label htmlFor="modal-retention-amount">Retention (WHT 6.5%)</label>
              <Input
                id="modal-retention-amount"
                type="text"
                value={retentionAmount}
                onChange={(e) => setRetentionAmount(e.target.value)}
                placeholder="0.00"
              />
            </div>

            <div className={styles.formGroup}>
              <label htmlFor="modal-worker-tax">Worker Tax (IRT)</label>
              <Input
                id="modal-worker-tax"
                type="text"
                value={workerTax}
                onChange={(e) => setWorkerTax(e.target.value)}
                placeholder="0.00"
              />
            </div>
          </div>

          {/* Row 5: Paid in Cash */}
          {/* <div className={styles.checkboxGroup}>
            <label className={styles.checkboxLabel}>
              <input
                type="checkbox"
                checked={paidInCash}
                onChange={(e) => setPaidInCash(e.target.checked)}
                className={styles.checkboxInput}
              />
              <span>Paid in Cash</span>
            </label>
            <span className={styles.checkboxHint}>
              Indicates settlement took place outside bank transfers
            </span>
          </div> */}

          {/* Row 6: Modal Actions */}
          <div className={styles.actions}>
            <button
              type="button"
              className={styles.cancelButton}
              onClick={onClose}
              disabled={saving}
            >
              Cancel
            </button>
            <button
              type="submit"
              className={styles.saveButton}
              disabled={saving}
            >
              {saving ? (
                <>
                  <Loader2 size={16} className={styles.spin} />
                  <span>SAVING & RECALCULATING...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 size={16} />
                  <span>SAVE & RECALCULATE</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
