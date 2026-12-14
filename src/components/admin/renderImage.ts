import type { ImageTemplate } from '../../lib/posts';

// Colores de marca (mantener en sintonía con src/styles/globals.css).
const BRAND = '#0b5cad';
const BRAND_DARK = '#083f77';
const BRAND_LIGHT = '#e8f1fb';
const INK = '#0f1f33';

const LABELS: Record<ImageTemplate['layout'], string> = {
    titular: '',
    dato: 'DATO TÉCNICO',
    consejo: 'CONSEJO DE SEGURIDAD'
};

let logoPromise: Promise<HTMLImageElement | null> | null = null;
function loadLogo(): Promise<HTMLImageElement | null> {
    logoPromise ??= new Promise((resolve) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = '/logo.svg';
    });
    return logoPromise;
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
    const lines: string[] = [];
    for (const paragraph of text.split('\n')) {
        let line = '';
        for (const word of paragraph.split(/\s+/).filter(Boolean)) {
            const test = line ? `${line} ${word}` : word;
            if (ctx.measureText(test).width > maxWidth && line) {
                lines.push(line);
                line = word;
            } else {
                line = test;
            }
        }
        lines.push(line);
    }
    return lines;
}

/** Ajusta el tamaño de letra para que el texto quepa en el alto disponible. */
function fitText(ctx: CanvasRenderingContext2D, text: string, weight: number, maxWidth: number, maxHeight: number, start: number, min: number) {
    let size = start;
    let lines: string[] = [];
    while (size >= min) {
        ctx.font = `${weight} ${size}px "Inter Variable", Inter, Arial, sans-serif`;
        lines = wrapLines(ctx, text, maxWidth);
        if (lines.length * size * 1.15 <= maxHeight) break;
        size -= 4;
    }
    return { size, lines };
}

function hexagon(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i + Math.PI / 6;
        const px = x + r * Math.cos(a);
        const py = y + r * Math.sin(a);
        i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
}

/** Patrón decorativo de "molécula" (hexágonos enlazados). */
function molecule(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 6;
    const dx = r * Math.sqrt(3);
    hexagon(ctx, x, y, r);
    hexagon(ctx, x + dx, y, r);
    hexagon(ctx, x + dx / 2, y + r * 1.5, r);
    ctx.restore();
}

export async function renderPostImage(canvas: HTMLCanvasElement, t: ImageTemplate, siteHost = '') {
    const W = 1080;
    const H = t.format === 'vertical' ? 1350 : 1080;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d')!;
    await document.fonts?.ready;
    const logo = await loadLogo();
    const pad = 90;
    const dark = t.layout === 'titular';

    // Fondo
    if (t.layout === 'titular') {
        const g = ctx.createLinearGradient(0, 0, W, H);
        g.addColorStop(0, BRAND);
        g.addColorStop(1, BRAND_DARK);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
        molecule(ctx, W - 260, 120, 90, 'rgba(255,255,255,0.12)');
        molecule(ctx, -60, H - 260, 110, 'rgba(255,255,255,0.08)');
    } else if (t.layout === 'dato') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = BRAND;
        ctx.fillRect(0, 0, 28, H);
        molecule(ctx, W - 300, H - 330, 100, BRAND_LIGHT);
    } else {
        ctx.fillStyle = BRAND_LIGHT;
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = BRAND;
        ctx.fillRect(0, H - 24, W, 24);
        molecule(ctx, W - 290, 90, 90, 'rgba(11,92,173,0.12)');
    }

    let y = pad + 40;

    // Etiqueta
    const label = LABELS[t.layout];
    if (label) {
        ctx.font = `700 30px "Inter Variable", Inter, Arial, sans-serif`;
        const lw = ctx.measureText(label).width + 48;
        ctx.fillStyle = t.layout === 'consejo' ? '#b45309' : BRAND;
        ctx.beginPath();
        ctx.roundRect(pad, y, lw, 60, 30);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, pad + 24, y + 31);
        y += 120;
    } else {
        y += 60;
    }

    // Titular
    const maxW = W - pad * 2;
    const footerH = 170;
    const subtitleReserve = t.subtitle ? 260 : 0;
    const headline = t.headline || 'Tu titular aquí';
    const { size, lines } = fitText(ctx, headline, 800, maxW, H - y - footerH - subtitleReserve, 104, 48);
    ctx.fillStyle = dark ? '#ffffff' : INK;
    ctx.textBaseline = 'top';
    for (const line of lines) {
        ctx.fillText(line, pad, y);
        y += size * 1.15;
    }

    // Subtítulo
    if (t.subtitle) {
        y += 36;
        ctx.fillStyle = dark ? '#ffffff' : BRAND;
        ctx.fillRect(pad, y, 90, 8);
        y += 44;
        const sub = fitText(ctx, t.subtitle, 500, maxW, H - y - footerH, 44, 28);
        ctx.fillStyle = dark ? 'rgba(255,255,255,0.88)' : 'rgba(15,31,51,0.75)';
        for (const line of sub.lines) {
            ctx.fillText(line, pad, y);
            y += sub.size * 1.3;
        }
    }

    // Pie con logo
    const logoH = 64;
    const footerY = H - pad - logoH;
    if (logo) {
        const logoW = (logo.naturalWidth / logo.naturalHeight) * logoH || 290;
        if (dark) {
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.roundRect(pad - 20, footerY - 14, logoW + 40, logoH + 28, 18);
            ctx.fill();
        }
        ctx.drawImage(logo, pad, footerY, logoW, logoH);
    }
    ctx.font = `600 28px "Inter Variable", Inter, Arial, sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'right';
    ctx.fillStyle = dark ? 'rgba(255,255,255,0.8)' : 'rgba(15,31,51,0.6)';
    // Promociona el sitio en cada imagen.
    ctx.fillText(siteHost || 'Soluciones químicas', W - pad, footerY + logoH / 2);
    ctx.textAlign = 'left';
}
