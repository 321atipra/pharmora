import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

type QueryValue = string | number | boolean | null | undefined;

/**
 * Thin wrapper over HttpClient for the Pharmora API. Every call returns a
 * Promise so services can `await` it and only update their cache once the
 * server has accepted the change.
 */
@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiUrl;

  get<T>(path: string, query?: Record<string, QueryValue>): Promise<T> {
    return firstValueFrom(
      this.http.get<T>(this.url(path), { params: toParams(query) }),
    );
  }

  post<T>(path: string, body: unknown = {}): Promise<T> {
    return firstValueFrom(this.http.post<T>(this.url(path), clean(body)));
  }

  put<T>(path: string, body: unknown): Promise<T> {
    return firstValueFrom(this.http.put<T>(this.url(path), clean(body)));
  }

  delete(path: string): Promise<void> {
    return firstValueFrom(this.http.delete<void>(this.url(path)));
  }

  private url(path: string): string {
    return `${this.base}/${path.replace(/^\//, '')}`;
  }
}

function toParams(query?: Record<string, QueryValue>): HttpParams {
  let params = new HttpParams();
  for (const [k, v] of Object.entries(query ?? {})) {
    if (v !== null && v !== undefined && v !== '') params = params.set(k, String(v));
  }
  return params;
}

/**
 * Drops empty strings and nulls from a request body (the API treats a missing
 * optional field as "not given" but rejects "" for emails, dates, etc.).
 */
export function clean(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(clean);
  if (value && typeof value === 'object' && !(value instanceof Date)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      if (v === '' || v === null || v === undefined) continue;
      out[k] = clean(v);
    }
    return out;
  }
  return value;
}

/** The server's message for a failed call, ready for a toast. */
export function apiError(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) return 'Cannot reach the server. Is the backend running?';
    const body = error.error as { message?: string | string[] } | null;
    const msg = body?.message;
    if (Array.isArray(msg)) return msg.join(' ');
    if (msg) return msg;
    return `${error.status} ${error.statusText}`;
  }
  return error instanceof Error ? error.message : 'Something went wrong.';
}

/** null → '' for text fields the screens expect as strings. */
export const str = (v: string | null | undefined): string => v ?? '';
