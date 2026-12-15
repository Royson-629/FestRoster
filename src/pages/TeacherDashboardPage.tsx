import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BrochureUploadPanel } from '../components/BrochureUploadPanel';
import { EventReviewEditor } from '../components/EventReviewEditor';
import { MobileTeacherDock } from '../components/MobileTeacherDock';
import { PermissionLetterPanel } from '../components/PermissionLetterPanel';
import { PublishSharePanel } from '../components/PublishSharePanel';
import {
  deriveNextAction,
  StageOverviewHeader,
  type WorkspaceTab,
} from '../components/StageOverviewHeader';
import { TeacherRosterPanel } from '../components/TeacherRosterPanel';
import { TeacherTopBar } from '../components/TeacherTopBar';
import { WhatsAppInvitePanel } from '../components/WhatsAppInvitePanel';
import { useApiClient, useAppEnv } from '../context/ApiClientContext';
import {
  ApiClientError,
  type CreateFestRequest,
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

export function TeacherDashboardPage() {
  const client = useApiClient();
  const env = useAppEnv();
  const [searchParams] = useSearchParams();
  const initialTabParam = searchParams.get('tab');
  const validInitialTab: WorkspaceTab =
    initialTabParam === 'publish' ||
    initialTabParam === 'roster' ||
    initialTabParam === 'communications'
      ? initialTabParam
      : 'brochure';

  const initialPickerParam = searchParams.get('pick');

  const [teacher, setTeacher] = useState<TeacherSession | null>(null);
  const [fests, setFests] = useState<FestSummary[]>([]);
  const [selectedFestId, setSelectedFestId] = useState<string>('');
  const [activeFest, setActiveFest] = useState<FestDetail | null>(null);
  const [extractionJob, setExtractionJob] = useState<ExtractionJob | null>(null);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>(validInitialTab);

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
  const [isPickerSheetOpen, setIsPickerSheetOpen] = useState(Boolean(initialPickerParam));
  const [mobileBrochurePane, setMobileBrochurePane] = useState<'review' | 'preview'>('review');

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

  const handleCreateFest = async (request: CreateFestRequest) => {
    try {
      const created = await client.createFest(request);
      const updatedList = await client.listFests();
      setFests(updatedList);
      setSelectedFestId(created.id);
      await loadFestWorkspace(created.id);
      setActiveTab('brochure');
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

  const nextAction = activeFest ? deriveNextAction(activeFest, roster) : null;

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
            {activeFest && (
              <StageOverviewHeader
                teacher={teacher}
                useMocks={env.useMocks}
                fests={fests}
                selectedFestId={selectedFestId}
                activeFest={activeFest}
                roster={roster}
                activeTab={activeTab}
                onSelectFest={(id) => void handleSelectFest(id)}
                onCreateFest={handleCreateFest}
                onSelectTab={setActiveTab}
              />
            )}

            {activeFest && (
              <>

                {activeTab === 'brochure' && (
                  <div className="stack">
                    <div className="mobile-preview-switch" role="tablist" aria-label="Brochure mobile view">
                      <button
                        type="button"
                        role="tab"
                        aria-selected={mobileBrochurePane === 'review'}
                        className={`nav-pill ${mobileBrochurePane === 'review' ? 'active' : ''}`}
                        style={{ justifyContent: 'center' }}
                        onClick={() => setMobileBrochurePane('review')}
                      >
                        Review ({displayedEvents.length})
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={mobileBrochurePane === 'preview'}
                        className={`nav-pill ${mobileBrochurePane === 'preview' ? 'active' : ''}`}
                        style={{ justifyContent: 'center' }}
                        onClick={() => setMobileBrochurePane('preview')}
                      >
                        Brochure preview
                      </button>
                    </div>

                    <div className="split-workspace">
                      <div className={mobileBrochurePane !== 'preview' ? 'mobile-pane-hidden' : ''}>
                        <BrochureUploadPanel
                          useMocks={env.useMocks}
                          extractionJob={extractionJob}
                          isUploading={isUploading}
                          uploadError={uploadError}
                          onUploadFile={handleUploadFile}
                          onLoadSampleBrochure={handleLoadSampleBrochure}
                        />
                      </div>
                      <div className={mobileBrochurePane !== 'review' ? 'mobile-pane-hidden' : ''}>
                        <EventReviewEditor
                          events={displayedEvents}
                          isSaving={isSavingEvents}
                          saveMessage={eventsSaveMsg}
                          saveError={eventsSaveError}
                          onSaveEvents={handleSaveEvents}
                        />
                      </div>
                    </div>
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
                    initialPickerEventId={initialPickerParam}
                    onSaveDraft={handleSaveRosterDraft}
                    onFinalize={handleFinalizeRoster}
                    onPickerOpenChange={setIsPickerSheetOpen}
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

      {activeFest && nextAction && (
        <MobileTeacherDock
          activeTab={activeTab}
          centerLabel={nextAction.shortDockLabel}
          centerTargetTab={nextAction.targetTab}
          hideCenterAction={isPickerSheetOpen}
          onSelectTab={(tab) => {
            setIsPickerSheetOpen(false);
            setActiveTab(tab);
          }}
        />
      )}
    </div>
  );
}
