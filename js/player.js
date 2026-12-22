/* Spieler-Ansicht auf dem Handy (geöffnet über den QR-Code: index.html?join=<Raum>) */
(function () {
  const { t, L } = I18N;
  const { BY_ID, TYPES } = BOTC;
  const N = Net;

  Components.PlayerApp = {
    data: () => ({ N, I18N, tab: 'role', reveal: false, nameDraft: N.client.myName, nameFocus: false }),
    computed: {
      st() { return N.client.state; },
      me() { return this.st && this.st.you >= 0 ? this.st.players[this.st.you] : null; },
      inGame() { return this.st && this.st.phase === 'game'; },
      char() { return this.st && this.st.role ? BY_ID[this.st.role] : null; },
      typeColor() { return this.char ? TYPES[this.char.type].color : '#888'; },
      typeLabel() { return this.char ? L(TYPES[this.char.type].label) : ''; },
      phaseLabel() { return this.st ? t(this.st.turn.night ? 'phase.night' : 'phase.day', { n: this.st.turn.n }) : ''; },
      lang() { return I18N.state.lang; },
      statusIcon() { return { online: 'mdi-wifi', connecting: 'mdi-wifi-sync', lost: 'mdi-wifi-off', error: 'mdi-alert-circle' }[N.client.status]; },
      statusColor() { return { online: 'success', connecting: 'warning', lost: 'warning', error: 'error' }[N.client.status]; },
      canSend() { return N.client.status === 'online'; },
      winnerText() { return this.st && this.st.winner ? t('prompt.win.confirm', { team: t('team.' + this.st.winner) }) + '!' : ''; },
    },
    watch: {
      lang: { immediate: true, handler() { document.title = t('app.title') + ' – ' + t('pl.subtitle'); } },
      // Namen vom Tablet übernehmen, solange der Spieler nicht gerade tippt
      'me.name'(v) { if (v && !this.nameFocus) this.nameDraft = v; },
      'st.role'() { this.reveal = false; },
      inGame(v) { if (v) this.tab = 'role'; },
    },
    mounted() {
      // Rolle verdecken, sobald das Handy weggelegt oder die App gewechselt wird
      document.addEventListener('visibilitychange', () => { if (document.hidden) this.reveal = false; });
    },
    methods: {
      join() { if (this.nameDraft.trim()) N.join(this.nameDraft); },
      saveName() {
        this.nameFocus = false;
        const v = this.nameDraft.trim();
        if (v && this.me && v !== this.me.name) N.rename(v);
      },
      leave() { N.leave(); },
    },
    template: `
      <v-app class="player-app">
        <v-app-bar density="compact" :color="inGame ? (st.turn.night ? 'indigo-darken-4' : '#5a3a12') : 'surface'" flat>
          <v-app-bar-title>
            <span class="brand">Grimoire</span>
            <span class="text-medium-emphasis ml-2 text-body-2">{{ inGame ? phaseLabel : t('pl.subtitle') }}</span>
          </v-app-bar-title>
          <template #append>
            <v-icon :icon="statusIcon" :color="statusColor" class="mr-1" />
            <v-menu>
              <template #activator="{ props }">
                <v-btn v-bind="props" variant="text" size="small" prepend-icon="mdi-translate">{{ lang.toUpperCase() }}</v-btn>
              </template>
              <v-list density="comfortable">
                <v-list-item v-for="(name, code) in I18N.LANGS" :key="code" :title="name" :active="code === lang" @click="I18N.setLang(code)" />
              </v-list>
            </v-menu>
          </template>
        </v-app-bar>

        <v-main>
          <div class="pl-wrap">
            <v-alert v-if="N.client.status === 'error'" type="error" variant="tonal" class="mb-3">{{ t(N.client.error) }}</v-alert>
            <v-alert v-else-if="st && N.client.status !== 'online'" type="warning" variant="tonal" density="compact" class="mb-3">{{ t('pl.lost') }}</v-alert>

            <!-- Noch kein Stand vom Tablet -->
            <div v-if="!st && N.client.status !== 'error'" class="pl-center">
              <v-progress-circular indeterminate color="primary" size="56" />
              <div class="mt-4">{{ t('pl.connecting') }}</div>
              <div v-if="N.client.error" class="text-caption text-medium-emphasis mt-2">{{ t(N.client.error) }}</div>
            </div>

            <!-- Noch keinem Platz zugeordnet -->
            <template v-else-if="st && !me">
              <v-card v-if="st.phase === 'setup' && st.canJoin" rounded="lg" class="mb-4">
                <v-card-title>{{ t('pl.joinTitle') }}</v-card-title>
                <v-card-text>
                  <v-text-field v-model="nameDraft" :label="t('pl.yourName')" variant="outlined" maxlength="24" autofocus
                                hide-details class="mb-3" @keyup.enter="join" />
                  <v-btn block size="large" color="primary" :disabled="!nameDraft.trim() || !canSend" @click="join">{{ t('pl.join') }}</v-btn>
                </v-card-text>
              </v-card>
              <v-alert v-else type="info" variant="tonal" class="mb-4">{{ t(st.phase === 'setup' ? 'pl.full' : 'pl.running') }}</v-alert>
            </template>

            <!-- Aufbau: Platz und Name -->
            <template v-else-if="st && !inGame">
              <v-card rounded="lg" class="mb-4">
                <v-card-title>{{ t('pl.seat', { n: st.you + 1 }) }}</v-card-title>
                <v-card-text>
                  <v-text-field v-model="nameDraft" :label="t('pl.yourName')" variant="outlined" maxlength="24" hide-details
                                @focus="nameFocus = true" @blur="saveName" @keyup.enter="$event.target.blur()" />
                  <div class="mt-4">{{ t('pl.wait') }}</div>
                  <v-btn class="mt-3" variant="text" color="error" prepend-icon="mdi-logout" :disabled="!canSend" @click="leave">{{ t('pl.leave') }}</v-btn>
                </v-card-text>
              </v-card>
            </template>

            <!-- Spiel -->
            <template v-else-if="st">
              <v-alert v-if="winnerText" :type="st.winner === 'good' ? 'info' : 'error'" variant="flat" class="mb-3"><b>{{ winnerText }}</b></v-alert>

              <div v-if="tab === 'role'">
                <v-card rounded="lg" class="mb-3 pl-role" @click="reveal = !reveal">
                  <v-card-text class="text-center">
                    <template v-if="st.rolesHidden">
                      <v-icon icon="mdi-card-off-outline" size="64" color="grey" />
                      <div class="mt-3">{{ t('pl.rolesHidden') }}</div>
                    </template>
                    <template v-else-if="!char">
                      <v-icon icon="mdi-help-circle-outline" size="64" color="grey" />
                      <div class="mt-3">{{ t('pl.noRole') }}</div>
                    </template>
                    <template v-else-if="!reveal">
                      <v-icon icon="mdi-eye-off" size="64" color="grey" />
                      <div class="mt-3">{{ t('pl.hidden') }}</div>
                      <v-btn class="mt-4" color="primary" size="large" prepend-icon="mdi-eye">{{ t('pl.show') }}</v-btn>
                      <div class="text-caption text-medium-emphasis mt-3">{{ t('pl.privacy') }}</div>
                    </template>
                    <template v-else>
                      <div class="d-flex justify-center"><char-token :char-id="char.id" :size="150" /></div>
                      <div class="pl-role-name mt-3">{{ char.name }}</div>
                      <div class="text-subtitle-2" :style="{ color: typeColor }">{{ typeLabel }}</div>
                      <p class="pl-ability mt-3">{{ L(char.ability) }}</p>
                      <v-btn class="mt-2" variant="tonal" prepend-icon="mdi-eye-off">{{ t('pl.hide') }}</v-btn>
                    </template>
                  </v-card-text>
                </v-card>
                <v-card rounded="lg">
                  <v-card-text class="d-flex align-center ga-3">
                    <v-icon :icon="me.dead ? 'mdi-skull' : 'mdi-heart'" :color="me.dead ? 'grey' : 'red-lighten-2'" size="32" />
                    <div>
                      <div class="font-weight-bold">{{ t(me.dead ? 'pl.dead' : 'pl.alive') }}</div>
                      <div v-if="me.dead" class="text-medium-emphasis">{{ t(me.ghostVote ? 'pl.ghostYes' : 'pl.ghostNo') }}</div>
                    </div>
                  </v-card-text>
                </v-card>
              </div>
              <almanac v-else-if="tab === 'almanac'" player-mode />
              <rules-panel v-else-if="tab === 'rules'" />
            </template>

            <!-- Stadtplatz: öffentliche Infos (auch im Aufbau unten sichtbar) -->
            <v-card v-if="st && (tab === 'town' || !inGame || !me)" rounded="lg" class="mt-1">
              <v-card-title class="text-subtitle-1">{{ t('pl.tab.town') }}</v-card-title>
              <v-list density="compact" bg-color="transparent">
                <v-list-item v-for="(p, i) in st.players" :key="i" :class="{ 'pl-me': i === st.you }">
                  <template #prepend><span class="seat-no mr-3">{{ i + 1 }}</span></template>
                  <v-list-item-title :class="{ 'text-medium-emphasis': p.dead }">{{ p.name }} <span v-if="i === st.you" class="text-primary">({{ t('pl.you') }})</span></v-list-item-title>
                  <template #append>
                    <template v-if="inGame && p.dead">
                      <v-icon icon="mdi-skull" color="grey" class="mr-2" />
                      <v-icon :icon="p.ghostVote ? 'mdi-vote' : 'mdi-vote-outline'" :color="p.ghostVote ? 'primary' : 'grey-darken-1'" />
                    </template>
                  </template>
                </v-list-item>
              </v-list>
            </v-card>
          </div>
        </v-main>

        <v-bottom-navigation v-if="inGame && me" v-model="tab" grow color="primary">
          <v-btn value="role"><v-icon icon="mdi-card-account-details" /><span>{{ t('pl.tab.role') }}</span></v-btn>
          <v-btn value="town"><v-icon icon="mdi-account-group" /><span>{{ t('pl.tab.town') }}</span></v-btn>
          <v-btn value="almanac"><v-icon icon="mdi-book-open-page-variant" /><span>{{ t('tab.almanac') }}</span></v-btn>
          <v-btn value="rules"><v-icon icon="mdi-script-text" /><span>{{ t('tab.rules') }}</span></v-btn>
        </v-bottom-navigation>
      </v-app>`,
  };
})();
