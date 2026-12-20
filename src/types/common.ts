/**
 * Known Endfield global server IDs:
 * - `2`: Asia
 * - `3`: Europe / North America
 */
export type ServerId = 2 | 3;

/**
 * Accepts known `ServerId` values with autocomplete while still allowing
 * other numeric server IDs if new regions are added.
 */
export type ServerIdInput = ServerId | (number & {});

export interface KeyValue {
  key: string;
  value: string;
}

export interface GryphlineResponse<T> {
  data: T;
  msg: string;
  status: number;
  type?: string;
}

export interface SkportResponse<T> {
  code: number;
  message: string;
  timestamp: string;
  data: T;
}

export interface WebApiResponse<T> {
  code: number;
  msg: string;
  data: T;
}
