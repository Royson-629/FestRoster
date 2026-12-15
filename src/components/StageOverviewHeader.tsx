import { useState, type FormEvent } from 'react';
import type {
  CreateFestRequest,
  FestDetail,
  FestSummary,
  RosterState,
  TeacherSession,
} from '../types/api';
import { formatIsoDateTime } from '../utils/datetime';
import { FestCover } from './FestCover';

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
          : `${unclearCount} unclear field${unclearCount === 1 ? '' : 's'} to review`,
      ctaLabel: 'Review brochure',
      shortDockLabel: 'Review',
      targetTab: 'brochure',
    };
  }

  if (fest.status === 'DRAFT' || !fest.publicCode) {
    return {
      stageLabel: 'Stage 2 of 4 • Share student link',
      title: `${confirmedCount} confirmed event${confirmedCount === 1 ? '' : 's'} ready`,
      ctaLabel: 'Share student form',
      shortDockLabel: 'Share',
      targetTab: 'publish',
    };
  }

  const assignedCount = roster?.assignments.length ?? 0;
  if (!roster || roster.status !== 'FINALIZED') {
    if (assignedCount === 0) {
      return {
        stageLabel: 'Stage 3 of 4 • Student selection',
        title: `${fest.applicationCount} student application${fest.applicationCount === 1 ? '' : 's'} received`,
        ctaLabel: 'Select participants',
        shortDockLabel: 'Select',
        targetTab: 'roster',
      };
    }
    return {
      stageLabel: 'Stage 3 of 4 • Roster in progress',
      title: `${assignedCount} slot${assignedCount === 1 ? '' : 's'} selected across ${confirmedCount} events`,
      ctaLabel: 'Finalize roster',
      shortDockLabel: 'Finalize',
      targetTab: 'roster',
    };
  }

  return {
    stageLabel: 'Stage 4 of 4 • Roster finalized',
    title: 'Permission letter and WhatsApp invites ready',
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
  const unclearCount = activeFest.events.reduce((sum, e) => sum + e.unclearFields.length, 0);
  const clashCount = roster?.clashWarnings.length ?? 0;

  const isDeadlineApproaching = (() => {
    if (!activeFest.applicationDeadline || activeFest.status !== 'PUBLISHED') return false;
    const msLeft = new Date(activeFest.applicationDeadline).getTime() - Date.now();
    return msLeft > 0 && msLeft < 48 * 60 * 60 * 1000;
  })();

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
    <section className="stack no-print" aria-label="Active fest overview">
      {/* Compact Header: Wordmark + Current Fest Context */}
      <div className="compact-header">
        <div className="compact-header-left">
          <span className="wordmark mobile-only-meta">FestRoster</span>
          <select
            id="fest-selector"
            aria-label="Working on fest"
            className="fest-picker-compact"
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
            className="btn btn-sm"
            onClick={() => setShowCreateForm((prev) => !prev)}
          >
            {showCreateForm ? 'Cancel' : '+ New fest'}
          </button>
        </div>

        <div className="header-actions mobile-only-meta">
          <span className="badge badge-neutral">{useMocks ? 'Demo Mode' : 'Live API'}</span>
          {teacher && (
            <span className="avatar-chip" title={teacher.email}>
              <span className="avatar-dot" aria-hidden="true">
                {initials}
              </span>
              <span>{teacher.name}</span>
            </span>
          )}
        </div>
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

      {/* Standout Fest Cover */}
      <FestCover
        festName={activeFest.name}
        hostCollege={activeFest.hostCollege}
        venue={activeFest.venue}
        startDate={activeFest.startDate}
        endDate={activeFest.endDate}
        statusLabel={activeFest.status}
        isUrgentStatus={isDeadlineApproaching}
        deadlineText={
          activeFest.applicationDeadline
            ? formatIsoDateTime(activeFest.applicationDeadline)
            : null
        }
      />

      {/* Next Action Directly Below Cover */}
      <div className="next-action-bar">
        <div className="next-action-copy">
          <div className="next-action-stage">{nextAction.stageLabel}</div>
          <p className="next-action-text">{nextAction.title}</p>
        </div>

        <div className="row">
          {unclearCount > 0 && (
            <span className="badge badge-warning">{unclearCount} unclear</span>
          )}
          {clashCount > 0 && (
            <span className="badge badge-danger">{clashCount} clash</span>
          )}
          <button
            type="button"
            className={activeTab !== nextAction.targetTab ? 'btn btn-primary' : 'btn'}
            onClick={() => onSelectTab(nextAction.targetTab)}
          >
            {nextAction.ctaLabel}
          </button>
        </div>
      </div>

      {/* Stage Switcher Pills */}
      <nav className="pill-row" aria-label="Fest workflow stages">
        {pills.map((pill) => (
          <button
            key={pill.id}
            type="button"
            className={`nav-pill ${activeTab === pill.id ? 'active' : ''}`}
            aria-current={activeTab === pill.id ? 'step' : undefined}
            onClick={() => onSelectTab(pill.id)}
          >
            {pill.label}
          </button>
        ))}
      </nav>
    </section>
  );
}
