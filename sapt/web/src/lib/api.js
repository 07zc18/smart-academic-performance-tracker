const BASE = (
  import.meta.env.VITE_API_URL || 'http://localhost:5000/api'
).replace(/\/$/, '');

export const token = () => localStorage.getItem('sapt_token');

export async function api(path, options = {}) {
  const headers = {
    ...(options.headers || {}),
    ...(token()
      ? { Authorization: `Bearer ${token()}` }
      : {})
  };

  const isFormData = options.body instanceof FormData;

  if (!isFormData && options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(`${BASE}${path}`, {
    ...options,
    headers
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || 'Request failed.');
  }

  return data;
}
