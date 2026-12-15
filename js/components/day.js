/* Tagesphase: Nominierungen, Abstimmungen, Hinrichtung, Slayer */
(function () {
  const S = Store;
  const { t } = I18N;

  Components.DayPanel = {
    data: () => ({ S }),
    computed: {
      st() { return S.state; },
      noms() { return this.st.nominations; },
      block() { return S.onTheBlock(); },
      blockPlayer() { return this.block.nom ? S.player(this.block.nom.nominee) : null; },
      executed() { return S.player(this.st.executedToday); },
      pending() { return this.noms.find(n => !n.done); },
    },
    methods: {
      startNomination() {
        const nominated = new Set(this.noms.map(n => n.nominee));
        const nominators = new Set(this.noms.map(n => n.nominator));
        S.ui.pick = {
          text: t('pick.nominator'),
          filter: p => !p.dead && !nominators.has(p.id),
          onPick: nominator => {
            S.ui.pick = {
              text: t('pick.nominee', { name: nominator.name }),
              filter: p => !nominated.has(p.id),
              onPick: nominee => S.act(() => {
                const nom = S.nominate(nominator, nominee);
                if (!S.ui.prompt) S.ui.vote = nom.id;
              }),
            };
          },
        };
      },
      openVote(n) { if (!n.done) S.ui.vote = n.id; },
      execute() { S.act(() => S.execute(this.blockPlayer)); },
      slayer() {
        S.ui.pick = {
          text: t('pick.slayer'),
          filter: p => !p.dead,
          onPick: shooter => {
            S.ui.pick = { text: t('pick.slayerTarget', { name: shooter.name }), onPick: target => S.act(() => S.slay(shooter, target)) };
          },
        };
      },
      night() { S.act(() => S.startNight()); },
      removeNom(n) { S.act(() => { this.st.nominations = this.noms.filter(x => x !== n); }); },
    },
    template: `
      <div class="day-panel">
        <div class="day-stats">
          <div><div class="stat-num">{{ S.alive().length }}</div><div class="stat-lbl">{{ t('day.alive') }}</div></div>
          <div><div class="stat-num">{{ S.votesNeeded() }}</div><div class="stat-lbl">{{ t('day.votesNeeded') }}</div></div>
          <div><div class="stat-num">{{ st.players.filter(p => p.dead && p.ghostVote).length }}</div><div class="stat-lbl">{{ t('day.ghostVotes') }}</div></div>
        </div>

        <v-alert v-if="executed" type="error" variant="tonal" class="my-3" icon="mdi-gavel">
          {{ t('day.executed', { name: executed.name }) }}
        </v-alert>
        <v-alert v-else-if="blockPlayer" type="warning" variant="tonal" class="my-3" icon="mdi-account-alert">
          {{ t('day.onBlock') }} <b>{{ blockPlayer.name }}</b> {{ t('day.withVotes', { n: block.max }) }}
        </v-alert>
        <v-alert v-else-if="block.tie" type="info" variant="tonal" class="my-3">{{ t('day.tie', { n: block.max }) }}</v-alert>

        <div class="d-flex flex-wrap ga-2 my-3">
          <v-btn size="large" color="primary" prepend-icon="mdi-account-voice" :disabled="!!executed || !!pending" @click="startNomination">{{ t('day.nominate') }}</v-btn>
          <v-btn size="large" variant="tonal" prepend-icon="mdi-bow-arrow" @click="slayer">{{ S.char('slayer').name }}</v-btn>
        </div>

        <v-list density="comfortable" class="nom-list" bg-color="transparent">
          <v-list-item v-for="n in noms" :key="n.id" @click="openVote(n)" rounded="lg" class="mb-1 nom-item">
            <template #prepend><v-icon :icon="n.done ? 'mdi-vote' : 'mdi-timer-sand'" /></template>
            <v-list-item-title>{{ S.pname(S.player(n.nominator)) }} → <b>{{ S.pname(S.player(n.nominee)) }}</b></v-list-item-title>
            <v-list-item-subtitle>
              <span v-if="n.virgin">{{ t('day.virginTriggered') }}</span>
              <span v-else-if="n.done">{{ t('day.votes', { n: n.count }) }}</span>
              <span v-else>{{ t('day.voteOpen') }}</span>
            </v-list-item-subtitle>
            <template #append>
              <v-chip v-if="block.nom === n" color="warning" size="small">{{ t('day.block') }}</v-chip>
              <v-btn icon="mdi-close" variant="text" size="small" @click.stop="removeNom(n)" />
            </template>
          </v-list-item>
        </v-list>
        <div v-if="!noms.length" class="text-medium-emphasis text-body-2 my-2">{{ t('day.noNominations') }}</div>

        <v-divider class="my-3" />
        <div class="d-flex flex-column ga-2">
          <v-btn size="x-large" color="error" prepend-icon="mdi-gavel" :disabled="!blockPlayer || !!executed" @click="execute">
            {{ blockPlayer ? t('day.executeName', { name: blockPlayer.name }) : t('day.execution') }}
          </v-btn>
          <v-btn size="x-large" color="indigo" prepend-icon="mdi-moon-waning-crescent" @click="night">{{ t('day.startNight') }}</v-btn>
        </div>
      </div>`,
  };

  Components.VoteDialog = {
    data: () => ({ S }),
    computed: {
      nom() { return S.ui.vote ? S.state.nominations.find(n => n.id === S.ui.vote) : null; },
      nominee() { return this.nom && S.player(this.nom.nominee); },
      // Reihenfolge: im Uhrzeigersinn nach dem Nominierten, er selbst zuletzt
      order() {
        if (!this.nom) return [];
        const a = S.state.players, i = a.indexOf(this.nominee);
        return a.slice(i + 1).concat(a.slice(0, i + 1));
      },
      master() { return S.state.players.find(p => S.hasReminder(p, 'butler', 'master')); },
    },
    methods: {
      canVote(p) { return !p.dead || p.ghostVote || this.nom.voters.includes(p.id); },
      toggle(p) {
        if (!this.canVote(p)) return;
        const v = this.nom.voters, i = v.indexOf(p.id);
        if (i >= 0) v.splice(i, 1); else v.push(p.id);
      },
      finish() { const nom = this.nom; S.act(() => S.finishVote(nom)); S.ui.vote = null; },
      cancel() { S.ui.vote = null; },
    },
    template: `
      <v-dialog :model-value="!!nom" @update:model-value="cancel" max-width="760" scrollable>
        <v-card v-if="nom" rounded="xl">
          <v-card-title class="d-flex align-center">
            {{ t('vote.title', { name: nominee.name }) }}
            <v-spacer />
            <div class="vote-count" :class="{ ok: nom.voters.length >= S.votesNeeded() }">{{ nom.voters.length }} / {{ S.votesNeeded() }}</div>
          </v-card-title>
          <v-card-subtitle class="text-wrap">{{ t('vote.hint') }}</v-card-subtitle>
          <v-card-text>
            <div class="vote-grid">
              <div v-for="p in order" :key="p.id" class="vote-btn" :class="{ on: nom.voters.includes(p.id), disabled: !canVote(p), dead: p.dead }" @click="toggle(p)">
                <v-icon :icon="nom.voters.includes(p.id) ? 'mdi-hand-back-right' : 'mdi-hand-back-right-off-outline'" size="28" />
                <div class="vb-name">{{ p.name }}</div>
                <div class="vb-sub">
                  <span v-if="p.dead">{{ t(p.ghostVote ? 'vote.ghostVote' : 'vote.noVote') }}</span>
                  <span v-if="p.role === 'butler' && !p.dead && master"> · {{ t('vote.butler', { name: master.name }) }}</span>
                </div>
              </div>
            </div>
          </v-card-text>
          <v-card-actions>
            <v-btn variant="text" @click="cancel">{{ t('vote.later') }}</v-btn>
            <v-spacer />
            <v-btn color="primary" variant="flat" size="large" @click="finish">{{ t('vote.finish') }}</v-btn>
          </v-card-actions>
        </v-card>
      </v-dialog>`,
  };
})();
