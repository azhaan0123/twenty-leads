import React, { useState, useRef } from 'react';
import {
  X,
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  ArrowLeft,
  Check,
  Layers,
} from 'lucide-react';
import { ImportInspectionResult } from '../types';
import { inspectSpreadsheetFile, commitSpreadsheetImport } from '../services/api';

interface SmartImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportCompleted: () => void;
}

export const SmartImportModal: React.FC<SmartImportModalProps> = ({
  isOpen,
  onClose,
  onImportCompleted,
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [inspectionResult, setInspectionResult] = useState<ImportInspectionResult | null>(null);
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleFileChange = async (file: File) => {
    setSelectedFile(file);
    setIsLoading(true);
    setErrorMsg('');
    try {
      const result = await inspectSpreadsheetFile(file);
      setInspectionResult(result);
      setStep(2);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to inspect file');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileChange(e.dataTransfer.files[0]);
    }
  };

  const handleCommit = async () => {
    if (!inspectionResult) return;
    setIsLoading(true);
    setErrorMsg('');
    try {
      const res = await commitSpreadsheetImport(inspectionResult, skipDuplicates);
      alert(res.message);
      onImportCompleted();
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to commit import');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-content" style={{ maxWidth: '780px' }} onClick={(e) => e.stopPropagation()}>
        {/* Modal Header */}
        <div
          style={{
            padding: '16px 20px',
            borderBottom: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FileSpreadsheet size={18} color="var(--brand-primary)" />
            <h3 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
              Smart Spreadsheet Importer (CSV / Excel)
            </h3>
          </div>
          <button className="btn btn-subtle btn-icon" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        {/* Stepper Progress */}
        <div style={{ display: 'flex', borderBottom: '1px solid var(--border-subtle)', backgroundColor: '#f8fafc', padding: '10px 20px', gap: '20px' }}>
          {[
            { num: 1, label: '1. Select File' },
            { num: 2, label: '2. Header Mapping' },
            { num: 3, label: '3. Inspection & Commit' },
          ].map((s) => (
            <div
              key={s.num}
              style={{
                fontSize: '12px',
                fontWeight: step === s.num ? 700 : 500,
                color: step === s.num ? 'var(--brand-primary)' : 'var(--text-tertiary)',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <span>{s.label}</span>
            </div>
          ))}
        </div>

        {/* Modal Body */}
        <div style={{ padding: '24px', flex: 1, overflowY: 'auto' }}>
          {errorMsg && (
            <div style={{ padding: '10px 14px', backgroundColor: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', borderRadius: 'var(--radius-md)', fontSize: '13px', marginBottom: '16px' }}>
              {errorMsg}
            </div>
          )}

          {/* STEP 1: Upload File */}
          {step === 1 && (
            <div
              onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
              onDragLeave={() => setIsDragOver(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              style={{
                border: isDragOver ? '2px dashed var(--brand-primary)' : '2px dashed var(--border-medium)',
                backgroundColor: isDragOver ? 'var(--brand-subtle)' : '#f8fafc',
                borderRadius: 'var(--radius-lg)',
                padding: '48px 24px',
                textAlign: 'center',
                cursor: 'pointer',
                transition: 'all var(--transition-fast)',
              }}
            >
              <input
                type="file"
                ref={fileInputRef}
                accept=".csv, .xlsx, .xls"
                style={{ display: 'none' }}
                onChange={(e) => {
                  if (e.target.files && e.target.files[0]) {
                    handleFileChange(e.target.files[0]);
                  }
                }}
              />
              <Upload size={36} color="var(--brand-primary)" style={{ margin: '0 auto 12px auto' }} />
              <h4 style={{ fontSize: '16px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '4px' }}>
                {isLoading ? 'Analyzing Spreadsheet...' : 'Drop your CSV or Excel file here'}
              </h4>
              <p style={{ fontSize: '13px', color: 'var(--text-tertiary)', margin: 0 }}>
                Supports .csv, .xlsx, and .xls spreadsheets with automatic header mapping
              </p>
            </div>
          )}

          {/* STEP 2: Header Mapping Preview */}
          {step === 2 && inspectionResult && (
            <div>
              <div style={{ fontSize: '14px', fontWeight: 600, marginBottom: '12px', color: 'var(--text-primary)' }}>
                Auto-Mapped Columns ({Object.keys(inspectionResult.mappedFields).length} mapped, {inspectionResult.unmappedHeaders.length} custom extra attributes)
              </div>

              <div style={{ maxHeight: '280px', overflowY: 'auto', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-md)' }}>
                <table style={{ width: '100%', fontSize: '12px', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ backgroundColor: '#f8fafc', borderBottom: '1px solid var(--border-subtle)' }}>
                      <th style={{ padding: '8px 12px', textAlign: 'left' }}>CRM Field</th>
                      <th style={{ padding: '8px 12px', textAlign: 'left' }}>Spreadsheet Header</th>
                      <th style={{ padding: '8px 12px', textAlign: 'left' }}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(inspectionResult.mappedFields).map(([crmField, fileHeader]) => (
                      <tr key={crmField} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                        <td style={{ padding: '8px 12px', fontWeight: 600, color: 'var(--text-primary)' }}>{crmField}</td>
                        <td style={{ padding: '8px 12px', color: 'var(--text-secondary)' }}>"{fileHeader}"</td>
                        <td style={{ padding: '8px 12px' }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', color: '#059669', fontSize: '11px', fontWeight: 600 }}>
                            <Check size={12} /> Auto-Mapped
                          </span>
                        </td>
                      </tr>
                    ))}
                    {inspectionResult.unmappedHeaders.map((header) => (
                      <tr key={header} style={{ borderBottom: '1px solid var(--border-subtle)', backgroundColor: '#fffbeb' }}>
                        <td style={{ padding: '8px 12px', fontStyle: 'italic', color: '#92400e' }}>extra_data["{header}"]</td>
                        <td style={{ padding: '8px 12px', color: '#92400e' }}>"{header}"</td>
                        <td style={{ padding: '8px 12px' }}>
                          <span style={{ color: '#b45309', fontSize: '11px', fontWeight: 600 }}>
                            Stored in Extra Attributes
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* STEP 3: Inspection Report & Summary */}
          {step === 3 && inspectionResult && (
            <div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '12px', marginBottom: '20px' }}>
                <div className="glass-card" style={{ padding: '12px', textAlign: 'center' }}>
                  <div style={{ fontSize: '20px', fontWeight: 700, color: 'var(--text-primary)' }}>{inspectionResult.totalRows}</div>
                  <div style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>Total Rows</div>
                </div>
                <div className="glass-card" style={{ padding: '12px', textAlign: 'center', backgroundColor: '#f0fdf4' }}>
                  <div style={{ fontSize: '20px', fontWeight: 700, color: '#16a34a' }}>{inspectionResult.validRows}</div>
                  <div style={{ fontSize: '11px', color: '#15803d' }}>Ready to Ingest</div>
                </div>
                <div className="glass-card" style={{ padding: '12px', textAlign: 'center', backgroundColor: '#fffbeb' }}>
                  <div style={{ fontSize: '20px', fontWeight: 700, color: '#d97706' }}>{inspectionResult.duplicateRows}</div>
                  <div style={{ fontSize: '11px', color: '#b45309' }}>Duplicates</div>
                </div>
                <div className="glass-card" style={{ padding: '12px', textAlign: 'center', backgroundColor: '#fef2f2' }}>
                  <div style={{ fontSize: '20px', fontWeight: 700, color: '#dc2626' }}>{inspectionResult.invalidRows}</div>
                  <div style={{ fontSize: '11px', color: '#b91c1c' }}>Errors</div>
                </div>
              </div>

              {/* Deduplication Switch */}
              <div style={{ padding: '12px', background: '#f8fafc', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-md)', marginBottom: '16px' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13px' }}>
                  <input
                    type="checkbox"
                    checked={skipDuplicates}
                    onChange={(e) => setSkipDuplicates(e.target.checked)}
                  />
                  <span>
                    <strong>Skip existing duplicates</strong> (Prevents re-importing leads with matching email or phone)
                  </span>
                </label>
              </div>

              {/* Preview Table Snippet */}
              <div style={{ fontSize: '13px', fontWeight: 600, marginBottom: '8px' }}>
                Sample Preview (First 5 Rows):
              </div>
              <div style={{ maxHeight: '200px', overflowY: 'auto', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-md)' }}>
                <table style={{ width: '100%', fontSize: '12px', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ backgroundColor: '#f8fafc', borderBottom: '1px solid var(--border-subtle)' }}>
                      <th style={{ padding: '6px 10px', textAlign: 'left' }}>#</th>
                      <th style={{ padding: '6px 10px', textAlign: 'left' }}>Name</th>
                      <th style={{ padding: '6px 10px', textAlign: 'left' }}>Email</th>
                      <th style={{ padding: '6px 10px', textAlign: 'left' }}>Phone</th>
                      <th style={{ padding: '6px 10px', textAlign: 'left' }}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {inspectionResult.previewRows.slice(0, 5).map((row) => (
                      <tr key={row.rowNumber} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                        <td style={{ padding: '6px 10px' }}>{row.rowNumber}</td>
                        <td style={{ padding: '6px 10px', fontWeight: 600 }}>{row.firstName} {row.lastName || ''}</td>
                        <td style={{ padding: '6px 10px' }}>{row.email || '—'}</td>
                        <td style={{ padding: '6px 10px' }}>{row.phone || '—'}</td>
                        <td style={{ padding: '6px 10px' }}>
                          {row.isDuplicate ? (
                            <span style={{ color: '#d97706', fontSize: '11px', fontWeight: 600 }}>Duplicate</span>
                          ) : (
                            <span style={{ color: '#16a34a', fontSize: '11px', fontWeight: 600 }}>Valid</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div
          style={{
            padding: '14px 20px',
            borderTop: '1px solid var(--border-subtle)',
            backgroundColor: '#f8fafc',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          {step > 1 ? (
            <button className="btn btn-secondary" onClick={() => setStep((step - 1) as any)}>
              <ArrowLeft size={14} />
              <span>Back</span>
            </button>
          ) : (
            <div />
          )}

          <div style={{ display: 'flex', gap: '8px' }}>
            <button className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            {step === 2 && (
              <button className="btn btn-primary" onClick={() => setStep(3)}>
                <span>Inspect & Validate</span>
                <ArrowRight size={14} />
              </button>
            )}
            {step === 3 && (
              <button className="btn btn-primary" onClick={handleCommit} disabled={isLoading}>
                <CheckCircle2 size={14} />
                <span>{isLoading ? 'Ingesting Leads...' : 'Commit & Import Leads'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
