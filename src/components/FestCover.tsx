import { formatIsoDateOnly } from '../utils/datetime';

interface FestCoverProps {
  festName: string;
  hostCollege: string;
  venue: string;
  startDate: string;
  endDate: string;
  statusLabel: string;
  isUrgentStatus?: boolean;
  deadlineText?: string | null;
}

function extractEditionCode(festName: string, startDate: string): string {
  const yearMatch = festName.match(/20(\d{2})/) ?? startDate.match(/20(\d{2})/);
  if (yearMatch) {
    return `'${yearMatch[1]}`;
  }
  return 'FEST';
}

export function FestCover({
  festName,
  hostCollege,
  venue,
  startDate,
  endDate,
  statusLabel,
  isUrgentStatus = false,
  deadlineText,
}: FestCoverProps) {
  const edition = extractEditionCode(festName, startDate);
  const dateRange =
    startDate && endDate
      ? `${formatIsoDateOnly(startDate)} – ${formatIsoDateOnly(endDate)}`
      : startDate || 'Dates TBA';

  return (
    <div className="fest-cover" role="region" aria-label={`${festName} cover`}>
      {/* Stage-light & ticket-stub geometric SVG artwork */}
      <svg
        className="fest-cover-art"
        viewBox="0 0 220 176"
        preserveAspectRatio="xMaxYMid slice"
        aria-hidden="true"
      >
        {/* Subtle stage-light beams */}
        <polygon points="90,0 220,0 220,176 20,176" fill="rgba(228, 237, 230, 0.08)" />
        <polygon points="140,0 220,0 220,120 85,120" fill="rgba(196, 162, 89, 0.14)" />
        {/* Architectural arch */}
        <circle cx="162" cy="88" r="56" fill="none" stroke="rgba(244, 228, 188, 0.24)" strokeWidth="1.5" />
        <circle cx="162" cy="88" r="34" fill="rgba(196, 162, 89, 0.16)" />
        {/* Perforated ticket stub divider */}
        <line
          x1="136"
          y1="14"
          x2="136"
          y2="162"
          stroke="rgba(245, 242, 234, 0.22)"
          strokeWidth="1.5"
          strokeDasharray="4 5"
        />
      </svg>

      {/* Cropped ticket-stub notches */}
      <span className="cover-notch cover-notch-top" aria-hidden="true" />
      <span className="cover-notch cover-notch-bottom" aria-hidden="true" />

      <div className="fest-cover-inner">
        <div className="fest-cover-main">
          <div className="row" style={{ gap: '6px', marginBottom: '6px' }}>
            <span className={`cover-status-pill ${isUrgentStatus ? 'is-urgent' : ''}`}>
              {statusLabel}
            </span>
            {deadlineText && (
              <span className="cover-meta-pill">Due {deadlineText}</span>
            )}
          </div>

          <h1 className="fest-cover-title">{festName}</h1>
          <p className="fest-cover-sub">
            {hostCollege}
            {venue ? ` • ${venue}` : ''}
          </p>
          <div className="fest-cover-date">{dateRange}</div>
        </div>

        <div className="fest-cover-stub" aria-hidden="true">
          <span className="fest-cover-edition-label">ED.</span>
          <span className="fest-cover-edition">{edition}</span>
        </div>
      </div>
    </div>
  );
}
