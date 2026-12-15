import { ApiClientError, type ApiErrorPayload } from '../types/api';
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
import type { FestApiClient } from './client';

export class HttpFestApiClient implements FestApiClient {
  private readonly baseUrl: string;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
  }

  private buildUrl(path: string): string {
    return `${this.baseUrl}${path}`;
  }

  private async requestJson<T>(path: string, init?: RequestInit): Promise<T> {
    const response = await fetch(this.buildUrl(path), {
      credentials: 'include',
      ...init,
      headers: {
        Accept: 'application/json',
        ...(init?.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
        ...(init?.headers ?? {}),
      },
    });

    if (!response.ok) {
      throw await this.parseError(response, path);
    }

    return (await response.json()) as T;
  }

  private async parseError(response: Response, path: string): Promise<ApiClientError> {
    try {
      const data = (await response.json()) as Partial<ApiErrorPayload>;
      return new ApiClientError({
        status: data.status ?? response.status,
        code: data.code ?? `HTTP_${response.status}`,
        message: data.message ?? (response.statusText || 'Request failed'),
        fieldErrors: data.fieldErrors,
        timestamp: data.timestamp ?? new Date().toISOString(),
        path: data.path ?? path,
      });
    } catch {
      return new ApiClientError({
        status: response.status,
        code: `HTTP_${response.status}`,
        message: response.statusText || 'Unexpected server error',
        timestamp: new Date().toISOString(),
        path,
      });
    }
  }

  getCurrentTeacher(): Promise<TeacherSession> {
    return this.requestJson<TeacherSession>('/api/auth/me');
  }

  listFests(): Promise<FestSummary[]> {
    return this.requestJson<FestSummary[]>('/api/fests');
  }

  createFest(request: CreateFestRequest): Promise<FestDetail> {
    return this.requestJson<FestDetail>('/api/fests', {
      method: 'POST',
      body: JSON.stringify(request),
    });
  }

  getFest(festId: string): Promise<FestDetail> {
    return this.requestJson<FestDetail>(`/api/fests/${encodeURIComponent(festId)}`);
  }

  uploadBrochure(festId: string, file: File): Promise<BrochureUploadResponse> {
    const formData = new FormData();
    formData.append('file', file);
    return this.requestJson<BrochureUploadResponse>(
      `/api/fests/${encodeURIComponent(festId)}/brochure`,
      {
        method: 'POST',
        body: formData,
      },
    );
  }

  getExtractionJob(festId: string, jobId: string): Promise<ExtractionJob> {
    return this.requestJson<ExtractionJob>(
      `/api/fests/${encodeURIComponent(festId)}/extraction/${encodeURIComponent(jobId)}`,
    );
  }

  saveEvents(festId: string, request: SaveEventsRequest): Promise<FestDetail> {
    return this.requestJson<FestDetail>(`/api/fests/${encodeURIComponent(festId)}/events`, {
      method: 'PUT',
      body: JSON.stringify(request),
    });
  }

  publishFest(festId: string, request: PublishFestRequest): Promise<PublishFestResponse> {
    return this.requestJson<PublishFestResponse>(
      `/api/fests/${encodeURIComponent(festId)}/publish`,
      {
        method: 'POST',
        body: JSON.stringify(request),
      },
    );
  }

  closeFest(festId: string): Promise<FestDetail> {
    return this.requestJson<FestDetail>(`/api/fests/${encodeURIComponent(festId)}/close`, {
      method: 'POST',
    });
  }

  getPublicFest(publicCode: string): Promise<PublicFestDetail> {
    return this.requestJson<PublicFestDetail>(
      `/api/public/fests/${encodeURIComponent(publicCode)}`,
    );
  }

  submitPublicApplication(
    publicCode: string,
    request: SubmitPublicApplicationRequest,
  ): Promise<PublicApplicationReceipt> {
    return this.requestJson<PublicApplicationReceipt>(
      `/api/public/fests/${encodeURIComponent(publicCode)}/applications`,
      {
        method: 'POST',
        body: JSON.stringify(request),
      },
    );
  }

  listApplications(festId: string): Promise<TeacherApplication[]> {
    return this.requestJson<TeacherApplication[]>(
      `/api/fests/${encodeURIComponent(festId)}/applications`,
    );
  }

  getRoster(festId: string): Promise<RosterState> {
    return this.requestJson<RosterState>(`/api/fests/${encodeURIComponent(festId)}/roster`);
  }

  saveRoster(festId: string, request: SaveRosterRequest): Promise<RosterState> {
    return this.requestJson<RosterState>(`/api/fests/${encodeURIComponent(festId)}/roster`, {
      method: 'PUT',
      body: JSON.stringify(request),
    });
  }

  finalizeRoster(festId: string): Promise<RosterState> {
    return this.requestJson<RosterState>(
      `/api/fests/${encodeURIComponent(festId)}/roster/finalize`,
      {
        method: 'POST',
      },
    );
  }

  updateCommunications(
    festId: string,
    request: UpdateCommunicationsRequest,
  ): Promise<FestCommunications> {
    return this.requestJson<FestCommunications>(
      `/api/fests/${encodeURIComponent(festId)}/communications`,
      {
        method: 'PUT',
        body: JSON.stringify(request),
      },
    );
  }

  async downloadPermissionLetterPdf(festId: string): Promise<Blob> {
    const path = `/api/fests/${encodeURIComponent(festId)}/permission-letter`;
    const response = await fetch(this.buildUrl(path), {
      credentials: 'include',
      headers: {
        Accept: 'application/pdf',
      },
    });
    if (!response.ok) {
      throw await this.parseError(response, path);
    }
    return response.blob();
  }
}
