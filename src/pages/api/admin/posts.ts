import type { APIRoute } from 'astro';
import { NETWORKS, STATUSES, getPost, newId, savePost, deletePost, saveImage, type Post } from '../../../lib/posts';

export const prerender = false;

const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

/** Guarda (crea o actualiza) un post. Recibe multipart: "post" (JSON) y opcionalmente "image" (PNG). */
export const POST: APIRoute = async ({ request }) => {
    const form = await request.formData();
    let input: Partial<Post>;
    try {
        input = JSON.parse(String(form.get('post') ?? '{}'));
    } catch {
        return json({ error: 'Datos inválidos.' }, 400);
    }
    if (!input.title?.trim()) return json({ error: 'El post necesita un título.' }, 400);

    const existing = input.id ? await getPost(input.id) : null;
    const validNetworks = new Set(NETWORKS.map((n) => n.id));
    const status = STATUSES.some((s) => s.id === input.status) ? input.status! : 'borrador';
    const now = new Date().toISOString();

    const post: Post = {
        id: existing?.id ?? newId(),
        slug: input.slug ?? existing?.slug ?? '',
        topic: input.topic ?? '',
        title: input.title.trim(),
        excerpt: input.excerpt ?? '',
        texts: input.texts ?? {},
        hashtags: (input.hashtags ?? []).map((h) => String(h).replace(/^#/, '')).filter(Boolean),
        networks: (input.networks ?? []).filter((n) => validNetworks.has(n)),
        productIds: (input.productIds ?? []).map(String).slice(0, 10),
        template: input.template ?? { layout: 'titular', headline: input.title, subtitle: '', format: 'cuadrado' },
        hasImage: existing?.hasImage ?? false,
        status,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
        publishedAt: existing?.publishedAt
    };

    const image = form.get('image');
    if (image instanceof File && image.size > 0) {
        if (image.type !== 'image/png' || image.size > MAX_IMAGE_BYTES) return json({ error: 'Imagen no válida.' }, 400);
        await saveImage(post.id, await image.arrayBuffer());
        post.hasImage = true;
    }

    return json(await savePost(post));
};

export const DELETE: APIRoute = async ({ url }) => {
    const id = url.searchParams.get('id');
    if (!id) return json({ error: 'Falta el id.' }, 400);
    await deletePost(id);
    return json({ ok: true });
};
