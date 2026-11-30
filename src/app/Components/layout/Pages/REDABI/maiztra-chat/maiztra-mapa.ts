// Mapa estático de la ficha de gira: teselas de OpenStreetMap, el radio y las comunidades,
// dibujados en un canvas y devueltos como imagen. Una imagen sale igual en pantalla, en el
// PDF y al imprimir; un mapa de Leaflet vivo no se deja capturar sin pelear con sus capas.

export interface PuntoMapa {
  dLatitud: number;
  dLongitud: number;
}

const TESELA = 256;
const METROS_POR_PIXEL_Z0 = 156543.03392;
const VINO = '#611323';
const DORADO = '#a57f2c';
const ESCALAS_KM = [0.5, 1, 2, 5, 10, 20, 50];

/**
 * Dibuja el mapa a `ancho` × `alto` píxeles CSS y devuelve un PNG en data URL. El canvas va
 * a 1.5× para que aguante la impresión sin achicar demasiado los letreros de las teselas.
 * Si las teselas no cargan (sin red), queda el fondo liso con el radio y los puntos.
 */
export async function dibujarMapaFicha(centro: PuntoMapa, puntos: PuntoMapa[], radioKm: number,
                                       ancho: number, alto: number): Promise<string> {
  const f = 1.5;
  const w = Math.round(ancho * f);
  const h = Math.round(alto * f);
  const rad = Math.PI / 180;

  // El zoom más cercano en que el círculo completo cabe con un margen del 10 %.
  const mppZ0 = METROS_POR_PIXEL_Z0 * Math.cos(centro.dLatitud * rad);
  const z = Math.max(3, Math.min(16, Math.floor(Math.log2(mppZ0 * Math.min(w, h) * 0.9 / (2000 * radioKm)))));
  const mundo = TESELA * 2 ** z;
  const x = (lon: number) => (lon + 180) / 360 * mundo;
  const y = (lat: number) => {
    const s = Math.sin(lat * rad);
    return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * mundo;
  };
  const x0 = x(centro.dLongitud) - w / 2;
  const y0 = y(centro.dLatitud) - h / 2;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#f2efe9';
  ctx.fillRect(0, 0, w, h);

  const cargas: Promise<void>[] = [];
  for (let tx = Math.floor(x0 / TESELA); tx * TESELA < x0 + w; tx++) {
    for (let ty = Math.floor(y0 / TESELA); ty * TESELA < y0 + h; ty++) {
      cargas.push(cargarImagen(`https://tile.openstreetmap.org/${z}/${tx}/${ty}.png`)
        .then(img => ctx.drawImage(img, tx * TESELA - x0, ty * TESELA - y0))
        .catch(() => undefined));
    }
  }
  await Promise.all(cargas);

  // Radio
  const radioPx = radioKm * 1000 / (mppZ0 / 2 ** z);
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, radioPx, 0, 2 * Math.PI);
  ctx.fillStyle = 'rgba(97, 19, 35, 0.07)';
  ctx.fill();
  ctx.setLineDash([8 * f, 5 * f]);
  ctx.lineWidth = 2 * f;
  ctx.strokeStyle = VINO;
  ctx.stroke();
  ctx.setLineDash([]);

  for (const p of puntos) {
    punto(ctx, x(p.dLongitud) - x0, y(p.dLatitud) - y0, 4.5 * f, DORADO, 1.5 * f);
  }
  punto(ctx, w / 2, h / 2, 7 * f, VINO, 2.5 * f);

  leyenda(ctx, f, radioKm);
  escala(ctx, f, mppZ0 / 2 ** z, w, h);
  atribucion(ctx, f, w, h);

  return canvas.toDataURL('image/png');
}

function cargarImagen(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';   // sin esto el canvas queda "manchado" y no exporta
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
}

function punto(ctx: CanvasRenderingContext2D, px: number, py: number, r: number, color: string, borde: number): void {
  ctx.beginPath();
  ctx.arc(px, py, r, 0, 2 * Math.PI);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = borde;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();
}

function caja(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.fillRect(x, y, w, h);
}

function leyenda(ctx: CanvasRenderingContext2D, f: number, radioKm: number): void {
  const filas = ['Localidad de referencia', 'Comunidad milpera', `Radio de ${radioKm} km`];
  ctx.font = `600 ${11 * f}px 'Noto Sans', sans-serif`;
  const ancho = Math.max(...filas.map(t => ctx.measureText(t).width)) + 34 * f;
  const m = 8 * f;
  caja(ctx, m, m, ancho, filas.length * 18 * f + 8 * f);
  filas.forEach((t, i) => {
    const cy = m + 4 * f + 18 * f * i + 9 * f;
    const cx = m + 13 * f;
    if (i === 0) punto(ctx, cx, cy, 5.5 * f, VINO, 2 * f);
    if (i === 1) punto(ctx, cx, cy, 4.5 * f, DORADO, 1.5 * f);
    if (i === 2) {
      ctx.setLineDash([5 * f, 3 * f]);
      ctx.lineWidth = 2 * f;
      ctx.strokeStyle = VINO;
      ctx.beginPath();
      ctx.moveTo(cx - 8 * f, cy);
      ctx.lineTo(cx + 8 * f, cy);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.fillStyle = '#212121';
    ctx.textBaseline = 'middle';
    ctx.fillText(t, m + 26 * f, cy);
  });
}

function escala(ctx: CanvasRenderingContext2D, f: number, mpp: number, w: number, h: number): void {
  const km = [...ESCALAS_KM].reverse().find(k => k * 1000 / mpp <= w / 4) ?? ESCALAS_KM[0];
  const largo = km * 1000 / mpp;
  const x = 10 * f;
  const y = h - 12 * f;
  caja(ctx, x - 4 * f, y - 18 * f, largo + 8 * f, 26 * f);
  ctx.strokeStyle = '#212121';
  ctx.lineWidth = 2 * f;
  ctx.beginPath();
  ctx.moveTo(x, y - 5 * f);
  ctx.lineTo(x, y);
  ctx.lineTo(x + largo, y);
  ctx.lineTo(x + largo, y - 5 * f);
  ctx.stroke();
  ctx.fillStyle = '#212121';
  ctx.font = `600 ${10 * f}px 'Noto Sans', sans-serif`;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(`${km} km`, x + 3 * f, y - 6 * f);
}

// La licencia de las teselas de OpenStreetMap exige el crédito visible.
function atribucion(ctx: CanvasRenderingContext2D, f: number, w: number, h: number): void {
  const t = '© OpenStreetMap';
  ctx.font = `${9 * f}px 'Noto Sans', sans-serif`;
  const ancho = ctx.measureText(t).width + 8 * f;
  caja(ctx, w - ancho, h - 14 * f, ancho, 14 * f);
  ctx.fillStyle = '#3d3a35';
  ctx.textBaseline = 'middle';
  ctx.fillText(t, w - ancho + 4 * f, h - 7 * f);
}
