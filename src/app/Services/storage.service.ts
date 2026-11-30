import { Injectable } from '@angular/core';

@Injectable({
  providedIn: 'root',
})
export class StorageService {
  private storage: any;

  constructor() {
    // Aquí decides si usar sessionStorage o localStorage
    this.storage = sessionStorage; // Si quieres cambiar a localStorage, solo cambia esto
  }

  public retrieve(key: string): any {
    try {
      const item = this.storage.getItem(key);

      if (item && item !== 'undefined') {
        return JSON.parse(item); // Si el valor es un JSON válido
      }

      return null; // Si no existe el ítem o es 'undefined'
    } catch (e) {
      console.error('Error al recuperar el item desde Storage:', e);
      return null; // Si hay error al parsear el JSON
    }
  }

  public store(key: string, value: any) {
    try {
      // Solo guardamos el valor si es algo que puede ser convertido a JSON
      this.storage.setItem(key, JSON.stringify(value));
    } catch (e) {
      console.error('Error al almacenar el item en Storage:', e);
    }
  }
}
