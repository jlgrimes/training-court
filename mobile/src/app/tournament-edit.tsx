import { tournamentFormats } from '@training-court/core';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useSaveTournament, useTournament } from '@/data/queries';
import type { Game } from '@/data/types';
import { openDeckPicker } from '@/features/deck-picker/store';
import { Screen } from '@/features/screen';
import { SheetHeader } from '@/features/sheet-header';
import { categoryLabel, placementLabel, POCKET_FORMATS, TOURNAMENT_CATEGORIES, TOURNAMENT_PLACEMENTS } from '@/features/tournaments/labels';
import { t } from '@/i18n';
import { archetypeLabel, Button, Card, ChoicePicker, DateField, DeckSprites, haptics, Icon, PressableCard, space, Text, TextField, useTheme } from '@/ui';

/** Stored dates are the picked calendar day at 12:00 UTC; show that same day locally. */
export const storedDay = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d);
};

export default function TournamentEditScreen() {
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ game?: string; id?: string }>();
  const game: Game = params.game === 'pocket' ? 'pocket' : 'ptcg';
  const existing = useTournament(params.id ?? '', game);
  const editing = !!params.id;
  const save = useSaveTournament(game);

  const [name, setName] = useState('');
  const [from, setFrom] = useState(() => new Date());
  const [to, setTo] = useState(() => new Date());
  const [category, setCategory] = useState<string | null>(null);
  const [placement, setPlacement] = useState<string | null>(null);
  const [format, setFormat] = useState<string | null>(null);
  const [deck, setDeck] = useState<string | null>(null);
  const loaded = useRef(false);

  useEffect(() => {
    const tr = existing.data?.tournament;
    if (!editing || !tr || loaded.current) return;
    loaded.current = true;
    setName(tr.name);
    setFrom(storedDay(tr.date_from));
    setTo(storedDay(tr.date_to ?? tr.date_from));
    setCategory(tr.category);
    setPlacement(tr.placement);
    setFormat(tr.format);
    setDeck(tr.deck);
  }, [editing, existing.data]);

  const formats = game === 'pocket' ? POCKET_FORMATS : tournamentFormats;
  const canSave = !!name.trim() && !save.isPending;

  const submit = async () => {
    if (!canSave) return;
    const original = existing.data?.tournament.deck ?? null;
    try {
      const { id } = await save.mutateAsync({
        id: params.id,
        name,
        dateFrom: from,
        dateTo: to < from ? from : to,
        category,
        placement,
        format,
        deck: deck !== original ? deck : undefined,
      });
      haptics.success();
      router.back();
      if (!editing) {
        router.push(game === 'ptcg' ? { pathname: '/tournaments/[id]', params: { id } } : { pathname: '/pocket/tournaments/[id]', params: { id } });
      }
    } catch {
      haptics.error();
    }
  };

  const title = editing ? 'Edit tournament' : t('tournaments.create.title', 'Create tournament');

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <SheetHeader title={title} onCancel={() => router.back()} cancelLabel={t('common.cancel', 'Cancel')} actionLabel="Save" actionDisabled={!canSave} onAction={submit} />
      <Screen contentStyle={styles.content}>
        <Card style={styles.section}>
          <TextField value={name} onChangeText={setName} placeholder={t('tournaments.create.namePlaceholder', 'Tournament name')} autoFocus={!editing} returnKeyType="done" />
          <DateField
            label="Starts"
            value={from}
            onChange={(d) => {
              setFrom(d);
              if (to < d) setTo(d);
            }}
          />
          <DateField label="Ends" value={to < from ? from : to} minimum={from} onChange={setTo} />
        </Card>

        <Card style={styles.section}>
          <ChoicePicker label="Category" placeholder={t('tournaments.create.categoryPlaceholder', 'Select tournament category')} value={category} onChange={setCategory} options={TOURNAMENT_CATEGORIES.map((c) => ({ value: c, label: categoryLabel(c)! }))} />
          <ChoicePicker label={t('battleLogs.input.format', 'Format')} placeholder={t('common.selectFormat', 'Select format')} value={format} onChange={setFormat} options={formats.map((f) => ({ value: f, label: f }))} />
          <ChoicePicker label="Placement" placeholder="No placement yet" value={placement} onChange={setPlacement} options={TOURNAMENT_PLACEMENTS.map((p) => ({ value: p, label: placementLabel(p)! }))} />
        </Card>

        <PressableCard onPress={() => openDeckPicker(deck ?? '', 'Your deck', (v) => setDeck(v || null))} style={styles.deck}>
          {deck ? <DeckSprites archetype={deck} size={44} /> : <Icon sf="plus.circle.fill" md="add_circle" size={30} color={colors.accent} />}
          <View style={styles.flex}>
            <Text variant="overline" tone="secondary">
              {t('battleLogs.input.yourDeck', 'Your deck')}
            </Text>
            <Text variant="headline">{deck ? archetypeLabel(deck) : 'Pick your deck'}</Text>
          </View>
          <Icon sf="chevron.right" md="chevron_right" size={14} color={colors.textSecondary} />
        </PressableCard>

        {save.isError ? (
          <Text variant="footnote" tone="loss">
            {t('common.errorTitle', 'Uh oh! Something went wrong.')} {save.error.message}
          </Text>
        ) : null}
        <Button title={editing ? 'Save changes' : t('tournaments.create.add', 'Add tournament')} size="lg" disabled={!canSave} loading={save.isPending} onPress={submit} />
      </Screen>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { gap: space.md },
  section: { gap: space.md },
  deck: { flexDirection: 'row', alignItems: 'center', gap: space.md },
});
