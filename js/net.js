/* Verbindung Erzähler-Tablet <-> Spieler-Handys (WebRTC über PeerJS)
 *
 * Das Tablet ist der „Host“: Es meldet sich beim PeerJS-Vermittlungsserver unter
 * einer festen Raum-ID an. Die Handys öffnen den Link aus dem QR-Code und verbinden
 * sich direkt (Peer-to-Peer) mit dem Tablet. Der Server vermittelt nur den
 * Verbindungsaufbau; Spieldaten laufen direkt zwischen den Geräten.
 *
 * Jedes Handy bekommt nur das, was der Spieler wissen darf:
 * öffentliche Infos (Sitzordnung, Namen, tot/lebendig, Geisterstimme, Phase)
 * und seine eigene Rolle – beim Betrunkenen die Rolle, die er zu sein glaubt.
 */
(function () {
  const { reactive, watch } = Vue;
  const PREFIX = 'botc-grim-';
  const ROOM_KEY = 'botc-grimoire-room';
  const NET_ON_KEY = 'botc-grimoire-net-on';
  const CID_KEY = 'botc-grimoire-cid';
  const MYNAME_KEY = 'botc-grimoire-myname';
  const SHOW_ROLES_KEY = 'botc-grimoire-phone-roles';
  const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';

  function randId(n) {
    const bytes = crypto.getRandomValues(new Uint8Array(n));
    return Array.from(bytes, b => ALPHABET[b % ALPHABET.length]).join('');
  }
  const ls = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } },
  };
  const cleanName = s => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 24);
  const supported = () => typeof window.Peer === 'function' && typeof window.RTCPeerConnection === 'function';

  /* =================================================================
   * Host (Erzähler-Tablet)
   * ================================================================= */
  const host = reactive({
    room: ls.get(ROOM_KEY) || '',
    status: 'off',        // off | connecting | online | error
    error: '',            // Übersetzungsschlüssel
    online: {},           // clientId -> true, solange das Handy verbunden ist
    unassigned: {},       // clientId -> Name: verbunden, aber keinem Platz zugeordnet
    showRoles: ls.get(SHOW_ROLES_KEY) !== '0', // Erzähler-Einstellung: Rolle auf dem Handy zeigen?
  });
  let hostPeer = null;
  let retryTimer = null;
  const conns = new Map(); // clientId -> DataConnection

  function joinUrl() {
    const u = new URL(location.href);
    u.search = ''; u.hash = '';
    u.searchParams.set('join', host.room);
    return u.toString();
  }

  function startHost() {
    if (hostPeer || !supported()) { if (!supported()) { host.status = 'error'; host.error = 'net.err.unsupported'; } return; }
    if (!host.room) { host.room = randId(6); ls.set(ROOM_KEY, host.room); }
    ls.set(NET_ON_KEY, '1');
    host.status = 'connecting'; host.error = '';
    const peer = new Peer(PREFIX + host.room, { debug: 0 });
    hostPeer = peer;
    peer.on('open', () => { host.status = 'online'; host.error = ''; });
    peer.on('connection', conn => {
      conn.on('data', msg => onHostData(conn, msg));
      conn.on('close', () => dropConn(conn));
      conn.on('error', () => dropConn(conn));
    });
    peer.on('disconnected', () => {
      // Verbindung zum Vermittlungsserver verloren – bestehende Handy-Verbindungen bleiben
      if (hostPeer !== peer || peer.destroyed) return;
      host.status = 'connecting';
      clearTimeout(retryTimer);
      retryTimer = setTimeout(() => { if (!peer.destroyed) peer.reconnect(); }, 2000);
    });
    peer.on('error', err => {
      if (hostPeer !== peer) return;
      if (err.type === 'unavailable-id') {
        host.status = 'error'; host.error = 'net.err.roomBusy';
      } else if (err.type === 'browser-incompatible') {
        host.status = 'error'; host.error = 'net.err.unsupported';
      } else if (['network', 'server-error', 'socket-error', 'socket-closed'].includes(err.type)) {
        host.status = 'error'; host.error = 'net.err.network';
        restartLater();
      }
    });
  }

  function restartLater() {
    clearTimeout(retryTimer);
    retryTimer = setTimeout(() => { if (ls.get(NET_ON_KEY)) { stopHost(true); startHost(); } }, 5000);
  }

  function stopHost(keepFlag) {
    clearTimeout(retryTimer);
    if (!keepFlag) ls.del(NET_ON_KEY);
    conns.forEach(c => { try { c.close(); } catch (e) { /* ignore */ } });
    conns.clear();
    Object.keys(host.online).forEach(k => delete host.online[k]);
    Object.keys(host.unassigned).forEach(k => delete host.unassigned[k]);
    if (hostPeer) { try { hostPeer.destroy(); } catch (e) { /* ignore */ } }
    hostPeer = null;
    host.status = 'off';
  }

  /** Neuer Raum: alte Links/QR-Codes werden ungültig, alle Handys getrennt. */
  function newRoom() {
    stopHost(true);
    host.room = randId(6); ls.set(ROOM_KEY, host.room);
    Store.state.players.forEach(p => { p.clientId = null; });
    startHost();
  }

  function dropConn(conn) {
    const cid = conn.cid;
    if (cid && conns.get(cid) === conn) {
      conns.delete(cid);
      delete host.online[cid];
      delete host.unassigned[cid];
    }
  }

  const playerOf = cid => Store.state.players.find(p => p.clientId === cid);

  /** Platz für ein neues Handy: zuerst einen unverknüpften Platz mit Standardnamen übernehmen. */
  function seatClient(cid, name) {
    const st = Store.state;
    if (st.phase !== 'setup') return null;
    const re = /^(?:Spieler|Player) \d+$/;
    let p = st.players.find(x => !x.clientId && re.test(x.name));
    if (!p) {
      if (st.players.length >= 15) return null;
      p = Store.newPlayer(Store.defaultName(st.players.length + 1));
      st.players.push(p);
    }
    p.clientId = cid;
    if (cleanName(name)) p.name = cleanName(name);
    return p;
  }

  function onHostData(conn, msg) {
    if (!msg || typeof msg !== 'object' || typeof msg.cid !== 'string' || msg.cid.length < 8) return;
    const cid = msg.cid;
    if (conn.cid && conn.cid !== cid) return;
    if (!conn.cid) {
      conn.cid = cid;
      const old = conns.get(cid);
      if (old && old !== conn) { try { old.close(); } catch (e) { /* ignore */ } }
      conns.set(cid, conn);
      host.online[cid] = true;
    }
    let p = playerOf(cid);
    switch (msg.t) {
      case 'hello':   // Wiederverbinden: nur Stand schicken, nie automatisch einen Platz vergeben
        break;
      case 'join':    // ausdrücklich „Beitreten“ gedrückt
        if (!p) p = seatClient(cid, msg.name);
        break;
      case 'name':
        if (p && Store.state.phase === 'setup' && cleanName(msg.name)) p.name = cleanName(msg.name);
        break;
      case 'leave':
        if (p && Store.state.phase === 'setup') p.clientId = null;
        p = null;
        break;
    }
    if (p) delete host.unassigned[cid]; else host.unassigned[cid] = cleanName(msg.name) || '?';
    sendTo(cid);
  }

  /** Was ein bestimmtes Handy sehen darf. */
  function payloadFor(cid) {
    const st = Store.state;
    const idx = st.players.findIndex(p => p.clientId === cid);
    const me = idx >= 0 ? st.players[idx] : null;
    let role = null;
    // Rolle nur, wenn das Spiel läuft und der Erzähler die Anzeige erlaubt
    if (me && st.phase === 'game' && me.role && host.showRoles) role = me.role === 'drunk' ? (me.thinks || null) : me.role;
    return {
      t: 'state',
      phase: st.phase,
      turn: { night: st.turn.night, n: st.turn.n },
      winner: st.winner ? st.winner.team : null,
      players: st.players.map(p => ({ name: p.name, dead: !!p.dead, ghostVote: p.ghostVote !== false })),
      you: idx,
      role,
      rolesHidden: !host.showRoles,
      canJoin: st.phase === 'setup' && (st.players.length < 15 || st.players.some(p => !p.clientId && /^(?:Spieler|Player) \d+$/.test(p.name))),
    };
  }

  function sendTo(cid) {
    const c = conns.get(cid);
    if (c && c.open) { try { c.send(payloadFor(cid)); } catch (e) { /* ignore */ } }
  }

  let pushTimer = null;
  function schedulePush() {
    if (!conns.size) return;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(() => conns.forEach((c, cid) => sendTo(cid)), 120);
  }

  function initHost() {
    // Nach Neuladen des Tablets automatisch wieder erreichbar sein
    if (ls.get(NET_ON_KEY)) startHost();
    watch(() => Store.state, schedulePush, { deep: true });
    watch(() => host.showRoles, v => { ls.set(SHOW_ROLES_KEY, v ? '1' : '0'); schedulePush(); });
    // Handys, die keinem Platz (mehr) zugeordnet sind, aktuell halten
    watch(() => Store.state.players.map(p => p.clientId).join(','), () => {
      conns.forEach((c, cid) => {
        if (playerOf(cid)) delete host.unassigned[cid];
        else if (!(cid in host.unassigned)) host.unassigned[cid] = '?';
      });
    });
  }

  /** Verbundenes, aber nicht zugeordnetes Handy einem Platz geben (nur im Aufbau). */
  function seatUnassigned(cid) {
    const p = seatClient(cid, host.unassigned[cid] !== '?' ? host.unassigned[cid] : '');
    if (p) { delete host.unassigned[cid]; sendTo(cid); }
    return p;
  }

  function unlink(p) { p.clientId = null; }

  /* =================================================================
   * Client (Spieler-Handy)
   * ================================================================= */
  const client = reactive({
    room: '',
    cid: '',
    status: 'connecting', // connecting | online | lost | error
    error: '',
    state: null,          // letzter Stand vom Tablet
    myName: ls.get(MYNAME_KEY) || '',
  });
  let cPeer = null, cConn = null, cTimer = null;

  function startClient(room) {
    client.room = room;
    client.cid = ls.get(CID_KEY) || randId(16);
    ls.set(CID_KEY, client.cid);
    if (!supported()) { client.status = 'error'; client.error = 'net.err.unsupported'; return; }
    connectClient();
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && client.status !== 'online') connectClient(true);
    });
    window.addEventListener('online', () => { if (client.status !== 'online') connectClient(true); });
  }

  function retryClient(ms) {
    clearTimeout(cTimer);
    cTimer = setTimeout(() => connectClient(true), ms);
  }

  function connectClient(force) {
    clearTimeout(cTimer);
    if (cConn && cConn.open && !force) return;
    if (cConn) { try { cConn.close(); } catch (e) { /* ignore */ } cConn = null; }
    if (client.status !== 'online') client.status = client.state ? 'lost' : 'connecting';
    const go = () => {
      const conn = cPeer.connect(PREFIX + client.room, { reliable: true, serialization: 'json' });
      cConn = conn;
      // Hängt der Verbindungsaufbau (z. B. ungünstiges Netz), neu versuchen
      const openTimer = setTimeout(() => {
        if (cConn === conn && !conn.open) { cConn = null; try { conn.close(); } catch (e) { /* ignore */ } connectClient(true); }
      }, 15000);
      conn.on('open', () => {
        clearTimeout(openTimer);
        client.status = 'online'; client.error = '';
        send({ t: 'hello', name: client.myName });
      });
      conn.on('data', msg => { if (msg && msg.t === 'state') client.state = msg; });
      const lost = () => {
        if (cConn !== conn) return;
        cConn = null;
        client.status = 'lost';
        retryClient(2500);
      };
      conn.on('close', lost);
      conn.on('error', lost);
    };
    if (cPeer && !cPeer.destroyed && cPeer.open) { go(); return; }
    if (cPeer) { try { cPeer.destroy(); } catch (e) { /* ignore */ } }
    const peer = new Peer({ debug: 0 });
    cPeer = peer;
    peer.on('open', () => { if (cPeer === peer) go(); });
    peer.on('disconnected', () => { if (cPeer === peer && !peer.destroyed) setTimeout(() => !peer.destroyed && peer.reconnect(), 2000); });
    peer.on('error', err => {
      if (cPeer !== peer) return;
      if (err.type === 'peer-unavailable') { client.status = 'lost'; client.error = 'net.err.hostAway'; retryClient(4000); }
      else if (err.type === 'browser-incompatible') { client.status = 'error'; client.error = 'net.err.unsupported'; }
      else { client.status = 'lost'; client.error = 'net.err.network'; try { peer.destroy(); } catch (e) { /* ignore */ } cPeer = null; retryClient(4000); }
    });
  }

  function send(msg) {
    if (cConn && cConn.open) { try { cConn.send(Object.assign({ cid: client.cid }, msg)); return true; } catch (e) { /* ignore */ } }
    return false;
  }

  function setMyName(name) {
    client.myName = cleanName(name);
    ls.set(MYNAME_KEY, client.myName);
  }
  function join(name) { setMyName(name); return send({ t: 'join', name: client.myName }); }
  function rename(name) { setMyName(name); return send({ t: 'name', name: client.myName }); }
  function leave() { return send({ t: 'leave' }); }

  window.Net = {
    supported, joinUrl,
    host, startHost, stopHost, newRoom, initHost, seatUnassigned, unlink,
    client, startClient, join, rename, leave,
  };
})();
