import { useEffect, useState, type FormEvent } from 'react';
import { useParams } from 'react-router-dom';
import { useApiClient } from '../context/ApiClientContext';
import {
  ApiClientError,
  type ExperienceLevel,
  type PublicApplicationReceipt,
  type PublicFestDetail,
} from '../types/api';
import { formatEventTimeRange, formatIsoDateTime } from '../utils/datetime';
import { isValidEmail, isValidPhoneNumber } from '../utils/validation';

interface EventSelectionState {
  selected: boolean;
  experienceLevel: ExperienceLevel;
  pastCompetitionsAndOutcomes: string;
  motivation: string;
}

const COUNTRY_CODES = ['+91', '+1', '+44', '+65', '+971', '+61'];

export function PublicApplyPage() {
  const { publicCode = '' } = useParams<{ publicCode: string }>();
  const client = useApiClient();

  const [fest, setFest] = useState<PublicFestDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [fullName, setFullName] = useState('');
  const [classAndSection, setClassAndSection] = useState('');
  const [registerNumber, setRegisterNumber] = useState('');
  const [phoneCountryCode, setPhoneCountryCode] = useState('+91');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [email, setEmail] = useState('');
  const [whatsappOptIn, setWhatsappOptIn] = useState(false);

  const [eventSelections, setEventSelections] = useState<Record<string, EventSelectionState>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<PublicApplicationReceipt | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function loadPublicFest() {
      try {
        setIsLoading(true);
        setLoadError(null);
        const detail = await client.getPublicFest(publicCode);
        if (cancelled) return;
        setFest(detail);

        const initialSelections: Record<string, EventSelectionState> = {};
        for (const ev of detail.events) {
          initialSelections[ev.id] = {
            selected: false,
            experienceLevel: 'NEW',
            pastCompetitionsAndOutcomes: '',
            motivation: '',
          };
        }
        setEventSelections(initialSelections);
      } catch (err) {
        if (cancelled) return;
        setLoadError(
          err instanceof ApiClientError
            ? err.message
            : 'Unable to load this fest interest form.',
        );
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    void loadPublicFest();
    return () => {
      cancelled = true;
    };
  }, [client, publicCode]);

  const toggleEvent = (eventId: string) => {
    setEventSelections((prev) => {
      const current = prev[eventId] ?? {
        selected: false,
        experienceLevel: 'NEW',
        pastCompetitionsAndOutcomes: '',
        motivation: '',
      };
      return {
        ...prev,
        [eventId]: { ...current, selected: !current.selected },
      };
    });
  };

  const updateEventState = (
    eventId: string,
    updater: (prev: EventSelectionState) => EventSelectionState,
  ) => {
    setEventSelections((prev) => ({
      ...prev,
      [eventId]: updater(
        prev[eventId] ?? {
          selected: true,
          experienceLevel: 'NEW',
          pastCompetitionsAndOutcomes: '',
          motivation: '',
        },
      ),
    }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!fest) return;

    const errors: Record<string, string> = {};
    if (!fullName.trim()) errors.fullName = 'Please enter your full name.';
    if (!classAndSection.trim()) {
      errors.classAndSection = 'Enter your class and section (e.g. III BCA A).';
    }
    if (!registerNumber.trim()) errors.registerNumber = 'Enter your register number.';
    if (!isValidPhoneNumber(phoneCountryCode, phoneNumber)) {
      errors.phoneNumber = 'Enter a valid phone number with country code.';
    }
    if (!isValidEmail(email)) {
      errors.email = 'Enter a valid email address.';
    }

    const chosenEvents = fest.events.filter((ev) => eventSelections[ev.id]?.selected);
    if (chosenEvents.length === 0) {
      errors.eventInterests = 'Select at least one event you are interested in.';
    }

    for (const ev of chosenEvents) {
      const sel = eventSelections[ev.id];
      if (sel.experienceLevel === 'EXPERIENCED' && !sel.pastCompetitionsAndOutcomes.trim()) {
        errors[`event_${ev.id}`] =
          `Please describe your past competitions and outcomes for ${ev.name}.`;
      }
      if (sel.experienceLevel === 'NEW' && !sel.motivation.trim()) {
        errors[`event_${ev.id}`] = `Please tell your coordinator why you want to join ${ev.name}.`;
      }
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setSubmitError('Please review the highlighted fields before submitting.');
      return;
    }

    try {
      setIsSubmitting(true);
      setFieldErrors({});
      setSubmitError(null);

      const response = await client.submitPublicApplication(publicCode, {
        fullName: fullName.trim(),
        classAndSection: classAndSection.trim(),
        registerNumber: registerNumber.trim(),
        phoneCountryCode,
        phoneNumber: phoneNumber.trim(),
        email: email.trim(),
        whatsappOptIn,
        eventInterests: chosenEvents.map((ev) => ({
          eventId: ev.id,
          experienceLevel: eventSelections[ev.id].experienceLevel,
          pastCompetitionsAndOutcomes: eventSelections[ev.id].pastCompetitionsAndOutcomes.trim(),
          motivation: eventSelections[ev.id].motivation.trim(),
        })),
      });

      setReceipt(response);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setSubmitError(err.message);
        if (err.fieldErrors) {
          setFieldErrors(err.fieldErrors);
        }
      } else {
        setSubmitError('Unable to submit your application right now. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <main className="public-shell">
        <div className="public-container card">Loading fest interest form...</div>
      </main>
    );
  }

  if (loadError || !fest) {
    return (
      <main className="public-shell">
        <div className="public-container card">
          <h1 className="card-title">Form Unavailable</h1>
          <div className="alert alert-danger" style={{ marginTop: '0.75rem' }}>
            {loadError ?? 'This fest link could not be found.'}
          </div>
        </div>
      </main>
    );
  }

  const isClosed =
    fest.applicationStatus === 'CLOSED' ||
    fest.applicationStatus === 'DEADLINE_PASSED' ||
    fest.applicationStatus === 'NOT_PUBLISHED';

  return (
    <main className="public-shell">
      <div className="public-container stack">
        <header className="card">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span className="badge badge-info">FestRoster Student Interest Form</span>
            <span
              className={
                fest.applicationStatus === 'OPEN' ? 'badge badge-success' : 'badge badge-danger'
              }
            >
              {fest.applicationStatus === 'OPEN'
                ? 'Open for Interest'
                : fest.applicationStatus === 'DEADLINE_PASSED'
                  ? 'Deadline Passed'
                  : 'Submissions Closed'}
            </span>
          </div>

          <h1 style={{ margin: '0.65rem 0 0.25rem', fontSize: '1.45rem' }}>{fest.festName}</h1>
          <p className="card-subtitle" style={{ margin: 0 }}>
            Host: {fest.hostCollege} • {fest.venue}
          </p>
          <p className="field-hint" style={{ marginTop: '0.4rem' }}>
            Fest dates: {fest.startDate} to {fest.endDate} • Apply before:{' '}
            <strong>{formatIsoDateTime(fest.applicationDeadline)}</strong>
          </p>

          <div className="alert alert-info" style={{ marginTop: '0.9rem', marginBottom: 0 }}>
            <strong>Important:</strong> Submitting this form records your interest only —{' '}
            <strong>submitting interest is not a selection</strong>. Your faculty coordinator will
            review applications and announce the selected team roster.
          </div>
        </header>

        {receipt ? (
          <section className="card" aria-live="polite">
            <span className="badge badge-success">Interest Submitted</span>
            <h2 className="card-title" style={{ marginTop: '0.65rem' }}>
              Thank you, {receipt.applicantName}
            </h2>
            <p className="card-subtitle">{receipt.notice}</p>
            <div className="preview-box" style={{ marginTop: '1rem' }}>
              <div>
                <strong>Application Reference:</strong> {receipt.applicationId}
              </div>
              <div style={{ marginTop: '0.35rem' }}>
                <strong>Events Selected:</strong> {receipt.selectedEventNames.join(', ')}
              </div>
              <div className="field-hint" style={{ marginTop: '0.35rem' }}>
                Submitted at {formatIsoDateTime(receipt.submittedAt)}
              </div>
            </div>
          </section>
        ) : isClosed ? (
          <section className="card" role="status">
            <h2 className="card-title">Applications Are Closed</h2>
            <div className="alert alert-warning" style={{ marginTop: '0.75rem', marginBottom: 0 }}>
              {fest.applicationStatus === 'DEADLINE_PASSED'
                ? `The application deadline (${formatIsoDateTime(fest.applicationDeadline)}) has passed. Contact your faculty coordinator if you have questions.`
                : 'This interest form is currently closed and not accepting new responses.'}
            </div>
          </section>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="stack">
            {submitError && (
              <div className="alert alert-danger" role="alert">
                {submitError}
              </div>
            )}

            <section className="card">
              <h2 className="card-title" style={{ marginBottom: '0.75rem' }}>
                1. Student Details
              </h2>

              <div className="field">
                <label htmlFor="student-full-name" className="field-label">
                  Full Name
                </label>
                <input
                  id="student-full-name"
                  className={`input ${fieldErrors.fullName ? 'input-error' : ''}`}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter your full name"
                />
                {fieldErrors.fullName && <span className="field-error">{fieldErrors.fullName}</span>}
              </div>

              <div className="grid-2">
                <div className="field">
                  <label htmlFor="student-class-section" className="field-label">
                    Class &amp; Section
                  </label>
                  <input
                    id="student-class-section"
                    className={`input ${fieldErrors.classAndSection ? 'input-error' : ''}`}
                    value={classAndSection}
                    onChange={(e) => setClassAndSection(e.target.value)}
                    placeholder="e.g. III BCA A"
                  />
                  {fieldErrors.classAndSection && (
                    <span className="field-error">{fieldErrors.classAndSection}</span>
                  )}
                </div>

                <div className="field">
                  <label htmlFor="student-register-number" className="field-label">
                    Register Number
                  </label>
                  <input
                    id="student-register-number"
                    type="text"
                    className={`input ${fieldErrors.registerNumber ? 'input-error' : ''}`}
                    value={registerNumber}
                    onChange={(e) => setRegisterNumber(e.target.value)}
                    placeholder="e.g. 24BCA0104"
                  />
                  {fieldErrors.registerNumber && (
                    <span className="field-error">{fieldErrors.registerNumber}</span>
                  )}
                </div>
              </div>

              <div className="field">
                <label htmlFor="student-phone" className="field-label">
                  Phone Number (with Country Code)
                </label>
                <div className="phone-group">
                  <select
                    aria-label="Country code"
                    className="select"
                    value={phoneCountryCode}
                    onChange={(e) => setPhoneCountryCode(e.target.value)}
                  >
                    {COUNTRY_CODES.map((code) => (
                      <option key={code} value={code}>
                        {code}
                      </option>
                    ))}
                  </select>
                  <input
                    id="student-phone"
                    type="tel"
                    inputMode="tel"
                    className={`input ${fieldErrors.phoneNumber ? 'input-error' : ''}`}
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    placeholder="e.g. 9876543210"
                  />
                </div>
                {fieldErrors.phoneNumber && (
                  <span className="field-error">{fieldErrors.phoneNumber}</span>
                )}
              </div>

              <div className="field" style={{ marginBottom: 0 }}>
                <label htmlFor="student-email" className="field-label">
                  College or Personal Email
                </label>
                <input
                  id="student-email"
                  type="email"
                  className={`input ${fieldErrors.email ? 'input-error' : ''}`}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@college.edu"
                />
                {fieldErrors.email && <span className="field-error">{fieldErrors.email}</span>}
              </div>
            </section>

            <section className="card">
              <h2 className="card-title">2. Choose Events &amp; Share Experience</h2>
              <p className="card-subtitle" style={{ marginBottom: '0.85rem' }}>
                You can select multiple events. Both experienced students and beginners are welcome
                to apply. Experience is <strong>self-reported</strong>.
              </p>

              {fieldErrors.eventInterests && (
                <div className="alert alert-danger" role="alert">
                  {fieldErrors.eventInterests}
                </div>
              )}

              <div className="stack">
                {fest.events.map((ev) => {
                  const sel = eventSelections[ev.id] ?? {
                    selected: false,
                    experienceLevel: 'NEW' as ExperienceLevel,
                    pastCompetitionsAndOutcomes: '',
                    motivation: '',
                  };
                  const evError = fieldErrors[`event_${ev.id}`];

                  return (
                    <article
                      key={ev.id}
                      className="preview-box"
                      style={{
                        borderColor: sel.selected ? 'var(--brand-primary)' : 'var(--border-light)',
                        background: sel.selected ? '#ffffff' : 'var(--bg-subtle)',
                      }}
                    >
                      <label
                        className="row"
                        style={{ justifyContent: 'space-between', cursor: 'pointer' }}
                      >
                        <span className="row">
                          <input
                            type="checkbox"
                            checked={sel.selected}
                            onChange={() => toggleEvent(ev.id)}
                          />
                          <strong style={{ fontSize: '1rem' }}>{ev.name}</strong>
                        </span>
                        <span className="badge badge-neutral">
                          {ev.format === 'TEAM' ? 'Team' : 'Individual'}
                          {ev.participantLimit !== null
                            ? ` • College cap: ${ev.participantLimit}`
                            : ' • Cap TBA'}
                        </span>
                      </label>

                      <div className="field-hint" style={{ marginTop: '0.45rem' }}>
                        <strong>Timing:</strong>{' '}
                        {ev.timingUnclear
                          ? 'Timing to be confirmed'
                          : formatEventTimeRange(ev.startTime, ev.endTime)}{' '}
                        • <strong>Venue:</strong> {ev.venue || 'TBA'}
                      </div>
                      {ev.eligibility && (
                        <div className="field-hint" style={{ marginTop: '0.2rem' }}>
                          <strong>Eligibility:</strong> {ev.eligibility}
                        </div>
                      )}
                      {ev.rules && (
                        <div className="excerpt-box" style={{ marginTop: '0.5rem' }}>
                          <strong>Rules:</strong> {ev.rules}
                        </div>
                      )}

                      {sel.selected && (
                        <div
                          style={{
                            marginTop: '0.85rem',
                            paddingTop: '0.85rem',
                            borderTop: '1px solid var(--border-light)',
                          }}
                        >
                          <div className="field">
                            <span className="field-label">
                              Self-Reported Experience for {ev.name}
                            </span>
                            <div className="row">
                              <label className="row" style={{ gap: '0.35rem' }}>
                                <input
                                  type="radio"
                                  name={`exp-${ev.id}`}
                                  checked={sel.experienceLevel === 'NEW'}
                                  onChange={() =>
                                    updateEventState(ev.id, (prev) => ({
                                      ...prev,
                                      experienceLevel: 'NEW',
                                    }))
                                  }
                                />
                                New / Beginner
                              </label>
                              <label className="row" style={{ gap: '0.35rem' }}>
                                <input
                                  type="radio"
                                  name={`exp-${ev.id}`}
                                  checked={sel.experienceLevel === 'EXPERIENCED'}
                                  onChange={() =>
                                    updateEventState(ev.id, (prev) => ({
                                      ...prev,
                                      experienceLevel: 'EXPERIENCED',
                                    }))
                                  }
                                />
                                Experienced
                              </label>
                            </div>
                          </div>

                          {sel.experienceLevel === 'EXPERIENCED' ? (
                            <div className="field" style={{ marginBottom: 0 }}>
                              <label htmlFor={`past-${ev.id}`} className="field-label">
                                Past Competitions &amp; Outcomes (wins, placements, or rounds) —{' '}
                                {ev.name}
                              </label>
                              <textarea
                                id={`past-${ev.id}`}
                                rows={2}
                                className={`textarea ${evError ? 'input-error' : ''}`}
                                value={sel.pastCompetitionsAndOutcomes}
                                onChange={(e) =>
                                  updateEventState(ev.id, (prev) => ({
                                    ...prev,
                                    pastCompetitionsAndOutcomes: e.target.value,
                                  }))
                                }
                                placeholder="e.g., 1st place in Inter-College Debugathon 2025..."
                              />
                            </div>
                          ) : (
                            <div className="field" style={{ marginBottom: 0 }}>
                              <label htmlFor={`motivation-${ev.id}`} className="field-label">
                                Why do you want to join {ev.name}?
                              </label>
                              <textarea
                                id={`motivation-${ev.id}`}
                                rows={2}
                                className={`textarea ${evError ? 'input-error' : ''}`}
                                value={sel.motivation}
                                onChange={(e) =>
                                  updateEventState(ev.id, (prev) => ({
                                    ...prev,
                                    motivation: e.target.value,
                                  }))
                                }
                                placeholder="Share your interest, skills you are building, or why you want to try this event..."
                              />
                            </div>
                          )}

                          {evError && <span className="field-error">{evError}</span>}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </section>

            <section className="card">
              <h2 className="card-title" style={{ marginBottom: '0.5rem' }}>
                3. Privacy &amp; Optional WhatsApp Opt-In
              </h2>
              <p className="card-subtitle" style={{ marginBottom: '0.85rem' }}>
                Privacy Notice: Your contact details and responses are visible only to your faculty
                coordinator for team selection, official permission letters, and fest coordination.
                Other students cannot see your response.
              </p>

              <label className="row" style={{ alignItems: 'flex-start', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={whatsappOptIn}
                  onChange={(e) => setWhatsappOptIn(e.target.checked)}
                />
                <span>
                  <strong>Optional WhatsApp Opt-In:</strong> If I am selected for the team, my
                  faculty coordinator may message me a private WhatsApp group invite link.
                </span>
              </label>

              <div style={{ marginTop: '1.1rem' }}>
                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ width: '100%' }}
                  disabled={isSubmitting}
                >
                  {isSubmitting ? 'Submitting Interest...' : 'Submit Student Interest'}
                </button>
              </div>
            </section>
          </form>
        )}
      </div>
    </main>
  );
}
