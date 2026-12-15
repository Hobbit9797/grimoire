/* Spieldaten für Blood on the Clocktower – Trouble Brewing (Deutsch & Englisch)
 * Quelle: BOTC Main Rulebook V1 & Trouble Brewing Almanac V1
 * Zweisprachige Texte sind Objekte { de, en } und werden mit I18N.L() aufgelöst. */
(function () {
  const TYPES = {
    townsfolk: { label: { de: 'Dorfbewohner', en: 'Townsfolk' }, plural: { de: 'Dorf', en: 'Townsfolk' }, color: '#1e6fd9', good: true },
    outsider:  { label: { de: 'Fremder', en: 'Outsider' }, plural: { de: 'Fremde', en: 'Outsiders' }, color: '#1aa3b8', good: true },
    minion:    { label: { de: 'Scherge', en: 'Minion' }, plural: { de: 'Schergen', en: 'Minions' }, color: '#c62828', good: false },
    demon:     { label: { de: 'Dämon', en: 'Demon' }, plural: { de: 'Dämonen', en: 'Demons' }, color: '#7a0010', good: false },
  };

  // Spieleranzahl -> [Dorfbewohner, Außenseiter, Schergen, Dämonen]
  const DISTRIBUTION = {
    5: [3, 0, 1, 1], 6: [3, 1, 1, 1], 7: [5, 0, 1, 1], 8: [5, 1, 1, 1],
    9: [5, 2, 1, 1], 10: [7, 0, 2, 1], 11: [7, 1, 2, 1], 12: [7, 2, 2, 1],
    13: [9, 0, 3, 1], 14: [9, 1, 3, 1], 15: [9, 2, 3, 1],
  };

  // Erinnerungsmarker: sprachneutraler Schlüssel -> Beschriftung
  const REMINDERS = {
    townsfolk:  { de: 'Dorfbewohner', en: 'Townsfolk' },
    outsider:   { de: 'Fremder', en: 'Outsider' },
    minion:     { de: 'Scherge', en: 'Minion' },
    wrong:      { de: 'Falsch', en: 'Wrong' },
    redherring: { de: 'Falsche Fährte', en: 'Red Herring' },
    diedtoday:  { de: 'Heute gestorben', en: 'Died today' },
    safe:       { de: 'Sicher', en: 'Safe' },
    noability:  { de: 'Keine Fähigkeit', en: 'No ability' },
    master:     { de: 'Meister', en: 'Master' },
    isdrunk:    { de: 'Ist der Betrunkene', en: 'Is the Drunk' },
    poisoned:   { de: 'Vergiftet', en: 'Poisoned' },
    isdemon:    { de: 'Ist der Dämon', en: 'Is the Demon' },
    dead:       { de: 'Tot', en: 'Dead' },
  };

  /* Felder:
   * first / other: Anweisung für die erste bzw. jede weitere Nacht (null = wacht nicht)
   * reminders: Schlüssel der Erinnerungsmarker
   * actions: Marker, die im Nachtablauf per Antippen eines Spielers gesetzt werden
   * notes: Hinweise aus dem Almanach */
  const CHARACTERS = [
    {
      id: 'washerwoman', name: 'Washerwoman', type: 'townsfolk', icon: 'mdi-tshirt-crew',
      ability: {
        de: 'Du weißt zu Beginn, dass 1 von 2 Spielern ein bestimmter Dorfbewohner ist.',
        en: 'You start knowing that 1 of 2 players is a particular Townsfolk.',
      },
      first: {
        de: 'Zeige auf die Spieler mit den Markern DORFBEWOHNER und FALSCH. Zeige den Charakter des Spielers mit DORFBEWOHNER.',
        en: 'Point to the players marked TOWNSFOLK and WRONG. Show the character token marked TOWNSFOLK.',
      },
      other: null,
      reminders: ['townsfolk', 'wrong'], actions: ['townsfolk', 'wrong'],
      notes: {
        de: [
          'Erfährt nur einmal etwas, in der ersten Nacht.',
          'Die Spionin kann als beliebiger Dorfbewohner gelten.',
          'Vorbereitung: DORFBEWOHNER neben einen Dorfbewohner, FALSCH neben einen beliebigen anderen Charakter legen.',
        ],
        en: [
          'Learns this only once, on the first night.',
          'The Spy may register as any Townsfolk.',
          'Preparation: put TOWNSFOLK by any Townsfolk and WRONG by any other character.',
        ],
      },
    },
    {
      id: 'librarian', name: 'Librarian', type: 'townsfolk', icon: 'mdi-book-open-variant',
      ability: {
        de: 'Du weißt zu Beginn, dass 1 von 2 Spielern ein bestimmter Fremder ist. (Oder dass keiner im Spiel ist.)',
        en: 'You start knowing that 1 of 2 players is a particular Outsider. (Or that zero are in play.)',
      },
      first: {
        de: 'Zeige auf die Spieler mit den Markern FREMDER und FALSCH. Zeige den Charakter des Fremden. Ohne Fremde: zeige eine 0.',
        en: 'Point to the players marked OUTSIDER and WRONG. Show the Outsider character token. If no Outsiders are in play, show a 0.',
      },
      other: null,
      reminders: ['outsider', 'wrong'], actions: ['outsider', 'wrong'],
      notes: {
        de: [
          'Ist der Betrunkene gemeint, wird der Betrunkene gezeigt – nicht der Dorfbewohner, für den er sich hält.',
          'Der Eremit kann als Scherge statt als Fremder gelten – dann ggf. „0“.',
        ],
        en: [
          'If the Drunk is shown, show the Drunk token – not the Townsfolk the Drunk thinks they are.',
          'The Recluse may register as a Minion instead of an Outsider – possibly resulting in a “0”.',
        ],
      },
    },
    {
      id: 'investigator', name: 'Investigator', type: 'townsfolk', icon: 'mdi-magnify',
      ability: {
        de: 'Du weißt zu Beginn, dass 1 von 2 Spielern ein bestimmter Scherge ist.',
        en: 'You start knowing that 1 of 2 players is a particular Minion.',
      },
      first: {
        de: 'Zeige auf die Spieler mit den Markern SCHERGE und FALSCH. Zeige den Schergen-Charakter.',
        en: 'Point to the players marked MINION and WRONG. Show the character token marked MINION.',
      },
      other: null,
      reminders: ['minion', 'wrong'], actions: ['minion', 'wrong'],
      notes: {
        de: ['Der Eremit kann als beliebiger Scherge gelten.'],
        en: ['The Recluse may register as any Minion.'],
      },
    },
    {
      id: 'chef', name: 'Chef', type: 'townsfolk', icon: 'mdi-chef-hat',
      ability: {
        de: 'Du weißt zu Beginn, wie viele Paare böser Spieler es gibt.',
        en: 'You start knowing how many pairs of evil players there are.',
      },
      first: {
        de: 'Zeige mit den Fingern die Anzahl der Paare benachbarter böser Spieler.',
        en: 'Show fingers equal to the number of pairs of neighbouring evil players.',
      },
      other: null, reminders: [], actions: [],
      notes: {
        de: [
          'Drei böse Spieler nebeneinander sind zwei Paare, vier sind drei Paare usw.',
          'Eremit und Spionin können je Paar unterschiedlich gelten.',
        ],
        en: [
          'Three evil players in a row are two pairs, four are three pairs, and so on.',
          'The Recluse and Spy may register differently for each pair.',
        ],
      },
    },
    {
      id: 'empath', name: 'Empath', type: 'townsfolk', icon: 'mdi-heart-pulse',
      ability: {
        de: 'Jede Nacht erfährst du, wie viele deiner 2 lebenden Nachbarn böse sind.',
        en: 'Each night, you learn how many of your 2 alive neighbours are evil.',
      },
      first: {
        de: 'Zeige mit den Fingern (0, 1 oder 2), wie viele der lebenden Nachbarn böse sind.',
        en: 'Show fingers (0, 1 or 2) equal to the number of evil alive neighbours.',
      },
      other: {
        de: 'Zeige mit den Fingern (0, 1 oder 2), wie viele der lebenden Nachbarn böse sind.',
        en: 'Show fingers (0, 1 or 2) equal to the number of evil alive neighbours.',
      },
      reminders: [], actions: [],
      notes: {
        de: [
          'Tote Nachbarn werden übersprungen – es zählt der nächste lebende Spieler in der Richtung.',
          'Der Bärenführer handelt nach dem Dämon: Die Info gilt im Morgengrauen.',
        ],
        en: [
          'Dead neighbours are skipped – the closest alive player in that direction counts.',
          'The Empath acts after the Demon: the information is accurate at dawn.',
        ],
      },
    },
    {
      id: 'fortuneteller', name: 'Fortune Teller', type: 'townsfolk', icon: 'mdi-crystal-ball',
      ability: {
        de: 'Jede Nacht wählst du 2 Spieler: Du erfährst, ob einer davon ein Dämon ist. Es gibt einen guten Spieler, der für dich als Dämon gilt.',
        en: 'Each night, choose 2 players: you learn if either is a Demon. There is a good player that registers as a Demon to you.',
      },
      first: {
        de: 'Die Seherin zeigt auf 2 Spieler. Nicke, wenn einer davon der Dämon oder die FALSCHE FÄHRTE ist, sonst schüttle den Kopf.',
        en: 'The Fortune Teller points to 2 players. Nod if either is the Demon or the RED HERRING, otherwise shake your head.',
      },
      other: {
        de: 'Die Seherin zeigt auf 2 Spieler. Nicke, wenn einer davon der Dämon oder die FALSCHE FÄHRTE ist, sonst schüttle den Kopf.',
        en: 'The Fortune Teller points to 2 players. Nod if either is the Demon or the RED HERRING, otherwise shake your head.',
      },
      reminders: ['redherring'], actions: ['redherring'],
      notes: {
        de: [
          'Vorbereitung: FALSCHE FÄHRTE (Red Herring) neben einen beliebigen guten Spieler legen – auch die Seherin selbst.',
          'Die Falsche Fährte bleibt das ganze Spiel gleich.',
          'Auch ein toter Dämon ergibt ein „Ja“.',
        ],
        en: [
          'Preparation: put the RED HERRING by any good player – even the Fortune Teller themself.',
          'The Red Herring stays the same for the whole game.',
          'A dead Demon still gives a “yes”.',
        ],
      },
    },
    {
      id: 'undertaker', name: 'Undertaker', type: 'townsfolk', icon: 'mdi-shovel',
      ability: {
        de: 'Jede Nacht* erfährst du, welcher Charakter heute durch Hinrichtung gestorben ist.',
        en: 'Each night*, you learn which character died by execution today.',
      },
      first: null,
      other: {
        de: 'Falls heute jemand hingerichtet wurde: Zeige den Charakter des Spielers mit HEUTE GESTORBEN.',
        en: 'If a player was executed today: show the character token marked DIED TODAY.',
      },
      reminders: ['diedtoday'], actions: [],
      notes: {
        de: [
          'Ohne Hinrichtung wird der Schamane nicht geweckt (oder geweckt, aber ihm wird nichts gezeigt).',
          'Wurde der Betrunkene hingerichtet, wird der Betrunkene gezeigt.',
          'Andere Tode am Tag (z. B. durch die Jägerin) zählen nicht.',
        ],
        en: [
          'If nobody was executed, do not wake the Undertaker (or wake them but show nothing).',
          'If the Drunk was executed, show the Drunk token.',
          'Other deaths during the day (e.g. by the Slayer) do not count.',
        ],
      },
    },
    {
      id: 'monk', name: 'Monk', type: 'townsfolk', icon: 'mdi-hands-pray',
      ability: {
        de: 'Jede Nacht* wählst du einen Spieler (nicht dich selbst): Er ist heute Nacht vor dem Dämon sicher.',
        en: 'Each night*, choose a player (not yourself): they are safe from the Demon tonight.',
      },
      first: null,
      other: {
        de: 'Die Medizinfrau zeigt auf einen Spieler (nicht sich selbst). Lege SICHER zu diesem Spieler.',
        en: 'The Monk points to a player (not themself). Mark that player SAFE.',
      },
      reminders: ['safe'], actions: ['safe'],
      notes: {
        de: [
          'Greift der Dämon den geschützten Spieler an, stirbt niemand – der Dämon darf nicht neu wählen.',
          'Schützt die Medizinfrau den Kannibalen und tötet er sich selbst, passiert nichts.',
        ],
        en: [
          'If the Demon attacks the protected player, nobody dies – the Demon does not choose again.',
          'If the Monk protects the Imp and the Imp kills themself, nothing happens.',
        ],
      },
    },
    {
      id: 'ravenkeeper', name: 'Ravenkeeper', type: 'townsfolk', icon: 'mdi-bird',
      ability: {
        de: 'Wenn du nachts stirbst, wirst du geweckt und wählst einen Spieler: Du erfährst seinen Charakter.',
        en: 'If you die at night, you are woken to choose a player: you learn their character.',
      },
      first: null,
      other: {
        de: 'Nur wenn das Medium heute Nacht gestorben ist: Es zeigt auf einen Spieler. Zeige ihm dessen Charakter.',
        en: 'Only if the Ravenkeeper died tonight: they point to a player. Show them that player’s character token.',
      },
      reminders: [], actions: [],
      notes: {
        de: ['Darf auch einen toten Spieler wählen.', 'Eremit/Spionin können als anderer Charakter gelten.'],
        en: ['May choose a dead player.', 'The Recluse or Spy may register as another character.'],
      },
    },
    {
      id: 'virgin', name: 'Virgin', type: 'townsfolk', icon: 'mdi-flower-tulip',
      ability: {
        de: 'Wenn du zum 1. Mal nominiert wirst und der Nominierende ein Dorfbewohner ist, wird dieser sofort hingerichtet.',
        en: 'The 1st time you are nominated, if the nominator is a Townsfolk, they are executed immediately.',
      },
      first: null, other: null,
      reminders: ['noability'], actions: [],
      notes: {
        de: [
          'Nach der ersten Nominierung verliert das Kind seine Fähigkeit – auch wenn es vergiftet war.',
          'Nominieren Fremde, Schergen oder Dämon, passiert nichts und es wird normal abgestimmt.',
          'Der Betrunkene ist ein Fremder und stirbt daher nicht.',
        ],
        en: [
          'After the first nomination the Virgin loses their ability – even if they were poisoned.',
          'If an Outsider, Minion or Demon nominates, nothing happens and voting continues.',
          'The Drunk is an Outsider and therefore does not die.',
        ],
      },
    },
    {
      id: 'slayer', name: 'Slayer', type: 'townsfolk', icon: 'mdi-bow-arrow',
      ability: {
        de: 'Einmal pro Spiel, tagsüber, wählst du öffentlich einen Spieler: Ist er der Dämon, stirbt er.',
        en: 'Once per game, during the day, publicly choose a player: if they are the Demon, they die.',
      },
      first: null, other: null,
      reminders: ['noability'], actions: [],
      notes: {
        de: [
          'Auch vergiftet oder betrunken eingesetzt, ist die Fähigkeit verbraucht.',
          'Der Eremit kann als Dämon gelten und stirbt dann.',
          'Bei bluffenden Spielern: so tun als ob, dann „Nichts passiert“.',
        ],
        en: [
          'Used while poisoned or drunk, the ability is still spent.',
          'The Recluse may register as the Demon and die.',
          'For bluffing players: pretend to act, then say “Nothing happens.”',
        ],
      },
    },
    {
      id: 'soldier', name: 'Soldier', type: 'townsfolk', icon: 'mdi-shield',
      ability: { de: 'Du bist vor dem Dämon sicher.', en: 'You are safe from the Demon.' },
      first: null, other: null, reminders: [], actions: [],
      notes: {
        de: ['Greift der Dämon den Krieger an, stirbt niemand.', 'Vergiftet stirbt der Krieger.'],
        en: ['If the Demon attacks the Soldier, nobody dies.', 'A poisoned Soldier dies.'],
      },
    },
    {
      id: 'mayor', name: 'Mayor', type: 'townsfolk', icon: 'mdi-account-tie',
      ability: {
        de: 'Wenn nur noch 3 Spieler leben und keine Hinrichtung stattfindet, gewinnt dein Team. Wenn du nachts stirbst, stirbt vielleicht stattdessen ein anderer Spieler.',
        en: 'If only 3 players live & no execution occurs, your team wins. If you die at night, another player might die instead.',
      },
      first: null, other: null, reminders: [], actions: [],
      notes: {
        de: [
          'Wird der Häuptling nachts angegriffen, darf der Erzähler einen anderen Spieler sterben lassen.',
          'Wählt der Erzähler einen toten, den Krieger oder einen von der Medizinfrau geschützten Spieler, stirbt niemand.',
          'Empfehlung: den Häuptling bis zum letzten Tag am Leben lassen.',
        ],
        en: [
          'If the Mayor is attacked at night, the Storyteller may have another player die instead.',
          'If the Storyteller chooses a dead player, the Soldier or a Monk-protected player, nobody dies.',
          'Recommendation: keep the Mayor alive until the final day.',
        ],
      },
    },
    // Außenseiter
    {
      id: 'butler', name: 'Butler', type: 'outsider', icon: 'mdi-room-service',
      ability: {
        de: 'Jede Nacht wählst du einen Spieler (nicht dich selbst): Morgen darfst du nur abstimmen, wenn er ebenfalls abstimmt.',
        en: 'Each night, choose a player (not yourself): tomorrow, you may only vote if they are voting too.',
      },
      first: {
        de: 'Der Lehrling zeigt auf einen Spieler (nicht sich selbst). Lege MEISTER zu diesem Spieler.',
        en: 'The Butler points to a player (not themself). Mark that player MASTER.',
      },
      other: {
        de: 'Der Lehrling zeigt auf einen Spieler (nicht sich selbst). Lege MEISTER zu diesem Spieler.',
        en: 'The Butler points to a player (not themself). Mark that player MASTER.',
      },
      reminders: ['master'], actions: ['master'],
      notes: {
        de: [
          'Der Lehrling ist selbst für korrektes Abstimmen verantwortlich.',
          'Tot hat der Lehrling keine Fähigkeit mehr und darf mit seiner Geisterstimme frei abstimmen.',
        ],
        en: [
          'The Butler is responsible for voting correctly.',
          'A dead Butler has no ability and may use their vote token freely.',
        ],
      },
    },
    {
      id: 'drunk', name: 'Drunk', type: 'outsider', icon: 'mdi-glass-mug-variant',
      ability: {
        de: 'Du weißt nicht, dass du der Betrunkene bist. Du glaubst, ein Dorfbewohner zu sein, bist es aber nicht.',
        en: 'You do not know you are the Drunk. You think you are a Townsfolk character, but you are not.',
      },
      first: null, other: null, setup: true,
      reminders: ['isdrunk'], actions: [],
      notes: {
        de: [
          'Der Betrunkene erhält einen Dorfbewohner-Token und wird behandelt, als wäre er dieser – ohne echte Fähigkeit.',
          'Er darf (und soll) falsche Informationen bekommen.',
        ],
        en: [
          'The Drunk receives a Townsfolk token and is treated as that character – without the real ability.',
          'They may (and should) receive false information.',
        ],
      },
    },
    {
      id: 'recluse', name: 'Recluse', type: 'outsider', icon: 'mdi-account-cancel',
      ability: {
        de: 'Du giltst eventuell als böse und als Scherge oder Dämon, selbst wenn du tot bist.',
        en: 'You might register as evil & as a Minion or Demon, even if dead.',
      },
      first: null, other: null, reminders: [], actions: [],
      notes: {
        de: [
          'Der Erzähler entscheidet bei jeder Erkennung neu, als was der Eremit gilt.',
          'Gilt er als Scherge oder Dämon, hat er nicht dessen Fähigkeit.',
        ],
        en: [
          'The Storyteller decides each time what the Recluse registers as.',
          'Registering as a Minion or Demon does not grant that ability.',
        ],
      },
    },
    {
      id: 'saint', name: 'Saint', type: 'outsider', icon: 'mdi-church',
      ability: { de: 'Wenn du durch Hinrichtung stirbst, verliert dein Team.', en: 'If you die by execution, your team loses.' },
      first: null, other: null, reminders: [], actions: [],
      notes: {
        de: ['Stirbt der Held auf andere Weise, geht das Spiel weiter.', 'Vergiftet hingerichtet: Das Spiel geht weiter.'],
        en: ['If the Saint dies any other way, the game continues.', 'Executed while poisoned: the game continues.'],
      },
    },
    // Schergen
    {
      id: 'poisoner', name: 'Poisoner', type: 'minion', icon: 'mdi-bottle-tonic-skull',
      ability: {
        de: 'Jede Nacht wählst du einen Spieler: Er ist heute Nacht und morgen tagsüber vergiftet.',
        en: 'Each night, choose a player: they are poisoned tonight and tomorrow day.',
      },
      first: {
        de: 'Der Giftmischer zeigt auf einen Spieler. Lege VERGIFTET zu diesem Spieler.',
        en: 'The Poisoner points to a player. Mark that player POISONED.',
      },
      other: {
        de: 'Der Giftmischer zeigt auf einen Spieler. Lege VERGIFTET zu diesem Spieler.',
        en: 'The Poisoner points to a player. Mark that player POISONED.',
      },
      reminders: ['poisoned'], actions: ['poisoned'],
      notes: {
        de: [
          'Vergiftete Spieler werden normal geweckt, haben aber keine Fähigkeit und dürfen falsche Infos bekommen.',
          'Die Vergiftung endet in der Abenddämmerung (wird automatisch entfernt).',
          'Stirbt der Giftmischer oder wird zum Kannibalen, endet die Vergiftung.',
        ],
        en: [
          'Poisoned players wake as normal but have no ability and may receive false information.',
          'Poison ends at dusk (removed automatically).',
          'If the Poisoner dies or becomes the Imp, the poison ends.',
        ],
      },
    },
    {
      id: 'spy', name: 'Spy', type: 'minion', icon: 'mdi-eye',
      ability: {
        de: 'Jede Nacht siehst du das Grimoire. Du giltst eventuell als gut und als Dorfbewohner oder Fremder, selbst wenn du tot bist.',
        en: 'Each night, you see the Grimoire. You might register as good & as a Townsfolk or Outsider, even if dead.',
      },
      first: {
        de: 'Zeige der Spionin das Grimoire, so lange sie möchte (Tipp: die Spionin-Ansicht blendet deine Hinweise aus).',
        en: 'Show the Spy the Grimoire for as long as they need (tip: Spy view hides your hints).',
      },
      other: {
        de: 'Zeige der Spionin das Grimoire, so lange sie möchte (Tipp: die Spionin-Ansicht blendet deine Hinweise aus).',
        en: 'Show the Spy the Grimoire for as long as they need (tip: Spy view hides your hints).',
      },
      reminders: [], actions: [],
      notes: {
        de: [
          'Der Erzähler entscheidet bei jeder Erkennung, als was die Spionin gilt.',
          'Gilt er als Dorfbewohner, hat er nicht dessen Fähigkeit.',
        ],
        en: [
          'The Storyteller decides each time what the Spy registers as.',
          'Registering as a Townsfolk does not grant that ability.',
        ],
      },
    },
    {
      id: 'scarletwoman', name: 'Scarlet Woman', type: 'minion', icon: 'mdi-lipstick',
      ability: {
        de: 'Wenn 5 oder mehr Spieler leben und der Dämon stirbt, wirst du der Dämon. (Reisende zählen nicht.)',
        en: 'If there are 5 or more players alive & the Demon dies, you become the Demon. (Travellers don’t count.)',
      },
      first: null,
      other: {
        de: 'Nur wenn der Kolonialist heute zum Kannibalen wurde: Wecke ihn, zeige „Du bist“ und den Kannibalen.',
        en: 'Only if the Scarlet Woman became the Imp today: wake them, show “You are” and the Imp token.',
      },
      reminders: ['isdemon'], actions: [],
      notes: {
        de: [
          'Zählt die Spieler unmittelbar bevor der Dämon stirbt.',
          'Tötet sich der Kannibale nachts bei 5+ Lebenden selbst, muss der Kolonialist der neue Kannibale werden.',
        ],
        en: [
          'Count the players immediately before the Demon dies.',
          'If the Imp kills themself at night with 5+ alive, the Scarlet Woman must become the new Imp.',
        ],
      },
    },
    {
      id: 'baron', name: 'Baron', type: 'minion', icon: 'mdi-hat-fedora',
      ability: {
        de: 'Es sind zusätzliche Fremde im Spiel. [+2 Fremde]',
        en: 'There are extra Outsiders in play. [+2 Outsiders]',
      },
      first: null, other: null, setup: true, reminders: [], actions: [],
      notes: {
        de: ['Beim Aufbau: 2 Dorfbewohner durch 2 Fremde ersetzen.', 'Bleibt bestehen, auch wenn der Plantagenbesitzer stirbt.'],
        en: ['During setup: replace 2 Townsfolk with 2 Outsiders.', 'Does not revert if the Baron dies.'],
      },
    },
    // Dämon
    {
      id: 'imp', name: 'Imp', type: 'demon', icon: 'mdi-emoticon-devil',
      ability: {
        de: 'Jede Nacht* wählst du einen Spieler: Er stirbt. Wenn du dich so selbst tötest, wird ein Scherge zum Kannibalen.',
        en: 'Each night*, choose a player: they die. If you kill yourself this way, a Minion becomes the Imp.',
      },
      first: null,
      other: {
        de: 'Der Kannibale zeigt auf einen Spieler – dieser stirbt. Tötet er sich selbst, wird ein lebender Scherge zum Kannibalen (wecken, „Du bist“ + Kannibale zeigen).',
        en: 'The Imp points to a player – that player dies. If the Imp chose themself, an alive Minion becomes the Imp (wake them, show “You are” + Imp).',
      },
      reminders: ['dead'], actions: [],
      notes: {
        de: [
          'Der Kannibale darf auch tote Spieler wählen (z. B. um einen Krieger-Bluff zu stützen).',
          'Ein neuer Kannibale handelt erst in der nächsten Nacht.',
        ],
        en: [
          'The Imp may choose a dead player (e.g. to support a Soldier bluff).',
          'A new Imp does not act until the next night.',
        ],
      },
    },
  ];

  // Deutsche Rollennamen; `name` liefert den Namen in der aktiven Sprache
  const NAMES_DE = {
    washerwoman: 'Wäscherin', librarian: 'Bibliothekarin', investigator: 'Detektiv', chef: 'Koch',
    empath: 'Bärenführer', fortuneteller: 'Seherin', undertaker: 'Schamane', monk: 'Medizinfrau',
    ravenkeeper: 'Medium', virgin: 'Kind', slayer: 'Jägerin', soldier: 'Krieger', mayor: 'Häuptling',
    butler: 'Lehrling', drunk: 'Betrunkener', recluse: 'Eremit', saint: 'Held',
    poisoner: 'Giftmischer', spy: 'Spionin', scarletwoman: 'Kolonialist', baron: 'Plantagenbesitzer',
    imp: 'Kannibale',
  };
  // Deutsche Icons passend zu den deutschen Rollennamen; `icon` liefert das Icon der aktiven Sprache
  const ICONS_DE = {
    washerwoman: 'mdi-hanger', librarian: 'mdi-bookshelf', investigator: 'mdi-account-search', chef: 'mdi-pot-steam',
    empath: 'mdi-paw', fortuneteller: 'mdi-eye', undertaker: 'mdi-campfire', monk: 'mdi-mortar-pestle-plus',
    ravenkeeper: 'mdi-ghost', virgin: 'mdi-human-child', slayer: 'mdi-bow-arrow', soldier: 'mdi-spear',
    mayor: 'mdi-feather', butler: 'mdi-hammer', drunk: 'mdi-bottle-wine', recluse: 'mdi-pine-tree', saint: 'mdi-medal',
    poisoner: 'mdi-bottle-tonic-skull', spy: 'mdi-binoculars', scarletwoman: 'mdi-sail-boat', baron: 'mdi-barley',
    imp: 'mdi-bone',
  };
  CHARACTERS.forEach(c => {
    c.names = { de: NAMES_DE[c.id], en: c.name };
    c.icons = { de: ICONS_DE[c.id], en: c.icon };
    delete c.name;
    delete c.icon;
    Object.defineProperty(c, 'name', { get() { return I18N.L(this.names); }, enumerable: true });
    Object.defineProperty(c, 'icon', { get() { return I18N.L(this.icons); }, enumerable: true });
  });

  const BY_ID = Object.fromEntries(CHARACTERS.map(c => [c.id, c]));

  // Nachtreihenfolge (Trouble Brewing Nachtbogen)
  const FIRST_NIGHT = ['dusk', 'minioninfo', 'demoninfo', 'poisoner', 'spy', 'washerwoman', 'librarian',
    'investigator', 'chef', 'empath', 'fortuneteller', 'butler', 'dawn'];
  const OTHER_NIGHTS = ['dusk', 'poisoner', 'monk', 'scarletwoman', 'imp', 'ravenkeeper', 'empath',
    'fortuneteller', 'undertaker', 'butler', 'spy', 'dawn'];

  const SPECIAL_STEPS = {
    dusk: {
      name: { de: 'Abenddämmerung', en: 'Dusk' }, icon: 'mdi-weather-sunset-down',
      text: {
        de: '„Alle Spieler, Augen zu.“ Prüfe, dass alle die Augen geschlossen haben.',
        en: '“All players, eyes closed.” Check that everyone has their eyes closed.',
      },
    },
    minioninfo: {
      name: { de: 'Schergen-Info', en: 'Minion info' }, icon: 'mdi-account-group',
      text: {
        de: 'Wecke alle Schergen, lass sie Blickkontakt aufnehmen. Zeige „Das ist der Dämon“ und zeige auf den Dämon. Schergen schlafen lassen.',
        en: 'Wake all Minions and let them make eye contact. Show “This is the Demon” and point to the Demon. Put the Minions to sleep.',
      },
    },
    demoninfo: {
      name: { de: 'Dämonen-Info', en: 'Demon info' }, icon: 'mdi-emoticon-devil-outline',
      text: {
        de: 'Wecke den Dämon. Zeige „Das sind deine Schergen“ und zeige auf jeden Schergen. Zeige dann „Diese Charaktere sind nicht im Spiel“ und 3 gute Charaktere, die nicht im Spiel sind (ideal: 2 Dorfbewohner, 1 Fremder).',
        en: 'Wake the Demon. Show “These are your Minions” and point to each Minion. Then show “These characters are not in play” and 3 good characters that are not in play (ideally 2 Townsfolk and 1 Outsider).',
      },
    },
    dawn: {
      name: { de: 'Morgengrauen', en: 'Dawn' }, icon: 'mdi-weather-sunset-up',
      text: {
        de: 'Warte 5–10 Sekunden. „Alle Spieler, Augen auf.“ Verkünde sofort, wer in der Nacht gestorben ist – aber nicht wie. Ist niemand gestorben, sag das, aber nicht warum.',
        en: 'Wait 5–10 seconds. “All players, eyes open.” Immediately announce who died at night – but not how. If nobody died, say so, but not why.',
      },
    },
  };

  // Vorschläge aus dem Regelbuch (8 Spieler)
  const PRESETS = [
    {
      name: { de: 'Einsteiger – chaotisch & informationsreich', en: 'Beginner – chaotic & information-rich' },
      chars: ['chef', 'empath', 'fortuneteller', 'undertaker', 'virgin', 'drunk', 'scarletwoman', 'imp'],
      drunkAs: 'investigator',
      hint: {
        de: 'Dem betrunkenen Detektiv falsche Infos geben. Er stirbt nicht durch Nominierung des Kindes!',
        en: 'Give the drunk Investigator false information. They cannot die by nominating the Virgin!',
      },
    },
    {
      name: { de: 'Ruhiger', en: 'Quieter' },
      chars: ['empath', 'fortuneteller', 'ravenkeeper', 'slayer', 'mayor', 'saint', 'poisoner', 'imp'],
      hint: {
        de: 'Wird der Häuptling nachts angegriffen: lieber jemand anderen sterben lassen – z. B. das Medium.',
        en: 'If the Mayor is attacked at night, consider killing another player instead – perhaps the Ravenkeeper?',
      },
    },
    {
      name: { de: 'Fortgeschritten', en: 'Advanced' },
      chars: ['washerwoman', 'fortuneteller', 'undertaker', 'slayer', 'virgin', 'recluse', 'spy', 'imp'],
      hint: {
        de: 'Der Eremit kann für Seherin, Schamane und Jägerin als Dämon gelten. Die Spionin kann für Kind, Schamane und Wäscherin als Dorfbewohner gelten.',
        en: 'The Recluse can register as the Demon to the Fortune Teller, Undertaker and Slayer. The Spy can register as a Townsfolk to the Virgin, Undertaker and Washerwoman.',
      },
    },
  ];

  const INFO_TOKENS = [
    { de: 'Das ist der Dämon', en: 'This is the Demon' },
    { de: 'Das sind deine Schergen', en: 'These are your Minions' },
    { de: 'Diese Charaktere sind nicht im Spiel', en: 'These characters are not in play' },
    { de: 'Du bist', en: 'You are' },
    { de: 'Dieser Spieler ist', en: 'This player is' },
    { de: 'Dieser Charakter hat dich gewählt', en: 'This character selected you' },
    { de: 'Benutzt du heute Nacht deine Fähigkeit?', en: 'Do you want to use your ability tonight?' },
    { de: 'Wähle einen Spieler', en: 'Choose a player' },
  ];

  window.BOTC = { TYPES, DISTRIBUTION, REMINDERS, CHARACTERS, BY_ID, FIRST_NIGHT, OTHER_NIGHTS, SPECIAL_STEPS, PRESETS, INFO_TOKENS };
})();
