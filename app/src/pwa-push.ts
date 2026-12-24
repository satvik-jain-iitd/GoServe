// The push part of the service worker (story A7, words inside the push since story #1067), as source text. vite.config.ts writes it to dist/push-sw.js with this project's address and public (anon) key;
// the generated worker loads it with importScripts. A push carries no text: the worker asks the database for the latest order of this subscription
// and shows that. A push must always show a notification, so if the database cannot be reached a general line is shown.
export const pushWorkerSource = (supabaseUrl: string, anonKey: string): string => `
// Story #484: every step leaves a line in order_trace (the database turns the push address into the order). A lost line never stops the notification.
function gsLog(event, result, text) {
  return (async function () {
    try {
      var sub = await self.registration.pushManager.getSubscription();
      await fetch(${JSON.stringify(supabaseUrl + "/rest/v1/rpc/trace_sw")}, {
        method: 'POST',
        headers: { apikey: ${JSON.stringify(anonKey)}, Authorization: 'Bearer ' + ${JSON.stringify(anonKey)}, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_endpoint: sub ? sub.endpoint : '', p_event: event, p_result: result, p_text: text || null })
      });
    } catch (e) { /* offline: no line */ }
  })();
}
// 24 Dec: old news never covers new. How far an order is; a step that is not here (a kitchen's ring, an offer) has no place in the row and is always shown.
var GS_STEP = { placed: 0, accepted: 1, preparing: 2, ready: 3, out_for_delivery: 4, arriving: 5, door_check: 5, delivered: 6, cancelled: 6 };
self.addEventListener('push', function (event) {
  var logs = [gsLog('push_received', 'ok')];   // started now, not awaited: the notification must not wait for a log call
  event.waitUntil((async function () {
    var title = 'Order Update';
    var body = 'Your order has an update.';
    var d = null;
    // Story #1067: the words come inside the push (encrypted, sent at once by the database). Only a push with no words (MAIN 34's empty ones) asks the database.
    try {
      var sent = event.data ? event.data.json() : null;
      if (sent && sent.body) { title = sent.title || title; body = sent.body; d = { order_id: sent.order_id || null, status: sent.status || null, url: (typeof sent.url === 'string' && sent.url.charAt(0) === '/' && sent.url.charAt(1) !== '/' && sent.url.charAt(1) !== '\\\\') ? sent.url : null }; }   // only a path of this site: anything else opens the customer app
    } catch (e) { /* not readable: ask the database */ }
    try {
      var sub = d ? null : await self.registration.pushManager.getSubscription();
      if (sub) {
        var res = await fetch(${JSON.stringify(supabaseUrl + "/rest/v1/rpc/push_latest")}, {
          method: 'POST',
          headers: { apikey: ${JSON.stringify(anonKey)}, Authorization: 'Bearer ' + ${JSON.stringify(anonKey)}, 'Content-Type': 'application/json' },
          body: JSON.stringify({ p_endpoint: sub.endpoint })
        });
        if (res.ok) {
          var d = await res.json();
          if (d && d.body) { title = d.title || title; body = d.body; }
        }
      }
    } catch (e) { /* offline: the general line stays */ }
    var tag = d && d.order_id ? d.order_id : 'gs-order';
    var step = d && d.status ? d.status : null;
    var old = false;
    // A phone that was offline can get "On the way" after "Delivered". A push must always show something, so the newer words are shown once more, without a sound.
    try {
      var on = step in GS_STEP ? await self.registration.getNotifications({ tag: tag }) : [];
      for (var i = 0; i < on.length; i++) {
        var was = on[i].data && on[i].data.status;
        if (was in GS_STEP && GS_STEP[was] > GS_STEP[step]) { old = true; step = was; title = on[i].title; body = on[i].body; }
      }
    } catch (e) { /* the browser cannot list them: show this one */ }
    try {
      var kitchen = !!(d && d.url && d.url.indexOf('/kitchen/') === 0);   // renotify: the 10-minute reminder has the tag of the first ring, and without this the browser changes the words in silence
      await self.registration.showNotification(title, { body: body, icon: kitchen ? '/icons/kitchen-192.png' : '/icons/customer-192.png', renotify: kitchen, tag: tag, data: { url: d && d.url ? d.url : '/customer/', status: step }, requireInteraction: !!(d && d.url), silent: old });
      logs.push(gsLog('notification_shown', old ? 'kept_newer' : 'ok', body));
    } catch (e) {
      logs.push(gsLog('notification_failed', 'error', String(e && e.message)));
    }
    await Promise.all(logs);
  })());
});
self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  event.waitUntil(Promise.all([gsLog('notification_click', 'ok'), clients.openWindow(event.notification && event.notification.data && event.notification.data.url ? event.notification.data.url : '/customer/')]));
});
`;
