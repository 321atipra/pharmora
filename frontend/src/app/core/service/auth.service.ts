import { Injectable, computed, signal } from '@angular/core';

const TOKEN_KEY = 'medico_auth_token';
const USER_KEY = 'medico_auth_user';

/**
 * Prototype auth service — no backend.
 * Stores a mock token in localStorage and exposes signal-based state.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly _token = signal<string | null>(this.readStorage(TOKEN_KEY));
  private readonly _userName = signal<string | null>(
    this.readStorage(USER_KEY),
  );

  readonly token = this._token.asReadonly();
  readonly userName = this._userName.asReadonly();
  readonly isAuthenticated = computed(() => !!this._token());

  /** Mock login — accepts any non-empty credentials. */
  login(userName: string): void {
    const token = `mock-token-${Date.now()}`;
    this.writeStorage(TOKEN_KEY, token);
    this.writeStorage(USER_KEY, userName);
    this._token.set(token);
    this._userName.set(userName);
  }

  logout(): void {
    this.removeStorage(TOKEN_KEY);
    this.removeStorage(USER_KEY);
    this._token.set(null);
    this._userName.set(null);
  }

  private readStorage(key: string): string | null {
    try {
      return typeof localStorage !== 'undefined'
        ? localStorage.getItem(key)
        : null;
    } catch {
      return null;
    }
  }

  private writeStorage(key: string, value: string): void {
    try {
      localStorage?.setItem(key, value);
    } catch {
      /* ignore — prototype */
    }
  }

  private removeStorage(key: string): void {
    try {
      localStorage?.removeItem(key);
    } catch {
      /* ignore — prototype */
    }
  }
}
