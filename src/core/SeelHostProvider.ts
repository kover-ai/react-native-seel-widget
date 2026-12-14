export type SeelHostOperation = 'quote' | 'event' | 'user_config';

export interface SeelHostRequest {
  operation: SeelHostOperation;
  path: string;
  body: string;
  apiVersion: string;
}

export interface SeelHostResponse {
  status: number;
  body: string | object;
}

export interface SeelHostProvider {
  send(request: SeelHostRequest): Promise<SeelHostResponse>;
}
