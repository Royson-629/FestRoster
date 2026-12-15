import {
  ApiClientError,
  type BrochureUploadResponse,
  type CreateFestRequest,
  type ExtractionJob,
  type FestCommunications,
  type FestDetail,
  type FestSummary,
  type PublicApplicationReceipt,
  type PublicApplicationStatus,
  type PublicFestDetail,
  type PublishFestRequest,
  type PublishFestResponse,
  type RosterAssignment,
  type RosterState,
  type SaveEventsRequest,
  type SaveRosterRequest,
  type SubmitPublicApplicationRequest,
  type TeacherApplication,
  type TeacherSession,
  type UpdateCommunicationsRequest,
} from '../types/api';
import { computeRosterClashWarnings, isValidEmail, isValidPhoneNumber } from '../utils/validation';
import type { FestApiClient } from './client';
import {
  createInitialDemoApplications,
  createInitialDemoAssignments,
  createInitialDemoFests,
  createSampleExtractionJob,
  DEMO_TEACHER_SESSION,
  SAMPLE_BROCHURE_EVENTS,
} from './mockData';

function makeError(
  status: number,
  code: string,
  message: string,
  fieldErrors?: Record<string, string>,
): ApiClientError {
  return new ApiClientError({
    status,
    code,
    message,
    fieldErrors,
    timestamp: new Date().toISOString(),
  });
}

export class MockFestApiClient implements FestApiClient {
  private fests: FestDetail[];
  private extractionJobs: Map<string, ExtractionJob>;
  private applicationsByFest: Map<string, TeacherApplication[]>;
  private assignmentsByFest: Map<string, RosterAssignment[]>;
  private finalizedAtByFest: Map<string, string | null>;
  private readonly nowFn: () => Date;

  constructor(nowFn: () => Date = () => new Date()) {
    this.nowFn = nowFn;
    this.fests = createInitialDemoFests();
    this.extractionJobs = new Map();
    const initialSampleJob = createSampleExtractionJob('fest-techspark-2026');
    initialSampleJob.jobId = 'job-sample-techspark';
    this.extractionJobs.set(initialSampleJob.jobId, initialSampleJob);

    this.applicationsByFest = new Map();
    for (const app of createInitialDemoApplications()) {
      const list = this.applicationsByFest.get(app.festId) ?? [];
      list.push(app);
      this.applicationsByFest.set(app.festId, list);
    }

    const initialAssignments = createInitialDemoAssignments();
    this.assignmentsByFest = new Map(Object.entries(initialAssignments));
    this.finalizedAtByFest = new Map();
  }

  private getFestOrThrow(festId: string): FestDetail {
    const fest = this.fests.find((f) => f.id === festId);
    if (!fest) {
      throw makeError(404, 'FEST_NOT_FOUND', `Fest "${festId}" was not found.`);
    }
    return fest;
  }

  private toSummary(fest: FestDetail): FestSummary {
    const apps = this.applicationsByFest.get(fest.id) ?? [];
    return {
      id: fest.id,
      name: fest.name,
      hostCollege: fest.hostCollege,
      venue: fest.venue,
      startDate: fest.startDate,
      endDate: fest.endDate,
      status: fest.status,
      rosterStatus: fest.rosterStatus,
      publicCode: fest.publicCode,
      applicationDeadline: fest.applicationDeadline,
      eventCount: fest.events.length,
      applicationCount: apps.length,
    };
  }

  async getCurrentTeacher(): Promise<TeacherSession> {
    return structuredClone(DEMO_TEACHER_SESSION);
  }

  async listFests(): Promise<FestSummary[]> {
    return this.fests.map((f) => this.toSummary(f));
  }

  async createFest(request: CreateFestRequest): Promise<FestDetail> {
    if (!request.name.trim() || !request.hostCollege.trim()) {
      throw makeError(400, 'VALIDATION_ERROR', 'Fest name and host college are required.');
    }
    const id = `fest-${Date.now()}`;
    const newFest: FestDetail = {
      id,
      name: request.name.trim(),
      hostCollege: request.hostCollege.trim(),
      venue: request.venue.trim() || 'TBA',
      startDate: request.startDate,
      endDate: request.endDate,
      status: 'DRAFT',
      rosterStatus: 'DRAFT',
      publicCode: null,
      applicationDeadline: null,
      eventCount: 0,
      applicationCount: 0,
      latestExtractionJobId: null,
      events: [],
      communications: {
        whatsappGroupInviteLink: '',
        letterSettings: {
          institutionName: DEMO_TEACHER_SESSION.institution,
          recipientBlock: 'The Principal,\n' + DEMO_TEACHER_SESSION.institution,
          festName: request.name.trim(),
          hostVenue: `${request.hostCollege.trim()}${request.venue ? `, ${request.venue.trim()}` : ''}`,
          festDatesText: `${request.startDate} to ${request.endDate}`,
          signatureBlock: `${DEMO_TEACHER_SESSION.name}\nFaculty Coordinator`,
        },
      },
    };
    this.fests.unshift(newFest);
    this.assignmentsByFest.set(id, []);
    this.applicationsByFest.set(id, []);
    return structuredClone(newFest);
  }

  async getFest(festId: string): Promise<FestDetail> {
    const fest = this.getFestOrThrow(festId);
    const apps = this.applicationsByFest.get(fest.id) ?? [];
    return structuredClone({
      ...fest,
      eventCount: fest.events.length,
      applicationCount: apps.length,
    });
  }

  async uploadBrochure(festId: string, file: File): Promise<BrochureUploadResponse> {
    const fest = this.getFestOrThrow(festId);
    const isSample = file.name === 'TechSpark_2026_Sample_Brochure.pdf';
    const jobId = `job-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    const job: ExtractionJob = {
      jobId,
      festId,
      status: 'NEEDS_REVIEW',
      isSimulatedDemo: true,
      warningMessage: isSample
        ? 'Sample brochure loaded in Demo Mode. Unclear fields are marked for teacher review.'
        : `Demo Mode Notice: Your file "${file.name}" is previewed locally, but Demo Mode does NOT read or parse newly uploaded files. Simulated draft events from the TechSpark 2026 sample brochure are shown below for testing. Switch to API Mode (VITE_USE_MOCKS=false) to process real uploads with Spring Boot.`,
      brochure: {
        fileName: file.name,
        contentType: file.type || 'application/octet-stream',
        fileSizeBytes: file.size,
        uploadedAt: this.nowFn().toISOString(),
        isSampleBrochure: isSample,
      },
      draftEvents: structuredClone(SAMPLE_BROCHURE_EVENTS),
    };

    this.extractionJobs.set(jobId, job);
    fest.latestExtractionJobId = jobId;

    return {
      jobId,
      festId,
      status: job.status,
      brochure: structuredClone(job.brochure),
    };
  }

  async getExtractionJob(festId: string, jobId: string): Promise<ExtractionJob> {
    this.getFestOrThrow(festId);
    const job = this.extractionJobs.get(jobId);
    if (!job || job.festId !== festId) {
      throw makeError(404, 'EXTRACTION_JOB_NOT_FOUND', `Extraction job "${jobId}" not found.`);
    }
    return structuredClone(job);
  }

  async saveEvents(festId: string, request: SaveEventsRequest): Promise<FestDetail> {
    const fest = this.getFestOrThrow(festId);
    fest.events = structuredClone(request.events);
    fest.eventCount = fest.events.length;

    if (fest.latestExtractionJobId) {
      const job = this.extractionJobs.get(fest.latestExtractionJobId);
      if (job) {
        job.draftEvents = structuredClone(request.events);
        if (request.markExtractionConfirmed) {
          job.status = 'CONFIRMED';
        }
      }
    }

    return this.getFest(festId);
  }

  async publishFest(festId: string, request: PublishFestRequest): Promise<PublishFestResponse> {
    const fest = this.getFestOrThrow(festId);
    const confirmedEvents = fest.events.filter((e) => e.confirmed);
    if (confirmedEvents.length === 0) {
      throw makeError(
        400,
        'NO_CONFIRMED_EVENTS',
        'Confirm at least one event before publishing the student interest form.',
      );
    }

    const deadlineDate = new Date(request.applicationDeadline);
    if (Number.isNaN(deadlineDate.getTime())) {
      throw makeError(400, 'INVALID_DEADLINE', 'Provide a valid ISO 8601 application deadline.');
    }

    if (!fest.publicCode) {
      const slug = fest.name
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, '')
        .slice(0, 8);
      fest.publicCode = `${slug || 'FEST'}${String(Math.floor(10 + Math.random() * 89))}`;
    }
    fest.applicationDeadline = request.applicationDeadline;
    fest.status = 'PUBLISHED';

    return {
      festId: fest.id,
      publicCode: fest.publicCode,
      applicationDeadline: fest.applicationDeadline,
      status: fest.status,
    };
  }

  async closeFest(festId: string): Promise<FestDetail> {
    const fest = this.getFestOrThrow(festId);
    fest.status = 'CLOSED';
    return this.getFest(festId);
  }

  private resolvePublicStatus(fest: FestDetail): PublicApplicationStatus {
    if (fest.status === 'DRAFT' || !fest.publicCode) return 'NOT_PUBLISHED';
    if (fest.status === 'CLOSED') return 'CLOSED';
    if (fest.applicationDeadline) {
      const deadline = new Date(fest.applicationDeadline);
      if (!Number.isNaN(deadline.getTime()) && this.nowFn().getTime() > deadline.getTime()) {
        return 'DEADLINE_PASSED';
      }
    }
    return 'OPEN';
  }

  async getPublicFest(publicCode: string): Promise<PublicFestDetail> {
    const fest = this.fests.find(
      (f) => f.publicCode?.toLowerCase() === publicCode.trim().toLowerCase(),
    );
    if (!fest || !fest.publicCode) {
      throw makeError(404, 'PUBLIC_FEST_NOT_FOUND', 'No published fest matches this link.');
    }

    const confirmedEvents = fest.events.filter((e) => e.confirmed);

    return {
      publicCode: fest.publicCode,
      festName: fest.name,
      hostCollege: fest.hostCollege,
      venue: fest.venue,
      startDate: fest.startDate,
      endDate: fest.endDate,
      applicationDeadline: fest.applicationDeadline,
      applicationStatus: this.resolvePublicStatus(fest),
      events: confirmedEvents.map((ev) => ({
        id: ev.id,
        name: ev.name,
        startTime: ev.startTime,
        endTime: ev.endTime,
        venue: ev.venue,
        format: ev.format,
        participantLimit: ev.participantLimit,
        teamSizeMin: ev.teamSizeMin,
        teamSizeMax: ev.teamSizeMax,
        eligibility: ev.eligibility,
        rules: ev.rules,
        timingUnclear:
          !ev.startTime ||
          !ev.endTime ||
          ev.unclearFields.includes('startTime') ||
          ev.unclearFields.includes('endTime'),
      })),
    };
  }

  async submitPublicApplication(
    publicCode: string,
    request: SubmitPublicApplicationRequest,
  ): Promise<PublicApplicationReceipt> {
    const fest = this.fests.find(
      (f) => f.publicCode?.toLowerCase() === publicCode.trim().toLowerCase(),
    );
    if (!fest || !fest.publicCode) {
      throw makeError(404, 'PUBLIC_FEST_NOT_FOUND', 'No published fest matches this link.');
    }

    const appStatus = this.resolvePublicStatus(fest);
    if (appStatus === 'CLOSED' || appStatus === 'DEADLINE_PASSED') {
      throw makeError(
        409,
        'SUBMISSIONS_CLOSED',
        appStatus === 'DEADLINE_PASSED'
          ? 'The application deadline for this fest has passed.'
          : 'Submissions have been closed by the faculty coordinator.',
      );
    }

    const fieldErrors: Record<string, string> = {};
    if (!request.fullName.trim()) fieldErrors.fullName = 'Full name is required.';
    if (!request.classAndSection.trim()) fieldErrors.classAndSection = 'Class and section is required.';
    if (!request.registerNumber.trim()) fieldErrors.registerNumber = 'Register number is required.';
    if (!isValidPhoneNumber(request.phoneCountryCode, request.phoneNumber)) {
      fieldErrors.phoneNumber = 'Enter a valid country code and phone number.';
    }
    if (!isValidEmail(request.email)) {
      fieldErrors.email = 'Enter a valid email address.';
    }
    if (!request.eventInterests || request.eventInterests.length === 0) {
      fieldErrors.eventInterests = 'Select at least one event.';
    }

    const confirmedEventMap = new Map(
      fest.events.filter((e) => e.confirmed).map((e) => [e.id, e]),
    );

    for (const interest of request.eventInterests ?? []) {
      const ev = confirmedEventMap.get(interest.eventId);
      if (!ev) {
        fieldErrors.eventInterests = 'One or more selected events are unavailable.';
        break;
      }
      if (
        interest.experienceLevel === 'EXPERIENCED' &&
        !interest.pastCompetitionsAndOutcomes.trim()
      ) {
        fieldErrors[`event_${interest.eventId}`] =
          `Enter past competitions and outcomes for ${ev.name}.`;
      }
      if (interest.experienceLevel === 'NEW' && !interest.motivation.trim()) {
        fieldErrors[`event_${interest.eventId}`] = `Explain why you want to join ${ev.name}.`;
      }
    }

    if (Object.keys(fieldErrors).length > 0) {
      throw makeError(400, 'VALIDATION_ERROR', 'Please fix the highlighted fields.', fieldErrors);
    }

    const existingApps = this.applicationsByFest.get(fest.id) ?? [];
    const regNorm = request.registerNumber.trim().toLowerCase();
    const emailNorm = request.email.trim().toLowerCase();

    const duplicate = existingApps.find(
      (a) =>
        a.registerNumber.trim().toLowerCase() === regNorm ||
        a.email.trim().toLowerCase() === emailNorm,
    );
    if (duplicate) {
      throw makeError(
        409,
        'DUPLICATE_APPLICATION',
        'An application with this register number or email has already been submitted for this fest. Contact your teacher if you need an update.',
      );
    }

    const newApp: TeacherApplication = {
      id: `app-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      festId: fest.id,
      fullName: request.fullName.trim(),
      classAndSection: request.classAndSection.trim(),
      registerNumber: request.registerNumber.trim(),
      phoneCountryCode: request.phoneCountryCode.trim(),
      phoneNumber: request.phoneNumber.trim(),
      email: request.email.trim(),
      whatsappOptIn: request.whatsappOptIn,
      isFictionalDemoContact: true,
      submittedAt: this.nowFn().toISOString(),
      eventInterests: request.eventInterests.map((item) => ({
        eventId: item.eventId,
        eventName: confirmedEventMap.get(item.eventId)!.name,
        experienceLevel: item.experienceLevel,
        experienceSelfReported: true,
        pastCompetitionsAndOutcomes: item.pastCompetitionsAndOutcomes.trim(),
        motivation: item.motivation.trim(),
      })),
    };

    existingApps.push(newApp);
    this.applicationsByFest.set(fest.id, existingApps);
    fest.applicationCount = existingApps.length;

    return {
      applicationId: newApp.id,
      submittedAt: newApp.submittedAt,
      festName: fest.name,
      applicantName: newApp.fullName,
      selectedEventNames: newApp.eventInterests.map((i) => i.eventName),
      notice:
        'Your interest has been recorded. Submitting interest is not a final selection — the faculty coordinator will review all applications and publish the official team roster.',
    };
  }

  async listApplications(festId: string): Promise<TeacherApplication[]> {
    this.getFestOrThrow(festId);
    return structuredClone(this.applicationsByFest.get(festId) ?? []);
  }

  private buildRosterState(fest: FestDetail): RosterState {
    const assignments = this.assignmentsByFest.get(fest.id) ?? [];
    const applications = this.applicationsByFest.get(fest.id) ?? [];
    const clashWarnings = computeRosterClashWarnings(assignments, fest.events, applications);
    return {
      festId: fest.id,
      status: fest.rosterStatus,
      finalizedAt: this.finalizedAtByFest.get(fest.id) ?? null,
      assignments: structuredClone(assignments),
      clashWarnings,
    };
  }

  private validateAssignments(fest: FestDetail, assignments: RosterAssignment[]): void {
    const apps = this.applicationsByFest.get(fest.id) ?? [];
    const appMap = new Map(apps.map((a) => [a.id, a]));
    const eventMap = new Map(fest.events.filter((e) => e.confirmed).map((e) => [e.id, e]));

    const seenPairs = new Set<string>();
    const countsByEvent = new Map<string, number>();

    for (const item of assignments) {
      const event = eventMap.get(item.eventId);
      if (!event) {
        throw makeError(400, 'INVALID_EVENT', 'Roster includes an unconfirmed or unknown event.');
      }
      const student = appMap.get(item.applicationId);
      if (!student) {
        throw makeError(400, 'APPLICATION_NOT_FOUND', 'Roster includes an unknown student.');
      }
      const appliedForEvent = student.eventInterests.some((i) => i.eventId === item.eventId);
      if (!appliedForEvent) {
        throw makeError(
          400,
          'EVENT_MEMBERSHIP_INVALID',
          `${student.fullName} did not apply for ${event.name}.`,
        );
      }

      const pairKey = `${item.eventId}::${item.applicationId}`;
      if (seenPairs.has(pairKey)) {
        throw makeError(
          409,
          'DUPLICATE_ROSTER_ASSIGNMENT',
          `${student.fullName} is already selected for ${event.name}.`,
        );
      }
      seenPairs.add(pairKey);

      const nextCount = (countsByEvent.get(item.eventId) ?? 0) + 1;
      countsByEvent.set(item.eventId, nextCount);
      if (event.participantLimit !== null && nextCount > event.participantLimit) {
        throw makeError(
          409,
          'EVENT_LIMIT_EXCEEDED',
          `${event.name} allows at most ${event.participantLimit} selected participant(s).`,
        );
      }
    }
  }

  async getRoster(festId: string): Promise<RosterState> {
    const fest = this.getFestOrThrow(festId);
    return this.buildRosterState(fest);
  }

  async saveRoster(festId: string, request: SaveRosterRequest): Promise<RosterState> {
    const fest = this.getFestOrThrow(festId);
    this.validateAssignments(fest, request.assignments);
    this.assignmentsByFest.set(festId, structuredClone(request.assignments));
    if (fest.rosterStatus === 'FINALIZED') {
      fest.rosterStatus = 'DRAFT';
      this.finalizedAtByFest.set(festId, null);
    }
    return this.buildRosterState(fest);
  }

  async finalizeRoster(festId: string): Promise<RosterState> {
    const fest = this.getFestOrThrow(festId);
    const assignments = this.assignmentsByFest.get(festId) ?? [];
    if (assignments.length === 0) {
      throw makeError(
        400,
        'EMPTY_ROSTER',
        'Select at least one student before finalizing the roster.',
      );
    }
    this.validateAssignments(fest, assignments);
    fest.rosterStatus = 'FINALIZED';
    this.finalizedAtByFest.set(festId, this.nowFn().toISOString());
    return this.buildRosterState(fest);
  }

  async updateCommunications(
    festId: string,
    request: UpdateCommunicationsRequest,
  ): Promise<FestCommunications> {
    const fest = this.getFestOrThrow(festId);
    fest.communications = structuredClone({
      whatsappGroupInviteLink: request.whatsappGroupInviteLink.trim(),
      letterSettings: request.letterSettings,
    });
    return structuredClone(fest.communications);
  }

  async downloadPermissionLetterPdf(): Promise<Blob> {
    throw makeError(
      501,
      'DEMO_PDF_USE_PRINT',
      'Server-side PDF download is provided by Spring Boot in API Mode. Use browser Print / Save as PDF in Demo Mode.',
    );
  }
}
