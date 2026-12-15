import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type {
  ExperienceLevel,
  FestDetail,
  FestEvent,
  RosterAssignment,
  RosterState,
  TeacherApplication,
} from '../types/api';
import { formatEventTimeRange, formatIsoDateTime } from '../utils/datetime';
import { computeRosterClashWarnings } from '../utils/validation';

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

type ExperienceFilter = 'ALL' | ExperienceLevel;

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
  const [searchByEvent, setSearchByEvent] = useState<Record<string, string>>({});
  const [expFilterByEvent, setExpFilterByEvent] = useState<Record<string, ExperienceFilter>>({});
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

  return (
    <div className="stack">
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Private Teacher Roster Selection</h2>
            <p className="card-subtitle">
              Choose students per event from those who applied. Both experienced students and
              beginners are listed fairly — you make the final selection.
            </p>
          </div>
          <div className="row">
            <span
              className={
                roster.status === 'FINALIZED' ? 'badge badge-success' : 'badge badge-warning'
              }
            >
              Roster: {roster.status}
            </span>
            <Link to={`/fests/${encodeURIComponent(fest.id)}/roster`} className="btn">
              Open Clean Final Roster Page
            </Link>
          </div>
        </div>

        {useMocks && (
          <div className="alert alert-info">
            <strong>Access Note:</strong> You are viewing a mock teacher session for Demo Mode.
            Spring Boot enforces teacher authentication and ownership in production.
          </div>
        )}

        {roster.status === 'FINALIZED' && (
          <div className="alert alert-success">
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <span>
                Roster finalized on {formatIsoDateTime(roster.finalizedAt)}.
              </span>
              {isLocked && (
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setIsEditingLocked(false)}
                >
                  Edit Roster (Reopen Draft)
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
            <strong>Schedule Clash &amp; Unclear Timing Check ({liveClashWarnings.length}):</strong>
            <ul style={{ margin: '0.4rem 0 0 1.2rem', padding: 0 }}>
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
            Total applications received: <strong>{applications.length}</strong> • Total roster
            slots filled: <strong>{draftAssignments.length}</strong>
            {hasUnsavedChanges ? ' • Unsaved changes' : ''}
          </div>
          <div className="row">
            <button
              type="button"
              className="btn"
              disabled={isBusy || isLocked}
              onClick={() => void handleSaveAndMaybeFinalize(false)}
            >
              {isBusy ? 'Saving...' : 'Save Draft Roster'}
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={isBusy || draftAssignments.length === 0 || (isLocked && !hasUnsavedChanges)}
              onClick={() => void handleSaveAndMaybeFinalize(true)}
            >
              {isBusy ? 'Finalizing...' : 'Finalize Roster'}
            </button>
          </div>
        </div>
      </section>

      {confirmedEvents.length === 0 ? (
        <div className="card">
          <p className="card-subtitle">
            No confirmed events yet. Review and confirm events in Step 1 first.
          </p>
        </div>
      ) : (
        confirmedEvents.map((ev) => {
          const selectedStudents = getSelectedForEvent(ev.id);
          const selectedIds = new Set(selectedStudents.map((s) => s.id));
          const limit = ev.participantLimit;
          const atCapacity = limit !== null && selectedStudents.length >= limit;
          const hasUnclearRulesOrTiming =
            ev.unclearFields.length > 0 || !ev.startTime || !ev.endTime;

          const applicantsForEvent = applications.filter((app) =>
            app.eventInterests.some((i) => i.eventId === ev.id),
          );

          const searchQuery = (searchByEvent[ev.id] ?? '').trim().toLowerCase();
          const expFilter = expFilterByEvent[ev.id] ?? 'ALL';

          const filteredApplicants = applicantsForEvent.filter((app) => {
            const interest = app.eventInterests.find((i) => i.eventId === ev.id);
            if (!interest) return false;
            if (expFilter !== 'ALL' && interest.experienceLevel !== expFilter) {
              return false;
            }
            if (!searchQuery) return true;
            return (
              app.fullName.toLowerCase().includes(searchQuery) ||
              app.classAndSection.toLowerCase().includes(searchQuery) ||
              app.registerNumber.toLowerCase().includes(searchQuery)
            );
          });

          const isPickerOpen = openPickerEventId === ev.id;

          return (
            <section key={ev.id} className="card" aria-label={`Roster for ${ev.name}`}>
              <div className="card-header">
                <div>
                  <div className="row">
                    <h3 className="card-title">{ev.name}</h3>
                    <span className="badge badge-neutral">
                      {ev.format === 'TEAM' ? 'Team' : 'Individual'}
                    </span>
                    {hasUnclearRulesOrTiming && (
                      <span className="badge badge-warning">
                        Unclear timing/rule — check manually
                      </span>
                    )}
                  </div>
                  <div className="field-hint" style={{ marginTop: '0.25rem' }}>
                    <strong>Timing:</strong> {formatEventTimeRange(ev.startTime, ev.endTime)} •{' '}
                    <strong>Venue:</strong> {ev.venue || 'TBA'}
                  </div>
                  {ev.rules && (
                    <div className="excerpt-box" style={{ marginTop: '0.5rem' }}>
                      <strong>Rules:</strong> {ev.rules}
                    </div>
                  )}
                </div>

                <div className="row">
                  <span
                    className={`badge ${atCapacity ? 'badge-success' : 'badge-info'}`}
                    data-testid={`count-${ev.id}`}
                  >
                    Selected: {selectedStudents.length} /{' '}
                    {limit !== null ? limit : 'Limit unclear'}
                  </span>
                </div>
              </div>

              {/* Selected students list */}
              <div style={{ marginBottom: '1rem' }}>
                <strong style={{ fontSize: '0.9rem' }}>Selected Students</strong>
                {selectedStudents.length === 0 ? (
                  <p className="field-hint" style={{ margin: '0.35rem 0 0' }}>
                    No students selected for {ev.name} yet.
                  </p>
                ) : (
                  <div className="stack" style={{ gap: '0.5rem', marginTop: '0.5rem' }}>
                    {selectedStudents.map((student) => {
                      const interest = student.eventInterests.find((i) => i.eventId === ev.id);
                      return (
                        <div key={student.id} className="applicant-option">
                          <div>
                            <div className="row">
                              <strong>{student.fullName}</strong>
                              <span className="badge badge-neutral">
                                {student.classAndSection} • {student.registerNumber}
                              </span>
                              <span
                                className={
                                  interest?.experienceLevel === 'EXPERIENCED'
                                    ? 'badge badge-info'
                                    : 'badge badge-neutral'
                                }
                              >
                                Self-reported:{' '}
                                {interest?.experienceLevel === 'EXPERIENCED'
                                  ? 'Experienced'
                                  : 'New / Beginner'}
                              </span>
                            </div>
                            {interest?.experienceLevel === 'EXPERIENCED' &&
                              interest.pastCompetitionsAndOutcomes && (
                                <div className="field-hint" style={{ marginTop: '0.25rem' }}>
                                  <strong>Past outcomes:</strong>{' '}
                                  {interest.pastCompetitionsAndOutcomes}
                                </div>
                              )}
                            {interest?.experienceLevel === 'NEW' && interest.motivation && (
                              <div className="field-hint" style={{ marginTop: '0.25rem' }}>
                                <strong>Motivation:</strong> {interest.motivation}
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
                    })}
                  </div>
                )}
              </div>

              {/* Searchable Applicant Dropdown */}
              <div className="picker-box">
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    disabled={isLocked}
                    aria-expanded={isPickerOpen}
                    onClick={() => setOpenPickerEventId(isPickerOpen ? null : ev.id)}
                  >
                    {isPickerOpen
                      ? 'Hide Applicant Dropdown'
                      : `Select Applicant for ${ev.name} (${applicantsForEvent.length} applied)`}
                  </button>
                  {atCapacity && (
                    <span className="field-hint">
                      Event has reached its confirmed limit of {limit}.
                    </span>
                  )}
                </div>

                {isPickerOpen && (
                  <div style={{ marginTop: '0.75rem' }}>
                    <div className="grid-2">
                      <div className="field" style={{ marginBottom: 0 }}>
                        <label htmlFor={`search-${ev.id}`} className="field-label">
                          Search Applicants (Name, Class, or Register No.)
                        </label>
                        <input
                          id={`search-${ev.id}`}
                          className="input"
                          value={searchByEvent[ev.id] ?? ''}
                          onChange={(e) =>
                            setSearchByEvent((prev) => ({ ...prev, [ev.id]: e.target.value }))
                          }
                          placeholder="Search name, III BCA A, or register number..."
                        />
                      </div>

                      <div className="field" style={{ marginBottom: 0 }}>
                        <label htmlFor={`exp-filter-${ev.id}`} className="field-label">
                          Optional Experience Filter (Self-Reported)
                        </label>
                        <select
                          id={`exp-filter-${ev.id}`}
                          className="select"
                          value={expFilter}
                          onChange={(e) =>
                            setExpFilterByEvent((prev) => ({
                              ...prev,
                              [ev.id]: e.target.value as ExperienceFilter,
                            }))
                          }
                        >
                          <option value="ALL">All Applicants (Experienced &amp; New)</option>
                          <option value="EXPERIENCED">Experienced only</option>
                          <option value="NEW">New / Beginner only</option>
                        </select>
                      </div>
                    </div>

                    <div className="applicant-list" data-testid={`applicant-dropdown-${ev.id}`}>
                      {filteredApplicants.length === 0 ? (
                        <div className="field-hint">
                          No applicants match this search or filter for {ev.name}.
                        </div>
                      ) : (
                        filteredApplicants.map((app) => {
                          const interest = app.eventInterests.find((i) => i.eventId === ev.id)!;
                          const alreadySelected = selectedIds.has(app.id);
                          const otherEventsCount = draftAssignments.filter(
                            (a) => a.applicationId === app.id && a.eventId !== ev.id,
                          ).length;

                          return (
                            <div key={app.id} className="applicant-option">
                              <div>
                                <div className="row">
                                  <strong>{app.fullName}</strong>
                                  <span className="badge badge-neutral">
                                    {app.classAndSection} • {app.registerNumber}
                                  </span>
                                  <span
                                    className={
                                      interest.experienceLevel === 'EXPERIENCED'
                                        ? 'badge badge-info'
                                        : 'badge badge-neutral'
                                    }
                                  >
                                    Self-reported:{' '}
                                    {interest.experienceLevel === 'EXPERIENCED'
                                      ? 'Experienced'
                                      : 'New / Beginner'}
                                  </span>
                                  {otherEventsCount > 0 && (
                                    <span className="badge badge-warning">
                                      Also selected in {otherEventsCount} other event
                                      {otherEventsCount > 1 ? 's' : ''}
                                    </span>
                                  )}
                                </div>
                                {interest.experienceLevel === 'EXPERIENCED' ? (
                                  <div className="field-hint" style={{ marginTop: '0.3rem' }}>
                                    <strong>Past competitions &amp; wins:</strong>{' '}
                                    {interest.pastCompetitionsAndOutcomes || 'None entered'}
                                  </div>
                                ) : (
                                  <div className="field-hint" style={{ marginTop: '0.3rem' }}>
                                    <strong>Why they want to join:</strong>{' '}
                                    {interest.motivation || 'None entered'}
                                  </div>
                                )}
                              </div>

                              <button
                                type="button"
                                className="btn btn-sm btn-primary"
                                disabled={isLocked || alreadySelected || atCapacity}
                                onClick={() => handleAddStudent(ev, app.id)}
                              >
                                {alreadySelected
                                  ? 'Already Selected'
                                  : atCapacity
                                    ? 'Limit Reached'
                                    : 'Select'}
                              </button>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>
            </section>
          );
        })
      )}
    </div>
  );
}
