import { createContext, useContext, type ReactNode } from 'react';
import { apiClient } from '../api';
import type { FestApiClient } from '../api/client';
import { getEnvConfig, type AppEnvConfig } from '../config/env';

interface ApiContextValue {
  client: FestApiClient;
  env: AppEnvConfig;
}

const ApiClientContext = createContext<ApiContextValue>({
  client: apiClient,
  env: getEnvConfig(),
});

export interface ApiClientProviderProps {
  client?: FestApiClient;
  env?: AppEnvConfig;
  children: ReactNode;
}

export function ApiClientProvider({ client, env, children }: ApiClientProviderProps) {
  const value: ApiContextValue = {
    client: client ?? apiClient,
    env: env ?? getEnvConfig(),
  };
  return <ApiClientContext.Provider value={value}>{children}</ApiClientContext.Provider>;
}

export function useApiClient(): FestApiClient {
  return useContext(ApiClientContext).client;
}

export function useAppEnv(): AppEnvConfig {
  return useContext(ApiClientContext).env;
}
