import { Component, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { MatDialog } from '@angular/material/dialog';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import { RedabiDescargarCartasSvDialogComponent } from '../Modales/redabi-descargar-cartas-sv-dialog/redabi-descargar-cartas-sv-dialog.component';

export interface DocumentoFormato {
  anexo: string;
  kind: 'Word' | 'Excel';
  file: string;
  title: string;
  path: string;
}

@Component({
  selector: 'app-descarga-formatos',
  templateUrl: './descarga-formatos.component.html',
  styleUrls: ['./descarga-formatos.component.css'],
  standalone: false
})
export class DescargaFormatosComponent implements OnInit {

  filtroTexto: string = '';
  filtroTipo: string = 'todos'; // 'todos' | 'Word' | 'Excel'
  descargandoZip: boolean = false;
  esTecnico: boolean = false;

  documentos: DocumentoFormato[] = [
    {
      anexo: 'ANEXO II',
      kind: 'Word',
      file: '02.-ANEXO II.-EMR-MO-F01-CDC_CÉDULA DE CONTROL DOCUMENTAL.docx',
      title: 'Cédula de Control Documental',
      path: 'assets/formatos/02.-ANEXO II.-EMR-MO-F01-CDC_CÉDULA DE CONTROL DOCUMENTAL.docx'
    },
    {
      anexo: 'FORMATO',
      kind: 'Excel',
      file: 'REGISTRO DE PRODUCTOR.xlsx',
      title: 'Registro de Productor',
      path: 'assets/formatos/REGISTRO DE PRODUCTOR.xlsx'
    },
    {
      anexo: 'ANEXO III',
      kind: 'Word',
      file: '03.-ANEXO III.-EMR-MO-F02-VTP_VALIDACIÓN TERRITORIAL DE PARCELA.docx',
      title: 'Validación Territorial de Parcela',
      path: 'assets/formatos/03.-ANEXO III.-EMR-MO-F02-VTP_VALIDACIÓN TERRITORIAL DE PARCELA.docx'
    },
    {
      anexo: 'ANEXO IV',
      kind: 'Excel',
      file: '04. ANEXO IV.-EMR-MO-F03-CRP_CONSTANCIA DE REGISTRO DE PRODUCTOR (1).xlsx',
      title: 'Constancia de Registro de Productor',
      path: 'assets/formatos/04. ANEXO IV.-EMR-MO-F03-CRP_CONSTANCIA DE REGISTRO DE PRODUCTOR (1).xlsx'
    },
    {
      anexo: 'ANEXO V',
      kind: 'Word',
      file: '05.-ANEXO V.-EMR-MO-F04-AICMC_ACTA DE INTEGRACIÓN DE LA COMUNIDAD MILPERA Y DEL COMITÉ COMUNITARIO.docx',
      title: 'Acta de Integración de la Comunidad Milpera y del Comité Comunitario',
      path: 'assets/formatos/05.-ANEXO V.-EMR-MO-F04-AICMC_ACTA DE INTEGRACIÓN DE LA COMUNIDAD MILPERA Y DEL COMITÉ COMUNITARIO.docx'
    },
    {
      anexo: 'ANEXO IX',
      kind: 'Word',
      file: '09.-ANEXO IX.-EMR-MO-F07-SDA_SOLICITUD DE SERVICIO DE DRONES AGRÍCOLAS.docx',
      title: 'Solicitud de Servicio de Drones Agrícolas',
      path: 'assets/formatos/09.-ANEXO IX.-EMR-MO-F07-SDA_SOLICITUD DE SERVICIO DE DRONES AGRÍCOLAS.docx'
    },
    {
      anexo: 'ANEXO X',
      kind: 'Word',
      file: '10.-ANEXO X.-FORMATO EMR-MO-F08-RTT_REPORTE MENSUAL DEL TÉCNICO TERRITORIAL.docx',
      title: 'Reporte Mensual del Técnico Territorial',
      path: 'assets/formatos/10.-ANEXO X.-FORMATO EMR-MO-F08-RTT_REPORTE MENSUAL DEL TÉCNICO TERRITORIAL.docx'
    },
    {
      anexo: 'ANEXO XVII',
      kind: 'Word',
      file: 'ANEXO XVII.docx',
      title: 'Anexo XVII',
      path: 'assets/formatos/ANEXO XVII.docx'
    },
    {
      anexo: 'ANEXO XVIII',
      kind: 'Word',
      file: 'ANEXO XVIII.docx',
      title: 'Anexo XVIII',
      path: 'assets/formatos/ANEXO XVIII.docx'
    },
    {
      anexo: 'SEMBRANDO VIDA',
      kind: 'Word',
      file: '1-FORMATO CÉDULA PRODUCTOR.docx',
      title: 'Cédula de notificación (productor)',
      path: 'assets/formatos/1-FORMATO CÉDULA PRODUCTOR.docx'
    },
    {
      anexo: 'SEMBRANDO VIDA',
      kind: 'Word',
      file: '1.-FORMATO RESOLUCION DE SUSPENSIÓN.docx',
      title: 'Resolución de suspensión',
      path: 'assets/formatos/1.-FORMATO RESOLUCION DE SUSPENSIÓN.docx'
    },
    {
      anexo: 'SEMBRANDO VIDA',
      kind: 'Word',
      file: '2-FORMATO CITATORIO PRODUCTOR.docx',
      title: 'Citatorio (productor)',
      path: 'assets/formatos/2-FORMATO CITATORIO PRODUCTOR.docx'
    },
    {
      anexo: 'SEMBRANDO VIDA',
      kind: 'Word',
      file: '3.-FORMATO INSTRUCTIVO PRODUCTOR.docx',
      title: 'Instructivo (productor)',
      path: 'assets/formatos/3.-FORMATO INSTRUCTIVO PRODUCTOR.docx'
    }
  ];

  constructor(
    private http: HttpClient,
    private dialog: MatDialog,
    private _utilidadService: UtilidadService
  ) { }

  ngOnInit(): void {
    const usuario = this._utilidadService.obtenerSesionUsuarioStorage();
    this.esTecnico = usuario ? Number(usuario.iCveRol) === 1 : false;
  }

  get documentosFiltrados(): DocumentoFormato[] {
    return this.documentos.filter(doc => {
      const matchTipo = this.filtroTipo === 'todos' || doc.kind === this.filtroTipo;
      const q = this.filtroTexto.trim().toLowerCase();
      const matchTexto = !q || 
        doc.title.toLowerCase().includes(q) || 
        doc.anexo.toLowerCase().includes(q) || 
        doc.file.toLowerCase().includes(q);
      return matchTipo && matchTexto;
    });
  }

  get totalWord(): number {
    return this.documentos.filter(d => d.kind === 'Word').length;
  }

  get totalExcel(): number {
    return this.documentos.filter(d => d.kind === 'Excel').length;
  }

  get coincideCartaSembrandoVida(): boolean {
    if (!this.esTecnico) return false;
    const matchTipo = this.filtroTipo === 'todos' || this.filtroTipo === 'Word';
    const q = this.filtroTexto.trim().toLowerCase();
    const matchTexto = !q ||
      'carta de no pertenencia a sembrando vida'.includes(q) ||
      'sembrando vida'.includes(q) ||
      'psv'.includes(q);
    return matchTipo && matchTexto;
  }

  descargar(doc: DocumentoFormato): void {
    const link = document.createElement('a');
    link.href = doc.path;
    link.download = doc.file;
    link.target = '_blank';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  abrirDialogoCartasSembrandoVida(): void {
    this.dialog.open(RedabiDescargarCartasSvDialogComponent, {
      width: '820px',
      maxWidth: '95vw',
      disableClose: false
    });
  }

  async descargarTodos(): Promise<void> {
    if (this.descargandoZip) return;
    this.descargandoZip = true;
    try {
      const zip = new JSZip();
      const peticiones = this.documentos.map(async (doc) => {
        try {
          const blob = await this.http.get(doc.path, { responseType: 'blob' }).toPromise();
          if (blob) {
            zip.file(doc.file, blob);
          }
        } catch (err) {
          console.warn(`No se pudo incluir en el ZIP el archivo: ${doc.file}`, err);
        }
      });

      await Promise.all(peticiones);
      const zipBlob = await zip.generateAsync({ type: 'blob' });
      saveAs(zipBlob, 'Formatos_Oficiales_REDMAIZ.zip');
      this._utilidadService.mostrarAlerta('Paquete de formatos empaquetado y descargado exitosamente', 'success');
    } catch (error) {
      console.error('Error al generar paquete ZIP', error);
      this._utilidadService.mostrarAlerta('Ocurrió un error al generar el paquete ZIP', 'error');
    } finally {
      this.descargandoZip = false;
    }
  }
}
