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
            Brochure upload &amp; preview
          </h2>
          <p className="card-subtitle">
            Upload a PDF, JPG, or PNG fest brochure to draft events for review.
          </p>
        </div>
        {extractionJob && (
          <span className={getStatusBadgeClass(extractionJob.status)}>
            {extractionJob.status === 'CONFIRMED' ? '✓ Confirmed' : `! ${extractionJob.status.replace('_', ' ')}`}
          </span>
        )}
      </div>

      {extractionJob?.warningMessage ? (
        <div className="alert alert-warning" role="status">
          {extractionJob.warningMessage}
        </div>
      ) : (
        useMocks && (
          <div className="alert alert-info">
            Demo Mode: Load the sample brochure for simulated extraction, or pick a local file to
            test preview (real parsing runs on Spring Boot).
          </div>
        )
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
              <div style={{ minWidth: 0 }}>
                <strong style={{ overflowWrap: 'anywhere' }}>
                  {localFile ? localFile.name : activeBrochure?.fileName}
                </strong>
                <div className="field-hint">
                  {localFile
                    ? `${localFile.type || 'file'} • ${formatFileSize(localFile.size)}`
                    : `${activeBrochure?.contentType} • ${formatFileSize(activeBrochure?.fileSizeBytes ?? 0)}`}
                </div>
              </div>
              {activeBrochure?.isSampleBrochure && (
                <span className="badge badge-warning">Sample Demo</span>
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
                  PDF preview ready ({localFile?.name}).
                </p>
              </object>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
