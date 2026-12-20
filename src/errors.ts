/**
 * Base error class for all errors thrown by `endfield-api`.
 */
export class EndfieldError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "EndfieldError";
  }
}

/**
 * Thrown when an HTTP request fails with a non-2xx status code,
 * times out, encounters a network failure, or returns invalid JSON.
 */
export class EndfieldHttpError extends EndfieldError {
  readonly status: number;
  readonly statusText: string;
  readonly url: string;
  readonly responseBody: unknown;

  constructor(
    message: string,
    params: {
      status: number;
      statusText: string;
      url: string;
      responseBody?: unknown;
      cause?: unknown;
    },
  ) {
    super(
      message,
      params.cause !== undefined ? { cause: params.cause } : undefined,
    );
    this.name = "EndfieldHttpError";
    this.status = params.status;
    this.statusText = params.statusText;
    this.url = params.url;
    this.responseBody = params.responseBody;
  }
}

/**
 * Thrown when the Gryphline or SKPort API returns a non-zero error code/status.
 */
export class EndfieldApiError extends EndfieldError {
  readonly code: number;
  readonly endpoint: string;
  readonly payload: unknown;

  constructor(
    message: string,
    params: {
      code: number;
      endpoint: string;
      payload?: unknown;
    },
  ) {
    super(message);
    this.name = "EndfieldApiError";
    this.code = params.code;
    this.endpoint = params.endpoint;
    this.payload = params.payload;
  }
}

/**
 * Thrown when authentication, token exchange, or credential refresh fails.
 */
export class EndfieldAuthError extends EndfieldApiError {
  constructor(
    message: string,
    params: {
      code: number;
      endpoint: string;
      payload?: unknown;
    },
  ) {
    super(message, params);
    this.name = "EndfieldAuthError";
  }
}

/**
 * Thrown when incremental wish fetching reaches the end of available history
 * without encountering the requested `stopAtSeqId` cutoff.
 */
export class IncrementalCutoffNotFoundError extends EndfieldError {
  readonly poolType: string;
  readonly stopAtSeqId: number;

  constructor(poolType: string, stopAtSeqId: number) {
    super(
      `Incremental wish sync cutoff seqId ${stopAtSeqId} was not found for pool "${poolType}"`,
    );
    this.name = "IncrementalCutoffNotFoundError";
    this.poolType = poolType;
    this.stopAtSeqId = stopAtSeqId;
  }
}
