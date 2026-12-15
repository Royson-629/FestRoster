interface EventIconProps {
  eventName: string;
}

type IconKind = 'code' | 'quiz' | 'mic' | 'trophy';

function detectIconKind(name: string): IconKind {
  const lower = name.toLowerCase();
  if (/\b(quiz|trivia|iq|test)\b/.test(lower)) {
    return 'quiz';
  }
  if (/(code|debug|hack|dev|web|app|tech|program|sprint|cyber|\bai\b)/.test(lower)) {
    return 'code';
  }
  if (/(mic|debate|speak|pitch|talk|jam|vocal|music|stage|anchor)/.test(lower)) {
    return 'mic';
  }
  return 'trophy';
}

export function EventIcon({ eventName }: EventIconProps) {
  const kind = detectIconKind(eventName);

  return (
    <span className="event-icon" aria-hidden="true">
      {kind === 'code' && (
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="16 18 22 12 16 6" />
          <polyline points="8 6 2 12 8 18" />
        </svg>
      )}
      {kind === 'quiz' && (
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="9" />
          <path d="M9.5 9.25a2.6 2.6 0 0 1 5 .75c0 1.75-2.5 2.15-2.5 3.5" />
          <circle cx="12" cy="17" r="0.6" fill="currentColor" />
        </svg>
      )}
      {kind === 'mic' && (
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="9" y="3" width="6" height="11" rx="3" />
          <path d="M5 11a7 7 0 0 0 14 0" />
          <line x1="12" y1="18" x2="12" y2="21" />
          <line x1="8" y1="21" x2="16" y2="21" />
        </svg>
      )}
      {kind === 'trophy' && (
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 4h12v5a6 6 0 0 1-12 0V4z" />
          <path d="M6 6H4a2 2 0 0 0 0 4h2" />
          <path d="M18 6h2a2 2 0 0 1 0 4h-2" />
          <line x1="12" y1="15" x2="12" y2="19" />
          <line x1="8" y1="20" x2="16" y2="20" />
        </svg>
      )}
    </span>
  );
}
