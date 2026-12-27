/** Every trainer avatar: the files in public/assets/trainers. */
export const TRAINER_AVATARS = [
  'ace trainer.png',
  'alder.png',
  'aroma-lady.png',
  'artist.png',
  'backpacker.png',
  'barry.png',
  'bianca.png',
  'black-belt.png',
  'brycen.png',
  'bug-catcher.png',
  'bunny.png',
  'caitlin.png',
  'candice.png',
  'cheryl.png',
  'clown.png',
  'collector.png',
  'colress.png',
  'cynthia.png',
  'cyrus.png',
  'dawn.png',
  'elder.png',
  'fisherman.png',
  'gentleman.png',
  'ghetsis.png',
  'iris.png',
  'janine.png',
  'lance.png',
  'lucas.png',
  'N.png',
  'nate.png',
  'pokemon-center-lady.png',
  'riley.png',
  'roxie.png',
  'scientist.png',
  'skyla.png',
  'steven.png',
  'volkner.png',
];

export const bunnyUserId = 'f0a37b75-3ecb-4aaa-a5ac-ecb679685ed2';

/** Avatars held back from the picker. Works on file names and on full paths. */
const EXCLUSIVE_AVATARS = ['ace trainer', 'cynthia', 'bunny', 'pokemon-center-lady', 'N.png', 'ghetsis', 'riley'];

/** The avatars this player can pick. */
export function getMainSelectableAvatars(images: string[], userId: string) {
  const exclusive = EXCLUSIVE_AVATARS.filter((avatar) => avatar !== 'bunny' || userId !== bunnyUserId);
  return images.filter((img) => !exclusive.some((avatar) => img.includes(avatar)));
}
