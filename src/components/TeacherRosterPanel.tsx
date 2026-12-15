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
import { EventIcon } from './EventIcon';
import { StudentPickerSheet } from './StudentPickerSheet';

interface TeacherRosterPanelProps {
  fest: FestDetail;
  applications: TeacherApplication[];
  roster: RosterState;
  useMocks: boolean;
  isBusy: boolean;
  rosterMessage: string | null;
  rosterError: string | null;
  onSaveDraft: (assignments: RosterAssignment[]) => Promise<void>;
  onFinalize: () => Promise<void>;
}

export function TeacherRosterPanel({
  fest,
  applications,
  roster,
  useMocks,
  isBusy,
  rosterMessage,
  rosterError,
  onSaveDraft,
  onFinalize,
}: TeacherRosterPanelProps) {
  const [draftAssignments, setDraftAssignments] = useState<RosterAssignment[]>(roster.assignments);
  const [syncedRoster, setSyncedRoster] = useState<RosterState>(roster);

  if (roster !== syncedRoster) {
    setSyncedRoster(roster);
    setDraftAssignments(roster.assignments);
  }

  const [isEditingLocked, setIsEditingLocked] = useState(roster.status === 'FINALIZED');
  const [openPickerEventId, setOpenPickerEventId] = useState<string | null>(null);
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

  const activePickerEvent = confirmedEvents.find((ev) => ev.id === openPickerEventId) ?? null;

  return (
    <div className="stack">
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Select participants</h2>
            <p className="card-subtitle">
              Pick students per event from those who applied; both experienced and new applicants are
              listed fairly.
            </p>
          </div>
          <div className="row">
            <span
              className={
                roster.status === 'FINALIZED' ? 'badge badge-success' : 'badge badge-warning'
              }
            >
              {roster.status === 'FINALIZED' ? '✓ Finalized' : '• Draft'}
            </span>
            <Link to={`/fests/${encodeURIComponent(fest.id)}/roster`} className="btn btn-sm">
              Clean roster view
            </Link>
          </div>
        </div>

        {useMocks && (
          <p className="field-hint" style={{ margin: '0 0 0.75rem' }}>
            Demo session: in production, Spring Boot enforces teacher ownership before exposing
            applications.
          </p>
        )}

        {roster.status === 'FINALIZED' && (
          <div className="alert alert-success">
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
            <strong>! Schedule conflict / unclear timing ({liveClashWarnings.length}):</strong>
            <ul style={{ margin: '0.35rem 0 0 1.15rem', padding: 0 }}>
              {liveClashWarnings.map((w, idx) => (
                <li key={`${w.applicationId}-${w.eventAId}-${w.eventBId}-${idx}`}>
                  <strong>{w.studentName}:</strong> {w.reason}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="row" style={{ justifyContent: 'space-between' }}>
          <div className="field-hint">
            <strong>{applications.length}</strong> applications •{' '}
            <strong>{draftAssignments.length}</strong> selected
            {hasUnsavedChanges ? ' • Unsaved changes' : ''}
          </div>
          <div className="row">
            <button
              type="button"
              className="btn"
              disabled={isBusy || isLocked}
              onClick={() => void handleSaveAndMaybeFinalize(false)}
            >
              {isBusy ? 'Saving...' : 'Save draft'}
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={isBusy || draftAssignments.length === 0 || (isLocked && !hasUnsavedChanges)}
              onClick={() => void handleSaveAndMaybeFinalize(true)}
            >
              {isBusy ? 'Finalizing...' : 'Finalize roster'}
            </button>
          </div>
        </div>
      </section>

      {confirmedEvents.length === 0 ? (
        <div className="card">
          <p className="card-subtitle">
            No confirmed events yet. Confirm events in Stage 1 first.
          </p>
        </div>
      ) : (
        confirmedEvents.map((ev) => {
          const selectedStudents = getSelectedForEvent(ev.id);
          const limit = ev.participantLimit;
          const atCapacity = limit !== null && selectedStudents.length >= limit;
          const hasUnclearRulesOrTiming =
            ev.unclearFields.length > 0 || !ev.startTime || !ev.endTime;
          const applicantsForEvent = applications.filter((app) =>
            app.eventInterests.some((i) => i.eventId === ev.id),
          );

          return (
            <section key={ev.id} className="card" aria-label={`Roster for ${ev.name}`}>
              <div className="card-header">
                <div className="row" style={{ alignItems: 'flex-start', flex: '1 1 220px', flexWrap: 'nowrap' }}>
                  <EventIcon eventName={ev.name} />
                  <div style={{ minWidth: 0 }}>
                    <div className="row" style={{ gap: '0.45rem' }}>
                      <h3 className="card-title">{ev.name}</h3>
                      <span className="badge badge-neutral">
                        {ev.format === 'TEAM' ? 'Team' : 'Individual'}
                      </span>
                      {hasUnclearRulesOrTiming && (
                        <span className="badge badge-warning">! Unclear timing/rule</span>
                      )}
                    </div>
                    <div className="field-hint" style={{ marginTop: '0.25rem' }}>
                      {formatEventTimeRange(ev.startTime, ev.endTime)} • {ev.venue || 'TBA'}
                    </div>
                  </div>
                </div>

                <span
                  className={`badge ${atCapacity ? 'badge-success' : 'badge-info'}`}
                  data-testid={`count-${ev.id}`}
                >
                  {selectedStudents.length} of {limit !== null ? limit : '?'} selected
                </span>
              </div>

              {(ev.rules || ev.eligibility) && (
                <details className="details-box" style={{ marginBottom: '0.85rem' }}>
                  <summary className="details-summary">Event rules &amp; eligibility</summary>
                  <div className="details-body">
                    {ev.eligibility && (
                      <div>
                        <strong>Eligibility:</strong> {ev.eligibility}
                      </div>
                    )}
                    {ev.rules && (
                      <div style={{ marginTop: '0.25rem' }}>
                        <strong>Rules:</strong> {ev.rules}
                      </div>
                    )}
                  </div>
                </details>
              )}

              <div className="stack" style={{ gap: '0.5rem', marginBottom: '0.85rem' }}>
                {selectedStudents.length === 0 ? (
                  <p className="field-hint" style={{ margin: 0 }}>
                    No students selected yet ({applicantsForEvent.length} applied).
                  </p>
                ) : (
                  selectedStudents.map((student) => {
                    const interest = student.eventInterests.find((i) => i.eventId === ev.id);
                    const studentConflicts = liveClashWarnings.filter(
                      (w) =>
                        w.applicationId === student.id &&
                        (w.eventAId === ev.id || w.eventBId === ev.id),
                    );
                    return (
                      <div key={student.id} className="applicant-option">
                        <div className="applicant-option-body">
                          <div className="row" style={{ gap: '0.4rem' }}>
                            <strong>{student.fullName}</strong>
                            <span className="badge badge-neutral">
                              {student.classAndSection} • {student.registerNumber}
                            </span>
                          </div>
                          <div className="row" style={{ marginTop: '0.3rem', gap: '0.4rem' }}>
                            <span
                              className={
                                interest?.experienceLevel === 'EXPERIENCED'
                                  ? 'badge badge-info'
                                  : 'badge badge-neutral'
                              }
                            >
                              Self-reported:{' '}
                              {interest?.experienceLevel === 'EXPERIENCED' ? 'Experienced' : 'New'}
                            </span>
                            {studentConflicts.map((conflict, idx) => (
                              <span key={idx} className="badge badge-warning">
                                ! {conflict.reason}
                              </span>
                            ))}
                          </div>
                          {interest?.experienceLevel === 'EXPERIENCED' &&
                            interest.pastCompetitionsAndOutcomes && (
                              <div className="field-hint" style={{ marginTop: '0.25rem' }}>
                                {interest.pastCompetitionsAndOutcomes}
                              </div>
                            )}
                          {interest?.experienceLevel === 'NEW' && interest.motivation && (
                            <div className="field-hint" style={{ marginTop: '0.25rem' }}>
                              {interest.motivation}
                            </div>
                          )}
                        </div>

                        <button
                          type="button"
                          className="btn btn-sm"
                          disabled={isLocked}
                          onClick={() => handleRemoveStudent(ev.id, student.id)}
                        >
                          Remove
                        </button>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="row" style={{ justifyContent: 'space-between' }}>
                <button
                  type="button"
                  className="btn roster-card-action"
                  disabled={isLocked}
                  onClick={() => setOpenPickerEventId(ev.id)}
                >
                  Select students ({applicantsForEvent.length} applied)
                </button>
                {atCapacity && (
                  <span className="field-hint">✓ Limit reached ({limit})</span>
                )}
              </div>
            </section>
          );
        })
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
          onClose={() => setOpenPickerEventId(null)}
        />
      )}
    </div>
  );
}
