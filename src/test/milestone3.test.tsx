import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AppRoutes } from '../App';
import { MockFestApiClient } from '../api/mockClient';
import { ApiClientProvider } from '../context/ApiClientContext';

function renderAt(route: string, client = new MockFestApiClient()) {
  return render(
    <ApiClientProvider client={client} env={{ useMocks: true, apiBaseUrl: 'http://localhost:8080' }}>
      <MemoryRouter initialEntries={[route]}>
        <AppRoutes />
      </MemoryRouter>
    </ApiClientProvider>,
  );
}

describe('Milestone 3: Private Teacher Dashboard and Final Roster', () => {
  it('shows event counts vs limits, searchable dropdown, beginner motivation, and enforces limits', async () => {
    const user = userEvent.setup();
    renderAt('/');

    await screen.findByRole('button', { name: /3\. Teacher Roster/i });
    await user.click(screen.getByRole('button', { name: /3\. Teacher Roster/i }));

    // CodeSprint has 2/2 selected in demo seed, PixelCraft has 1/2
    expect(screen.getByTestId('count-evt-coding-sprint')).toHaveTextContent('Selected: 2 / 2');
    expect(screen.getByTestId('count-evt-ui-design')).toHaveTextContent('Selected: 1 / 2');

    const codeSprintSection = screen.getByRole('region', { name: /Roster for CodeSprint Debugging/i });
    await user.click(
      within(codeSprintSection).getByRole('button', { name: /Select Applicant for CodeSprint Debugging/i }),
    );

    // Beginner Sneha Iyer is listed and not auto-rejected; button shows Limit Reached (2/2)
    expect(within(codeSprintSection).getByText(/Sneha Iyer/i)).toBeInTheDocument();
    expect(
      within(codeSprintSection).getByText(/Practiced 100\+ debugging problems/i),
    ).toBeInTheDocument();
    expect(
      within(codeSprintSection).getByRole('button', { name: /Limit Reached/i }),
    ).toBeDisabled();

    // Search by register number or class inside the dropdown
    const dropdown = within(codeSprintSection).getByTestId('applicant-dropdown-evt-coding-sprint');
    const searchInput = within(codeSprintSection).getByLabelText(/Search Applicants/i);
    await user.type(searchInput, '26BCA0018');
    expect(within(dropdown).getByText(/Sneha Iyer/i)).toBeInTheDocument();
    expect(within(dropdown).queryByText(/Aarav Menon/i)).not.toBeInTheDocument();

    // Clear search and test experience filter
    await user.clear(searchInput);
    await user.selectOptions(
      within(codeSprintSection).getByLabelText(/Optional Experience Filter/i),
      'EXPERIENCED',
    );
    expect(within(dropdown).getByText(/Aarav Menon/i)).toBeInTheDocument();
    expect(within(dropdown).queryByText(/Sneha Iyer/i)).not.toBeInTheDocument();
  });

  it('flags overlapping event times when same student is selected for clashing events and allows finalizing', async () => {
    const user = userEvent.setup();
    const client = new MockFestApiClient();
    renderAt('/', client);

    await screen.findByRole('button', { name: /3\. Teacher Roster/i });
    await user.click(screen.getByRole('button', { name: /3\. Teacher Roster/i }));

    // PixelCraft (10:30-12:30) clashes with CodeSprint (9:30-11:30). Aarav is already in CodeSprint.
    const uiSection = screen.getByRole('region', { name: /Roster for PixelCraft UI\/UX Challenge/i });
    await user.click(
      within(uiSection).getByRole('button', { name: /Select Applicant for PixelCraft/i }),
    );

    // Select Aarav Menon (beginner for UI/UX, experienced in CodeSprint)
    const selectButtons = within(uiSection).getAllByRole('button', { name: /^Select$/i });
    await user.click(selectButtons[0]);

    const clashBox = await screen.findByTestId('clash-warnings');
    expect(clashBox).toHaveTextContent(/Aarav Menon \(Demo\)/i);
    expect(clashBox).toHaveTextContent(/overlap/i);

    await user.click(screen.getByRole('button', { name: /Finalize Roster/i }));

    await waitFor(() => {
      expect(screen.getByText(/Roster finalized and locked/i)).toBeInTheDocument();
    });
  });

  it('prevents duplicate selection for the same student in the same event', async () => {
    const client = new MockFestApiClient();
    await expect(
      client.saveRoster('fest-techspark-2026', {
        assignments: [
          { eventId: 'evt-ui-design', applicationId: 'app-demo-03', assignedAt: '2026-12-15T13:00:00+05:30' },
          { eventId: 'evt-ui-design', applicationId: 'app-demo-03', assignedAt: '2026-12-15T13:01:00+05:30' },
        ],
      }),
    ).rejects.toThrow(/already selected/i);
  });

  it('renders unclear timing warning when a student has an event with unclear time', async () => {
    const client = new MockFestApiClient();
    const fest = await client.getFest('fest-techspark-2026');
    const updatedEvents = fest.events.map((e) =>
      e.id === 'evt-data-jam' ? { ...e, confirmed: true } : e,
    );
    await client.saveEvents(fest.id, { events: updatedEvents });
    const saved = await client.saveRoster(fest.id, {
      assignments: [
        { eventId: 'evt-coding-sprint', applicationId: 'app-demo-04', assignedAt: '2026-12-15T13:00:00+05:30' },
        { eventId: 'evt-data-jam', applicationId: 'app-demo-04', assignedAt: '2026-12-15T13:01:00+05:30' },
      ],
    });

    expect(saved.clashWarnings.length).toBe(1);
    expect(saved.clashWarnings[0].reason).toMatch(/Timing is unclear/i);
  });

  it('renders clean final roster page grouped by event', async () => {
    renderAt('/fests/fest-techspark-2026/roster');

    expect(
      await screen.findByRole('heading', { name: /TechSpark 2026 Inter-Collegiate Fest — Team Roster/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'CodeSprint Debugging' })).toBeInTheDocument();
    expect(screen.getByText('24BCA0104')).toBeInTheDocument();
    expect(screen.getByText('25BCA0219')).toBeInTheDocument();
  });
});
