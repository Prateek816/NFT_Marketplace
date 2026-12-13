// Thin fetch wrapper. Every API response is { ok, data } or { ok:false, error }.
async function request(method, path, body) {
  let res;
  try {
    res = await fetch(path, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw Object.assign(new Error('Cannot reach the CoreForge server. Is it running?'), { code: 'NETWORK' });
  }
  let json;
  try { json = await res.json(); } catch { json = null; }
  if (!json || json.ok !== true) {
    const e = json?.error ?? { code: 'HTTP_' + res.status, message: 'Request failed (' + res.status + ')' };
    throw Object.assign(new Error(e.message), { code: e.code, details: e.details });
  }
  return json.data;
}

export const api = {
  get: (path) => request('GET', path),
  post: (path, body) => request('POST', path, body ?? {}),
};
