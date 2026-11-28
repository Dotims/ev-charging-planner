import { describe, expect, it, vi } from 'vitest';
import { apiPeriod } from '../../test/intervals.js';
import { CarbonApiError, createCarbonClient, parseGeneration } from './carbon-client.js';

const FROM = new Date('2026-11-29T00:00:00Z');
const TO = new Date('2026-12-02T00:00:00Z');

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('parseGeneration', () => {
  it('turns API periods into sorted intervals and skips broken or repeated ones', () => {
    const intervals = parseGeneration({
      data: [
        apiPeriod('2026-11-29T00:30:00Z', { wind: 50, gas: 50 }),
        apiPeriod('2026-11-29T00:00:00Z', { wind: 40, gas: 60 }),
        { from: '2026-11-29T01:00Z', to: '2026-11-29T01:30Z', generationmix: 'oops' },
        apiPeriod('2026-11-29T00:30:00Z', { wind: 55, gas: 45 }),
      ],
    });
    expect(intervals.map((interval) => interval.from.toISOString())).toEqual([
      '2026-11-29T00:00:00.000Z',
      '2026-11-29T00:30:00.000Z',
    ]);
    expect(intervals[1].mix).toEqual({ wind: 55, gas: 45 });
  });

  it('rejects a response that is not the expected shape', () => {
    expect(() => parseGeneration({ error: 'nope' })).toThrow(CarbonApiError);
  });
});

describe('createCarbonClient', () => {
  it('asks for the range in the API format', async () => {
    const fetchFn = vi.fn(async () => jsonResponse({ data: [] }));
    await createCarbonClient({ baseUrl: 'https://api.test', fetchFn }).getGeneration(FROM, TO);
    expect(fetchFn).toHaveBeenCalledWith(
      'https://api.test/generation/2026-11-29T00:00Z/2026-12-02T00:00Z',
      expect.anything(),
    );
  });

  it('tries once more after a server error', async () => {
    const fetchFn = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({}, 503))
      .mockResolvedValueOnce(
        jsonResponse({ data: [apiPeriod('2026-11-29T00:00:00Z', { wind: 50 })] }),
      );
    const client = createCarbonClient({ baseUrl: 'https://api.test', fetchFn, retryDelayMs: 0 });
    await expect(client.getGeneration(FROM, TO)).resolves.toHaveLength(1);
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });

  it('does not retry a client error', async () => {
    const fetchFn = vi.fn(async () => jsonResponse({}, 400));
    const client = createCarbonClient({ baseUrl: 'https://api.test', fetchFn, retryDelayMs: 0 });
    await expect(client.getGeneration(FROM, TO)).rejects.toThrow('answered 400');
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it('gives up after the timeout', async () => {
    const fetchFn = vi.fn(
      (_url: string | URL | Request, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(init.signal?.reason));
        }),
    );
    const client = createCarbonClient({
      baseUrl: 'https://api.test',
      fetchFn,
      timeoutMs: 20,
      retryDelayMs: 0,
    });
    await expect(client.getGeneration(FROM, TO)).rejects.toThrow('unreachable');
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });
});
