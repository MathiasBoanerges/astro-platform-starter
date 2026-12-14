import Anthropic from '@anthropic-ai/sdk';
import type { Network } from './posts';
import type { Product } from './products';

export const BRAND_VOICE = `Eres el redactor de contenidos de Soluquing, una marca de soluciones químicas.
Escribes en español neutro, con tono profesional y técnico: preciso, claro y confiable.
Público: empresas, industria, responsables de compras, mantenimiento, limpieza y calidad.
Objetivo de cada post: educar sobre un tema de química aplicada y, a la vez, promocionar el sitio web y los productos de Soluquing.
Reglas:
- El contenido siempre trata de química: compuestos, reacciones, pH, concentraciones, compatibilidades, limpieza, tratamiento de agua, almacenamiento y manejo seguro de químicos, normativa general, etc. Si el tema pedido no es de química, enfócalo desde su lado químico.
- Promociona los productos indicados de forma natural: explica qué problema químico resuelven y por qué funcionan, sin exagerar ni prometer resultados que no consten en su ficha.
- Invita a visitar el sitio web para leer más y ver el catálogo, usando exactamente las URLs que se te dan (nunca inventes otras).
- Usa terminología técnica correcta, pero explica en una frase lo que no sea obvio.
- Datos y afirmaciones verificables; no inventes cifras, normas ni certificaciones. Si un dato depende del producto, dilo de forma general.
- Incluye siempre recomendaciones de seguridad cuando el tema implique manipular químicos (EPP, ventilación, ficha de datos de seguridad).
- Emojis: como máximo 2 en Instagram/Facebook, ninguno en LinkedIn, X ni blog.
- Cierra con una llamada a la acción profesional (cotizar, consultar a un asesor técnico, escribir por mensaje directo) que incluya el enlace al sitio o al producto.`;

function productBrief(products: Product[], site: string): string {
    if (!products.length) return `No hay productos seleccionados: promociona el catálogo general en ${site}/productos.`;
    return (
       'Productos a promocionar (usa solo estos datos):\n' +
        products
            .map((p) =>
                [
                    `- ${p.name} (${p.category}) — enlace: ${site}/productos/${p.slug}`,
                    p.description && `  Descripción: ${p.description}`,
                    p.uses && `  Usos: ${p.uses.replace(/\n+/g, '; ')}`,
                    p.presentations && `  Presentaciones: ${p.presentations}`
                ]
                    .filter(Boolean)
                    .join('\n')
            )
            .join('\n')
    );
}

const NETWORK_GUIDE: Record<Network, string> = {
    instagram: 'instagram: gancho fuerte en la primera línea, párrafos cortos, 600-1200 caracteres, sin hashtags dentro del texto. Como Instagram no permite enlaces en el texto, termina con "Más información y catálogo en <dominio del sitio> (enlace en la bio)".',
    facebook: 'facebook: 500-1200 caracteres, tono profesional, explicativo, sin hashtags dentro del texto; incluye el enlace del producto o del sitio al final.',
    linkedin: 'linkedin: 800-1500 caracteres, enfoque empresa/industria, puede usar viñetas con guiones, sin emojis; incluye el enlace del producto o del sitio al final.',
    x: 'x: máximo 250 caracteres contando el enlace, directo, sin hashtags dentro del texto; incluye un enlace al sitio o al producto.',
    blog: 'blog: artículo en Markdown de 600-900 palabras con subtítulos (##), introducción, explicación química, aplicación práctica, sección de seguridad y conclusión. Enlaza los productos con Markdown [Nombre](enlace) donde se mencionen y cierra con una sección "## Productos recomendados". No repitas el título como encabezado.'
};

export interface GeneratedPost {
    title: string;
    excerpt: string;
    headline: string;
    subtitle: string;
    hashtags: string[];
    texts: Partial<Record<Network, string>>;
}

export function aiConfigured(): boolean {
    return !!(process.env.ANTHROPIC_API_KEY || import.meta.env.ANTHROPIC_API_KEY);
}

function client() {
    return new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY || import.meta.env.ANTHROPIC_API_KEY });
}

function textOf(response: Anthropic.Beta.BetaMessage): string {
    if (response.stop_reason === 'refusal') {
        throw new Error('La IA no pudo generar este contenido. Prueba a reformular el tema.');
    }
    if (response.stop_reason === 'max_tokens') {
        throw new Error('La respuesta quedó incompleta. Prueba con menos redes a la vez.');
    }
    return response.content
        .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === 'text')
        .map((b) => b.text)
        .join('');
}

export interface PostContext {
    products: Product[];
    site: string;
}

export async function generatePost(topic: string, networks: Network[], notes: string, ctx: PostContext): Promise<GeneratedPost> {
    const textProps = Object.fromEntries(networks.map((n) => [n, { type: 'string' }]));
    const schema = {
        type: 'object',
        properties: {
            title: { type: 'string', description: 'Título del post (máx. 80 caracteres).' },
            excerpt: { type: 'string', description: 'Resumen de 1-2 frases para la galería pública.' },
            headline: { type: 'string', description: 'Texto grande para la imagen, máx. 50 caracteres.' },
            subtitle: { type: 'string', description: 'Texto secundario para la imagen, máx. 90 caracteres.' },
            hashtags: { type: 'array', items: { type: 'string' }, description: '5-10 hashtags sin el símbolo #.' },
            texts: {
                type: 'object',
                properties: textProps,
                required: networks,
                additionalProperties: false
            }
        },
        required: ['title', 'excerpt', 'headline', 'subtitle', 'hashtags', 'texts'],
        additionalProperties: false
    };

    const prompt = `Tema del post: ${topic}
${notes ? `Indicaciones adicionales: ${notes}\n` : ''}
Sitio web: ${ctx.site} (blog: ${ctx.site}/, catálogo: ${ctx.site}/productos)
${productBrief(ctx.products, ctx.site)}

Redacta el contenido para estas redes:
${networks.map((n) => `- ${NETWORK_GUIDE[n]}`).join('\n')}`;

    const response = await client().beta.messages.create({
        model: 'claude-opus-5-5',
        max_tokens: 16000,
        betas: ['server-side-fallback-2026-07-01'],
        // Si el modelo declina por política, la API reintenta con un modelo alternativo.
        fallbacks: 'default',
        output_config: { effort: 'medium', format: { type: 'json_schema', schema } },
        system: BRAND_VOICE,
        messages: [{ role: 'user', content: prompt }]
    });

    const parsed = JSON.parse(textOf(response)) as GeneratedPost;
    parsed.hashtags = (parsed.hashtags ?? []).map((h) => h.replace(/^#/, '').replace(/\s+/g, ''));
    return parsed;
}

export interface TopicIdea {
    topic: string;
    productIds: string[];
}

/** Propone temas de química que permitan promocionar productos del catálogo. */
export async function suggestTopics(products: Product[], recentTopics: string[]): Promise<TopicIdea[]> {
    const catalog = products.length
        ? products.map((p) => `- id=${p.id} | ${p.name} (${p.category}): ${p.description}`).join('\n')
        : '(catálogo vacío)';
    const schema = {
        type: 'object',
        properties: {
            ideas: {
                type: 'array',
                items: {
                    type: 'object',
                    properties: {
                        topic: { type: 'string', description: 'Tema concreto de química aplicada, máx. 110 caracteres.' },
                        productIds: { type: 'array', items: { type: 'string' }, description: 'ids del catálogo relacionados (0-3).' }
                    },
                    required: ['topic', 'productIds'],
                    additionalProperties: false
                }
            }
        },
        required: ['ideas'],
        additionalProperties: false
    };
    const response = await client().beta.messages.create({
        model: 'claude-opus-5-5',
        max_tokens: 4000,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        output_config: { effort: 'low', format: { type: 'json_schema', schema } },
        system: BRAND_VOICE,
        messages: [
            {
                role: 'user',
                content: `Propón 6 temas de posts de química aplicada, variados (explicativos, de seguridad, mitos, comparativas, preguntas frecuentes), que permitan promocionar productos de este catálogo:
${catalog}

Evita repetir estos temas recientes:
${recentTopics.slice(0, 20).map((t) => `- ${t}`).join('\n') || '(ninguno)'}`
            }
        ]
    });
    const valid = new Set(products.map((p) => p.id));
    const { ideas } = JSON.parse(textOf(response)) as { ideas: TopicIdea[] };
    return ideas.map((i) => ({ topic: i.topic, productIds: i.productIds.filter((id) => valid.has(id)) }));
}
