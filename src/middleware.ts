import { defineMiddleware } from 'astro:middleware';
import { isLoggedIn } from './lib/auth';

const PUBLIC_ADMIN_PATHS = ['/admin/login', '/api/login'];

export const onRequest = defineMiddleware(async (context, next) => {
    const { pathname } = context.url;
    const isProtected = pathname.startsWith('/admin') || pathname.startsWith('/api/admin');
    if (!isProtected || PUBLIC_ADMIN_PATHS.some((p) => pathname.startsWith(p))) {
        return next();
    }
    if (await isLoggedIn(context.cookies)) {
        return next();
    }
    if (pathname.startsWith('/api/')) {
        return new Response(JSON.stringify({ error: 'No autorizado' }), {
            status: 401,
            headers: { 'Content-Type': 'application/json' }
        });
    }
    return context.redirect(`/admin/login?next=${encodeURIComponent(pathname + context.url.search)}`);
});
