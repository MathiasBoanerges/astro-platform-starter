# Soluquing · Creador de posts

Aplicación para crear posts de Instagram, Facebook, LinkedIn, X y blog con la marca Soluquing.

- **Sitio público** (`/`): galería de los posts publicados y página de artículo (`/blog/<slug>`).
- **Panel del equipo** (`/admin`, con contraseña): crear, editar, organizar por estado (borrador, listo, publicado) y eliminar posts.
- **Texto con IA**: escribes el tema, eliges las redes y Claude redacta título, resumen, texto por red y hashtags (tono profesional y técnico).
- **Imagen con plantilla**: 3 plantillas de marca (titular, dato técnico, consejo de seguridad), en formato cuadrado o vertical, que puedes descargar como PNG.

Hecha con Astro, React y Tailwind, y se publica en Netlify. Los datos se guardan en Netlify Blobs.

## Configuración en Netlify

En **Site configuration → Environment variables** agrega:

| Variable | Para qué |
|---|---|
| `ADMIN_PASSWORD` | Contraseña del panel `/admin`. Si la cambias, se cierran todas las sesiones. |
| `ANTHROPIC_API_KEY` | Clave de la API de Claude. Sin ella la app funciona, pero hay que escribir los textos a mano. Se obtiene en https://platform.claude.com (API Keys). |

Después vuelve a desplegar el sitio.

## Personalizar la marca

- **Logo**: reemplaza `public/logo.svg` por tu logo. Si es PNG, súbelo como `public/logo.png` y cambia la ruta en `src/components/Logo.astro` y en `src/components/admin/renderImage.ts`.
- **Colores**: `--color-brand*` en `src/styles/globals.css` y las constantes al inicio de `src/components/admin/renderImage.ts`.
- **Tono de la IA**: `BRAND_VOICE` en `src/lib/ai.ts`.

## Desarrollo local

```bash
npm install
netlify dev   # emula Netlify Blobs y las variables de entorno
```
