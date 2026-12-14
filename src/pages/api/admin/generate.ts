import type { APIRoute } from 'astro';
import Anthropic from '@anthropic-ai/sdk';
import { aiConfigured, generatePost } from '../../../lib/ai';
import { NETWORKS, type Network } from '../../../lib/posts';
import { getProductsByIds } from '../../../lib/products';
import { siteUrl } from '../../../lib/site';

export const prerender = false;

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

export const POST: APIRoute = async ({ request, url }) => {
    if (!aiConfigured()) {
        return json({ error: 'Falta configurar ANTHROPIC_API_KEY en Netlify para usar la IA.' }, 503);
    }
    const body = await request.json().catch(() => ({}));
    const topic = String(body.topic ?? '').trim();
    const notes = String(body.notes ?? '').trim();
    const valid = new Set(NETWORKS.map((n) => n.id));
    const networks = (Array.isArray(body.networks) ? body.networks : []).filter((n: string) => valid.has(n as Network));
    if (!topic) return json({ error: 'Escribe el tema del post.' }, 400);
    if (!networks.length) return json({ error: 'Elige al menos una red.' }, 400);

    try {
        const ids = (Array.isArray(body.productIds) ? body.productIds : []).map(String).slice(0, 5);
        const products = await getProductsByIds(ids);
        return json(await generatePost(topic, networks, notes, { products, site: siteUrl(url.origin) }));
    } catch (error) {
        console.error(error);
        if (error instanceof Anthropic.AuthenticationError) return json({ error: 'La clave de API de Anthropic no es válida.' }, 502);
        if (error instanceof Anthropic.RateLimitError) return json({ error: 'Límite de uso alcanzado. Intenta en unos minutos.' }, 429);
        if (error instanceof Anthropic.APIError) return json({ error: `Error de la IA (${error.status}).` }, 502);
        return json({ error: error instanceof Error ? error.message : 'Error inesperado.' }, 500);
    }
};
