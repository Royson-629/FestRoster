import { useState, type FormEvent } from 'react';
import type {
  CreateFestRequest,
  FestDetail,
  FestSummary,
  RosterState,
  TeacherSession,
} from '../types/api';
import { formatIsoDateTime } from '../utils/datetime';

export type WorkspaceTab = 'brochure' | 'publish' | 'roster' | 'communications';

interface StageOverviewHeaderProps {
  teacher: TeacherSession | null;
  useMocks: boolean;
  fests: FestSummary[];
  selectedFestId: string;
  activeFest: FestDetail;
  roster: RosterState | null;
  activeTab: WorkspaceTab;
  onSelectFest: (festId: string) => void;
  onCreateFest: (req: CreateFestRequest) => Promise<void>;
  onSelectTab: (tab: WorkspaceTab) => void;
}

export interface NextActionInfo {
  stageLabel: string;
  title: string;
  description: string;
  ctaLabel: string;
  shortDockLabel: string;
  targetTab: WorkspaceTab;
}

export function deriveNextAction(fest: FestDetail, roster: RosterState | null): NextActionInfo {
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
      shortDockLabel: 'Review',
      targetTab: 'brochure',
    };
  }

  if (fest.status === 'DRAFT' || !fest.publicCode) {
    return {
      stageLabel: 'Stage 2 of 4 • Ready to share',
      title: 'Publish the student interest link',
      description: `${confirmedCount} confirmed event${confirmedCount === 1 ? '' : 's'} ready.`,
      ctaLabel: 'Share student form',
      shortDockLabel: 'Share',
      targetTab: 'publish',
    };
  }

  const assignedCount = roster?.assignments.length ?? 0;
  if (!roster || roster.status !== 'FINALIZED') {
    if (assignedCount === 0) {
      return {
        stageLabel: 'Stage 3 of 4 • Collecting interest',
        title: 'Select participants per event',
        description: `${fest.applicationCount} application${fest.applicationCount === 1 ? '' : 's'} received.`,
        ctaLabel: 'Select participants',
        shortDockLabel: 'Select',
        targetTab: 'roster',
      };
    }
    return {
      stageLabel: 'Stage 3 of 4 • Roster in progress',
      title: 'Review and finalize your roster',
      description: `${assignedCount} slot${assignedCount === 1 ? '' : 's'} filled across ${confirmedCount} events.`,
      ctaLabel: 'Finalize roster',
      shortDockLabel: 'Finalize',
      targetTab: 'roster',
    };
  }

  return {
    stageLabel: 'Stage 4 of 4 • Roster finalized',
    title: 'Permission letter and WhatsApp invites ready',
    description: 'Print or download the permission letter and prepare opted-in WhatsApp drafts.',
    ctaLabel: 'Preview permission letter',
    shortDockLabel: 'Letter',
    targetTab: 'communications',
  };
}

export function StageOverviewHeader({
  teacher,
  useMocks,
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

  const initials = teacher?.name
    ? teacher.name
        .replace(/^Prof\.\s*/i, '')
        .split(/\s+/)
        .slice(0, 2)
        .map((s) => s[0])
        .join('')
        .toUpperCase()
    : 'TR';

  const pills: { id: WorkspaceTab; label: string }[] = [
    { id: 'brochure', label: 'Brochure' },
    { id: 'publish', label: 'Share link' },
    { id: 'roster', label: `Students (${activeFest.applicationCount})` },
    { id: 'communications', label: 'Letter & WA' },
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
    <section className="teacher-hero no-print" aria-label="Active fest overview">
      <div className="hero-top-row">
        <span className="hero-eyebrow">
          <span>FestRoster</span>
          <span className={useMocks ? 'badge badge-warning' : 'badge badge-info'}>
            {useMocks ? '• Demo Mode' : '• Live API'}
          </span>
        </span>

        {teacher && (
          <span className="hero-avatar-pill glass-surface" title={teacher.email}>
            <span className="hero-avatar-dot" aria-hidden="true">
              {initials}
            </span>
            <span>{teacher.name}</span>
          </span>
        )}
      </div>

      <div>
        <h1 className="hero-fest-title">{activeFest.name}</h1>
        <p className="hero-status-line">
          {activeFest.status}
          {activeFest.applicationDeadline
            ? ` • Due ${formatIsoDateTime(activeFest.applicationDeadline)}`
            : ''}
          {` • ${confirmedCount} of ${activeFest.events.length} events • ${activeFest.applicationCount} apps`}
        </p>
      </div>

      <div className="fest-switcher-row">
        <select
          id="fest-selector"
          aria-label="Working on fest"
          className="fest-switcher-select glass-surface"
          value={selectedFestId}
          onChange={(e) => onSelectFest(e.target.value)}
        >
          {fests.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name} ({f.status})
            </option>
          ))}
        </select>

        <button
          type="button"
          className="glass-pill glass-surface"
          onClick={() => setShowCreateForm((prev) => !prev)}
        >
          {showCreateForm ? 'Cancel' : '+ New fest'}
        </button>

        {unclearCount > 0 && (
          <span className="badge badge-warning">! {unclearCount} unclear</span>
        )}
        {clashCount > 0 && (
          <span className="badge badge-danger">! {clashCount} clash</span>
        )}
      </div>

      {showCreateForm && (
        <form onSubmit={handleSubmit} className="card">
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

      <nav className="pill-row" aria-label="Fest workflow stages">
        {pills.map((pill) => (
          <button
            key={pill.id}
            type="button"
            className={`glass-pill glass-surface ${activeTab === pill.id ? 'active' : ''}`}
            aria-current={activeTab === pill.id ? 'step' : undefined}
            onClick={() => onSelectTab(pill.id)}
          >
            {pill.label}
          </button>
        ))}
      </nav>

      <div className="desktop-next-action glass-surface">
        <div style={{ minWidth: 0 }}>
          <div className="field-hint" style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
            {nextAction.stageLabel} — {nextAction.title}
          </div>
          <div className="field-hint">{nextAction.description}</div>
        </div>
        <button
          type="button"
          className={activeTab !== nextAction.targetTab ? 'btn btn-primary' : 'btn'}
          onClick={() => onSelectTab(nextAction.targetTab)}
        >
          {nextAction.ctaLabel}
        </button>
      </div>
    </section>
  );
}
