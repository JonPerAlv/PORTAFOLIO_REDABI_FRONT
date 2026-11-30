import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators, FormArray } from '@angular/forms';
import { Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { UtilidadService } from 'src/app/Reutilizable/utilidad.service';
import { ProductorService } from 'src/app/Services/productor.service';
import { ComunidadesService } from 'src/app/Services/comunidades.service';
import { UnidadesService } from 'src/app/Services/unidades.service';
import { CatalogosService } from 'src/app/Services/catalogos.service';

@Component({
  selector: 'app-redabi-registro-productor',
  templateUrl: './redabi-registro-productor.component.html',
  styleUrls: ['./redabi-registro-productor.component.css'],
  standalone: false
})
export class RedabiRegistroProductorComponent implements OnInit {
  formIdentificacion: FormGroup;
  formDomicilio: FormGroup;
  formProgramas: FormGroup;
  
  listaComunidades: any[] = [];
  listaEntidades: any[] = [];
  listaMunicipios: any[] = [];
  listaPueblos: any[] = [];
  listaLenguas: any[] = [];
  listaParcelas: any[] = [];
  
  cargando = false;
  idUsuario = 0;
  generoCalculado = '';
  curpValida: boolean = false;

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private dialog: MatDialog,
    private _utilidadService: UtilidadService,
    private _productorService: ProductorService,
    private _comunidadesService: ComunidadesService,
    private _unidadesService: UnidadesService,
    private _catalogosService: CatalogosService
  ) {
    const usuario = this._utilidadService.obtenerSesionUsuarioStorage();
    this.idUsuario = usuario.iCveUsuario;

    this.formIdentificacion = this.fb.group({
      cCURP: ['', [Validators.required, Validators.minLength(18), Validators.maxLength(18)]],
      cNombre: ['', Validators.required],
      cPrimerApellido: ['', Validators.required],
      cSegundoApellido: [''],
      iCveSexo: [null],
      iCveComunidad: [null, Validators.required],
      dFechaIngreso: [null, Validators.required],
      bPuebloIndigena: [false],
      iCvePuebloIndigena: [null],
      bHablaLengua: [false],
      iCveLenguaIndigena: [null],
      bDatosVerificados: [false]
    });

    this.formDomicilio = this.fb.group({
      iCveEntidadFederativa: [null, Validators.required],
      iCveMunicipio: [null, Validators.required],
      cLocalidad: ['', Validators.required],
      cClaveGeo: [{ value: '', disabled: true }],
      cTelefonoMovil: ['', [Validators.required, Validators.pattern(/^\d{10}$/)]],
      cEmail: ['', [Validators.email]]
    });

    this.formProgramas = this.fb.group({
      bFertilizantes: [false],
      bProduccion: [false],
      bEstatal: [false],
      bCredito: [false],
      bSemilla: [false],
      bOtros: [false],
      cDescripcionOtro: ['']
    });
  }

  ngOnInit(): void {
    this.cargarComunidades();
    this.cargarEntidades();
    this.cargarPueblos();
    this.cargarLenguas();

    this.formIdentificacion.get('bPuebloIndigena')?.valueChanges.subscribe(val => {
      if (!val && this.formIdentificacion.get('bPuebloIndigena')?.dirty) {
        this.formIdentificacion.patchValue({ iCvePuebloIndigena: null });
      }
    });

    this.formIdentificacion.get('bHablaLengua')?.valueChanges.subscribe(val => {
      if (!val && this.formIdentificacion.get('bHablaLengua')?.dirty) {
        this.formIdentificacion.patchValue({ iCveLenguaIndigena: null });
      }
    });

    this.formProgramas.get('bOtros')?.valueChanges.subscribe(val => {
      if (!val) this.formProgramas.patchValue({ cDescripcionOtro: '' });
    });

    // Listeners para CURP
    this.formIdentificacion.get('cCURP')?.valueChanges.subscribe(val => {
      if (val && val.length === 18) {
        if (this._utilidadService.ValidarCURP(val)) {
          this.curpValida = true;
          this.calcularGenero(val);
        } else {
          this.curpValida = false;
          this.generoCalculado = '';
          this.formIdentificacion.patchValue({ iCveSexo: null }, { emitEvent: false });
          this._utilidadService.mostrarAlerta('La CURP no es válida', 'warning');
        }
      } else {
        this.curpValida = false;
        this.generoCalculado = '';
        this.formIdentificacion.patchValue({ iCveSexo: null }, { emitEvent: false });
      }
    });

    // Listeners para domicilio encadenado
    this.formDomicilio.get('iCveEntidadFederativa')?.valueChanges.subscribe(val => {
      this.listaMunicipios = [];
      this.formDomicilio.patchValue({ iCveMunicipio: null, cClaveGeo: '' });
      if (val) {
        this.cargarMunicipios(val);
      }
    });

    this.formDomicilio.valueChanges.subscribe(() => {
      this.actualizarClaveGeo();
    });
  }

  cargarComunidades() {
    this._comunidadesService.lista().subscribe(res => {
      if (res.status) this.listaComunidades = res.value;
    });
  }

  cargarEntidades() {
    this._unidadesService.Leer_CatEntidadFederativa().subscribe(res => {
      if (res.status) this.listaEntidades = res.value;
    });
  }

  cargarMunicipios(estadoId: number) {
    this._unidadesService.Leer_CatMunicipios(estadoId).subscribe(res => {
      if (res.status) this.listaMunicipios = res.value;
    });
  }

  cargarPueblos() {
    this._catalogosService.Leer_Lista_REDABI_CatGrupoIndigena().subscribe(res => {
      if (res.status) this.listaPueblos = res.value;
    });
  }

  cargarLenguas() {
    this._catalogosService.Leer_Lista_REDABI_CatLenguaIndigena().subscribe(res => {
      if (res.status) this.listaLenguas = res.value;
    });
  }

  calcularGenero(curp: string) {
    const char = curp.substring(10, 11).toUpperCase();
    if (char === 'H') {
      this.generoCalculado = 'Hombre';
      this.formIdentificacion.patchValue({ iCveSexo: 1 });
    } else if (char === 'M') {
      this.generoCalculado = 'Mujer';
      this.formIdentificacion.patchValue({ iCveSexo: 2 });
    } else {
      this.generoCalculado = '';
      this.formIdentificacion.patchValue({ iCveSexo: null });
    }
  }

  actualizarClaveGeo() {
    const est = this.formDomicilio.value.iCveEntidadFederativa || '';
    const mun = this.formDomicilio.value.iCveMunicipio || '';
    const loc = this.formDomicilio.value.cLocalidad || '';
    
    const pad = (val: any, len: number) => {
      const s = String(val);
      return s.length >= len ? s.substring(0, len) : s.padStart(len, '0');
    };

    if (est && mun) {
      const geo = pad(est, 2) + pad(mun, 3) + pad(loc, 4);
      this.formDomicilio.get('cClaveGeo')?.setValue(geo, { emitEvent: false });
    }
  }

  agregarParcela(parcela: any) {
    this.listaParcelas.push(parcela);
  }

  eliminarParcela(index: number) {
    this.listaParcelas.splice(index, 1);
  }

  obtenerResumenCultivo() {
    let supTotal = 0;
    let sistemas: string[] = [];
    this.listaParcelas.forEach(p => {
      supTotal += Number(p.dSuperficie);
      sistemas.push(p.iCveSistemaCultivo === 1 ? 'Sistema Milpa' : p.iCveSistemaCultivo === 2 ? 'Monocultivo' : 'Policultivo');
    });

    const frequency: any = {};
    let maxFreq = 0;
    let predom = 'No Definido';
    sistemas.forEach(s => {
      frequency[s] = (frequency[s] || 0) + 1;
      if (frequency[s] > maxFreq) {
        maxFreq = frequency[s];
        predom = s;
      }
    });

    return {
      superficieTotal: supTotal,
      sistemaPredominante: predom
    };
  }

  guardarProductor() {
    if (this.formIdentificacion.invalid || this.formDomicilio.invalid) {
      this._utilidadService.mostrarAlerta("Por favor completa los campos requeridos en el formulario", "Advertencia");
      return;
    }

    if (!this.curpValida) {
      this._utilidadService.mostrarAlerta('La CURP no es válida', 'error');
      return;
    }

    // Validar si la comunidad seleccionada está marcada como COMPLETA (Bloqueada para nuevos productores)
    const idCom = this.formIdentificacion.value.iCveComunidad;
    const comSel = this.listaComunidades.find(c => c.iCveComunidad === idCom);
    if (comSel && (comSel.bComunidadCompleta === true || comSel.bComunidadCompleta === 1)) {
      this._utilidadService.mostrarAlerta('Esta comunidad ha sido declarada como COMPLETA. No se permite registrar nuevos productores en esta comunidad.', 'warning');
      return;
    }

    this.cargando = true;
    const modeloProductor = {
      iCveProductor: 0,
      iCveComunidad: this.formIdentificacion.value.iCveComunidad,
      cCURP: this.formIdentificacion.value.cCURP.toUpperCase(),
      cNombre: this.formIdentificacion.value.cNombre.toUpperCase(),
      cPrimerApellido: this.formIdentificacion.value.cPrimerApellido.toUpperCase(),
      cSegundoApellido: this.formIdentificacion.value.cSegundoApellido ? this.formIdentificacion.value.cSegundoApellido.toUpperCase() : '',
      iCveSexo: this.formIdentificacion.value.iCveSexo,
      dFechaIngreso: this.formIdentificacion.value.dFechaIngreso,
      bDatosVerificados: this.formIdentificacion.value.bDatosVerificados,
      bPuebloIndigena: (this.formIdentificacion.value.iCvePuebloIndigena && this.formIdentificacion.value.iCvePuebloIndigena > 0) ? true : this.formIdentificacion.value.bPuebloIndigena,
      iCvePuebloIndigena: this.formIdentificacion.value.iCvePuebloIndigena || null,
      bHablaLengua: (this.formIdentificacion.value.iCveLenguaIndigena && this.formIdentificacion.value.iCveLenguaIndigena > 0) ? true : this.formIdentificacion.value.bHablaLengua,
      iCveLenguaIndigena: this.formIdentificacion.value.iCveLenguaIndigena || null,
      
      iCveEntidadFederativa: this.formDomicilio.value.iCveEntidadFederativa,
      iCveMunicipio: this.formDomicilio.value.iCveMunicipio,
      cLocalidad: this.formDomicilio.value.cLocalidad,
      cClaveGeo: this.formDomicilio.getRawValue().cClaveGeo,
      cTelefonoMovil: this.formDomicilio.value.cTelefonoMovil,
      cEmail: this.formDomicilio.value.cEmail,
      
      bActivo: true,
      iCveUsuarioRegistro: this.idUsuario,
      
      // Adjuntar parcelas en el modelo si es necesario (el backend puede procesarlo o guardarlo en transacciones secundarias)
      listaParcelas: this.listaParcelas
    };

    this._productorService.crear(modeloProductor).subscribe({
      next: (res) => {
        if (res.status) {
          this._utilidadService.mostrarAlerta("Productor guardado", "Éxito");
          this.router.navigate(['/pages/REDABI_ListaComunidades']);
        } else {
          this._utilidadService.mostrarAlerta(res.msg, "Error");
        }
      },
      error: (e) => {
        this._utilidadService.mostrarAlerta(e.error?.msg || "Error al realizar el registro", "Error");
      },
      complete: () => this.cargando = false
    });
  }
}
