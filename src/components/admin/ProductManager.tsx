import { useState } from 'react';
import type { Product } from '../../lib/products';

const EMPTY: Partial<Product> = { name: '', category: '', description: '', uses: '', presentations: '', price: '', active: true };

export default function ProductManager({ initial }: { initial: Product[] }) {
    const [products, setProducts] = useState(initial);
    const [form, setForm] = useState<Partial<Product>>(EMPTY);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const categories = Array.from(new Set(products.map((p) => p.category))).sort();

    const set = (patch: Partial<Product>) => setForm((f) => ({ ...f, ...patch }));

    async function save(e: React.FormEvent) {
        e.preventDefault();
        setSaving(true);
        setError('');
        try {
            const res = await fetch('/api/admin/products', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(form)
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error ?? 'No se pudo guardar.');
            setProducts((cur) =>
                [...cur.filter((p) => p.id !== data.id), data].sort(
                    (a, b) => a.category.localeCompare(b.category, 'es') || a.name.localeCompare(b.name, 'es')
                )
            );
            setForm(EMPTY);
        } catch (err) {
            setError(err instanceof Error ? err.message : String(err));
        } finally {
            setSaving(false);
        }
    }

    async function remove(p: Product) {
        if (!confirm(`¿Eliminar "${p.name}" del catálogo?`)) return;
        const res = await fetch(`/api/admin/products?id=${encodeURIComponent(p.id)}`, { method: 'DELETE' });
        if (res.ok) {
            setProducts((cur) => cur.filter((x) => x.id !== p.id));
            if (form.id === p.id) setForm(EMPTY);
        } else alert('No se pudo eliminar.');
    }

    return (
        <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
            <div>
                {products.length === 0 ? (
                    <p className="p-8 text-center card text-ink/60">Aún no hay productos. Agrega el primero con el formulario.</p>
                ) : (
                    <ul className="divide-y card divide-slate-200">
                        {products.map((p) => (
                            <li key={p.id} className="flex flex-wrap items-center gap-3 p-4">
                                <div className="min-w-0 grow">
                                    <p className="font-semibold">
                                        {p.name}
                                        {!p.active && <span className="ml-2 text-xs font-normal text-ink/50">(oculto)</span>}
                                    </p>
                                    <p className="text-xs text-ink/50">{p.category}</p>
                                </div>
                                <button className="btn-outline" onClick={() => setForm(p)}>
                                    Editar
                                </button>
                                <button className="btn-danger" onClick={() => remove(p)}>
                                    Eliminar
                                </button>
                            </li>
                        ))}
                    </ul>
                )}
            </div>

            <form onSubmit={save} className="self-start p-6 space-y-4 card lg:sticky lg:top-24">
                <h2 className="text-lg">{form.id ? 'Editar producto' : 'Nuevo producto'}</h2>
                <label>
                    Nombre
                    <input type="text" required value={form.name ?? ''} onChange={(e) => set({ name: e.target.value })} placeholder="Ej.: Desengrasante alcalino industrial" />
                </label>
                <label>
                    Categoría
                    <input type="text" list="categorias" value={form.category ?? ''} onChange={(e) => set({ category: e.target.value })} placeholder="Ej.: Limpieza industrial" />
                    <datalist id="categorias">
                        {categories.map((c) => (
                            <option key={c} value={c} />
                        ))}
                    </datalist>
                </label>
                <label>
                    Descripción
                    <textarea rows={3} value={form.description ?? ''} onChange={(e) => set({ description: e.target.value })} placeholder="Qué es, composición general, pH, ventajas…" />
                </label>
                <label>
                    Usos y aplicaciones (uno por línea)
                    <textarea rows={3} value={form.uses ?? ''} onChange={(e) => set({ uses: e.target.value })} />
                </label>
                <label>
                    Presentaciones
                    <input type="text" value={form.presentations ?? ''} onChange={(e) => set({ presentations: e.target.value })} placeholder="Ej.: Galón, Bidón 20 L, Tambor 200 L" />
                </label>
                <label>
                    Precio u observación (opcional)
                    <input type="text" value={form.price ?? ''} onChange={(e) => set({ price: e.target.value })} placeholder="Ej.: Consultar precio por volumen" />
                </label>
                <label className="flex items-center gap-2">
                    <input type="checkbox" checked={form.active ?? true} onChange={(e) => set({ active: e.target.checked })} />
                    Visible en el sitio
                </label>
                {error && <p className="text-sm text-red-700">{error}</p>}
                <div className="flex gap-2">
                    <button className="btn" disabled={saving}>
                        {saving ? 'Guardando…' : 'Guardar producto'}
                    </button>
                    {form.id && (
                        <button type="button" className="btn-outline" onClick={() => setForm(EMPTY)}>
                            Cancelar
                        </button>
                    )}
                </div>
            </form>
        </div>
    );
}
