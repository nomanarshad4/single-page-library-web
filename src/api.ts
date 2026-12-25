// TypeScript API helper for talking to the PHP + MySQL backend
// Run `npm run build` to compile this into js/api-client.js

interface ApiUser {
  id: number;
  name: string;
  email: string;
  picture: string;
  provider: 'google';
}

interface ApiBook {
  id: string;
  callNo: string;
  title: string;
  author: string;
  isbn: string;
  category: string;
  year: number;
  publisher: string;
  shelf: string;
  totalCopies: number;
  availableCopies: number;
  synopsis: string;
}

interface ApiBookInput {
  id?: string;
  callNo: string;
  title: string;
  author: string;
  isbn: string;
  category: string;
  year: number;
  publisher: string;
  shelf: string;
  totalCopies: number;
  synopsis: string;
}

interface ApiLoan {
  loanId: number;
  bookId: string;
  borrowedOn: string;
  dueDate: string;
  status: 'Active' | 'Returned';
  title?: string;
  author?: string;
  callNo?: string;
  isbn?: string;
}

type ActivityAction = 'read' | 'download';

interface ApiBaseResponse {
  ok: boolean;
  error?: string;
}

interface GoogleAuthResponse extends ApiBaseResponse {
  user?: ApiUser;
  token?: string;
}

interface BooksResponse extends ApiBaseResponse {
  books?: ApiBook[];
}

interface SingleBookResponse extends ApiBaseResponse {
  book?: ApiBook;
}

interface LoansResponse extends ApiBaseResponse {
  loans?: ApiLoan[];
}

interface HealthResponse extends ApiBaseResponse {
  status?: string;
  database?: string;
  books_count?: number;
}

interface ReturnResponse extends ApiBaseResponse {
  loanId?: number;
  bookId?: string;
  lateDays?: number;
  fineAmount?: number;
}

interface LabkafkaApiClient {
  getBaseUrl(): string;
  isEnabled(): boolean;
  getToken(): string | null;
  setToken(token: string | null): void;
  health(): Promise<HealthResponse>;
  googleSignIn(payload: { access_token?: string; credential?: string }): Promise<GoogleAuthResponse>;
  getMe(): Promise<GoogleAuthResponse>;
  logout(): Promise<ApiBaseResponse>;
  getBooks(): Promise<BooksResponse>;
  createBook(book: ApiBookInput): Promise<SingleBookResponse>;
  updateBook(book: ApiBookInput & { id: string }): Promise<SingleBookResponse>;
  deleteBook(id: string, pin: string): Promise<ApiBaseResponse & { deletedId?: string }>;
  getMyLoans(): Promise<LoansResponse>;
  checkoutLoans(bookIds: string[]): Promise<LoansResponse>;
  returnLoan(payload: { loanId?: number; bookId?: string }): Promise<ReturnResponse>;
  logActivity(action: ActivityAction, bookId?: string, details?: string): Promise<ApiBaseResponse>;
}

interface Window {
  LABKAFKA_API_BASE?: string;
  LabkafkaApi?: LabkafkaApiClient;
}

(function (global: Window) {
  'use strict';

  const TOKEN_KEY = 'labkafka_auth_token_v1';

  // Put your backend URL here when hosted (example: 'https://labkafka-library-api.onrender.com')
  const DEFAULT_API_BASE = '';

  function cleanUrl(url: string): string {
    return url.trim().replace(/\/+$/, '');
  }

  function getBaseUrl(): string {
    if (typeof global.LABKAFKA_API_BASE === 'string' && global.LABKAFKA_API_BASE.trim() !== '') {
      return cleanUrl(global.LABKAFKA_API_BASE);
    }
    try {
      const saved = localStorage.getItem('labkafka_api_base');
      if (saved && saved.trim() !== '') {
        return cleanUrl(saved);
      }
    } catch (_e) {
      // ignore storage errors
    }
    return cleanUrl(DEFAULT_API_BASE);
  }

  function isEnabled(): boolean {
    return getBaseUrl() !== '';
  }

  function getToken(): string | null {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch (_e) {
      return null;
    }
  }

  function setToken(token: string | null): void {
    try {
      if (token) {
        localStorage.setItem(TOKEN_KEY, token);
      } else {
        localStorage.removeItem(TOKEN_KEY);
      }
    } catch (_e) {
      // ignore storage errors
    }
  }

  async function request<T extends ApiBaseResponse>(
    path: string,
    method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
    body?: unknown
  ): Promise<T> {
    const base = getBaseUrl();
    if (!base) {
      return { ok: false, error: 'Backend URL is not set yet.' } as T;
    }

    const headers: Record<string, string> = { Accept: 'application/json' };
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }

    const token = getToken();
    if (token) {
      headers['Authorization'] = 'Bearer ' + token;
    }

    try {
      const res = await fetch(base + path, {
        method: method,
        headers: headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
        credentials: 'omit'
      });

      const data = (await res.json().catch(() => ({}))) as T;
      if (!res.ok) {
        if (res.status === 401) {
          setToken(null);
        }
        return {
          ...data,
          ok: false,
          error: data.error || ('Request failed (' + res.status + ')')
        } as T;
      }

      return data;
    } catch (_err) {
      return { ok: false, error: 'Could not reach backend server.' } as T;
    }
  }

  const client: LabkafkaApiClient = {
    getBaseUrl: getBaseUrl,
    isEnabled: isEnabled,
    getToken: getToken,
    setToken: setToken,

    health: function () {
      return request<HealthResponse>('/api/health.php', 'GET');
    },

    googleSignIn: async function (payload) {
      const res = await request<GoogleAuthResponse>('/api/auth.php?action=google', 'POST', payload);
      if (res.ok && res.token) {
        setToken(res.token);
      }
      return res;
    },

    getMe: function () {
      return request<GoogleAuthResponse>('/api/auth.php?action=me', 'GET');
    },

    logout: async function () {
      const res = await request<ApiBaseResponse>('/api/auth.php?action=logout', 'POST');
      setToken(null);
      return res;
    },

    getBooks: function () {
      return request<BooksResponse>('/api/books.php', 'GET');
    },

    createBook: function (book) {
      return request<SingleBookResponse>('/api/books.php', 'POST', book);
    },

    updateBook: function (book) {
      return request<SingleBookResponse>('/api/books.php', 'PUT', book);
    },

    deleteBook: function (id, pin) {
      return request<ApiBaseResponse & { deletedId?: string }>('/api/books.php', 'DELETE', { id: id, pin: pin });
    },

    getMyLoans: function () {
      return request<LoansResponse>('/api/loans.php', 'GET');
    },

    checkoutLoans: function (bookIds) {
      return request<LoansResponse>('/api/loans.php', 'POST', { bookIds: bookIds });
    },

    returnLoan: function (payload) {
      return request<ReturnResponse>('/api/loans.php', 'PATCH', payload);
    },

    logActivity: function (action, bookId, details) {
      return request<ApiBaseResponse>('/api/activity.php', 'POST', {
        action: action,
        bookId: bookId || '',
        details: details || ''
      });
    }
  };

  global.LabkafkaApi = client;
})(window);
