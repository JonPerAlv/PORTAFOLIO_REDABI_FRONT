import { Observable } from 'rxjs';

export function fetchData<T>(
  service: any,  // Puedes utilizar un tipo más específico en lugar de 'any' si es posible.
  method: () => Observable<T>
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    method().subscribe({
      next: (data: T) => {
        resolve(data);
      },
      error: (error) => {
        reject(error);
      }
    });
  });
}

export function fetchDataParam<T>(
  service: any,  // Puedes utilizar un tipo más específico en lugar de 'any' si es posible.
  method: (...params: any[]) => Observable<T>,
  ...args: any[]
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    method(...args).subscribe({
      next: (data: T) => {
        resolve(data);
      },
      error: (error) => {
        reject(error);
      }
    });
  });
}