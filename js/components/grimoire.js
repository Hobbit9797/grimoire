/* Charakter-Token, Erinnerungsmarker und das kreisförmige Grimoire */
(function () {
  const { BY_ID, TYPES } = BOTC;
  const S = Store;
  window.Components = window.Components || {};

  Components.CharToken = {
    props: { charId: String, size: { type: Number, default: 80 }, dead: Boolean, small: Boolean, selected: Boolean, dim: Boolean, sub: String },
    computed: {
      c() { return this.charId ? BY_ID[this.charId] : null; },
      color() { return this.c ? TYPES[this.c.type].color : '#666'; },
      TYPES() { return TYPES; },
      style() {
        const s = this.size;
        return {
          width: s + 'px', height: s + 'px',
          borderColor: this.color,
          borderWidth: Math.max(2, Math.round(s * 0.05)) + 'px',
          '--tok-color': this.color,
        };
      },
    },
    template: `
      <div class="char-token" :class="{ dead, selected, dim, evil: c && !TYPES[c.type].good }" :style="style">
        <template v-if="c">
          <v-icon :icon="c.icon" :size="size * 0.42" :color="color" />
          <div v-if="!small" class="tok-name" :style="{ fontSize: Math.max(9, size * 0.12) + 'px' }">{{ c.name }}</div>
          <div v-if="sub" class="tok-sub" :style="{ fontSize: Math.max(8, size * 0.1) + 'px' }">{{ sub }}</div>
        </template>
        <v-icon v-else icon="mdi-help" :size="size * 0.4" color="grey" />
        <div v-if="dead" class="shroud"><v-icon icon="mdi-skull" :size="size * 0.32" /></div>
      </div>`,
  };

  Components.ReminderToken = {
    props: { charId: String, label: String, size: { type: Number, default: 44 } },
    computed: {
      c() { return BY_ID[this.charId]; },
      color() { return this.c ? TYPES[this.c.type].color : '#888'; },
    },
    template: `
      <div class="reminder-token" :style="{ width: size + 'px', height: size + 'px', borderColor: color }">
        <v-icon v-if="c" :icon="c.icon" :size="size * 0.38" :color="color" />
        <div class="rem-label" :style="{ fontSize: Math.max(7, size * 0.17) + 'px' }">{{ label }}</div>
      </div>`,
  };

  Components.Grimoire = {
    data: () => ({ w: 600, h: 600, S }),
    mounted() {
      this.ro = new ResizeObserver(entries => {
        const r = entries[0].contentRect;
        this.w = r.width; this.h = r.height;
      });
      this.ro.observe(this.$el);
    },
    beforeUnmount() { this.ro && this.ro.disconnect(); },
    computed: {
      players() { return S.state.players; },
      n() { return this.players.length; },
      layout() {
        const W = this.w, H = this.h, n = Math.max(1, this.n);
        const m = Math.min(W, H);
        // Tokengröße aus dem Umfang der Ellipse ableiten
        let t = Math.min(m * 0.2, 150);
        for (let i = 0; i < 20; i++) {
          const rx = W / 2 - t / 2 - 8, ry = H / 2 - t / 2 - 22;
          const per = Math.PI * (3 * (rx + ry) - Math.sqrt((3 * rx + ry) * (rx + 3 * ry)));
          const ideal = (per / n) * 0.78;
          if (Math.abs(ideal - t) < 1) break;
          t = Math.max(48, Math.min(m * 0.2, 150, ideal));
        }
        const rx = W / 2 - t / 2 - 8, ry = H / 2 - t / 2 - 22;
        const rs = Math.max(28, Math.min(54, t * 0.46));
        return { t, rx, ry, rs, cx: W / 2, cy: H / 2 };
      },
      seats() {
        const L = this.layout;
        return this.players.map((p, i) => {
          const a = -Math.PI / 2 + (2 * Math.PI * i) / this.n;
          const x = L.cx + L.rx * Math.cos(a), y = L.cy + L.ry * Math.sin(a);
          const dx = L.cx - x, dy = L.cy - y, d = Math.hypot(dx, dy) || 1;
          const ux = dx / d, uy = dy / d;
          const rems = p.reminders.map((r, k) => {
            const dist = L.t / 2 + L.rs * (0.62 + k * 0.95);
            return { r, x: x + ux * dist - L.rs / 2, y: y + uy * dist - L.rs / 2 };
          });
          return { p, i, x: x - L.t / 2, y: y - L.t / 2, rems };
        });
      },
      picking() { return !!S.ui.pick; },
    },
    methods: {
      tap(p) {
        if (S.ui.pick) {
          const pk = S.ui.pick;
          if (pk.filter && !pk.filter(p)) { S.notify(I18N.t('pick.notAllowed')); return; }
          S.ui.pick = null;
          pk.onPick(p);
          return;
        }
        S.ui.playerDialog = p.id;
      },
      tokenChar(p) { return S.ui.spyView ? p.role : S.shownRole(p); },
      sub(p) {
        if (S.ui.spyView) return null;
        if (p.role === 'drunk') return I18N.t('token.drunk');
        if (p.formerRole) return 'ex-' + S.char(p.formerRole).name;
        return null;
      },
      pickable(p) { return !S.ui.pick || !S.ui.pick.filter || S.ui.pick.filter(p); },
    },
    template: `
      <div class="grimoire" :class="{ picking }">
        <div class="grim-center">
          <slot name="center" />
        </div>
        <template v-for="s in seats" :key="s.p.id">
          <div v-for="rm in s.rems" :key="rm.r.id" class="rem-wrap" :style="{ left: rm.x + 'px', top: rm.y + 'px' }"
               @click.stop="tap(s.p)">
            <reminder-token :char-id="rm.r.char" :label="S.remLabel(rm.r.key)" :size="layout.rs" />
          </div>
          <div class="seat" :style="{ left: s.x + 'px', top: s.y + 'px', width: layout.t + 'px' }" @click="tap(s.p)">
            <char-token :char-id="tokenChar(s.p)" :size="layout.t" :dead="s.p.dead" :sub="sub(s.p)" :dim="picking && !pickable(s.p)" />
            <div class="seat-name">
              <span class="seat-no">{{ s.i + 1 }}</span> {{ s.p.name }}
              <v-icon v-if="s.p.dead && s.p.ghostVote" icon="mdi-vote" size="16" color="amber" :title="t('token.ghostVote')" />
              <v-icon v-if="!S.ui.spyView && S.isPoisoned(s.p)" icon="mdi-bottle-tonic-skull" size="16" color="green-lighten-1" />
            </div>
          </div>
        </template>
      </div>`,
  };
})();
