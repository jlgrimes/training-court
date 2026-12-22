/** "Jared Grimes" -> "Jared". A name without spaces is used whole. */
export const firstName = (name: string | null | undefined): string | null => name?.trim().split(/\s+/)[0] || null;
