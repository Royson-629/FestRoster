import type { WorkspaceTab } from './StageOverviewHeader';

interface MobileTeacherDockProps {
  activeTab: WorkspaceTab;
  centerLabel: string;
  centerTargetTab: WorkspaceTab;
  hideCenterAction?: boolean;
  onSelectTab: (tab: WorkspaceTab) => void;
}

export function MobileTeacherDock({
  activeTab,
  centerLabel,
  centerTargetTab,
  hideCenterAction = false,
  onSelectTab,
}: MobileTeacherDockProps) {
  return (
    <div className="mobile-dock-wrap no-print">
      <nav className="mobile-dock" aria-label="Teacher mobile navigation">
        <button
          type="button"
          className={`dock-tab ${activeTab === 'brochure' ? 'active' : ''}`}
          aria-current={activeTab === 'brochure' ? 'page' : undefined}
          onClick={() => onSelectTab('brochure')}
        >
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 10.5 12 3l9 7.5" />
            <path d="M5 9.5V20h14V9.5" />
          </svg>
          <span>Overview</span>
        </button>

        <button
          type="button"
          className={`dock-tab ${activeTab === 'publish' ? 'active' : ''}`}
          aria-current={activeTab === 'publish' ? 'page' : undefined}
          onClick={() => onSelectTab('publish')}
        >
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="4" y="4" width="16" height="16" rx="3" />
            <path d="M8 9h8M8 13h5" />
          </svg>
          <span>Applications</span>
        </button>

        <div className="dock-center-slot">
          {!hideCenterAction && (
            <>
              <button
                type="button"
                className="dock-center-btn"
                aria-label={centerLabel}
                onClick={() => onSelectTab(centerTargetTab)}
              >
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 12h14" />
                  <path d="m13 6 6 6-6 6" />
                </svg>
              </button>
              <span className="dock-center-label">{centerLabel}</span>
            </>
          )}
        </div>

        <button
          type="button"
          className={`dock-tab ${activeTab === 'roster' ? 'active' : ''}`}
          aria-current={activeTab === 'roster' ? 'page' : undefined}
          onClick={() => onSelectTab('roster')}
        >
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="9" cy="8" r="3" />
            <path d="M3.5 19a5.5 5.5 0 0 1 11 0" />
            <circle cx="17" cy="9" r="2.2" />
            <path d="M16.5 14a4.2 4.2 0 0 1 4 4.5" />
          </svg>
          <span>Roster</span>
        </button>

        <button
          type="button"
          className={`dock-tab ${activeTab === 'communications' ? 'active' : ''}`}
          aria-current={activeTab === 'communications' ? 'page' : undefined}
          onClick={() => onSelectTab('communications')}
        >
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M7 3h7l5 5v13H7z" />
            <path d="M14 3v5h5" />
            <path d="M10 13h6M10 17h4" />
          </svg>
          <span>Letter</span>
        </button>
      </nav>
    </div>
  );
}
