import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from 'src/environments/environment';
import { ResponseApi } from '../Interfaces/response-api';
import { 
  TecnicoCargaMasivaDTO, 
  ResultadoValidacionCargaMasivaDTO, 
  CargaMasivaRequestDTO, 
  ResultadoCargaMasivaDTO 
} from '../Interfaces/tecnico-carga-masiva-dto';

@Injectable({
  providedIn: 'root'
})
export class CargaMasivaService {
  private endpoint: string = environment.endpoint;
  private apiUrl: string = this.endpoint + "TecnicosCargaMasiva/";

  constructor(private http: HttpClient) { }

  /**
   * Validar registros de carga masiva
   */
  validarCargaMasiva(registros: TecnicoCargaMasivaDTO[]): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(
      `${this.apiUrl}ValidarCargaMasiva`, 
      registros
    );
  }

  /**
   * Procesar carga masiva de técnicos
   */
  procesarCargaMasiva(request: CargaMasivaRequestDTO): Observable<ResponseApi> {
    return this.http.post<ResponseApi>(
      `${this.apiUrl}ProcesarCargaMasiva`, 
      request
    );
  }
}
