import { getStore } from '@netlify/blobs';

export type Network = 'instagram' | 'facebook' | 'linkedin' | 'x' | 'blog';
export type PostStatus = 'borrador' | 'listo' | 'publicado';
export type TemplateLayout = 'titular' | 'dato' | 'consejo';

export const NETWORKS: { id: Network; label: string; limit?: number }[] = [
    { id: 'instagram', label: 'Instagram', limit: 2200 },
    { id: 'facebook', label: 'Facebook', limit: 63206 },
    { id: 'linkedin', label: 'LinkedIn', limit: 3000 },
    { id: 'x', label: 'X', limit: 280 },
    { id: 'blog', label: 'Blog' }
];

export const STATUSES: { id: PostStatus; label: string }[] = [
    { id: 'borrador', label: 'Borrador' },
    { id: 'listo', label: 'Listo' },
    { id: 'publicado', label: 'Publicado' }
];

export interface ImageTemplate {
    layout: TemplateLayout;
    headline: string;
    subtitle: string;
    format: 'cuadrado' | 'vertical';
}

export interface Post {
    id: string;
    slug: string;
    topic: string;
    title: string;
    excerpt: string;
    /** Texto por red social. La clave "blog" contiene el artículo en Markdown. */
    texts: Partial<Record<Network, string>>;
    hashtags: string[];
    networks: Network[];
    /** Productos del catálogo que el post promociona. */
    productIds: string[];
    template: ImageTemplate;
    hasImage: boolean;
    status: PostStatus;
    createdAt: string;
    updatedAt: string;
    publishedAt?: string;
}

const POSTS = 'posts';
const IMAGES = 'post-images';

function postsStore() {
    return getStore({ name: POSTS, consistency: 'strong' });
}

function imagesStore() {
    return getStore({ name: IMAGES, consistency: 'strong' });
}

export function slugify(text: string): string {
    return (
        text
            .normalize('NFD')
            .replace(/[̀-ͯ]/g, '')
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '')
            .slice(0, 70) || 'post'
    );
}

export function newId(): string {
    return crypto.randomUUID();
}

export async function listPosts(): Promise<Post[]> {
    const store = postsStore();
    const { blobs } = await store.list();
    const posts = await Promise.all(blobs.map(({ key }) => store.get(key, { type: 'json' }) as Promise<Post | null>));
    return posts
        .filter((p): p is Post => !!p)
        .map((p) => ({ ...p, productIds: p.productIds ?? [] }))
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function listPublished(): Promise<Post[]> {
    const posts = await listPosts();
    return posts
        .filter((p) => p.status === 'publicado')
        .sort((a, b) => (b.publishedAt ?? b.updatedAt).localeCompare(a.publishedAt ?? a.updatedAt));
}

export async function getPost(id: string): Promise<Post | null> {
    return (await postsStore().get(id, { type: 'json' })) as Post | null;
}

export async function getPostBySlug(slug: string): Promise<Post | null> {
    const posts = await listPublished();
    return posts.find((p) => p.slug === slug) ?? null;
}

export async function savePost(post: Post): Promise<Post> {
    const all = await listPosts();
    // Garantiza que el slug sea único entre los demás posts.
    let slug = slugify(post.slug || post.title);
    const taken = new Set(all.filter((p) => p.id !== post.id).map((p) => p.slug));
    let n = 2;
    const base = slug;
    while (taken.has(slug)) slug = `${base}-${n++}`;

    const now = new Date().toISOString();
    const saved: Post = {
        ...post,
        slug,
        updatedAt: now,
        publishedAt: post.status === 'publicado' ? (post.publishedAt ?? now) : post.publishedAt
    };
    await postsStore().setJSON(saved.id, saved);
    return saved;
}

export async function deletePost(id: string): Promise<void> {
    await postsStore().delete(id);
    await imagesStore().delete(id);
}

export async function saveImage(id: string, data: ArrayBuffer): Promise<void> {
    await imagesStore().set(id, data);
}

export async function getImage(id: string): Promise<ArrayBuffer | null> {
    return (await imagesStore().get(id, { type: 'arrayBuffer' })) as ArrayBuffer | null;
}
