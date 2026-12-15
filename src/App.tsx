import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ApiClientProvider } from './context/ApiClientContext';
import { FinalRosterPage } from './pages/FinalRosterPage';
import { PublicApplyPage } from './pages/PublicApplyPage';
import { TeacherDashboardPage } from './pages/TeacherDashboardPage';

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<TeacherDashboardPage />} />
      <Route path="/fests/:festId/roster" element={<FinalRosterPage />} />
      <Route path="/apply/:publicCode" element={<PublicApplyPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <ApiClientProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </ApiClientProvider>
  );
}
