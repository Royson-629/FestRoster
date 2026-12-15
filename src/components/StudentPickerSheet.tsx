import { useEffect, useRef, useState } from 'react';
import type {
  ExperienceLevel,
  FestEvent,
  RosterAssignment,
  TeacherApplication,
} from '../types/api';
import { checkTimeOverlap } from '../utils/datetime';

type ExperienceFilter = 'ALL' | ExperienceLevel;

interface StudentPickerSheetProps {
  event: FestEvent;
  allEvents: FestEvent[];
  applicants: TeacherApplication[];
  draftAssignments: RosterAssignment[];
  isLocked: boolean;
  onSelectStudent: (event: FestEvent, applicationId: string) => void;
  onRemoveStudent: (eventId: string, applicationId: string) => void;
  onClose: () => void;
}

export function StudentPickerSheet({
  event,
  allEvents,
  applicants,
  draftAssignments,
  isLocked,
  onSelectStudent,
  onRemoveStudent,
  onClose,
}: StudentPickerSheetProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [expFilter, setExpFilter] = useState<ExperienceFilter>('ALL');
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    searchRef.current?.focus();
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const eventMap = new Map(allEvents.map((e) => [e.id, e]));
  const selectedIds = new Set(
    draftAssignments.filter((a) => a.eventId === event.id).map((a) => a.applicationId),
  );
  const selectedCount = selectedIds.size;
  const limit = event.participantLimit;
  const atCapacity = limit !== null && selectedCount >= limit;

  const query = searchQuery.trim().toLowerCase();
  const filteredApplicants = applicants.filter((app) => {
    const interest = app.eventInterests.find((i) => i.eventId === event.id);
    if (!interest) return false;
    if (expFilter !== 'ALL' && interest.experienceLevel !== expFilter) return false;
    if (!query) return true;
    return (
      app.fullName.toLowerCase().includes(query) ||
      app.classAndSection.toLowerCase().includes(query) ||
      app.registerNumber.toLowerCase().includes(query)
    );
  });

  const getPotentialConflict = (applicationId: string): string | null => {
    const otherAssignments = draftAssignments.filter(
      (a) => a.applicationId === applicationId && a.eventId !== event.id,
    );
    for (const other of otherAssignments) {
      const otherEvent = eventMap.get(other.eventId);
      if (!otherEvent) continue;
      const { overlaps, uncertain } = checkTimeOverlap(
        event.startTime,
        event.endTime,
        otherEvent.startTime,
        otherEvent.endTime,
      );
      if (overlaps) {
        return `Time clash with ${otherEvent.name}`;
      }
      if (
        uncertain ||
        event.unclearFields.includes('startTime') ||
        otherEvent.unclearFields.includes('startTime')
      ) {
        return `Check timing vs ${otherEvent.name}`;
      }
    }
    return null;
  };

  return (
    <div
      className="sheet-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="sheet-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="picker-sheet-title"
      >
        <div className="sheet-drag-handle" aria-hidden="true" />
        <div className="sheet-header">
          <div style={{ minWidth: 0 }}>
            <h3 id="picker-sheet-title" className="card-title">
              Select students: {event.name}
            </h3>
            <div className="field-hint">
              {selectedCount} of {limit !== null ? limit : '?'} selected • {applicants.length}{' '}
              applied
            </div>
          </div>
          <button type="button" className="btn btn-sm" onClick={onClose} aria-label="Close">
            Close
          </button>
        </div>

        <div className="sheet-search-bar">
          <div className="field" style={{ marginBottom: 0 }}>
            <label htmlFor={`search-${event.id}`} className="field-label">
              Search applicants
            </label>
            <input
              ref={searchRef}
              id={`search-${event.id}`}
              className="input"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Name, class, or register number..."
            />
          </div>

          <div className="field" style={{ marginBottom: 0 }}>
            <label htmlFor={`exp-filter-${event.id}`} className="field-label">
              Experience
            </label>
            <select
              id={`exp-filter-${event.id}`}
              className="select"
              value={expFilter}
              onChange={(e) => setExpFilter(e.target.value as ExperienceFilter)}
            >
              <option value="ALL">All (Experienced &amp; New)</option>
              <option value="EXPERIENCED">Experienced only</option>
              <option value="NEW">New / Beginner only</option>
            </select>
          </div>
        </div>

        <div className="sheet-body" data-testid={`applicant-dropdown-${event.id}`}>
          {atCapacity && (
            <div className="alert alert-info" style={{ marginBottom: '0.25rem' }}>
              Capacity reached ({selectedCount} of {limit} selected). Remove a student to pick
              someone else.
            </div>
          )}

          {filteredApplicants.length === 0 ? (
            <div className="preview-box">
              <p className="field-hint" style={{ margin: 0 }}>
                No applicants match this search or filter for {event.name}.
              </p>
            </div>
          ) : (
            filteredApplicants.map((app) => {
              const interest = app.eventInterests.find((i) => i.eventId === event.id)!;
              const alreadySelected = selectedIds.has(app.id);
              const conflictText = getPotentialConflict(app.id);
              const expSummary =
                interest.experienceLevel === 'EXPERIENCED'
                  ? interest.pastCompetitionsAndOutcomes || 'Experienced (no details entered)'
                  : interest.motivation || 'New / Beginner (no note entered)';

              return (
                <div key={app.id} className="applicant-option">
                  <div className="applicant-option-body">
                    <div className="row" style={{ gap: '0.4rem' }}>
                      <strong>{app.fullName}</strong>
                      <span className="badge badge-neutral">
                        {app.classAndSection} • {app.registerNumber}
                      </span>
                    </div>

                    <div className="row" style={{ marginTop: '0.35rem', gap: '0.4rem' }}>
                      <span
                        className={
                          interest.experienceLevel === 'EXPERIENCED'
                            ? 'badge badge-info'
                            : 'badge badge-neutral'
                        }
                      >
                        Self-reported:{' '}
                        {interest.experienceLevel === 'EXPERIENCED' ? 'Experienced' : 'New'}
                      </span>
                      {conflictText && (
                        <span className="badge badge-warning">! {conflictText}</span>
                      )}
                    </div>

                    <div className="field-hint" style={{ marginTop: '0.35rem' }}>
                      {expSummary}
                    </div>
                  </div>

                  {alreadySelected ? (
                    <button
                      type="button"
                      className="btn btn-sm"
                      disabled={isLocked}
                      onClick={() => onRemoveStudent(event.id, app.id)}
                    >
                      Remove
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-sm btn-primary"
                      disabled={isLocked || atCapacity}
                      onClick={() => onSelectStudent(event, app.id)}
                    >
                      {atCapacity ? 'Limit reached' : 'Select'}
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>

        <div className="sheet-footer">
          <span className="field-hint">
            {selectedCount} of {limit !== null ? limit : '?'} selected for {event.name}
          </span>
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Done selecting
          </button>
        </div>
      </div>
    </div>
  );
}
