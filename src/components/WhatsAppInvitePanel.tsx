import { useEffect, useMemo, useState, type FormEvent } from 'react';
import type { FestDetail, RosterState, TeacherApplication } from '../types/api';
import { formatWhatsAppDigits } from '../utils/validation';

interface WhatsAppInvitePanelProps {
  fest: FestDetail;
  roster: RosterState;
  applications: TeacherApplication[];
  useMocks: boolean;
  isSaving: boolean;
  onSaveInviteLink: (inviteLink: string) => Promise<void>;
}

interface StudentWhatsAppDraft {
  student: TeacherApplication;
  eventNames: string[];
  waDigits: string;
  messageText: string;
  waUrl: string;
  isDemoDisabled: boolean;
}

export function WhatsAppInvitePanel({
  fest,
  roster,
  applications,
  useMocks,
  isSaving,
  onSaveInviteLink,
}: WhatsAppInvitePanelProps) {
  const [inviteLink, setInviteLink] = useState(fest.communications.whatsappGroupInviteLink);
  const [copiedStudentId, setCopiedStudentId] = useState<string | null>(null);

  useEffect(() => {
    setInviteLink(fest.communications.whatsappGroupInviteLink);
  }, [fest.id, fest.communications.whatsappGroupInviteLink]);

  const { drafts, excluded } = useMemo(() => {
    const appMap = new Map(applications.map((a) => [a.id, a]));
    const eventMap = new Map(fest.events.map((e) => [e.id, e]));

    // Deduplicate selected students and aggregate their assigned events
    const eventsByStudent = new Map<string, string[]>();
    for (const assignment of roster.assignments) {
      const event = eventMap.get(assignment.eventId);
      if (!event) continue;
      const list = eventsByStudent.get(assignment.applicationId) ?? [];
      if (!list.includes(event.name)) {
        list.push(event.name);
      }
      eventsByStudent.set(assignment.applicationId, list);
    }

    const preparedDrafts: StudentWhatsAppDraft[] = [];
    const excludedStudents: { student: TeacherApplication; reason: string }[] = [];

    for (const [applicationId, eventNames] of eventsByStudent.entries()) {
      const student = appMap.get(applicationId);
      if (!student) continue;

      if (!student.whatsappOptIn) {
        excludedStudents.push({
          student,
          reason: 'Did not opt in to WhatsApp messages on the interest form.',
        });
        continue;
      }

      const waDigits = formatWhatsAppDigits(student.phoneCountryCode, student.phoneNumber);
      if (!waDigits) {
        excludedStudents.push({
          student,
          reason: 'Invalid or incomplete phone number.',
        });
        continue;
      }

      const trimmedLink = inviteLink.trim();
      const linkLine = trimmedLink
        ? `Please join our team WhatsApp group using this private invite link: ${trimmedLink}`
        : '[Paste your WhatsApp group invite link above to include it here]';

      const messageText = [
        `Hello ${student.fullName},`,
        `Congratulations! You have been selected for ${fest.name} (${fest.hostCollege}) in the following event(s): ${eventNames.join(', ')}.`,
        linkLine,
        `- Faculty Coordinator`,
      ].join('\n\n');

      const waUrl = `https://wa.me/${waDigits}?text=${encodeURIComponent(messageText)}`;
      const isDemoDisabled = useMocks || Boolean(student.isFictionalDemoContact);

      preparedDrafts.push({
        student,
        eventNames,
        waDigits,
        messageText,
        waUrl,
        isDemoDisabled,
      });
    }

    return { drafts: preparedDrafts, excluded: excludedStudents };
  }, [applications, fest.events, fest.hostCollege, fest.name, inviteLink, roster.assignments, useMocks]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    await onSaveInviteLink(inviteLink.trim());
  };

  const handleCopyMessage = async (studentId: string, text: string) => {
    if (!navigator.clipboard) return;
    await navigator.clipboard.writeText(text);
    setCopiedStudentId(studentId);
    setTimeout(() => setCopiedStudentId(null), 2000);
  };

  return (
    <section className="card" aria-labelledby="whatsapp-drafts-heading">
      <div className="card-header">
        <div>
          <h2 id="whatsapp-drafts-heading" className="card-title">
            Private WhatsApp Group Invite Drafts
          </h2>
          <p className="card-subtitle">
            Create your WhatsApp group manually, paste its invite link below (kept strictly off
            the public form), preview each opted-in student’s message, and tap Send in WhatsApp
            yourself.
          </p>
        </div>
        <span className="badge badge-info">{drafts.length} Eligible Draft(s)</span>
      </div>

      {useMocks && (
        <div className="alert alert-warning">
          <strong>Demo Contacts Safety:</strong> Demo mode uses fictional phone numbers. Live{' '}
          <code>wa.me</code> links are disabled for fictional contacts, while message previews remain
          available for review.
        </div>
      )}

      <form onSubmit={handleSave} className="preview-box" style={{ marginBottom: '1rem' }}>
        <div className="field" style={{ marginBottom: '0.65rem' }}>
          <label htmlFor="private-wa-invite-link" className="field-label">
            Private WhatsApp Group Invite Link (Teacher-Only)
          </label>
          <input
            id="private-wa-invite-link"
            type="url"
            className="input"
            value={inviteLink}
            onChange={(e) => setInviteLink(e.target.value)}
            placeholder="https://chat.whatsapp.com/..."
          />
          <span className="field-hint">
            FestRoster never creates WhatsApp groups or sends messages automatically, and never marks
            an opened chat as sent.
          </span>
        </div>
        <button type="submit" className="btn btn-primary" disabled={isSaving}>
          {isSaving ? 'Saving Invite Link...' : 'Save Private Invite Link'}
        </button>
      </form>

      {roster.assignments.length === 0 ? (
        <p className="card-subtitle">
          Select students in the Teacher Roster (Step 3) to prepare individual WhatsApp invite
          messages.
        </p>
      ) : (
        <div className="stack">
          {drafts.map((draft) => (
            <article
              key={draft.student.id}
              className="preview-box"
              data-testid={`wa-draft-${draft.student.id}`}
            >
              <div className="row" style={{ justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                <div>
                  <strong>{draft.student.fullName}</strong>{' '}
                  <span className="field-hint">
                    ({draft.student.classAndSection} • {draft.student.phoneCountryCode}{' '}
                    {draft.student.phoneNumber})
                  </span>
                </div>
                <span className="badge badge-success">
                  Events: {draft.eventNames.join(', ')}
                </span>
              </div>

              <pre
                style={{
                  margin: '0.5rem 0',
                  padding: '0.75rem',
                  background: '#fff',
                  border: '1px solid var(--border-light)',
                  borderRadius: 'var(--radius-sm)',
                  whiteSpace: 'pre-wrap',
                  fontFamily: 'var(--font-sans)',
                  fontSize: '0.88rem',
                }}
              >
                {draft.messageText}
              </pre>

              <div className="row" style={{ justifyContent: 'space-between' }}>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => void handleCopyMessage(draft.student.id, draft.messageText)}
                >
                  {copiedStudentId === draft.student.id ? 'Copied Message' : 'Copy Message'}
                </button>

                {draft.isDemoDisabled ? (
                  <button
                    type="button"
                    className="btn btn-sm"
                    disabled
                    title="Live WhatsApp links are disabled for fictional demo contacts"
                  >
                    Open WhatsApp Chat (Disabled for Demo Contact)
                  </button>
                ) : (
                  <a
                    href={draft.waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-sm btn-success"
                  >
                    Open Prefilled WhatsApp Chat
                  </a>
                )}
              </div>
            </article>
          ))}

          {excluded.length > 0 && (
            <div className="alert alert-info" style={{ marginBottom: 0 }}>
              <strong>Selected Students Not Listed for WhatsApp ({excluded.length}):</strong>
              <ul style={{ margin: '0.35rem 0 0 1.2rem', padding: 0 }}>
                {excluded.map(({ student, reason }) => (
                  <li key={student.id}>
                    <strong>{student.fullName}</strong> ({student.classAndSection}): {reason}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
