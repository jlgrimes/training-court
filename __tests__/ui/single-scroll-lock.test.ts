import lock from '../../package-lock.json';

// Dialogs and dropdowns each lock page scrolling with react-remove-scroll. With two copies
// installed they can't see each other's locks, so a dropdown inside a dialog won't scroll.
test('only one copy of react-remove-scroll is installed', () => {
  const copies = Object.keys(lock.packages).filter((path) => path.endsWith('node_modules/react-remove-scroll'));
  expect(copies).toEqual(['node_modules/react-remove-scroll']);
});
