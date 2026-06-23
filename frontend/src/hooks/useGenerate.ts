import { useCallback, useRef, useState } from 'react';
import { generateMusic } from '../api';
import type { GenerateRequest, Generation, GenerationStatus } from '../types';

export interface UseGenerateResult {
  status: GenerationStatus;
  result: Generation | null;
  error: string | null;
  generate: (request: GenerateRequest) => Promise<void>;
  setResult: (generation: Generation) => void;
  reset: () => void;
}

export function useGenerate(): UseGenerateResult {
  const [status, setStatus] = useState<GenerationStatus>('idle');
  const [result, setResultState] = useState<Generation | null>(null);
  const [error, setError] = useState<string | null>(null);
  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
  };

  const generate = useCallback(async (request: GenerateRequest) => {
    clearTimers();
    setError(null);
    setResultState(null);
    setStatus('analyzing');

    timersRef.current.push(
      window.setTimeout(() => setStatus('composing'), 1500),
      window.setTimeout(() => setStatus('synthesizing'), 3500),
    );

    try {
      const generation = await generateMusic(request);
      clearTimers();
      setResultState(generation);
      setStatus('done');
    } catch (err) {
      clearTimers();
      setStatus('error');
      setError(err instanceof Error ? err.message : 'Не вдалося згенерувати');
    }
  }, []);

  const reset = useCallback(() => {
    clearTimers();
    setStatus('idle');
    setResultState(null);
    setError(null);
  }, []);

  const setResult = useCallback((generation: Generation) => {
    clearTimers();
    setResultState(generation);
    setStatus('done');
    setError(null);
  }, []);

  return { status, result, error, generate, reset, setResult };
}
