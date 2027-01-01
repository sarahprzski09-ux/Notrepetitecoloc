/* Notre petite coloc : reçoit les notifications, ouvre l'appli au toucher,
   et garde une copie de la page et des polices pour ouvrir vite (aucune donnée perso ici : elles sont chiffrées ailleurs). */
const SHELL = "coloc-shell-v3";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil((async () => {
  for(const k of await caches.keys()) if(k.startsWith("coloc-shell-") && k !== SHELL) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  /* Photos envoyées depuis la galerie (« Partager » → Notre petite coloc) : gardées ici le temps que l'appli les chiffre */
  if(req.method === "POST" && url.origin === self.location.origin && /\/partage\/?$/.test(url.pathname)){
    e.respondWith((async () => {
      try{
        const form = await req.formData(), files = form.getAll("photos").filter(f => f && f.size);
        const cache = await caches.open("coloc-share");
        for(const k of await cache.keys()) await cache.delete(k);
        let i = 0;
        for(const f of files.slice(0, 30)){ await cache.put(new URL("./__partage/" + (i++) + "-" + encodeURIComponent(f.name || "photo.jpg"), self.registration.scope).href, new Response(f, {headers: {"Content-Type": f.type || "image/jpeg"}})); }
      }catch(err){}
      return Response.redirect(new URL("./?partage=1", self.registration.scope).href, 303);
    })());
    return;
  }
  if(req.method !== "GET" || url.origin !== self.location.origin) return;
  const isPage = req.mode === "navigate" || /\/(index\.html)?$/.test(url.pathname);
  const isStatic = /\.(woff2?|ttf|otf|png|webmanifest)$/.test(url.pathname);
  if(!isPage && !isStatic) return;
  e.respondWith((async () => {
    const cache = await caches.open(SHELL);
    const key = isPage ? new URL("./", self.registration.scope).href : req;
    if(isStatic){
      const hit = await cache.match(key);
      if(hit) return hit;
      const res = await fetch(req); if(res.ok) cache.put(key, res.clone()); return res;
    }
    /* La page : d'abord le réseau (pour avoir la dernière version), la copie si le réseau traîne ou manque */
    const fresh = new URL(url); fresh.searchParams.set("_", Date.now());
    const net = fetch(fresh.href, {cache: "no-store", credentials: "same-origin"}).then(res => { if(res.ok) cache.put(key, res.clone()); return res; });
    const timeout = new Promise(r => setTimeout(r, 2500));
    net.catch(() => {});
    try{
      const first = await Promise.race([net, timeout]);
      if(first) return first;
      const hit = await cache.match(key); if(hit) return hit;
      return await net;
    }catch(err){
      const hit = await cache.match(key); if(hit) return hit;
      throw err;
    }
  })());
});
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
