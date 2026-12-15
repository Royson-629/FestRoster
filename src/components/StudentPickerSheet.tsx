import { useEffect, useRef, useState } from 'react';
import type {
  ExperienceLevel,
  FestEvent,
  RosterAssignment,
  TeacherApplication,
} from '../types/api';
import { checkTimeOverlap, formatEventTimeRange } from '../utils/datetime';
import { EventArtwork } from './EventArtwork';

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

function getInitials(fullName: string): string {
  const clean = fullName.replace(/\s*\(Demo\)\s*/i, '').trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'ST';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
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
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // Autofocus only on desktop/tablet where the soft keyboard will not hide the event header & chips
    if (typeof window !== 'undefined' && window.innerWidth >= 768) {
      searchRef.current?.focus();
    }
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
  const selectedApplicants = applicants.filter((a) => selectedIds.has(a.id));
  const selectedCount = selectedIds.size;
  const limit = event.participantLimit;
  const atCapacity = limit !== null && selectedCount >= limit;
  const remaining = limit !== null ? limit - selectedCount : null;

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

  const toggleExpanded = (appId: string) => {
    setExpandedIds((prev) => ({ ...prev, [appId]: !prev[appId] }));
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

        {/* Event Detail Header carrying EventArtwork from feed */}
        <div className="sheet-header">
          <div className="row" style={{ alignItems: 'flex-start', flex: 1, flexWrap: 'nowrap', gap: '12px' }}>
            <EventArtwork eventName={event.name} size="lg" />
            <div style={{ minWidth: 0 }}>
              <h3 id="picker-sheet-title" className="card-title">
                {event.name}
              </h3>
              <div className="field-hint" style={{ marginTop: '2px' }}>
                {formatEventTimeRange(event.startTime, event.endTime)} • {event.venue || 'TBA'}
              </div>
              <div className="row" style={{ marginTop: '6px', gap: '6px' }}>
                <span className={`badge ${remaining === 1 ? 'badge-warning' : 'badge-sage'}`}>
                  {selectedCount} of {limit !== null ? limit : '?'} selected
                  {remaining === 1 ? ' • 1 seat left' : ''}
                </span>
                <span className="badge badge-neutral">
                  {event.format === 'TEAM' ? 'Team' : 'Individual'}
                </span>
              </div>
            </div>
          </div>

          <button type="button" className="btn btn-sm" onClick={onClose} aria-label="Close">
            Close
          </button>
        </div>

        {(event.rules || event.eligibility) && (
          <div style={{ padding: '8px 16px', borderBottom: '1px solid var(--border-color)', background: 'var(--bg-surface)' }}>
            <details className="details-box">
              <summary className="details-summary">Full rules &amp; eligibility</summary>
              <div className="details-body">
                {event.eligibility && (
                  <div>
                    <strong>Eligibility:</strong> {event.eligibility}
                  </div>
                )}
                {event.rules && (
                  <div style={{ marginTop: '4px' }}>
                    <strong>Rules:</strong> {event.rules}
                  </div>
                )}
              </div>
            </details>
          </div>
        )}

        {/* Selected Students as Compact Chips */}
        {selectedApplicants.length > 0 && (
          <div className="chip-row" aria-label="Selected students">
            {selectedApplicants.map((student) => (
              <button
                key={student.id}
                type="button"
                className="student-chip"
                disabled={isLocked}
                title={`Remove ${student.fullName}`}
                onClick={() => onRemoveStudent(event.id, student.id)}
              >
                <span className="initials-avatar is-selected" style={{ width: '24px', height: '24px', fontSize: '0.68rem', borderRadius: '7px' }}>
                  {getInitials(student.fullName)}
                </span>
                <span>{student.fullName.replace(/\s*\(Demo\)\s*/i, '')}</span>
                {!isLocked && <span aria-hidden="true">×</span>}
              </button>
            ))}
          </div>
        )}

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
            <div className="alert alert-info" style={{ marginBottom: '4px' }}>
              Capacity reached ({selectedCount} of {limit} selected). Remove a chip or student to
              pick someone else.
            </div>
          )}

          {filteredApplicants.length === 0 ? (
            <div className="card">
              <p className="field-hint" style={{ margin: 0 }}>
                No applicants match this search or filter for {event.name}.
              </p>
            </div>
          ) : (
            filteredApplicants.map((app) => {
              const interest = app.eventInterests.find((i) => i.eventId === event.id)!;
              const alreadySelected = selectedIds.has(app.id);
              const conflictText = getPotentialConflict(app.id);
              const isExpanded = Boolean(expandedIds[app.id]);
              const expDetail =
                interest.experienceLevel === 'EXPERIENCED'
                  ? interest.pastCompetitionsAndOutcomes || 'No competition outcomes entered.'
                  : interest.motivation || 'No motivation note entered.';

              return (
                <div
                  key={app.id}
                  className={`applicant-option ${alreadySelected ? 'is-selected' : ''}`}
                >
                  <div className="row" style={{ alignItems: 'flex-start', flex: '1 1 210px', flexWrap: 'nowrap', gap: '10px' }}>
                    <span className={`initials-avatar ${alreadySelected ? 'is-selected' : ''}`} aria-hidden="true">
                      {alreadySelected ? '✓' : getInitials(app.fullName)}
                    </span>

                    <div className="applicant-option-body">
                      <div className="row" style={{ gap: '6px' }}>
                        <strong style={alreadySelected ? { color: 'var(--pine)' } : undefined}>
                          {app.fullName}
                        </strong>
                        <span className="badge badge-neutral">
                          {interest.experienceLevel === 'EXPERIENCED' ? 'Experienced' : 'New'}
                        </span>
                      </div>

                      <div className="field-hint" style={{ marginTop: '2px' }}>
                        {app.classAndSection} • {app.registerNumber}
                      </div>

                      {conflictText && (
                        <div style={{ marginTop: '4px' }}>
                          <span className="badge badge-warning">{conflictText}</span>
                        </div>
                      )}

                      <button
                        type="button"
                        className="expand-note-btn"
                        aria-expanded={isExpanded}
                        onClick={() => toggleExpanded(app.id)}
                      >
                        {isExpanded
                          ? 'Hide details ▴'
                          : interest.experienceLevel === 'EXPERIENCED'
                            ? 'Tap for wins & outcomes ▾'
                            : 'Tap for motivation ▾'}
                      </button>

                      {isExpanded && (
                        <div className="field-hint" style={{ marginTop: '2px', color: 'var(--text-primary)' }}>
                          <strong>
                            {interest.experienceLevel === 'EXPERIENCED'
                              ? 'Self-reported outcomes: '
                              : 'Self-reported motivation: '}
                          </strong>
                          {expDetail}
                        </div>
                      )}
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
                      className="btn btn-sm"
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
          <span className="seat-count-text">
            {selectedCount} of {limit !== null ? limit : '?'} selected
          </span>
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Done selecting
          </button>
        </div>
      </div>
    </div>
  );
}
