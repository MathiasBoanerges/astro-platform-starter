import Anthropic from '@anthropic-ai/sdk';
import type { Network } from './posts';

export const BRAND_VOICE = `Eres el redactor de contenidos de Soluquing, una marca de soluciones químicas.
Escribes en español neutro, con tono profesional y técnico: preciso, claro y confiable.
Público: empresas, industria, responsables de compras, mantenimiento, limpieza y calidad.
Reglas:
- Usa terminología técnica correcta, pero explica en una frase lo que no sea obvio.
- Datos y afirmaciones verificables; no inventes cifras, normas ni certificaciones. Si un dato depende del producto, dilo de forma general.
- Incluye siempre recomendaciones de seguridad cuando el tema implique manipular químicos (EPP, ventilación, ficha de datos de seguridad).
- Emojis: como máximo 2 en Instagram/Facebook, ninguno en LinkedIn, X ni blog.
- Cierra con una llamada a la acción profesional (cotizar, consultar a un asesor técnico, escribir por mensaje directo).`;

const NETWORK_GUIDE: Record<Network, string> = {
    instagram: 'instagram: gancho fuerte en la primera línea, párrafos cortos, 600-1200 caracteres, sin hashtags dentro del texto.',
    facebook: 'facebook: 500-1200 caracteres, tono profesional, explicativo, sin hashtags dentro del texto.',
    linkedin: 'linkedin: 800-1500 caracteres, enfoque empresa/industria, puede usar viñetas con guiones, sin emojis.',
    x: 'x: máximo 270 caracteres en total, directo, sin hashtags dentro del texto.',
    blog: 'blog: artículo en Markdown de 600-900 palabras con subtítulos (##), introducción, desarrollo, sección de seguridad y conclusión con llamada a la acción. No repitas el título como encabezado.'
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

export async function generatePost(topic: string, networks: Network[], notes: string): Promise<GeneratedPost> {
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

    const client = new Anthropic({
        apiKey: process.env.ANTHROPIC_API_KEY || import.meta.env.ANTHROPIC_API_KEY
    });

    const prompt = `Tema del post: ${topic}
${notes ? `Indicaciones adicionales: ${notes}\n` : ''}
Redacta el contenido para estas redes:
${networks.map((n) => `- ${NETWORK_GUIDE[n]}`).join('\n')}`;

    const response = await client.beta.messages.create({
        model: 'claude-opus-5-5',
        max_tokens: 16000,
        betas: ['server-side-fallback-2026-07-01'],
        // Si el modelo declina por política, la API reintenta con un modelo alternativo.
        fallbacks: 'default',
        output_config: { effort: 'medium', format: { type: 'json_schema', schema } },
        system: BRAND_VOICE,
        messages: [{ role: 'user', content: prompt }]
    });

    if (response.stop_reason === 'refusal') {
        throw new Error('La IA no pudo generar este contenido. Prueba a reformular el tema.');
    }
    if (response.stop_reason === 'max_tokens') {
        throw new Error('La respuesta quedó incompleta. Prueba con menos redes a la vez.');
    }
    const text = response.content
        .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === 'text')
        .map((b) => b.text)
        .join('');
    const parsed = JSON.parse(text) as GeneratedPost;
    parsed.hashtags = (parsed.hashtags ?? []).map((h) => h.replace(/^#/, '').replace(/\s+/g, ''));
    return parsed;
}
