import { getEnvConfig } from '../config/env';
import type { FestApiClient } from './client';
import { HttpFestApiClient } from './httpClient';
import { MockFestApiClient } from './mockClient';

export function createApiClient(): FestApiClient {
  const { useMocks, apiBaseUrl } = getEnvConfig();
  if (useMocks) {
    return new MockFestApiClient();
  }
  return new HttpFestApiClient(apiBaseUrl);
}

export const apiClient: FestApiClient = createApiClient();
