import type { APIRoute } from 'astro';
import Anthropic from '@anthropic-ai/sdk';
import { aiConfigured, suggestTopics } from '../../../lib/ai';
import { listActiveProducts } from '../../../lib/products';
import { listPosts } from '../../../lib/posts';

export const prerender = false;

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

export const POST: APIRoute = async () => {
    if (!aiConfigured()) return json({ error: 'Falta configurar ANTHROPIC_API_KEY en Netlify para usar la IA.' }, 503);
    try {
        const [products, posts] = await Promise.all([listActiveProducts(), listPosts()]);
        const ideas = await suggestTopics(products, posts.map((p) => p.topic || p.title));
        return json({ ideas });
    } catch (error) {
        console.error(error);
        if (error instanceof Anthropic.APIError) return json({ error: `Error de la IA (${error.status}).` }, 502);
        return json({ error: error instanceof Error ? error.message : 'Error inesperado.' }, 500);
    }
};
