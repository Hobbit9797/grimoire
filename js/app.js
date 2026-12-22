/* App-Shell */
(function () {
  const { createApp } = Vue;
  const S = Store;
  const { t, L } = I18N;

  const App = {
    data: () => ({ S, I18N, tab: 'flow' }),
    computed: {
      st() { return S.state; },
      isGame() { return this.st.phase === 'game'; },
      night() { return this.st.turn.night; },
      phaseLabel() { return S.turnLabel(); },
      lang() { return I18N.state.lang; },
    },
    watch: {
      night() { this.tab = 'flow'; },
      lang: { immediate: true, handler() { document.title = t('app.title'); } },
    },
    methods: {
      newGame() {
        S.ui.prompt = {
          title: t('prompt.newGame.title'), text: t('prompt.newGame.text'),
          actions: [
            { label: t('btn.cancel'), color: 'grey', fn: () => {} },
            { label: t('prompt.newGame.confirm'), color: 'error', fn: () => S.act(() => S.newGame(true)) },
          ],
        };
      },
      toSetup() { S.act(() => S.backToSetup()); },
      fullscreen() {
        const d = document;
        if (!d.fullscreenElement) d.documentElement.requestFullscreen && d.documentElement.requestFullscreen().catch(() => {});
        else d.exitFullscreen && d.exitFullscreen();
      },
      endWinner() { S.act(() => { this.st.winner = null; }); },
    },
    template: `
      <v-app>
        <v-app-bar density="comfortable" :color="isGame ? (night ? 'indigo-darken-4' : '#5a3a12') : 'surface'" flat>
          <v-app-bar-title>
            <span class="brand">Grimoire</span>
            <v-chip v-if="isGame" class="ml-3" :prepend-icon="night ? 'mdi-moon-waning-crescent' : 'mdi-white-balance-sunny'" variant="flat" color="rgba(0,0,0,.25)">{{ phaseLabel }}</v-chip>
            <span v-else class="text-medium-emphasis ml-3 text-body-1">{{ t('app.setupSubtitle') }}</span>
          </v-app-bar-title>
          <template #append>
            <v-menu>
              <template #activator="{ props }">
                <v-btn v-bind="props" variant="text" prepend-icon="mdi-translate" :title="t('app.language')" class="lang-btn">{{ lang.toUpperCase() }}</v-btn>
              </template>
              <v-list density="comfortable">
                <v-list-item v-for="(name, code) in I18N.LANGS" :key="code" :title="name" :active="code === lang" @click="I18N.setLang(code)">
                  <template #append><v-icon v-if="code === lang" icon="mdi-check" /></template>
                </v-list-item>
              </v-list>
            </v-menu>
            <v-btn icon="mdi-undo" :disabled="!S.history.stack.length" :title="t('app.undo')" @click="S.undo()" />
            <invite-button />
            <info-menu />
            <v-btn v-if="isGame" :icon="S.ui.spyView ? 'mdi-incognito-off' : 'mdi-incognito'" :title="t(S.ui.spyView ? 'app.spyOff' : 'app.spyOn')" @click="S.ui.spyView = !S.ui.spyView" />
            <v-btn icon="mdi-eye-off" :title="t('app.hide')" @click="S.ui.hidden = true" />
            <v-menu>
              <template #activator="{ props }"><v-btn v-bind="props" icon="mdi-dots-vertical" /></template>
              <v-list>
                <v-list-item v-if="isGame" prepend-icon="mdi-cog" :title="t('app.toSetup')" @click="toSetup" />
                <v-list-item v-else-if="st.log.length" prepend-icon="mdi-play" :title="t('app.toGame')" @click="st.phase = 'game'" />
                <v-list-item prepend-icon="mdi-fullscreen" :title="t('app.fullscreen')" @click="fullscreen" />
                <v-list-item prepend-icon="mdi-restart" :title="t('app.newGame')" @click="newGame" />
              </v-list>
            </v-menu>
          </template>
        </v-app-bar>

        <v-main>
          <div v-if="!isGame" class="setup-scroll"><setup-view /></div>
          <div v-else class="game-layout" :class="{ spy: S.ui.spyView }">
            <div class="grim-area">
              <grimoire>
                <template #center>
                  <div class="center-info">
                    <v-icon :icon="night ? 'mdi-moon-waning-crescent' : 'mdi-white-balance-sunny'" size="34" :color="night ? 'indigo-lighten-3' : 'amber'" />
                    <div class="ci-phase">{{ phaseLabel }}</div>
                    <div class="ci-line">{{ t('center.alive', { a: S.alive().length, n: st.players.length }) }}</div>
                    <div class="ci-line" v-if="!night">{{ t('center.votes', { n: S.votesNeeded() }) }}</div>
                    <div v-if="st.winner" class="ci-win" :class="st.winner.team">{{ t('prompt.win.confirm', { team: S.teamName(st.winner.team) }) }}!</div>
                  </div>
                </template>
              </grimoire>
              <div v-if="S.ui.pick" class="pick-banner">
                <v-icon icon="mdi-gesture-tap" class="mr-2" /> {{ S.ui.pick.text }}
                <v-spacer />
                <v-btn variant="text" @click="S.ui.pick = null">{{ t('btn.cancel') }}</v-btn>
              </div>
            </div>
            <div v-if="!S.ui.spyView" class="side-panel">
              <v-tabs v-model="tab" grow density="comfortable" color="primary">
                <v-tab value="flow" :prepend-icon="night ? 'mdi-moon-waning-crescent' : 'mdi-white-balance-sunny'">{{ t(night ? 'tab.night' : 'tab.day') }}</v-tab>
                <v-tab value="almanac">{{ t('tab.almanac') }}</v-tab>
                <v-tab value="rules">{{ t('tab.rules') }}</v-tab>
                <v-tab value="log">{{ t('tab.log') }}</v-tab>
              </v-tabs>
              <div class="side-scroll">
                <template v-if="tab === 'flow'">
                  <v-alert v-if="st.winner" :type="st.winner.team === 'good' ? 'info' : 'error'" variant="flat" class="mb-3" closable @click:close="endWinner">
                    <b>{{ t('prompt.win.confirm', { team: S.teamName(st.winner.team) }) }}!</b> {{ t(st.winner.reason) }}
                  </v-alert>
                  <night-panel v-if="night" />
                  <day-panel v-else />
                </template>
                <almanac v-else-if="tab === 'almanac'" />
                <rules-panel v-else-if="tab === 'rules'" />
                <log-panel v-else />
              </div>
            </div>
          </div>
        </v-main>

        <player-dialog />
        <char-pick-dialog />
        <vote-dialog />
        <prompt-dialog />
        <show-screen />
        <invite-dialog />

        <div v-if="S.ui.hidden" class="hide-overlay" @click="S.ui.hidden = false">
          <v-icon icon="mdi-book-lock" size="96" />
          <div>{{ t('app.hidden') }}</div>
        </div>

        <v-snackbar v-model="S.ui.snack.show" :color="S.ui.snack.color" timeout="4500" location="bottom" multi-line>
          {{ S.ui.snack.text }}
          <template #actions><v-btn variant="text" @click="S.ui.snack.show = false">OK</v-btn></template>
        </v-snackbar>
      </v-app>`,
  };

  const vuetify = Vuetify.createVuetify({
    theme: {
      defaultTheme: 'grimoire',
      themes: {
        grimoire: {
          dark: true,
          colors: {
            background: '#14100d', surface: '#201a15', 'surface-variant': '#3a3029',
            primary: '#c9a227', secondary: '#8d6e63', error: '#d32f2f', info: '#4a90d9', success: '#43a047', warning: '#f0a030',
          },
        },
      },
    },
    defaults: {
      VBtn: { rounded: 'lg' },
    },
  });

  // Spieler-Handy (über QR-Code geöffnet) oder Erzähler-Tablet?
  const joinRoom = new URLSearchParams(location.search).get('join');
  const isPlayer = !!(joinRoom && /^[a-z0-9]{4,16}$/.test(joinRoom));
  if (isPlayer) Net.startClient(joinRoom); else Net.initHost();

  const app = createApp(isPlayer ? Components.PlayerApp : App);
  app.use(vuetify);
  // In allen Templates verfügbar
  app.config.globalProperties.t = t;
  app.config.globalProperties.L = L;
  const kebab = s => s.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
  Object.entries(Components).forEach(([name, comp]) => app.component(kebab(name), comp));
  app.mount('#app');

  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
