import { Link } from 'react-router-dom';
import type { TeacherSession } from '../types/api';

interface TeacherTopBarProps {
  teacher: TeacherSession | null;
  useMocks: boolean;
}

export function TeacherTopBar({ teacher, useMocks }: TeacherTopBarProps) {
  return (
    <header className="topbar no-print">
      <div className="topbar-inner">
        <Link to="/" className="brand">
          <span className="brand-mark" aria-hidden="true">
            FR
          </span>
          <span>
            <span className="brand-title">FestRoster</span>
            <span className="brand-subtitle">Visiting College Fest Coordinator</span>
          </span>
        </Link>

        <div className="topbar-meta">
          <span className={useMocks ? 'badge badge-warning' : 'badge badge-info'}>
            {useMocks ? 'Demo Mode (Simulated Data)' : 'API Mode (Spring Boot)'}
          </span>
          {teacher && (
            <span className="badge badge-neutral" title={teacher.email}>
              {teacher.name}
              {teacher.isMockSession ? ' • Mock Session' : ''}
            </span>
          )}
        </div>
      </div>
    </header>
  );
}
