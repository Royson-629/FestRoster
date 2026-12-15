import { useEffect, useMemo, useState } from 'react';
import type { EventFormat, FestEvent, UnclearFieldKey } from '../types/api';
import {
  formatEventTimeRange,
  isoToLocalInputValue,
  localInputValueToIsoWithOffset,
} from '../utils/datetime';
import { EventArtwork } from './EventArtwork';

interface EventReviewEditorProps {
  events: FestEvent[];
  isSaving: boolean;
  saveMessage: string | null;
  saveError: string | null;
  onSaveEvents: (events: FestEvent[], markConfirmed: boolean) => Promise<void>;
}

const UNCLEAR_LABELS: Record<UnclearFieldKey, string> = {
  name: 'Event Name',
  startTime: 'Start Time',
  endTime: 'End Time',
  venue: 'Venue',
  format: 'Format',
  participantLimit: 'Participant Limit',
  eligibility: 'Eligibility',
  rules: 'Rules',
};

function createBlankEvent(): FestEvent {
  return {
    id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: '',
    startTime: null,
    endTime: null,
    venue: '',
    format: 'INDIVIDUAL',
    participantLimit: 2,
    teamSizeMin: null,
    teamSizeMax: null,
    eligibility: '',
    rules: '',
    sourcePage: null,
    sourceExcerpt: null,
    unclearFields: [],
    reviewNote: null,
    confirmed: false,
  };
}

export function EventReviewEditor({
  events,
  isSaving,
  saveMessage,
  saveError,
  onSaveEvents,
}: EventReviewEditorProps) {
  const [draftEvents, setDraftEvents] = useState<FestEvent[]>(events);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    setDraftEvents(events);
  }, [events]);

  const updateEvent = (eventId: string, updater: (prev: FestEvent) => FestEvent) => {
    setDraftEvents((prev) => prev.map((ev) => (ev.id === eventId ? updater(ev) : ev)));
  };

  const clearUnclearFlag = (eventId: string, field: UnclearFieldKey) => {
    updateEvent(eventId, (ev) => ({
      ...ev,
      unclearFields: ev.unclearFields.filter((f) => f !== field),
    }));
  };

  const toggleUnclearFlag = (eventId: string, field: UnclearFieldKey) => {
    updateEvent(eventId, (ev) => {
      const exists = ev.unclearFields.includes(field);
      return {
        ...ev,
        unclearFields: exists
          ? ev.unclearFields.filter((f) => f !== field)
          : [...ev.unclearFields, field],
      };
    });
  };

  const handleAddEvent = () => {
    setDraftEvents((prev) => [...prev, createBlankEvent()]);
  };

  const handleRemoveEvent = (eventId: string) => {
    setDraftEvents((prev) => prev.filter((ev) => ev.id !== eventId));
  };

  const handleSave = async (confirmAll: boolean) => {
    for (const ev of draftEvents) {
      if (!ev.name.trim()) {
        setValidationError('Every event must have a name before saving.');
        return;
      }
      if (ev.startTime && ev.endTime && new Date(ev.endTime) <= new Date(ev.startTime)) {
        setValidationError(`End time must be after start time for "${ev.name}".`);
        return;
      }
    }
    setValidationError(null);

    const payload = draftEvents.map((ev) => ({
      ...ev,
      name: ev.name.trim(),
      venue: ev.venue.trim(),
      eligibility: ev.eligibility.trim(),
      rules: ev.rules.trim(),
      confirmed: confirmAll ? true : ev.confirmed,
    }));

    setDraftEvents(payload);
    await onSaveEvents(payload, confirmAll);
  };

  const totalUnclearCount = draftEvents.reduce((sum, ev) => sum + ev.unclearFields.length, 0);
  const confirmedCount = draftEvents.filter((e) => e.confirmed).length;

  // Put "Needs review" / unclear events first while preserving relative order
  const orderedEvents = useMemo(() => {
    const needsReview: FestEvent[] = [];
    const ready: FestEvent[] = [];
    for (const ev of draftEvents) {
      if (!ev.confirmed || ev.unclearFields.length > 0) {
        needsReview.push(ev);
      } else {
        ready.push(ev);
      }
    }
    return [...needsReview, ...ready];
  }, [draftEvents]);

  return (
    <section className="stack" aria-labelledby="event-review-heading">
      <div className="row" style={{ justifyContent: 'space-between', padding: '0.15rem 0.1rem' }}>
        <div>
          <h2 id="event-review-heading" className="card-title">
            Review &amp; confirm events
          </h2>
          <p className="card-subtitle">
            Confirm extracted timings, limits, and rules for both forms.
          </p>
        </div>
        <div className="row">
          <span className="badge badge-neutral">
            {confirmedCount} of {draftEvents.length} confirmed
          </span>
          {totalUnclearCount > 0 && (
            <span className="badge badge-warning">
              {totalUnclearCount} unclear
            </span>
          )}
        </div>
      </div>

      {validationError && (
        <div className="alert alert-danger" role="alert">
          {validationError}
        </div>
      )}
      {saveError && (
        <div className="alert alert-danger" role="alert">
          {saveError}
        </div>
      )}
      {saveMessage && (
        <div className="alert alert-success" role="status">
          {saveMessage}
        </div>
      )}

      {draftEvents.length === 0 ? (
        <div className="preview-box" style={{ textAlign: 'center', padding: '1.5rem 1rem' }}>
          <p style={{ margin: '0 0 0.75rem', color: 'var(--text-secondary)' }}>
            No events yet. Load the sample brochure, upload a file, or add an event manually.
          </p>
          <button type="button" className="btn btn-primary" onClick={handleAddEvent}>
            + Add Event Manually
          </button>
        </div>
      ) : (
        <div className="stack">
          {orderedEvents.map((ev, index) => {
            const isUnclear = (field: UnclearFieldKey) => ev.unclearFields.includes(field);
            return (
              <article
                key={ev.id}
                className="card"
                style={{
                  borderColor:
                    ev.unclearFields.length > 0 ? 'var(--amber-border)' : 'var(--border-color)',
                }}
              >
                <div className="card-header" style={{ marginBottom: '12px' }}>
                  <div className="row" style={{ alignItems: 'flex-start', flex: '1 1 220px', flexWrap: 'nowrap' }}>
                    <EventArtwork eventName={ev.name || 'Event'} size="md" />
                    <div style={{ minWidth: 0 }}>
                      <div className="row">
                        <strong>
                          {index + 1}. {ev.name || 'Untitled Event'}
                        </strong>
                        {ev.confirmed ? (
                          <span className="badge badge-sage">✓ Confirmed</span>
                        ) : (
                          <span className="badge badge-warning">Needs Review</span>
                        )}
                        {ev.unclearFields.length > 0 && (
                          <span className="badge badge-warning">
                            Unclear: {ev.unclearFields.map((f) => UNCLEAR_LABELS[f]).join(', ')}
                          </span>
                        )}
                      </div>
                      <div className="field-hint" style={{ marginTop: '2px' }}>
                        {formatEventTimeRange(ev.startTime, ev.endTime)}
                        {ev.sourcePage ? ` • Source: Page ${ev.sourcePage}` : ''}
                      </div>
                    </div>
                  </div>
                  <div className="row">
                    <label className="check-row" style={{ padding: 0, fontSize: '0.86rem' }}>
                      <input
                        type="checkbox"
                        checked={ev.confirmed}
                        onChange={(e) =>
                          updateEvent(ev.id, (prev) => ({ ...prev, confirmed: e.target.checked }))
                        }
                      />
                      Confirmed
                    </label>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => handleRemoveEvent(ev.id)}
                    >
                      Remove
                    </button>
                  </div>
                </div>

                {ev.reviewNote && (
                  <div className="alert alert-warning" style={{ marginBottom: '0.75rem' }}>
                    <strong>! Review Note:</strong> {ev.reviewNote}
                  </div>
                )}

                {ev.sourceExcerpt && (
                  <details className="details-box" style={{ marginBottom: '0.8rem' }}>
                    <summary className="details-summary">
                      Source excerpt{ev.sourcePage ? ` (Page ${ev.sourcePage})` : ''}
                    </summary>
                    <div className="details-body">{ev.sourceExcerpt}</div>
                  </details>
                )}

                <div className="grid-2">
                  <div className="field">
                    <label htmlFor={`${ev.id}-name`} className="field-label">
                      Event Name
                      {isUnclear('name') && <span className="badge badge-warning">Unclear</span>}
                    </label>
                    <input
                      id={`${ev.id}-name`}
                      className={`input ${isUnclear('name') ? 'input-unclear' : ''}`}
                      value={ev.name}
                      onChange={(e) => {
                        clearUnclearFlag(ev.id, 'name');
                        updateEvent(ev.id, (prev) => ({ ...prev, name: e.target.value }));
                      }}
                    />
                  </div>

                  <div className="field">
                    <label htmlFor={`${ev.id}-venue`} className="field-label">
                      Venue
                      {isUnclear('venue') && <span className="badge badge-warning">Unclear</span>}
                    </label>
                    <input
                      id={`${ev.id}-venue`}
                      className={`input ${isUnclear('venue') ? 'input-unclear' : ''}`}
                      value={ev.venue}
                      placeholder="e.g., Main Auditorium Lab 2"
                      onChange={(e) => {
                        clearUnclearFlag(ev.id, 'venue');
                        updateEvent(ev.id, (prev) => ({ ...prev, venue: e.target.value }));
                      }}
                    />
                  </div>

                  <div className="field">
                    <label htmlFor={`${ev.id}-start`} className="field-label">
                      Start Date &amp; Time
                      {isUnclear('startTime') && (
                        <span className="badge badge-warning">Unclear — Verify</span>
                      )}
                    </label>
                    <input
                      id={`${ev.id}-start`}
                      type="datetime-local"
                      className={`input ${isUnclear('startTime') ? 'input-unclear' : ''}`}
                      value={isoToLocalInputValue(ev.startTime)}
                      onChange={(e) => {
                        const iso = localInputValueToIsoWithOffset(e.target.value);
                        clearUnclearFlag(ev.id, 'startTime');
                        updateEvent(ev.id, (prev) => ({ ...prev, startTime: iso }));
                      }}
                    />
                    <button
                      type="button"
                      className="btn btn-sm"
                      style={{ alignSelf: 'flex-start' }}
                      onClick={() => toggleUnclearFlag(ev.id, 'startTime')}
                    >
                      {isUnclear('startTime') ? 'Mark start time clear' : 'Flag start time unclear'}
                    </button>
                  </div>

                  <div className="field">
                    <label htmlFor={`${ev.id}-end`} className="field-label">
                      End Date &amp; Time
                      {isUnclear('endTime') && (
                        <span className="badge badge-warning">Unclear — Verify</span>
                      )}
                    </label>
                    <input
                      id={`${ev.id}-end`}
                      type="datetime-local"
                      className={`input ${isUnclear('endTime') ? 'input-unclear' : ''}`}
                      value={isoToLocalInputValue(ev.endTime)}
                      onChange={(e) => {
                        const iso = localInputValueToIsoWithOffset(e.target.value);
                        clearUnclearFlag(ev.id, 'endTime');
                        updateEvent(ev.id, (prev) => ({ ...prev, endTime: iso }));
                      }}
                    />
                    <button
                      type="button"
                      className="btn btn-sm"
                      style={{ alignSelf: 'flex-start' }}
                      onClick={() => toggleUnclearFlag(ev.id, 'endTime')}
                    >
                      {isUnclear('endTime') ? 'Mark end time clear' : 'Flag end time unclear'}
                    </button>
                  </div>

                  <div className="field">
                    <label htmlFor={`${ev.id}-format`} className="field-label">
                      Format
                      {isUnclear('format') && <span className="badge badge-warning">Unclear</span>}
                    </label>
                    <select
                      id={`${ev.id}-format`}
                      className="select"
                      value={ev.format}
                      onChange={(e) => {
                        const nextFormat = e.target.value as EventFormat;
                        clearUnclearFlag(ev.id, 'format');
                        updateEvent(ev.id, (prev) => ({
                          ...prev,
                          format: nextFormat,
                          teamSizeMin: nextFormat === 'TEAM' ? prev.teamSizeMin ?? 2 : null,
                          teamSizeMax: nextFormat === 'TEAM' ? prev.teamSizeMax ?? 2 : null,
                        }));
                      }}
                    >
                      <option value="INDIVIDUAL">Individual</option>
                      <option value="TEAM">Team</option>
                    </select>
                  </div>

                  <div className="field">
                    <label htmlFor={`${ev.id}-limit`} className="field-label">
                      Participant Limit (Max Students)
                      {isUnclear('participantLimit') && (
                        <span className="badge badge-warning">Unclear — Verify</span>
                      )}
                    </label>
                    <input
                      id={`${ev.id}-limit`}
                      type="number"
                      min={1}
                      max={100}
                      className={`input ${isUnclear('participantLimit') ? 'input-unclear' : ''}`}
                      value={ev.participantLimit ?? ''}
                      placeholder="Leave blank if unclear"
                      onChange={(e) => {
                        const raw = e.target.value;
                        const parsed = raw === '' ? null : Number(raw);
                        clearUnclearFlag(ev.id, 'participantLimit');
                        updateEvent(ev.id, (prev) => ({
                          ...prev,
                          participantLimit:
                            parsed !== null && !Number.isNaN(parsed) && parsed > 0
                              ? parsed
                              : null,
                        }));
                      }}
                    />
                  </div>
                </div>

                {ev.format === 'TEAM' && (
                  <div className="grid-2">
                    <div className="field">
                      <label htmlFor={`${ev.id}-team-min`} className="field-label">
                        Team Size Min
                      </label>
                      <input
                        id={`${ev.id}-team-min`}
                        type="number"
                        min={1}
                        className="input"
                        value={ev.teamSizeMin ?? ''}
                        onChange={(e) =>
                          updateEvent(ev.id, (prev) => ({
                            ...prev,
                            teamSizeMin: e.target.value ? Number(e.target.value) : null,
                          }))
                        }
                      />
                    </div>
                    <div className="field">
                      <label htmlFor={`${ev.id}-team-max`} className="field-label">
                        Team Size Max
                      </label>
                      <input
                        id={`${ev.id}-team-max`}
                        type="number"
                        min={1}
                        className="input"
                        value={ev.teamSizeMax ?? ''}
                        onChange={(e) =>
                          updateEvent(ev.id, (prev) => ({
                            ...prev,
                            teamSizeMax: e.target.value ? Number(e.target.value) : null,
                          }))
                        }
                      />
                    </div>
                  </div>
                )}

                <details
                  className="details-box"
                  open={isUnclear('eligibility') || isUnclear('rules')}
                >
                  <summary className="details-summary">
                    Eligibility &amp; rules
                    {(isUnclear('eligibility') || isUnclear('rules')) && (
                      <span className="badge badge-warning">Unclear</span>
                    )}
                  </summary>
                  <div className="details-body">
                    <div className="field">
                      <label htmlFor={`${ev.id}-eligibility`} className="field-label">
                        Eligibility
                      </label>
                      <input
                        id={`${ev.id}-eligibility`}
                        className={`input ${isUnclear('eligibility') ? 'input-unclear' : ''}`}
                        value={ev.eligibility}
                        placeholder="e.g., UG Computer Science / BCA students"
                        onChange={(e) => {
                          clearUnclearFlag(ev.id, 'eligibility');
                          updateEvent(ev.id, (prev) => ({ ...prev, eligibility: e.target.value }));
                        }}
                      />
                    </div>

                    <div className="field" style={{ marginBottom: 0 }}>
                      <label htmlFor={`${ev.id}-rules`} className="field-label">
                        Rules &amp; Notes
                      </label>
                      <textarea
                        id={`${ev.id}-rules`}
                        rows={2}
                        className={`textarea ${isUnclear('rules') ? 'input-unclear' : ''}`}
                        value={ev.rules}
                        placeholder="Key competition rules, equipment requirements, round format..."
                        onChange={(e) => {
                          clearUnclearFlag(ev.id, 'rules');
                          updateEvent(ev.id, (prev) => ({ ...prev, rules: e.target.value }));
                        }}
                      />
                    </div>
                  </div>
                </details>
              </article>
            );
          })}

          <div className="row" style={{ justifyContent: 'space-between', marginTop: '0.25rem' }}>
            <button type="button" className="btn" onClick={handleAddEvent}>
              + Add Another Event
            </button>
            <div className="row">
              <button
                type="button"
                className="btn"
                disabled={isSaving}
                onClick={() => void handleSave(false)}
              >
                {isSaving ? 'Saving...' : 'Save Draft Events'}
              </button>
              <button
                type="button"
                className="btn btn-primary mobile-full-btn"
                disabled={isSaving}
                onClick={() => void handleSave(true)}
              >
                {isSaving ? 'Confirming...' : 'Confirm & Save All Events'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
