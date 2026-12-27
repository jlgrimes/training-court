import { matchupWinRate, type Wrapped, type WrappedDeck } from '@training-court/core';
import type { ReactElement } from 'react';
import { StyleSheet, View } from 'react-native';

import { categoryLabel, placementLabel } from '@/features/tournaments/labels';
import { locale, t } from '@/i18n';
import { archetypeLabel, DeckSprites, radius, space, Wordmark } from '@/ui';

import { Bar, CountUp, Hopper, ink, n, pct, Pill, LOSS_CARD, recordText, ResultBar, Rise, T, WhiteCard, WIN_CARD, type Backdrop, type Band, type BandName, type CardTone } from './wrapped-parts';

export interface SlideProps {
  data: Wrapped;
  name: string | null;
  band: Band;
  /** Space the slide can draw in, after the bars and buttons around it. */
  height: number;
  width: number;
}
export type Slide = { key: string; Content: (p: SlideProps) => ReactElement; band: BandName; backdrop: Backdrop };

const monthName = (month: number, style: 'long' | 'narrow') => new Date(2026, month, 1).toLocaleDateString(locale(), { month: style });
// "J", "F"... where that's how months are written, and plain numbers where the short name is too wide ("10月").
const monthLetter = (month: number) => (['ja', 'ko', 'zh-Hans', 'th'].includes(locale()) ? String(month + 1) : monthName(month, 'narrow'));
const dayName = (day: string) => {
  const [y, m, d] = day.slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(locale(), { month: 'short', day: 'numeric' });
};
const gamesLabel = (count: number) => (count === 1 ? t('mobile.logs.oneGame', '1 game') : t('mobile.logs.games', '{count} games', { count: n(count) }));
const eventsLabel = (count: number) => (count === 1 ? t('mobile.wrapped.eventLabel', 'Tournament') : t('sidebar.tournaments', 'Tournaments'));
/**
 * One Pokémon to stand for each deck. People play several versions of a deck (Dragapult / Dusknoir, Dragapult / Blaziken),
 * so take the first one that isn't already showing.
 */
function deckFaces(decks: string[]): { face: string; repeat: boolean }[] {
  const used = new Set<string>();
  return decks.map((deck) => {
    const parts = deck.split(',');
    const fresh = parts.find((p) => !used.has(p));
    if (fresh) used.add(fresh);
    return { face: fresh ?? parts[0], repeat: !fresh };
  });
}

function Intro({ data, name, band, width }: SlideProps) {
  // Nobody's decks to show: the trio from the sign-in screen.
  const [a, b, c, d] = data.decks.length ? deckFaces(data.decks.map((x) => x.deck)).filter((f) => !f.repeat).map((f) => f.face) : ['dragapult', 'gardevoir', 'charizard'];
  return (
    <View style={styles.fill}>
      <Rise>
        <Wordmark color={band.text} />
      </Rise>
      <Rise order={1} style={{ marginTop: space.xxxl }}>
        <T as="title" style={styles.introTitle}>
          {t('mobile.wrapped.introTitle', 'Your {year}, wrapped.', { year: data.year })}
        </T>
      </Rise>
      <Rise order={2} style={{ marginTop: space.md }}>
        <T soft>{name ? t('mobile.wrapped.introNamed', "Every deck, every record, every finish. Let's go, {name}.", { name }) : t('mobile.wrapped.introBody', "Every deck, every record, every finish. Let's go.")}</T>
      </Rise>
      <View style={styles.fill}>
        {a ? <Hopper deck={a} size={width * 0.62} order={3} style={{ position: 'absolute', right: -width * 0.06, bottom: 0 }} /> : null}
        {b ? <Hopper deck={b} size={width * 0.3} order={4} style={{ position: 'absolute', left: 0, bottom: width * 0.02 }} /> : null}
        {c ? <Hopper deck={c} size={width * 0.24} order={5} style={{ position: 'absolute', left: width * 0.14, bottom: width * 0.4 }} /> : null}
        {d ? <Hopper deck={d} size={width * 0.2} order={6} style={{ position: 'absolute', right: width * 0.04, bottom: width * 0.62 }} /> : null}
      </View>
    </View>
  );
}

function Games({ data, height }: SlideProps) {
  const max = Math.max(...data.months);
  const busiest = data.months.indexOf(max);
  const chart = Math.min(190, height * 0.23);
  const top = data.decks[0]?.deck.split(',')[0] ?? null;
  return (
    <View style={styles.fill}>
      <Rise>
        <T as="title" fit>{t('mobile.wrapped.gamesTitle', 'This year you played')}</T>
      </Rise>
      <CountUp to={data.games} as="huge" fit style={{ marginTop: space.sm }} />
      <Rise order={1}>
        <T as="title">{data.games === 1 ? t('mobile.wrapped.gamesOne', 'game.') : t('mobile.wrapped.gamesUnit', 'games.')}</T>
      </Rise>
      <View style={styles.push} />
      <Rise order={2}>
        <WhiteCard>
          <View style={[styles.chart, { height: chart + 48 }]}>
            {data.months.map((count, m) => (
              <View key={m} style={styles.month}>
                {m === busiest && top ? <Hopper deck={top} size={48} order={5} style={styles.onBar} /> : null}
                <Bar order={m} height={Math.max(4, (count / max) * chart)} color={m === busiest ? ink.accent : ink.line} />
              </View>
            ))}
          </View>
          <View style={styles.monthLabels}>
            {data.months.map((_, m) => (
              <T key={m} as="small" color={m === busiest ? ink.text : ink.muted} style={styles.monthLabel}>
                {monthLetter(m)}
              </T>
            ))}
          </View>
        </WhiteCard>
      </Rise>
      <Rise order={4} style={styles.caption}>
        <T soft>
          {max === data.games
            ? t('mobile.wrapped.gamesOneMonth', 'Played in {month}.', { month: monthName(busiest, 'long') })
            : t('mobile.wrapped.gamesBusiest', '{month} was your busiest month, with {count}.', { month: monthName(busiest, 'long'), count: gamesLabel(max) })}
        </T>
      </Rise>
    </View>
  );
}

/** The biggest squares that fit every deck. Past about 40 decks they'd be too small to make out, so the least played are left out. */
export function deckGrid(count: number, width: number, height: number) {
  for (let shown = count; ; shown--) {
    const gap = shown > 9 ? space.sm : space.md;
    const options = [2, 3, 4, 5, 6, 7, 8].map((columns) => ({ shown, gap, columns, cell: Math.floor(Math.min((width - (columns - 1) * gap) / columns, height / Math.ceil(shown / columns) - gap)) }));
    const best = options.reduce((a, b) => (b.cell > a.cell ? b : a));
    if (best.cell >= 40 || shown <= 9) return best;
  }
}

function DeckCount({ data, width, height }: SlideProps) {
  const { shown: count, gap, columns, cell } = deckGrid(data.decks.length, width, height - 270);
  const shown = data.decks.slice(0, count);
  // However many there are, the last one lands about when the ninth used to.
  const pace = Math.min(1, 9 / count);
  const faces = deckFaces(shown.map((d) => d.deck));
  const favorite = data.decks[0].games > data.decks[1].games ? data.decks[0] : null;
  return (
    <View style={styles.fill}>
      <Rise>
        <T as="title" fit>{t('mobile.wrapped.decksTitle', 'You sleeved up')}</T>
      </Rise>
      <CountUp to={data.decks.length} as="huge" fit style={{ marginTop: space.sm }} />
      <Rise order={1}>
        <T as="title" fit>{t('mobile.wrapped.decksUnit', 'different decks.')}</T>
      </Rise>
      <View style={styles.push} />
      <View style={[styles.grid, { gap, width: columns * cell + (columns - 1) * gap }]}>
        {shown.map((d, i) => (
          <View key={d.deck} style={[styles.gridCell, { width: cell, height: cell }]}>
            <Hopper deck={faces[i].face} size={cell * (count > 9 ? 0.94 : 0.86)} order={2 + i * pace} />
          </View>
        ))}
      </View>
      {favorite ? (
        <Rise order={8} style={styles.caption}>
          <T soft>{t('mobile.wrapped.decksFavorite', '{deck} came with you the most.', { deck: archetypeLabel(favorite.deck) })}</T>
        </Rise>
      ) : null}
    </View>
  );
}

function TopDeck({ data, width, height }: SlideProps) {
  const deck = data.decks[0];
  const pair = deck.deck.includes(',');
  const sprite = Math.min(width * (pair ? 0.58 : 0.86), height * 0.44);
  return (
    <View style={styles.fill}>
      <Rise>
        <T as="title">{t('mobile.wrapped.topDeckTitle', 'Your deck of the year')}</T>
      </Rise>
      <View style={[styles.fill, styles.center]}>
        <Hopper deck={deck.deck} size={sprite} order={1} />
      </View>
      <Rise order={3}>
        <WhiteCard tilt={-1.6}>
          <T as="title" fit>
            {archetypeLabel(deck.deck)}
          </T>
          <View style={[styles.statRow, { marginTop: space.lg }]}>
            <Stat wide value={recordText(deck.record)} label={t('mobile.wrapped.record', 'Record')} />
            <Stat value={pct(deck.winRate)} label={t('mobile.wrapped.winRate', 'Win rate')} />
            {deck.events ? <Stat value={n(deck.events)} label={eventsLabel(deck.events)} /> : null}
          </View>
        </WhiteCard>
      </Rise>
    </View>
  );
}

function DeckRecords({ data, height }: SlideProps) {
  // As many decks as fit, so a short phone never cuts a row in half. A few decks get taller rows.
  const room = height - 212;
  const shown = data.decks.slice(0, Math.max(4, Math.floor(room / 60)));
  const row = Math.min(84, Math.max(54, Math.floor(room / shown.length) - 6));
  const more = data.decks.length - shown.length;
  return (
    <View style={styles.fill}>
      <Rise>
        <T as="title">{t('mobile.wrapped.recordsTitle', 'Every deck, every record')}</T>
      </Rise>
      <View style={styles.push} />
      <Rise order={1}>
        <WhiteCard style={{ padding: space.sm }}>
          <View style={{ gap: 6 }}>
            {shown.map((d, i) => (
              <Rise key={d.deck} order={1 + i * 0.5}>
                <DeckRow deck={d} height={row} />
              </Rise>
            ))}
          </View>
        </WhiteCard>
      </Rise>
      <Rise order={2 + shown.length * 0.5} style={styles.caption}>
        <T soft>
          {more > 0 ? t('mobile.wrapped.recordsMore', 'And {count} more in Stats. Battle logs and tournament games combined.', { count: more }) : t('mobile.wrapped.recordsBody', 'Battle logs and tournament games combined.')}
        </T>
      </Rise>
      <View style={styles.push} />
    </View>
  );
}

function DeckRow({ deck, height }: { deck: WrappedDeck; height: number }) {
  return (
    <View style={[styles.row, { height }]}>
      <View style={styles.rowSprite}>
        <DeckSprites archetype={deck.deck} size={Math.min(48, height * 0.72)} />
      </View>
      <View style={styles.rowBody}>
        <View style={styles.rowLine}>
          <T as="strong" fit style={styles.rowName}>
            {archetypeLabel(deck.deck)}
          </T>
          <T as="small" color={ink.muted}>
            {recordText(deck.record)}
          </T>
        </View>
        <View style={styles.rowLine}>
          <ResultBar record={deck.record} height={Math.min(24, Math.round(height * 0.3))} />
          <T as="strong" fit style={styles.rowRate}>
            {pct(deck.winRate)}
          </T>
        </View>
      </View>
    </View>
  );
}

function Matchups({ data, width }: SlideProps) {
  const best = data.bestMatchup!;
  const worst = data.nemesis!;
  const card = (m: WrappedDeck, title: string, tilt: number, order: number, tone: CardTone) => (
    <Rise order={order}>
      <WhiteCard tilt={tilt} tone={tone} style={styles.matchup}>
        <View style={[styles.matchupSprite, { width: width * 0.3 }]}>
          <DeckSprites archetype={m.deck} size={m.deck.includes(',') ? width * 0.19 : width * 0.29} />
        </View>
        <View style={{ flex: 1, gap: 3 }}>
          <T as="small" soft>
            {title}
          </T>
          <T as="strong" lines={2} style={{ fontSize: 21, lineHeight: 25 }}>
            {archetypeLabel(m.deck)}
          </T>
          <View style={styles.matchupStats}>
            <Pill fill={tone.border} color="#FFFFFF">
              {pct(m.winRate)}
            </Pill>
            <T as="strong">{recordText(m.record)}</T>
          </View>
        </View>
      </WhiteCard>
    </Rise>
  );
  return (
    <View style={styles.fill}>
      <Rise>
        <T as="title">{best.winRate >= 0.6 ? t('mobile.wrapped.matchupsTitle', '{deck} never stood a chance.', { deck: archetypeLabel(best.deck) }) : t('mobile.wrapped.matchupsPlain', 'Your best and worst matchups')}</T>
      </Rise>
      <Rise order={1} style={{ marginTop: space.md }}>
        <T soft>{worst.winRate < 0.5 ? t('mobile.wrapped.matchupsBody', '{deck} is another story.', { deck: archetypeLabel(worst.deck) }) : t('mobile.wrapped.matchupsAllGood', 'Even your toughest matchup went your way.')}</T>
      </Rise>
      <View style={[styles.fill, { justifyContent: 'center', gap: space.xxl }]}>
        {card(best, t('mobile.wrapped.bestMatchup', 'Best matchup'), -2, 2, WIN_CARD)}
        {card(worst, worst.winRate < 0.5 ? t('mobile.wrapped.nemesis', 'Your nemesis') : t('mobile.wrapped.toughest', 'Toughest matchup'), 2, 4, LOSS_CARD)}
      </View>
    </View>
  );
}

function TournamentSeason({ data, band }: SlideProps) {
  const s = data.tournaments!;
  const deck = data.decks.find((d) => d.events)?.deck.split(',')[0] ?? null;
  return (
    <View style={styles.fill}>
      <Rise>
        <T as="title" fit>{t('mobile.wrapped.seasonTitle', 'You showed up to')}</T>
      </Rise>
      <CountUp to={s.events} as="huge" fit style={{ marginTop: space.sm }} />
      <Rise order={1}>
        <T as="title">{s.events === 1 ? t('mobile.wrapped.seasonOne', 'tournament.') : t('mobile.wrapped.seasonUnit', 'tournaments.')}</T>
      </Rise>
      <View style={{ flex: 3 }} />
      <View>
        <Hopper deck={deck} size={112} order={3} style={[styles.peek, { top: -86 }]} />
        <Rise order={2}>
          <WhiteCard>
            <T as="small" color={ink.muted}>
              {t('mobile.wrapped.seasonRecord', 'Match record')}
            </T>
            <T as="title" fit style={{ fontSize: 52, lineHeight: 58, letterSpacing: -2 }}>
              {recordText(s.record)}
            </T>
            <T soft>{s.rounds === 1 ? t('mobile.wrapped.seasonOneRound', 'in 1 round') : t('mobile.wrapped.seasonRounds', 'across {count} rounds', { count: n(s.rounds) })}</T>
            {s.categories.length ? (
              <View style={styles.pills}>
                {s.categories.slice(0, 6).map((c) => (
                  <Pill key={c.category} fill={band.fill} color={band.text}>
                    {`${categoryLabel(c.category)} × ${n(c.events)}`}
                  </Pill>
                ))}
              </View>
            ) : null}
          </WhiteCard>
        </Rise>
      </View>
      <View style={styles.push} />
    </View>
  );
}

function Finishes({ data, height, width }: SlideProps) {
  const s = data.tournaments!;
  const shown = s.finishes.slice(0, 5);
  const hero = shown.length < 3 ? (shown.find((f) => f.deck)?.deck ?? null) : null;
  return (
    <View style={styles.fill}>
      <Rise>
        <T as="title">
          {s.wins > 1
            ? t('mobile.wrapped.finishesWins', 'You won {count} tournaments.', { count: n(s.wins) })
            : s.wins === 1
              ? t('mobile.wrapped.finishesOneWin', 'You won a tournament.')
              : t('mobile.wrapped.finishesTitle', 'Your best finishes')}
        </T>
      </Rise>
      {s.topEights > 1 ? (
        <Rise order={1} style={{ marginTop: space.md }}>
          <T soft>{t('mobile.wrapped.finishesTopEight', 'Top 8 finishes: {count}', { count: n(s.topEights) })}</T>
        </Rise>
      ) : null}
      <View style={[styles.fill, { justifyContent: 'center', gap: space.md }]}>
        {/* One or two finishes leave room for the winning deck. */}
        <Hopper deck={hero} size={Math.min(width * (hero?.includes(',') ? 0.4 : 0.62), height * 0.36)} order={1} style={styles.hero} />
        {shown.map((f, i) => (
          <Rise key={f.id} order={2 + i}>
            <WhiteCard style={styles.finish}>
              <DeckSprites archetype={f.deck} size={44} fixed />
              <View style={{ flex: 1 }}>
                <T as={i === 0 ? 'stat' : 'strong'} fit={i === 0}>
                  {placementLabel(f.placement)}
                </T>
                <T as="small" color={ink.muted} lines={1}>
                  {f.name}
                </T>
              </View>
              {f.record.some(Boolean) ? <T as="strong">{recordText(f.record)}</T> : null}
            </WhiteCard>
          </Rise>
        ))}
      </View>
    </View>
  );
}

function LogYear({ data, height }: SlideProps) {
  const s = data.logs!;
  const facts = [
    { value: recordText(s.record), label: t('mobile.wrapped.logsRecord', 'your record on Live') },
    ...(s.activeDays > 1
      ? [
          { value: n(s.busiestDay.games), label: t('mobile.wrapped.logsBusiest', 'games on {day}, your longest session', { day: dayName(s.busiestDay.date) }) },
          { value: n(s.activeDays), label: t('mobile.wrapped.logsDays', 'days with a game logged') },
        ]
      : [{ value: dayName(s.busiestDay.date), label: t('mobile.wrapped.logsOneDay', 'all in one day') }]),
    ...(s.longestStreak > 1 ? [{ value: n(s.longestStreak), label: t('mobile.wrapped.logsStreak', 'wins in a row at your hottest') }] : []),
  ].slice(0, height < 620 ? 3 : 4);
  return (
    <View style={styles.fill}>
      <Rise>
        <T as="title" fit>{t('mobile.wrapped.logsTitle', 'On TCG Live you logged')}</T>
      </Rise>
      <CountUp to={s.games} as="huge" fit style={{ marginTop: space.sm }} />
      <Rise order={1}>
        <T as="title">{s.games === 1 ? t('mobile.wrapped.logsOne', 'battle.') : t('mobile.wrapped.logsUnit', 'battles.')}</T>
      </Rise>
      <View style={[styles.fill, { justifyContent: 'center', gap: space.lg }]}>
        {facts.map((f, i) => (
          <Rise key={f.label} order={2 + i}>
            <WhiteCard tilt={[-1.2, 1.4, -0.6, 1][i]} style={styles.fact}>
              <T as="title" fit style={styles.factValue}>
                {f.value}
              </T>
              <T style={{ flex: 1 }} soft>
                {f.label}
              </T>
            </WhiteCard>
          </Rise>
        ))}
      </View>
    </View>
  );
}

function Summary({ data, name, band, height }: SlideProps) {
  const top = data.decks[0];
  const finish = data.tournaments?.finishes[0];
  const decks = data.decks.slice(0, height < 620 && finish ? 4 : 5);
  return (
    <View style={styles.fill}>
      <Rise>
        <T as="title" fit>{name && name.length <= 18 ? t('mobile.wrapped.summaryNamed', "{name}'s {year}", { name, year: data.year }) : t('mobile.wrapped.summaryTitle', 'Your {year}', { year: data.year })}</T>
      </Rise>
      <View style={styles.push} />
      <View>
        {top ? <Hopper deck={top.deck.split(',')[0]} size={height < 620 ? 64 : 80} order={2} style={[styles.peek, { top: height < 620 ? -42 : -56 }]} /> : null}
        <Rise order={1}>
          <WhiteCard>
            <T as="small" color={ink.muted}>
              {t('mobile.wrapped.record', 'Record')}
            </T>
            <T as="title" fit style={{ fontSize: 48, lineHeight: 54, letterSpacing: -2 }}>
              {recordText(data.record)}
            </T>
            <View style={[styles.statRow, styles.summaryStats, { borderColor: ink.line }]}>
              <Stat value={n(data.games)} label={data.games === 1 ? t('mobile.wrapped.gameLabel', 'Game') : t('mobile.wrapped.gamesLabel', 'Games')} />
              <Stat value={pct(matchupWinRate(data.record))} label={t('mobile.wrapped.winRate', 'Win rate')} />
              {data.tournaments ? <Stat value={n(data.tournaments.events)} label={eventsLabel(data.tournaments.events)} /> : <Stat value={n(data.decks.length)} label={data.decks.length === 1 ? t('mobile.wrapped.deckLabel', 'Deck') : t('mobile.wrapped.decksLabel', 'Decks')} />}
            </View>
            <View style={{ gap: space.sm }}>
              {decks.map((d) => (
                <View key={d.deck} style={styles.summaryRow}>
                  <DeckSprites archetype={d.deck} size={30} fixed />
                  <T as="strong" fit style={{ flex: 1, fontSize: 15 }}>
                    {archetypeLabel(d.deck)}
                  </T>
                  <T as="strong" style={{ fontSize: 15 }}>
                    {recordText(d.record)}
                  </T>
                </View>
              ))}
            </View>
            {finish ? (
              <View style={[styles.best, { backgroundColor: band.fill }]}>
                {finish.deck ? <DeckSprites archetype={finish.deck} size={44} /> : null}
                <View style={{ flex: 1 }}>
                  <T as="small" color={band.soft}>
                    {t('mobile.wrapped.bestFinish', 'Best finish')}
                  </T>
                  <T as="strong" fit color={band.text}>
                    {placementLabel(finish.placement)}
                  </T>
                  <T as="small" lines={1} color={band.soft}>
                    {finish.name}
                  </T>
                </View>
              </View>
            ) : null}
          </WhiteCard>
        </Rise>
      </View>
      <View style={styles.push} />
    </View>
  );
}

function Stat({ value, label, wide }: { value: string; label: string; /** Room for a long record. */ wide?: boolean }) {
  return (
    <View style={{ flex: wide ? 1.9 : 1 }}>
      <T as="strong" fit style={{ fontSize: 24, lineHeight: 28, letterSpacing: -0.6 }}>
        {value}
      </T>
      <T as="small" color={ink.muted} fit>
        {label}
      </T>
    </View>
  );
}

/** The story for one player. Slides without enough data behind them are left out. */
export function wrappedSlides(data: Wrapped): Slide[] {
  const slides: (Slide | false)[] = [
    { key: 'intro', Content: Intro, band: 'indigo', backdrop: { angle: 170, glows: [[100, 34, 48]], ring: [74, 76, 1.02] } },
    { key: 'games', Content: Games, band: 'green', backdrop: { angle: 200, glows: [[0, 62, 55]] } },
    data.decks.length > 1 && { key: 'deck-count', Content: DeckCount, band: 'coral', backdrop: { angle: 135, glows: [[100, 100, 70]] } },
    data.decks.length > 0 && { key: 'top-deck', Content: TopDeck, band: 'yellow', backdrop: { angle: 180, glows: [[50, 100, 62]], ring: [50, 44, 0.94] } },
    data.decks.length > 1 && { key: 'deck-records', Content: DeckRecords, band: 'green', backdrop: { angle: 150, glows: [[100, 0, 46], [0, 100, 52]] } },
    !!data.bestMatchup && !!data.nemesis && { key: 'matchups', Content: Matchups, band: 'indigo', backdrop: { angle: 215, glows: [[0, 100, 66]] } },
    !!data.tournaments && data.tournaments.rounds > 0 && { key: 'season', Content: TournamentSeason, band: 'coral', backdrop: { angle: 205, glows: [[0, 40, 52]], ring: [80, 50, 0.56] } },
    !!data.tournaments && data.tournaments.finishes.length > 0 && { key: 'finishes', Content: Finishes, band: 'yellow', backdrop: { angle: 140, glows: [[100, 58, 56]] } },
    !!data.logs && data.logs.games >= 5 && { key: 'logs', Content: LogYear, band: 'green', backdrop: { angle: 180, glows: [[100, 100, 74]] } },
    { key: 'summary', Content: Summary, band: 'indigo', backdrop: { angle: 160, glows: [[100, 0, 44], [0, 88, 50]] } },
  ];
  // Left-out slides can put two of the same color side by side; coral takes the second one's place.
  return slides.filter((s): s is Slide => !!s).map((s, i, all) => (all[i - 1]?.band === s.band ? { ...s, band: 'coral' } : s));
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  push: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  introTitle: { fontSize: 58, lineHeight: 60, letterSpacing: -2.2 },
  caption: { marginTop: space.lg },
  chart: { flexDirection: 'row', alignItems: 'flex-end', gap: 5 },
  month: { flex: 1, justifyContent: 'flex-end' },
  onBar: { alignSelf: 'center', marginBottom: -2, width: 48 },
  monthLabels: { flexDirection: 'row', gap: 5, marginTop: space.sm },
  monthLabel: { flex: 1, textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignSelf: 'center' },
  gridCell: { alignItems: 'center', justifyContent: 'center' },
  statRow: { flexDirection: 'row', gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingRight: space.sm },
  rowSprite: { width: 74, alignItems: 'center' },
  rowBody: { flex: 1, gap: 4 },
  rowLine: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  rowName: { flex: 1, fontSize: 16, lineHeight: 20 },
  rowRate: { width: 46, textAlign: 'right' },
  matchup: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  matchupSprite: { alignItems: 'center' },
  matchupStats: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.xs },
  peek: { position: 'absolute', right: space.md, top: -104, zIndex: 1 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.lg },
  hero: { alignSelf: 'center' },
  finish: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, paddingHorizontal: space.lg },
  fact: { flexDirection: 'row', alignItems: 'center', gap: space.lg, paddingVertical: space.lg },
  factValue: { minWidth: 72, maxWidth: '58%' },
  summaryStats: { marginVertical: space.lg, paddingTop: space.lg, borderTopWidth: 1 },
  summaryRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  best: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: space.lg, borderRadius: radius.md, borderCurve: 'continuous', padding: space.md },
});
