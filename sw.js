/* Notre petite coloc : reçoit les notifications et ouvre l'appli au toucher. Rien n'est mis en cache. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("push", e => {
  let d = {};
  try{ d = e.data ? e.data.json() : {}; }catch(_){ d = {body: e.data ? e.data.text() : ""}; }
  e.waitUntil(self.registration.showNotification(d.title || "Notre petite coloc", {
    body: d.body || "Du nouveau dans la coloc ♡",
    icon: "chat-icon-192.png", badge: "badge-96.png",
    tag: d.tag || "coloc", renotify: true,
    data: {url: d.url || "./"}
  }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || "./", self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({type: "window", includeUncontrolled: true}).then(list => {
    for(const c of list){
      if(c.url.startsWith(self.registration.scope)){
        return c.focus().then(w => (w && "navigate" in w) ? w.navigate(url).catch(() => w) : w);
      }
    }
    return self.clients.openWindow(url);
  }));
});
