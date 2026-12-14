import { getStore } from '@netlify/blobs';
import { slugify } from './posts';

export interface Product {
    id: string;
    slug: string;
    name: string;
    category: string;
    description: string;
    /** Usos y aplicaciones, uno por línea. */
    uses: string;
    /** Presentaciones disponibles, p. ej. "Galón 3,78 L, Tambor 200 L". */
    presentations: string;
    /** Precio u observación comercial opcional ("Desde $...", "Consultar"). */
    price: string;
    active: boolean;
    createdAt: string;
    updatedAt: string;
}

function store() {
    return getStore({ name: 'products', consistency: 'strong' });
}

export async function listProducts(): Promise<Product[]> {
    const s = store();
    const { blobs } = await s.list();
    const items = await Promise.all(blobs.map(({ key }) => s.get(key, { type: 'json' }) as Promise<Product | null>));
    return items
        .filter((p): p is Product => !!p)
        .sort((a, b) => a.category.localeCompare(b.category, 'es') || a.name.localeCompare(b.name, 'es'));
}

export async function listActiveProducts(): Promise<Product[]> {
    return (await listProducts()).filter((p) => p.active);
}

export async function getProductsByIds(ids: string[]): Promise<Product[]> {
    if (!ids.length) return [];
    const all = await listProducts();
    return ids.map((id) => all.find((p) => p.id === id)).filter((p): p is Product => !!p);
}

export async function getProductBySlug(slug: string): Promise<Product | null> {
    return (await listActiveProducts()).find((p) => p.slug === slug) ?? null;
}

export async function saveProduct(input: Partial<Product>): Promise<Product> {
    const all = await listProducts();
    const existing = input.id ? all.find((p) => p.id === input.id) : undefined;
    const now = new Date().toISOString();
    const name = String(input.name ?? '').trim();
    let slug = slugify(name);
    const taken = new Set(all.filter((p) => p.id !== existing?.id).map((p) => p.slug));
    const base = slug;
    let n = 2;
    while (taken.has(slug)) slug = `${base}-${n++}`;

    const product: Product = {
        id: existing?.id ?? crypto.randomUUID(),
        slug,
        name,
        category: String(input.category ?? '').trim() || 'General',
        description: String(input.description ?? '').trim(),
        uses: String(input.uses ?? '').trim(),
        presentations: String(input.presentations ?? '').trim(),
        price: String(input.price ?? '').trim(),
        active: input.active ?? true,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now
    };
    await store().setJSON(product.id, product);
    return product;
}

export async function deleteProduct(id: string): Promise<void> {
    await store().delete(id);
}
