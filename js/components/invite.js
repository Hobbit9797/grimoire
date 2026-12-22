/* Erzähler: Spieler-Handys per QR-Code einladen */
(function () {
  const S = Store;
  const { t } = I18N;
  const N = Net;

  Components.InviteButton = {
    data: () => ({ N, S }),
    computed: {
      count() { return Object.keys(N.host.online).length; },
      color() { return { online: 'success', connecting: 'warning', error: 'error' }[N.host.status] || undefined; },
    },
    template: `
      <v-btn icon :title="t('net.invite')" @click="S.ui.invite = true">
        <v-badge v-if="N.host.status !== 'off'" :content="count" :color="color" :dot="!count">
          <v-icon icon="mdi-qrcode" />
        </v-badge>
        <v-icon v-else icon="mdi-qrcode" />
      </v-btn>`,
  };

  Components.InviteDialog = {
    data: () => ({ S, N }),
    computed: {
      open: {
        get() { return !!S.ui.invite; },
        set(v) { S.ui.invite = v; },
      },
      url() { return N.host.room ? N.joinUrl() : ''; },
      qrSvg() {
        if (!this.url || typeof qrcode !== 'function') return '';
        const qr = qrcode(0, 'M');
        qr.addData(this.url);
        qr.make();
        return qr.createSvgTag({ cellSize: 8, margin: 2, scalable: true });
      },
      localHost() {
        const h = location.hostname;
        if (!/^https?:$/.test(location.protocol)) return location.protocol;
        return (h === 'localhost' || h === '127.0.0.1' || h === '::1' || h === '[::1]') ? h : '';
      },
      seats() {
        return S.state.players.map((p, i) => ({ p, i })).filter(e => e.p.clientId);
      },
      unassigned() { return Object.entries(N.host.unassigned); },
      onlineCount() { return Object.keys(N.host.online).length; },
      statusColor() { return { online: 'success', connecting: 'warning', error: 'error' }[N.host.status] || 'grey'; },
      isSetup() { return S.state.phase === 'setup'; },
    },
    watch: {
      open(v) { if (v && N.host.status === 'off') N.startHost(); },
    },
    methods: {
      copy() {
        const done = () => S.notify(t('net.copied'));
        if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(this.url).then(done, () => {});
        else {
          const ta = document.createElement('textarea');
          ta.value = this.url; document.body.appendChild(ta); ta.select();
          try { document.execCommand('copy'); done(); } catch (e) { /* ignore */ }
          ta.remove();
        }
      },
      newRoom() { N.newRoom(); },
      toggle() { if (N.host.status === 'off') N.startHost(); else N.stopHost(); },
      seat(cid) { N.seatUnassigned(cid); },
    },
    template: `
      <v-dialog v-model="open" max-width="760" scrollable>
        <v-card rounded="lg">
          <v-card-title class="d-flex align-center ga-2 flex-wrap">
            <v-icon icon="mdi-cellphone-link" /> {{ t('net.title') }}
            <v-spacer />
            <v-chip :color="statusColor" variant="flat" size="small">{{ t('net.status.' + N.host.status) }}</v-chip>
            <v-btn icon="mdi-close" variant="text" size="small" @click="open = false" />
          </v-card-title>
          <v-card-text>
            <v-alert v-if="N.host.error" type="error" variant="tonal" density="compact" class="mb-3">{{ t(N.host.error) }}</v-alert>
            <v-alert v-if="localHost" type="warning" variant="tonal" density="compact" class="mb-3">{{ t('net.localWarn', { host: localHost }) }}</v-alert>
            <div class="invite-grid">
              <div>
                <div class="qr-box" :class="{ off: N.host.status !== 'online' }" v-html="qrSvg"></div>
                <div class="text-center mt-2 text-medium-emphasis">{{ t('net.room') }}: <b class="room-code">{{ N.host.room || '—' }}</b></div>
              </div>
              <div class="d-flex flex-column ga-3">
                <div>{{ t('net.scan') }}</div>
                <div class="url-box">{{ url }}</div>
                <div class="d-flex flex-wrap ga-2">
                  <v-btn variant="tonal" prepend-icon="mdi-content-copy" :disabled="!url" @click="copy">{{ t('net.copy') }}</v-btn>
                  <v-btn variant="tonal" prepend-icon="mdi-refresh" :title="t('net.newRoomHint')" @click="newRoom">{{ t('net.newRoom') }}</v-btn>
                </div>
                <v-divider />
                <div class="d-flex align-center">
                  <b>{{ t('net.connected', { n: onlineCount }) }}</b>
                </div>
                <div v-if="!seats.length && !unassigned.length" class="text-medium-emphasis">{{ t('net.noDevices') }}</div>
                <div v-for="e in seats" :key="e.p.id" class="d-flex align-center ga-2">
                  <v-icon :icon="N.host.online[e.p.clientId] ? 'mdi-cellphone-check' : 'mdi-cellphone-off'" :color="N.host.online[e.p.clientId] ? 'success' : 'grey'" />
                  <span class="seat-no">{{ e.i + 1 }}</span> {{ e.p.name }}
                </div>
                <div v-for="[cid, name] in unassigned" :key="cid" class="d-flex align-center ga-2">
                  <v-icon icon="mdi-cellphone-question" color="warning" />
                  <span>{{ name !== '?' ? name : '…' }} <span class="text-caption text-medium-emphasis">({{ t('net.unassigned') }})</span></span>
                  <v-spacer />
                  <v-btn v-if="isSetup" size="small" variant="tonal" @click="seat(cid)">{{ t('net.seat') }}</v-btn>
                </div>
              </div>
            </div>
            <v-switch v-model="N.host.showRoles" color="primary" hide-details inset class="mt-3"
                      :label="t('net.showRoles')" />
            <div class="text-caption text-medium-emphasis">{{ t(N.host.showRoles ? 'net.showRolesOn' : 'net.showRolesOff') }}</div>
            <div class="text-caption text-medium-emphasis mt-4">{{ t('net.privacy') }}</div>
          </v-card-text>
          <v-card-actions>
            <v-btn :color="N.host.status === 'off' ? 'primary' : 'error'" variant="text" @click="toggle">{{ t(N.host.status === 'off' ? 'net.start' : 'net.stop') }}</v-btn>
            <v-spacer />
            <v-btn color="primary" variant="flat" @click="open = false">{{ t('btn.done') }}</v-btn>
          </v-card-actions>
        </v-card>
      </v-dialog>`,
  };

  /* Handy-Symbol in der Spielerliste des Aufbaus */
  Components.PhoneBadge = {
    props: { player: Object },
    data: () => ({ N }),
    computed: {
      online() { return !!N.host.online[this.player.clientId]; },
    },
    methods: {
      unlink() {
        const p = this.player;
        S.ui.prompt = {
          title: t('net.unlink.title'), text: t('net.unlink.text', { name: p.name }),
          actions: [
            { label: t('btn.cancel'), color: 'grey', fn: () => {} },
            { label: t('net.unlink.confirm'), color: 'error', fn: () => N.unlink(p) },
          ],
        };
      },
    },
    template: `
      <v-btn v-if="player.clientId" icon variant="text" size="small" :title="t(online ? 'net.phoneOnline' : 'net.phoneOffline')" @click="unlink">
        <v-icon :icon="online ? 'mdi-cellphone-check' : 'mdi-cellphone-off'" :color="online ? 'success' : 'grey'" />
      </v-btn>
      <div v-else-if="N.host.status !== 'off'" class="phone-slot"></div>`,
  };
})();
