export interface AppEnvConfig {
  useMocks: boolean;
  apiBaseUrl: string;
}

export function getEnvConfig(): AppEnvConfig {
  const rawMocks = import.meta.env.VITE_USE_MOCKS;
  const useMocks = rawMocks === undefined ? true : String(rawMocks).toLowerCase() === 'true';
  const rawBaseUrl = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080';
  const apiBaseUrl = String(rawBaseUrl).replace(/\/+$/, '');

  return {
    useMocks,
    apiBaseUrl,
  };
}
