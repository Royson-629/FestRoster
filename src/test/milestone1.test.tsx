import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App';
import { MockFestApiClient } from '../api/mockClient';
import { ApiClientProvider } from '../context/ApiClientContext';

function renderApp(client = new MockFestApiClient()) {
  return render(
    <ApiClientProvider client={client} env={{ useMocks: true, apiBaseUrl: 'http://localhost:8080' }}>
      <MemoryRouter initialEntries={['/']}>
        <AppRoutes />
      </MemoryRouter>
    </ApiClientProvider>,
  );
}

describe('Milestone 1: App Shell and Brochure Review', () => {
  beforeEach(() => {
    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL: vi.fn(() => 'blob:mock-preview-url'),
      revokeObjectURL: vi.fn(),
    });
  });

  it('renders teacher workspace with demo mode indicator and unclear field flags', async () => {
    renderApp();

    expect((await screen.findAllByText(/Demo Mode/i)).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Prof\. Meera Nair \(Demo\)/i).length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: /Review brochure/i })).toBeInTheDocument();

    expect(await screen.findByDisplayValue('CodeSprint Debugging')).toBeInTheDocument();
    expect(screen.getByDisplayValue('DataPulse Analytics Jam')).toBeInTheDocument();
    expect(screen.getByText(/Source: Page 2/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Unclear/i).length).toBeGreaterThan(0);
  });

  it('shows local preview for uploaded PNG and warns that demo mode does not parse new uploads', async () => {
    const user = userEvent.setup();
    renderApp();

    await screen.findByDisplayValue('CodeSprint Debugging');

    const fileInput = screen.getByLabelText(/Select Brochure File/i);
    const posterFile = new File(['fake-png-bytes'], 'fest-poster.png', { type: 'image/png' });
    await user.upload(fileInput, posterFile);

    await waitFor(() => {
      expect(screen.getAllByText(/fest-poster\.png/i).length).toBeGreaterThan(0);
    });

    expect(
      screen.getByText(/Demo Mode does NOT read or parse newly uploaded files/i),
    ).toBeInTheDocument();
    expect(screen.getByAltText(/Preview of fest-poster\.png/i)).toBeInTheDocument();
  });

  it('rejects unsupported file types cleanly', async () => {
    const user = userEvent.setup({ applyAccept: false });
    renderApp();

    await screen.findByDisplayValue('CodeSprint Debugging');

    const fileInput = screen.getByLabelText(/Select Brochure File/i) as HTMLInputElement;
    const textFile = new File(['hello'], 'notes.txt', { type: 'text/plain' });
    await user.upload(fileInput, textFile);

    expect(
      await screen.findByText(/Unsupported file format\. Please upload a PDF, JPG, or PNG brochure/i),
    ).toBeInTheDocument();
  });

  it('allows teacher to add an event and confirm all events', async () => {
    const user = userEvent.setup();
    const client = new MockFestApiClient();
    const saveSpy = vi.spyOn(client, 'saveEvents');

    renderApp(client);
    await screen.findByDisplayValue('CodeSprint Debugging');

    await user.click(screen.getByRole('button', { name: /\+ Add Another Event/i }));

    const nameInputs = screen.getAllByLabelText(/Event Name/i) as HTMLInputElement[];
    const newestNameInput = nameInputs.find((el) => el.value === '');
    expect(newestNameInput).toBeDefined();
    await user.type(newestNameInput!, 'Cloud Sprint');

    await user.click(screen.getByRole('button', { name: /Confirm & Save All Events/i }));

    await waitFor(() => {
      expect(saveSpy).toHaveBeenCalledTimes(1);
    });

    expect(
      await screen.findByText(/Confirmed event list saved/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/5 of 5 confirmed/i)).toBeInTheDocument();
  });
});
