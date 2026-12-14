import { useEffect, useRef, useState } from 'react';
import type { ImageTemplate, Network, Post, PostStatus } from '../../lib/posts';
import type { Product } from '../../lib/products';
import { renderPostImage } from './renderImage';

interface Props {
    initial: Post | null;
    networks: { id: Network; label: string; limit?: number }[];
    statuses: { id: PostStatus; label: string }[];
    aiEnabled: boolean;
    products: Product[];
    siteHost: string;
}

/** Ideas de temas de química para empezar rápido (sin IA). */
const QUICK_TOPICS = [
    'Qué significa el pH de un limpiador y por qué importa',
    'Por qué nunca debes mezclar cloro con amoníaco',
    'Desengrasantes alcalinos vs. solventes: cuál usar y cuándo',
    'Cómo leer una ficha de datos de seguridad (FDS)',
    'Dureza del agua: cómo afecta a la limpieza y a los equipos',
    'Almacenamiento seguro de químicos: compatibilidades',
    'Desinfectar no es lo mismo que limpiar: la química detrás',
    'Cómo diluir correctamente un concentrado químico'
];

const LAYOUTS: { id: ImageTemplate['layout']; label: string }[] = [
    { id: 'titular', label: 'Titular (fondo azul)' },
    { id: 'dato', label: 'Dato técnico (fondo blanco)' },
    { id: 'consejo', label: 'Consejo de seguridad' }
];

export default function PostEditor({ initial, networks, statuses, aiEnabled, products, siteHost }: Props) {
    const [id, setId] = useState(initial?.id);
    const [topic, setTopic] = useState(initial?.topic ?? '');
    const [notes, setNotes] = useState('');
    const [selected, setSelected] = useState<Network[]>(initial?.networks ?? ['instagram', 'facebook', 'linkedin', 'blog']);
    const [title, setTitle] = useState(initial?.title ?? '');
    const [excerpt, setExcerpt] = useState(initial?.excerpt ?? '');
    const [texts, setTexts] = useState<Partial<Record<Network, string>>>(initial?.texts ?? {});
    const [hashtags, setHashtags] = useState((initial?.hashtags ?? []).join(', '));
    const [template, setTemplate] = useState<ImageTemplate>(
        initial?.template ?? { layout: 'titular', headline: '', subtitle: '', format: 'cuadrado' }
    );
    const [status, setStatus] = useState<PostStatus>(initial?.status ?? 'borrador');
    const [slug, setSlug] = useState(initial?.slug ?? '');
    const [productIds, setProductIds] = useState<string[]>(initial?.productIds ?? []);
    const [ideas, setIdeas] = useState<{ topic: string; productIds: string[] }[]>([]);
    const [suggesting, setSuggesting] = useState(false);

    const [generating, setGenerating] = useState(false);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
    const [imageDirty, setImageDirty] = useState(!initial?.hasImage);
    const canvasRef = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        if (canvasRef.current) renderPostImage(canvasRef.current, template, siteHost);
    }, [template]);

    function toggleProduct(id: string) {
        setProductIds((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id].slice(-5)));
    }

    function pickIdea(idea: { topic: string; productIds: string[] }) {
        setTopic(idea.topic);
        if (idea.productIds.length) setProductIds(idea.productIds);
    }

    async function suggest() {
        setSuggesting(true);
        setMessage(null);
        try {
            const res = await fetch('/api/admin/suggest', { method: 'POST' });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error ?? 'No se pudieron sugerir temas.');
            setIdeas(data.ideas);
        } catch (e) {
            setMessage({ kind: 'error', text: e instanceof Error ? e.message : String(e) });
        } finally {
            setSuggesting(false);
        }
    }

    const tagList = hashtags
        .split(/[,\s]+/)
        .map((h) => h.replace(/^#/, '').trim())
        .filter(Boolean);

    function toggleNetwork(n: Network) {
        setSelected((cur) => (cur.includes(n) ? cur.filter((x) => x !== n) : [...cur, n]));
    }

    function updateTemplate(patch: Partial<ImageTemplate>) {
        setTemplate((t) => ({ ...t, ...patch }));
        setImageDirty(true);
    }

    async function generate() {
        setGenerating(true);
        setMessage(null);
        try {
            const res = await fetch('/api/admin/generate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ topic, notes, networks: selected, productIds })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error ?? 'No se pudo generar.');
            setTitle(data.title);
            setExcerpt(data.excerpt);
            setTexts((cur) => ({ ...cur, ...data.texts }));
            setHashtags(data.hashtags.join(', '));
            updateTemplate({ headline: data.headline, subtitle: data.subtitle });
            setMessage({ kind: 'ok', text: 'Contenido generado. Revísalo y ajusta lo que necesites antes de guardar.' });
        } catch (e) {
            setMessage({ kind: 'error', text: e instanceof Error ? e.message : String(e) });
        } finally {
            setGenerating(false);
        }
    }

    async function save(): Promise<string | null> {
        setSaving(true);
        setMessage(null);
        try {
            const form = new FormData();
            form.set(
                'post',
                JSON.stringify({ id, slug, topic, title, excerpt, texts, hashtags: tagList, networks: selected, productIds, template, status })
            );
            if (imageDirty && canvasRef.current) {
                await renderPostImage(canvasRef.current, template, siteHost);
                const blob = await new Promise<Blob | null>((r) => canvasRef.current!.toBlob(r, 'image/png'));
                if (blob) form.set('image', blob, 'post.png');
            }
            const res = await fetch('/api/admin/posts', { method: 'POST', body: form });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error ?? 'No se pudo guardar.');
            setId(data.id);
            setSlug(data.slug);
            setImageDirty(false);
            history.replaceState(null, '', `/admin/editor?id=${data.id}`);
            setMessage({
                kind: 'ok',
                text: data.status === 'publicado' ? `Guardado y publicado en /blog/${data.slug}` : 'Guardado.'
            });
            return data.id as string;
        } catch (e) {
            setMessage({ kind: 'error', text: e instanceof Error ? e.message : String(e) });
            return null;
        } finally {
            setSaving(false);
        }
    }

    // Guarda los cambios y abre el artículo tal como se verá en el sitio, aunque sea borrador.
    // La pestaña se abre antes de guardar para que el navegador no la bloquee.
    async function preview() {
        const tab = window.open('about:blank', '_blank');
        const savedId = await save();
        if (!tab) {
            if (savedId) setMessage({ kind: 'error', text: 'El navegador bloqueó la pestaña nueva. Permite ventanas emergentes para este sitio.' });
            return;
        }
        if (savedId) tab.location.href = `/admin/vista-previa?id=${savedId}`;
        else tab.close();
    }

    function download() {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const a = document.createElement('a');
        a.href = canvas.toDataURL('image/png');
        a.download = `soluquing-${(title || 'post').toLowerCase().replace(/[^a-z0-9]+/gi, '-')}.png`;
        a.click();
    }

    async function copy(network: Network) {
        const body = texts[network] ?? '';
        const tags = network === 'blog' ? '' : tagList.map((h) => `#${h}`).join(' ');
        await navigator.clipboard.writeText(tags && network !== 'x' ? `${body}\n\n${tags}` : body);
        setMessage({ kind: 'ok', text: `Texto de ${networks.find((n) => n.id === network)?.label} copiado.` });
    }

    return (
        <div className="space-y-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <h1>{id ? 'Editar post' : 'Nuevo post'}</h1>
                <div className="flex flex-wrap items-center gap-3">
                    {id && status === 'publicado' && slug && (
                        <a href={`/blog/${slug}`} target="_blank" className="btn-outline">
                            Ver publicado
                        </a>
                    )}
                    <select value={status} onChange={(e) => setStatus(e.target.value as PostStatus)} className="!w-auto !mt-0">
                        {statuses.map((s) => (
                            <option key={s.id} value={s.id}>
                                {s.label}
                            </option>
                        ))}
                    </select>
                    <button className="btn-outline" onClick={preview} disabled={saving || !title.trim()} title="Guarda y muestra el artículo como se verá en el sitio">
                        Vista previa
                    </button>
                    <button className="btn" onClick={() => void save()} disabled={saving || !title.trim()}>
                        {saving ? 'Guardando…' : 'Guardar'}
                    </button>
                </div>
            </div>

            {message && (
                <div
                    role="status"
                    className={`p-3 text-sm rounded-lg border ${message.kind === 'ok' ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-red-50 border-red-200 text-red-800'}`}
                >
                    {message.text}
                </div>
            )}

            {/* 1. Generación */}
            <section className="p-6 space-y-4 card">
                <h2 className="text-lg">1. Tema, productos y redes</h2>
                <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-sm font-medium text-ink/80">Ideas de temas de química</span>
                        {aiEnabled && (
                            <button type="button" className="text-sm font-semibold cursor-pointer text-brand hover:underline disabled:opacity-50" onClick={suggest} disabled={suggesting}>
                                {suggesting ? 'Pensando…' : '✦ Sugerir temas para mis productos'}
                            </button>
                        )}
                    </div>
                    <div className="flex flex-wrap gap-2 mt-2">
                        {(ideas.length ? ideas : QUICK_TOPICS.map((t) => ({ topic: t, productIds: [] }))).map((idea) => (
                            <button
                                type="button"
                                key={idea.topic}
                                onClick={() => pickIdea(idea)}
                                className="px-3 py-1.5 text-left text-xs rounded-lg border cursor-pointer border-slate-200 bg-slate-50 hover:border-brand hover:bg-brand-light"
                            >
                                {idea.topic}
                                {idea.productIds.length > 0 && <span className="ml-1 text-brand">· {idea.productIds.length} producto(s)</span>}
                            </button>
                        ))}
                    </div>
                </div>
                <label>
                    Tema del post
                    <input
                        type="text"
                        value={topic}
                        onChange={(e) => setTopic(e.target.value)}
                        placeholder="Ej.: Cómo elegir un desengrasante alcalino para cocinas industriales"
                    />
                </label>
                <label>
                    Indicaciones adicionales (opcional)
                    <textarea
                        rows={2}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Producto a destacar, público, oferta, datos que deben aparecer…"
                    />
                </label>
                <fieldset>
                    <legend className="text-sm font-medium text-ink/80">Productos a promocionar (hasta 5)</legend>
                    {products.length === 0 ? (
                        <p className="mt-2 text-sm text-ink/60">
                            Aún no hay productos en el catálogo. <a href="/admin/productos" className="text-brand">Agrega tus productos</a> para que los posts los promocionen; mientras tanto se promociona el sitio en general.
                        </p>
                    ) : (
                        <div className="flex flex-wrap gap-2 mt-2">
                            {products.map((p) => (
                                <label
                                    key={p.id}
                                    className={`!mt-0 cursor-pointer px-3 py-1.5 rounded-full border text-sm ${productIds.includes(p.id) ? 'bg-brand text-white border-brand' : 'bg-white border-slate-300'}`}
                                >
                                    <input type="checkbox" className="sr-only" checked={productIds.includes(p.id)} onChange={() => toggleProduct(p.id)} />
                                    {p.name}
                                </label>
                            ))}
                        </div>
                    )}
                </fieldset>
                <fieldset>
                    <legend className="text-sm font-medium text-ink/80">Redes</legend>
                    <div className="flex flex-wrap gap-2 mt-2">
                        {networks.map((n) => (
                            <label
                                key={n.id}
                                className={`!mt-0 cursor-pointer px-3 py-1.5 rounded-full border text-sm ${selected.includes(n.id) ? 'bg-brand text-white border-brand' : 'bg-white border-slate-300'}`}
                            >
                                <input type="checkbox" className="sr-only" checked={selected.includes(n.id)} onChange={() => toggleNetwork(n.id)} />
                                {n.label}
                            </label>
                        ))}
                    </div>
                </fieldset>
                <div className="flex flex-wrap items-center gap-3">
                    <button className="btn" onClick={generate} disabled={!aiEnabled || generating || !topic.trim() || !selected.length}>
                        {generating ? 'Generando… (puede tardar ~1 min)' : '✦ Generar con IA'}
                    </button>
                    {!aiEnabled && <span className="text-sm text-ink/60">IA desactivada: configura ANTHROPIC_API_KEY. Puedes escribir el contenido a mano.</span>}
                </div>
            </section>

            {/* 2. Textos */}
            <section className="p-6 space-y-5 card">
                <h2 className="text-lg">2. Textos</h2>
                <div className="grid gap-4 sm:grid-cols-2">
                    <label>
                        Título
                        <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} />
                    </label>
                    <label>
                        Hashtags (separados por coma)
                        <input type="text" value={hashtags} onChange={(e) => setHashtags(e.target.value)} />
                    </label>
                </div>
                <label>
                    Resumen (aparece en la galería pública)
                    <textarea rows={2} value={excerpt} onChange={(e) => setExcerpt(e.target.value)} />
                </label>
                {selected.map((nid) => {
                    const n = networks.find((x) => x.id === nid)!;
                    const value = texts[nid] ?? '';
                    const over = n.limit && value.length > n.limit;
                    return (
                        <div key={nid}>
                            <div className="flex items-center justify-between">
                                <span className="text-sm font-medium text-ink/80">
                                    {n.label}
                                    {nid === 'blog' && <span className="font-normal text-ink/50"> (Markdown: ## subtítulos, **negritas**, - listas)</span>}
                                </span>
                                <span className="flex items-center gap-3 text-xs">
                                    <span className={over ? 'text-red-700 font-semibold' : 'text-ink/50'}>
                                        {value.length}
                                        {n.limit ? ` / ${n.limit}` : ''} caracteres
                                    </span>
                                    <button type="button" className="font-semibold cursor-pointer text-brand hover:underline" onClick={() => copy(nid)}>
                                        Copiar
                                    </button>
                                </span>
                            </div>
                            <textarea
                                rows={nid === 'blog' ? 14 : nid === 'x' ? 3 : 7}
                                value={value}
                                onChange={(e) => setTexts((t) => ({ ...t, [nid]: e.target.value }))}
                            />
                        </div>
                    );
                })}
            </section>

            {/* 3. Imagen */}
            <section className="p-6 card">
                <h2 className="mb-4 text-lg">3. Imagen</h2>
                <div className="grid gap-8 lg:grid-cols-2">
                    <div className="space-y-4">
                        <div className="grid gap-4 sm:grid-cols-2">
                            <label>
                                Plantilla
                                <select value={template.layout} onChange={(e) => updateTemplate({ layout: e.target.value as ImageTemplate['layout'] })}>
                                    {LAYOUTS.map((l) => (
                                        <option key={l.id} value={l.id}>
                                            {l.label}
                                        </option>
                                    ))}
                                </select>
                            </label>
                            <label>
                                Formato
                                <select value={template.format} onChange={(e) => updateTemplate({ format: e.target.value as ImageTemplate['format'] })}>
                                    <option value="cuadrado">Cuadrado 1080×1080</option>
                                    <option value="vertical">Vertical 1080×1350</option>
                                </select>
                            </label>
                        </div>
                        <label>
                            Titular de la imagen
                            <textarea rows={2} value={template.headline} onChange={(e) => updateTemplate({ headline: e.target.value })} />
                        </label>
                        <label>
                            Subtítulo
                            <textarea rows={2} value={template.subtitle} onChange={(e) => updateTemplate({ subtitle: e.target.value })} />
                        </label>
                        <button className="btn-outline" onClick={download}>
                            Descargar PNG
                        </button>
                    </div>
                    <canvas ref={canvasRef} className="w-full max-w-md mx-auto border rounded-lg shadow-sm border-slate-200" />
                </div>
            </section>
        </div>
    );
}
