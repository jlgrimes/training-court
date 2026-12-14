import { getAllDeckbuilderCards } from '@/lib/server/ptcg-card-catalog';

// Only catalog identifiers are sent here. The photo stays on the device.
export async function GET(request: Request) {
  const ids = new Set(new URL(request.url).searchParams.getAll('id'));
  if (ids.size === 0 || ids.size > 60) return new Response(null, { status: 400 });
  const cards = await getAllDeckbuilderCards();
  return Response.json({ cards: cards.filter(card => ids.has(card.id)) });
}
