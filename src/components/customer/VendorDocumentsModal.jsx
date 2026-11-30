import React, { useState } from 'react';
import { FileText, ShieldCheck, CheckCircle2, AlertCircle, Loader2, Save } from 'lucide-react';
import { useCompany } from '../../context/CompanyContext';
import { DocumentUpload } from '../common/DocumentUpload';
import { VENDOR_DOCUMENTS } from '../../utils/constants';

export function VendorDocumentsModal({ currentCustomer, onClose }) {
  const { updateCustomer } = useCompany();

  const [documents, setDocuments] = useState(() => {
    return currentCustomer?.documents && typeof currentCustomer.documents === 'object'
      ? { ...currentCustomer.documents }
      : {};
  });

  const [isSaving, setIsSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleDocChange = (key, updatedDoc) => {
    setDocuments((prev) => ({
      ...prev,
      [key]: updatedDoc,
    }));
  };

  const handleSave = async () => {
    setIsSaving(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      await updateCustomer(currentCustomer.id, {
        documents,
      });
      setSuccessMsg('Documents updated and synchronized successfully!');
      setTimeout(() => {
        if (onClose) onClose();
      }, 1500);
    } catch (err) {
      console.error('Failed to update documents:', err);
      setErrorMsg('Failed to update documents. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div style={{ fontSize: '13px', color: '#1e293b' }}>
      <div style={{ marginBottom: '14px', borderBottom: '1px solid #e2e8f0', paddingBottom: '10px' }}>
        <h3 style={{ margin: '0 0 4px', fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>
          My KYC & Business Verification Documents
        </h3>
        <p style={{ margin: 0, fontSize: '12.5px', color: '#64748b' }}>
          Upload official business registration certificates, PAN/VAT certificates, and identification to ensure uninterrupted COD settlements and verified vendor status.
        </p>
      </div>

      {successMsg && (
        <div
          style={{
            padding: '10px 14px',
            borderRadius: '6px',
            background: '#f0fdf4',
            border: '1px solid #86efac',
            color: '#15803d',
            fontSize: '12.5px',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            marginBottom: '14px',
          }}
        >
          <CheckCircle2 size={16} />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div
          style={{
            padding: '10px 14px',
            borderRadius: '6px',
            background: '#fef2f2',
            border: '1px solid #fca5a5',
            color: '#b91c1c',
            fontSize: '12.5px',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            marginBottom: '14px',
          }}
        >
          <AlertCircle size={16} />
          <span>{errorMsg}</span>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '420px', overflowY: 'auto', paddingRight: '4px' }}>
        {VENDOR_DOCUMENTS.map((def) => {
          const doc = documents[def.key] || {};
          return (
            <div key={def.key} style={{ background: '#f8fafc', padding: '10px 12px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                <span style={{ fontWeight: 700, fontSize: '12.5px', color: '#0f172a' }}>{def.label}</span>
                {doc.file ? (
                  <span style={{ fontSize: '11px', color: '#15803d', fontWeight: 600, background: '#dcfce7', padding: '1px 6px', borderRadius: '10px' }}>
                    Uploaded
                  </span>
                ) : (
                  <span style={{ fontSize: '11px', color: '#64748b', background: '#f1f5f9', padding: '1px 6px', borderRadius: '10px' }}>
                    Pending
                  </span>
                )}
              </div>
              <DocumentUpload
                label={def.label}
                docKey={def.key}
                value={doc}
                onChange={(updated) => handleDocChange(def.key, updated)}
              />
            </div>
          );
        })}
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '16px', paddingTop: '10px', borderTop: '1px solid #f1f5f9' }}>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            style={{
              padding: '8px 16px',
              borderRadius: '6px',
              border: '1px solid #cbd5e1',
              background: '#ffffff',
              color: '#475569',
              fontSize: '13px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Cancel
          </button>
        )}

        <button
          type="button"
          onClick={handleSave}
          disabled={isSaving}
          style={{
            padding: '8px 20px',
            borderRadius: '6px',
            border: 'none',
            background: '#dc2626',
            color: '#ffffff',
            fontSize: '13px',
            fontWeight: 700,
            cursor: isSaving ? 'not-allowed' : 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            boxShadow: '0 1px 3px rgba(220, 38, 38, 0.3)',
          }}
        >
          {isSaving ? (
            <>
              <Loader2 size={14} className="animate-spin" /> Saving...
            </>
          ) : (
            <>
              <Save size={14} /> Save Documents
            </>
          )}
        </button>
      </div>
    </div>
  );
}
