import { useState } from 'react';
import type { Network, Post, PostStatus } from '../../lib/posts';

interface Props {
    posts: Post[];
    networks: { id: Network; label: string }[];
    statuses: { id: PostStatus; label: string }[];
}

const STATUS_STYLE: Record<PostStatus, string> = {
    borrador: 'bg-slate-100 text-slate-700',
    listo: 'bg-amber-100 text-amber-800',
    publicado: 'bg-emerald-100 text-emerald-800'
};

export default function PostList({ posts: initial, networks, statuses }: Props) {
    const [posts, setPosts] = useState(initial);
    const [filter, setFilter] = useState<PostStatus | 'todos'>('todos');
    const fmt = new Intl.DateTimeFormat('es', { dateStyle: 'medium', timeStyle: 'short' });
    const visible = filter === 'todos' ? posts : posts.filter((p) => p.status === filter);

    async function remove(post: Post) {
        if (!confirm(`¿Eliminar "${post.title}"? Esta acción no se puede deshacer.`)) return;
        const res = await fetch(`/api/admin/posts?id=${encodeURIComponent(post.id)}`, { method: 'DELETE' });
        if (res.ok) setPosts((cur) => cur.filter((p) => p.id !== post.id));
        else alert('No se pudo eliminar.');
    }

    if (!posts.length) {
        return (
            <div className="p-10 text-center card">
                <p className="text-ink/60">Todavía no hay posts.</p>
                <a href="/admin/editor" className="mt-4 btn">
                    Crear el primero
                </a>
            </div>
        );
    }

    return (
        <div>
            <div className="flex flex-wrap gap-2 mb-4">
                {[{ id: 'todos' as const, label: 'Todos' }, ...statuses].map((s) => (
                    <button
                        key={s.id}
                        onClick={() => setFilter(s.id)}
                        className={`px-3 py-1.5 rounded-full border text-sm cursor-pointer ${filter === s.id ? 'bg-brand text-white border-brand' : 'bg-white border-slate-300'}`}
                    >
                        {s.label}
                    </button>
                ))}
            </div>
            <ul className="divide-y card divide-slate-200">
                {visible.map((post) => (
                    <li key={post.id} className="flex flex-wrap items-center gap-4 p-4">
                        {post.hasImage ? (
                            <img src={`/imagenes/${post.id}.png?v=${post.updatedAt}`} alt="" className="object-cover w-16 h-16 rounded-md bg-brand-light" />
                        ) : (
                            <div className="w-16 h-16 rounded-md bg-brand-light" />
                        )}
                        <div className="min-w-0 grow">
                            <a href={`/admin/editor?id=${post.id}`} className="font-semibold no-underline text-ink hover:text-brand">
                                {post.title}
                            </a>
                            <p className="mt-1 text-xs text-ink/50">
                                {post.networks.map((n) => networks.find((x) => x.id === n)?.label).join(' · ')} — editado {fmt.format(new Date(post.updatedAt))}
                            </p>
                        </div>
                        <span className={`px-2 py-1 text-xs font-semibold rounded ${STATUS_STYLE[post.status]}`}>
                            {statuses.find((s) => s.id === post.status)?.label}
                        </span>
                        <a href={`/admin/editor?id=${post.id}`} className="btn-outline">
                            Editar
                        </a>
                        <button className="btn-danger" onClick={() => remove(post)}>
                            Eliminar
                        </button>
                    </li>
                ))}
                {!visible.length && <li className="p-6 text-sm text-center text-ink/50">No hay posts con este estado.</li>}
            </ul>
        </div>
    );
}
