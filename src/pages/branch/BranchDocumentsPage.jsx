import React, { useState, useMemo } from 'react';
import { useOutletContext } from 'react-router-dom';
import {
  Eye,
  Plus,
  CheckCircle2,
  X,
  UploadCloud,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { useCompany } from '../../context/CompanyContext';
import { useModal } from '../../context/ModalContext';
import { DocumentPreviewModal } from '../../components/common/DocumentPreviewModal';
import { readFileSmart } from '../../utils/helpers';

// Format timestamps matching screenshot style: "Nov. 22, 2026, 1:02 p.m."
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

// Format expiry date: "Nov. 22, 2030"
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

const DEFAULT_BRANCH_DOC_TYPES = [
  { key: 'kyc', label: 'KYC' },
  { key: 'agreement', label: 'Branch Agreement' },
  { key: 'citizenship', label: 'ID/Citizenship' },
  { key: 'vat_pan', label: 'VAT/PAN Certificate' },
  { key: 'registration', label: 'Registration Document' },
];

function normalizeDocEntry(val, fallbackName) {
  if (!val) return {};
  if (typeof val === 'object') return val;
  if (typeof val === 'string' && val.trim()) {
    if (val.trim().startsWith('{')) {
      try {
        const parsed = JSON.parse(val);
        if (parsed && typeof parsed === 'object') return parsed;
      } catch {}
    }
    return {
      file: val,
      file_name: fallbackName,
      is_image: !val.toLowerCase().endsWith('.pdf'),
    };
  }
  return {};
}

export function BranchDocumentsPage() {
  const { currentBranch } = useOutletContext() || {};
  const { branches = [], updateBranch } = useCompany();
  const { openModal, closeModal } = useModal();

  // Always pull freshest branch record from context
  const branch = (branches || []).find((b) => Number(b.id) === Number(currentBranch?.id)) || currentBranch || {};

  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [selectedDocKey, setSelectedDocKey] = useState('kyc');
  const [uploadingFile, setUploadingFile] = useState(null);
  const [uploadingFileName, setUploadingFileName] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState('');
  const [saveError, setSaveError] = useState('');

  const rawDocs = branch?.documents && typeof branch.documents === 'object' ? branch.documents : {};

  const documentRows = useMemo(() => {
    const list = [];
    const branchIsVerified = branch.verified === true || branch.verified === 1 || branch.verification_status === 'verified';
    const branchCreated = branch.created_at || new Date().toISOString();

    DEFAULT_BRANCH_DOC_TYPES.forEach((item) => {
      const fromMap = normalizeDocEntry(rawDocs[item.key], `${item.label}.pdf`);
      const fromCol = normalizeDocEntry(branch[`doc_${item.key}`], `${item.label}.pdf`);
      const fileData = fromMap.file || fromMap.url || fromCol.file || null;
      const addedTime = fromMap.added_at || fromCol.added_at || (fileData ? branchCreated : null);

      let status = 'Not Uploaded';
      if (fileData) {
        if (fromMap.status) {
          status = fromMap.status;
        } else if (branchIsVerified) {
          status = 'Verified';
        } else {
          status = 'Pending';
        }
      }

      const isVerified = status === 'Verified';

      list.push({
        id: item.key,
        key: item.key,
        file_type: item.label,
        added_time: addedTime,
        verified_time: isVerified ? (fromMap.verified_at || branch.updated_at || addedTime) : null,
        expiry: fromMap.expiry_date || (addedTime ? formatExpiryDate(addedTime, 4) : '—'),
        file: fileData,
        file_name: fromMap.file_name || fromCol.file_name || `${item.label}.pdf`,
        is_image: fromMap.is_image !== false && !String(fromMap.file_name || '').toLowerCase().endsWith('.pdf'),
        status,
      });
    });

    // Include any archived / previously replaced expired documents stored in documents.history
    const historyArr = Array.isArray(rawDocs.history) ? rawDocs.history : [];
    historyArr.forEach((h, idx) => {
      list.push({
        id: h.id || `expired_${h.key || idx}_${idx}`,
        key: h.key || 'kyc',
        file_type: h.file_type || h.label || 'Document',
        added_time: h.added_at || null,
        verified_time: h.verified_at || null,
        expiry: h.expiry_date || (h.added_at ? formatExpiryDate(h.added_at, 4) : '—'),
        file: h.file || null,
        file_name: h.file_name || 'Previous Document',
        is_image: h.is_image !== false,
        status: 'Expired',
      });
    });

    return list;
  }, [branch, rawDocs]);

  const handleViewDocument = (doc) => {
    if (!doc.file) {
      setSelectedDocKey(doc.key || 'kyc');
      setSaveError('');
      setSaveSuccess('');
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
          owner_type: 'branch',
          owner_name: branch.name,
          owner_code: branch.branch_code || branch.id,
          verification_status: String(doc.status || '').toLowerCase(),
          is_image: doc.is_image,
        }}
        onClose={closeModal}
      />,
      'wide'
    );
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSaveError('');
    try {
      const res = await readFileSmart(file, 1000, 0.85);
      setUploadingFile(res.dataUrl);
      setUploadingFileName(res.name);
    } catch (err) {
      setSaveError(err.message || 'Could not process selected file.');
    }
  };

  const handleSaveUpload = async (e) => {
    e.preventDefault();
    setSaveError('');
    if (!uploadingFile) {
      setSaveError('Please select an image or PDF file to upload.');
      return;
    }

    setIsSaving(true);
    setSaveSuccess('');
    try {
      const nowIso = new Date().toISOString();
      const docTypeInfo = DEFAULT_BRANCH_DOC_TYPES.find((d) => d.key === selectedDocKey);
      const prevEntry = normalizeDocEntry(rawDocs[selectedDocKey], docTypeInfo?.label || 'Document');
      const prevHistory = Array.isArray(rawDocs.history) ? rawDocs.history : [];

      const nextHistory = prevEntry.file
        ? [
            {
              id: `prev_${selectedDocKey}_${Date.now()}`,
              key: selectedDocKey,
              file_type: docTypeInfo?.label || selectedDocKey,
              file: prevEntry.file,
              file_name: prevEntry.file_name || `${docTypeInfo?.label || selectedDocKey}`,
              added_at: prevEntry.added_at || branch.created_at || nowIso,
              verified_at: null,
              expiry_date: prevEntry.expiry_date || formatExpiryDate(prevEntry.added_at || nowIso, 4),
              is_image: prevEntry.is_image !== false,
              status: 'Expired',
            },
            ...prevHistory,
          ].slice(0, 12)
        : prevHistory;

      const updatedDocs = {
        ...rawDocs,
        [selectedDocKey]: {
          file: uploadingFile,
          file_name: uploadingFileName,
          added_at: nowIso,
          expiry_date: formatExpiryDate(nowIso, 4),
          status: 'Pending',
          is_image: !uploadingFileName.toLowerCase().endsWith('.pdf'),
        },
        history: nextHistory,
      };

      await updateBranch(branch.id, {
        documents: updatedDocs,
        [`doc_${selectedDocKey}`]: uploadingFile,
      });

      setSaveSuccess('Document uploaded successfully and submitted for admin verification!');
      setTimeout(() => {
        setUploadModalOpen(false);
        setUploadingFile(null);
        setUploadingFileName('');
        setSaveSuccess('');
      }, 1400);
    } catch (err) {
      console.error('Failed to upload branch document:', err);
      setSaveError(err?.message || 'Failed to save document. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div style={{ padding: '4px 0 30px' }}>
      {/* Main White Container Card (Matching Screenshot) */}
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
        {/* Header: Title & Upload Button */}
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
            onClick={() => {
              setSaveError('');
              setSaveSuccess('');
              setUploadModalOpen(true);
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              minHeight: '40px',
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

        {/* Desktop / Tablet Table */}
        <div style={{ overflowX: 'auto' }}>
          <table
            style={{
              width: '100%',
              minWidth: '680px',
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
                  textTransform: 'uppercase',
                  fontSize: '11.5px',
                  letterSpacing: '0.03em',
                }}
              >
                <th style={{ padding: '12px 18px', fontWeight: 700 }}>File Type</th>
                <th style={{ padding: '12px 18px', fontWeight: 700 }}>Added Time</th>
                <th style={{ padding: '12px 18px', fontWeight: 700 }}>Verified Time</th>
                <th style={{ padding: '12px 18px', fontWeight: 700 }}>Expiry</th>
                <th style={{ padding: '12px 18px', fontWeight: 700, textAlign: 'center', width: '80px' }}>View</th>
                <th style={{ padding: '12px 18px', fontWeight: 700 }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {documentRows.map((row, idx) => {
                const isVerified = row.status === 'Verified';
                const isPending = row.status === 'Pending';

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
                    <td style={{ padding: '14px 18px', color: '#1e293b', fontWeight: 600 }}>
                      {row.file_type}
                    </td>

                    {/* Added Time */}
                    <td style={{ padding: '14px 18px', color: '#475569' }}>
                      {row.added_time ? formatDocDateTime(row.added_time) : '—'}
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
                        title={row.file ? 'Click to preview document' : 'No document uploaded — Click to upload'}
                        style={{
                          background: 'none',
                          border: 'none',
                          cursor: 'pointer',
                          color: row.file ? '#334155' : '#94a3b8',
                          padding: '6px',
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
                        fontWeight: 600,
                        color: isVerified ? '#15803d' : isPending ? '#b45309' : '#64748b',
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

      {/* Upload Document Modal */}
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
                Upload Branch KYC / Legal Document
              </h3>
              <button
                type="button"
                onClick={() => setUploadModalOpen(false)}
                style={{
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  color: '#64748b',
                  padding: '4px',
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

            {saveError && (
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
                <span>{saveError}</span>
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
                    minHeight: '42px',
                    padding: '9px 12px',
                    borderRadius: '6px',
                    border: '1px solid #cbd5e1',
                    fontSize: '13px',
                    background: '#ffffff',
                    outline: 'none',
                  }}
                >
                  {DEFAULT_BRANCH_DOC_TYPES.map((dt) => (
                    <option key={dt.key} value={dt.key}>
                      {dt.label}
                    </option>
                  ))}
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
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
                      {!uploadingFileName.toLowerCase().endsWith('.pdf') && (
                        <img
                          src={uploadingFile}
                          alt="Document Preview"
                          style={{ maxHeight: '120px', borderRadius: '6px', border: '1px solid #cbd5e1', objectFit: 'contain' }}
                        />
                      )}
                      <div style={{ fontSize: '12.5px', fontWeight: 600, color: '#0f172a' }}>{uploadingFileName}</div>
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
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        Remove &amp; Choose Another
                      </button>
                    </div>
                  ) : (
                    <label style={{ cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', margin: 0 }}>
                      <UploadCloud size={26} color="#64748b" />
                      <span style={{ fontSize: '13px', fontWeight: 600, color: '#334155' }}>
                        Click to choose PDF or Image file
                      </span>
                      <span style={{ fontSize: '11.5px', color: '#94a3b8' }}>PNG, JPG, WebP, or PDF</span>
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

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px', paddingTop: '10px', borderTop: '1px solid #f1f5f9' }}>
                <button
                  type="button"
                  onClick={() => setUploadModalOpen(false)}
                  disabled={isSaving}
                  style={{
                    minHeight: '40px',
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
                  disabled={isSaving}
                  style={{
                    minHeight: '40px',
                    padding: '8px 18px',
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
                  }}
                >
                  {isSaving ? (
                    <>
                      <Loader2 size={14} className="spin" /> Uploading...
                    </>
                  ) : (
                    'Upload & Save'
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

export default BranchDocumentsPage;
