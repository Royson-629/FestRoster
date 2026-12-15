import { useEffect, useState, type FormEvent } from 'react';
import type {
  FestDetail,
  PermissionLetterSettings,
  RosterState,
  TeacherApplication,
} from '../types/api';

interface PermissionLetterPanelProps {
  fest: FestDetail;
  roster: RosterState;
  applications: TeacherApplication[];
  useMocks: boolean;
  isSaving: boolean;
  isDownloadingPdf: boolean;
  saveMessage: string | null;
  saveError: string | null;
  onSaveSettings: (settings: PermissionLetterSettings) => Promise<void>;
  onDownloadPdf: () => Promise<void>;
}

export function PermissionLetterPanel({
  fest,
  roster,
  applications,
  useMocks,
  isSaving,
  isDownloadingPdf,
  saveMessage,
  saveError,
  onSaveSettings,
  onDownloadPdf,
}: PermissionLetterPanelProps) {
  const [settings, setSettings] = useState<PermissionLetterSettings>(
    fest.communications.letterSettings,
  );

  useEffect(() => {
    setSettings(fest.communications.letterSettings);
  }, [fest.id, fest.communications.letterSettings]);

  const appMap = new Map(applications.map((a) => [a.id, a]));
  const isFinalized = roster.status === 'FINALIZED';

  const eventGroups = fest.events
    .filter((ev) => ev.confirmed)
    .map((ev) => {
      const students = roster.assignments
        .filter((a) => a.eventId === ev.id)
        .map((a) => appMap.get(a.applicationId))
        .filter((s): s is TeacherApplication => Boolean(s));
      return { event: ev, students };
    })
    .filter((group) => group.students.length > 0);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await onSaveSettings(settings);
  };

  return (
    <section className="stack" aria-labelledby="permission-letter-heading">
      <div className="card no-print">
        <div className="card-header">
          <div>
            <h2 id="permission-letter-heading" className="card-title">
              Permission Letter Generator
            </h2>
            <p className="card-subtitle">
              Edit institutional details before printing. Phone numbers and emails are omitted from
              the letter for student privacy.
            </p>
          </div>
          <span className={isFinalized ? 'badge badge-success' : 'badge badge-warning'}>
            Roster: {roster.status}
          </span>
        </div>

        {!isFinalized && (
          <div className="alert alert-warning" role="status">
            Finalize your roster in Step 3 before printing or downloading the official permission
            letter.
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

        <form onSubmit={handleSubmit}>
          <div className="grid-2">
            <div className="field">
              <label htmlFor="letter-institution" className="field-label">
                Institution Name
              </label>
              <input
                id="letter-institution"
                className="input"
                value={settings.institutionName}
                onChange={(e) => setSettings({ ...settings, institutionName: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="letter-fest-name" className="field-label">
                Fest Name
              </label>
              <input
                id="letter-fest-name"
                className="input"
                value={settings.festName}
                onChange={(e) => setSettings({ ...settings, festName: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="letter-host-venue" className="field-label">
                Host / Venue
              </label>
              <input
                id="letter-host-venue"
                className="input"
                value={settings.hostVenue}
                onChange={(e) => setSettings({ ...settings, hostVenue: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="letter-dates" className="field-label">
                Fest Dates
              </label>
              <input
                id="letter-dates"
                className="input"
                value={settings.festDatesText}
                onChange={(e) => setSettings({ ...settings, festDatesText: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="letter-recipient" className="field-label">
                Recipient Block
              </label>
              <textarea
                id="letter-recipient"
                rows={3}
                className="textarea"
                value={settings.recipientBlock}
                onChange={(e) => setSettings({ ...settings, recipientBlock: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="letter-signature" className="field-label">
                Signature Block
              </label>
              <textarea
                id="letter-signature"
                rows={3}
                className="textarea"
                value={settings.signatureBlock}
                onChange={(e) => setSettings({ ...settings, signatureBlock: e.target.value })}
              />
            </div>
          </div>

          <div className="row print-controls" style={{ justifyContent: 'space-between' }}>
            <button type="submit" className="btn" disabled={isSaving}>
              {isSaving ? 'Saving...' : 'Save Letter Details'}
            </button>

            <div className="row">
              {useMocks ? (
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={!isFinalized}
                  onClick={() => window.print()}
                >
                  Print / Save as PDF
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    className="btn"
                    disabled={!isFinalized}
                    onClick={() => window.print()}
                  >
                    Print View
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={!isFinalized || isDownloadingPdf}
                    onClick={() => void onDownloadPdf()}
                  >
                    {isDownloadingPdf ? 'Downloading PDF...' : 'Download PDF from Backend'}
                  </button>
                </>
              )}
            </div>
          </div>
        </form>
      </div>

      {isFinalized && (
        <article className="letter-sheet" data-testid="permission-letter-preview">
          <div className="letter-header">
            <h3 style={{ margin: 0, fontSize: '1.25rem', textTransform: 'uppercase' }}>
              {settings.institutionName}
            </h3>
            <p style={{ margin: '0.25rem 0 0', fontSize: '0.9rem' }}>
              Official Student Participation Permission Letter
            </p>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem' }}>
            <div style={{ whiteSpace: 'pre-line' }}>
              <strong>To,</strong>
              {'\n'}
              {settings.recipientBlock}
            </div>
            <div>
              <strong>Date:</strong> {new Date().toLocaleDateString('en-IN')}
            </div>
          </div>

          <p>
            <strong>Subject:</strong> Request for permission and on-duty attendance for students
            participating in <strong>{settings.festName}</strong>
          </p>

          <p>Respected Sir/Madam,</p>
          <p>
            The following students have been selected to represent{' '}
            <strong>{settings.institutionName}</strong> at <strong>{settings.festName}</strong>,
            hosted at <strong>{settings.hostVenue}</strong> on{' '}
            <strong>{settings.festDatesText}</strong>. Kindly grant permission and on-duty
            attendance for the selected participants listed below by event.
          </p>

          {eventGroups.map(({ event, students }) => (
            <div key={event.id}>
              <h4 style={{ margin: '0.9rem 0 0.3rem', fontSize: '1rem' }}>
                {event.name} ({event.format === 'TEAM' ? 'Team' : 'Individual'})
              </h4>
              <table className="letter-table">
                <thead>
                  <tr>
                    <th style={{ width: '48px' }}>#</th>
                    <th>Student Name</th>
                    <th>Class &amp; Section</th>
                    <th>Register Number</th>
                  </tr>
                </thead>
                <tbody>
                  {students.map((student, idx) => (
                    <tr key={student.id}>
                      <td>{idx + 1}</td>
                      <td>{student.fullName}</td>
                      <td>{student.classAndSection}</td>
                      <td>{student.registerNumber}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}

          <div style={{ marginTop: '2.25rem', whiteSpace: 'pre-line' }}>
            Yours sincerely,
            {'\n\n'}
            {settings.signatureBlock}
          </div>
        </article>
      )}
    </section>
  );
}
