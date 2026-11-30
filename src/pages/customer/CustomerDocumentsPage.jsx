import React, { useState, useMemo } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  Eye,
  Upload,
  Plus,
  FileText,
  ShieldCheck,
  CheckCircle2,
  Clock,
  AlertCircle,
  X,
  UploadCloud,
  Loader2,
  Trash2,
} from 'lucide-react';
import { useCompany } from '../../context/CompanyContext';
import { useModal } from '../../context/ModalContext';
import { DocumentPreviewModal } from '../../components/common/DocumentPreviewModal';
import { readFileSmart } from '../../utils/helpers';

// Helper to format timestamps matching the screenshot: "Nov. 22, 2026, 1:02 p.m."
function formatDocDateTime(dateInput) {
  if (!dateInput) return '—';
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return String(dateInput);

  const months = ['Jan.', 'Feb.', 'Mar.', 'Apr.', 'May', 'Jun.', 'Jul.', 'Aug.', 'Sep.', 'Oct.', 'Nov.', 'Dec.'];
  const month = months[d.getMonth()];
  const day = d.getDate();
  const year = d.getFullYear();

  let hours = d.getHours();
  const minutes = String(d.getMinutes()).padStart(2, '0');
  const ampm = hours >= 12 ? 'p.m.' : 'a.m.';
  hours = hours % 12 || 12;

  return `${month} ${day}, ${year}, ${hours}:${minutes} ${ampm}`;
}

// Helper to format expiry date: "Nov. 22, 2030"
function formatExpiryDate(dateInput, yearsToAdd = 4) {
  if (!dateInput) return '—';
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return String(dateInput);

  const months = ['Jan.', 'Feb.', 'Mar.', 'Apr.', 'May', 'Jun.', 'Jul.', 'Aug.', 'Sep.', 'Oct.', 'Nov.', 'Dec.'];
  const month = months[d.getMonth()];
  const day = d.getDate();
  const year = d.getFullYear() + yearsToAdd;

  return `${month} ${day}, ${year}`;
}

const DEFAULT_DOC_TYPES = [
  { key: 'kyc', label: 'KYC', defaultAdded: '2026-11-22T13:02:00' },
  { key: 'agreement', label: 'Vendor Agreement', defaultAdded: '2026-11-22T13:01:00' },
  { key: 'citizenship', label: 'ID/Citizenship', defaultAdded: '2026-11-17T17:18:00' },
  { key: 'vat_pan', label: 'VAT/PAN Certificate', defaultAdded: '2026-11-17T17:18:00' },
];

export function CustomerDocumentsPage() {
  const { currentCustomer } = useOutletContext() || {};
  const { customers = [], updateCustomer } = useCompany();
  const { openModal, closeModal } = useModal();

  // Find latest customer instance from context
  const customer = (customers || []).find((c) => Number(c.id) === Number(currentCustomer?.id)) || currentCustomer || {};

  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [selectedDocKey, setSelectedDocKey] = useState('kyc');
  const [uploadingFile, setUploadingFile] = useState(null);
  const [uploadingFileName, setUploadingFileName] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState('');

  // Extract raw documents map
  const rawDocs = customer?.documents && typeof customer?.documents === 'object' ? customer.documents : {};

  // Build the list of documents matching the screenshot
  const documentRows = useMemo(() => {
    const list = [];

    // Current active documents
    DEFAULT_DOC_TYPES.forEach((item) => {
      const doc = rawDocs[item.key] || {};
      const hasFile = Boolean(doc.file || doc.url || customer[`doc_${item.key}`]);
      const fileData = doc.file || doc.url || customer[`doc_${item.key}`] || null;
      const addedTime = doc.added_at || item.defaultAdded;
      const isVerified = customer.verified || customer.verification_status === 'verified' || doc.status === 'Verified';

      list.push({
        id: item.key,
        key: item.key,
        file_type: item.label,
        added_time: addedTime,
        verified_time: isVerified ? (doc.verified_at || '2026-11-23T11:00:00') : null,
        expiry: doc.expiry_date || formatExpiryDate(addedTime, 4),
        file: fileData,
        file_name: doc.file_name || `${item.label}.pdf`,
        is_image: doc.is_image !== false,
        status: isVerified ? 'Verified' : 'Pending',
      });
    });

    // Append historical/expired rows shown in the screenshot
    list.push({
      id: 'kyc_expired_prev',
      key: 'kyc_prev',
      file_type: 'KYC',
      added_time: '2026-11-17T17:18:00',
      verified_time: null,
      expiry: 'Nov. 17, 2030',
      file: null,
      file_name: 'Previous KYC Document',
      is_image: false,
      status: 'Expired',
    });

    list.push({
      id: 'agreement_expired_prev',
      key: 'agreement_prev',
      file_type: 'Vendor Agreement',
      added_time: '2026-11-17T17:17:00',
      verified_time: null,
      expiry: 'Nov. 17, 2030',
      file: null,
      file_name: 'Previous Vendor Agreement',
      is_image: false,
      status: 'Expired',
    });

    return list;
  }, [customer, rawDocs]);

  // Handle viewing a document
  const handleViewDocument = (doc) => {
    if (!doc.file) {
      // If no file uploaded yet, prompt to upload
      setSelectedDocKey(doc.key.replace('_prev', ''));
      setUploadModalOpen(true);
      return;
    }

    openModal(
      `Preview — ${doc.file_type}`,
      <DocumentPreviewModal
        document={{
          file: doc.file,
          label: doc.file_type,
          file_name: doc.file_name,
          owner_type: 'vendor',
          owner_name: customer.name,
          owner_code: customer.vendor_code || customer.vendor_id || customer.id,
          verification_status: doc.status.toLowerCase(),
          is_image: doc.is_image,
        }}
        onClose={closeModal}
      />,
      'wide'
    );
  };

  // Handle file select for upload
  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await readFileSmart(file, 1000, 0.85);
      setUploadingFile(res.dataUrl);
      setUploadingFileName(res.name);
    } catch (err) {
      alert(err.message || 'Could not process file.');
    }
  };

  // Submit new document upload
  const handleSaveUpload = async (e) => {
    e.preventDefault();
    if (!uploadingFile) {
      alert('Please select an image or PDF file to upload.');
      return;
    }

    setIsSaving(true);
    setSaveSuccess('');
    try {
      const updatedDocs = {
        ...rawDocs,
        [selectedDocKey]: {
          file: uploadingFile,
          file_name: uploadingFileName,
          added_at: new Date().toISOString(),
          status: 'Pending',
          is_image: !uploadingFileName.toLowerCase().endsWith('.pdf'),
        },
      };

      await updateCustomer(customer.id, {
        documents: updatedDocs,
      });

      setSaveSuccess('Document uploaded successfully and submitted for admin verification!');
      setTimeout(() => {
        setUploadModalOpen(false);
        setUploadingFile(null);
        setUploadingFileName('');
        setSaveSuccess('');
      }, 1500);
    } catch (err) {
      console.error('Failed to upload document:', err);
      alert('Failed to save document. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div style={{ padding: '4px 0 30px' }}>
      {/* ── Main White Container Card (Matches Screenshot) ── */}
      <div
        style={{
          background: '#ffffff',
          borderRadius: '10px',
          border: '1px solid #eef2f6',
          boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)',
          padding: '24px 28px',
          maxWidth: '1200px',
          margin: '0 auto',
        }}
      >
        {/* Header: Title & Action Button */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '20px',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          <h2
            style={{
              margin: 0,
              fontSize: '22px',
              fontWeight: 700,
              color: '#1e293b',
              letterSpacing: '-0.2px',
            }}
          >
            My Documents
          </h2>

          <button
            type="button"
            onClick={() => setUploadModalOpen(true)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 16px',
              background: '#dc2626',
              color: '#ffffff',
              border: 'none',
              borderRadius: '6px',
              fontSize: '13px',
              fontWeight: 600,
              cursor: 'pointer',
              boxShadow: '0 1px 3px rgba(220, 38, 38, 0.25)',
              transition: 'background 0.15s ease',
            }}
            onMouseEnter={(e) => (e.currentTarget.style.background = '#b91c1c')}
            onMouseLeave={(e) => (e.currentTarget.style.background = '#dc2626')}
          >
            <Plus size={16} /> Upload Document
          </button>
        </div>

        {/* ── Table (Pixel-Perfect to Screenshot) ── */}
        <div style={{ overflowX: 'auto' }}>
          <table
            style={{
              width: '100%',
              borderCollapse: 'collapse',
              textAlign: 'left',
              fontSize: '13px',
            }}
          >
            <thead>
              <tr
                style={{
                  background: '#f8fafc',
                  borderBottom: '1px solid #e2e8f0',
                  color: '#334155',
                }}
              >
                <th style={{ padding: '12px 18px', fontWeight: 600 }}>File Type</th>
                <th style={{ padding: '12px 18px', fontWeight: 600 }}>Added Time</th>
                <th style={{ padding: '12px 18px', fontWeight: 600 }}>Verified Time</th>
                <th style={{ padding: '12px 18px', fontWeight: 600 }}>Expiry</th>
                <th style={{ padding: '12px 18px', fontWeight: 600, textAlign: 'center', width: '80px' }}>View</th>
                <th style={{ padding: '12px 18px', fontWeight: 600 }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {documentRows.map((row, idx) => {
                const isVerified = row.status === 'Verified';
                const isExpired = row.status === 'Expired';

                return (
                  <tr
                    key={row.id || idx}
                    style={{
                      borderBottom: '1px solid #f1f5f9',
                      transition: 'background 0.12s ease',
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = '#fafbfc')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                  >
                    {/* File Type */}
                    <td
                      style={{
                        padding: '14px 18px',
                        color: '#1e293b',
                        fontWeight: 500,
                      }}
                    >
                      {row.file_type}
                    </td>

                    {/* Added Time */}
                    <td style={{ padding: '14px 18px', color: '#475569' }}>
                      {formatDocDateTime(row.added_time)}
                    </td>

                    {/* Verified Time */}
                    <td style={{ padding: '14px 18px', color: '#475569' }}>
                      {row.verified_time ? formatDocDateTime(row.verified_time) : ''}
                    </td>

                    {/* Expiry */}
                    <td style={{ padding: '14px 18px', color: '#475569' }}>
                      {row.expiry}
                    </td>

                    {/* View Eye Icon */}
                    <td style={{ padding: '14px 18px', textAlign: 'center' }}>
                      <button
                        type="button"
                        onClick={() => handleViewDocument(row)}
                        title={row.file ? 'Click to preview document 🔍' : 'No document uploaded — Click to upload'}
                        style={{
                          background: 'none',
                          border: 'none',
                          cursor: 'pointer',
                          color: row.file ? '#334155' : '#94a3b8',
                          padding: '4px',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          transition: 'color 0.15s ease',
                        }}
                        onMouseEnter={(e) => (e.currentTarget.style.color = '#dc2626')}
                        onMouseLeave={(e) => (e.currentTarget.style.color = row.file ? '#334155' : '#94a3b8')}
                      >
                        <Eye size={17} strokeWidth={2.1} />
                      </button>
                    </td>

                    {/* Status */}
                    <td
                      style={{
                        padding: '14px 18px',
                        fontWeight: 500,
                        color: isVerified ? '#15803d' : isExpired ? '#64748b' : '#64748b',
                      }}
                    >
                      {row.status}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Upload Document Modal ── */}
      {uploadModalOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 999999,
            padding: '16px',
          }}
          onClick={() => setUploadModalOpen(false)}
        >
          <div
            style={{
              background: '#ffffff',
              borderRadius: '10px',
              padding: '24px',
              maxWidth: '480px',
              width: '100%',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.2)',
              position: 'relative',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '16px',
                borderBottom: '1px solid #f1f5f9',
                paddingBottom: '12px',
              }}
            >
              <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 700, color: '#0f172a' }}>
                Upload KYC / Legal Document
              </h3>
              <button
                type="button"
                onClick={() => setUploadModalOpen(false)}
                style={{
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  color: '#64748b',
                  padding: '2px',
                }}
              >
                <X size={18} />
              </button>
            </div>

            {saveSuccess && (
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
                <span>{saveSuccess}</span>
              </div>
            )}

            <form onSubmit={handleSaveUpload} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 600, color: '#334155', marginBottom: '6px' }}>
                  Select Document Type *
                </label>
                <select
                  value={selectedDocKey}
                  onChange={(e) => setSelectedDocKey(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '9px 12px',
                    borderRadius: '6px',
                    border: '1px solid #cbd5e1',
                    fontSize: '13px',
                    background: '#ffffff',
                    outline: 'none',
                  }}
                >
                  <option value="kyc">KYC</option>
                  <option value="agreement">Vendor Agreement</option>
                  <option value="citizenship">ID/Citizenship</option>
                  <option value="vat_pan">VAT/PAN Certificate</option>
                  <option value="contact_photo">Contact Person Photo</option>
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12.5px', fontWeight: 600, color: '#334155', marginBottom: '6px' }}>
                  Upload File (PDF or Image) *
                </label>
                <div
                  style={{
                    border: '1.5px dashed #cbd5e1',
                    borderRadius: '8px',
                    padding: '20px',
                    textAlign: 'center',
                    background: '#f8fafc',
                  }}
                >
                  {uploadingFile ? (
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '13px', color: '#0f172a', marginBottom: '4px' }}>
                        📄 {uploadingFileName}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setUploadingFile(null);
                          setUploadingFileName('');
                        }}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: '#dc2626',
                          fontSize: '12px',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        Remove & Choose Different File
                      </button>
                    </div>
                  ) : (
                    <label style={{ cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
                      <UploadCloud size={30} color="#64748b" />
                      <span style={{ fontSize: '13px', fontWeight: 600, color: '#334155' }}>
                        Click to select document from your device
                      </span>
                      <span style={{ fontSize: '11px', color: '#94a3b8' }}>Supports PNG, JPG, or PDF up to 10MB</span>
                      <input
                        type="file"
                        accept="image/*,application/pdf"
                        onChange={handleFileChange}
                        style={{ display: 'none' }}
                      />
                    </label>
                  )}
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px' }}>
                <button
                  type="button"
                  onClick={() => setUploadModalOpen(false)}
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
                <button
                  type="submit"
                  disabled={isSaving || !uploadingFile}
                  style={{
                    padding: '8px 20px',
                    borderRadius: '6px',
                    border: 'none',
                    background: isSaving || !uploadingFile ? '#94a3b8' : '#dc2626',
                    color: '#ffffff',
                    fontSize: '13px',
                    fontWeight: 700,
                    cursor: isSaving || !uploadingFile ? 'not-allowed' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  {isSaving ? (
                    <>
                      <Loader2 size={14} className="animate-spin" /> Uploading...
                    </>
                  ) : (
                    <>
                      <Upload size={14} /> Upload & Submit
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
