export { getMainSelectableAvatars } from "@/packages/core/src/avatars";

export const getAvatarSrc = (fileName: string) => {
  const src = fileName.replace(/\\/g, '/');
  return src.startsWith('/') || /^https?:\/\//i.test(src)
    ? src
    : `/assets/trainers/${src}`;
};
