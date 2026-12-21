import { expect, it } from 'vitest';
import { choice, host, invoke, issue, now, page, recent, sample, start, storage } from './forge';
import { handler } from '../src';

it('T09/T17 uses the runtime principal, ignores spoofed context identity and exposes no diagnostics', async () => {
  const context = { accountId: 'spoof' };
  const call = { functionKey: 'discover', payload: recent };
  expect(await handler({ call, context })).toEqual({ ok: false, code: 'AUTH' });
  for (const functionKey of ['probe', 'checkHost']) {
    await expect(invoke(functionKey, {})).rejects.toThrow('no definition');
  }
  expect(host.request).not.toHaveBeenCalled();
});

it('T09/T21 returns just the early timeline until a committed, reauthorized reveal', async () => {
  const slot = await start();
  const discovery = await invoke('open', slot);
  const rows = page.comments.map((row, index) => ({
    id: index < 2 ? 'E' + (index + 1) : 'L' + (index - 1),
    text: row.body.content[0]!.content[0]!.text, at: new Date(row.created).toISOString(),
  }));
  expect(discovery).toStrictEqual({ ok: true, value: {
    case: { index: 0, cutoff: rows[1]!.at, evidence: rows.slice(0, 2) },
  } });
  const revealed = await invoke('reveal', { ...slot, ...choice });
  expect(revealed).toStrictEqual({ ok: true, value: {
    index: 0, later: rows.slice(2), issueKey: issue.key, omitted: false, lens: 'repeat', compareWithFirst: false,
  } });
  expect(await invoke('reveal', { ...slot, ...choice })).toStrictEqual(revealed);
  expect(await invoke('reveal', { ...slot, ...choice, move: 'hold' })).toEqual({ ok: false, code: 'CONFLICT' });
  expect(host.request.mock.calls.map(([path]) => path)).toEqual([
    '/rest/api/3/search/jql', '/rest/api/3/issue/1005/comment?startAt=0&maxResults=30',
    ...Array(5).fill(['/rest/api/3/issue/1005?fields=project,status,updated,security',
      '/rest/api/3/issue/1005/comment?startAt=0&maxResults=30']).flat(),
  ]);
  expect(storage.size).toBe(2);
  const serialized = JSON.stringify([...storage]);
  expect(serialized).not.toContain(slot.sessionId);
  expect(serialized).not.toMatch(/canary|customer|parcel|HIDDEN|verify|keep|body|evidence/);
  expect(host.set.mock.calls[0]?.[2]).toEqual({ keyPolicy: 'FAIL_IF_EXISTS', ttl: { unit: 'MINUTES', value: 30 } });
});

it('T22 uses the same server path for all five samples without calling Jira', async () => {
  const result = await invoke('discover', sample);
  expect(result).toMatchObject({ ok: true, value: {
    source: 'sample', count: 5, expiresAt: new Date(now + 1_800_000).toISOString(),
  } });
  const first = await start(sample);
  for (let index = 0; index < 5; index++) {
    const slot = { ...first, index };
    expect(await invoke('open', slot)).toMatchObject({ ok: true, value: { case: { index } } });
    const result = await invoke('reveal', { ...slot, ...choice, pin: 'E1' });
    expect(result).toMatchObject({ ok: true, value: { index, compareWithFirst: index === 1 } });
    expect(result).not.toHaveProperty('value.issueKey');
  }
  expect(host.request).not.toHaveBeenCalled();
});
