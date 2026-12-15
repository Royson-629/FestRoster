import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { EventArtwork } from '../components/EventArtwork';
import { MobileTeacherDock } from '../components/MobileTeacherDock';
import { TeacherTopBar } from '../components/TeacherTopBar';
import { useApiClient, useAppEnv } from '../context/ApiClientContext';
import {
  ApiClientError,
  type FestDetail,
  type RosterState,
  type TeacherApplication,
  type TeacherSession,
} from '../types/api';
import { formatEventTimeRange, formatIsoDateTime } from '../utils/datetime';

export function FinalRosterPage() {
  const { festId = '' } = useParams<{ festId: string }>();
  const navigate = useNavigate();
  const client = useApiClient();
  const env = useAppEnv();

  const [teacher, setTeacher] = useState<TeacherSession | null>(null);
  const [fest, setFest] = useState<FestDetail | null>(null);
  const [roster, setRoster] = useState<RosterState | null>(null);
  const [applications, setApplications] = useState<TeacherApplication[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        setIsLoading(true);
        setError(null);
        const [session, festDetail, rosterData, appList] = await Promise.all([
          client.getCurrentTeacher(),
          client.getFest(festId),
          client.getRoster(festId),
          client.listApplications(festId),
        ]);
        if (cancelled) return;
        setTeacher(session);
        setFest(festDetail);
        setRoster(rosterData);
        setApplications(appList);
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof ApiClientError ? err.message : 'Unable to load final roster.');
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [client, festId]);

  const appMap = new Map(applications.map((a) => [a.id, a]));

  return (
    <div className="app-shell">
      <TeacherTopBar teacher={teacher} useMocks={env.useMocks} />

      <main className="main-container">
        <div className="row no-print" style={{ justifyContent: 'space-between', marginBottom: '12px' }}>
          <Link to="/" className="btn btn-sm">
            ← Back to workspace
          </Link>
          <div className="row">
            <Link to="/?tab=communications" className="btn btn-sm">
              Letter &amp; WhatsApp
            </Link>
            <button type="button" className="btn btn-sm btn-primary" onClick={() => window.print()}>
              Print roster
            </button>
          </div>
        </div>

        {isLoading ? (
          <div className="card">Loading final roster...</div>
        ) : error || !fest || !roster ? (
          <div className="alert alert-danger" role="alert">
            {error ?? 'Roster not found.'}
          </div>
        ) : (
          <div className="stack">
            <header className="card">
              <div className="card-header" style={{ marginBottom: 0 }}>
                <div>
                  <h1 className="card-title" style={{ fontSize: '1.25rem' }}>
                    {fest.name} — Team Roster
                  </h1>
                  <p className="card-subtitle">
                    Host: {fest.hostCollege} • {fest.venue} ({fest.startDate} to {fest.endDate})
                  </p>
                </div>
                <span className={roster.status === 'FINALIZED' ? 'badge badge-sage' : 'badge badge-neutral'}>
                  {roster.status === 'FINALIZED'
                    ? `✓ Finalized (${formatIsoDateTime(roster.finalizedAt)})`
                    : 'Draft (Not Finalized Yet)'}
                </span>
              </div>
            </header>

            {fest.events
              .filter((ev) => ev.confirmed)
              .map((ev) => {
                const selected = roster.assignments
                  .filter((a) => a.eventId === ev.id)
                  .map((a) => appMap.get(a.applicationId))
                  .filter((a): a is TeacherApplication => Boolean(a));

                return (
                  <section key={ev.id} className="card">
                    <div className="card-header" style={{ marginBottom: '0.65rem' }}>
                      <div className="row" style={{ alignItems: 'flex-start', flex: '1 1 220px', flexWrap: 'nowrap' }}>
                        <EventArtwork eventName={ev.name} size="md" />
                        <div style={{ minWidth: 0 }}>
                          <h2 className="card-title">{ev.name}</h2>
                          <div className="field-hint">
                            {formatEventTimeRange(ev.startTime, ev.endTime)} • {ev.venue || 'TBA'}
                          </div>
                        </div>
                      </div>
                      <span className="badge badge-neutral">
                        {selected.length} of {ev.participantLimit ?? '?'} selected
                      </span>
                    </div>

                    {selected.length === 0 ? (
                      <p className="field-hint" style={{ margin: 0 }}>
                        No participants selected for this event.
                      </p>
                    ) : (
                      <>
                        {/* Mobile card layout */}
                        <div className="roster-mobile-list">
                          {selected.map((student, idx) => {
                            const interest = student.eventInterests.find(
                              (i) => i.eventId === ev.id,
                            );
                            return (
                              <div key={student.id} className="applicant-option">
                                <div className="applicant-option-body">
                                  <strong>
                                    {idx + 1}. {student.fullName}
                                  </strong>
                                  <div className="field-hint" style={{ marginTop: '0.2rem' }}>
                                    {student.classAndSection} • {student.registerNumber}
                                  </div>
                                  <div style={{ marginTop: '0.3rem' }}>
                                    <span className="badge badge-neutral">
                                      Self-reported:{' '}
                                      {interest?.experienceLevel === 'EXPERIENCED'
                                        ? 'Experienced'
                                        : 'New'}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {/* Desktop & Print table layout */}
                        <table
                          className="letter-table roster-desktop-table"
                          style={{ marginBottom: 0 }}
                        >
                          <thead>
                            <tr>
                              <th style={{ width: '44px' }}>#</th>
                              <th>Student Name</th>
                              <th>Class &amp; Section</th>
                              <th>Register Number</th>
                              <th>Self-Reported Experience</th>
                            </tr>
                          </thead>
                          <tbody>
                            {selected.map((student, idx) => {
                              const interest = student.eventInterests.find(
                                (i) => i.eventId === ev.id,
                              );
                              return (
                                <tr key={student.id}>
                                  <td>{idx + 1}</td>
                                  <td>{student.fullName}</td>
                                  <td>{student.classAndSection}</td>
                                  <td>{student.registerNumber}</td>
                                  <td>
                                    {interest?.experienceLevel === 'EXPERIENCED'
                                      ? 'Experienced'
                                      : 'New / Beginner'}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </>
                    )}
                  </section>
                );
              })}
          </div>
        )}
      </main>

      <MobileTeacherDock
        activeTab="roster"
        centerLabel="Print"
        centerTargetTab="communications"
        hideCenterAction
        onSelectTab={(tab) => {
          navigate(`/?tab=${tab}`);
        }}
      />
    </div>
  );
}
