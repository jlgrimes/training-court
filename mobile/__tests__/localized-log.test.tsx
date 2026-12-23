/**
 * Non-English battle logs (feedback #1089, a Brazilian Portuguese PTCG Live client): the replay engine
 * only understands English logs, so the log page shows the turn-by-turn log instead of an empty board,
 * and multi-prize knockouts are counted.
 */
import { isReplaySupported, parseBattleLog } from '@training-court/core';
import { screen } from '@testing-library/react-native';

import { renderApp, USER } from '../test/app';
import { fake } from '../test/fake-supabase';
import { layoutLogDetail } from '../test/helpers';

// Real export, anonymized and trimmed to the lines that matter.
const PT_LOG = `Preparação
BrPtOpponent escolheu coroa para a jogada inicial de moeda.
BrPtPlayer venceu a jogada de moeda.
BrPtPlayer decidiu jogar primeiro.
BrPtOpponent comprou 7 cartas para a mão inicial.
- 7 cartas compradas.
BrPtPlayer comprou 7 cartas para a mão inicial.
- 7 cartas compradas.
BrPtOpponent jogou Torchic no Campo Ativo.
BrPtPlayer jogou Ogerpon Máscara Turquesa ex no Campo Ativo.

Turno de BrPtPlayer
BrPtPlayer comprou Ogerpon Máscara Turquesa ex.
BrPtPlayer jogou Ogerpon Máscara Turquesa ex no Banco.
BrPtPlayer jogou Ogerpon Máscara Turquesa ex no Banco.
BrPtPlayer encerrou seu turno.

Turno de BrPtOpponent
BrPtOpponent comprou uma carta.
BrPtOpponent jogou Dreepy no Banco.
BrPtOpponent jogou Torchic no Banco.
BrPtOpponent jogou Budew no Banco.
BrPtOpponent encerrou seu turno.

Turno de BrPtPlayer
BrPtPlayer comprou Celebi.
BrPtPlayer jogou Chikorita no Banco.
BrPtPlayer encerrou seu turno.

Turno de BrPtOpponent
BrPtOpponent comprou uma carta.
BrPtOpponent evoluiu Dreepy para Drakloak no Banco.
BrPtOpponent evoluiu Dreepy para Drakloak no Banco.

Turno de BrPtPlayer
BrPtPlayer comprou Kit Caça-inseto.
BrPtPlayer encerrou seu turno.

Turno de BrPtOpponent
BrPtOpponent comprou uma carta.
BrPtOpponent evoluiu Drakloak para Dragapult ex no Banco.
BrPtOpponent evoluiu Torchic para Combusken no Banco.
Ogerpon Máscara Turquesa ex de BrPtPlayer foi Nocauteado!
BrPtOpponent pegou 2 cartas de Prêmio.

Turno de BrPtPlayer
BrPtPlayer comprou Fezandipiti ex.
BrPtPlayer jogou Fezandipiti ex no Banco.
BrPtPlayer evoluiu Chikorita para Bayleef no Banco.
BrPtPlayer evoluiu Bayleef para Meganium no Banco.
BrPtPlayer jogou Applin no Banco.
BrPtPlayer evoluiu Applin para Dipplin no Banco.
BrPtPlayer evoluiu Dipplin para Hydrapple ex no Banco.
Dragapult ex de BrPtOpponent foi Nocauteado!
BrPtPlayer pegou 2 cartas de Prêmio.

Turno de BrPtOpponent
BrPtOpponent comprou uma carta.
BrPtOpponent evoluiu Dreepy para Drakloak no Banco.
BrPtOpponent jogou Moltres no Banco.
BrPtOpponent evoluiu Combusken para Blaziken ex no Banco.
Hydrapple ex de BrPtPlayer foi Nocauteado!
BrPtOpponent pegou 2 cartas de Prêmio.

Turno de BrPtPlayer
BrPtPlayer comprou Hydrapple ex.
BrPtPlayer jogou Applin no Banco.
BrPtPlayer evoluiu Applin para Dipplin no Banco.
BrPtPlayer evoluiu Dipplin para Hydrapple ex no Banco.
Blaziken ex de BrPtOpponent foi Nocauteado!
BrPtPlayer pegou 2 cartas de Prêmio.

Turno de BrPtOpponent
BrPtOpponent comprou uma carta.

Turno de BrPtPlayer
BrPtPlayer comprou Bayleef.
Moltres de BrPtOpponent foi Nocauteado!
BrPtPlayer pegou uma carta de Prêmio.

Turno de BrPtOpponent
BrPtOpponent comprou uma carta.
BrPtOpponent evoluiu Dreepy para Drakloak no Banco.
BrPtOpponent jogou Fezandipiti ex no Banco.
O oponente se rendeu. BrPtPlayer venceu.`;

beforeEach(() => fake.reset());

test('pt-br log: prizes from "pegou 2 cartas de Prêmio" are counted and the replay is not used', () => {
  const log = parseBattleLog(PT_LOG, 'log-pt', '2026-12-17T16:38:00Z', null, null, 'BrPtPlayer');
  expect(log.language).toBe('pt-br');
  expect(log.winner).toBe('BrPtPlayer');
  expect(log.sections[log.sections.length - 1].prizesAfterTurn).toEqual({ BrPtOpponent: 2, BrPtPlayer: 1 });
  expect(isReplaySupported(log.language)).toBe(false);
  expect(isReplaySupported('en')).toBe(true);
});

test('a Portuguese log opens on its turn-by-turn log, not an empty replay board', async () => {
  fake.seed('logs', [{ id: 'log-pt', user: USER.id, archetype: 'hydrapple,meganium', opp_archetype: 'dragapult,blaziken', result: 'W', turn_order: '1', format: 'TEF-DLR', decklist_id: null, notes: null, log: PT_LOG }]);
  await renderApp({ pathname: '/logs/[id]', params: { id: 'log-pt' } }, { screenName: 'BrPtPlayer' });
  await layoutLogDetail();
  expect(await screen.findByTestId('log-detail-timeline')).toBeTruthy();
  expect(screen.getByText('Replay reconstruction is not available for this log language.')).toBeTruthy();
  expect(screen.getAllByText('Turno de BrPtPlayer').length).toBeGreaterThan(0);
  expect(screen.getAllByText('Prizes left Opp 2 · You 1').length).toBeGreaterThan(0);
  expect(screen.queryByLabelText('Replay board')).toBeNull();
});
