import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import type { FestDetail } from '../types/api';
import {
  formatIsoDateTime,
  isoToLocalInputValue,
  localInputValueToIsoWithOffset,
} from '../utils/datetime';

interface PublishSharePanelProps {
  fest: FestDetail;
  isBusy: boolean;
  actionError: string | null;
  actionMessage: string | null;
  onPublish: (deadlineIso: string) => Promise<void>;
  onCloseSubmissions: () => Promise<void>;
}

export function PublishSharePanel({
  fest,
  isBusy,
  actionError,
  actionMessage,
  onPublish,
  onCloseSubmissions,
}: PublishSharePanelProps) {
  const defaultDeadline = () => {
    if (fest.applicationDeadline) {
      return isoToLocalInputValue(fest.applicationDeadline);
    }
    const d = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
    d.setHours(18, 0, 0, 0);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  const [deadlineInput, setDeadlineInput] = useState(defaultDeadline);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setDeadlineInput(defaultDeadline());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fest.id, fest.applicationDeadline]);

  const confirmedEvents = fest.events.filter((e) => e.confirmed);
  const sharePath = fest.publicCode ? `/apply/${fest.publicCode}` : null;
  const fullShareUrl =
    sharePath && typeof window !== 'undefined'
      ? `${window.location.origin}${sharePath}`
      : sharePath;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const iso = localInputValueToIsoWithOffset(deadlineInput);
    if (!iso) return;
    await onPublish(iso);
  };

  const handleCopy = async () => {
    if (!fullShareUrl || !navigator.clipboard) return;
    await navigator.clipboard.writeText(fullShareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <section className="card" aria-labelledby="publish-heading">
      <div className="card-header">
        <div>
          <h2 id="publish-heading" className="card-title">
            Publish Student Interest Form
          </h2>
          <p className="card-subtitle">
            Set the student application deadline and share one link for class groups. Only confirmed
            events appear on the public form.
          </p>
        </div>
        <span
          className={
            fest.status === 'PUBLISHED'
              ? 'badge badge-success'
              : fest.status === 'CLOSED'
                ? 'badge badge-danger'
                : 'badge badge-neutral'
          }
        >
          {fest.status}
        </span>
      </div>

      {actionError && (
        <div className="alert alert-danger" role="alert">
          {actionError}
        </div>
      )}
      {actionMessage && (
        <div className="alert alert-success" role="status">
          {actionMessage}
        </div>
      )}

      {confirmedEvents.length === 0 && (
        <div className="alert alert-warning">
          Confirm at least one event in Step 1 before publishing the student interest form.
        </div>
      )}

      <div className="grid-2">
        <form onSubmit={handleSubmit} className="preview-box">
          <h3 style={{ marginTop: 0, fontSize: '1rem' }}>Deadline &amp; Publishing</h3>

          <div className="field">
            <label htmlFor="publish-deadline-input" className="field-label">
              Application Deadline
            </label>
            <input
              id="publish-deadline-input"
              type="datetime-local"
              required
              className="input"
              value={deadlineInput}
              onChange={(e) => setDeadlineInput(e.target.value)}
            />
            <span className="field-hint">
              Current deadline: {formatIsoDateTime(fest.applicationDeadline)}
            </span>
          </div>

          <div className="row">
            <button
              type="submit"
              className="btn btn-primary"
              disabled={isBusy || confirmedEvents.length === 0}
            >
              {fest.status === 'PUBLISHED' ? 'Update Deadline' : 'Publish Interest Form'}
            </button>

            {fest.status === 'PUBLISHED' && (
              <button
                type="button"
                className="btn btn-danger"
                disabled={isBusy}
                onClick={() => void onCloseSubmissions()}
              >
                Close Submissions Now
              </button>
            )}
          </div>
        </form>

        <div className="preview-box">
          <h3 style={{ marginTop: 0, fontSize: '1rem' }}>Shareable Class Group Link</h3>
          {sharePath ? (
            <div className="stack">
              <div>
                <div className="field-hint">Public code:</div>
                <code style={{ fontFamily: 'var(--font-mono)', fontWeight: 700 }}>
                  {fest.publicCode}
                </code>
              </div>

              <div className="field" style={{ marginBottom: 0 }}>
                <label htmlFor="share-link-readonly" className="field-label">
                  Student Form URL
                </label>
                <input
                  id="share-link-readonly"
                  readOnly
                  className="input"
                  value={fullShareUrl ?? sharePath}
                />
              </div>

              <div className="row">
                <button type="button" className="btn" onClick={() => void handleCopy()}>
                  {copied ? 'Copied Link' : 'Copy Link'}
                </button>
                <Link to={sharePath} className="btn btn-primary">
                  Open Public Student Form
                </Link>
              </div>
              <p className="field-hint" style={{ margin: 0 }}>
                Confirmed events visible to students: {confirmedEvents.length} of{' '}
                {fest.events.length}.
              </p>
            </div>
          ) : (
            <p className="card-subtitle">
              Publish the form to generate a unique shareable link for class groups.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
