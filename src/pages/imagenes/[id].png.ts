import type { APIRoute } from 'astro';
import { getImage, getPost } from '../../lib/posts';
import { isLoggedIn } from '../../lib/auth';

export const prerender = false;

export const GET: APIRoute = async ({ params, cookies }) => {
    const id = params.id!;
    const post = await getPost(id);
    // Las imágenes de borradores solo las ve el equipo.
    if (!post || (post.status !== 'publicado' && !(await isLoggedIn(cookies)))) {
        return new Response('No encontrado', { status: 404 });
    }
    const data = await getImage(id);
    if (!data) return new Response('No encontrado', { status: 404 });
    return new Response(data, {
        headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=60' }
    });
};
