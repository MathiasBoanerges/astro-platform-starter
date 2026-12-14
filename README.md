# Soluquing · Creador de posts

Aplicación para crear posts de Instagram, Facebook, LinkedIn, X y blog con la marca Soluquing.

Cada post trata un **tema de química** y a la vez **promociona el sitio y los productos** de Soluquing.

- **Sitio público**: inicio con artículos y productos destacados, blog (`/blog/<slug>`) y catálogo (`/productos`). Cada artículo muestra los productos mencionados y un botón de contacto; cada producto lista los artículos que lo mencionan.
- **Panel del equipo** (`/admin`, con contraseña):
  - **Productos** (`/admin/productos`): catálogo con nombre, categoría, descripción, usos, presentaciones y precio.
  - **Posts**: crear, editar, organizar por estado (borrador, listo, publicado) y eliminar.
- **Texto con IA**: eliges un tema de química (o pides ideas a la IA según tus productos), los productos a promocionar y las redes. Claude redacta título, resumen, texto por red y hashtags, con explicación química, consejos de seguridad y llamada a la acción con enlaces al sitio y a cada producto.
- **Imagen con plantilla**: 3 plantillas de marca (titular, dato técnico, consejo de seguridad), cuadrada o vertical, con el logo y la dirección del sitio. Se descarga como PNG.

Hecha con Astro, React y Tailwind, y se publica en Netlify. Los datos se guardan en Netlify Blobs.

## Configuración en Netlify

En **Site configuration → Environment variables** agrega:

| Variable | Para qué |
|---|---|
| `ADMIN_PASSWORD` | Contraseña del panel `/admin`. Si la cambias, se cierran todas las sesiones. |
| `ANTHROPIC_API_KEY` | Clave de la API de Claude. Sin ella la app funciona, pero hay que escribir los textos a mano. Se obtiene en https://platform.claude.com (API Keys). |
| `CONTACT_WHATSAPP` | (Opcional) Número de WhatsApp con código de país, p. ej. `+52 55 1234 5678`. Activa los botones "Escribir por WhatsApp". |
| `CONTACT_EMAIL` | (Opcional) Correo de ventas para el botón "Enviar correo". |
| `SITE_URL` | (Opcional) Tu dominio propio, p. ej. `https://www.soluquing.com`. Si no lo pones se usa la dirección de Netlify. Aparece en las imágenes y en los enlaces que escribe la IA. |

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
