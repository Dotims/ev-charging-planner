import { z } from 'zod';
import { SLOT_MS } from '../time.js';

const apiTime = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}Z$/);

const periodSchema = z.object({
  from: apiTime,
  to: apiTime,
  generationmix: z.array(z.object({ fuel: z.string(), perc: z.number().min(0).max(100) })),
});

const responseSchema = z.object({ data: z.array(z.unknown()) });

export interface GenerationInterval {
  from: Date;
  to: Date;
  /** Fuel name to its percentage of the whole generation mix. */
  mix: Record<string, number>;
}

export interface CarbonClient {
  getGeneration(from: Date, to: Date): Promise<GenerationInterval[]>;
}

export class CarbonApiError extends Error {}

interface CarbonClientOptions {
  baseUrl: string;
  fetchFn?: typeof fetch;
  timeoutMs?: number;
  retries?: number;
  retryDelayMs?: number;
}

export function createCarbonClient({
  baseUrl,
  fetchFn = fetch,
  timeoutMs = 8000,
  retries = 1,
  retryDelayMs = 300,
}: CarbonClientOptions): CarbonClient {
  async function fetchJson(url: string): Promise<unknown> {
    let lastError: unknown;
    for (let attempt = 0; attempt <= retries; attempt++) {
      if (attempt > 0) await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
      let response: Response;
      try {
        response = await fetchFn(url, {
          headers: { Accept: 'application/json' },
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch (error) {
        lastError = error;
        continue;
      }
      if (response.ok) {
        try {
          return await response.json();
        } catch (error) {
          throw new CarbonApiError('Carbon Intensity API sent invalid JSON', { cause: error });
        }
      }
      lastError = new CarbonApiError(`Carbon Intensity API answered ${response.status}`);
      if (response.status < 500 && response.status !== 429) break;
    }
    if (lastError instanceof CarbonApiError) throw lastError;
    throw new CarbonApiError('Carbon Intensity API is unreachable', { cause: lastError });
  }

  return {
    async getGeneration(from, to) {
      const body = await fetchJson(`${baseUrl}/generation/${toApiTime(from)}/${toApiTime(to)}`);
      return parseGeneration(body);
    },
  };
}

// Malformed slots are dropped one by one, so a single bad entry does not hide the whole forecast.
export function parseGeneration(body: unknown): GenerationInterval[] {
  const response = responseSchema.safeParse(body);
  if (!response.success) throw new CarbonApiError('Unexpected response from Carbon Intensity API');

  const byStart = new Map<number, GenerationInterval>();
  for (const item of response.data.data) {
    const period = periodSchema.safeParse(item);
    if (!period.success) continue;
    const from = new Date(period.data.from);
    const to = new Date(period.data.to);
    if (to.getTime() - from.getTime() !== SLOT_MS) continue;
    const mix = Object.fromEntries(period.data.generationmix.map(({ fuel, perc }) => [fuel, perc]));
    byStart.set(from.getTime(), { from, to, mix });
  }
  return [...byStart.values()].sort((a, b) => a.from.getTime() - b.from.getTime());
}

function toApiTime(date: Date): string {
  return `${date.toISOString().slice(0, 16)}Z`;
}
