import Image from 'next/image';

export function AuthLogo() {
  return (
    // A plain link, because the homepage is served by the marketing site.
    <a href="/" className="mb-8 self-center">
      <Image
        src="/logo.png"
        alt="Training Court"
        width={200}
        height={26}
        priority
        className="h-auto w-[200px] dark:invert"
      />
    </a>
  );
}
