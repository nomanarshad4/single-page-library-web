"use strict";
// TypeScript API helper for talking to the PHP + MySQL backend
// Run `npm run build` to compile this into js/api-client.js
(function (global) {
    'use strict';
    const TOKEN_KEY = 'labkafka_auth_token_v1';
    // Put your backend URL here when hosted (example: 'https://labkafka-library-api.onrender.com')
    const DEFAULT_API_BASE = '';
    function cleanUrl(url) {
        return url.trim().replace(/\/+$/, '');
    }
    function getBaseUrl() {
        if (typeof global.LABKAFKA_API_BASE === 'string' && global.LABKAFKA_API_BASE.trim() !== '') {
            return cleanUrl(global.LABKAFKA_API_BASE);
        }
        try {
            const saved = localStorage.getItem('labkafka_api_base');
            if (saved && saved.trim() !== '') {
                return cleanUrl(saved);
            }
        }
        catch (_e) {
            // ignore storage errors
        }
        return cleanUrl(DEFAULT_API_BASE);
    }
    function isEnabled() {
        return getBaseUrl() !== '';
    }
    function getToken() {
        try {
            return localStorage.getItem(TOKEN_KEY);
        }
        catch (_e) {
            return null;
        }
    }
    function setToken(token) {
        try {
            if (token) {
                localStorage.setItem(TOKEN_KEY, token);
            }
            else {
                localStorage.removeItem(TOKEN_KEY);
            }
        }
        catch (_e) {
            // ignore storage errors
        }
    }
    async function request(path, method, body) {
        const base = getBaseUrl();
        if (!base) {
            return { ok: false, error: 'Backend URL is not set yet.' };
        }
        const headers = { Accept: 'application/json' };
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
            const data = (await res.json().catch(() => ({})));
            if (!res.ok) {
                if (res.status === 401) {
                    setToken(null);
                }
                return Object.assign(Object.assign({}, data), { ok: false, error: data.error || ('Request failed (' + res.status + ')') });
            }
            return data;
        }
        catch (_err) {
            return { ok: false, error: 'Could not reach backend server.' };
        }
    }
    const client = {
        getBaseUrl: getBaseUrl,
        isEnabled: isEnabled,
        getToken: getToken,
        setToken: setToken,
        health: function () {
            return request('/api/health.php', 'GET');
        },
        googleSignIn: async function (payload) {
            const res = await request('/api/auth.php?action=google', 'POST', payload);
            if (res.ok && res.token) {
                setToken(res.token);
            }
            return res;
        },
        getMe: function () {
            return request('/api/auth.php?action=me', 'GET');
        },
        logout: async function () {
            const res = await request('/api/auth.php?action=logout', 'POST');
            setToken(null);
            return res;
        },
        getBooks: function () {
            return request('/api/books.php', 'GET');
        },
        createBook: function (book) {
            return request('/api/books.php', 'POST', book);
        },
        updateBook: function (book) {
            return request('/api/books.php', 'PUT', book);
        },
        deleteBook: function (id, pin) {
            return request('/api/books.php', 'DELETE', { id: id, pin: pin });
        },
        getMyLoans: function () {
            return request('/api/loans.php', 'GET');
        },
        checkoutLoans: function (bookIds) {
            return request('/api/loans.php', 'POST', { bookIds: bookIds });
        },
        returnLoan: function (payload) {
            return request('/api/loans.php', 'PATCH', payload);
        },
        logActivity: function (action, bookId, details) {
            return request('/api/activity.php', 'POST', {
                action: action,
                bookId: bookId || '',
                details: details || ''
            });
        }
    };
    global.LabkafkaApi = client;
})(window);
