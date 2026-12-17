import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface ProyectoResponse {
  id: string;
  nombre: string;
  descripcion?: string;
}

export interface CrearProyectoRequest {
  nombre: string;
  descripcion?: string;
  responsable?: string;
  prioridad?: 'Alta' | 'Media' | 'Baja' | string;
  fechaInicio?: string;
  fechaCierreEstimada?: string;
}

export interface TareaResponse {
  id: string;
  proyectoId: string;
  titulo: string;
  descripcion?: string;
  estado: 'PENDIENTE' | 'EN_PROGRESO' | 'COMPLETADA' | string;
  orden?: number;
  asignadoA?: string | null;
  asignadoNombre?: string | null;
}

export interface CrearTareaRequest {
  proyectoId: string;
  titulo: string;
  descripcion?: string;
  estado?: 'PENDIENTE' | 'EN_PROGRESO' | 'COMPLETADA' | string;
  prioridad?: string;
  orden?: number;
  fechaEntrega?: string;
  asignadoA?: string;
}

export interface FacturaN8nRequest {
  accion: string;
  solicitanteEmail: string;
  solicitanteRol: string;
  payload: unknown;
}

@Injectable({
  providedIn: 'root'
})
export class PortalService {
  private http = inject(HttpClient);
  //private readonly baseUrl = 'http://localhost:8082/api';
    private readonly baseUrl = 'https://sistematareas-production.up.railway.app/api';
  solicitarToken(email: string): Observable<{ token?: string; mensaje?: string }> {
    return this.http.post<{ token?: string; mensaje?: string }>(`${this.baseUrl}/auth/solicitar-token`, {
      email
    });
  }

  validarToken(email: string, token: string): Observable<any> {
    return this.http.post<any>(`${this.baseUrl}/auth/validar-token`, { email, token });
  }

  listarProyectos(): Observable<ProyectoResponse[]> {
    return this.http.get<ProyectoResponse[]>(`${this.baseUrl}/proyectos`);
  }

  crearProyecto(body: CrearProyectoRequest): Observable<ProyectoResponse> {
    return this.http.post<ProyectoResponse>(`${this.baseUrl}/proyectos`, body);
  }

  listarTareas(proyectoId?: string): Observable<TareaResponse[]> {
    let params = new HttpParams();
    if (proyectoId) {
      params = params.set('proyectoId', proyectoId);
    }
    return this.http.get<TareaResponse[]>(`${this.baseUrl}/tareas`, { params });
  }

  crearTarea(body: CrearTareaRequest, creadoPor?: string): Observable<TareaResponse> {
    let params = new HttpParams();
    if (creadoPor) {
      params = params.set('creadoPor', creadoPor);
    }
    return this.http.post<TareaResponse>(`${this.baseUrl}/tareas`, body, { params });
  }

  actualizarEstadoTarea(id: string, estado: string): Observable<TareaResponse> {
    return this.http.patch<TareaResponse>(`${this.baseUrl}/tareas/${id}/estado`, { estado });
  }

  eliminarTarea(id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/tareas/${id}`);
  }

  listarUsuarios(): Observable<any[]> {
    return this.http.get<any[]>(`${this.baseUrl}/usuarios`);
  }

  listarFacturas(): Observable<any[]> {
    return this.http.get<any[]>(`${this.baseUrl}/facturas`);
  }

  ejecutarFacturaN8n(body: FacturaN8nRequest | FormData): Observable<any> {
  if (body instanceof FormData) {
    return this.http.post<any>(`${this.baseUrl}/facturas/n8n/archivos`, body);
  }
  return this.http.post<any>(`${this.baseUrl}/facturas/n8n`, body);
}

enviarArchivosDirectoN8n(webhookUrl: string, formData: FormData): Observable<any> {
  console.log('[n8n] Enviando FormData por POST a:', webhookUrl);
  return this.http.post<any>(webhookUrl, formData);
}

  actualizarProyecto(id: string, body: CrearProyectoRequest): Observable<ProyectoResponse> {
    return this.http.put<ProyectoResponse>(`${this.baseUrl}/proyectos/${id}`, body);
  }

  eliminarProyecto(id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/proyectos/${id}`);
  }

 crearUsuario(body: {
    nombre: string;
    email: string;
    password?: string;
    rol?: string;
    permisos?: string;
  }): Observable<any> {
    return this.http.post<any>(`${this.baseUrl}/usuarios`, body);
  }

  actualizarUsuario(
    emailActual: string,
    body: {
      nombre: string;
      email: string;
      rol?: string;
      permisos?: string;
    }
  ): Observable<any> {
    return this.http.put<any>(`${this.baseUrl}/usuarios`, body, {
      params: { emailActual }
    });
  }

  eliminarUsuario(email: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/usuarios`, {
      params: { email }
    });
  }

actualizarTarea(
  id: string,
  payload: {
    titulo?: string;
    descripcion?: string;
    estado?: string;
    proyectoId?: string;
    responsable?: string;
    fechaEntrega?: string;
  }
) {
  return this.http.put<void>(`${this.baseUrl}/tareas/${id}`, payload);
}

}