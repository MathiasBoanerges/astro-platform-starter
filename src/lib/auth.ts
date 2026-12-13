import type { AstroCookies } from 'astro';

export const SESSION_COOKIE = 'soluquing_admin';

function adminPassword(): string | undefined {
    return process.env.ADMIN_PASSWORD || import.meta.env.ADMIN_PASSWORD;
}

async function sha256(text: string): Promise<string> {
    const data = new TextEncoder().encode(text);
    const hash = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hash))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
}

/** El token de sesión deriva de la contraseña: si la cambias, se cierran todas las sesiones. */
async function sessionToken(): Promise<string | null> {
    const pwd = adminPassword();
    if (!pwd) return null;
    return sha256(`soluquing-session:${pwd}`);
}

export function isConfigured(): boolean {
    return !!adminPassword();
}

export async function checkPassword(candidate: string): Promise<boolean> {
    const pwd = adminPassword();
    if (!pwd) return false;
    // Comparación sobre hashes para no filtrar la longitud.
    return (await sha256(candidate)) === (await sha256(pwd));
}

export async function startSession(cookies: AstroCookies) {
    const token = await sessionToken();
    if (!token) return;
    cookies.set(SESSION_COOKIE, token, {
        path: '/',
        httpOnly: true,
        sameSite: 'lax',
        secure: import.meta.env.PROD,
        maxAge: 60 * 60 * 24 * 30
    });
}

export function endSession(cookies: AstroCookies) {
    cookies.delete(SESSION_COOKIE, { path: '/' });
}

export async function isLoggedIn(cookies: AstroCookies): Promise<boolean> {
    const token = await sessionToken();
    if (!token) return false;
    return cookies.get(SESSION_COOKIE)?.value === token;
}
