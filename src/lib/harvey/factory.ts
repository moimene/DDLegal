import { HarveyGateway } from './gateway';

let instance: HarveyGateway | null = null;

export function getHarveyGateway(): HarveyGateway {
  return instance ??= new HarveyGateway();
}

export function resetHarveyGateway(): void {
  instance = null;
}
