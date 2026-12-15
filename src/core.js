// What the app asks DI Decision (pdi) and how it shows the answer. No Forge imports here: the resolvers in
// index.js pass Forge's fetch and storage in, so this file runs and is tested under plain Node.
//
// pdi side (dbqm45/pdi, P9a): GET /api/v1/related?issue=KEY|page=ID and GET /api/v1/decisions for lists,
// POST /api/v1/drafts for "Record decision". Every call carries the personal token `pdi_pat_…` an admin saved in the
// app settings. A token is never logged, never sent anywhere but the pdi address saved next to it, and never shown
// again after saving.

/** @typedef {{ url: string, token: string }} Settings */
/** @typedef {(url: string, init: { method: string, headers: Record<string, string>, body?: string }) => Promise<{ status: number, json: () => Promise<any> }>} Fetch */

export const ISSUE = /^[A-Z][A-Z0-9_]{1,9}-[1-9][0-9]{0,8}$/;
export const PAGE = /^[1-9][0-9]{0,18}$/;
export const KINDS = ['product', 'technical', 'process', 'intent', 'other'];
export const LIMITS = { statement: 500, why: 2000, excerpt: 1000 };
const TOKEN = /^pdi_pat_[A-Za-z0-9_-]{16,200}$/;
const PROJECT = /^[a-z0-9][a-z0-9._-]{0,79}$/;

export class SettingsError extends Error {}
export class InputError extends Error {}

/** The pdi address (origin only, https) and the personal token, as an admin typed them. */
export function checkSettings(raw) {
  const url = String(raw?.url ?? '').trim().replace(/\/+$/, '');
  const token = String(raw?.token ?? '').trim();
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    throw new SettingsError('DI Decision address: a web address such as https://pdi.example.com');
  }
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.search || parsed.hash) {
    throw new SettingsError('DI Decision address: https, without a login, query or #');
  }
  if (!TOKEN.test(token)) {
    throw new SettingsError('Token: the personal token from the Connect page in DI Decision (pdi_pat_…)');
  }
  return { url: `${parsed.origin}${parsed.pathname.replace(/\/+$/, '')}`, token };
}

/** What the settings page may show back: the address and whether a token is saved, never the token. */
export const publicSettings = (s) => ({ url: s?.url ?? '', hasToken: Boolean(s?.token) });

const site = (siteUrl) => {
  const s = String(siteUrl ?? '').replace(/\/+$/, '');
  if (!/^https:\/\/[^\s/?#]+$/.test(s)) throw new InputError('the Atlassian site address is missing');
  return s;
};

/** The issue's address in the form pdi recognises (`/browse/KEY`). */
export function issueUrl(siteUrl, key) {
  if (!ISSUE.test(String(key))) throw new InputError('not a Jira issue key');
  return `${site(siteUrl)}/browse/${key}`;
}

/** The page's address in the form pdi recognises (`pageId=ID`). */
export function pageUrl(siteUrl, id) {
  if (!PAGE.test(String(id))) throw new InputError('not a Confluence page id');
  return `${site(siteUrl)}/wiki/pages/viewpage.action?pageId=${id}`;
}

/** The body of POST /api/v1/drafts, checked with the same limits pdi uses. */
export function draftBody(input, source) {
  const text = (name, required = true) => {
    const v = String(input?.[name] ?? '').replace(/\s+/g, ' ').trim();
    if (!v && required) throw new InputError(`${name === 'statement' ? 'What was decided' : 'Why'}: required`);
    if (v.length > LIMITS[name]) throw new InputError(`${name}: at most ${LIMITS[name]} characters`);
    return v;
  };
  const kind = input?.kind || 'product';
  if (!KINDS.includes(kind)) throw new InputError(`kind: one of ${KINDS.join(', ')}`);
  const excerpt = String(source.excerpt ?? '').replace(/\s+/g, ' ').trim().slice(0, LIMITS.excerpt);
  const project = String(input?.project ?? '').trim();
  if (project && !PROJECT.test(project)) throw new InputError('project: lowercase letters, digits, . _ -');
  return {
    statement: text('statement'),
    why: text('why'),
    kind,
    source: { kind: source.kind, url: source.url, ...(excerpt && { excerpt }) },
    ...(project && { project }),
  };
}

const MESSAGES = {
  unset: 'DI Decision is not connected yet. An admin sets the address and the token in the app settings.',
  401: 'DI Decision did not accept the token. An admin issues a new one on the Connect page and saves it here.',
  unreachable: 'DI Decision did not answer. Try again in a moment.',
};

/** One call to pdi; the answer or `{ error }` in words for the person, never with the token. */
export async function call(settings, fetch, path, body) {
  if (!settings?.url || !settings?.token) return { error: MESSAGES.unset };
  let res;
  try {
    res = await fetch(`${settings.url}/api/v1${path}`, {
      method: body ? 'POST' : 'GET',
      headers: {
        authorization: `Bearer ${settings.token}`,
        accept: 'application/json',
        ...(body && { 'content-type': 'application/json' }),
      },
      ...(body && { body: JSON.stringify(body) }),
    });
  } catch {
    return { error: MESSAGES.unreachable };
  }
  const json = await res.json().catch(() => ({}));
  if (res.status === 200) return json;
  if (res.status === 401) return { error: MESSAGES[401] };
  if (res.status === 400 || res.status === 403) {
    return { error: `DI Decision refused: ${String(json?.error ?? res.status).slice(0, 300)}` };
  }
  return { error: MESSAGES.unreachable };
}

const row = (d) => ({
  id: String(d.id ?? ''),
  statement: String(d.statement ?? ''),
  decidedAt: String(d.decided_at ?? ''),
  decidedBy: String(d.decided_by ?? ''),
  url: typeof d.url === 'string' && d.url.startsWith('https://') ? d.url : null,
});

/** The decisions and waiting drafts of an issue or a page, shaped for the panel and the macro. */
export async function related(settings, fetch, ref) {
  const query = ref.issue ? `issue=${encodeURIComponent(ref.issue)}` : `page=${encodeURIComponent(ref.page)}`;
  const answer = await call(settings, fetch, `/related?${query}&limit=20`);
  if (answer.error) return answer;
  return {
    decisions: (answer.decisions ?? []).map(row),
    count: Number(answer.count ?? 0),
    drafts: (answer.drafts ?? []).map(row),
    console: typeof answer.console === 'string' ? answer.console : null,
  };
}

/** The macro with filters: decisions in force of a project, a kind or with words, like the console list. */
export async function listing(settings, fetch, filters) {
  const q = new URLSearchParams({ status: 'recorded', limit: '20' });
  for (const name of ['project', 'kind', 'q']) {
    const v = String(filters?.[name] ?? '').trim();
    if (v) q.set(name, v.slice(0, 200));
  }
  const answer = await call(settings, fetch, `/decisions?${q}`);
  if (answer.error) return answer;
  return { decisions: (answer.decisions ?? []).map(row), count: Number(answer.count ?? 0), drafts: [], console: null };
}

/** "Record decision": a draft in pdi that a person approves in the console. */
export async function record(settings, fetch, body) {
  const answer = await call(settings, fetch, '/drafts', body);
  if (answer.error) return answer;
  return {
    draftId: String(answer.draft_id ?? ''),
    approveUrl: typeof answer.approve_url === 'string' && answer.approve_url.startsWith('https://') ? answer.approve_url : null,
    similar: (answer.similar ?? []).map(row).slice(0, 3),
  };
}
