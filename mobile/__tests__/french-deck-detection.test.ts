/**
 * French logs (feedback 1091): an attack line names its target, so the opponent was given this player's
 * deck, and French card names ("Méga-Élecsprint-ex") never matched the English deck list.
 * Same detection as the website (packages/core).
 */
import { determineArchetype, FRENCH_POKEMON_NAMES, getBattleLogMetadataFromLog, getPokemonToFind, parseBattleLog, toEnglishPokemonNames } from '@training-court/core';

// A French TCG Live log from the report, shortened, with player names replaced.
const battleLogFrench = `Préparation
FrJoueur a choisi pile pour le lancer de pièce initial.
FrJoueur a gagné le lancer de pièce.
FrJoueur a décidé de jouer en premier.
FrJoueur a pioché 7 cartes pour sa main de départ.
- 7 cartes piochées.
   • Zoroark-ex de N, Détermination de Lilie, PP Plus de N, Casque Punk, Art Secret de Jeannine, Zorua de N, Ordres du Boss
FrAdversaire a pioché 7 cartes pour sa main de départ.
- 7 cartes piochées.
FrJoueur a joué Zorua de N sur le Poste Actif.
FrAdversaire a joué Larvibule sur le Poste Actif.

Tour de FrJoueur
FrJoueur a pioché Zorua de N.
FrJoueur a joué Zorua de N sur le Banc.
FrJoueur a mis fin à son tour.

Tour de FrAdversaire
FrAdversaire a pioché une carte.
FrAdversaire a joué Poffin Copain-Copain.
- FrAdversaire a pioché 2 cartes et les a jouées sur le Banc.
   • Dynavolt, Dynavolt
- FrAdversaire a mélangé son deck.
FrAdversaire a joué Magnéti sur le Banc.
FrAdversaire a attaché Énergie Électrique Voltaïque à Larvibule sur le Poste Actif.
Larvibule de FrAdversaire a utilisé Sécrétion sur Zorua de N de FrJoueur et a infligé 20 dégâts. Zorua de N de FrJoueur a reçu 10 dégâts supplémentaires à cause de sa Faiblesse face au type Plante.
- Analyse des dégâts :
   • Dégâts de base : 10 dégâts
   • Faiblesse face au type Plante : 10 dégâts
   • Total de dégâts : 20 dégâts

- FrAdversaire a lancé une pièce et elle est tombée sur face.
- Zorua de N de FrJoueur est maintenant Paralysé.

Tour de FrJoueur
FrJoueur a pioché Entraînement de Karatéka.
FrJoueur a fait évoluer Zorua de N en Zoroark-ex de N sur le Banc.
FrJoueur a attaché Casque Punk à Zorua de N sur le Poste Actif.
FrJoueur a joué Art Secret de Jeannine.
- FrJoueur a attaché Énergie Obscurité de base à Zorua de N sur le Poste Actif.
- FrJoueur a attaché Énergie Obscurité de base à Zoroark-ex de N sur le Banc.
- FrJoueur a mélangé son deck.
- Zorua de N de FrJoueur est maintenant Empoisonné.
Zoroark-ex de N de FrJoueur a utilisé Troc.
- FrJoueur a défaussé Ordres du Boss.
- FrJoueur a pioché 2 cartes.
   • Énergie Obscurité de base, Poké Registre
FrJoueur a attaché Énergie Obscurité de base à Zoroark-ex de N sur le Banc.
FrJoueur a joué Poké Registre.
- FrJoueur a pioché Zekrom de N.
- FrJoueur a mélangé son deck.
FrJoueur a joué Zekrom de N sur le Banc.
Zorua de N de FrJoueur n’est plus Paralysé.
FrJoueur a mis fin à son tour.

Contrôle Pokémon
Un marqueur de dégâts a été placé sur Zorua de N de FrJoueur à cause de l’État Spécial Empoisonné.

Tour de FrAdversaire
FrAdversaire a fait évoluer Dynavolt en Méga-Élecsprint-ex sur le Poste Actif.
FrAdversaire a attaché Énergie Électrique de base à Méga-Élecsprint-ex sur le Poste Actif.
FrAdversaire a joué Levalendura comme Stade.
- FrJoueur a défaussé Tour d'Observation de la Team Rocket.
FrAdversaire a joué Levalendura.
- FrAdversaire a déplacé Énergie Électrique de base de FrAdversaire vers sa main.
Magnéton de FrAdversaire a utilisé Décharge Survoltée.
- FrAdversaire a attaché Énergie Électrique de base à Méga-Élecsprint-ex sur le Poste Actif.

L’adversaire a concédé la partie. FrJoueur gagne.`;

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
