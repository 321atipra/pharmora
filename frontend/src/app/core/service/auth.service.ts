import { Injectable, computed, inject, signal } from '@angular/core';
import { ApiService } from './api.service';
import { DataSyncService } from './data-sync.service';

const TOKEN_KEY = 'pharmora_auth_token';
const USER_KEY = 'pharmora_auth_user';

/** The signed-in user as the API returns it. */
export interface AuthUserProfile {
  id: number;
  name: string;
  code: string;
  email: string;
  phone: string | null;
}

/** Login against the Pharmora API; the token is kept in localStorage. */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(ApiService);
  private readonly sync = inject(DataSyncService);

  private readonly _token = signal<string | null>(this.readStorage(TOKEN_KEY));
  private readonly _user = signal<AuthUserProfile | null>(this.readUser());

  readonly token = this._token.asReadonly();
  readonly user = this._user.asReadonly();
  readonly userName = computed(() => this._user()?.name ?? null);
  readonly isAuthenticated = computed(() => !!this._token());

  /** Signs in with an email or user code. Throws the API error on failure. */
  async login(login: string, password: string): Promise<void> {
    const res = await this.api.post<{ token: string; user: AuthUserProfile }>(
      'auth/login',
      { email: login.trim(), password },
    );
    this.writeStorage(TOKEN_KEY, res.token);
    this.writeStorage(USER_KEY, JSON.stringify(res.user));
    this._token.set(res.token);
    this._user.set(res.user);
  }

  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    await this.api.post('auth/change-password', { currentPassword, newPassword });
  }

  logout(): void {
    this.sync.reset();
    this.removeStorage(TOKEN_KEY);
    this.removeStorage(USER_KEY);
    this._token.set(null);
    this._user.set(null);
  }

  private readUser(): AuthUserProfile | null {
    const raw = this.readStorage(USER_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as AuthUserProfile;
    } catch {
      return null;
    }
  }

  private readStorage(key: string): string | null {
    try {
      return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
    } catch {
      return null;
    }
  }

  private writeStorage(key: string, value: string): void {
    try {
      localStorage?.setItem(key, value);
    } catch {
      /* storage unavailable (private mode) — session-only login */
    }
  }

  private removeStorage(key: string): void {
    try {
      localStorage?.removeItem(key);
    } catch {
      /* ignore */
    }
  }
}
