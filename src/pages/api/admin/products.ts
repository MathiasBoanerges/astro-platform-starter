import type { APIRoute } from 'astro';
import { deleteProduct, saveProduct } from '../../../lib/products';

export const prerender = false;

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

export const POST: APIRoute = async ({ request }) => {
    const input = await request.json().catch(() => null);
    if (!input || !String(input.name ?? '').trim()) return json({ error: 'El producto necesita un nombre.' }, 400);
    return json(await saveProduct(input));
};

export const DELETE: APIRoute = async ({ url }) => {
    const id = url.searchParams.get('id');
    if (!id) return json({ error: 'Falta el id.' }, 400);
    await deleteProduct(id);
    return json({ ok: true });
};
