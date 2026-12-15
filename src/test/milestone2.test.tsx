import { render, screen, waitFor } from '@testing-library/react';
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

describe('Milestone 2: Public Student Interest Form', () => {
  it('renders public form with confirmed events, self-reported notice, and no other student responses', async () => {
    renderAt('/apply/TECHSPARK26');

    expect(
      await screen.findByRole('heading', { name: /TechSpark 2026 Inter-Collegiate Fest/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/submitting interest is not a selection/i)).toBeInTheDocument();
    expect(screen.getByText(/self-reported/i)).toBeInTheDocument();

    // Confirmed events appear, unconfirmed DataPulse Analytics Jam does not
    expect(screen.getByText('CodeSprint Debugging')).toBeInTheDocument();
    expect(screen.queryByText('DataPulse Analytics Jam')).not.toBeInTheDocument();

    // Must never show other students' responses or invite links
    expect(screen.queryByText(/Aarav Menon/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/chat\.whatsapp\.com/i)).not.toBeInTheDocument();
  });

  it('validates fields and submits experienced + beginner multi-event application', async () => {
    const user = userEvent.setup();
    const client = new MockFestApiClient();
    renderAt('/apply/TECHSPARK26', client);

    await screen.findByText('CodeSprint Debugging');

    // Submit empty to verify validation errors
    await user.click(screen.getByRole('button', { name: /Submit Student Interest/i }));
    expect(await screen.findByText(/Please enter your full name/i)).toBeInTheDocument();
    expect(screen.getByText(/Select at least one event/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Full Name/i), 'Neha Sharma (Demo)');
    await user.type(screen.getByLabelText(/Class & Section/i), 'III BCA A');
    await user.type(screen.getByLabelText(/Register Number/i), '0024BCA099');
    await user.type(screen.getByLabelText(/Phone Number/i), '9000099999');
    await user.type(screen.getByLabelText(/College or Personal Email/i), 'neha.demo@example.invalid');

    // Pick 2 events: CodeSprint (Experienced) + ByteBrain (New/Beginner)
    await user.click(screen.getByLabelText(/CodeSprint Debugging/i));
    await user.click(screen.getByLabelText(/ByteBrain IT Quiz/i));

    const expRadios = screen.getAllByLabelText(/^Experienced$/i);
    await user.click(expRadios[0]);

    await user.type(
      screen.getByLabelText(/Past Competitions & Outcomes.*CodeSprint Debugging/i),
      '2nd place in College Coding Relay 2025',
    );
    await user.type(
      screen.getByLabelText(/Why do you want to join ByteBrain IT Quiz/i),
      'Excited to represent the department and build quiz speed.',
    );

    await user.click(screen.getByLabelText(/Optional WhatsApp Opt-In/i));
    await user.click(screen.getByRole('button', { name: /Submit Student Interest/i }));

    expect(await screen.findByText(/Thank you, Neha Sharma \(Demo\)/i)).toBeInTheDocument();
    expect(screen.getByText(/CodeSprint Debugging, ByteBrain IT Quiz/i)).toBeInTheDocument();

    // Verify leading zeros preserved in register number
    const apps = await client.listApplications('fest-techspark-2026');
    const created = apps.find((a) => a.email === 'neha.demo@example.invalid');
    expect(created?.registerNumber).toBe('0024BCA099');
    expect(created?.whatsappOptIn).toBe(true);
  });

  it('prevents duplicate submissions by register number or email', async () => {
    const user = userEvent.setup();
    renderAt('/apply/TECHSPARK26');

    await screen.findByText('CodeSprint Debugging');

    await user.type(screen.getByLabelText(/Full Name/i), 'Aarav Duplicate');
    await user.type(screen.getByLabelText(/Class & Section/i), 'III BCA A');
    await user.type(screen.getByLabelText(/Register Number/i), '24BCA0104'); // existing demo reg no
    await user.type(screen.getByLabelText(/Phone Number/i), '9000010099');
    await user.type(screen.getByLabelText(/College or Personal Email/i), 'unique.demo@example.invalid');

    await user.click(screen.getByLabelText(/CodeSprint Debugging/i));
    await user.type(
      screen.getByLabelText(/Why do you want to join CodeSprint Debugging/i),
      'Testing duplicate check',
    );

    await user.click(screen.getByRole('button', { name: /Submit Student Interest/i }));

    expect(
      await screen.findByText(/register number or email has already been submitted/i),
    ).toBeInTheDocument();
  });

  it('shows deadline passed state when current time is after deadline', async () => {
    const pastNowClient = new MockFestApiClient(() => new Date('2027-01-01T10:00:00+05:30'));
    renderAt('/apply/TECHSPARK26', pastNowClient);

    expect(await screen.findByText(/Applications Are Closed/i)).toBeInTheDocument();
    expect(screen.getByText(/deadline .* has passed/i)).toBeInTheDocument();
  });

  it('allows teacher to close submissions and reflects closed state on public form', async () => {
    const user = userEvent.setup();
    const client = new MockFestApiClient();
    renderAt('/', client);

    await screen.findByRole('button', { name: /Share link/i });
    await user.click(screen.getByRole('button', { name: /Share link/i }));
    await user.click(screen.getByRole('button', { name: /Close Submissions Now/i }));

    await waitFor(() => {
      expect(screen.getByText(/Submissions have been closed for this fest/i)).toBeInTheDocument();
    });

    const publicDetail = await client.getPublicFest('TECHSPARK26');
    expect(publicDetail.applicationStatus).toBe('CLOSED');
  });

  it('places event choices first and preserves typed inputs when toggling events or fixing validation errors', async () => {
    const user = userEvent.setup();
    renderAt('/apply/TECHSPARK26');

    const chooseEventsHeading = await screen.findByRole('heading', { name: /1\. Choose events/i });
    const detailsHeading = screen.getByRole('heading', { name: /2\. Your details/i });
    expect(
      chooseEventsHeading.compareDocumentPosition(detailsHeading) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    await user.click(screen.getByLabelText(/CodeSprint Debugging/i));
    const noteField = screen.getByLabelText(/Why do you want to join CodeSprint Debugging/i);
    await user.type(noteField, 'Built three CLI tools in Python');

    // Submit with missing personal details -> error shown, typed event note preserved
    await user.click(screen.getByRole('button', { name: /Submit Student Interest/i }));
    expect(await screen.findByText(/Please enter your full name/i)).toBeInTheDocument();

    // Uncheck and re-check event -> note still preserved
    const checkbox = screen.getByRole('checkbox', { name: /CodeSprint Debugging/i });
    await user.click(checkbox);
    await user.click(checkbox);
    expect(
      screen.getByLabelText(/Why do you want to join CodeSprint Debugging/i),
    ).toHaveValue('Built three CLI tools in Python');
  });
});
