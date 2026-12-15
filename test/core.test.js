import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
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
} from '../src/core.js';

const TOKEN = 'pdi_pat_abcdefghijklmnop1234';
const SETTINGS = { url: 'https://pdi.example.com', token: TOKEN };
const SITE = 'https://acme.atlassian.net';

/** A fake Forge fetch that records calls and answers with `status` and `body`. */
function pdi(status, body) {
  const calls = [];
  const fetch = async (url, init) => {
    calls.push({ url, init });
    if (status === 'down') throw new Error('egress refused');
    return { status, json: async () => body };
  };
  return { calls, fetch };
}

describe('settings', () => {
  it('keep the https origin and the token, and show back only whether a token is saved', () => {
    const s = checkSettings({ url: ' https://pdi.example.com/ ', token: ` ${TOKEN} ` });
    assert.deepEqual(s, SETTINGS);
    assert.deepEqual(publicSettings(s), { url: 'https://pdi.example.com', hasToken: true });
    assert.ok(!JSON.stringify(publicSettings(s)).includes('pdi_pat_'));
  });

  it('refuse plain http, a login in the address, a query, and a token that is not personal', () => {
    for (const raw of [
      { url: 'http://pdi.example.com', token: TOKEN },
      { url: 'https://u:p@pdi.example.com', token: TOKEN },
      { url: 'https://pdi.example.com?x=1', token: TOKEN },
      { url: 'nope', token: TOKEN },
      { url: 'https://pdi.example.com', token: 'eyJhbGciOi.suite.token' },
    ]) {
      assert.throws(() => checkSettings(raw), SettingsError);
    }
  });
});

describe('links back to Jira and Confluence', () => {
  it('use the forms pdi recognises', () => {
    assert.equal(issueUrl(`${SITE}/`, 'PAY-12'), `${SITE}/browse/PAY-12`);
    assert.equal(pageUrl(SITE, '4242'), `${SITE}/wiki/pages/viewpage.action?pageId=4242`);
    assert.throws(() => issueUrl(SITE, 'pay-12'), InputError);
    assert.throws(() => pageUrl('http://acme.atlassian.net', '1'), InputError);
  });
});

describe('the draft body', () => {
  it('carries what was decided, why, the kind and where it came from', () => {
    const body = draftBody(
      { statement: '  Queue in Postgres ', why: 'One database less.', kind: 'technical', project: 'shop' },
      { kind: 'confluence', url: pageUrl(SITE, '4242'), excerpt: 'we go with  Postgres' },
    );
    assert.deepEqual(body, {
      statement: 'Queue in Postgres',
      why: 'One database less.',
      kind: 'technical',
      source: { kind: 'confluence', url: `${SITE}/wiki/pages/viewpage.action?pageId=4242`, excerpt: 'we go with Postgres' },
      project: 'shop',
    });
  });

  it('refuses an empty field, a long one, an unknown kind and a bad project', () => {
    const source = { kind: 'jira', url: issueUrl(SITE, 'PAY-1') };
    for (const input of [
      { statement: ' ', why: 'W' },
      { statement: 'S', why: 'x'.repeat(2001) },
      { statement: 'S', why: 'W', kind: 'gate' },
      { statement: 'S', why: 'W', project: 'Shop Front' },
    ]) {
      assert.throws(() => draftBody(input, source), InputError);
    }
  });
});

describe('calls to DI Decision', () => {
  it('ask for the issue\'s decisions with the token, and keep only https links', async () => {
    const { calls, fetch } = pdi(200, {
      decisions: [{ id: 'DEC-7', statement: 'Queue in Postgres', decided_at: '2026-12-01', url: 'https://pdi.example.com/decisions/DEC-7' }],
      count: 1,
      drafts: [{ id: 'DRF-3', statement: 'Retry twice', url: 'javascript:alert(1)' }],
      console: 'https://pdi.example.com/decisions',
    });
    const answer = await related(SETTINGS, fetch, { issue: 'PAY-12' });

    assert.equal(calls[0].url, 'https://pdi.example.com/api/v1/related?issue=PAY-12&limit=20');
    assert.equal(calls[0].init.headers.authorization, `Bearer ${TOKEN}`);
    assert.equal(answer.decisions[0].url, 'https://pdi.example.com/decisions/DEC-7');
    assert.equal(answer.drafts[0].url, null);
  });

  it('send the filters of the macro to the decision list', async () => {
    const { calls, fetch } = pdi(200, { decisions: [], count: 0 });
    await listing(SETTINGS, fetch, { project: 'shop', kind: 'technical', q: '' });
    assert.equal(calls[0].url, 'https://pdi.example.com/api/v1/decisions?status=recorded&limit=20&project=shop&kind=technical');
  });

  it('record a draft and give back its number and approval link', async () => {
    const { calls, fetch } = pdi(200, { draft_id: 'DRF-9', approve_url: 'https://pdi.example.com/drafts/DRF-9', similar: [] });
    const body = draftBody({ statement: 'S', why: 'W' }, { kind: 'jira', url: issueUrl(SITE, 'PAY-1') });
    const answer = await record(SETTINGS, fetch, body);

    assert.equal(calls[0].init.method, 'POST');
    assert.deepEqual(JSON.parse(calls[0].init.body), body);
    assert.deepEqual(answer, { draftId: 'DRF-9', approveUrl: 'https://pdi.example.com/drafts/DRF-9', similar: [] });
  });

  it('say what went wrong in words, never with the token', async () => {
    /** @type {Array<[any, any, RegExp]>} */
    const cases = [
      [null, 'down', /not connected/],
      [SETTINGS, 401, /did not accept the token/],
      [SETTINGS, 403, /refused: This token reads only/],
      [SETTINGS, 400, /refused: kind/],
      [SETTINGS, 500, /did not answer/],
      [SETTINGS, 'down', /did not answer/],
    ];
    for (const [settings, status, text] of cases) {
      const error = { 403: 'This token reads only', 400: 'kind: one of …' }[status];
      const answer = await record(settings, pdi(status, error ? { error } : {}).fetch, {});
      assert.match(answer.error, text);
      assert.ok(!answer.error.includes(TOKEN));
    }
  });
});
