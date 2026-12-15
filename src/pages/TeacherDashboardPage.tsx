import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { BrochureUploadPanel } from '../components/BrochureUploadPanel';
import { EventReviewEditor } from '../components/EventReviewEditor';
import { PermissionLetterPanel } from '../components/PermissionLetterPanel';
import { PublishSharePanel } from '../components/PublishSharePanel';
import { TeacherRosterPanel } from '../components/TeacherRosterPanel';
import { TeacherTopBar } from '../components/TeacherTopBar';
import { WhatsAppInvitePanel } from '../components/WhatsAppInvitePanel';
import { useApiClient, useAppEnv } from '../context/ApiClientContext';
import {
  ApiClientError,
  type ExtractionJob,
  type FestDetail,
  type FestEvent,
  type FestSummary,
  type PermissionLetterSettings,
  type RosterAssignment,
  type RosterState,
  type TeacherApplication,
  type TeacherSession,
} from '../types/api';

type WorkspaceTab = 'brochure' | 'publish' | 'roster' | 'communications';

export function TeacherDashboardPage() {
  const client = useApiClient();
  const env = useAppEnv();

  const [teacher, setTeacher] = useState<TeacherSession | null>(null);
  const [fests, setFests] = useState<FestSummary[]>([]);
  const [selectedFestId, setSelectedFestId] = useState<string>('');
  const [activeFest, setActiveFest] = useState<FestDetail | null>(null);
  const [extractionJob, setExtractionJob] = useState<ExtractionJob | null>(null);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('brochure');

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isSavingEvents, setIsSavingEvents] = useState(false);
  const [eventsSaveMsg, setEventsSaveMsg] = useState<string | null>(null);
  const [eventsSaveError, setEventsSaveError] = useState<string | null>(null);

  const [isPublishing, setIsPublishing] = useState(false);
  const [publishMsg, setPublishMsg] = useState<string | null>(null);
  const [publishError, setPublishError] = useState<string | null>(null);

  const [applications, setApplications] = useState<TeacherApplication[]>([]);
  const [roster, setRoster] = useState<RosterState | null>(null);
  const [isRosterBusy, setIsRosterBusy] = useState(false);
  const [rosterMsg, setRosterMsg] = useState<string | null>(null);
  const [rosterError, setRosterError] = useState<string | null>(null);

  const [isSavingComms, setIsSavingComms] = useState(false);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [commsMsg, setCommsMsg] = useState<string | null>(null);
  const [commsError, setCommsError] = useState<string | null>(null);

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newFestName, setNewFestName] = useState('');
  const [newHostCollege, setNewHostCollege] = useState('');
  const [newVenue, setNewVenue] = useState('');
  const [newStartDate, setNewStartDate] = useState('2026-12-28');
  const [newEndDate, setNewEndDate] = useState('2026-12-29');

  const loadFestWorkspace = useCallback(
    async (festId: string) => {
      const [detail, appList, rosterData] = await Promise.all([
        client.getFest(festId),
        client.listApplications(festId),
        client.getRoster(festId),
      ]);
      setActiveFest(detail);
      setApplications(appList);
      setRoster(rosterData);

      if (detail.latestExtractionJobId) {
        try {
          const job = await client.getExtractionJob(festId, detail.latestExtractionJobId);
          setExtractionJob(job);
        } catch {
          setExtractionJob(null);
        }
      } else {
        setExtractionJob(null);
      }
    },
    [client],
  );

  useEffect(() => {
    let cancelled = false;
    async function init() {
      try {
        setIsLoading(true);
        setLoadError(null);
        const [session, festList] = await Promise.all([
          client.getCurrentTeacher(),
          client.listFests(),
        ]);
        if (cancelled) return;
        setTeacher(session);
        setFests(festList);
        if (festList.length > 0) {
          const firstId = festList[0].id;
          setSelectedFestId(firstId);
          await loadFestWorkspace(firstId);
        }
      } catch (err) {
        if (cancelled) return;
        setLoadError(
          err instanceof ApiClientError ? err.message : 'Unable to load teacher workspace.',
        );
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    void init();
    return () => {
      cancelled = true;
    };
  }, [client, loadFestWorkspace]);

  const handleSelectFest = async (festId: string) => {
    setSelectedFestId(festId);
    setEventsSaveMsg(null);
    setEventsSaveError(null);
    setUploadError(null);
    await loadFestWorkspace(festId);
  };

  const handleCreateFest = async (e: FormEvent) => {
    e.preventDefault();
    if (!newFestName.trim() || !newHostCollege.trim()) return;
    try {
      const created = await client.createFest({
        name: newFestName,
        hostCollege: newHostCollege,
        venue: newVenue,
        startDate: newStartDate,
        endDate: newEndDate,
      });
      const updatedList = await client.listFests();
      setFests(updatedList);
      setSelectedFestId(created.id);
      await loadFestWorkspace(created.id);
      setShowCreateForm(false);
      setNewFestName('');
      setNewHostCollege('');
      setNewVenue('');
    } catch (err) {
      setLoadError(err instanceof ApiClientError ? err.message : 'Failed to create fest.');
    }
  };

  const handleUploadFile = async (file: File) => {
    if (!activeFest) return;
    try {
      setIsUploading(true);
      setUploadError(null);
      setEventsSaveMsg(null);
      const uploadRes = await client.uploadBrochure(activeFest.id, file);
      const job = await client.getExtractionJob(activeFest.id, uploadRes.jobId);
      setExtractionJob(job);
      setActiveFest((prev) =>
        prev
          ? {
              ...prev,
              latestExtractionJobId: job.jobId,
              events: prev.events.length > 0 ? prev.events : job.draftEvents,
            }
          : prev,
      );
    } catch (err) {
      setUploadError(
        err instanceof ApiClientError ? err.message : 'Failed to upload brochure file.',
      );
    } finally {
      setIsUploading(false);
    }
  };

  const handleLoadSampleBrochure = async () => {
    const sampleBlob = new File(
      ['%PDF-1.4\n% Sample TechSpark 2026 Brochure'],
      'TechSpark_2026_Sample_Brochure.pdf',
      { type: 'application/pdf' },
    );
    await handleUploadFile(sampleBlob);
  };

  const handleSaveEvents = async (events: FestEvent[], markConfirmed: boolean) => {
    if (!activeFest) return;
    try {
      setIsSavingEvents(true);
      setEventsSaveMsg(null);
      setEventsSaveError(null);
      const updated = await client.saveEvents(activeFest.id, {
        events,
        markExtractionConfirmed: markConfirmed,
      });
      setActiveFest(updated);
      const updatedList = await client.listFests();
      setFests(updatedList);
      if (extractionJob) {
        setExtractionJob({
          ...extractionJob,
          status: markConfirmed ? 'CONFIRMED' : extractionJob.status,
          draftEvents: updated.events,
        });
      }
      setEventsSaveMsg(
        markConfirmed
          ? 'Confirmed event list saved. Both the student interest form and teacher roster now use these events.'
          : 'Draft events saved.',
      );
    } catch (err) {
      setEventsSaveError(
        err instanceof ApiClientError ? err.message : 'Unable to save events.',
      );
    } finally {
      setIsSavingEvents(false);
    }
  };

  const handlePublish = async (deadlineIso: string) => {
    if (!activeFest) return;
    try {
      setIsPublishing(true);
      setPublishMsg(null);
      setPublishError(null);
      const res = await client.publishFest(activeFest.id, {
        applicationDeadline: deadlineIso,
      });
      await loadFestWorkspace(activeFest.id);
      setFests(await client.listFests());
      setPublishMsg(`Student interest form published with code ${res.publicCode}.`);
    } catch (err) {
      setPublishError(
        err instanceof ApiClientError ? err.message : 'Unable to publish student interest form.',
      );
    } finally {
      setIsPublishing(false);
    }
  };

  const handleCloseSubmissions = async () => {
    if (!activeFest) return;
    try {
      setIsPublishing(true);
      setPublishMsg(null);
      setPublishError(null);
      const updated = await client.closeFest(activeFest.id);
      setActiveFest(updated);
      setFests(await client.listFests());
      setPublishMsg('Submissions have been closed for this fest.');
    } catch (err) {
      setPublishError(
        err instanceof ApiClientError ? err.message : 'Unable to close submissions.',
      );
    } finally {
      setIsPublishing(false);
    }
  };

  const handleSaveRosterDraft = async (assignments: RosterAssignment[]) => {
    if (!activeFest) return;
    try {
      setIsRosterBusy(true);
      setRosterMsg(null);
      setRosterError(null);
      const updated = await client.saveRoster(activeFest.id, { assignments });
      setRoster(updated);
      setActiveFest(await client.getFest(activeFest.id));
      setRosterMsg('Draft roster saved.');
    } catch (err) {
      setRosterError(err instanceof ApiClientError ? err.message : 'Unable to save roster.');
    } finally {
      setIsRosterBusy(false);
    }
  };

  const handleFinalizeRoster = async () => {
    if (!activeFest) return;
    try {
      setIsRosterBusy(true);
      setRosterMsg(null);
      setRosterError(null);
      const finalized = await client.finalizeRoster(activeFest.id);
      setRoster(finalized);
      setActiveFest(await client.getFest(activeFest.id));
      setFests(await client.listFests());
      setRosterMsg('Roster finalized and locked. You can now generate the permission letter.');
    } catch (err) {
      setRosterError(err instanceof ApiClientError ? err.message : 'Unable to finalize roster.');
    } finally {
      setIsRosterBusy(false);
    }
  };

  const handleSaveLetterSettings = async (letterSettings: PermissionLetterSettings) => {
    if (!activeFest) return;
    try {
      setIsSavingComms(true);
      setCommsMsg(null);
      setCommsError(null);
      const updated = await client.updateCommunications(activeFest.id, {
        whatsappGroupInviteLink: activeFest.communications.whatsappGroupInviteLink,
        letterSettings,
      });
      setActiveFest((prev) => (prev ? { ...prev, communications: updated } : prev));
      setCommsMsg('Permission letter settings saved.');
    } catch (err) {
      setCommsError(
        err instanceof ApiClientError ? err.message : 'Unable to save letter settings.',
      );
    } finally {
      setIsSavingComms(false);
    }
  };

  const handleSaveWhatsAppInvite = async (whatsappGroupInviteLink: string) => {
    if (!activeFest) return;
    try {
      setIsSavingComms(true);
      setCommsMsg(null);
      setCommsError(null);
      const updated = await client.updateCommunications(activeFest.id, {
        whatsappGroupInviteLink,
        letterSettings: activeFest.communications.letterSettings,
      });
      setActiveFest((prev) => (prev ? { ...prev, communications: updated } : prev));
      setCommsMsg('Private WhatsApp invite link saved.');
    } catch (err) {
      setCommsError(
        err instanceof ApiClientError ? err.message : 'Unable to save invite link.',
      );
    } finally {
      setIsSavingComms(false);
    }
  };

  const handleDownloadPermissionLetterPdf = async () => {
    if (!activeFest) return;
    try {
      setIsDownloadingPdf(true);
      setCommsError(null);
      const blob = await client.downloadPermissionLetterPdf(activeFest.id);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `${activeFest.publicCode ?? activeFest.id}-permission-letter.pdf`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setCommsError(
        err instanceof ApiClientError ? err.message : 'Unable to download permission letter PDF.',
      );
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  const displayedEvents =
    activeFest && activeFest.events.length > 0
      ? activeFest.events
      : extractionJob?.draftEvents ?? [];

  return (
    <div className="app-shell">
      <TeacherTopBar teacher={teacher} useMocks={env.useMocks} />

      <main className="main-container">
        {loadError && (
          <div className="alert alert-danger" role="alert">
            {loadError}
          </div>
        )}

        {isLoading ? (
          <div className="card">Loading teacher workspace...</div>
        ) : (
          <div className="stack">
            <section className="card no-print">
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <div className="row" style={{ flex: 1 }}>
                  <label htmlFor="fest-selector" className="field-label" style={{ margin: 0 }}>
                    Active Fest:
                  </label>
                  <select
                    id="fest-selector"
                    className="select"
                    style={{ maxWidth: '380px' }}
                    value={selectedFestId}
                    onChange={(e) => void handleSelectFest(e.target.value)}
                  >
                    {fests.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name} ({f.status})
                      </option>
                    ))}
                  </select>

                  {activeFest && (
                    <span
                      className={
                        activeFest.status === 'PUBLISHED'
                          ? 'badge badge-success'
                          : activeFest.status === 'CLOSED'
                            ? 'badge badge-danger'
                            : 'badge badge-neutral'
                      }
                    >
                      Form: {activeFest.status}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  className="btn"
                  onClick={() => setShowCreateForm((prev) => !prev)}
                >
                  {showCreateForm ? 'Cancel' : '+ New Fest'}
                </button>
              </div>

              {showCreateForm && (
                <form
                  onSubmit={handleCreateFest}
                  className="preview-box"
                  style={{ marginTop: '1rem' }}
                >
                  <div className="grid-2">
                    <div className="field">
                      <label htmlFor="new-fest-name" className="field-label">
                        Fest Name
                      </label>
                      <input
                        id="new-fest-name"
                        required
                        className="input"
                        value={newFestName}
                        onChange={(e) => setNewFestName(e.target.value)}
                        placeholder="e.g., Zenith IT Fest 2026"
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="new-host-college" className="field-label">
                        Host College
                      </label>
                      <input
                        id="new-host-college"
                        required
                        className="input"
                        value={newHostCollege}
                        onChange={(e) => setNewHostCollege(e.target.value)}
                        placeholder="e.g., National Institute of Science"
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="new-venue" className="field-label">
                        Venue / City
                      </label>
                      <input
                        id="new-venue"
                        className="input"
                        value={newVenue}
                        onChange={(e) => setNewVenue(e.target.value)}
                        placeholder="e.g., Main Campus, Kochi"
                      />
                    </div>
                    <div className="grid-2">
                      <div className="field">
                        <label htmlFor="new-start-date" className="field-label">
                          Start Date
                        </label>
                        <input
                          id="new-start-date"
                          type="date"
                          required
                          className="input"
                          value={newStartDate}
                          onChange={(e) => setNewStartDate(e.target.value)}
                        />
                      </div>
                      <div className="field">
                        <label htmlFor="new-end-date" className="field-label">
                          End Date
                        </label>
                        <input
                          id="new-end-date"
                          type="date"
                          required
                          className="input"
                          value={newEndDate}
                          onChange={(e) => setNewEndDate(e.target.value)}
                        />
                      </div>
                    </div>
                  </div>
                  <button type="submit" className="btn btn-primary">
                    Create Fest Draft
                  </button>
                </form>
              )}
            </section>

            {activeFest && (
              <>
                <nav className="tabs no-print" aria-label="Fest workflow steps">
                  <button
                    type="button"
                    className={`tab-btn ${activeTab === 'brochure' ? 'active' : ''}`}
                    onClick={() => setActiveTab('brochure')}
                  >
                    1. Brochure &amp; Event Review
                  </button>
                  <button
                    type="button"
                    className={`tab-btn ${activeTab === 'publish' ? 'active' : ''}`}
                    onClick={() => setActiveTab('publish')}
                  >
                    2. Publish Student Link
                  </button>
                  <button
                    type="button"
                    className={`tab-btn ${activeTab === 'roster' ? 'active' : ''}`}
                    onClick={() => setActiveTab('roster')}
                  >
                    3. Teacher Roster ({activeFest.applicationCount} apps)
                  </button>
                  <button
                    type="button"
                    className={`tab-btn ${activeTab === 'communications' ? 'active' : ''}`}
                    onClick={() => setActiveTab('communications')}
                  >
                    4. Letter &amp; WhatsApp
                  </button>
                </nav>

                {activeTab === 'brochure' && (
                  <div className="split-workspace">
                    <BrochureUploadPanel
                      useMocks={env.useMocks}
                      extractionJob={extractionJob}
                      isUploading={isUploading}
                      uploadError={uploadError}
                      onUploadFile={handleUploadFile}
                      onLoadSampleBrochure={handleLoadSampleBrochure}
                    />
                    <EventReviewEditor
                      events={displayedEvents}
                      isSaving={isSavingEvents}
                      saveMessage={eventsSaveMsg}
                      saveError={eventsSaveError}
                      onSaveEvents={handleSaveEvents}
                    />
                  </div>
                )}

                {activeTab === 'publish' && (
                  <PublishSharePanel
                    fest={activeFest}
                    isBusy={isPublishing}
                    actionError={publishError}
                    actionMessage={publishMsg}
                    onPublish={handlePublish}
                    onCloseSubmissions={handleCloseSubmissions}
                  />
                )}

                {activeTab === 'roster' && roster && (
                  <TeacherRosterPanel
                    fest={activeFest}
                    applications={applications}
                    roster={roster}
                    useMocks={env.useMocks}
                    isBusy={isRosterBusy}
                    rosterMessage={rosterMsg}
                    rosterError={rosterError}
                    onSaveDraft={handleSaveRosterDraft}
                    onFinalize={handleFinalizeRoster}
                  />
                )}

                {activeTab === 'communications' && roster && (
                  <div className="stack">
                    <PermissionLetterPanel
                      fest={activeFest}
                      roster={roster}
                      applications={applications}
                      useMocks={env.useMocks}
                      isSaving={isSavingComms}
                      isDownloadingPdf={isDownloadingPdf}
                      saveMessage={commsMsg}
                      saveError={commsError}
                      onSaveSettings={handleSaveLetterSettings}
                      onDownloadPdf={handleDownloadPermissionLetterPdf}
                    />
                    <div className="no-print">
                      <WhatsAppInvitePanel
                        fest={activeFest}
                        roster={roster}
                        applications={applications}
                        useMocks={env.useMocks}
                        isSaving={isSavingComms}
                        onSaveInviteLink={handleSaveWhatsAppInvite}
                      />
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
