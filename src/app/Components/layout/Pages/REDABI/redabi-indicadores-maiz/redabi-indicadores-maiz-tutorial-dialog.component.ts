import { Component, Inject, OnInit, OnDestroy, ElementRef, ViewChild, AfterViewChecked } from '@angular/core';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';

export interface TutorialFotoData {
  municipio: string;
  localidad: string;
  altitud: string;
  variedad: string;
}

interface PasoTutorial {
  titulo: string;
  texto: string;
  svg: SafeHtml;
}

@Component({
  selector: 'app-redabi-indicadores-maiz-tutorial-dialog',
  templateUrl: './redabi-indicadores-maiz-tutorial-dialog.component.html',
  styleUrls: ['./redabi-indicadores-maiz-tutorial-dialog.component.css'],
  standalone: false
})
export class RedabiIndicadoresMaizTutorialDialogComponent implements OnInit, OnDestroy, AfterViewChecked {
  @ViewChild('pasoContenedor') pasoContenedor?: ElementRef<HTMLDivElement>;

  pasos: PasoTutorial[] = [];
  pasoActual = 0;
  // Pasos ya vistos en esta sesión del navegador: al reabrir el tutorial no vuelven a esperar.
  private static pasosVistosSesion = new Set<number>();
  get pasosVistos(): Set<number> { return RedabiIndicadoresMaizTutorialDialogComponent.pasosVistosSesion; }
  esperando = false;
  completado = false;

  private timer: any = null;
  private necesitaAjustarTextoSvg = false;

  constructor(
    private dialogRef: MatDialogRef<RedabiIndicadoresMaizTutorialDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: TutorialFotoData,
    private sanitizer: DomSanitizer
  ) { }

  ngOnInit(): void {
    this.construirPasos();
    this.activarPaso(0);
  }

  ngAfterViewChecked(): void {
    if (this.necesitaAjustarTextoSvg && this.pasoContenedor) {
      this.necesitaAjustarTextoSvg = false;
      const textos = this.pasoContenedor.nativeElement.querySelectorAll('text[data-max]');
      textos.forEach((tx: any) => {
        const max = Number(tx.getAttribute('data-max'));
        if (max && typeof tx.getComputedTextLength === 'function' && tx.getComputedTextLength() > max) {
          tx.setAttribute('textLength', String(max));
        }
      });
    }
  }

  ngOnDestroy(): void {
    if (this.timer) clearTimeout(this.timer);
  }

  get paso(): PasoTutorial {
    return this.pasos[this.pasoActual];
  }

  get esUltimo(): boolean {
    return this.pasoActual === this.pasos.length - 1;
  }

  anterior(): void {
    if (this.pasoActual > 0) {
      this.activarPaso(this.pasoActual - 1);
    }
  }

  siguiente(): void {
    if (this.esperando) return;
    if (!this.esUltimo) {
      this.activarPaso(this.pasoActual + 1);
      return;
    }
    this.completado = true;
    this.dialogRef.close(true);
  }

  cerrar(): void {
    this.dialogRef.close(false);
  }

  private activarPaso(indice: number): void {
    this.pasoActual = indice;
    this.necesitaAjustarTextoSvg = true;
    if (this.timer) clearTimeout(this.timer);
    this.esperando = false;

    if (this.pasosVistos.has(indice)) {
      return;
    }

    setTimeout(() => {
      this.esperando = true;
      const p = indice;
      this.timer = setTimeout(() => {
        this.pasosVistos.add(p);
        this.esperando = false;
      }, 2500);
    }, 20);
  }

  private esc(t: string): string {
    return String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] || c));
  }

  private construirPasos(): void {
    const mz = (x: number, y: number, d = 0, c = '#f2d16b') =>
      `<g class="ent" style="animation-delay:${d}s"><path d="M${x} ${y - 46}c14 0 16 30 14 58c-2 22-8 34-14 34s-12-12-14-34c-2-28 0-58 14-58z" fill="${c}" stroke="#8a6d1f" stroke-width="1.5"/>${[0, 1, 2, 3, 4, 5].map(i => `<line x1="${x - 11}" x2="${x + 11}" y1="${y - 32 + i * 12}" y2="${y - 32 + i * 12}" stroke="#8a6d1f" stroke-opacity=".3"/>`).join('')}<line x1="${x}" x2="${x}" y1="${y - 42}" y2="${y + 40}" stroke="#8a6d1f" stroke-opacity=".3"/><path d="M${x} ${y + 48}c-12-4-19-18-17-38c5 12 10 22 17 38zM${x} ${y + 48}c12-4 19-18 17-38c-5 12-10 22-17 38z" fill="#9cbf5a" stroke="#5f7f2a"/></g>`;

    const cinco = (y: number, d = 0) => [80, 120, 160, 200, 240].map((x, i) => mz(x, y, d + i * 0.25)).join('');

    const marca = (x: number, y: number, ok: boolean) =>
      `<g class="ent" style="animation-delay:1s"><circle cx="${x}" cy="${y}" r="13" fill="${ok ? '#1e5b4f' : '#b3261e'}"/><path d="${ok ? `M${x - 6} ${y}l4 5 8-10` : `M${x - 5} ${y - 5}l10 10m0-10l-10 10`}" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round"/></g>`;

    const reglaSvg = (y: number, d = 0) =>
      `<g class="ent" style="animation-delay:${d}s"><rect x="40" y="${y}" width="240" height="16" rx="2" fill="#f7e7a6" stroke="#8a6d1f"/>${Array.from({ length: 31 }, (_, i) => `<line x1="${40 + i * 8}" x2="${40 + i * 8}" y1="${y}" y2="${y + (i % 10 ? 4 : 8)}" stroke="#5c4a12"/>`).join('')}${[0, 10, 20, 30].map(c => `<text x="${40 + c * 8}" y="${y + 14}" font-size="6" text-anchor="middle" fill="#5c4a12">${c}</text>`).join('')}<text x="290" y="${y + 12}" font-size="8" fill="#5c4a12">cm</text></g>`;

    const sol = (x: number, y: number) =>
      `<circle cx="${x}" cy="${y}" r="14" fill="#f4b400"/>${[0, 45, 90, 135, 180, 225, 270, 315].map(a => `<line x1="${x}" y1="${y - 19}" x2="${x}" y2="${y - 26}" stroke="#f4b400" stroke-width="3" stroke-linecap="round" transform="rotate(${a} ${x} ${y})"/>`).join('')}`;

    const nube = (x: number, y: number) =>
      `<g class="ent" style="animation-delay:.4s"><ellipse cx="${x}" cy="${y}" rx="26" ry="12" fill="#c9d3de"/><ellipse cx="${x - 14}" cy="${y - 6}" rx="14" ry="11" fill="#c9d3de"/><ellipse cx="${x + 10}" cy="${y - 9}" rx="15" ry="12" fill="#c9d3de"/></g>`;

    const etiquetaSvg = (x: number, y: number, w: number, fs: number) => {
      const filas: [string, string][] = [
        ['Municipio', this.data.municipio || '—'],
        ['Localidad', this.data.localidad || '—'],
        ['Altitud', (this.data.altitud || '—') + ' msnm'],
        ['Variedad', this.data.variedad || '—']
      ];
      return `<g class="ent" style="animation-delay:.3s"><rect x="${x}" y="${y}" width="${w}" height="${fs * 6.4}" rx="4" fill="#fff" stroke="#a57f2c" stroke-dasharray="3 2"/>${filas.map(([k, v], i) => `<text x="${x + 6}" y="${y + fs * 1.5 * (i + 1)}" font-size="${fs}" fill="#212121" lengthAdjust="spacingAndGlyphs" data-max="${w - 12}"><tspan font-weight="700">${k}:</tspan> ${this.esc(v)}</text>`).join('')}</g>`;
    };

    const corte = (x: number, y: number, r: number, n = 12, d = 0) =>
      `<circle cx="${x}" cy="${y}" r="${r}" fill="#e9d79a" stroke="#8a6d1f"/>${Array.from({ length: n }, (_, i) => `<g transform="translate(${x} ${y}) rotate(${i * 360 / n})"><rect class="ent" style="animation-delay:${d + i * 0.12}s" x="${-r * 0.2}" y="${-r * 0.95}" width="${r * 0.4}" height="${r * 0.5}" rx="${r * 0.12}" fill="#f2d16b" stroke="#8a6d1f"/></g>`).join('')}<circle cx="${x}" cy="${y}" r="${r * 0.4}" fill="#f3e6c4" stroke="#8a6d1f"/>`;

    const svg = (c: string) =>
      this.sanitizer.bypassSecurityTrustHtml(`<svg viewBox="0 0 320 180" role="img" aria-hidden="true">${c}</svg>`);

    this.pasos = [
      {
        titulo: '1. Al menos cinco mazorcas',
        texto: 'Fotografíe al menos cinco mazorcas representativas de la variedad nativa, acomodadas una junto a otra.',
        svg: svg(cinco(88) + '<text x="160" y="168" font-size="13" font-weight="700" text-anchor="middle" fill="#611323" class="ent" style="animation-delay:1.4s">1 · 2 · 3 · 4 · 5</text>')
      },
      {
        titulo: '2. Completas y sanas',
        texto: 'Mazorcas completamente desarrolladas, sin daños importantes por plagas, enfermedades o clima (sequía, granizo, viento).',
        svg: svg(mz(100, 92) + marca(130, 40, true) + `<g class="ent" style="animation-delay:.5s">${mz(220, 104, 0, '#d9c27a').replace('class="ent"', '')}<circle cx="214" cy="92" r="5" fill="#6b4b1f"/><circle cx="226" cy="112" r="6" fill="#6b4b1f"/><circle cx="218" cy="128" r="4" fill="#6b4b1f"/></g>` + marca(250, 40, false) + '<text x="100" y="168" font-size="11" text-anchor="middle" fill="#1e5b4f" font-weight="700">Sí</text><text x="220" y="168" font-size="11" text-anchor="middle" fill="#b3261e" font-weight="700">No: dañada o chica</text>')
      },
      {
        titulo: '3. Luz de día indirecta',
        texto: 'Tómela de día, a la sombra o con cielo nublado. Sin sol directo ni flash: queman el color y dejan sombras duras. Que salga nítida, sin moverse.',
        svg: svg(`<line x1="160" y1="10" x2="160" y2="170" stroke="#d8cfb8"/>${sol(40, 32)}<line x1="52" y1="44" x2="78" y2="70" stroke="#f4b400" stroke-width="2" class="late"/>${mz(80, 108)}<ellipse cx="98" cy="152" rx="22" ry="5" fill="#00000055"/>${marca(130, 40, false)}${sol(205, 32)}${nube(214, 38)}${mz(240, 108, .3)}${marca(290, 40, true)}<text x="80" y="174" font-size="10" text-anchor="middle" fill="#b3261e">Sol directo</text><text x="240" y="174" font-size="10" text-anchor="middle" fill="#1e5b4f">Sombra o nublado</text>`)
      },
      {
        titulo: '4. Escala de referencia',
        texto: 'Ponga una regla de 30 cm junto a las mazorcas, a la vista y dentro de la misma foto.',
        svg: svg(cinco(76) + reglaSvg(140, 1.4))
      },
      {
        titulo: '5. Media mazorca',
        texto: 'Parta una mazorca a la mitad y ponga una mitad con el corte hacia la cámara, para que se pueda contar el número de hileras.',
        svg: svg(mz(70, 92) + '<line x1="46" y1="92" x2="94" y2="92" stroke="#b3261e" stroke-width="2" stroke-dasharray="4 3" class="late"/><path d="M118 92h40m-8-6 8 6-8 6" stroke="#611323" stroke-width="2.5" fill="none" stroke-linecap="round"/>' + corte(222, 88, 56, 12, .4) + '<text x="222" y="170" font-size="12" font-weight="700" text-anchor="middle" fill="#611323" class="ent" style="animation-delay:2s">12 hileras</text>')
      },
      {
        titulo: '6. Fondo azul mate',
        texto: 'Si es posible, use una tela o cartulina azul mate (que no brille) como fondo. Ayuda a comparar el color del grano.',
        svg: svg('<rect x="20" y="12" width="280" height="156" rx="8" fill="#5b84bd" class="ent"/>' + cinco(88, .4))
      },
      {
        titulo: '7. Etiqueta con los datos',
        texto: 'Agregue una etiqueta escrita a mano con municipio, localidad, altitud y nombre local de la variedad. Con los datos de este instrumento quedaría así:',
        svg: svg(etiquetaSvg(30, 40, 260, 14))
      },
      {
        titulo: 'Así debe verse',
        texto: 'Antes de tomarla, revise que se vean las cinco mazorcas, la media mazorca, la regla y la etiqueta, sobre el fondo y con buena luz.',
        svg: svg('<rect x="10" y="6" width="300" height="168" rx="8" fill="#5b84bd"/>' + [70, 105, 140, 175, 210].map((x, i) => mz(x, 70, i * 0.15)).join('') + reglaSvg(140, .9) + etiquetaSvg(232, 26, 74, 6.5) + corte(268, 104, 20, 12, 1.2))
      }
    ];
  }
}
