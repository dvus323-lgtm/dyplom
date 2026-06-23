import axios, { AxiosError } from 'axios';
import type { Generation, GenerateRequest } from './types';

const api = axios.create({ baseURL: '' });

interface BackendError {
  error?: string;
  detail?: string;
}

function unwrapError(err: unknown): Error {
  if (err instanceof AxiosError && err.response?.data?.detail) {
    const detail = err.response.data.detail as BackendError | string;
    if (typeof detail === 'string') return new Error(detail);
    if (detail?.detail) return new Error(detail.detail);
  }
  if (err instanceof Error) return err;
  return new Error('Network error');
}

export const generateMusic = async (
  request: GenerateRequest,
): Promise<Generation> => {
  try {
    const { data } = await api.post<Generation>('/api/generate', request);
    return data;
  } catch (err) {
    throw unwrapError(err);
  }
};

export const getHistory = async (): Promise<Generation[]> => {
  try {
    const { data } = await api.get<Generation[]>('/api/history');
    return data;
  } catch (err) {
    throw unwrapError(err);
  }
};

export const deleteGeneration = async (id: string): Promise<void> => {
  try {
    await api.delete(`/api/history/${id}`);
  } catch (err) {
    throw unwrapError(err);
  }
};
