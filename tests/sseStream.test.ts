import assert from 'node:assert/strict';
import test from 'node:test';
import { readSseStream } from '../src/lib/sseStream';

test('readSseStream propagates errors thrown by event handlers instead of swallowing them', async () => {
  const response = new Response(
    'event: error\ndata: {"error":"Coach Sunny is momentarily unavailable."}\n\n',
    {
      status: 200,
      headers: { 'Content-Type': 'text/event-stream' },
    }
  );

  await assert.rejects(
    readSseStream(response, (eventName, payload) => {
      if (eventName === 'error' && typeof payload.error === 'string') {
        throw new Error(payload.error);
      }
    }),
    /Coach Sunny is momentarily unavailable\./
  );
});

test('readSseStream processes valid events after malformed JSON and flushes trailing blocks without final blank line', async () => {
  const events: Array<{ eventName: string; payload: Record<string, unknown> }> = [];
  const response = new Response(
    'event: broken\ndata: {not-valid-json\n\nevent: replyDelta\ndata: {"delta":"Hello Paracleta!"}\n\nevent: done\ndata: {"ok":true}',
    {
      status: 200,
      headers: { 'Content-Type': 'text/event-stream' },
    }
  );

  await readSseStream(response, (eventName, payload) => {
    events.push({ eventName, payload });
  });

  assert.deepEqual(events, [
    { eventName: 'replyDelta', payload: { delta: 'Hello Paracleta!' } },
    { eventName: 'done', payload: { ok: true } },
  ]);
});
