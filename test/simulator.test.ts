import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { outcomeOf } from '../src/domain/dispute';
import { parsePaystackEvent } from '../src/domain/paystack';
import {
  buildPaystackDisputeEvent,
  newSimDispute,
  simDisputeFromSnapshot,
} from '../src/domain/simulator';

const CREATED = new Date('2026-12-02T09:00:00.000Z');
const LATER = new Date('2026-12-02T11:00:00.000Z');

function parsed(body: string) {
  const result = parsePaystackEvent(body);
  assert.ok(result.ok);
  return result.event;
}

describe('simulator', () => {
  it('rebuilds a stored test dispute so it can be resolved later', () => {
    const original = newSimDispute(CREATED, 7, 123_456_789);
    const created = parsed(buildPaystackDisputeEvent(original, 'create', CREATED));

    const rebuilt = simDisputeFromSnapshot(created.snapshot, CREATED.toISOString());
    assert.deepEqual(rebuilt, original);

    const resolved = parsed(buildPaystackDisputeEvent(rebuilt, 'resolve-timeout', LATER));
    assert.equal(resolved.kind, 'resolved');
    assert.equal(resolved.snapshot.providerDisputeId, created.snapshot.providerDisputeId);
    assert.equal(resolved.snapshot.transactionReference, original.reference);
    assert.equal(resolved.snapshot.dueAt, original.dueAt);
    assert.equal(outcomeOf(resolved.snapshot), 'lost');
    assert.notEqual(resolved.dedupeKey, created.dedupeKey);
  });

  it('refuses disputes that did not come from the simulator', () => {
    const created = parsed(
      buildPaystackDisputeEvent(newSimDispute(CREATED, 7, 42), 'create', CREATED),
    );
    const live = { ...created.snapshot, mode: 'live' as const };
    assert.equal(simDisputeFromSnapshot(live, CREATED.toISOString()), null);
  });
});
