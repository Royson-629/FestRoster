import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App';
import { MockFestApiClient } from '../api/mockClient';
import { ApiClientProvider } from '../context/ApiClientContext';

function renderAt(
  route: string,
  client = new MockFestApiClient(),
  useMocks = true,
) {
  return render(
    <ApiClientProvider
      client={client}
      env={{ useMocks, apiBaseUrl: 'http://localhost:8080' }}
    >
      <MemoryRouter initialEntries={[route]}>
        <AppRoutes />
      </MemoryRouter>
    </ApiClientProvider>,
  );
}

describe('Milestone 4: Permission Letter and WhatsApp', () => {
  it('generates print-ready permission letter without phones/emails and disables demo WhatsApp links', async () => {
    const user = userEvent.setup();
    const client = new MockFestApiClient();
    await client.finalizeRoster('fest-techspark-2026');

    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});

    renderAt('/', client, true);

    await screen.findByRole('button', { name: /Letter & WA/i });
    await user.click(screen.getByRole('button', { name: /Letter & WA/i }));

    const letter = await screen.findByTestId('permission-letter-preview');
    expect(within(letter).getByText('Aarav Menon (Demo)')).toBeInTheDocument();
    expect(within(letter).getByText('III BCA A')).toBeInTheDocument();
    expect(within(letter).getByText('24BCA0104')).toBeInTheDocument();

    // Must leave out phone numbers and emails from permission letter
    expect(within(letter).queryByText(/9000010001/)).not.toBeInTheDocument();
    expect(within(letter).queryByText(/aarav\.demo@example\.invalid/i)).not.toBeInTheDocument();

    // Edit institution name inside expandable letter details and print
    await user.click(screen.getByText(/Edit letter details/i));
    const instInput = screen.getByLabelText(/Institution Name/i);
    await user.clear(instInput);
    await user.type(instInput, 'St. Xavier Autonomous College');
    await user.click(screen.getByRole('button', { name: /Save Letter Details/i }));
    await waitFor(() => {
      expect(
        within(letter).getByRole('heading', { name: /St\. Xavier Autonomous College/i }),
      ).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Print \/ Save as PDF/i }));
    expect(printSpy).toHaveBeenCalledTimes(1);

    // WhatsApp drafts: Rohan opted out, Aarav & Diya opted in, demo contacts disabled
    expect(screen.getByTestId('wa-draft-app-demo-01')).toBeInTheDocument();
    expect(screen.getByTestId('wa-draft-app-demo-02')).toBeInTheDocument();
    expect(screen.queryByTestId('wa-draft-app-demo-03')).not.toBeInTheDocument();
    const waSection = screen.getByRole('region', { name: /Private WhatsApp Group Invite Drafts/i });
    await user.click(within(waSection).getByText(/Selected students not listed for WhatsApp/i));
    expect(within(waSection).getByText(/Rohan Fernandes \(Demo\)/i)).toBeInTheDocument();
    expect(within(waSection).getByText(/Did not opt in to WhatsApp messages/i)).toBeInTheDocument();

    const disabledBtns = screen.getAllByRole('button', {
      name: /Open WhatsApp Chat \(Disabled for Demo Contact\)/i,
    });
    expect(disabledBtns.length).toBe(2);
    expect(disabledBtns[0]).toBeDisabled();

    printSpy.mockRestore();
  });

  it('prepares live wa.me link with group invite and assigned events in API mode and supports PDF download', async () => {
    const user = userEvent.setup();
    const client = new MockFestApiClient();
    await client.finalizeRoster('fest-techspark-2026');

    // Simulate non-fictional real contact returned by backend in API mode
    const pdfBlob = new Blob(['%PDF-1.4 fake'], { type: 'application/pdf' });
    const downloadSpy = vi.spyOn(client, 'downloadPermissionLetterPdf').mockResolvedValue(pdfBlob);
    const listAppsOrig = client.listApplications.bind(client);
    vi.spyOn(client, 'listApplications').mockImplementation(async (festId) => {
      const apps = await listAppsOrig(festId);
      return apps.map((a) => ({ ...a, isFictionalDemoContact: false }));
    });
    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL: vi.fn(() => 'blob:letter-pdf'),
      revokeObjectURL: vi.fn(),
    });
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});

    renderAt('/', client, false);

    await screen.findByRole('button', { name: /Letter & WA/i });
    await user.click(screen.getByRole('button', { name: /Letter & WA/i }));

    const inviteInput = await screen.findByLabelText(/Private WhatsApp Group Invite Link/i);
    await user.type(inviteInput, 'https://chat.whatsapp.com/AbCdEf12345');
    await user.click(screen.getByRole('button', { name: /Save Private Invite Link/i }));

    const waLinks = await screen.findAllByRole('link', { name: /Open Prefilled WhatsApp Chat/i });
    expect(waLinks[0]).toHaveAttribute(
      'href',
      expect.stringContaining('https://wa.me/919000010001?text='),
    );
    const decodedHref = decodeURIComponent(waLinks[0].getAttribute('href') ?? '');
    expect(decodedHref).toContain('CodeSprint Debugging');
    expect(decodedHref).toContain('https://chat.whatsapp.com/AbCdEf12345');

    // Must not mark opened chat as sent
    const firstDraftCard = screen.getByTestId('wa-draft-app-demo-01');
    expect(within(firstDraftCard).queryByText(/\bsent\b/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Download PDF from Backend/i }));
    await waitFor(() => {
      expect(downloadSpy).toHaveBeenCalledWith('fest-techspark-2026');
    });

    clickSpy.mockRestore();
  });
});
