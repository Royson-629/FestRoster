import { useState, type FormEvent } from 'react';
import type { CreateFestRequest, FestDetail, FestSummary, RosterState } from '../types/api';
import { formatIsoDateTime } from '../utils/datetime';

export type WorkspaceTab = 'brochure' | 'publish' | 'roster' | 'communications';

interface StageOverviewHeaderProps {
  fests: FestSummary[];
  selectedFestId: string;
  activeFest: FestDetail;
  roster: RosterState | null;
  activeTab: WorkspaceTab;
  onSelectFest: (festId: string) => void;
  onCreateFest: (req: CreateFestRequest) => Promise<void>;
  onSelectTab: (tab: WorkspaceTab) => void;
}

interface NextActionInfo {
  stageLabel: string;
  title: string;
  description: string;
  ctaLabel: string;
  targetTab: WorkspaceTab;
}

function deriveNextAction(fest: FestDetail, roster: RosterState | null): NextActionInfo {
  const confirmedCount = fest.events.filter((e) => e.confirmed).length;
  const unclearCount = fest.events.reduce((sum, e) => sum + e.unclearFields.length, 0);

  if (fest.events.length === 0 || confirmedCount === 0 || unclearCount > 0) {
    return {
      stageLabel: 'Stage 1 of 4 • Brochure review',
      title:
        fest.events.length === 0
          ? 'Upload a brochure or add events'
          : 'Review and confirm fest events',
      description:
        unclearCount > 0
          ? `${unclearCount} unclear field${unclearCount === 1 ? '' : 's'} flagged from the brochure.`
          : 'Confirm event timings, rules, and limits before sharing.',
      ctaLabel: 'Review brochure',
      targetTab: 'brochure',
    };
  }

  if (fest.status === 'DRAFT' || !fest.publicCode) {
    return {
      stageLabel: 'Stage 2 of 4 • Ready to share',
      title: 'Publish the student interest link',
      description: `${confirmedCount} confirmed event${confirmedCount === 1 ? '' : 's'} ready. Set a deadline and share one link.`,
      ctaLabel: 'Share student form',
      targetTab: 'publish',
    };
  }

  const assignedCount = roster?.assignments.length ?? 0;
  if (!roster || roster.status !== 'FINALIZED') {
    if (assignedCount === 0) {
      return {
        stageLabel: 'Stage 3 of 4 • Collecting interest',
        title: 'Select participants per event',
        description: `${fest.applicationCount} student application${fest.applicationCount === 1 ? '' : 's'} received.`,
        ctaLabel: 'Select participants',
        targetTab: 'roster',
      };
    }
    return {
      stageLabel: 'Stage 3 of 4 • Roster in progress',
      title: 'Review and finalize your roster',
      description: `${assignedCount} slot${assignedCount === 1 ? '' : 's'} filled across ${confirmedCount} events.`,
      ctaLabel: 'Finalize roster',
      targetTab: 'roster',
    };
  }

  return {
    stageLabel: 'Stage 4 of 4 • Roster finalized',
    title: 'Permission letter and WhatsApp invites ready',
    description: 'Print or download the permission letter and prepare opted-in WhatsApp drafts.',
    ctaLabel: 'Preview permission letter',
    targetTab: 'communications',
  };
}

export function StageOverviewHeader({
  fests,
  selectedFestId,
  activeFest,
  roster,
  activeTab,
  onSelectFest,
  onCreateFest,
  onSelectTab,
}: StageOverviewHeaderProps) {
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newFestName, setNewFestName] = useState('');
  const [newHostCollege, setNewHostCollege] = useState('');
  const [newVenue, setNewVenue] = useState('');
  const [newStartDate, setNewStartDate] = useState('2026-12-28');
  const [newEndDate, setNewEndDate] = useState('2026-12-29');

  const nextAction = deriveNextAction(activeFest, roster);
  const confirmedCount = activeFest.events.filter((e) => e.confirmed).length;
  const unclearCount = activeFest.events.reduce((sum, e) => sum + e.unclearFields.length, 0);
  const clashCount = roster?.clashWarnings.length ?? 0;

  const steps: { id: WorkspaceTab; num: string; label: string; done: boolean }[] = [
    {
      id: 'brochure',
      num: '1',
      label: 'Brochure',
      done: confirmedCount > 0 && unclearCount === 0,
    },
    {
      id: 'publish',
      num: '2',
      label: 'Share link',
      done: activeFest.status === 'PUBLISHED' || activeFest.status === 'CLOSED',
    },
    {
      id: 'roster',
      num: '3',
      label: `Students (${activeFest.applicationCount})`,
      done: roster?.status === 'FINALIZED',
    },
    {
      id: 'communications',
      num: '4',
      label: 'Letter & WA',
      done: false,
    },
  ];

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!newFestName.trim() || !newHostCollege.trim()) return;
    await onCreateFest({
      name: newFestName,
      hostCollege: newHostCollege,
      venue: newVenue,
      startDate: newStartDate,
      endDate: newEndDate,
    });
    setShowCreateForm(false);
    setNewFestName('');
    setNewHostCollege('');
    setNewVenue('');
  };

  return (
    <section className="stage-overview no-print" aria-label="Active fest overview">
      <div className="fest-bar">
        <div className="fest-select-wrap">
          <label htmlFor="fest-selector" className="field-label">
            Working on fest
          </label>
          <select
            id="fest-selector"
            className="select"
            value={selectedFestId}
            onChange={(e) => onSelectFest(e.target.value)}
          >
            {fests.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name} ({f.status})
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          className="btn"
          style={{ alignSelf: 'flex-end' }}
          onClick={() => setShowCreateForm((prev) => !prev)}
        >
          {showCreateForm ? 'Cancel' : '+ New fest'}
        </button>
      </div>

      {showCreateForm && (
        <form onSubmit={handleSubmit} className="preview-box">
          <div className="grid-2">
            <div className="field">
              <label htmlFor="new-fest-name" className="field-label">
                Fest Name
              </label>
              <input
                id="new-fest-name"
                required
                className="input"
                value={newFestName}
                onChange={(e) => setNewFestName(e.target.value)}
                placeholder="e.g., Zenith IT Fest 2026"
              />
            </div>
            <div className="field">
              <label htmlFor="new-host-college" className="field-label">
                Host College
              </label>
              <input
                id="new-host-college"
                required
                className="input"
                value={newHostCollege}
                onChange={(e) => setNewHostCollege(e.target.value)}
                placeholder="e.g., National Institute of Science"
              />
            </div>
            <div className="field">
              <label htmlFor="new-venue" className="field-label">
                Venue / City
              </label>
              <input
                id="new-venue"
                className="input"
                value={newVenue}
                onChange={(e) => setNewVenue(e.target.value)}
                placeholder="e.g., Main Campus, Kochi"
              />
            </div>
            <div className="grid-2">
              <div className="field">
                <label htmlFor="new-start-date" className="field-label">
                  Start Date
                </label>
                <input
                  id="new-start-date"
                  type="date"
                  required
                  className="input"
                  value={newStartDate}
                  onChange={(e) => setNewStartDate(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="new-end-date" className="field-label">
                  End Date
                </label>
                <input
                  id="new-end-date"
                  type="date"
                  required
                  className="input"
                  value={newEndDate}
                  onChange={(e) => setNewEndDate(e.target.value)}
                />
              </div>
            </div>
          </div>
          <button type="submit" className="btn btn-primary">
            Create Fest Draft
          </button>
        </form>
      )}

      <div className="next-action-banner">
        <div className="next-action-copy">
          <div className="next-action-eyebrow">{nextAction.stageLabel}</div>
          <p className="next-action-title">{nextAction.title}</p>
          <p className="next-action-desc">{nextAction.description}</p>
        </div>

        <button
          type="button"
          className={activeTab !== nextAction.targetTab ? 'btn btn-primary' : 'btn'}
          onClick={() => onSelectTab(nextAction.targetTab)}
        >
          {nextAction.ctaLabel}
        </button>
      </div>

      <div className="status-facts">
        <span>
          <strong>Form:</strong> {activeFest.status}
          {activeFest.applicationDeadline
            ? ` (due ${formatIsoDateTime(activeFest.applicationDeadline)})`
            : ''}
        </span>
        <span>
          <strong>Confirmed events:</strong> {confirmedCount} of {activeFest.events.length}
        </span>
        <span>
          <strong>Student applications:</strong> {activeFest.applicationCount}
        </span>
        {unclearCount > 0 && (
          <span className="badge badge-warning">! {unclearCount} unclear brochure field(s)</span>
        )}
        {clashCount > 0 && (
          <span className="badge badge-danger">! {clashCount} schedule warning(s)</span>
        )}
      </div>

      <nav className="stepper" aria-label="Fest workflow stages">
        {steps.map((step) => (
          <button
            key={step.id}
            type="button"
            className={`step-pill ${activeTab === step.id ? 'active' : ''} ${step.done ? 'done' : ''}`}
            aria-current={activeTab === step.id ? 'step' : undefined}
            onClick={() => onSelectTab(step.id)}
          >
            <span className="step-num" aria-hidden="true">
              {step.done && activeTab !== step.id ? '✓' : step.num}
            </span>
            <span className="step-label">{step.label}</span>
          </button>
        ))}
      </nav>
    </section>
  );
}
