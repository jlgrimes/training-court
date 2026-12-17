/**
 * The Android / web NativeList (src/features/native-list.tsx), unmocked: virtualized SectionList,
 * tap opens a row, long press opens Edit / Delete, Delete keeps its confirmation, no swipe tray.
 */
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Alert, Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

jest.unmock('@/features/native-list');
// The suite's preset is iOS; load the Android implementation file directly.
const { NativeList } = jest.requireActual('@/features/native-list.tsx') as typeof import('@/features/native-list');

type Item = { id: string; name: string };
const items: Item[] = Array.from({ length: 200 }, (_, i) => ({ id: 'i' + i, name: 'Item ' + i }));

async function setup(extra: Partial<React.ComponentProps<typeof NativeList<Item>>> = {}) {
  const onPress = jest.fn();
  const onEdit = jest.fn();
  const onDelete = jest.fn();
  const onEndReached = jest.fn();
  await render(
    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
      <NativeList<Item>
        sections={[
          { key: 'a', title: 'Today', trailing: '150 games', data: items.slice(0, 150) },
          { key: 'b', title: 'Yesterday', trailing: '50 games', data: items.slice(150) },
        ]}
        keyOf={(x) => x.id}
        labelOf={(x) => x.name}
        renderRow={(x) => <Text>{x.name}</Text>}
        onPress={onPress}
        onEdit={onEdit}
        editLabel="Edit decks"
        onDelete={onDelete}
        deleteTitle={(x) => 'Delete ' + x.name + '?'}
        deleteMessage={() => 'Gone for good.'}
        header={<Text>Header</Text>}
        footer={<Text>Footer</Text>}
        onEndReached={onEndReached}
        {...extra}
      />
    </SafeAreaProvider>,
  );
  return { onPress, onEdit, onDelete, onEndReached };
}

type Button = { text: string; style?: string; onPress?: () => void };
const lastButtons = (spy: jest.SpyInstance) => spy.mock.calls[spy.mock.calls.length - 1][2] as Button[];

beforeEach(() => jest.spyOn(Alert, 'alert').mockImplementation(() => undefined));
afterEach(() => jest.restoreAllMocks());

test('virtualized: renders the header, the first section and only part of 200 rows', async () => {
  await setup();
  expect(screen.getByText('Header')).toBeTruthy();
  expect(screen.getByText('Today')).toBeTruthy();
  expect(screen.getByLabelText('Item 0')).toBeTruthy();
  expect(screen.queryByLabelText('Item 199')).toBeNull();
});

test('tap opens the row; no swipe actions are drawn', async () => {
  const { onPress } = await setup();
  await act(async () => fireEvent.press(screen.getByLabelText('Item 3')));
  expect(onPress).toHaveBeenCalledWith(items[3]);
  expect(screen.queryByLabelText('Edit')).toBeNull();
  expect(screen.queryByLabelText('Delete')).toBeNull();
});

test('long press: Edit and Delete menu; Delete still confirms', async () => {
  const { onPress, onEdit, onDelete } = await setup();
  const alert = Alert.alert as unknown as jest.SpyInstance;
  await act(async () => fireEvent(screen.getByLabelText('Item 2'), 'longPress'));
  expect(onPress).not.toHaveBeenCalled();
  expect(alert).toHaveBeenCalledTimes(1);
  expect(alert.mock.calls[0][0]).toBe('Item 2');
  expect(lastButtons(alert).map((b) => b.text)).toEqual(['Cancel', 'Edit decks', 'Delete']);

  await act(async () => {
    lastButtons(alert)[1].onPress?.();
  });
  expect(onEdit).toHaveBeenCalledWith(items[2]);

  await act(async () => {
    lastButtons(alert)[2].onPress?.();
  });
  expect(onDelete).not.toHaveBeenCalled();
  expect(alert.mock.calls[1].slice(0, 2)).toEqual(['Delete Item 2?', 'Gone for good.']);
  const confirm = lastButtons(alert);
  expect(confirm.map((b) => b.text)).toEqual(['Cancel', 'Delete']);
  await act(async () => {
    confirm[1].onPress?.();
  });
  expect(onDelete).toHaveBeenCalledWith(items[2]);
});

test('rows without actions have no long-press menu', async () => {
  await setup({ onEdit: undefined, onDelete: undefined });
  await act(async () => fireEvent(screen.getByLabelText('Item 1'), 'longPress'));
  expect(Alert.alert).not.toHaveBeenCalled();
});

test('TalkBack actions: Edit and Delete (with confirmation)', async () => {
  const { onEdit, onDelete } = await setup();
  const row = screen.getByLabelText('Item 4');
  await act(async () => fireEvent(row, 'accessibilityAction', { nativeEvent: { actionName: 'edit' } }));
  expect(onEdit).toHaveBeenCalledWith(items[4]);
  await act(async () => fireEvent(row, 'accessibilityAction', { nativeEvent: { actionName: 'delete' } }));
  expect(onDelete).not.toHaveBeenCalled();
  await act(async () => {
    lastButtons(Alert.alert as unknown as jest.SpyInstance)[1].onPress?.();
  });
  expect(onDelete).toHaveBeenCalledWith(items[4]);
});

test('selected row is marked selected', async () => {
  await setup({ selectedId: 'i1' });
  expect(screen.getByLabelText('Item 1').props.accessibilityState).toMatchObject({ selected: true });
});
