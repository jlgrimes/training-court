import { determineArchetype, normalizeArchetype } from "@/components/archetype/utils/archetype.utils";

describe('archetype utils', () => {
  it('should determine archetype from playing a Pokemon', () => {
    const mockLog = [
      `comp0cker played Regidrago VSTAR onto his bench`,
    ];
    expect(determineArchetype(mockLog, 'comp0cker', 'en')).toEqual('regidrago');
  });

  it('should correctly determine archetype in German', () => {
    const mockLog = [
      `comp0cker hat Ur-Palkia-V auf der Bank zu Ur-Palkia-VSTAR entwickelt.`,
    ];
    expect(determineArchetype(mockLog, 'comp0cker', 'de')).toEqual('palkia-origin');
  });

  it('should correctly determine archetype from evolving', () => {
    const mockLog = [
      `- comp0cker evolved into Regidrago VSTAR`,
    ];
    expect(determineArchetype(mockLog, 'comp0cker', 'en')).toEqual('regidrago');
  })

  // Synthetic log lines for the newly listed archetypes
  it.each([
    ['comp0cker evolved Slowpoke to Slowking on the Bench.', 'slowking'],
    ["comp0cker played N's Zoroark ex to the Bench.", 'zoroark'],
    ['comp0cker evolved Kadabra to Alakazam on the Bench.', 'alakazam'],
    ['comp0cker played Dhelmise to the Bench.', 'dhelmise'],
    ['comp0cker evolved Buneary to Mega Lopunny ex on the Bench.', 'lopunny-mega'],
    ['comp0cker evolved Dwebble to Crustle on the Bench.', 'crustle'],
    ['comp0cker evolved Drilbur to Mega Excadrill ex on the Bench.', 'excadrill-mega'],
    ['comp0cker evolved Riolu to Mega Lucario ex on the Bench.', 'lucario-mega'],
    ["comp0cker evolved Team Rocket's Murkrow to Team Rocket's Honchkrow on the Bench.", 'honchkrow'],
    ['comp0cker evolved Carvanha to Mega Sharpedo ex on the Bench.', 'sharpedo-mega'],
    ["comp0cker evolved Cynthia's Gabite to Cynthia's Garchomp ex on the Bench.", 'garchomp'],
    ['comp0cker evolved Bayleef to Meganium on the Bench.', 'meganium'],
    ["comp0cker evolved Marnie's Morgrem to Marnie's Grimmsnarl ex on the Bench.", 'grimmsnarl'],
    ["comp0cker played Team Rocket's Mewtwo ex to the Bench.", 'mewtwo'],
    ['comp0cker evolved Frogadier to Mega Greninja ex on the Bench.', 'greninja-mega'],
    ['comp0cker evolved Frogadier to Greninja ex on the Bench.', 'greninja'],
    ["comp0cker evolved Hop's Phantump to Hop's Trevenant on the Bench.", 'trevenant'],
    ['comp0cker evolved Staryu to Mega Starmie ex on the Bench.', 'starmie-mega'],
    ["comp0cker played Lillie's Clefairy ex to the Bench.", 'clefairy'],
    ['comp0cker played Mega Absol ex to the Bench.', 'absol-mega'],
    ['comp0cker evolved Kakuna to Beedrill ex on the Bench.', 'beedrill'],
    ['comp0cker evolved Trumbeak to Toucannon on the Bench.', 'toucannon'],
    ['comp0cker evolved Toxel to Toxtricity on the Bench.', 'toxtricity'],
    ["comp0cker evolved Ethan's Quilava to Ethan's Typhlosion on the Bench.", 'typhlosion'],
    ['comp0cker evolved Lampent to Mega Chandelure ex on the Bench.', 'chandelure-mega'],
    ["comp0cker evolved Steven's Metang to Steven's Metagross ex on the Bench.", 'metagross'],
    ['comp0cker played Mega Kangaskhan ex to the Bench.', 'kangaskhan-mega'],
    ['comp0cker evolved Electrike to Mega Manectric ex on the Bench.', 'manectric-mega'],
    ['comp0cker evolved Ivysaur to Mega Venusaur ex on the Bench.', 'venusaur-mega'],
    ['comp0cker evolved Tynamo to Eelektrik on the Bench.', 'eelektrik'],
    ['comp0cker played Mega Diancie ex to the Bench.', 'diancie-mega'],
    ['comp0cker evolved Yanma to Yanmega ex on the Bench.', 'yanmega'],
    ['comp0cker played Mega Darkrai ex to the Bench.', 'darkrai-mega'],
    ['comp0cker evolved Minccino to Cinccino ex on the Bench.', 'cinccino'],
    ['comp0cker played Mega Rayquaza ex to the Bench.', 'rayquaza-mega'],
  ])('detects new archetype: %s', (line, expected) => {
    expect(determineArchetype([line], 'comp0cker', 'en')).toEqual(expected);
  });

  it('keeps existing priority: regigigas still beats regidrago', () => {
    const mockLog = [
      'comp0cker played Regidrago V to the Bench.',
      'comp0cker played Regigigas V to the Bench.',
    ];
    expect(determineArchetype(mockLog, 'comp0cker', 'en')).toEqual('regigigas');
  });

  it('keeps existing associations: Impidimp still maps to grimmsnarl,froslass', () => {
    expect(determineArchetype(["comp0cker played Marnie's Impidimp to the Bench.", "comp0cker evolved Marnie's Morgrem to Marnie's Grimmsnarl ex on the Bench."], 'comp0cker', 'en')).toEqual('grimmsnarl,froslass');
  });

  it('Radiant Greninja alone does not count as a Greninja deck', () => {
    expect(determineArchetype(['comp0cker played Radiant Greninja to the Bench.'], 'comp0cker', 'en')).toBeUndefined();
  });

  it('plain Rayquaza is not Mega Rayquaza', () => {
    expect(determineArchetype(['comp0cker played Rayquaza to the Bench.'], 'comp0cker', 'en')).toBeUndefined();
  });

  it('Mega Rayquaza beats Mega Kangaskhan regardless of log order', () => {
    const ray = 'comp0cker played Mega Rayquaza ex to the Bench.';
    const kang = 'comp0cker played Mega Kangaskhan ex to the Bench.';
    expect(determineArchetype([ray, kang], 'comp0cker', 'en')).toEqual('rayquaza-mega');
    expect(determineArchetype([kang, ray], 'comp0cker', 'en')).toEqual('rayquaza-mega');
    expect(determineArchetype([kang], 'comp0cker', 'en')).toEqual('kangaskhan-mega');
  });

  it('Talonflame Dusknoir matches Talonflame with any Dusknoir-line card and always returns talonflame,dusknoir', () => {
    const talon = 'comp0cker played Talonflame ex to the Bench.';
    const dusknoir = 'comp0cker played Dusknoir to the Bench.';
    const dusclops = 'comp0cker played Dusclops to the Bench.';
    const duskull = 'comp0cker played Duskull to the Bench.';
    const kang = 'comp0cker played Mega Kangaskhan ex to the Bench.';
    const fletchling = 'comp0cker played Fletchling to the Bench.';
    expect(determineArchetype([talon, duskull], 'comp0cker', 'en')).toEqual('talonflame,dusknoir');
    expect(determineArchetype([talon, dusclops], 'comp0cker', 'en')).toEqual('talonflame,dusknoir');
    expect(determineArchetype([talon, dusknoir], 'comp0cker', 'en')).toEqual('talonflame,dusknoir');
    expect(determineArchetype([dusknoir, talon], 'comp0cker', 'en')).toEqual('talonflame,dusknoir');
    expect(determineArchetype([kang, talon, duskull], 'comp0cker', 'en')).toEqual('talonflame,dusknoir');
    expect(determineArchetype([kang, talon, dusknoir], 'comp0cker', 'en')).toEqual('talonflame,dusknoir');
    expect(determineArchetype([duskull], 'comp0cker', 'en')).toBeUndefined();
    expect(determineArchetype([dusclops], 'comp0cker', 'en')).toBeUndefined();
    expect(determineArchetype([dusknoir], 'comp0cker', 'en')).toBeUndefined();
    expect(determineArchetype([talon], 'comp0cker', 'en')).toBeUndefined();
    expect(determineArchetype([fletchling, duskull], 'comp0cker', 'en')).toBeUndefined();
    expect(determineArchetype([kang, talon], 'comp0cker', 'en')).toEqual('kangaskhan-mega');
    expect(determineArchetype([kang, duskull], 'comp0cker', 'en')).toEqual('kangaskhan-mega');
  });
});

describe('deck detection fixes (feedback 901, 1058, 1015)', () => {
  it("does not read the player's own name as their deck (feedback 901: 'Arceus90001')", () => {
    expect(determineArchetype(['Arceus90001 played Dwebble to the Bench.'], 'Arceus90001', 'en')).toBeUndefined();
    expect(determineArchetype(["Arceus90001's Dwebble was Knocked Out!"], 'Arceus90001', 'en')).toBeUndefined();
    expect(determineArchetype(['SlowkingFan played Dreepy to the Bench.'], 'SlowkingFan', 'en')).toEqual('dragapult');
  });

  it('still finds a Pokémon whose name contains the player name', () => {
    expect(determineArchetype(["Mew played Team Rocket's Mewtwo ex to the Bench."], 'Mew', 'en')).toEqual('mewtwo');
  });

  it('labels Hydrapple decks Hydrapple, not Dipplin or Meganium (feedback 1058)', () => {
    const hydrapple = [
      'opp played Applin to the Bench.',
      'opp evolved Applin to Dipplin on the Bench.',
      'opp evolved Dipplin to Hydrapple ex on the Bench.',
      'opp evolved Bayleef to Meganium on the Bench.',
    ];
    expect(determineArchetype(hydrapple, 'opp', 'en')).toEqual('hydrapple');
    expect(determineArchetype(hydrapple.slice(0, 2), 'opp', 'en')).toEqual('dipplin');
  });

  it('labels Mega Sharpedo decks that run Tatsugiri as Mega Sharpedo (feedback 1015)', () => {
    expect(determineArchetype([
      'me played Tatsugiri to the Bench.',
      'me evolved Carvanha to Mega Sharpedo ex on the Bench.',
    ], 'me', 'en')).toEqual('sharpedo-mega');
  });

  it.each([
    // Spanish: Latin America and Spain
    ['es', 'jugador hizo que el Dreepy en Banca evolucione a Drakloak.', 'dragapult'],
    ['es', 'El Mega-Kangaskhan ex de jugador usó Encargo Urgente.', 'kangaskhan-mega'],
    ['es', '¡El Slowking de jugador quedó Fuera de Combate!', 'slowking'],
    ['es', 'jugador ha hecho que el Tarountula del Team Rocket en Banca evolucione a Spidops del Team Rocket.', 'spidops,mewtwo'],
    ['es', 'jugador ha puesto en juego a Dhelmise en la Banca.', 'dhelmise'],
    // Italian
    ['it', 'giocatore ha fatto evolvere Slowpoke in panchina in Slowking.', 'slowking'],
    ['it', 'Mega Kangaskhan-ex di giocatore ha usato Sbrigare Commissioni.', 'kangaskhan-mega'],
    ['it', 'giocatore ha giocato Dhelmise in panchina.', 'dhelmise'],
  ] as const)('reads %s deck lines: %s', (language, line, expected) => {
    expect(determineArchetype([line], line.includes('giocatore') ? 'giocatore' : 'jugador', language)).toEqual(expected);
  });

  it("ignores the opponent's Pokémon named in an attack that deals damage", () => {
    const attack = 'Mega Rayquaza-ex di altro ha usato Tempesta di Smeraldo su Mega Kangaskhan-ex di giocatore, infliggendo 200 danni.';
    expect(determineArchetype([attack], 'giocatore', 'it')).toBeUndefined();
  });
});

describe('decks named by two Pokémon (feedback 1066)', () => {
  const lines = (...cards: string[]) => cards.map((card) => `me played ${card} to the Bench.`);

  it.each([
    ['dragapult,blaziken', ['Dreepy', 'Torchic']],
    ['dragapult,dusknoir', ['Dreepy', 'Duskull']],
    ['alakazam,dusknoir', ['Alakazam', 'Dusclops']],
    ['dipplin,thwackey', ['Applin', 'Grookey']],
    ['lopunny-mega,cacturne', ['Mega Lopunny ex', 'Cacnea']],
  ])('finds %s', (expected, cards) => {
    expect(determineArchetype(lines(...cards), 'me', 'en')).toEqual(expected);
    expect(determineArchetype(lines(cards[0]), 'me', 'en')).toEqual(expected.split(',')[0]);
  });

  it('leaves off a second card that many players do not name their deck after', () => {
    expect(determineArchetype([...lines('Dreepy'), 'me played Crushing Hammer.'], 'me', 'en')).toEqual('dragapult');
    expect(determineArchetype(lines('Mega Excadrill ex', 'Beldum'), 'me', 'en')).toEqual('excadrill-mega');
  });

  it("does not take the second Pokémon from the opponent's side", () => {
    expect(determineArchetype([...lines('Dreepy'), 'opp played Torchic to the Bench.'], 'me', 'en')).toEqual('dragapult');
  });

  it('names Dhelmise and Typhlosion decks after themselves, not after a helper Pokémon', () => {
    expect(determineArchetype(lines('Shuppet', 'Dhelmise'), 'me', 'en')).toEqual('dhelmise');
    expect(determineArchetype(lines('Shuppet'), 'me', 'en')).toEqual('banette');
    expect(determineArchetype(lines('Dreepy', "Ethan's Cyndaquil"), 'me', 'en')).toEqual('typhlosion');
  });
});

describe('decks named by the wrong card, or not at all (feedback 1099)', () => {
  const lines = (...cards: string[]) => cards.map((card) => `me played ${card} to the Bench.`);

  it.each([
    ['kangaskhan-mega,clefairy', ["Lillie's Clefairy ex", 'Mega Kangaskhan ex']],
    ['excadrill-mega', ['Metagross', 'Drilbur']],
    ['lucario-mega', ['Lunatone', 'Riolu']],
    ['venusaur-mega', ['Teal Mask Ogerpon ex', 'Bulbasaur']],
  ])('names %s after its attacker, not its helper', (expected, [helper, attacker]) => {
    expect(determineArchetype(lines(helper, attacker), 'me', 'en')).toEqual(expected);
    expect(determineArchetype(lines(helper), 'me', 'en')).not.toEqual(expected);
  });

  it.each([
    ['Drilbur', 'excadrill-mega'], ['Riolu', 'lucario-mega'], ['Bulbasaur', 'venusaur-mega'], ['Murkrow', 'honchkrow'],
    ["Cynthia's Gible", 'garchomp'], ['Abra', 'alakazam'], ['Staryu', 'starmie-mega'],
  ])('finds the deck when only %s came out', (card, expected) => {
    expect(determineArchetype(lines(card), 'me', 'en')).toEqual(expected);
  });

  it('leaves a deck alone when its real attacker is on the board', () => {
    expect(determineArchetype(lines('Slowking', 'Mega Kangaskhan ex', "Lillie's Clefairy ex"), 'me', 'en')).toEqual('slowking');
    expect(determineArchetype(lines('Ceruledge ex', 'Drilbur'), 'me', 'en')).toEqual('ceruledge');
  });

  it('matches whole card names only', () => {
    expect(determineArchetype(lines('Crabrawler'), 'me', 'en')).toBeUndefined();
  });
});

describe('normalizeArchetype', () => {
  it.each([
    ['greninja-mega,dudunsparce', 'greninja-mega,dudunsparce'],
    ['Greninja Mega,dudunsparce', 'greninja-mega,dudunsparce'],
    ['Greninja Mega / Dudunsparce', 'greninja-mega,dudunsparce'],
    ['alakazam, dunsparce', 'alakazam,dunsparce'],
    ['', ''],
  ])('%s -> %s', (input, expected) => {
    expect(normalizeArchetype(input)).toEqual(expected);
  });
});
