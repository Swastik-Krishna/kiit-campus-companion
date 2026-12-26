import test from 'node:test';
import assert from 'node:assert/strict';
import { operation } from './server.mjs';

test('nested query preserves filters', () => {
  const [route, body] = operation('demo-app', { action: 'list', parts: ['users','u','notes'], filters: [
    { field: 'subject', op: '==', value: { stringValue: 'Math' } }
  ] });
  assert.ok(route.endsWith('/users/u:runQuery'));
  assert.equal(body.structuredQuery.from[0].collectionId, 'notes');
  assert.equal(body.structuredQuery.where.compositeFilter.filters[0].fieldFilter.op, 'EQUAL');
});

test('reject invalid paths and actions', () => {
  for (const parts of [['users'], ['users','..'], ['users','a/b'], []])
    assert.throws(() => operation('demo-app', { action: 'get', parts }));
  assert.throws(() => operation('demo-app', { action: 'other' }));
});

test('partial updates preserve transaction and server time', () => {
  const [, body] = operation('demo-app', { action: 'commit', transaction: 'tx', writes: [
    { kind: 'update', parts: ['events','id'], fields: { title: { stringValue: 'Meet' } }, timestamps: ['publishedAt'] }
  ] });
  assert.equal(body.transaction, 'tx');
  assert.equal(body.writes[0].updateMask.fieldPaths[0], 'title');
  assert.equal(body.writes[0].updateTransforms[0].setToServerValue, 'REQUEST_TIME');
  assert.equal(body.writes[0].currentDocument.exists, true);
});
