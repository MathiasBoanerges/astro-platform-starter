import type { APIRoute } from 'astro';
import { checkPassword, startSession } from '../../lib/auth';

export const prerender = false;

export const POST: APIRoute = async ({ request, cookies, redirect }) => {
    const form = await request.formData();
    const password = String(form.get('password') ?? '');
    const next = String(form.get('next') ?? '/admin');
    const safeNext = next.startsWith('/admin') ? next : '/admin';
    if (!(await checkPassword(password))) {
        return redirect(`/admin/login?error=1&next=${encodeURIComponent(safeNext)}`);
    }
    await startSession(cookies);
    return redirect(safeNext);
};
