// Resolvers: what the UI Kit screens call through `invoke`. Forge gives each call the context of the module it came
// from (issue key, page id, selected text, module key); the screens send only what a person typed.
import api from '@forge/api';
import { kvs } from '@forge/kvs';
import Resolver from '@forge/resolver';
import {
  InputError,
  SettingsError,
  checkSettings,
  draftBody,
  issueUrl,
  listing,
  pageUrl,
  publicSettings,
  record,
  related,
} from './core.js';

const SETTINGS = 'pdi-settings';
// Only the admin pages may read or change the settings (Forge shows them to site and product admins only).
const ADMIN_MODULES = new Set(['di-settings-jira', 'di-settings-confluence']);

const fetch = (url, init) => api.fetch(url, init);
const settings = async () => (await kvs.getSecret(SETTINGS)) ?? null;
const ext = (req) => req.context?.extension ?? {};
const siteOf = (req) => req.payload?.siteUrl;

const resolver = new Resolver();

resolver.define('getSettings', async (req) => {
  if (!ADMIN_MODULES.has(req.context?.moduleKey)) return { error: 'Only the app settings page reads the settings.' };
  return publicSettings(await settings());
});

resolver.define('saveSettings', async (req) => {
  if (!ADMIN_MODULES.has(req.context?.moduleKey)) return { error: 'Only the app settings page changes the settings.' };
  try {
    const saved = checkSettings(req.payload);
    await kvs.setSecret(SETTINGS, saved);
    return publicSettings(saved);
  } catch (e) {
    if (e instanceof SettingsError) return { error: e.message };
    throw e;
  }
});

// Jira issue panel: decisions linked to this issue.
resolver.define('issueDecisions', async (req) => {
  const key = ext(req).issue?.key;
  if (!key) return { error: 'Open an issue to see its decisions.' };
  return related(await settings(), fetch, { issue: key });
});

// Confluence macro: decisions of this page, or the list the macro's filters ask for.
resolver.define('pageDecisions', async (req) => {
  const raw = ext(req).config ?? {};
  const config = { ...raw, kind: typeof raw.kind === 'object' ? raw.kind?.value : raw.kind };
  if (config.project || config.kind || config.q) return listing(await settings(), fetch, config);
  const id = ext(req).content?.id;
  if (!id) return { error: 'Put the macro on a page to see its decisions.' };
  return related(await settings(), fetch, { page: String(id) });
});

// What the record window starts with: the text a person selected in Confluence, nothing in Jira.
resolver.define('recordStart', async (req) => ({
  statement: String(ext(req).selectedText ?? '').slice(0, 500),
  where: ext(req).issue?.key ? 'jira' : 'confluence',
}));

// "Record decision" from a Jira issue or from text selected on a Confluence page: a draft to approve in pdi.
resolver.define('recordDecision', async (req) => {
  try {
    const e = ext(req);
    const source = e.issue?.key
      ? { kind: 'jira', url: issueUrl(siteOf(req), e.issue.key) }
      : { kind: 'confluence', url: pageUrl(siteOf(req), e.content?.id), excerpt: e.selectedText };
    return record(await settings(), fetch, draftBody(req.payload, source));
  } catch (err) {
    if (err instanceof InputError) return { error: err.message };
    throw err;
  }
});

export const handler = resolver.getDefinitions();
