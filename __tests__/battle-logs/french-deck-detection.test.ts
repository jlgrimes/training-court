import { parseBattleLog } from '@/components/battle-logs/utils/battle-log.utils';
import { getBattleLogMetadataFromLog } from '@/components/battle-logs/BattleLogInput/BattleLogInput.utils';
import { determineArchetype } from '@/components/archetype/utils/archetype.utils';
import { getPokemonToFind } from '@/lib/i18n/pokemon';
import { FRENCH_POKEMON_NAMES, toEnglishPokemonNames } from '@/lib/i18n/pokemon-names';
import { battleLogFrench } from '@/components/battle-logs/utils/testing-files/battleLogFrench';

const parse = (log: string) => parseBattleLog(log, 'logId', '2026-12-20', null, null, null);

describe('French log deck detection (feedback 1091)', () => {
  it("does not give the opponent this player's deck from an attack on it", () => {
    const parsed = parse(battleLogFrench);

    expect(parsed.language).toBe('fr');
    expect(getBattleLogMetadataFromLog(parsed, 'FrJoueur')).toMatchObject({
      archetype: 'zoroark', opp_archetype: 'manectric-mega', result: 'W', turn_order: '1',
    });
  });

  it('reads French card names: Mega Pokémon, trainer-owned Pokémon and evolutions', () => {
    const deck = (...lines: string[]) => determineArchetype(lines, 'Joueur', 'fr');

    expect(deck('Joueur a joué Méga-Kangourex-ex sur le Banc.')).toBe('kangaskhan-mega');
    expect(deck('Joueur a joué Zoroark-ex de N sur le Poste Actif.')).toBe('zoroark');
    expect(deck('Joueur a fait évoluer Dispareptil en Lanssorien-ex sur le Banc.')).toBe('dragapult');
    expect(deck('Joueur a joué Fantyrm sur le Banc.')).toBe('dragapult');
    expect(deck('Joueur a attaché Énergie Plante de base à Pomdorochi-ex sur le Banc.')).toBe('hydrapple');
    expect(deck('Mélofée-ex de Lilie de Joueur a été mis K.O. !')).toBe('clefairy');
    expect(deck('Fortusimia de Joueur a utilisé Adréna-Mental.')).toBeUndefined();
    // An attack names its target: none of these lines are evidence of Joueur's deck.
    expect(deck('Larvibule de Joueur a utilisé Sécrétion sur Zorua de N de Adversaire et a infligé 20 dégâts.')).toBeUndefined();
    expect(deck('Lewsor de Joueur a utilisé Petit Décalage sur Lanssorien-ex de Adversaire.')).toBeUndefined();
  });

  it('has a French name for every Pokémon the English deck list looks for', () => {
    const species = getPokemonToFind('en').flat(2)
      .map((name) => name.replace(/^(mega |n's |team rocket's |hisuian |bloodmoon |origin forme )/, '').replace(/ ex$/, ''));
    // Names that are the same in French are not in the table; check that they really are the same.
    const sameInFrench = ['lugia', 'zoroark', 'alakazam', 'lucario', 'sharpedo', 'mewtwo', 'absol', 'typhlosion', 'rayquaza',
      'diancie', 'yanmega', 'darkrai', 'miraidon', 'gardevoir', 'regigigas', 'regidrago', 'palkia', 'terapagos', 'giratina',
      'arceus', 'entei', 'dialga', 'ogerpon'];
    const missing = species.filter((name) => !FRENCH_POKEMON_NAMES[name] && !sameInFrench.includes(name));
    expect(missing).toEqual([]);
  });

  it('only rewrites whole names', () => {
    expect(toEnglishPokemonNames('joueur a joué méganium sur le banc.', 'fr')).toBe('joueur a joué meganium sur le banc.');
    expect(toEnglishPokemonNames('joueur a joué stari et staross.', 'fr')).toBe('joueur a joué staryu et starmie.');
    expect(toEnglishPokemonNames('la carte abracadabra', 'fr')).toBe('la carte abracadabra');
    expect(toEnglishPokemonNames('zorua de n', 'es')).toBe('zorua de n');
  });
});
