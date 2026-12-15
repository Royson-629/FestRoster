export interface ApiErrorPayload {
  status: number;
  code: string;
  message: string;
  fieldErrors?: Record<string, string>;
  timestamp: string;
  path?: string;
}

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fieldErrors?: Record<string, string>;
  readonly timestamp: string;
  readonly path?: string;

  constructor(payload: ApiErrorPayload) {
    super(payload.message);
    this.name = 'ApiClientError';
    this.status = payload.status;
    this.code = payload.code;
    this.fieldErrors = payload.fieldErrors;
    this.timestamp = payload.timestamp;
    this.path = payload.path;
  }
}

export interface TeacherSession {
  teacherId: string;
  name: string;
  email: string;
  department: string;
  institution: string;
  role: 'TEACHER';
  isMockSession: boolean;
}

export type FestStatus = 'DRAFT' | 'PUBLISHED' | 'CLOSED';
export type RosterStatus = 'DRAFT' | 'FINALIZED';
export type EventFormat = 'INDIVIDUAL' | 'TEAM';

export type UnclearFieldKey =
  | 'name'
  | 'startTime'
  | 'endTime'
  | 'venue'
  | 'format'
  | 'participantLimit'
  | 'eligibility'
  | 'rules';

export interface FestEvent {
  id: string;
  name: string;
  startTime: string | null;
  endTime: string | null;
  venue: string;
  format: EventFormat;
  participantLimit: number | null;
  teamSizeMin: number | null;
  teamSizeMax: number | null;
  eligibility: string;
  rules: string;
  sourcePage: number | null;
  sourceExcerpt: string | null;
  unclearFields: UnclearFieldKey[];
  reviewNote: string | null;
  confirmed: boolean;
}

export type ExtractionStatus =
  | 'UPLOADED'
  | 'PROCESSING'
  | 'NEEDS_REVIEW'
  | 'CONFIRMED'
  | 'FAILED';

export interface BrochureMetadata {
  fileName: string;
  contentType: string;
  fileSizeBytes: number;
  uploadedAt: string;
  isSampleBrochure?: boolean;
}

export interface BrochureUploadResponse {
  jobId: string;
  festId: string;
  status: ExtractionStatus;
  brochure: BrochureMetadata;
}

export interface ExtractionJob {
  jobId: string;
  festId: string;
  status: ExtractionStatus;
  isSimulatedDemo?: boolean;
  warningMessage?: string | null;
  brochure: BrochureMetadata;
  draftEvents: FestEvent[];
  errorMessage?: string | null;
}

export interface PermissionLetterSettings {
  institutionName: string;
  recipientBlock: string;
  festName: string;
  hostVenue: string;
  festDatesText: string;
  signatureBlock: string;
}

export interface FestCommunications {
  whatsappGroupInviteLink: string;
  letterSettings: PermissionLetterSettings;
}

export interface FestSummary {
  id: string;
  name: string;
  hostCollege: string;
  venue: string;
  startDate: string;
  endDate: string;
  status: FestStatus;
  rosterStatus: RosterStatus;
  publicCode: string | null;
  applicationDeadline: string | null;
  eventCount: number;
  applicationCount: number;
}

export interface FestDetail extends FestSummary {
  events: FestEvent[];
  latestExtractionJobId: string | null;
  communications: FestCommunications;
}

export interface CreateFestRequest {
  name: string;
  hostCollege: string;
  venue: string;
  startDate: string;
  endDate: string;
}

export interface SaveEventsRequest {
  events: FestEvent[];
  markExtractionConfirmed?: boolean;
}

export interface PublishFestRequest {
  applicationDeadline: string;
}

export interface PublishFestResponse {
  festId: string;
  publicCode: string;
  applicationDeadline: string;
  status: FestStatus;
}

// --- Public DTOs (strictly separated from private teacher DTOs) ---

export type PublicApplicationStatus = 'OPEN' | 'CLOSED' | 'DEADLINE_PASSED' | 'NOT_PUBLISHED';

export interface PublicFestEvent {
  id: string;
  name: string;
  startTime: string | null;
  endTime: string | null;
  venue: string;
  format: EventFormat;
  participantLimit: number | null;
  teamSizeMin: number | null;
  teamSizeMax: number | null;
  eligibility: string;
  rules: string;
  timingUnclear: boolean;
}

export interface PublicFestDetail {
  publicCode: string;
  festName: string;
  hostCollege: string;
  venue: string;
  startDate: string;
  endDate: string;
  applicationDeadline: string | null;
  applicationStatus: PublicApplicationStatus;
  events: PublicFestEvent[];
}

export type ExperienceLevel = 'NEW' | 'EXPERIENCED';

export interface PublicEventInterestInput {
  eventId: string;
  experienceLevel: ExperienceLevel;
  pastCompetitionsAndOutcomes: string;
  motivation: string;
}

export interface SubmitPublicApplicationRequest {
  fullName: string;
  classAndSection: string;
  registerNumber: string;
  phoneCountryCode: string;
  phoneNumber: string;
  email: string;
  whatsappOptIn: boolean;
  eventInterests: PublicEventInterestInput[];
}

export interface PublicApplicationReceipt {
  applicationId: string;
  submittedAt: string;
  festName: string;
  applicantName: string;
  selectedEventNames: string[];
  notice: string;
}

// --- Private Teacher Applications & Roster DTOs ---

export interface ApplicationEventInterest {
  eventId: string;
  eventName: string;
  experienceLevel: ExperienceLevel;
  experienceSelfReported: true;
  pastCompetitionsAndOutcomes: string;
  motivation: string;
}

export interface TeacherApplication {
  id: string;
  festId: string;
  fullName: string;
  classAndSection: string;
  registerNumber: string;
  phoneCountryCode: string;
  phoneNumber: string;
  email: string;
  whatsappOptIn: boolean;
  isFictionalDemoContact?: boolean;
  submittedAt: string;
  eventInterests: ApplicationEventInterest[];
}

export interface RosterAssignment {
  eventId: string;
  applicationId: string;
  assignedAt: string;
}

export interface RosterClashWarning {
  applicationId: string;
  studentName: string;
  eventAId: string;
  eventAName: string;
  eventBId: string;
  eventBName: string;
  reason: string;
}

export interface RosterState {
  festId: string;
  status: RosterStatus;
  finalizedAt: string | null;
  assignments: RosterAssignment[];
  clashWarnings: RosterClashWarning[];
}

export interface SaveRosterRequest {
  assignments: RosterAssignment[];
}

export interface UpdateCommunicationsRequest {
  whatsappGroupInviteLink: string;
  letterSettings: PermissionLetterSettings;
}
