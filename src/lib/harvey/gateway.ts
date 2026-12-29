import type {
  HarveyCompletionRequest, HarveyCompletionResponse, HarveyGatewayConfig,
  HarveyHistoryRequest, HarveyHistoryResponse, GatewayTelemetry, RequestFamily,
} from './types';

export class HarveyGatewayError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
    public readonly requestId: string,
  ) {
    super(message);
    this.name = 'HarveyGatewayError';
  }
}

// Keep the public interface inert even for callers supplying their own config.
export class HarveyGateway {
  constructor(_config?: HarveyGatewayConfig) {}

  async completion(_req: HarveyCompletionRequest, _opts?: { family?: RequestFamily }): Promise<HarveyCompletionResponse> {
    throw new HarveyGatewayError('Generación de respuestas con Harvey no disponible', 503, '');
  }

  async queryHistory(_req: HarveyHistoryRequest): Promise<HarveyHistoryResponse> {
    throw new HarveyGatewayError('Consulta del historial remoto de Harvey no disponible', 503, '');
  }

  shouldFallbackToN8n(_flag: string): boolean {
    return false;
  }

  getHealth() {
    return { status: 'down' as const, error: 'Gateway de Harvey no disponible' };
  }

  getTelemetry(): GatewayTelemetry[] {
    return [];
  }
}
