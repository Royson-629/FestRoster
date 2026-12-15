import type {
  BrochureUploadResponse,
  CreateFestRequest,
  ExtractionJob,
  FestCommunications,
  FestDetail,
  FestSummary,
  PublicApplicationReceipt,
  PublicFestDetail,
  PublishFestRequest,
  PublishFestResponse,
  RosterState,
  SaveEventsRequest,
  SaveRosterRequest,
  SubmitPublicApplicationRequest,
  TeacherApplication,
  TeacherSession,
  UpdateCommunicationsRequest,
} from '../types/api';

export interface FestApiClient {
  getCurrentTeacher(): Promise<TeacherSession>;
  listFests(): Promise<FestSummary[]>;
  createFest(request: CreateFestRequest): Promise<FestDetail>;
  getFest(festId: string): Promise<FestDetail>;
  uploadBrochure(festId: string, file: File): Promise<BrochureUploadResponse>;
  getExtractionJob(festId: string, jobId: string): Promise<ExtractionJob>;
  saveEvents(festId: string, request: SaveEventsRequest): Promise<FestDetail>;
  publishFest(festId: string, request: PublishFestRequest): Promise<PublishFestResponse>;
  closeFest(festId: string): Promise<FestDetail>;
  getPublicFest(publicCode: string): Promise<PublicFestDetail>;
  submitPublicApplication(
    publicCode: string,
    request: SubmitPublicApplicationRequest,
  ): Promise<PublicApplicationReceipt>;
  listApplications(festId: string): Promise<TeacherApplication[]>;
  getRoster(festId: string): Promise<RosterState>;
  saveRoster(festId: string, request: SaveRosterRequest): Promise<RosterState>;
  finalizeRoster(festId: string): Promise<RosterState>;
  updateCommunications(
    festId: string,
    request: UpdateCommunicationsRequest,
  ): Promise<FestCommunications>;
  downloadPermissionLetterPdf(festId: string): Promise<Blob>;
}
