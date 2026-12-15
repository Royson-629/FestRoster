import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App';
import { HttpFestApiClient } from '../api/httpClient';
import { MockFestApiClient } from '../api/mockClient';
import { ApiClientProvider } from '../context/ApiClientContext';
import { ApiClientError } from '../types/api';

describe('Milestone 5: End-to-End Workflow & API Contract Verification', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('completes the full demo workflow from fest creation and brochure review to letter and WhatsApp drafts', async () => {
    const user = userEvent.setup();
    const client = new MockFestApiClient();

    const { unmount } = render(
      <ApiClientProvider client={client} env={{ useMocks: true, apiBaseUrl: 'http://localhost:8080' }}>
        <MemoryRouter initialEntries={['/']}>
          <AppRoutes />
        </MemoryRouter>
      </ApiClientProvider>,
    );

    // 1. Create a new fest and load sample brochure
    await screen.findByRole('button', { name: /\+ New Fest/i });
    await user.click(screen.getByRole('button', { name: /\+ New Fest/i }));
    await user.type(screen.getByLabelText(/Fest Name/i), 'AuraTech 2026');
    await user.type(screen.getByLabelText(/Host College/i), 'Aura Science College');
    await user.type(screen.getByLabelText(/Venue \/ City/i), 'Bengaluru');
    await user.click(screen.getByRole('button', { name: /Create Fest Draft/i }));

    await screen.findByRole('button', { name: /Load Sample Brochure/i });
    await user.click(screen.getByRole('button', { name: /Load Sample Brochure/i }));
    await screen.findByDisplayValue('CodeSprint Debugging');

    // Confirm all extracted events
    await user.click(screen.getByRole('button', { name: /Confirm & Save All Events/i }));
    await screen.findByText(/Confirmed event list saved/i);

    // 2. Publish student link
    await user.click(screen.getByRole('button', { name: /2\. Publish Student Link/i }));
    await user.click(screen.getByRole('button', { name: /Publish Interest Form/i }));
    await screen.findByText(/Student interest form published with code/i);

    const shareInput = screen.getByLabelText(/Student Form URL/i) as HTMLInputElement;
    const publicCode = shareInput.value.split('/apply/')[1];
    expect(publicCode).toBeTruthy();

    // 3. Submit two fictional student applications on the public route
    unmount();
    const applyRender = render(
      <ApiClientProvider client={client} env={{ useMocks: true, apiBaseUrl: 'http://localhost:8080' }}>
        <MemoryRouter initialEntries={[`/apply/${publicCode}`]}>
          <AppRoutes />
        </MemoryRouter>
      </ApiClientProvider>,
    );

    await screen.findByRole('heading', { name: /AuraTech 2026/i });
    await user.type(screen.getByLabelText(/Full Name/i), 'Vikram Das (Demo)');
    await user.type(screen.getByLabelText(/Class & Section/i), 'III BCA A');
    await user.type(screen.getByLabelText(/Register Number/i), '24BCA0901');
    await user.type(screen.getByLabelText(/Phone Number/i), '9000088881');
    await user.type(screen.getByLabelText(/College or Personal Email/i), 'vikram.demo@example.invalid');
    await user.click(screen.getByLabelText(/CodeSprint Debugging/i));
    await user.type(
      screen.getByLabelText(/Why do you want to join CodeSprint Debugging/i),
      'Eager to test debugging skills.',
    );
    await user.click(screen.getByLabelText(/Optional WhatsApp Opt-In/i));
    await user.click(screen.getByRole('button', { name: /Submit Student Interest/i }));
    await screen.findByText(/Thank you, Vikram Das \(Demo\)/i);

    applyRender.unmount();

    // 4. Return to teacher dashboard, select Vikram in roster, finalize, and inspect letter + WhatsApp
    render(
      <ApiClientProvider client={client} env={{ useMocks: true, apiBaseUrl: 'http://localhost:8080' }}>
        <MemoryRouter initialEntries={['/']}>
          <AppRoutes />
        </MemoryRouter>
      </ApiClientProvider>,
    );

    await screen.findByRole('button', { name: /3\. Teacher Roster/i });
    await user.click(screen.getByRole('button', { name: /3\. Teacher Roster/i }));

    const codeSprintSection = screen.getByRole('region', { name: /Roster for CodeSprint Debugging/i });
    await user.click(
      within(codeSprintSection).getByRole('button', { name: /Select Applicant for CodeSprint Debugging/i }),
    );
    const dropdown = within(codeSprintSection).getByTestId('applicant-dropdown-evt-coding-sprint');
    await user.click(within(dropdown).getByRole('button', { name: /^Select$/i }));

    await user.click(screen.getByRole('button', { name: /Finalize Roster/i }));
    await screen.findByText(/Roster finalized and locked/i);

    await user.click(screen.getByRole('button', { name: /4\. Letter & WhatsApp/i }));
    const letter = await screen.findByTestId('permission-letter-preview');
    expect(within(letter).getByText('Vikram Das (Demo)')).toBeInTheDocument();
    expect(within(letter).queryByText(/9000088881/)).not.toBeInTheDocument();

    const waSection = screen.getByRole('region', { name: /Private WhatsApp Group Invite Drafts/i });
    expect(within(waSection).getByText(/Hello Vikram Das \(Demo\)/i)).toBeInTheDocument();
  }, 15000);

  it('HttpFestApiClient calls expected endpoints, sends multipart brochure, handles PDF blob, and parses ApiClientError', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const http = new HttpFestApiClient('http://localhost:8080/');

    // 1. GET /api/auth/me
    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ teacherId: 't1', name: 'Meera', email: 'm@c.edu', department: 'CS', institution: 'X', role: 'TEACHER', isMockSession: false }), { status: 200 }),
    );
    const me = await http.getCurrentTeacher();
    expect(me.teacherId).toBe('t1');
    expect(fetchMock).toHaveBeenLastCalledWith(
      'http://localhost:8080/api/auth/me',
      expect.objectContaining({ credentials: 'include' }),
    );

    // 2. POST /api/fests/{festId}/brochure multipart field "file"
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          jobId: 'job-1',
          festId: 'f1',
          status: 'PROCESSING',
          brochure: { fileName: 'b.pdf', contentType: 'application/pdf', fileSizeBytes: 10, uploadedAt: '2026-12-15T10:00:00+05:30' },
        }),
        { status: 202 },
      ),
    );
    const file = new File(['pdf'], 'b.pdf', { type: 'application/pdf' });
    await http.uploadBrochure('f1', file);
    const [, uploadInit] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(uploadInit.method).toBe('POST');
    expect(uploadInit.body).toBeInstanceOf(FormData);
    expect((uploadInit.body as FormData).get('file')).toBe(file);

    // 3. GET /api/fests/{festId}/permission-letter returns Blob
    fetchMock.mockResolvedValueOnce(
      new Response(new Blob(['%PDF'], { type: 'application/pdf' }), {
        status: 200,
        headers: { 'Content-Type': 'application/pdf' },
      }),
    );
    const blob = await http.downloadPermissionLetterPdf('f1');
    expect(blob).toBeInstanceOf(Blob);

    // 4. Error shape parsing
    fetchMock.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          status: 409,
          code: 'DUPLICATE_APPLICATION',
          message: 'Already applied',
          timestamp: '2026-12-15T10:00:00+05:30',
        }),
        { status: 409 },
      ),
    );
    await expect(http.getPublicFest('BAD')).rejects.toBeInstanceOf(ApiClientError);
  });

  it('keeps fetch calls out of UI components and avoids localStorage for student data or credentials', () => {
    const modules = import.meta.glob('/src/**/*.{ts,tsx}', {
      query: '?raw',
      import: 'default',
      eager: true,
    }) as Record<string, string>;

    const entries = Object.entries(modules);
    expect(entries.length).toBeGreaterThan(5);

    for (const [filePath, content] of entries) {
      if (filePath.includes('/src/test/')) continue;
      expect(content).not.toMatch(/\blocalStorage\b/);
      if (filePath.includes('/src/components/') || filePath.includes('/src/pages/')) {
        expect(content).not.toMatch(/\bfetch\s*\(/);
      }
    }
  });
});
