import { Button, ConfirmationDialog, Host, HStack, Label, List, RNHostView, Section, Spacer, SwipeActions, Text } from '@expo/ui/swift-ui';
import { font, foregroundStyle, kerning, listRowBackground, listRowInsets, listRowSeparator, listSectionSpacing, listStyle, onTapGesture, refreshable, scrollContentBackground, tint } from '@expo/ui/swift-ui/modifiers';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { fonts, haptics, Icon, hairline, layout, normalizeResult, radius, size, space, typeScale, useTheme } from '@/ui';

import type { NativeListProps } from './native-list.types';
import { t } from '@/i18n';

export type { NativeListProps, NativeListSection } from './native-list.types';

const ROW_INSETS = { top: 0, bottom: 0, leading: layout.cardPadding, trailing: layout.cardPadding };
const CARD_INSETS = { top: space.xs, bottom: space.xs, leading: 0, trailing: 0 };
const ZERO_INSETS = { top: 0, bottom: 0, leading: 0, trailing: 0 };

/**
 * iOS: a real SwiftUI List hosted full screen. Rows are React Native content inside RNHostView,
 * drawn on SwiftUI row backgrounds (the website's result fills), with native .swipeActions
 * (Edit, destructive Delete), a native .confirmationDialog before deleting, and .refreshable.
 */
export function NativeList<T>(p: NativeListProps<T>) {
  const { colors, dark } = useTheme();
  const [pending, setPending] = useState<T | null>(null);

  const fill = (item: T, selected: boolean) => {
    if (p.cardRows) return 'transparent';
    if (selected) return colors.accentSoft;
    const r = normalizeResult(p.resultOf?.(item));
    return r === 'W' ? colors.rowWin : r === 'L' ? colors.rowLoss : r === 'T' ? colors.rowTie : colors.surface;
  };

  const blank = (content: React.ReactNode, key: string) => (
    <Section key={key} modifiers={[listRowBackground('transparent'), listRowInsets({ top: 0, bottom: 0, leading: 0, trailing: 0 }), listRowSeparator('hidden')]}>
      <RNHostView matchContents={{ vertical: true }}>
        <View style={styles.block}>{content}</View>
      </RNHostView>
    </Section>
  );

  return (
    <Host style={styles.flex} colorScheme={dark ? 'dark' : 'light'} seedColor={colors.accent}>
      <ConfirmationDialog
        title={pending ? p.deleteTitle(pending) : ''}
        titleVisibility="visible"
        isPresented={pending !== null}
        onIsPresentedChange={(v) => {
          if (!v) setPending(null);
        }}>
        <ConfirmationDialog.Trigger>
          <List modifiers={[listStyle('insetGrouped'), scrollContentBackground('hidden'), listSectionSpacing('compact'), ...(p.onRefresh ? [refreshable(async () => void (await p.onRefresh?.()))] : [])]}>
            {/* The header goes in the section's header slot, not in a row: inset-grouped rows are clipped to
                the section's rounded corners, which cut the top-left of the first glyph (the "L" of a
                tournament name) because the header sits flush at the row's top-leading corner. */}
            {p.header ? (
              <Section
                modifiers={[listRowBackground('transparent'), listRowInsets({ top: 0, bottom: 0, leading: 0, trailing: 0 }), listRowSeparator('hidden')]}
                header={
                  <RNHostView matchContents={{ vertical: true }}>
                    <View style={styles.header}>{p.header}</View>
                  </RNHostView>
                }>
                {null}
              </Section>
            ) : null}
            {p.sections.map((s) => (
              <Section
                key={s.key}
                header={
                  s.title ? (
                    <HStack>
                      {/* Same as the Android SectionHeader: the overline role in the secondary text colour. */}
                      <Text modifiers={[font({ family: fonts.semibold, size: typeScale.overline.fontSize }), kerning(typeScale.overline.letterSpacing), foregroundStyle(colors.textSecondary)]}>{s.title.toUpperCase()}</Text>
                      <Spacer />
                      {s.trailing ? <Text modifiers={[font({ family: fonts.sans, size: typeScale.footnote.fontSize }), foregroundStyle(colors.textTertiary)]}>{s.trailing}</Text> : null}
                    </HStack>
                  ) : undefined
                }>
                {s.data.map((item, i) => {
                  const id = p.keyOf(item);
                  const sep = !!(p.separators && !p.cardRows);
                  return (
                    <SwipeActions
                      key={id}
                      modifiers={[
                        listRowBackground(p.selfStyledRows ? 'transparent' : fill(item, p.selectedId === id)),
                        listRowInsets(p.selfStyledRows ? ZERO_INSETS : p.cardRows ? CARD_INSETS : ROW_INSETS),
                        listRowSeparator('hidden'),
                        onTapGesture(() => {
                          haptics.tap();
                          p.onPressIn?.(item);
                          p.onPress(item);
                        }),
                      ]}>
                      <RNHostView matchContents={{ vertical: true }}>
                        <View
                          style={p.selfStyledRows ? undefined : p.cardRows ? [styles.card, { backgroundColor: p.selectedId === id ? colors.accentSoft : colors.surface, borderColor: p.selectedId === id ? colors.accent : colors.border }] : styles.row}
                          accessible
                          accessibilityRole="button"
                          accessibilityLabel={p.labelOf(item)}>
                          {p.renderRow(item)}
                          {sep && i < s.data.length - 1 ? <View pointerEvents="none" style={[styles.divider, { backgroundColor: colors.divider }]} /> : null}
                        </View>
                      </RNHostView>
                      <SwipeActions.Actions edge="trailing" allowsFullSwipe={false}>
                        {p.onDelete ? (
                          <Button
                            modifiers={[tint(colors.loss)]}
                            onPress={() => {
                              haptics.warning();
                              setPending(item);
                            }}>
                            <SwipeActionLabel icon="trash" label={t('mobile.common.delete', 'Delete')} />
                          </Button>
                        ) : null}
                        {p.onEdit ? (
                          <Button modifiers={[tint(colors.accent)]} onPress={() => p.onEdit?.(item)}>
                            <SwipeActionLabel icon="pencil" label={p.editLabel ?? t('mobile.common.edit', 'Edit')} />
                          </Button>
                        ) : null}
                      </SwipeActions.Actions>
                    </SwipeActions>
                  );
                })}
              </Section>
            ))}
            {p.footer ? blank(p.footer, 'footer') : null}
          </List>
        </ConfirmationDialog.Trigger>
        <ConfirmationDialog.Actions>
          <Button
            role="destructive"
            label={t('mobile.common.delete', 'Delete')}
            onPress={() => {
              const item = pending;
              setPending(null);
              if (item !== null) {
                haptics.success();
                p.onDelete?.(item);
              }
            }}
          />
          <Button role="cancel" label={t('common.cancel', 'Cancel')} onPress={() => setPending(null)} />
        </ConfirmationDialog.Actions>
        <ConfirmationDialog.Message>
          <Text>{pending ? p.deleteMessage(pending) : ''}</Text>
        </ConfirmationDialog.Message>
      </ConfirmationDialog>
    </Host>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { gap: layout.rowGap, paddingBottom: space.xs },
  block: { gap: layout.rowGap },
  row: { paddingVertical: space.xs },
  divider: { position: 'absolute', left: 0, right: 0, bottom: 0, height: size.divider },
  card: { padding: layout.cardPadding, borderRadius: radius.lg, borderCurve: 'continuous', borderWidth: hairline, overflow: 'hidden' },
});

/** Swipe action content: the Lucide icon (white, like the SF Symbol it replaces) above the label. */
function SwipeActionLabel({ icon, label }: { icon: 'trash' | 'pencil'; label: string }) {
  const { colors } = useTheme();
  return (
    <Label
      title={label}
      icon={
        <RNHostView matchContents>
          <Icon name={icon} size={size.icon.lg} color={colors.onFill} />
        </RNHostView>
      }
    />
  );
}
