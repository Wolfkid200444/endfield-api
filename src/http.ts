import { EndfieldHttpError } from "./errors.js";

export type FetchLike = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

export interface HttpClientOptions {
  fetch?: FetchLike;
  timeoutMs?: number;
  userAgent?: string;
}

export interface HttpRequestOptions {
  method?: "GET" | "POST" | "PUT" | "DELETE" | "PATCH";
  headers?: Record<string, string>;
  body?: unknown;
  timeoutMs?: number;
  signal?: AbortSignal;
}

export const DEFAULT_TIMEOUT_MS = 10_000;

export const DEFAULT_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Safari/537.36";

function mergeAbortSignals(
  timeoutMs: number,
  externalSignal?: AbortSignal,
): AbortSignal {
  const timeoutSignal = AbortSignal.timeout(timeoutMs);
  if (!externalSignal) {
    return timeoutSignal;
  }

  if (typeof AbortSignal.any === "function") {
    return AbortSignal.any([timeoutSignal, externalSignal]);
  }

  // Fallback for Node 18 where AbortSignal.any is unavailable
  const controller = new AbortController();
  const onAbort = () => {
    controller.abort(
      externalSignal.aborted ? externalSignal.reason : timeoutSignal.reason,
    );
  };

  if (externalSignal.aborted || timeoutSignal.aborted) {
    onAbort();
    return controller.signal;
  }

  externalSignal.addEventListener("abort", onAbort, { once: true });
  timeoutSignal.addEventListener("abort", onAbort, { once: true });
  return controller.signal;
}

export class HttpClient {
  private readonly fetchImpl: FetchLike;
  private readonly defaultTimeoutMs: number;
  readonly userAgent: string;

  constructor(options: HttpClientOptions = {}) {
    this.fetchImpl = options.fetch ?? globalThis.fetch.bind(globalThis);
    this.defaultTimeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.userAgent = options.userAgent ?? DEFAULT_USER_AGENT;
  }

  async request<T>(url: string, options: HttpRequestOptions = {}): Promise<T> {
    const method = options.method ?? "GET";
    const timeoutMs = options.timeoutMs ?? this.defaultTimeoutMs;
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      ...options.headers,
    };

    const init: RequestInit = {
      method,
      headers,
      signal: mergeAbortSignals(timeoutMs, options.signal),
    };

    if (options.body !== undefined && method !== "GET") {
      init.body =
        typeof options.body === "string"
          ? options.body
          : JSON.stringify(options.body);
    }

    let response: Response;
    try {
      response = await this.fetchImpl(url, init);
    } catch (error) {
      throw new EndfieldHttpError(
        `Request failed for ${method} ${url}: ${error instanceof Error ? error.message : String(error)}`,
        {
          status: 0,
          statusText: "NETWORK_ERROR",
          url,
          cause: error,
        },
      );
    }

    const rawText = await response.text();
    let parsed: unknown;
    if (rawText.length > 0) {
      try {
        parsed = JSON.parse(rawText);
      } catch (error) {
        if (!response.ok) {
          throw new EndfieldHttpError(
            `HTTP ${response.status} ${response.statusText} for ${method} ${url}`,
            {
              status: response.status,
              statusText: response.statusText,
              url,
              responseBody: rawText,
              cause: error,
            },
          );
        }

        throw new EndfieldHttpError(
          `Invalid JSON response from ${method} ${url}`,
          {
            status: response.status,
            statusText: response.statusText,
            url,
            responseBody: rawText,
            cause: error,
          },
        );
      }
    }

    if (!response.ok) {
      throw new EndfieldHttpError(
        `HTTP ${response.status} ${response.statusText} for ${method} ${url}`,
        {
          status: response.status,
          statusText: response.statusText,
          url,
          responseBody: parsed ?? rawText,
        },
      );
    }

    return parsed as T;
  }

  get<T>(
    url: string,
    options: Omit<HttpRequestOptions, "method" | "body"> = {},
  ): Promise<T> {
    return this.request<T>(url, { ...options, method: "GET" });
  }

  post<T>(
    url: string,
    body?: unknown,
    options: Omit<HttpRequestOptions, "method" | "body"> = {},
  ): Promise<T> {
    return this.request<T>(url, { ...options, method: "POST", body });
  }
}
