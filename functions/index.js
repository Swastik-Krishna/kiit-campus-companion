const { initializeApp } = require('firebase-admin/app');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const { onDocumentCreated } = require('firebase-functions/v2/firestore');
const { createHash } = require('node:crypto');

initializeApp();
const db = getFirestore();

exports.notifyNewEvent = onDocumentCreated({ document: 'eventAnnouncements/{eventId}', timeoutSeconds: 540, retry: true }, async (event) => {
  const notice = event.data?.data();
  if (!notice || typeof notice.title !== 'string' || typeof notice.venue !== 'string') return;
  const eventId = event.params.eventId;
  const edition = await db.collection('events').doc(eventId).get();
  if (!edition.exists || edition.data().status === 'completed' || edition.data().endAt?.toMillis() <= Date.now()) return;
  const snapshot = await db.collectionGroup('eventPushTokens').get();
  const tokens = new Map();
  for (const item of snapshot.docs) {
    const token = item.data().token;
    if (typeof token === 'string' && /^(ExpoPushToken|ExponentPushToken)\[[A-Za-z0-9_-]+\]$/.test(token)) {
      tokens.set(token, [...(tokens.get(token) ?? []), item.ref]);
    }
  }
  const entries = [...tokens.entries()];
  for (let offset = 0; offset < entries.length; offset += 100) {
    const candidates = entries.slice(offset, offset + 100).map(([token, refs]) => {
      const hash = createHash('sha256').update(token).digest('hex');
      return { token, refs, delivery: db.collection('eventPushDispatches').doc(eventId).collection('tokens').doc(hash) };
    });
    // Claim the batch atomically so duplicate triggers do not send it twice.
    const claimed = await db.runTransaction(async (transaction) => {
      const snapshots = await transaction.getAll(...candidates.map(({ delivery }) => delivery));
      const fresh = candidates.filter((_, index) => !snapshots[index].exists);
      for (const item of fresh) transaction.create(item.delivery, { status: 'claimed', createdAt: FieldValue.serverTimestamp() });
      return fresh;
    });
    if (!claimed.length) continue;
    try {
      const response = await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(claimed.map(({ token }) => ({
          to: token, title: 'New campus event', body: notice.title + ' · ' + notice.venue,
          sound: 'default', channelId: 'campus-reminders', data: { kind: 'event-announcement', eventId },
        }))),
      });
      if (!response.ok) throw new Error('Expo push returned HTTP ' + response.status);
      const result = await response.json();
      for (const [index, item] of claimed.entries()) {
        const ticket = result.data?.[index];
        await item.delivery.update({ status: ticket?.status === 'ok' ? 'accepted' : 'failed' });
        if (ticket?.details?.error === 'DeviceNotRegistered') {
          await Promise.all(item.refs.map((ref) => db.runTransaction(async (transaction) => {
            const current = await transaction.get(ref);
            if (current.data()?.token === item.token) transaction.delete(ref);
          })));
        }
      }
    } catch (error) {
      // A network timeout may have reached Expo, so avoid blind duplicate delivery.
      await Promise.all(claimed.map(({ delivery }) => delivery.update({ status: 'unknown' })));
      console.error('Event push delivery could not be confirmed', eventId, error.message);
    }
  }
});
