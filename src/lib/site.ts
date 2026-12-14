/** Datos de contacto y del sitio. Se configuran con variables de entorno en Netlify. */
function env(name: string): string | undefined {
    return process.env[name] || (import.meta.env as Record<string, string | undefined>)[name] || undefined;
}

/** URL pública del sitio. Netlify define URL automáticamente; SITE_URL permite forzar un dominio propio. */
export function siteUrl(fallbackOrigin: string): string {
    return (env('SITE_URL') || env('URL') || fallbackOrigin).replace(/\/+$/, '');
}

export function contactLinks(message = 'Hola Soluquing, quiero información') {
    const whatsapp = env('CONTACT_WHATSAPP')?.replace(/\D/g, '');
    const email = env('CONTACT_EMAIL');
    return {
        whatsapp: whatsapp ? `https://wa.me/${whatsapp}?text=${encodeURIComponent(message)}` : undefined,
        email: email ? `mailto:${email}?subject=${encodeURIComponent(message)}` : undefined
    };
}
