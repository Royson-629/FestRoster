import { useEffect, useState, type FormEvent } from 'react';
import { useParams } from 'react-router-dom';
import { EventIcon } from '../components/EventIcon';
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

        setEventSelections((prev) => {
          const next: Record<string, EventSelectionState> = {};
          for (const ev of detail.events) {
            next[ev.id] = prev[ev.id] ?? {
              selected: false,
              experienceLevel: 'NEW',
              pastCompetitionsAndOutcomes: '',
              motivation: '',
            };
          }
          return next;
        });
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

  const clearFieldError = (key: string) => {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const copy = { ...prev };
      delete copy[key];
      return copy;
    });
  };

  const toggleEvent = (eventId: string) => {
    clearFieldError('eventInterests');
    clearFieldError(`event_${eventId}`);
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
    clearFieldError(`event_${eventId}`);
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
          <div className="alert alert-danger" style={{ marginTop: '0.75rem', marginBottom: 0 }}>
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

  const selectedCount = fest.events.filter((ev) => eventSelections[ev.id]?.selected).length;

  return (
    <main className="public-shell">
      <div className="public-container stack">
        <header className="public-header-frosted glass-surface">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span className="badge badge-info">FestRoster Interest Form</span>
            <span
              className={
                fest.applicationStatus === 'OPEN' ? 'badge badge-success' : 'badge badge-danger'
              }
            >
              {fest.applicationStatus === 'OPEN'
                ? '✓ Open'
                : fest.applicationStatus === 'DEADLINE_PASSED'
                  ? '! Deadline Passed'
                  : '! Closed'}
            </span>
          </div>

          <h1 className="card-title" style={{ marginTop: '0.65rem', fontSize: '1.35rem' }}>
            {fest.festName}
          </h1>
          <p className="card-subtitle" style={{ marginTop: '0.2rem' }}>
            {fest.hostCollege} • {fest.venue}
          </p>
          <p className="field-hint" style={{ margin: '0.35rem 0 0' }}>
            Fest: {fest.startDate} to {fest.endDate} • Apply before{' '}
            <strong>{formatIsoDateTime(fest.applicationDeadline)}</strong>
          </p>

          <div className="alert alert-info" style={{ marginTop: '0.85rem', marginBottom: 0 }}>
            <strong>Note:</strong> Submitting interest is not a selection — your coordinator
            selects the final team after reviewing all applications.
          </div>
        </header>

        {receipt ? (
          <section className="card" aria-live="polite">
            <span className="badge badge-success">✓ Interest Submitted</span>
            <h2 className="card-title" style={{ marginTop: '0.65rem' }}>
              Thank you, {receipt.applicantName}
            </h2>
            <p className="card-subtitle">{receipt.notice}</p>
            <div className="preview-box" style={{ marginTop: '0.9rem' }}>
              <div>
                <strong>Reference:</strong> {receipt.applicationId}
              </div>
              <div style={{ marginTop: '0.35rem' }}>
                <strong>Events chosen:</strong> {receipt.selectedEventNames.join(', ')}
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

            {/* Step 1: Event choices first */}
            <section className="card">
              <div className="card-header" style={{ marginBottom: '0.65rem' }}>
                <div>
                  <h2 className="card-title">1. Choose events</h2>
                  <p className="card-subtitle">
                    Pick one or more events; experience is self-reported and beginners are welcome.
                  </p>
                </div>
                <span className="badge badge-info">{selectedCount} chosen</span>
              </div>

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
                        borderColor: sel.selected ? 'var(--accent)' : 'var(--border-light)',
                        background: sel.selected ? '#ffffff' : 'var(--bg-subtle)',
                      }}
                    >
                      <label
                        className="check-row"
                        style={{ justifyContent: 'space-between', alignItems: 'center', padding: 0 }}
                      >
                        <span
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.6rem',
                            flex: '1 1 190px',
                            minWidth: 0,
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={sel.selected}
                            onChange={() => toggleEvent(ev.id)}
                          />
                          <EventIcon eventName={ev.name} />
                          <strong style={{ fontSize: '1rem', overflowWrap: 'anywhere' }}>
                            {ev.name}
                          </strong>
                        </span>
                        <span className="badge badge-neutral">
                          {ev.format === 'TEAM' ? 'Team' : 'Individual'}
                          {ev.participantLimit !== null
                            ? ` • Limit ${ev.participantLimit}`
                            : ' • Limit TBA'}
                        </span>
                      </label>

                      <div className="field-hint" style={{ marginTop: '0.45rem' }}>
                        {ev.timingUnclear
                          ? 'Timing to be confirmed'
                          : formatEventTimeRange(ev.startTime, ev.endTime)}{' '}
                        • {ev.venue || 'TBA'}
                      </div>

                      {(ev.rules || ev.eligibility) && (
                        <details className="details-box" style={{ marginTop: '0.55rem' }}>
                          <summary className="details-summary">Rules &amp; eligibility</summary>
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

                      {sel.selected && (
                        <div
                          style={{
                            marginTop: '0.8rem',
                            paddingTop: '0.75rem',
                            borderTop: '1px solid var(--border-light)',
                          }}
                        >
                          <div className="field" style={{ marginBottom: '0.55rem' }}>
                            <span className="field-label">
                              Self-reported experience ({ev.name})
                            </span>
                            <div className="row" style={{ gap: '1rem' }}>
                              <label className="check-row" style={{ padding: 0 }}>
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
                              <label className="check-row" style={{ padding: 0 }}>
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
                                placeholder="Share your interest or skills you want to build..."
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

            {/* Step 2: Student details */}
            <section className="card">
              <h2 className="card-title" style={{ marginBottom: '0.2rem' }}>
                2. Your details
              </h2>
              <p className="card-subtitle" style={{ marginBottom: '0.85rem' }}>
                Used only by your faculty coordinator for selection and the permission letter.
              </p>

              <div className="field">
                <label htmlFor="student-full-name" className="field-label">
                  Full Name
                </label>
                <input
                  id="student-full-name"
                  className={`input ${fieldErrors.fullName ? 'input-error' : ''}`}
                  value={fullName}
                  onChange={(e) => {
                    clearFieldError('fullName');
                    setFullName(e.target.value);
                  }}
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
                    onChange={(e) => {
                      clearFieldError('classAndSection');
                      setClassAndSection(e.target.value);
                    }}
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
                    onChange={(e) => {
                      clearFieldError('registerNumber');
                      setRegisterNumber(e.target.value);
                    }}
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
                    onChange={(e) => {
                      clearFieldError('phoneNumber');
                      setPhoneCountryCode(e.target.value);
                    }}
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
                    onChange={(e) => {
                      clearFieldError('phoneNumber');
                      setPhoneNumber(e.target.value);
                    }}
                    placeholder="e.g. 9876543210"
                  />
                </div>
                {fieldErrors.phoneNumber && (
                  <span className="field-error">{fieldErrors.phoneNumber}</span>
                )}
              </div>

              <div className="field">
                <label htmlFor="student-email" className="field-label">
                  College or Personal Email
                </label>
                <input
                  id="student-email"
                  type="email"
                  className={`input ${fieldErrors.email ? 'input-error' : ''}`}
                  value={email}
                  onChange={(e) => {
                    clearFieldError('email');
                    setEmail(e.target.value);
                  }}
                  placeholder="student@college.edu"
                />
                {fieldErrors.email && <span className="field-error">{fieldErrors.email}</span>}
              </div>

              <label className="check-row">
                <input
                  type="checkbox"
                  checked={whatsappOptIn}
                  onChange={(e) => setWhatsappOptIn(e.target.checked)}
                />
                <span>
                  <strong>Optional WhatsApp Opt-In:</strong> If selected, my coordinator may message
                  me a private WhatsApp group invite link.
                </span>
              </label>

              <p className="field-hint" style={{ margin: '0.5rem 0 0.9rem' }}>
                Privacy: Your contact details are never shared publicly on this form.
              </p>

              <button
                type="submit"
                className="btn btn-primary"
                style={{ width: '100%' }}
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Submitting Interest...' : 'Submit Student Interest'}
              </button>
            </section>
          </form>
        )}
      </div>
    </main>
  );
}
