import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type {
  FestDetail,
  FestEvent,
  RosterAssignment,
  RosterState,
  TeacherApplication,
} from '../types/api';
import { formatEventTimeRange, formatIsoDateTime } from '../utils/datetime';
import { computeRosterClashWarnings } from '../utils/validation';
import { EventArtwork } from './EventArtwork';
import { StudentPickerSheet } from './StudentPickerSheet';

interface TeacherRosterPanelProps {
  fest: FestDetail;
  applications: TeacherApplication[];
  roster: RosterState;
  useMocks: boolean;
  isBusy: boolean;
  rosterMessage: string | null;
  rosterError: string | null;
  initialPickerEventId?: string | null;
  onSaveDraft: (assignments: RosterAssignment[]) => Promise<void>;
  onFinalize: () => Promise<void>;
  onPickerOpenChange?: (isOpen: boolean) => void;
}

type FeedFilter = 'ALL' | 'OPEN' | 'ATTENTION' | 'FULL';

export function TeacherRosterPanel({
  fest,
  applications,
  roster,
  useMocks,
  isBusy,
  rosterMessage,
  rosterError,
  initialPickerEventId = null,
  onSaveDraft,
  onFinalize,
  onPickerOpenChange,
}: TeacherRosterPanelProps) {
  const [draftAssignments, setDraftAssignments] = useState<RosterAssignment[]>(roster.assignments);
  const [syncedRoster, setSyncedRoster] = useState<RosterState>(roster);

  if (roster !== syncedRoster) {
    setSyncedRoster(roster);
    setDraftAssignments(roster.assignments);
  }

  const [isEditingLocked, setIsEditingLocked] = useState(roster.status === 'FINALIZED');
  const [openPickerEventId, setOpenPickerEventId] = useState<string | null>(initialPickerEventId);
  const [feedFilter, setFeedFilter] = useState<FeedFilter>('ALL');
  const [localError, setLocalError] = useState<string | null>(null);

  const confirmedEvents = useMemo(
    () => fest.events.filter((ev) => ev.confirmed),
    [fest.events],
  );

  const appMap = useMemo(
    () => new Map(applications.map((a) => [a.id, a])),
    [applications],
  );

  const liveClashWarnings = useMemo(
    () => computeRosterClashWarnings(draftAssignments, fest.events, applications),
    [draftAssignments, fest.events, applications],
  );

  const hasUnsavedChanges = useMemo(() => {
    if (draftAssignments.length !== roster.assignments.length) return true;
    const savedSet = new Set(roster.assignments.map((a) => `${a.eventId}::${a.applicationId}`));
    return draftAssignments.some((a) => !savedSet.has(`${a.eventId}::${a.applicationId}`));
  }, [draftAssignments, roster.assignments]);

  const isLocked = roster.status === 'FINALIZED' && isEditingLocked;

  const getSelectedForEvent = (eventId: string) =>
    draftAssignments
      .filter((a) => a.eventId === eventId)
      .map((a) => appMap.get(a.applicationId))
      .filter((a): a is TeacherApplication => Boolean(a));

  const handleAddStudent = (event: FestEvent, applicationId: string) => {
    setLocalError(null);
    const existing = draftAssignments.filter((a) => a.eventId === event.id);
    if (existing.some((a) => a.applicationId === applicationId)) {
      setLocalError('This student is already selected for this event.');
      return;
    }
    if (event.participantLimit !== null && existing.length >= event.participantLimit) {
      setLocalError(
        `Cannot exceed confirmed limit of ${event.participantLimit} participant(s) for ${event.name}.`,
      );
      return;
    }

    setDraftAssignments((prev) => [
      ...prev,
      {
        eventId: event.id,
        applicationId,
        assignedAt: new Date().toISOString(),
      },
    ]);
  };

  const handleRemoveStudent = (eventId: string, applicationId: string) => {
    setLocalError(null);
    setDraftAssignments((prev) =>
      prev.filter((a) => !(a.eventId === eventId && a.applicationId === applicationId)),
    );
  };

  const handleSaveAndMaybeFinalize = async (finalizeAfterSave: boolean) => {
    setLocalError(null);
    if (hasUnsavedChanges || !finalizeAfterSave) {
      await onSaveDraft(draftAssignments);
    }
    if (finalizeAfterSave) {
      await onFinalize();
      setIsEditingLocked(true);
    }
  };

  const setPickerEvent = (eventId: string | null) => {
    setOpenPickerEventId(eventId);
    onPickerOpenChange?.(eventId !== null);
  };

  const filteredEvents = useMemo(() => {
    return confirmedEvents.filter((ev) => {
      const selectedCount = draftAssignments.filter((a) => a.eventId === ev.id).length;
      const limit = ev.participantLimit;
      const isFull = limit !== null && selectedCount >= limit;
      const hasConflict = liveClashWarnings.some(
        (w) => w.eventAId === ev.id || w.eventBId === ev.id,
      );
      const hasUnclear = ev.unclearFields.length > 0 || !ev.startTime || !ev.endTime;
      const oneSeatLeft = limit !== null && limit - selectedCount === 1;

      if (feedFilter === 'OPEN') return !isFull;
      if (feedFilter === 'FULL') return isFull;
      if (feedFilter === 'ATTENTION') return hasConflict || hasUnclear || oneSeatLeft;
      return true;
    });
  }, [confirmedEvents, draftAssignments, feedFilter, liveClashWarnings]);

  // Highlight one featured event card (first event needing attention or open seats), keep the rest in a hairline feed
  const featuredEvent = useMemo(() => {
    if (filteredEvents.length === 0) return null;
    const priority = filteredEvents.find((ev) => {
      const count = draftAssignments.filter((a) => a.eventId === ev.id).length;
      const oneSeat = ev.participantLimit !== null && ev.participantLimit - count === 1;
      const hasOpen = ev.participantLimit === null || count < ev.participantLimit;
      const hasIssue = liveClashWarnings.some((w) => w.eventAId === ev.id || w.eventBId === ev.id);
      return hasIssue || oneSeat || hasOpen;
    });
    return priority ?? filteredEvents[0];
  }, [draftAssignments, filteredEvents, liveClashWarnings]);

  const secondaryEvents = filteredEvents.filter((ev) => ev.id !== featuredEvent?.id);
  const activePickerEvent = confirmedEvents.find((ev) => ev.id === openPickerEventId) ?? null;

  const renderEventDetails = (ev: FestEvent, isFeatured: boolean) => {
    const selectedStudents = getSelectedForEvent(ev.id);
    const limit = ev.participantLimit;
    const remaining = limit !== null ? limit - selectedStudents.length : null;
    const hasOneRemaining = remaining === 1;
    const hasUnclearRulesOrTiming =
      ev.unclearFields.length > 0 || !ev.startTime || !ev.endTime;
    const applicantsForEvent = applications.filter((app) =>
      app.eventInterests.some((i) => i.eventId === ev.id),
    );
    const eventConflicts = liveClashWarnings.filter(
      (w) => w.eventAId === ev.id || w.eventBId === ev.id,
    );

    return (
      <>
        <div className="feed-row-top">
          <div className="feed-row-main">
            <EventArtwork eventName={ev.name} size={isFeatured ? 'lg' : 'md'} />
            <div className="feed-row-text">
              <h3 className="feed-row-title">{ev.name}</h3>
              <p className="feed-row-meta">
                {formatEventTimeRange(ev.startTime, ev.endTime)} • {ev.venue || 'TBA'}
              </p>
            </div>
          </div>

          <div className="feed-row-right">
            <span
              className={hasOneRemaining ? 'badge badge-warning' : 'seat-count-text'}
              data-testid={`count-${ev.id}`}
            >
              {selectedStudents.length} of {limit !== null ? limit : '?'} selected
            </span>
            {hasUnclearRulesOrTiming && (
              <span className="badge badge-warning">Unclear timing</span>
            )}
          </div>
        </div>

        {selectedStudents.length > 0 && (
          <div className="row" style={{ gap: '6px' }}>
            {selectedStudents.map((student) => {
              const conflict = eventConflicts.find((c) => c.applicationId === student.id);
              return (
                <span
                  key={student.id}
                  className={`badge ${conflict ? 'badge-warning' : 'badge-sage'}`}
                >
                  ✓ {student.fullName} ({student.classAndSection})
                  {conflict ? ` • ${conflict.reason}` : ''}
                </span>
              );
            })}
          </div>
        )}

        {isFeatured && (ev.rules || ev.eligibility) && (
          <details className="details-box">
            <summary className="details-summary">Event rules &amp; eligibility</summary>
            <div className="details-body">
              {ev.eligibility && (
                <div>
                  <strong>Eligibility:</strong> {ev.eligibility}
                </div>
              )}
              {ev.rules && (
                <div style={{ marginTop: '4px' }}>
                  <strong>Rules:</strong> {ev.rules}
                </div>
              )}
            </div>
          </details>
        )}

        <div className="row" style={{ justifyContent: 'space-between' }}>
          <span className="field-hint">
            {applicantsForEvent.length} applied •{' '}
            {ev.format === 'TEAM' ? 'Team' : 'Individual'}
          </span>
          <button
            type="button"
            className={`btn btn-sm ${isFeatured ? 'btn-primary' : ''}`}
            disabled={isLocked}
            onClick={() => setPickerEvent(ev.id)}
          >
            Select students
          </button>
        </div>
      </>
    );
  };

  return (
    <div className="stack">
      {/* Compact Roster Action Summary */}
      <section className="card">
        <div className="row" style={{ justifyContent: 'space-between', marginBottom: '8px' }}>
          <div>
            <h2 className="card-title">Events &amp; team selection</h2>
            <div className="field-hint">
              <strong>{applications.length}</strong> applied •{' '}
              <strong>{draftAssignments.length}</strong> selected
              {hasUnsavedChanges ? ' • Unsaved changes' : ''}
              {useMocks ? ' • Demo session' : ''}
            </div>
          </div>

          <div className="row">
            <span className={roster.status === 'FINALIZED' ? 'badge badge-sage' : 'badge badge-neutral'}>
              {roster.status === 'FINALIZED' ? '✓ Finalized' : 'Draft'}
            </span>
            <Link to={`/fests/${encodeURIComponent(fest.id)}/roster`} className="btn btn-sm">
              Clean roster view
            </Link>
          </div>
        </div>

        {roster.status === 'FINALIZED' && (
          <div className="alert alert-success" style={{ marginBottom: '8px' }}>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <span>✓ Roster finalized on {formatIsoDateTime(roster.finalizedAt)}.</span>
              {isLocked && (
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setIsEditingLocked(false)}
                >
                  Edit roster
                </button>
              )}
            </div>
          </div>
        )}

        {(localError || rosterError) && (
          <div className="alert alert-danger" role="alert">
            {localError ?? rosterError}
          </div>
        )}
        {rosterMessage && (
          <div className="alert alert-success" role="status">
            {rosterMessage}
          </div>
        )}

        {liveClashWarnings.length > 0 && (
          <div className="alert alert-warning" role="status" data-testid="clash-warnings">
            <strong>Schedule conflict / unclear timing ({liveClashWarnings.length}):</strong>
            <ul style={{ margin: '6px 0 0 18px', padding: 0 }}>
              {liveClashWarnings.map((w, idx) => (
                <li key={`${w.applicationId}-${w.eventAId}-${w.eventBId}-${idx}`}>
                  <strong>{w.studentName}:</strong> {w.reason}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="row" style={{ justifyContent: 'flex-end' }}>
          <button
            type="button"
            className="btn btn-sm"
            disabled={isBusy || isLocked}
            onClick={() => void handleSaveAndMaybeFinalize(false)}
          >
            {isBusy ? 'Saving...' : 'Save draft'}
          </button>
          <button
            type="button"
            className="btn btn-sm btn-primary"
            disabled={isBusy || draftAssignments.length === 0 || (isLocked && !hasUnsavedChanges)}
            onClick={() => void handleSaveAndMaybeFinalize(true)}
          >
            {isBusy ? 'Finalizing...' : 'Finalize roster'}
          </button>
        </div>
      </section>

      {/* Useful Filter Row */}
      {confirmedEvents.length > 0 && (
        <div className="pill-row" role="group" aria-label="Filter events">
          {(
            [
              { id: 'ALL', label: `All (${confirmedEvents.length})` },
              { id: 'OPEN', label: 'Open seats' },
              { id: 'ATTENTION', label: 'Needs attention' },
              { id: 'FULL', label: 'Full' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              className={`nav-pill ${feedFilter === item.id ? 'active' : ''}`}
              onClick={() => setFeedFilter(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}

      {confirmedEvents.length === 0 ? (
        <div className="card">
          <p className="card-subtitle">
            No confirmed events yet. Confirm events in Brochure review first.
          </p>
        </div>
      ) : filteredEvents.length === 0 ? (
        <div className="card">
          <p className="card-subtitle">No events match this filter.</p>
        </div>
      ) : (
        <>
          {featuredEvent && (
            <section
              className="featured-event-card"
              aria-label={`Roster for ${featuredEvent.name}`}
            >
              <span className="next-action-stage">Featured event</span>
              {renderEventDetails(featuredEvent, true)}
            </section>
          )}

          {secondaryEvents.length > 0 && (
            <div className="feed-list">
              {secondaryEvents.map((ev) => (
                <section
                  key={ev.id}
                  className="feed-row"
                  aria-label={`Roster for ${ev.name}`}
                >
                  {renderEventDetails(ev, false)}
                </section>
              ))}
            </div>
          )}
        </>
      )}

      {activePickerEvent && (
        <StudentPickerSheet
          event={activePickerEvent}
          allEvents={confirmedEvents}
          applicants={applications.filter((app) =>
            app.eventInterests.some((i) => i.eventId === activePickerEvent.id),
          )}
          draftAssignments={draftAssignments}
          isLocked={isLocked}
          onSelectStudent={handleAddStudent}
          onRemoveStudent={handleRemoveStudent}
          onClose={() => setPickerEvent(null)}
        />
      )}
    </div>
  );
}
