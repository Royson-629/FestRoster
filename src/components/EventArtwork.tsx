interface EventArtworkProps {
  eventName: string;
  size?: 'sm' | 'md' | 'lg';
}

type CategoryTheme = 'indigo' | 'terracotta' | 'olive' | 'pine';

function resolveCategoryTheme(name: string): { theme: CategoryTheme; label: string } {
  const lower = name.toLowerCase();
  if (/\b(quiz|trivia|iq|test)\b/.test(lower)) {
    return { theme: 'terracotta', label: 'Quiz' };
  }
  if (/(code|debug|hack|dev|web|app|tech|program|sprint|cyber|\bai\b)/.test(lower)) {
    return { theme: 'indigo', label: 'Tech' };
  }
  if (/(design|ui|ux|pixel|art|mic|debate|speak|pitch|talk|vocal|music|stage)/.test(lower)) {
    return { theme: 'olive', label: 'Creative' };
  }
  return { theme: 'pine', label: 'Contest' };
}

export function EventArtwork({ eventName, size = 'md' }: EventArtworkProps) {
  const { theme } = resolveCategoryTheme(eventName);

  return (
    <span className={`event-thumb event-thumb-${theme} event-thumb-${size}`} aria-hidden="true">
      {theme === 'indigo' && (
        <svg viewBox="0 0 40 40" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
          <rect x="6" y="8" width="28" height="24" rx="5" opacity="0.28" fill="currentColor" stroke="none" />
          <polyline points="24 14 30 20 24 26" />
          <polyline points="16 14 10 20 16 26" />
          <line x1="21.5" y1="13" x2="18.5" y2="27" />
        </svg>
      )}
      {theme === 'terracotta' && (
        <svg viewBox="0 0 40 40" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="20" cy="20" r="13" opacity="0.24" fill="currentColor" stroke="none" />
          <path d="M15.8 16.2a4.4 4.4 0 0 1 8.4 1.3c0 2.7-4.2 3.3-4.2 5.7" />
          <circle cx="20" cy="27.5" r="1.2" fill="currentColor" stroke="none" />
        </svg>
      )}
      {theme === 'olive' && (
        <svg viewBox="0 0 40 40" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
          <rect x="7" y="7" width="26" height="26" rx="7" opacity="0.24" fill="currentColor" stroke="none" />
          <rect x="11" y="11" width="18" height="18" rx="4" />
          <circle cx="17" cy="17" r="2" fill="currentColor" stroke="none" />
          <path d="M12 25l5-4.5 3.5 3 3.5-4 4 5.5" />
        </svg>
      )}
      {theme === 'pine' && (
        <svg viewBox="0 0 40 40" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
          <polygon points="20,6 33,14 33,26 20,34 7,26 7,14" opacity="0.24" fill="currentColor" stroke="none" />
          <rect x="11" y="21" width="4" height="8" rx="1" fill="currentColor" stroke="none" />
          <rect x="18" y="15" width="4" height="14" rx="1" fill="currentColor" stroke="none" />
          <rect x="25" y="11" width="4" height="18" rx="1" fill="currentColor" stroke="none" />
        </svg>
      )}
    </span>
  );
}
