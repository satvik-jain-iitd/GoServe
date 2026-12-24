// The push part of the service worker, as source text (CR-0175, 24 Dec 2026). vite.config.ts writes it to dist/push-sw.js with this project's address and public keys; the generated
// worker loads it with importScripts. One worker for each of our four apps: its address (/kitchen/, /rider/, ...) says which one it is, so an alert carries that app's icon and name.
// The server decides who, when, how loud and with which words (supabase/migrations/20261225180000_notices.sql). This part shows the message, says "heard", and does the one thing of a button.
// Rules here: old news never covers new · a message always shows something (a browser asks for that) · a ring sounds until it is answered · a button that failed says so.
export const pushWorkerSource = (supabaseUrl: string, anonKey: string, vapidKey = ""): string => `
var GS_APP = (/\\/(customer|kitchen|rider|admin)\\/$/.exec(self.registration.scope || '') || [])[1] || 'customer';
var GS_ACTS = { ok: 1, ready: 1, coming: 1, on_it: 1, good: 1, not_good: 1, tell_open: 1 };   // what the server does for one tap, with the receipt that came in the message; every other button opens the app
var GS_AGAIN = [5000, 5000];   // a ring sounds three times for each message; the server sends the next one after 15 seconds
function gsWait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function gsCall(name, body) {
  return fetch(${JSON.stringify(supabaseUrl + "/rest/v1/rpc/")} + name, { method: 'POST', headers: { apikey: ${JSON.stringify(anonKey)}, Authorization: ${JSON.stringify("Bearer " + anonKey)}, 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    .then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
}
// The newest message of each place on the phone, kept also when the alert was wiped away.
function gsKey(tag) { return '/gs-told/' + encodeURIComponent(tag); }
async function gsNewest(tag) { try { var r = await (await caches.open('gs-told')).match(gsKey(tag)); return r ? await r.json() : null; } catch (e) { return null; } }
async function gsKeep(m) { try { await (await caches.open('gs-told')).put(gsKey(m.tag), new Response(JSON.stringify(m))); } catch (e) { /* storage full: only the order of the messages is lost */ } }
function gsPath(u) { return typeof u === 'string' && /^\\/(?![\\/\\\\])/.test(u) ? u : '/' + GS_APP + '/'; }   // only a path of this site
function gsShow(m, quiet) {
  var ring = m.level === 'ring' && !m.stop;
  quiet = quiet || m.level === 'silent' || !!m.stop;
  return self.registration.showNotification(m.title, {
    body: m.body || '', tag: m.tag, icon: '/icons/' + GS_APP + '-192.png', badge: '/icons/badge-96.png', image: m.photo && { open: 1, area: 1, dish: 1, how: 1 }[m.kind] ? m.photo : undefined, timestamp: m.at || Date.now(),
    silent: quiet, renotify: !quiet, requireInteraction: ring || (GS_APP !== 'customer' && !m.stop && m.level !== 'silent'), vibrate: quiet ? undefined : ring ? [400, 150, 400, 150, 800] : [200, 100, 200],
    actions: m.stop ? [] : (m.buttons || []).slice(0, 2).map(function (b) { return { action: b.do, title: b.words }; }), data: m
  });
}
async function gsWindows() { try { return (await clients.matchAll({ type: 'window', includeUncontrolled: true })).filter(function (c) { return new URL(c.url).pathname.indexOf('/' + GS_APP + '/') === 0; }); } catch (e) { return []; } }

self.addEventListener('push', function (event) {
  event.waitUntil((async function () {
    var m = null;
    try { m = event.data ? event.data.json() : null; } catch (e) { /* not readable */ }
    if (!m || !m.title) return gsShow({ title: 'Order update', body: 'Open the app to see it.', tag: 'gs', level: 'silent', url: '/' + GS_APP + '/' });
    m.tag = m.tag || m.order_id || 'gs'; m.version = m.version || 0;
    var heard = m.send ? gsCall('notice_heard_v1', { p_send: m.send, p_receipt: m.receipt }) : null;   // started now, not awaited: the alert never waits for it
    var was = await gsNewest(m.tag);
    // The phone was offline and hears an older thing after a newer one: the newer words stand, without a sound. The same version again is a reminder, unless it is over.
    var old = was && (m.version < was.version || (m.version === was.version && was.stop && !m.stop));
    if (m.stop && !old) { m.title = GS_APP === 'kitchen' ? 'No order waits' : 'It is over'; m.body = 'Nothing to do.'; }
    if (!old) await gsKeep(m);
    await gsShow(old ? was : m, old || (m.ends && m.ends < Date.now()));
    var open = await gsWindows();
    open.forEach(function (c) { c.postMessage({ gs: 'told', kind: m.kind, order_id: m.order_id || null }); });   // an open page reads again at once
    if (m.level === 'ring' && !m.stop && !old) {
      for (var i = 0; i < GS_AGAIN.length; i++) {
        await gsWait(GS_AGAIN[i]);
        var now = await gsNewest(m.tag), there = await self.registration.getNotifications({ tag: m.tag });
        if (!there.length || !now || now.version !== m.version || now.stop || now.send !== m.send || (await gsWindows()).some(function (c) { return c.visibilityState === 'visible'; })) break;   // answered, wiped away, or the page is open and rings by itself
        await gsShow(m, false);
      }
    }
    await heard;
  })());
});

async function gsOpen(url) {
  var all = await gsWindows();
  for (var i = 0; i < all.length; i++) {
    try { await all[i].focus(); all[i].postMessage({ gs: 'open', url: url }); return; } catch (e) { /* this one cannot be brought to the front: the next, or a new one */ }
  }
  await clients.openWindow(url);
}
self.addEventListener('notificationclick', function (event) {
  var m = event.notification.data || {}, act = event.action;
  event.waitUntil((async function () {
    if (!GS_ACTS[act]) {
      event.notification.close();
      if (act === 'kitchen_way' && m.lat && m.lng) return clients.openWindow('https://www.google.com/maps/dir/?api=1&destination=' + Number(m.lat) + ',' + Number(m.lng));
      return gsOpen(gsPath(m.url));
    }
    var a = await gsCall('notice_act_v1', { p_send: m.send, p_receipt: m.receipt, p_do: act });
    if (a && a.ok) { event.notification.close(); if (act === 'not_good') await gsOpen(gsPath(m.url)); return; }
    var said = Object.assign({}, m, { body: (a && a.message) || 'Not sent. Tap again.', level: 'silent' });
    await gsShow(said, true);
  })());
});

// The browser gives this phone a new address now and then. Without this line it would be told nothing from then on, and nobody would know.
self.addEventListener('pushsubscriptionchange', function (event) {
  event.waitUntil((async function () {
    var old = event.oldSubscription, now = event.newSubscription;
    if (!now) {
      var raw = atob((${JSON.stringify(vapidKey)}).replace(/-/g, '+').replace(/_/g, '/'));
      now = await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(raw, function (c) { return c.charCodeAt(0); }) });
    }
    var k = now.toJSON();
    if (old && old.endpoint !== k.endpoint) await gsCall('device_renew_v1', { p_old: old.endpoint, p_new: k.endpoint, p_p256dh: k.keys.p256dh, p_auth: k.keys.auth });
  })());
});
`;
