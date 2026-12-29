import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HarveyGateway, HarveyGatewayError } from '../gateway';
import { getHarveyGateway } from '../factory';

describe('HarveyGateway retirado', () => {
  const fetchSpy = vi.fn(() => { throw new Error('Unexpected network request'); });
  const config = {
    endpoint: 'https://example.invalid', token: 'synthetic-only',
    maxRetries: 3, baseDelayMs: 10, maxConcurrency: 4, timeoutMs: 100,
  };

  beforeEach(() => { vi.stubGlobal('fetch', fetchSpy); });
  afterEach(() => {
    vi.unstubAllGlobals();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('rejects completions and history even with explicit configuration', async () => {
    for (const gateway of [new HarveyGateway(config), getHarveyGateway()]) {
      await expect(gateway.completion({ prompt: 'test' })).rejects.toMatchObject({
        statusCode: 503, message: expect.stringContaining('no disponible'),
      });
      await expect(gateway.queryHistory({ limit: 1 })).rejects.toMatchObject({
        statusCode: 503, message: expect.stringContaining('historial'),
      });
      expect(gateway.getHealth().status).toBe('down');
      for (const flag of ['n8n', 'gateway', 'shadow']) expect(gateway.shouldFallbackToN8n(flag)).toBe(false);
    }
  });

  it('does not leak the token in telemetry or errors', async () => {
    const gateway = new HarveyGateway(config);
    const error = await gateway.completion({ prompt: 'test' }).catch(err => err);
    expect(error).toBeInstanceOf(HarveyGatewayError);
    expect(JSON.stringify([gateway.getTelemetry(), error, error.message])).not.toContain(config.token);
    expect(gateway.getTelemetry()).toEqual([]);
  });
});
