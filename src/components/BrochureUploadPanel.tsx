import { useEffect, useState, type ChangeEvent } from 'react';
import type { BrochureMetadata, ExtractionJob, ExtractionStatus } from '../types/api';
import { formatFileSize, isSupportedBrochureFile } from '../utils/validation';

interface BrochureUploadPanelProps {
  useMocks: boolean;
  extractionJob: ExtractionJob | null;
  isUploading: boolean;
  uploadError: string | null;
  onUploadFile: (file: File) => Promise<void>;
  onLoadSampleBrochure: () => Promise<void>;
}

function getStatusBadgeClass(status: ExtractionStatus): string {
  switch (status) {
    case 'CONFIRMED':
      return 'badge badge-success';
    case 'NEEDS_REVIEW':
      return 'badge badge-warning';
    case 'FAILED':
      return 'badge badge-danger';
    default:
      return 'badge badge-info';
  }
}

export function BrochureUploadPanel({
  useMocks,
  extractionJob,
  isUploading,
  uploadError,
  onUploadFile,
  onLoadSampleBrochure,
}: BrochureUploadPanelProps) {
  const [localFile, setLocalFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  useEffect(() => {
    if (!localFile) {
      setPreviewUrl(null);
      return undefined;
    }
    const objectUrl = URL.createObjectURL(localFile);
    setPreviewUrl(objectUrl);
    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [localFile]);

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const selected = event.target.files?.[0];
    if (!selected) return;

    if (!isSupportedBrochureFile(selected)) {
      setFileError('Unsupported file format. Please upload a PDF, JPG, or PNG brochure.');
      return;
    }

    setFileError(null);
    setLocalFile(selected);
    await onUploadFile(selected);
  };

  const activeBrochure: BrochureMetadata | null = extractionJob?.brochure ?? null;
  const isImagePreview =
    localFile?.type.startsWith('image/') ||
    /\.(jpg|jpeg|png)$/i.test(localFile?.name ?? '');
  const isPdfPreview =
    localFile?.type === 'application/pdf' || /\.pdf$/i.test(localFile?.name ?? '');

  return (
    <section className="card" aria-labelledby="brochure-upload-heading">
      <div className="card-header">
        <div>
          <h2 id="brochure-upload-heading" className="card-title">
            1. Brochure Upload &amp; Preview
          </h2>
          <p className="card-subtitle">
            Upload a host fest brochure (PDF, JPG, or PNG) to extract draft events for review.
          </p>
        </div>
        {extractionJob && (
          <span className={getStatusBadgeClass(extractionJob.status)}>
            Status: {extractionJob.status.replace('_', ' ')}
          </span>
        )}
      </div>

      {useMocks && (
        <div className="alert alert-info">
          <strong>Demo Mode:</strong> Use the sample brochure button below for simulated extraction,
          or choose a local PDF/JPG/PNG to test file preview. Demo Mode never pretends to read new
          uploads — real extraction runs on your Spring Boot backend in API Mode.
        </div>
      )}

      {extractionJob?.warningMessage && (
        <div className="alert alert-warning" role="status">
          {extractionJob.warningMessage}
        </div>
      )}

      {(fileError || uploadError) && (
        <div className="alert alert-danger" role="alert">
          {fileError ?? uploadError}
        </div>
      )}

      <div className="stack">
        <div className="field">
          <label htmlFor="brochure-file-input" className="field-label">
            Select Brochure File (PDF, JPG, PNG)
          </label>
          <input
            id="brochure-file-input"
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
            className="input"
            disabled={isUploading}
            onChange={handleFileChange}
          />
          <span className="field-hint">
            Accepted formats: PDF documents and JPG/PNG photos of printed posters.
          </span>
        </div>

        {useMocks && (
          <div className="row">
            <button
              type="button"
              className="btn btn-primary"
              disabled={isUploading}
              onClick={() => {
                setLocalFile(null);
                setFileError(null);
                void onLoadSampleBrochure();
              }}
            >
              {isUploading ? 'Processing...' : 'Load Sample Brochure (TechSpark 2026)'}
            </button>
          </div>
        )}

        {(localFile || activeBrochure) && (
          <div className="preview-box" data-testid="brochure-preview">
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <div>
                <strong>{localFile ? localFile.name : activeBrochure?.fileName}</strong>
                <div className="field-hint">
                  {localFile
                    ? `${localFile.type || 'file'} • ${formatFileSize(localFile.size)}`
                    : `${activeBrochure?.contentType} • ${formatFileSize(activeBrochure?.fileSizeBytes ?? 0)}`}
                </div>
              </div>
              {activeBrochure?.isSampleBrochure && (
                <span className="badge badge-warning">Sample Demo Brochure</span>
              )}
            </div>

            {previewUrl && isImagePreview && (
              <img
                src={previewUrl}
                alt={`Preview of ${localFile?.name ?? 'uploaded brochure'}`}
                className="preview-image"
              />
            )}

            {previewUrl && isPdfPreview && (
              <object
                data={previewUrl}
                type="application/pdf"
                className="preview-pdf"
                aria-label={`PDF preview of ${localFile?.name ?? 'brochure'}`}
              >
                <p className="field-hint" style={{ marginTop: '0.75rem' }}>
                  PDF preview ready ({localFile?.name}). Your browser does not embed PDFs inline in
                  this view.
                </p>
              </object>
            )}

            {!localFile && activeBrochure?.isSampleBrochure && (
              <div className="excerpt-box" style={{ marginTop: '0.75rem' }}>
                <strong>Simulated Brochure Loaded:</strong> TechSpark 2026 Inter-Collegiate Fest
                (5-page sample PDF). 4 events drafted — 1 event has unclear timing/limit fields
                flagged for review.
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
