import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class ConfigService {
  private configData: any;

  constructor(private http: HttpClient) {}

  async loadConfig(): Promise<void> {
    try {
      // Cargamos el JSON de assets de forma asíncrona
      const data = await firstValueFrom(this.http.get('./assets/config.json'));
      this.configData = data;
      if (!this.configData || !this.configData.endpoint) {
        throw new Error('El archivo config.json no contiene la propiedad requerida "endpoint"');
      }
      // Asignar al objeto global window para que environment.ts pueda leerlo dinámicamente
      (window as any)._appConfigEndpoint = this.configData.endpoint;
      (window as any)._appConfigAnalyticsId = this.configData.googleAnalyticsId;
    } catch (error) {
      console.error('Error crítico: No se pudo cargar la configuración desde assets/config.json', error);
      throw error; // Propaga el error para evitar que la aplicación arranque sin configuración válida
    }
  }

  get endpoint(): string {
    if (!this.configData || !this.configData.endpoint) {
      throw new Error('Configuración no cargada o incompleta: falta la propiedad "endpoint"');
    }
    return this.configData.endpoint;
  }

  get googleAnalyticsId(): string {
    return this.configData?.googleAnalyticsId || '';
  }
}
