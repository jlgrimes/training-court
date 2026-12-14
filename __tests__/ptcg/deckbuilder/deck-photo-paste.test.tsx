import { fireEvent, render, screen, within } from '@testing-library/react';
import { DeckPhotoImport } from '../../../components/ptcg/deckbuilder/DeckPhotoImport';

jest.mock('gt-react', () => ({
  T: ({ children }: { children: string }) => children,
  useGT: () => (text: string) => text,
}));

it('opens a local preview for a pasted image and leaves text paste alone', async () => {
  const drawImage = jest.fn();
  const canvas = jest.spyOn(HTMLCanvasElement.prototype, 'getContext')
    .mockReturnValue({ drawImage } as unknown as CanvasRenderingContext2D);
  const createUrl = URL.createObjectURL;
  const revokeUrl = URL.revokeObjectURL;
  const bitmap = window.createImageBitmap;
  try {
    URL.createObjectURL = jest.fn(() => 'blob:test');
    URL.revokeObjectURL = jest.fn();
    window.createImageBitmap = jest.fn().mockResolvedValue({ width: 320, height: 240, close: jest.fn() });
    const apply = jest.fn();
    const { unmount } = render(<DeckPhotoImport disabled={false} replacing={false} onApply={apply} />);
    expect(fireEvent.paste(document, { clipboardData: { files: [] } })).toBe(true);
    expect(screen.queryByRole('dialog')).toBeNull();
    const photo = new File(['image'], 'deck.png', { type: 'image/png' });
    expect(fireEvent.paste(document, { clipboardData: { files: [photo] } })).toBe(false);
    const modal = within(await screen.findByRole('dialog'));
    expect((await modal.findByRole('img')).getAttribute('src')).toBe('blob:test');
    expect(drawImage).toHaveBeenCalledTimes(1);
    expect(apply).not.toHaveBeenCalled();
    unmount();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:test');
  } finally {
    canvas.mockRestore();
    URL.createObjectURL = createUrl;
    URL.revokeObjectURL = revokeUrl;
    window.createImageBitmap = bitmap;
  }
});
