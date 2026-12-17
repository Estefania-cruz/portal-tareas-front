import { Component, OnInit, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { PortalService, ProyectoResponse, TareaResponse } from '../services/portal.service';
import { DatePickerComponent } from './date-picker.component';

interface SessionUser {
  id: string;
  nombre: string;
  email: string;
  rol: string;
  rolLabel: string;
  iniciales: string;
}

interface TaskItem {
  id: string;
  title: string;
  description: string;
  projectId: string;
  projectName: string;
  priority: 'Alta' | 'Media' | 'Baja';
  assignee: string;
  dueDate: string;
  status: 'Por hacer' | 'En progreso' | 'Completado';
  comments: { author: string; text: string; time: string }[];
}

interface CfdiItem {
  id: number | string;
  uuid: string;
  client: string;
  rfc: string;
  region: string;
  subtotal: number;
  iva: number;
  total: number;
  status: string;
}

interface DirectorioUsuarioItem {
  nombre: string;
  email: string;
  rol: string;
  permisos: string;
}

interface EvaluacionItem {
  id: string;
  nombre: string;
  subtitulo: string;
  totalTareas: number;
  completadas: number;
  pendientes: number;
  avancePorcentaje: number;
  calificacion: string;
  observacion: string;
}

export interface OmitidoIvaCero {
  mbrfacturakey: string;
  mbrfacturaruta: string;
  iva: string;
}

export interface ResultadoN8n {
  nombreArchivo: string;
  carpetaPrincipal: string;
  totalRegistrosExcel: number;
  totalOmitidosIvaCero: number;
  totalRegistrosProcesados: number;
  totalPdfsAgregados: number;
  totalXmlsAgregados: number;
  totalArchivosEnZip: number;
  omitidosIvaCero?: OmitidoIvaCero[];
  zipBase64?: string;
  zipMimeType?: string;
}

export interface ZipDescargable {
  nombreArchivo: string;
  carpetaPrincipal: string;
  totalArchivosEnZip: number;
  totalRegistrosProcesados: number;
  fechaEjecucion: string;
  zipBase64: string;
  zipMimeType: string;
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, DatePickerComponent],
  template: `
    <div class="app-shell">
      <aside class="sidebar">
        <div>
          <div class="sidebar-brand">
            <span class="brand-logo">EFECTIVALE</span>
          </div>

          <nav class="sidebar-nav">
            <button
              type="button"
              class="nav-item"
              [class.active]="moduloActivo() === 'overview'"
              (click)="cambiarModulo('overview')"
            >
              <span>Dashboard</span>
              <span class="pill-count">{{ tareas().length }}</span>
            </button>

            <button
              type="button"
              class="nav-item"
              [class.active]="moduloActivo() === 'evaluation'"
              (click)="cambiarModulo('evaluation')"
            >
              <span>Evaluación</span>
              <span class="pill-count">{{ promedioAvance() }}%</span>
            </button>

            <button
              type="button"
              class="nav-item"
              [class.active]="moduloActivo() === 'billing'"
              (click)="cambiarModulo('billing')"
            >
              <span>Facturación</span>
              @if (!esSuperAdmin()) {
                <span class="lock-tag">🔒</span>
              }
            </button>

            <button
              type="button"
              class="nav-item"
              [class.active]="moduloActivo() === 'tasks'"
              (click)="cambiarModulo('tasks')"
            >
              <span>Portal de Tareas</span>
              <span class="pill-count">{{ tareasPendientesCount() }}</span>
            </button>

            <button
              type="button"
              class="nav-item"
              [class.active]="moduloActivo() === 'access'"
              (click)="cambiarModulo('access')"
            >
              <span>Usuarios y Roles</span>
              @if (!esSuperAdmin()) {
                <span class="lock-tag">🔒</span>
              }
            </button>
          </nav>

          @if (usuario()) {
            <div class="session-card">
              <p class="session-label">Sesión por correo</p>
              <p class="session-email">{{ usuario()!.email }}</p>
              <p class="session-policy">
                {{ esSuperAdmin() ? 'Acceso total: Facturación, Tareas y Usuarios' : 'Acceso restringido: Solo Portal de Tareas' }}
              </p>
            </div>
          }
        </div>

        @if (usuario()) {
          <div class="sidebar-footer">
            <div class="user-row">
              <div class="avatar">{{ usuario()!.iniciales }}</div>
              <div class="user-meta">
                <p class="user-name">{{ usuario()!.nombre }}</p>
                <p class="user-role">{{ usuario()!.rolLabel }}</p>
              </div>
              <button type="button" class="logout-btn" title="Cerrar sesión" (click)="cerrarSesion()">Salir</button>
            </div>
          </div>
        }
      </aside>

      <div class="main-area">
        <header class="topbar">
          <div class="topbar-left">
            <strong>{{ tituloModulo() }}</strong>
            <span>·</span>
            <span>BD en tiempo real (puerto 8082)</span>
          </div>
          @if (usuario()) {
            <span class="role-badge" [class.admin]="esSuperAdmin()">
              {{ usuario()!.rolLabel }} · {{ usuario()!.email }}
            </span>
          }
        </header>

        @if (toastMsg()) {
          <div class="toast-banner fade-in">{{ toastMsg() }}</div>
        }

        <main class="workspace">
          @if (accesoRestringido()) {
            <section class="restricted-card fade-in">
              <div class="restricted-icon">🔒</div>
              <h2>Acceso restringido a Usuario Normal</h2>
              <p>
                Ingresaste con <strong>{{ usuario()?.email }}</strong>, por lo que tu rol asignado es
                <strong>Usuario Normal</strong> y solo tiene acceso al Portal de Tareas. Para acceder a Facturación o
                Usuarios, inicia sesión con <strong class="text-crimson">amin&#64;correo.com</strong> o un perfil
                <strong>Super Admin</strong>.
              </p>
              <div class="restricted-actions">
                <button type="button" class="btn-crimson" (click)="cambiarModulo('tasks')">Ir al Portal de Tareas</button>
                <button type="button" class="btn-light" (click)="cerrarSesion()">Cambiar cuenta de correo</button>
              </div>
            </section>
          }

          @if (moduloActivo() === 'overview') {
            <section class="module-stack fade-in">
              <div class="module-header">
                <div>
                  <h1>Dashboard ejecutivo</h1>
                  <p>Resumen de tareas, estatus operativos y métricas en tiempo real desde PostgreSQL</p>
                </div>
                <div class="header-actions">
                  <button type="button" class="btn-light" (click)="sincronizarConBackend()">Actualizar datos</button>
                  <button type="button" class="btn-crimson" (click)="cambiarModulo('tasks')">Ir al tablero de tareas</button>
                </div>
              </div>

              <div class="kpi-grid-5">
                <div class="kpi-card">
                  <span class="kpi-title">Total de tareas</span>
                  <p class="kpi-value">{{ tareas().length }}</p>
                  <span class="kpi-sub">Registradas en BD</span>
                </div>
                <div class="kpi-card">
                  <span class="kpi-title">Por hacer / En espera</span>
                  <p class="kpi-value text-amber">{{ countPorHacer() }}</p>
                  <span class="kpi-sub">Pendientes de iniciar</span>
                </div>
                <div class="kpi-card">
                  <span class="kpi-title">En progreso</span>
                  <p class="kpi-value text-blue">{{ countEnProgreso() }}</p>
                  <span class="kpi-sub">Actualmente en ejecución</span>
                </div>
                <div class="kpi-card">
                  <span class="kpi-title">Completadas</span>
                  <p class="kpi-value text-green">{{ countCompletadas() }}</p>
                  <span class="kpi-sub">Finalizadas con éxito</span>
                </div>
                <div class="kpi-card">
                  <span class="kpi-title">Proyectos activos</span>
                  <p class="kpi-value text-crimson">{{ proyectosBackend().length }}</p>
                  <span class="kpi-sub">Tableros sincronizados</span>
                </div>
              </div>

              <div class="charts-grid">
                <div class="card-box chart-card">
                  <div class="chart-head">
                    <div>
                      <h3>Tareas por estatus</h3>
                      <p>Distribución entre Por hacer (en espera), En progreso y Completado</p>
                    </div>
                    <span class="pill-count">{{ tareas().length }} total</span>
                  </div>

                  <svg viewBox="0 0 420 220" class="chart-svg" role="img" aria-label="Gráfica de tareas por estatus">
                    <line x1="48" y1="175" x2="395" y2="175" stroke="#E2E8F0" stroke-width="1.5" />
                    <line x1="48" y1="30" x2="48" y2="175" stroke="#E2E8F0" stroke-width="1.5" />

                    @for (bar of graficaEstatus(); track bar.label; let i = $index) {
                      <g>
                        <rect
                          [attr.x]="78 + i * 105"
                          [attr.y]="175 - bar.alturaPx"
                          width="56"
                          [attr.height]="bar.alturaPx"
                          rx="8"
                          [attr.fill]="bar.color"
                        />
                        <text
                          [attr.x]="106 + i * 105"
                          [attr.y]="168 - bar.alturaPx"
                          text-anchor="middle"
                          font-size="12"
                          font-weight="700"
                          fill="#0F172A"
                        >
                          {{ bar.valor }}
                        </text>
                        <text
                          [attr.x]="106 + i * 105"
                          y="196"
                          text-anchor="middle"
                          font-size="11"
                          font-weight="600"
                          fill="#475569"
                        >
                          {{ bar.label }}
                        </text>
                      </g>
                    }
                  </svg>
                </div>

                <div class="card-box chart-card">
                  <div class="chart-head">
                    <div>
                      <h3>Tareas por proyecto</h3>
                      <p>Carga de trabajo asignada a cada proyecto en base de datos</p>
                    </div>
                    <span class="pill-count">{{ graficaProyectos().length }} proyectos</span>
                  </div>

                  @if (graficaProyectos().length === 0) {
                    <div class="empty-state">No hay proyectos con tareas para graficar.</div>
                  } @else {
                    <div class="bars-list">
                      @for (item of graficaProyectos(); track item.nombre) {
                        <div class="bar-row">
                          <div class="bar-label-line">
                            <strong>{{ item.nombre }}</strong>
                            <span class="mono">{{ item.cantidad }} tareas ({{ item.porcentaje }}%)</span>
                          </div>
                          <div class="bar-track">
                            <div class="bar-fill" [style.width.%]="item.porcentaje"></div>
                          </div>
                        </div>
                      }
                    </div>
                  }
                </div>
              </div>
            </section>
          }

          @if (moduloActivo() === 'evaluation') {
            <section class="module-stack fade-in">
              <div class="module-header">
                <div>
                  <h1>Evaluación de avance y desempeño</h1>
                  <p>Seguimiento de cumplimiento por proyecto con calificación y observaciones</p>
                </div>
                <div class="header-actions">
                  <button type="button" class="btn-light" (click)="sincronizarConBackend()">Recalcular</button>
                </div>
              </div>

              <div class="kpi-grid">
                <div class="kpi-card">
                  <span class="kpi-title">Promedio general de avance</span>
                  <p class="kpi-value text-crimson">{{ promedioAvance() }}%</p>
                  <span class="kpi-sub">Basado en tareas completadas</span>
                </div>
                <div class="kpi-card">
                  <span class="kpi-title">Proyectos evaluados</span>
                  <p class="kpi-value">{{ evaluaciones().length }}</p>
                  <span class="kpi-sub">Activos en PostgreSQL</span>
                </div>
                <div class="kpi-card">
                  <span class="kpi-title">Tareas en espera / pendientes</span>
                  <p class="kpi-value text-amber">{{ tareasPendientesCount() }}</p>
                  <span class="kpi-sub">Por hacer + En progreso</span>
                </div>
              </div>

              <div class="card-box table-box">
                @if (evaluaciones().length === 0) {
                  <div class="empty-state">No hay proyectos registrados para evaluar.</div>
                } @else {
                  <div class="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>Proyecto</th>
                          <th class="text-right">Total tareas</th>
                          <th class="text-right">Completadas</th>
                          <th class="text-right">En espera / Pendientes</th>
                          <th>Cumplimiento</th>
                          <th>Evaluación</th>
                          <th>Observación</th>
                        </tr>
                      </thead>
                      <tbody>
                        @for (ev of evaluaciones(); track ev.id) {
                          <tr>
                            <td>
                              <strong>{{ ev.nombre }}</strong>
                              <div class="sub-text">{{ ev.subtitulo }}</div>
                            </td>
                            <td class="text-right mono">{{ ev.totalTareas }}</td>
                            <td class="text-right mono text-green"><strong>{{ ev.completadas }}</strong></td>
                            <td class="text-right mono text-amber">{{ ev.pendientes }}</td>
                            <td style="min-width: 150px;">
                              <div class="bar-label-line">
                                <span class="mono"><strong>{{ ev.avancePorcentaje }}%</strong></span>
                              </div>
                              <div class="bar-track" style="margin-top: 0.3rem;">
                                <div class="bar-fill" [style.width.%]="ev.avancePorcentaje"></div>
                              </div>
                            </td>
                            <td>
                              <span class="status-pill" [class.ok]="ev.avancePorcentaje >= 70">
                                {{ ev.calificacion }}
                              </span>
                            </td>
                            <td>
                              <input
                                type="text"
                                class="eval-input"
                                [ngModel]="ev.observacion"
                                (ngModelChange)="actualizarObservacionEval(ev.id, $event)"
                                placeholder="Agregar nota de evaluación..."
                              />
                            </td>
                          </tr>
                        }
                      </tbody>
                    </table>
                  </div>
                }
              </div>
            </section>
          }

          @if (moduloActivo() === 'billing' && !accesoRestringido()) {
            <section class="module-stack fade-in">
              <div class="module-header">
                <div>
                  <h1>Resumen de facturación</h1>
                  <p>Operaciones y flujo de archivos sincronizado con n8n / Google Drive</p>
                </div>
                <div class="header-actions">
                  <button type="button" class="btn-light" (click)="cargarFacturasReales()">Actualizar</button>
                </div>
              </div>

              <div class="kpi-grid-5">
                <div class="kpi-card">
                  <span class="kpi-title">Registros en Excel</span>
                  <p class="kpi-value">{{ resultadoN8n.totalRegistrosExcel }}</p>
                  <span class="kpi-sub">Filas leídas del archivo</span>
                </div>
                <div class="kpi-card">
                  <span class="kpi-title">Omitidos IVA 0</span>
                  <p class="kpi-value text-amber">{{ resultadoN8n.totalOmitidosIvaCero }}</p>
                  <span class="kpi-sub">Excluidos por IVA 0</span>
                </div>
                <div class="kpi-card">
                  <span class="kpi-title">Registros procesados</span>
                  <p class="kpi-value text-green">{{ resultadoN8n.totalRegistrosProcesados }}</p>
                  <span class="kpi-sub">Válidos para empaquetar</span>
                </div>
                <div class="kpi-card">
                  <span class="kpi-title">PDFs / XMLs agregados</span>
                  <p class="kpi-value text-blue">{{ resultadoN8n.totalPdfsAgregados }} / {{ resultadoN8n.totalXmlsAgregados }}</p>
                  <span class="kpi-sub">Comprobantes incluidos</span>
                </div>
                <div class="kpi-card">
                  <span class="kpi-title">Total archivos en ZIP</span>
                  <p class="kpi-value text-crimson">{{ resultadoN8n.totalArchivosEnZip }}</p>
                  <span class="kpi-sub">{{ resultadoN8n.carpetaPrincipal || 'Sin ZIP generado aún' }}</span>
                </div>
              </div>

              <div class="card-box n8n-upload-card">
                <div class="n8n-upload-head">
                  <div>
                    <h3>Carga de Excel y ZIP para n8n</h3>
                    <p>1) Selecciona ambos archivos · 2) Ejecuta para actualizar en Drive y procesar el flujo</p>
                  </div>
                  <button
                    type="button"
                    class="btn-crimson"
                    [disabled]="!archivoExcel() || !archivoZip() || ejecutandoFlujoN8n()"
                    (click)="ejecutarFlujoArchivosN8n()"
                  >
                    {{ ejecutandoFlujoN8n() ? 'Ejecutando flujo...' : 'Ejecutar flujo' }}
                  </button>
                </div>

                <div class="n8n-drop-grid">
                  <label class="n8n-dropzone" [class.has-file]="!!archivoExcel()">
                    <div class="n8n-drop-top">
                      <span class="n8n-badge">Excel / CSV</span>
                      <span class="n8n-action-link">{{ archivoExcel() ? 'Cambiar archivo' : 'Elegir archivo' }}</span>
                    </div>
                    <strong class="n8n-file-name">
                      {{ archivoExcel() ? archivoExcel()!.name : 'Ningún archivo Excel o CSV seleccionado' }}
                    </strong>
                    <span class="n8n-file-hint">Formatos permitidos: .xlsx, .xls, .csv</span>
                    <input
                      type="file"
                      accept=".xlsx,.xls,.csv"
                      class="n8n-file-input"
                      (change)="onSeleccionarArchivo($event, 'excel')"
                    />
                  </label>

                  <label class="n8n-dropzone" [class.has-file]="!!archivoZip()">
                    <div class="n8n-drop-top">
                      <span class="n8n-badge">Paquete ZIP</span>
                      <span class="n8n-action-link">{{ archivoZip() ? 'Cambiar archivo' : 'Elegir archivo' }}</span>
                    </div>
                    <strong class="n8n-file-name">
                      {{ archivoZip() ? archivoZip()!.name : 'Ningún archivo ZIP seleccionado' }}
                    </strong>
                    <span class="n8n-file-hint">Formato permitido: .zip (XML / PDF)</span>
                    <input
                      type="file"
                      accept=".zip"
                      class="n8n-file-input"
                      (change)="onSeleccionarArchivo($event, 'zip')"
                    />
                  </label>
                </div>
              </div>

              @if (historialZips.length > 0) {
                <div class="card-box table-box">
                  <div class="table-header">
                    <div>
                      <h3>Paquetes ZIP generados para descarga</h3>
                      <p class="sub-text">Se conservan hasta que vuelvas a ejecutar el flujo</p>
                    </div>
                    <span class="pill-count">{{ historialZips.length }} ZIP</span>
                  </div>
                  <div class="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>Archivo ZIP</th>
                          <th class="text-right">Registros</th>
                          <th class="text-right">Archivos</th>
                          <th>Fecha ejecución</th>
                          <th class="text-right">Acción</th>
                        </tr>
                      </thead>
                      <tbody>
                        @for (z of historialZips; track z.nombreArchivo + z.fechaEjecucion) {
                          <tr>
                            <td><strong>{{ z.nombreArchivo }}</strong></td>
                            <td class="text-right mono">{{ z.totalRegistrosProcesados }}</td>
                            <td class="text-right mono">{{ z.totalArchivosEnZip }}</td>
                            <td class="mono">{{ z.fechaEjecucion }}</td>
                            <td class="text-right">
                              <button type="button" class="btn-crimson" (click)="descargarZip(z)">
                                Descargar ZIP
                              </button>
                            </td>
                          </tr>
                        }
                      </tbody>
                    </table>
                  </div>
                </div>
              }

              <div class="card-box table-box">
                <div class="table-header">
                  <div>
                    <h3>Registros omitidos por IVA 0</h3>
                    <p class="sub-text">Comprobantes excluidos del paquete ZIP por tener IVA en 0</p>
                  </div>
                  <span class="pill-count">{{ omitidosIvaCero.length }}</span>
                </div>
                <div class="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>mbrfacturakey</th>
                        <th>mbrfacturaruta</th>
                        <th class="text-right">IVA</th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (row of omitidosIvaCero; track row.mbrfacturakey + $index) {
                        <tr>
                          <td class="mono">{{ row.mbrfacturakey }}</td>
                          <td>{{ row.mbrfacturaruta }}</td>
                          <td class="text-right mono">{{ row.iva }}</td>
                        </tr>
                      } @empty {
                        <tr>
                          <td colspan="3" class="empty-state">
                            Sin registros omitidos por IVA 0. Ejecuta el flujo para cargar resultados.
                          </td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          }

          @if (moduloActivo() === 'tasks') {
            <section class="module-stack fade-in">
              <div class="module-header">
                <div>
                  <h1>Portal de tareas</h1>
                  <p>Proyectos, tareas y seguimiento guardados directamente en PostgreSQL</p>
                </div>
                <div class="header-actions">
                  <button type="button" class="btn-light" (click)="sincronizarConBackend()">Recargar BD</button>
                  <button type="button" class="btn-crimson" (click)="abrirModalNuevaTarea()">+ Nueva tarea</button>
                </div>
              </div>

              <div class="toolbar-card">
                <div class="project-pills">
                  <span class="toolbar-label">Proyecto:</span>
                  <button
                    type="button"
                    class="pill-btn"
                    [class.active]="proyectoFiltroId() === 'ALL'"
                    (click)="proyectoFiltroId.set('ALL')"
                  >
                    Todos
                  </button>
                  @for (p of proyectosBackend(); track p.id) {
                    <button
                      type="button"
                      class="pill-btn"
                      [class.active]="proyectoFiltroId() === p.id"
                      (click)="proyectoFiltroId.set(p.id)"
                    >
                      {{ p.nombre }}
                    </button>
                  }
                  <button type="button" class="pill-btn new-proj-btn" (click)="abrirModalProyecto()">
                    + Nuevo proyecto
                  </button>
                  @if (proyectoActivo(); as activo) {
                    <button
                      type="button"
                      class="pill-action-btn"
                      title="Editar proyecto"
                      (click)="abrirModalEditarProyecto(activo)"
                    >
                      ✎ Editar
                    </button>
                    <button
                      type="button"
                      class="pill-action-btn danger"
                      title="Eliminar proyecto"
                      (click)="eliminarProyectoSeleccionado(activo)"
                    >
                      🗑 Eliminar
                    </button>
                  }
                </div>

                <div class="view-controls">
                  <div class="segmented">
                    <button
                      type="button"
                      [class.active]="vistaTareas() === 'board'"
                      (click)="vistaTareas.set('board')"
                    >
                      Tablero
                    </button>
                    <button
                      type="button"
                      [class.active]="vistaTareas() === 'list'"
                      (click)="vistaTareas.set('list')"
                    >
                      Lista
                    </button>
                  </div>

                  <select [(ngModel)]="prioridadFiltro">
                    <option value="ALL">Prioridad: Todas</option>
                    <option value="Alta">Alta</option>
                    <option value="Media">Media</option>
                    <option value="Baja">Baja</option>
                  </select>
                </div>
              </div>

              @if (cargandoTareas()) {
                <div class="empty-state">Consultando base de datos PostgreSQL...</div>
              } @else if (vistaTareas() === 'board') {
                <div class="board-grid">
                  @for (col of ['Por hacer', 'En progreso', 'Completado']; track col) {
                    <div
                      class="board-col"
                      (dragover)="onDragOver($event)"
                      (drop)="onDrop($event, $any(col))"
                    >
                      <div class="col-head">
                        <span>{{ col }}</span>
                        <span class="pill-count">{{ tareasPorEstado(col).length }}</span>
                      </div>

                      <div class="cards-stack">
                        @for (t of tareasPorEstado(col); track t.id) {
                          <div
                            class="task-card"
                            draggable="true"
                            (dragstart)="onDragStart(t.id)"
                            (click)="abrirDetalleTarea(t)"
                          >
                            <div class="task-top">
                              <span class="proj-tag">{{ t.projectName }}</span>
                              <span class="prio-tag" [attr.data-prio]="t.priority">{{ t.priority }}</span>
                            </div>
                            <h4 [class.done]="t.status === 'Completado'">{{ t.title }}</h4>
                            @if (t.description) {
                              <p class="task-desc">{{ t.description }}</p>
                            }
                            <div class="task-foot">
                              <span>{{ t.assignee || 'Sin asignar' }}</span>
                              <span>{{ t.dueDate ? formatearFechaCorta(t.dueDate) : 'Sin fecha' }}</span>
                            </div>
                          </div>
                        }
                        @if (tareasPorEstado(col).length === 0) {
                          <div class="col-empty">Sin tareas en {{ col }}</div>
                        }
                      </div>
                    </div>
                  }
                </div>
              }

              @if (!cargandoTareas() && vistaTareas() === 'list') {
                <div class="card-box table-box">
                  @if (tareasFiltradas().length === 0) {
                    <div class="empty-state">No hay tareas registradas en la base de datos.</div>
                  } @else {
                    <div class="table-scroll">
                      <table>
                        <thead>
                          <tr>
                            <th>Tarea</th>
                            <th>Proyecto</th>
                            <th>Responsable</th>
                            <th>Prioridad</th>
                            <th>Fecha</th>
                            <th>Estado</th>
                            <th class="text-right">Detalles</th>
                          </tr>
                        </thead>
                        <tbody>
                          @for (t of tareasFiltradas(); track t.id) {
                            <tr>
                              <td><strong>{{ t.title }}</strong></td>
                              <td><span class="proj-tag">{{ t.projectName }}</span></td>
                              <td>{{ t.assignee || 'Sin asignar' }}</td>
                              <td><span class="prio-tag" [attr.data-prio]="t.priority">{{ t.priority }}</span></td>
                              <td class="mono">{{ t.dueDate ? formatearFechaCorta(t.dueDate) : 'Sin fecha' }}</td>
                              <td>
                                <select [ngModel]="t.status" (ngModelChange)="cambiarEstadoRapido(t, $event)">
                                  <option value="Por hacer">Por hacer</option>
                                  <option value="En progreso">En progreso</option>
                                  <option value="Completado">Completado</option>
                                </select>
                              </td>
                              <td class="text-right">
                                <button type="button" class="link-crimson" (click)="abrirDetalleTarea(t)">Abrir</button>
                              </td>
                            </tr>
                          }
                        </tbody>
                      </table>
                    </div>
                  }
                </div>
              }
            </section>
          }

          @if (moduloActivo() === 'access' && !accesoRestringido()) {
            <section class="module-stack fade-in">
              <div class="module-header">
                <div>
                  <h1>Usuarios y Roles</h1>
                  <p>Usuarios registrados en base de datos y regla de acceso por correo</p>
                </div>
                <div class="header-actions">
                  <button type="button" class="btn-light" (click)="cargarUsuariosReales()">Actualizar</button>
                  <button type="button" class="btn-crimson" (click)="abrirModalNuevoUsuario()">+ Nuevo usuario</button>
                </div>
              </div>

              <div class="card-box table-box">
                @if (directorioUsuarios().length === 0) {
                  <div class="empty-state">No se recibieron usuarios desde el backend.</div>
                } @else {
                  <table>
                    <thead>
                      <tr>
                        <th>Usuario</th>
                        <th>Correo</th>
                        <th>Rol</th>
                        <th>Permisos</th>
                        <th class="text-right">Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (u of directorioUsuarios(); track u.email) {
                        <tr>
                          <td><strong>{{ u.nombre }}</strong></td>
                          <td class="mono">{{ u.email }}</td>
                          <td>
                            <span class="role-badge" [class.admin]="u.rol === 'Super Admin' || u.rol === 'SUPER_ADMIN'">
                              {{ u.rol === 'SUPER_ADMIN' ? 'Super Admin' : u.rol === 'USER' ? 'Usuario Normal' : u.rol }}
                            </span>
                          </td>
                          <td>{{ u.permisos }}</td>
                          <td class="text-right">
                            <div class="header-actions" style="justify-content: flex-end;">
                              <button type="button" class="pill-action-btn" (click)="abrirModalEditarUsuario(u)">✎ Editar</button>
                              <button type="button" class="pill-action-btn danger" (click)="borrarUsuario(u)">🗑 Eliminar</button>
                            </div>
                          </td>
                        </tr>
                      }
                    </tbody>
                  </table>
                }
              </div>
            </section>
          }
        </main>
      </div>
    </div>

    @if (modalProyecto()) {
      <div class="modal-backdrop" (click)="modalProyecto.set(false)">
        <div class="modal-box fade-in" (click)="$event.stopPropagation()">
          <div class="modal-head">
            <h3>Nuevo proyecto</h3>
            <button type="button" (click)="modalProyecto.set(false)">✕</button>
          </div>

          <form (ngSubmit)="crearProyecto()" class="form-stack">
            <label>Nombre del proyecto</label>
            <input
              type="text"
              name="projNombre"
              [(ngModel)]="formProyecto.nombre"
              placeholder="Ej. Implementación Simulador v2"
              required
            />

            <div class="grid-2">
              <div>
                <label>Responsable(s)</label>
                <select name="projResponsable" [(ngModel)]="formProyecto.responsable" required>
                  <option value="">Selecciona un responsable...</option>
                  @for (u of opcionesResponsables(); track u.email) {
                    <option [value]="u.nombre">{{ u.nombre }} ({{ u.email }})</option>
                  }
                </select>
              </div>
              <div>
                <label>Prioridad</label>
                <select name="projPrioridad" [(ngModel)]="formProyecto.prioridad">
                  <option value="Alta">Alta</option>
                  <option value="Media">Media</option>
                  <option value="Baja">Baja</option>
                </select>
              </div>
            </div>

            <div class="grid-2">
              <div>
                <label>Fecha de inicio</label>
                <app-date-picker [(value)]="formProyecto.fechaInicio"></app-date-picker>
              </div>
              <div>
                <label>Fecha aproximada de cierre</label>
                <app-date-picker [(value)]="formProyecto.fechaCierreEstimada"></app-date-picker>
              </div>
            </div>

            <label>Descripción del proyecto</label>
            <textarea
              name="projDescripcion"
              rows="3"
              [(ngModel)]="formProyecto.descripcion"
              placeholder="Alcance, entregables y objetivo del proyecto..."
            ></textarea>

            <div class="modal-foot">
              <button type="button" class="btn-light" (click)="modalProyecto.set(false)">Cancelar</button>
              <button type="submit" class="btn-crimson" [disabled]="guardandoProyecto()">
                {{ guardandoProyecto() ? 'Guardando...' : 'Guardar proyecto' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }

    @if (modalEditarProyecto()) {
      <div class="modal-backdrop" (click)="modalEditarProyecto.set(false)">
        <div class="modal-box fade-in" (click)="$event.stopPropagation()">
          <div class="modal-head">
            <h3>Editar proyecto</h3>
            <button type="button" (click)="modalEditarProyecto.set(false)">✕</button>
          </div>

          <form (ngSubmit)="guardarEdicionProyecto()" class="form-stack">
            <label>Nombre del proyecto</label>
            <input type="text" name="editProjNombre" [(ngModel)]="formProyecto.nombre" required />

            <div class="grid-2">
              <div>
                <label>Responsable(s)</label>
                <select name="editProjResponsable" [(ngModel)]="formProyecto.responsable" required>
                  <option value="">Selecciona un responsable...</option>
                  @for (u of opcionesResponsables(); track u.email) {
                    <option [value]="u.nombre">{{ u.nombre }} ({{ u.email }})</option>
                  }
                </select>
              </div>
              <div>
                <label>Prioridad</label>
                <select name="editProjPrioridad" [(ngModel)]="formProyecto.prioridad">
                  <option value="Alta">Alta</option>
                  <option value="Media">Media</option>
                  <option value="Baja">Baja</option>
                </select>
              </div>
            </div>

            <div class="grid-2">
              <div>
                <label>Fecha de inicio</label>
                <app-date-picker [(value)]="formProyecto.fechaInicio"></app-date-picker>
              </div>
              <div>
                <label>Fecha aproximada de cierre</label>
                <app-date-picker [(value)]="formProyecto.fechaCierreEstimada"></app-date-picker>
              </div>
            </div>

            <label>Descripción del proyecto</label>
            <textarea name="editProjDesc" rows="3" [(ngModel)]="formProyecto.descripcion"></textarea>

            <div class="modal-foot">
              <button type="button" class="btn-light" (click)="modalEditarProyecto.set(false)">Cancelar</button>
              <button type="submit" class="btn-crimson" [disabled]="guardandoProyecto()">
                {{ guardandoProyecto() ? 'Guardando...' : 'Guardar cambios' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }

    @if (modalUsuario()) {
      <div class="modal-backdrop" (click)="modalUsuario.set(false)">
        <div class="modal-box fade-in" (click)="$event.stopPropagation()">
          <div class="modal-head">
            <h3>{{ editandoUsuarioEmail() ? 'Editar usuario' : 'Nuevo usuario' }}</h3>
            <button type="button" (click)="modalUsuario.set(false)">✕</button>
          </div>

          <form (ngSubmit)="guardarUsuario()" class="form-stack">
            <label>Nombre completo</label>
            <input type="text" name="usrNombre" [(ngModel)]="formUsuario.nombre" required />

            <label>Correo electrónico</label>
            <input type="email" name="usrEmail" [(ngModel)]="formUsuario.email" required />

            <div class="grid-2">
              <div>
                <label>Rol</label>
                <select
                  name="usrRol"
                  [ngModel]="formUsuario.rol"
                  (ngModelChange)="onCambioRolUsuario($event)"
                >
                  <option value="Usuario Normal">Usuario Normal</option>
                  <option value="Super Admin">Super Admin</option>
                </select>
              </div>
              <div>
                <label>Permisos</label>
                <select name="usrPermisos" [(ngModel)]="formUsuario.permisos">
                  <option value="Solo Portal de Tareas">Solo Portal de Tareas</option>
                  <option value="Facturación, Tareas y Usuarios">Facturación, Tareas y Usuarios</option>
                  <option value="Facturación y Tareas">Facturación y Tareas</option>
                </select>
              </div>
            </div>

            @if (!editandoUsuarioEmail()) {
              <label>Contraseña inicial</label>
              <input
                type="password"
                name="usrPassword"
                [(ngModel)]="formUsuario.password"
                placeholder="Opcional (123456 por defecto)"
              />
            }

            <div class="modal-foot">
              <button type="button" class="btn-light" (click)="modalUsuario.set(false)">Cancelar</button>
              <button type="submit" class="btn-crimson" [disabled]="guardandoUsuario()">
                {{ guardandoUsuario() ? 'Guardando...' : 'Guardar usuario' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }

    @if (modalNuevaTarea()) {
      <div class="modal-backdrop" (click)="modalNuevaTarea.set(false)">
        <div class="modal-box fade-in" (click)="$event.stopPropagation()">
          <div class="modal-head">
            <h3>Nueva tarea en base de datos</h3>
            <button type="button" (click)="modalNuevaTarea.set(false)">✕</button>
          </div>
          <form (ngSubmit)="crearTarea()" class="form-stack">
            <label>Título</label>
            <input type="text" name="title" [(ngModel)]="formTarea.title" required />

            <div class="grid-2">
              <div>
                <label>Proyecto (BD)</label>
                <select name="projectId" [(ngModel)]="formTarea.projectId" required>
                  @for (p of proyectosBackend(); track p.id) {
                    <option [value]="p.id">{{ p.nombre }}</option>
                  }
                </select>
              </div>
              <div>
                <label>Prioridad</label>
                <select name="priority" [(ngModel)]="formTarea.priority">
                  <option value="Alta">Alta</option>
                  <option value="Media">Media</option>
                  <option value="Baja">Baja</option>
                </select>
              </div>
            </div>

            <div class="grid-2">
              <div>
                <label>Responsable</label>
                <select name="assignee" [(ngModel)]="formTarea.assignee">
                  <option value="">Sin asignar</option>
                  @for (u of opcionesResponsables(); track u.email) {
                    <option [value]="u.nombre">{{ u.nombre }}</option>
                  }
                </select>
              </div>
              <div>
                <label>Fecha límite</label>
                <app-date-picker [(value)]="formTarea.dueDate"></app-date-picker>
              </div>
            </div>

            <label>Descripción</label>
            <textarea name="description" rows="2" [(ngModel)]="formTarea.description"></textarea>

            <div class="modal-foot">
              <button type="button" class="btn-light" (click)="modalNuevaTarea.set(false)">Cancelar</button>
              <button
                type="submit"
                class="btn-crimson"
                style="background: #C8102E; color: #FFFFFF;"
                [disabled]="guardandoTarea()"
              >
                {{ guardandoTarea() ? 'Guardando...' : 'Guardar en BD' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    }

    @if (tareaSeleccionada()) {
      <div class="modal-backdrop" (click)="tareaSeleccionada.set(null)">
        <aside class="drawer-box fade-in" (click)="$event.stopPropagation()">
          <div class="modal-head">
            <span class="proj-tag">{{ tareaSeleccionada()!.projectName }}</span>
            <button type="button" (click)="tareaSeleccionada.set(null)">✕</button>
          </div>

          <form (ngSubmit)="guardarCambiosTarea()" class="form-stack">
            <label>Título</label>
            <input type="text" name="editTitle" [(ngModel)]="tareaSeleccionada()!.title" required />

            <div class="grid-2">
              <div>
                <label>Proyecto (BD)</label>
                <select name="editProjectId" [(ngModel)]="tareaSeleccionada()!.projectId">
                  @for (p of proyectosBackend(); track p.id) {
                    <option [value]="p.id">{{ p.nombre }}</option>
                  }
                </select>
              </div>
              <div>
                <label>Estado</label>
                <select name="editStatus" [(ngModel)]="tareaSeleccionada()!.status">
                  <option value="Por hacer">Por hacer</option>
                  <option value="En progreso">En progreso</option>
                  <option value="Completado">Completado</option>
                </select>
              </div>
            </div>

            <div class="grid-2">
              <div>
                <label>Responsable</label>
                <select name="editAssignee" [(ngModel)]="tareaSeleccionada()!.assignee">
                  <option value="">Sin asignar</option>
                  @for (u of opcionesResponsables(); track u.email) {
                    <option [value]="u.nombre">{{ u.nombre }}</option>
                  }
                </select>
              </div>
              <div>
                <label>Fecha límite</label>
                <app-date-picker
                  [value]="tareaSeleccionada()!.dueDate"
                  (valueChange)="actualizarFechaTareaSeleccionada($event)"
                ></app-date-picker>
              </div>
            </div>

            <label>Descripción</label>
            <textarea name="editDesc" rows="3" [(ngModel)]="tareaSeleccionada()!.description"></textarea>

            <div class="modal-foot" style="justify-content: space-between;">
              <button type="button" class="btn-light" style="color: var(--crimson);" (click)="eliminarTareaActual()">
                Eliminar de BD
              </button>
              <button type="submit" class="btn-crimson">Guardar cambios</button>
            </div>
          </form>

          <div class="comments-box">
            <h4>Comentarios</h4>
            @for (c of tareaSeleccionada()!.comments; track $index) {
              <div class="comment-item">
                <div class="comment-meta"><strong>{{ c.author }}</strong><span>{{ c.time }}</span></div>
                <p>{{ c.text }}</p>
              </div>
            }
            <div class="comment-form">
              <input
                type="text"
                [(ngModel)]="nuevoComentario"
                (keydown.enter)="$event.preventDefault(); agregarComentario()"
                placeholder="Escribir comentario..."
              />
              <button type="button" class="btn-dark" (click)="agregarComentario()">Enviar</button>
            </div>
          </div>
        </aside>
      </div>
    }

    @if (modalFactura()) {
      <div class="modal-backdrop" (click)="modalFactura.set(false)">
        <div class="modal-box fade-in" (click)="$event.stopPropagation()">
          <div class="modal-head">
            <h3>Emitir factura CFDI</h3>
            <button type="button" (click)="modalFactura.set(false)">✕</button>
          </div>
          <form (ngSubmit)="timbrarFactura()" class="form-stack">
            <label>Cliente / Razón social</label>
            <input type="text" name="client" [(ngModel)]="formFactura.client" required />

            <div class="grid-2">
              <div>
                <label>RFC</label>
                <input type="text" name="rfc" [(ngModel)]="formFactura.rfc" maxlength="13" required />
              </div>
              <div>
                <label>Región</label>
                <select name="region" [(ngModel)]="formFactura.region">
                  <option value="Empresas Centro">Empresas Centro</option>
                  <option value="Cuentas estratégicas">Cuentas estratégicas</option>
                  <option value="Empresas Occidente">Empresas Occidente</option>
                </select>
              </div>
            </div>

            <label>Subtotal (MXN)</label>
            <input type="number" name="subtotal" [(ngModel)]="formFactura.subtotal" min="1" step="0.01" required />
            <p class="sub-text">
              IVA (16%): {{ formatMXN(formFactura.subtotal * 0.16) }} · Total: {{ formatMXN(formFactura.subtotal * 1.16) }}
            </p>

            <div class="modal-foot">
              <button type="button" class="btn-light" (click)="modalFactura.set(false)">Cancelar</button>
              <button type="submit" class="btn-crimson">Timbrar factura</button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
  styles: [`
    .app-shell {
      min-height: 100vh;
      display: flex;
      background: var(--canvas);
    }
    .sidebar {
      width: 245px;
      background: #FFFFFF;
      border-right: 1px solid var(--border);
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      flex-shrink: 0;
    }
    .sidebar-brand {
      height: 64px;
      padding: 0 1.25rem;
      display: flex;
      align-items: center;
      border-bottom: 1px solid #F1F5F9;
    }
    .brand-logo {
      font-family: 'Plus Jakarta Sans', sans-serif;
      font-weight: 800;
      font-size: 1.15rem;
      color: var(--crimson);
    }
    .sidebar-nav {
      padding: 0.75rem;
      display: flex;
      flex-direction: column;
      gap: 0.3rem;
    }
    .nav-item {
      width: 100%;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0.65rem 0.85rem;
      border-radius: 12px;
      background: transparent;
      color: #475569;
      font-size: 0.8rem;
      font-weight: 600;
    }
    .nav-item:hover {
      background: #F8FAFC;
      color: #0F172A;
    }
    .nav-item.active {
      background: var(--crimson-soft);
      color: var(--crimson);
    }
    .pill-count {
      font-size: 0.7rem;
      font-weight: 700;
      padding: 0.1rem 0.5rem;
      border-radius: 999px;
      background: #F1F5F9;
      color: #475569;
    }
    .session-card {
      margin: 1rem 0.75rem 0;
      padding: 0.8rem;
      border-radius: 12px;
      background: var(--canvas);
      border: 1px solid #E2E8F0;
    }
    .session-label {
      font-size: 0.65rem;
      font-weight: 700;
      text-transform: uppercase;
      color: #94A3B8;
    }
    .session-email {
      font-size: 0.78rem;
      font-weight: 600;
      margin-top: 0.2rem;
    }
    .session-policy {
      font-size: 0.7rem;
      color: #64748B;
      margin-top: 0.2rem;
    }
    .sidebar-footer {
      padding: 0.85rem;
      border-top: 1px solid #F1F5F9;
    }
    .user-row {
      display: flex;
      align-items: center;
      gap: 0.6rem;
    }
    .avatar {
      width: 34px;
      height: 34px;
      border-radius: 999px;
      background: var(--crimson-soft);
      color: var(--crimson);
      border: 1px solid var(--crimson-border);
      font-weight: 700;
      font-size: 0.75rem;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .user-meta {
      flex: 1;
      min-width: 0;
    }
    .user-name {
      font-size: 0.78rem;
      font-weight: 600;
    }
    .user-role {
      font-size: 0.7rem;
      color: #64748B;
    }
    .logout-btn {
      background: #F8FAFC;
      color: #475569;
      font-size: 0.72rem;
      font-weight: 600;
      padding: 0.35rem 0.6rem;
      border-radius: 8px;
    }
    .logout-btn:hover {
      background: var(--crimson-soft);
      color: var(--crimson);
    }
    .main-area {
      flex: 1;
      display: flex;
      flex-direction: column;
      min-width: 0;
    }
    .topbar {
      height: 56px;
      background: #FFFFFF;
      border-bottom: 1px solid var(--border);
      padding: 0 1.5rem;
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 0.78rem;
    }
    .topbar-left {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      color: #64748B;
    }
    .topbar-left strong {
      color: #0F172A;
    }
    .role-badge {
      font-size: 0.72rem;
      font-weight: 600;
      padding: 0.25rem 0.75rem;
      border-radius: 999px;
      background: #F1F5F9;
      color: #334155;
    }
    .role-badge.admin {
      background: var(--crimson-soft);
      color: var(--crimson);
      border: 1px solid var(--crimson-border);
    }
    .toast-banner {
      margin: 1rem 1.5rem 0;
      padding: 0.7rem 1rem;
      background: #FFFFFF;
      border-left: 4px solid var(--crimson);
      border-radius: 10px;
      box-shadow: var(--shadow-float);
      font-size: 0.8rem;
      font-weight: 500;
    }
    .workspace {
      padding: 1.5rem;
      max-width: 1380px;
      width: 100%;
      margin: 0 auto;
    }
    .module-stack {
      display: flex;
      flex-direction: column;
      gap: 1.25rem;
    }
    .module-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 1rem;
    }
    .header-actions {
      display: flex;
      gap: 0.5rem;
      align-items: center;
    }
    .module-header h1 {
      font-size: 1.45rem;
    }
    .module-header p, .sub-text {
      font-size: 0.78rem;
      color: #64748B;
    }
    .btn-crimson {
      background: var(--crimson);
      color: #FFFFFF;
      font-size: 0.8rem;
      font-weight: 600;
      padding: 0.6rem 1rem;
      border-radius: 12px;
    }
    .btn-crimson:hover:not(:disabled) {
      background: var(--crimson-hover);
    }
    .btn-light {
      background: #FFFFFF;
      color: #334155;
      border: 1px solid var(--border);
      font-size: 0.8rem;
      font-weight: 600;
      padding: 0.6rem 1rem;
      border-radius: 12px;
    }
    .btn-dark {
      background: #0F172A;
      color: #FFFFFF;
      font-size: 0.78rem;
      font-weight: 600;
      padding: 0.5rem 0.9rem;
      border-radius: 10px;
    }
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 1rem;
    }
    .kpi-grid-5 {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(185px, 1fr));
      gap: 1rem;
    }
    .kpi-card, .card-box, .toolbar-card {
      background: #FFFFFF;
      border: 1px solid var(--border);
      border-radius: 16px;
      padding: 1.25rem;
      box-shadow: var(--shadow-card);
    }
    .kpi-title {
      font-size: 0.78rem;
      color: #64748B;
      font-weight: 500;
    }
    .kpi-value {
      font-family: 'Plus Jakarta Sans', sans-serif;
      font-size: 1.5rem;
      font-weight: 700;
      margin: 0.45rem 0;
    }
    .kpi-sub {
      font-size: 0.72rem;
      color: #64748B;
    }
    .text-amber {
      color: #B45309;
    }
    .text-blue {
      color: #1D4ED8;
    }
    .text-green {
      color: #047857;
    }
    .charts-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 1rem;
    }
    @media (max-width: 960px) {
      .charts-grid {
        grid-template-columns: 1fr;
      }
    }
    .chart-card {
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }
    .chart-head {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 0.75rem;
    }
    .chart-head h3 {
      font-size: 1rem;
    }
    .chart-head p {
      font-size: 0.75rem;
      color: #64748B;
      margin-top: 0.2rem;
    }
    .chart-svg {
      width: 100%;
      height: auto;
      max-height: 230px;
    }
    .bars-list {
      display: flex;
      flex-direction: column;
      gap: 0.85rem;
    }
    .bar-row {
      display: flex;
      flex-direction: column;
      gap: 0.3rem;
    }
    .bar-label-line {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 0.78rem;
    }
    .bar-track {
      width: 100%;
      height: 10px;
      background: #F1F5F9;
      border-radius: 999px;
      overflow: hidden;
    }
    .bar-fill {
      height: 100%;
      background: var(--crimson);
      border-radius: 999px;
      transition: width 0.25s ease;
    }
    .eval-input {
      width: 100%;
      min-width: 180px;
      padding: 0.4rem 0.65rem;
      font-size: 0.75rem;
    }
    .table-box {
      padding: 0;
      overflow: hidden;
    }
    .table-header {
      padding: 1.1rem 1.25rem;
      border-bottom: 1px solid #F1F5F9;
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.75rem;
    }
    .table-filters {
      display: flex;
      gap: 0.5rem;
    }
    .table-filters input, .table-filters select {
      padding: 0.45rem 0.75rem;
      font-size: 0.78rem;
    }
    .table-scroll {
      overflow-x: auto;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 0.8rem;
    }
    th {
      background: #F8FAFC;
      text-align: left;
      padding: 0.75rem 1rem;
      font-size: 0.7rem;
      text-transform: uppercase;
      color: #64748B;
      border-bottom: 1px solid #F1F5F9;
    }
    td {
      padding: 0.8rem 1rem;
      border-bottom: 1px solid #F1F5F9;
    }
    .text-right {
      text-align: right;
    }
    .mono {
      font-family: monospace;
    }
    .status-pill {
      padding: 0.2rem 0.6rem;
      border-radius: 999px;
      font-size: 0.7rem;
      font-weight: 600;
      background: #FEF3C7;
      color: #B45309;
    }
    .status-pill.ok {
      background: #ECFDF5;
      color: #047857;
    }
    .toolbar-card {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.75rem;
      padding: 0.9rem 1.1rem;
    }
    .project-pills, .view-controls {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      flex-wrap: wrap;
    }
    .toolbar-label {
      font-size: 0.78rem;
      font-weight: 600;
      color: #64748B;
    }
    .pill-btn {
      padding: 0.4rem 0.85rem;
      border-radius: 10px;
      font-size: 0.78rem;
      font-weight: 600;
      background: #F1F5F9;
      color: #475569;
    }
    .pill-btn.active {
      background: var(--crimson);
      color: #FFFFFF;
    }
    .new-proj-btn {
      background: transparent;
      border: 1px dashed var(--crimson);
      color: var(--crimson);
    }
    .new-proj-btn:hover {
      background: var(--crimson-soft);
    }
    .pill-action-btn {
      padding: 0.35rem 0.65rem;
      border-radius: 10px;
      font-size: 0.74rem;
      font-weight: 600;
      background: #F8FAFC;
      color: #334155;
      border: 1px solid var(--border);
    }
    .pill-action-btn.danger {
      color: var(--crimson);
      border-color: var(--crimson-border);
      background: var(--crimson-soft);
    }
    .segmented {
      background: #F1F5F9;
      padding: 0.2rem;
      border-radius: 10px;
      display: inline-flex;
    }
    .segmented button {
      padding: 0.35rem 0.75rem;
      border-radius: 8px;
      font-size: 0.75rem;
      font-weight: 600;
      background: transparent;
      color: #64748B;
    }
    .segmented button.active {
      background: #FFFFFF;
      color: #0F172A;
      box-shadow: var(--shadow-card);
    }
    .view-controls select {
      padding: 0.4rem 0.7rem;
      font-size: 0.78rem;
    }
    .board-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 1rem;
    }
    @media (max-width: 900px) {
      .board-grid {
        grid-template-columns: 1fr;
      }
    }
    .board-col {
      background: rgba(255, 255, 255, 0.75);
      border: 1px solid var(--border);
      border-radius: 16px;
      padding: 0.9rem;
      min-height: 420px;
    }
    .col-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 0.8rem;
      font-weight: 700;
      margin-bottom: 0.75rem;
    }
    .cards-stack {
      display: flex;
      flex-direction: column;
      gap: 0.65rem;
    }
    .task-card {
      background: #FFFFFF;
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 0.85rem;
      cursor: pointer;
    }
    .task-card:hover {
      border-color: var(--crimson);
    }
    .task-top {
      display: flex;
      justify-content: space-between;
      margin-bottom: 0.45rem;
    }
    .proj-tag {
      font-size: 0.68rem;
      font-weight: 700;
      padding: 0.15rem 0.5rem;
      border-radius: 6px;
      background: #F1F5F9;
      color: #334155;
    }
    .prio-tag {
      font-size: 0.68rem;
      font-weight: 700;
      padding: 0.15rem 0.5rem;
      border-radius: 6px;
      background: #F1F5F9;
    }
    .prio-tag[data-prio='Alta'] {
      background: var(--crimson-soft);
      color: var(--crimson);
    }
    .prio-tag[data-prio='Media'] {
      background: #FFFBEB;
      color: #B45309;
    }
    .task-card h4 {
      font-size: 0.82rem;
      line-height: 1.35;
    }
    .task-card h4.done {
      text-decoration: line-through;
      color: #94A3B8;
    }
    .task-desc {
      font-size: 0.75rem;
      color: #64748B;
      margin-top: 0.35rem;
    }
    .task-foot {
      margin-top: 0.65rem;
      padding-top: 0.5rem;
      border-top: 1px solid #F1F5F9;
      display: flex;
      justify-content: space-between;
      font-size: 0.72rem;
      color: #64748B;
    }
    .empty-state, .col-empty {
      padding: 1.5rem;
      text-align: center;
      font-size: 0.78rem;
      color: #64748B;
    }
    .restricted-card {
      max-width: 480px;
      margin: 2.5rem auto;
      background: #FFFFFF;
      border: 1px solid var(--border);
      border-radius: 16px;
      padding: 2rem;
      text-align: center;
    }
    .restricted-icon {
      font-size: 1.5rem;
      margin-bottom: 0.75rem;
    }
    .restricted-card p {
      font-size: 0.82rem;
      color: #64748B;
      margin: 0.75rem 0 1.25rem;
      line-height: 1.5;
    }
    .restricted-actions {
      display: flex;
      justify-content: center;
      gap: 0.65rem;
    }
    .text-crimson {
      color: var(--crimson);
    }
    .link-crimson {
      background: transparent;
      color: var(--crimson);
      font-weight: 600;
      font-size: 0.78rem;
    }
    .modal-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.35);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 50;
      padding: 1rem;
    }
    .modal-box {
      width: 100%;
      max-width: 460px;
      background: #FFFFFF;
      border-radius: 16px;
      padding: 1.5rem;
      box-shadow: var(--shadow-float);
    }
    .drawer-box {
      position: fixed;
      top: 0;
      right: 0;
      bottom: 0;
      width: 100%;
      max-width: 450px;
      background: #FFFFFF;
      padding: 1.5rem;
      overflow-y: auto;
      box-shadow: var(--shadow-float);
    }
    .modal-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 1rem;
    }
    .modal-head button {
      background: transparent;
      font-size: 1rem;
      color: #64748B;
    }
    .form-stack {
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
      font-size: 0.8rem;
    }
    .form-stack input, .form-stack select, .form-stack textarea {
      width: 100%;
      padding: 0.55rem 0.75rem;
      font-size: 0.8rem;
    }
    .grid-2 {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 0.75rem;
    }
    .modal-foot {
      display: flex;
      justify-content: flex-end;
      gap: 0.5rem;
      margin-top: 0.5rem;
    }
    .comments-box {
      margin-top: 1.5rem;
      padding-top: 1rem;
      border-top: 1px solid #F1F5F9;
      font-size: 0.8rem;
    }
    .comment-item {
      background: var(--canvas);
      border-radius: 10px;
      padding: 0.65rem;
      margin: 0.5rem 0;
    }
    .comment-meta {
      display: flex;
      justify-content: space-between;
      font-size: 0.72rem;
      margin-bottom: 0.25rem;
    }
    .comment-form {
      display: flex;
      gap: 0.5rem;
      margin-top: 0.75rem;
    }
    .comment-form input {
      flex: 1;
      padding: 0.5rem 0.75rem;
    }
    .n8n-upload-card {
      display: flex;
      flex-direction: column;
      gap: 1.1rem;
    }
    .n8n-upload-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 1rem;
      padding-bottom: 0.9rem;
      border-bottom: 1px solid #F1F5F9;
    }
    .n8n-upload-head h3 {
      font-size: 1rem;
    }
    .n8n-upload-head p {
      font-size: 0.78rem;
      color: #64748B;
      margin-top: 0.2rem;
    }
    .n8n-drop-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 1rem;
    }
    @media (max-width: 768px) {
      .n8n-drop-grid {
        grid-template-columns: 1fr;
      }
    }
    .n8n-dropzone {
      position: relative;
      display: flex;
      flex-direction: column;
      gap: 0.4rem;
      padding: 1rem 1.1rem;
      border-radius: 14px;
      border: 1.5px dashed #CBD5E1;
      background: #F8FAFC;
      cursor: pointer;
      transition: border-color 0.2s ease, background 0.2s ease;
    }
    .n8n-dropzone:hover {
      border-color: var(--crimson);
      background: #FFFFFF;
    }
    .n8n-dropzone.has-file {
      border-style: solid;
      border-color: var(--crimson-border);
      background: var(--crimson-soft);
    }
    .n8n-drop-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 0.5rem;
    }
    .n8n-badge {
      font-size: 0.7rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.03em;
      padding: 0.2rem 0.55rem;
      border-radius: 999px;
      background: #FFFFFF;
      color: #334155;
      border: 1px solid var(--border);
    }
    .n8n-action-link {
      font-size: 0.75rem;
      font-weight: 700;
      color: var(--crimson);
    }
    .n8n-file-name {
      font-size: 0.84rem;
      color: #0F172A;
      word-break: break-word;
      margin-top: 0.15rem;
    }
    .n8n-file-hint {
      font-size: 0.72rem;
      color: #64748B;
    }
    .n8n-file-input {
      display: none;
    }
    .btn-crimson:disabled {
      opacity: 0.45;
      cursor: not-allowed;
    }
  `]
})
export class DashboardComponent implements OnInit {
  private portalService = inject(PortalService);
  private router = inject(Router);
  private platformId = inject(PLATFORM_ID);

  private readonly storageKeyResultadoN8n = 'efectivale_n8n_resultado';
  private readonly storageKeyZipsN8n = 'efectivale_n8n_zips';
  private readonly n8nWebhookUrl = 'http://localhost:5678/webhook/90c2d10e-1260-4c7b-aba9-a758b32803fa';

  usuario = signal<SessionUser | null>(null);
  moduloActivo = signal<'overview' | 'evaluation' | 'billing' | 'tasks' | 'access'>('overview');
  toastMsg = signal('');

  proyectosBackend = signal<ProyectoResponse[]>([]);
  proyectoFiltroId = signal<string>('ALL');
  prioridadFiltro = 'ALL';
  vistaTareas = signal<'board' | 'list'>('board');
  cargandoTareas = signal(false);
  guardandoTarea = signal(false);
  guardandoProyecto = signal(false);
  draggedId: string | null = null;

  modalProyecto = signal(false);
  modalEditarProyecto = signal(false);
  editandoProyectoId = signal<string | null>(null);

  modalUsuario = signal(false);
  guardandoUsuario = signal(false);
  editandoUsuarioEmail = signal<string | null>(null);

  modalNuevaTarea = signal(false);
  tareaSeleccionada = signal<TaskItem | null>(null);
  nuevoComentario = '';

  modalFactura = signal(false);
  busquedaCfdi = '';
  filtroEstatusCfdi = 'ALL';

  archivoExcel = signal<File | null>(null);
  archivoZip = signal<File | null>(null);
  ejecutandoFlujoN8n = signal(false);

  resultadoN8n: ResultadoN8n = this.crearResultadoN8nVacio();
  omitidosIvaCero: OmitidoIvaCero[] = [];
  historialZips: ZipDescargable[] = [];

  observacionesEval = signal<Record<string, string>>({});

  formProyecto = {
    nombre: '',
    responsable: '',
    prioridad: 'Media' as 'Alta' | 'Media' | 'Baja',
    fechaInicio: '2026-12-04',
    fechaCierreEstimada: '2026-12-31',
    descripcion: ''
  };

  formUsuario = {
    nombre: '',
    email: '',
    password: '',
    rol: 'Usuario Normal',
    permisos: 'Solo Portal de Tareas'
  };

  formTarea = {
    title: '',
    projectId: '',
    priority: 'Media' as 'Alta' | 'Media' | 'Baja',
    assignee: '',
    dueDate: '2026-12-10',
    description: ''
  };

  formFactura = {
    client: '',
    rfc: '',
    region: 'Empresas Centro',
    subtotal: 0
  };

  tareas = signal<TaskItem[]>([]);
  facturas = signal<CfdiItem[]>([]);
  directorioUsuarios = signal<DirectorioUsuarioItem[]>([]);

  opcionesResponsables = computed(() => {
    const lista = [...this.directorioUsuarios()];
    const actual = this.usuario();
    if (actual && !lista.some(u => u.email.toLowerCase() === actual.email.toLowerCase())) {
      lista.unshift({
        nombre: actual.nombre || actual.email,
        email: actual.email,
        rol: actual.rolLabel || 'Usuario',
        permisos: ''
      });
    }
    return lista;
  });

  esSuperAdmin = computed(() => {
    const u = this.usuario();
    if (!u) return false;
    const rolNorm = String(u.rol || u.rolLabel || '').toUpperCase().replace(/\s+/g, '_');
    return u.email.toLowerCase() === 'amin@correo.com' || rolNorm === 'SUPER_ADMIN';
  });

  accesoRestringido = computed(
    () => (this.moduloActivo() === 'billing' || this.moduloActivo() === 'access') && !this.esSuperAdmin()
  );

  tituloModulo = computed(() => {
    const map = {
      overview: 'Dashboard',
      evaluation: 'Evaluación',
      billing: 'Facturación',
      tasks: 'Portal de tareas',
      access: 'Usuarios y roles'
    };
    return map[this.moduloActivo()];
  });

  countPorHacer = computed(() => this.tareas().filter(t => t.status === 'Por hacer').length);
  countEnProgreso = computed(() => this.tareas().filter(t => t.status === 'En progreso').length);
  countCompletadas = computed(() => this.tareas().filter(t => t.status === 'Completado').length);
  tareasPendientesCount = computed(() => this.tareas().filter(t => t.status !== 'Completado').length);

  graficaEstatus = computed(() => {
    const valores = [
      { label: 'Por hacer', valor: this.countPorHacer(), color: '#D97706' },
      { label: 'En progreso', valor: this.countEnProgreso(), color: '#2563EB' },
      { label: 'Completado', valor: this.countCompletadas(), color: '#059669' }
    ];
    const maxVal = Math.max(1, ...valores.map(v => v.valor));
    return valores.map(v => ({
      ...v,
      alturaPx: Math.max(8, Math.round((v.valor / maxVal) * 125))
    }));
  });

  graficaProyectos = computed(() => {
    const listaTareas = this.tareas();
    const total = Math.max(1, listaTareas.length);
    const conteo = new Map<string, number>();

    for (const p of this.proyectosBackend()) {
      conteo.set(p.nombre, 0);
    }
    for (const t of listaTareas) {
      const clave = t.projectName || 'Sin proyecto';
      conteo.set(clave, (conteo.get(clave) || 0) + 1);
    }

    return Array.from(conteo.entries()).map(([nombre, cantidad]) => ({
      nombre,
      cantidad,
      porcentaje: Math.round((cantidad / total) * 100)
    }));
  });

  evaluaciones = computed<EvaluacionItem[]>(() => {
    const obsMap = this.observacionesEval();
    const listaTareas = this.tareas();

    return this.proyectosBackend().map(p => {
      const tareasProy = listaTareas.filter(t => t.projectId === String(p.id));
      const totalTareas = tareasProy.length;
      const completadas = tareasProy.filter(t => t.status === 'Completado').length;
      const pendientes = totalTareas - completadas;
      const avancePorcentaje = totalTareas > 0 ? Math.round((completadas / totalTareas) * 100) : 0;

      let calificacion = 'En espera';
      if (totalTareas === 0) {
        calificacion = 'Sin tareas';
      } else if (avancePorcentaje >= 80) {
        calificacion = 'Sobresaliente';
      } else if (avancePorcentaje >= 50) {
        calificacion = 'En ritmo';
      } else {
        calificacion = 'Requiere atención';
      }

      return {
        id: String(p.id),
        nombre: p.nombre,
        subtitulo: p.descripcion || 'Proyecto activo en PostgreSQL',
        totalTareas,
        completadas,
        pendientes,
        avancePorcentaje,
        calificacion,
        observacion: obsMap[String(p.id)] || ''
      };
    });
  });

  promedioAvance = computed(() => {
    const list = this.evaluaciones();
    if (!list.length) return 0;
    const suma = list.reduce((acc, item) => acc + item.avancePorcentaje, 0);
    return Math.round(suma / list.length);
  });

  proyectoActivo = computed(() => {
    const id = this.proyectoFiltroId();
    if (id === 'ALL') return null;
    return this.proyectosBackend().find(p => String(p.id) === id) || null;
  });

  tareasFiltradas = computed(() =>
    this.tareas().filter(t => {
      const matchP = this.proyectoFiltroId() === 'ALL' || t.projectId === this.proyectoFiltroId();
      const matchPrio = this.prioridadFiltro === 'ALL' || t.priority === this.prioridadFiltro;
      return matchP && matchPrio;
    })
  );

  totalFacturado = computed(() => this.facturas().reduce((acc, f) => acc + f.subtotal, 0));
  ticketPromedio = computed(() => (this.facturas().length ? this.totalFacturado() / this.facturas().length : 0));

  facturasFiltradas = computed(() => {
    const q = this.busquedaCfdi.trim().toLowerCase();
    return this.facturas().filter(f => {
      const matchSt = this.filtroEstatusCfdi === 'ALL' || f.status === this.filtroEstatusCfdi;
      const matchQ =
        f.client.toLowerCase().includes(q) ||
        f.rfc.toLowerCase().includes(q) ||
        f.uuid.toLowerCase().includes(q);
      return matchSt && matchQ;
    });
  });

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    this.cargarEstadoN8nGuardado();

    const raw = localStorage.getItem('efectivaleUser');
    if (!raw) {
      this.router.navigate(['/login']);
      return;
    }
    const user: SessionUser = JSON.parse(raw);
    this.usuario.set(user);
    this.moduloActivo.set('overview');
    this.cargarUsuariosReales();
    this.sincronizarConBackend();
    this.refrescarRolSesionDesdeBackend(user.email);
  }

  private crearResultadoN8nVacio(): ResultadoN8n {
    return {
      nombreArchivo: '',
      carpetaPrincipal: '',
      totalRegistrosExcel: 0,
      totalOmitidosIvaCero: 0,
      totalRegistrosProcesados: 0,
      totalPdfsAgregados: 0,
      totalXmlsAgregados: 0,
      totalArchivosEnZip: 0,
      omitidosIvaCero: []
    };
  }

  private cargarEstadoN8nGuardado(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    try {
      const rawRes = localStorage.getItem(this.storageKeyResultadoN8n);
      if (rawRes) {
        const parsedRes = JSON.parse(rawRes) as ResultadoN8n;
        this.resultadoN8n = {
          ...this.crearResultadoN8nVacio(),
          ...parsedRes
        };
        this.omitidosIvaCero = Array.isArray(parsedRes.omitidosIvaCero)
          ? parsedRes.omitidosIvaCero
          : [];
      }

      const rawZips = localStorage.getItem(this.storageKeyZipsN8n);
      if (rawZips) {
        const parsedZips = JSON.parse(rawZips) as ZipDescargable[];
        this.historialZips = Array.isArray(parsedZips) ? parsedZips : [];
      }
    } catch {
      this.resultadoN8n = this.crearResultadoN8nVacio();
      this.omitidosIvaCero = [];
      this.historialZips = [];
    }
  }

  private guardarEstadoN8n(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    try {
      const estadoSinBase64: ResultadoN8n = {
        ...this.resultadoN8n,
        omitidosIvaCero: this.omitidosIvaCero,
        zipBase64: undefined
      };
      localStorage.setItem(this.storageKeyResultadoN8n, JSON.stringify(estadoSinBase64));
      localStorage.setItem(this.storageKeyZipsN8n, JSON.stringify(this.historialZips));
    } catch {
      try {
        const soloResumen: ResultadoN8n = {
          ...this.resultadoN8n,
          omitidosIvaCero: this.omitidosIvaCero,
          zipBase64: undefined
        };
        localStorage.setItem(this.storageKeyResultadoN8n, JSON.stringify(soloResumen));
      } catch {}
    }
  }

  private refrescarRolSesionDesdeBackend(emailActual: string): void {
    this.portalService.listarUsuarios().subscribe({
      next: (users: any[]) => {
        if (!Array.isArray(users)) return;
        const match = users.find(
          u => String(u.email || '').toLowerCase() === emailActual.toLowerCase()
        );
        if (!match) return;

        const rolRaw = String(match.rol || '').toUpperCase().replace(/\s+/g, '_');
        const esAdmin =
          emailActual.toLowerCase() === 'amin@correo.com' || rolRaw === 'SUPER_ADMIN';

        const actual = this.usuario();
        if (!actual) return;

        const actualizado: SessionUser = {
          ...actual,
          nombre: match.nombre || actual.nombre,
          rol: esAdmin ? 'SUPER_ADMIN' : 'USER',
          rolLabel: esAdmin ? 'Super Admin' : 'Usuario Normal'
        };

        this.usuario.set(actualizado);
        if (isPlatformBrowser(this.platformId)) {
          localStorage.setItem('efectivaleUser', JSON.stringify(actualizado));
        }
        if (esAdmin) {
          this.cargarFacturasReales();
        }
      },
      error: () => {}
    });
  }

  private claveComentarios(tareaId: string): string {
    return `efectivale_comentarios_${tareaId}`;
  }

  private leerComentariosGuardados(tareaId: string): { author: string; text: string; time: string }[] {
    if (!isPlatformBrowser(this.platformId)) return [];
    try {
      const raw = localStorage.getItem(this.claveComentarios(tareaId));
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  private guardarComentariosLocal(tareaId: string, comments: { author: string; text: string; time: string }[]): void {
    if (!isPlatformBrowser(this.platformId)) return;
    localStorage.setItem(this.claveComentarios(tareaId), JSON.stringify(comments));
  }

  actualizarObservacionEval(proyectoId: string, texto: string): void {
    this.observacionesEval.update(prev => ({ ...prev, [proyectoId]: texto }));
  }

  sincronizarConBackend(): void {
    this.cargandoTareas.set(true);
    this.cargarUsuariosReales();
    this.portalService.listarProyectos().subscribe({
      next: (proys) => {
        const listaProys = Array.isArray(proys) ? proys : [];
        this.proyectosBackend.set(listaProys);
        if (this.proyectoFiltroId() !== 'ALL') {
          const existe = listaProys.some(p => String(p.id) === this.proyectoFiltroId());
          if (!existe) {
            this.proyectoFiltroId.set('ALL');
          }
        }
        if (listaProys.length > 0 && !this.formTarea.projectId) {
          this.formTarea.projectId = String(listaProys[0].id);
        }
        this.cargarTareasReales(listaProys);
      },
      error: (err) => {
        this.cargarTareasReales([]);
        this.notificar('Error al consultar /api/proyectos: ' + (err?.error?.message || err.status));
      }
    });
  }

  private cargarTareasReales(proyectos: ProyectoResponse[]): void {
    const mapaProyectos = new Map(proyectos.map(p => [String(p.id), p.nombre]));

    this.portalService.listarTareas().subscribe({
      next: (lista: TareaResponse[]) => {
        this.cargandoTareas.set(false);
        const rows = Array.isArray(lista) ? lista : [];
        const mapeadas: TaskItem[] = rows.map(t => {
          const raw = t as TareaResponse & Record<string, unknown>;
          const fechaRaw = String(raw['fechaEntrega'] || raw['fecha_entrega'] || '');
          const asignadoRaw = String(raw['asignadoNombre'] || raw['asignado_nombre'] || '');
          const idStr = String(t.id);
          return {
            id: idStr,
            title: t.titulo,
            description: t.descripcion || '',
            projectId: String(t.proyectoId || ''),
            projectName: mapaProyectos.get(String(t.proyectoId || '')) || 'Sin proyecto',
            priority: 'Media',
            assignee: asignadoRaw,
            dueDate: fechaRaw ? fechaRaw.slice(0, 10) : '',
            status:
              t.estado === 'COMPLETADA'
                ? 'Completado'
                : t.estado === 'EN_PROGRESO'
                  ? 'En progreso'
                  : 'Por hacer',
            comments: this.leerComentariosGuardados(idStr)
          };
        });
        this.tareas.set(mapeadas);
      },
      error: (err) => {
        this.cargandoTareas.set(false);
        this.tareas.set([]);
        this.notificar('Error al consultar /api/tareas: ' + (err?.error?.message || err.status));
      }
    });
  }

  cargarUsuariosReales(): void {
    this.portalService.listarUsuarios().subscribe({
      next: (users: any[]) => {
        if (Array.isArray(users)) {
          this.directorioUsuarios.set(
            users.map(u => {
              const email = String(u.email || '');
              const rolRaw = String(u.rol || '').toUpperCase().replace(/\s+/g, '_');
              const esAdminPorCorreo = email.toLowerCase() === 'amin@correo.com' || rolRaw === 'SUPER_ADMIN';
              return {
                nombre: u.nombre || email,
                email,
                rol: u.rol || (esAdminPorCorreo ? 'Super Admin' : 'Usuario Normal'),
                permisos:
                  u.permisos ||
                  (esAdminPorCorreo ? 'Facturación, Tareas y Usuarios' : 'Solo Portal de Tareas')
              };
            })
          );
        }
      },
      error: () => {}
    });
  }

  cargarFacturasReales(): void {
    this.portalService.listarFacturas().subscribe({
      next: (rows: any[]) => {
        if (Array.isArray(rows)) {
          this.facturas.set(
            rows.map((r, idx) => {
              const sub = Number(r.subtotal ?? r.monto ?? 0);
              const iva = Number(r.iva ?? sub * 0.16);
              const tot = Number(r.total ?? sub + iva);
              return {
                id: r.id ?? idx + 1,
                uuid: r.uuid || r.folio || String(r.id || idx + 1),
                client: r.client || r.cliente || 'Cliente',
                rfc: r.rfc || '',
                region: r.region || '',
                subtotal: sub,
                iva,
                total: tot,
                status: r.status || r.estatus || 'Pendiente'
              };
            })
          );
        }
      },
      error: () => {}
    });
  }

  private notificar(msg: string): void {
    this.toastMsg.set(msg);
    setTimeout(() => this.toastMsg.set(''), 4000);
  }

  formatMXN(num: number): string {
    return new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(num);
  }

  formatearFechaCorta(iso: string): string {
    if (!iso) return 'Sin fecha';
    const partes = iso.slice(0, 10).split('-').map(Number);
    if (partes.length !== 3 || partes.some(isNaN)) return iso;
    const d = new Date(partes[0], partes[1] - 1, partes[2]);
    return d.toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  private ajustarAFechaHabil(iso: string): string {
    if (!iso) return '';
    const partes = iso.slice(0, 10).split('-').map(Number);
    if (partes.length !== 3 || partes.some(isNaN)) return iso;
    const d = new Date(partes[0], partes[1] - 1, partes[2]);
    while (d.getDay() === 0 || d.getDay() === 6) {
      d.setDate(d.getDate() + 1);
    }
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  cambiarModulo(mod: 'overview' | 'evaluation' | 'billing' | 'tasks' | 'access'): void {
    this.moduloActivo.set(mod);
    if (mod === 'tasks' || mod === 'overview' || mod === 'evaluation') {
      this.sincronizarConBackend();
    } else if (mod === 'access' && this.esSuperAdmin()) {
      this.cargarUsuariosReales();
    } else if (mod === 'billing' && this.esSuperAdmin()) {
      this.cargarFacturasReales();
    }
  }

  abrirModalProyecto(): void {
    this.cargarUsuariosReales();
    const primero = this.opcionesResponsables()[0]?.nombre || this.usuario()?.nombre || '';
    this.formProyecto = {
      nombre: '',
      responsable: primero,
      prioridad: 'Media',
      fechaInicio: this.ajustarAFechaHabil('2026-12-04'),
      fechaCierreEstimada: this.ajustarAFechaHabil('2026-12-31'),
      descripcion: ''
    };
    this.modalProyecto.set(true);
  }

  crearProyecto(): void {
    const nombreLimpio = this.formProyecto.nombre.trim();
    if (!nombreLimpio) {
      this.notificar('Escribe el nombre del proyecto.');
      return;
    }

    this.guardandoProyecto.set(true);
    this.portalService
      .crearProyecto({
        nombre: nombreLimpio,
        responsable: this.formProyecto.responsable.trim(),
        prioridad: this.formProyecto.prioridad,
        fechaInicio: this.ajustarAFechaHabil(this.formProyecto.fechaInicio),
        fechaCierreEstimada: this.ajustarAFechaHabil(this.formProyecto.fechaCierreEstimada),
        descripcion: this.formProyecto.descripcion.trim()
      })
      .subscribe({
        next: (creado) => {
          this.guardandoProyecto.set(false);
          this.modalProyecto.set(false);
          if (creado?.id) {
            this.formTarea.projectId = String(creado.id);
          }
          this.notificar(`Proyecto "${creado?.nombre || nombreLimpio}" guardado en BD.`);
          this.sincronizarConBackend();
        },
        error: (err) => {
          this.guardandoProyecto.set(false);
          this.notificar('Error al crear proyecto en BD: ' + (err?.error?.message || err.status));
        }
      });
  }

  abrirModalEditarProyecto(p: ProyectoResponse): void {
    this.cargarUsuariosReales();
    const raw = p as ProyectoResponse & Record<string, unknown>;
    const prioRaw = String(raw['prioridad'] || 'Media').toLowerCase();
    const prioridad: 'Alta' | 'Media' | 'Baja' =
      prioRaw === 'alta' ? 'Alta' : prioRaw === 'baja' ? 'Baja' : 'Media';

    this.editandoProyectoId.set(String(p.id));
    this.formProyecto = {
      nombre: p.nombre || '',
      responsable: String(raw['responsable'] || ''),
      prioridad,
      fechaInicio: this.ajustarAFechaHabil(String(raw['fechaInicio'] || raw['fecha_inicio'] || '2026-12-04').slice(0, 10)),
      fechaCierreEstimada: this.ajustarAFechaHabil(
        String(raw['fechaCierreEstimada'] || raw['fecha_cierre_estimada'] || '2026-12-31').slice(0, 10)
      ),
      descripcion: p.descripcion || ''
    };
    this.modalEditarProyecto.set(true);
  }

  guardarEdicionProyecto(): void {
    const id = this.editandoProyectoId();
    const nombreLimpio = this.formProyecto.nombre.trim();
    if (!id || !nombreLimpio) {
      this.notificar('Escribe el nombre del proyecto.');
      return;
    }

    this.guardandoProyecto.set(true);
    this.portalService
      .actualizarProyecto(id, {
        nombre: nombreLimpio,
        responsable: this.formProyecto.responsable.trim(),
        prioridad: this.formProyecto.prioridad,
        fechaInicio: this.ajustarAFechaHabil(this.formProyecto.fechaInicio),
        fechaCierreEstimada: this.ajustarAFechaHabil(this.formProyecto.fechaCierreEstimada),
        descripcion: this.formProyecto.descripcion.trim()
      })
      .subscribe({
        next: () => {
          this.guardandoProyecto.set(false);
          this.modalEditarProyecto.set(false);
          this.editandoProyectoId.set(null);
          this.notificar('Proyecto actualizado en BD.');
          this.sincronizarConBackend();
        },
        error: (err) => {
          this.guardandoProyecto.set(false);
          this.notificar('Error al editar proyecto: ' + (err?.error?.message || err.status));
        }
      });
  }

  eliminarProyectoSeleccionado(p: ProyectoResponse): void {
    if (!confirm(`¿Eliminar el proyecto "${p.nombre}"?`)) {
      return;
    }

    this.portalService.eliminarProyecto(String(p.id)).subscribe({
      next: () => {
        if (this.proyectoFiltroId() === String(p.id)) {
          this.proyectoFiltroId.set('ALL');
        }
        this.notificar(`Proyecto "${p.nombre}" eliminado.`);
        this.sincronizarConBackend();
      },
      error: (err) => {
        this.notificar('Error al eliminar proyecto: ' + (err?.error?.message || err.status));
      }
    });
  }

  abrirModalNuevoUsuario(): void {
    this.editandoUsuarioEmail.set(null);
    this.formUsuario = {
      nombre: '',
      email: '',
      password: '',
      rol: 'Usuario Normal',
      permisos: 'Solo Portal de Tareas'
    };
    this.modalUsuario.set(true);
  }

  abrirModalEditarUsuario(u: DirectorioUsuarioItem): void {
    const esAdmin = u.rol === 'Super Admin' || u.rol === 'SUPER_ADMIN';
    this.editandoUsuarioEmail.set(u.email);
    this.formUsuario = {
      nombre: u.nombre,
      email: u.email,
      password: '',
      rol: esAdmin ? 'Super Admin' : 'Usuario Normal',
      permisos: u.permisos || (esAdmin ? 'Facturación, Tareas y Usuarios' : 'Solo Portal de Tareas')
    };
    this.modalUsuario.set(true);
  }

  onCambioRolUsuario(nuevoRol: string): void {
    this.formUsuario.rol = nuevoRol;
    this.formUsuario.permisos =
      nuevoRol === 'Super Admin' ? 'Facturación, Tareas y Usuarios' : 'Solo Portal de Tareas';
  }

  guardarUsuario(): void {
    const nombre = this.formUsuario.nombre.trim();
    const email = this.formUsuario.email.trim();
    if (!nombre || !email) {
      this.notificar('Completa el nombre y el correo.');
      return;
    }

    this.guardandoUsuario.set(true);
    const actual = this.editandoUsuarioEmail();

    const peticion$ = actual
      ? this.portalService.actualizarUsuario(actual, {
          nombre,
          email,
          rol: this.formUsuario.rol,
          permisos: this.formUsuario.permisos
        })
      : this.portalService.crearUsuario({
          nombre,
          email,
          password: this.formUsuario.password.trim() || undefined,
          rol: this.formUsuario.rol,
          permisos: this.formUsuario.permisos
        });

    peticion$.subscribe({
      next: () => {
        this.guardandoUsuario.set(false);
        this.modalUsuario.set(false);
        this.notificar(actual ? 'Usuario actualizado en BD.' : 'Usuario creado en BD.');
        this.cargarUsuariosReales();
      },
      error: (err) => {
        this.guardandoUsuario.set(false);
        this.notificar('Error al guardar usuario: ' + (err?.error?.message || err.status));
      }
    });
  }

  borrarUsuario(u: DirectorioUsuarioItem): void {
    if (!confirm(`¿Eliminar al usuario "${u.nombre}" (${u.email})?`)) {
      return;
    }

    this.portalService.eliminarUsuario(u.email).subscribe({
      next: () => {
        this.notificar(`Usuario "${u.email}" eliminado.`);
        this.cargarUsuariosReales();
      },
      error: (err) => {
        this.notificar('Error al eliminar usuario: ' + (err?.error?.message || err.status));
      }
    });
  }

  abrirModalNuevaTarea(): void {
    this.cargarUsuariosReales();
    if (this.proyectosBackend().length > 0 && !this.formTarea.projectId) {
      this.formTarea.projectId = String(this.proyectosBackend()[0].id);
    }
    if (!this.formTarea.assignee && this.opcionesResponsables().length > 0) {
      this.formTarea.assignee = this.opcionesResponsables()[0].nombre;
    }
    this.formTarea.dueDate = this.ajustarAFechaHabil(this.formTarea.dueDate || '2026-12-10');
    this.modalNuevaTarea.set(true);
  }

  tareasPorEstado(estado: string): TaskItem[] {
    return this.tareasFiltradas().filter(t => t.status === estado);
  }

  onDragStart(id: string): void {
    this.draggedId = id;
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
  }

  onDrop(event: DragEvent, nuevoEstado: 'Por hacer' | 'En progreso' | 'Completado'): void {
    event.preventDefault();
    if (!this.draggedId) return;
    const tarea = this.tareas().find(t => t.id === this.draggedId);
    if (tarea) this.cambiarEstadoRapido(tarea, nuevoEstado);
    this.draggedId = null;
  }

  cambiarEstadoRapido(tarea: TaskItem, nuevoEstado: 'Por hacer' | 'En progreso' | 'Completado'): void {
    const estadoBackend =
      nuevoEstado === 'Completado' ? 'COMPLETADA' : nuevoEstado === 'En progreso' ? 'EN_PROGRESO' : 'PENDIENTE';

    this.portalService.actualizarEstadoTarea(tarea.id, estadoBackend).subscribe({
      next: () => {
        this.tareas.update(list => list.map(t => (t.id === tarea.id ? { ...t, status: nuevoEstado } : t)));
        this.notificar(`Estado actualizado en BD a "${nuevoEstado}"`);
      },
      error: (err) => {
        this.notificar('Error al actualizar estado en BD: ' + (err?.error?.message || err.status));
      }
    });
  }

  crearTarea(): void {
    const tituloLimpio = this.formTarea.title.trim();
    const proyectoId = this.formTarea.projectId.trim();
    if (!tituloLimpio || !proyectoId) {
      this.notificar('Selecciona un proyecto de la BD y escribe un título.');
      return;
    }

    this.guardandoTarea.set(true);
    const creadoPorUuid =
      this.usuario()?.id && this.usuario()!.id.length === 36 ? this.usuario()!.id : undefined;

    this.portalService
      .crearTarea(
        {
          proyectoId,
          titulo: tituloLimpio,
          descripcion: this.formTarea.description.trim(),
          estado: 'PENDIENTE',
          prioridad: this.formTarea.priority.toUpperCase(),
          orden: 0,
          fechaEntrega: this.ajustarAFechaHabil(this.formTarea.dueDate) || undefined
        },
        creadoPorUuid
      )
      .subscribe({
        next: () => {
          this.guardandoTarea.set(false);
          this.modalNuevaTarea.set(false);
          this.formTarea.title = '';
          this.formTarea.description = '';
          this.notificar('Tarea guardada en base de datos.');
          this.sincronizarConBackend();
        },
        error: (err) => {
          this.guardandoTarea.set(false);
          this.notificar('No se guardó en BD: ' + (err?.error?.message || err.status));
        }
      });
  }

  abrirDetalleTarea(t: TaskItem): void {
    this.cargarUsuariosReales();
    const guardados = this.leerComentariosGuardados(t.id);
    const commentsBase = guardados.length > 0 ? guardados : [...t.comments];
    this.tareaSeleccionada.set({
      ...t,
      dueDate: t.dueDate ? this.ajustarAFechaHabil(t.dueDate) : '',
      comments: commentsBase
    });
  }

  actualizarFechaTareaSeleccionada(nuevaFecha: string): void {
    const actual = this.tareaSeleccionada();
    if (!actual) return;
    this.tareaSeleccionada.set({ ...actual, dueDate: nuevaFecha });
  }

  guardarCambiosTarea(): void {
    const editada = this.tareaSeleccionada();
    if (!editada) return;

    const estadoBackend =
      editada.status === 'Completado'
        ? 'COMPLETADA'
        : editada.status === 'En progreso'
          ? 'EN_PROGRESO'
          : 'PENDIENTE';

    const fechaHabil = this.ajustarAFechaHabil(editada.dueDate);
    this.guardarComentariosLocal(editada.id, editada.comments);

    this.portalService
      .actualizarTarea(editada.id, {
        titulo: editada.title.trim(),
        descripcion: editada.description.trim(),
        estado: estadoBackend,
        proyectoId: editada.projectId,
        responsable: editada.assignee || '',
        fechaEntrega: fechaHabil || undefined
      })
      .subscribe({
        next: () => {
          this.tareaSeleccionada.set(null);
          this.notificar('Cambios guardados en base de datos.');
          this.sincronizarConBackend();
        },
        error: (err) => {
          this.notificar('Error al guardar cambios en BD: ' + (err?.error?.message || err.status));
        }
      });
  }

  eliminarTareaActual(): void {
    const actual = this.tareaSeleccionada();
    if (!actual) return;

    this.portalService.eliminarTarea(actual.id).subscribe({
      next: () => {
        if (isPlatformBrowser(this.platformId)) {
          localStorage.removeItem(this.claveComentarios(actual.id));
        }
        this.tareaSeleccionada.set(null);
        this.notificar('Tarea eliminada de la base de datos.');
        this.sincronizarConBackend();
      },
      error: (err) => {
        this.notificar('Error al eliminar en BD: ' + (err?.error?.message || err.status));
      }
    });
  }

  agregarComentario(): void {
    const actual = this.tareaSeleccionada();
    const texto = this.nuevoComentario.trim();
    if (!actual || !texto) return;

    const nuevoItem = {
      author: this.usuario()?.nombre || 'Usuario',
      text: texto,
      time: new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })
    };

    const actualizados = [...actual.comments, nuevoItem];
    this.guardarComentariosLocal(actual.id, actualizados);
    this.tareaSeleccionada.set({ ...actual, comments: actualizados });
    this.tareas.update(list =>
      list.map(t => (t.id === actual.id ? { ...t, comments: actualizados } : t))
    );
    this.nuevoComentario = '';
  }

  abrirModalFactura(): void {
    this.formFactura = { client: '', rfc: '', region: 'Empresas Centro', subtotal: 0 };
    this.modalFactura.set(true);
  }

  timbrarFactura(): void {
    const sub = Number(this.formFactura.subtotal) || 0;
    if (sub <= 0) return;

    const payloadFactura = {
      client: this.formFactura.client.trim(),
      rfc: this.formFactura.rfc.trim().toUpperCase(),
      region: this.formFactura.region,
      subtotal: sub,
      iva: sub * 0.16,
      total: sub * 1.16
    };

    this.portalService
      .ejecutarFacturaN8n({
        accion: 'EMITIR_FACTURA',
        solicitanteEmail: this.usuario()?.email || 'amin@correo.com',
        solicitanteRol: 'SUPER_ADMIN',
        payload: payloadFactura
      })
      .subscribe({
        next: () => {
          this.modalFactura.set(false);
          this.notificar('Factura enviada al backend / n8n.');
          this.cargarFacturasReales();
        },
        error: (err) => {
          this.notificar('Error al emitir factura en backend: ' + (err?.error?.message || err.status));
        }
      });
  }

  onSeleccionarArchivo(event: Event, tipo: 'excel' | 'zip'): void {
    const input = event.target as HTMLInputElement;
    const archivo = input.files && input.files.length > 0 ? input.files[0] : null;
    if (tipo === 'excel') {
      this.archivoExcel.set(archivo);
    } else {
      this.archivoZip.set(archivo);
    }
  }

  ejecutarFlujoArchivosN8n(): void {
    const excel = this.archivoExcel();
    const zip = this.archivoZip();

    if (!excel || !zip) {
      console.warn('⚠️ [n8n] Selecciona primero tanto el archivo Excel/CSV como el ZIP.');
      this.notificar('Selecciona ambos archivos antes de ejecutar.');
      return;
    }

    if (this.ejecutandoFlujoN8n()) {
      return;
    }

    this.ejecutandoFlujoN8n.set(true);

    const formData = new FormData();
    formData.append('excel', excel, excel.name);
    formData.append('zip', zip, zip.name);
    formData.append('solicitanteEmail', this.usuario()?.email || 'amin@correo.com');

    console.group('🚀 [n8n] Intento de conexión desde Facturación');
    console.log('URL destino:', this.n8nWebhookUrl);
    console.log('Excel adjunto:', excel.name, '| Tamaño:', excel.size, 'bytes');
    console.log('ZIP adjunto:', zip.name, '| Tamaño:', zip.size, 'bytes');

    this.portalService.enviarArchivosDirectoN8n(this.n8nWebhookUrl, formData).subscribe({
      next: (respuesta: ResultadoN8n | ResultadoN8n[]) => {
        console.log('✅ [n8n] CONEXIÓN EXITOSA — Webhook respondió correctamente.');
        console.log('Respuesta de n8n:', respuesta);
        console.groupEnd();
        this.procesarRespuestaN8n(respuesta);
        this.ejecutandoFlujoN8n.set(false);
        this.notificar('✅ Flujo ejecutado y resultados actualizados.');
      },
      error: (err) => {
        console.error('❌ [n8n] FALLÓ LA CONEXIÓN');
        console.error('HTTP Status:', err?.status);
        console.error('Status Text:', err?.statusText);
        console.error('URL solicitada:', err?.url);
        console.error('Detalle error:', err?.error || err?.message);
        console.groupEnd();
        this.ejecutandoFlujoN8n.set(false);
        this.notificar(`❌ Error de conexión con n8n (status ${err?.status || 'sin respuesta'}). Revisa la consola.`);
      }
    });
  }

 procesarRespuestaN8n(resp: ResultadoN8n | ResultadoN8n[]): void {
    const data = Array.isArray(resp) ? resp[0] : resp;
    if (!data) return;

    const esExpresionLiteral = (val: unknown): boolean => {
      if (typeof val !== 'string') return false;
      const trimmed = val.trim();
      return trimmed.startsWith('=') || trimmed.startsWith('{{');
    };

    const limpiarTexto = (val: unknown): string => {
      if (typeof val !== 'string') return '';
      const trimmed = val.trim();
      if (!trimmed || esExpresionLiteral(trimmed)) return '';
      return trimmed;
    };

    const toNum = (val: unknown): number => {
      if (esExpresionLiteral(val)) return 0;
      const n = Number(val);
      return Number.isFinite(n) ? n : 0;
    };

    let omitidos: OmitidoIvaCero[] = [];
    if (Array.isArray(data.omitidosIvaCero)) {
      omitidos = data.omitidosIvaCero;
    } else if (typeof data.omitidosIvaCero === 'string' && !esExpresionLiteral(data.omitidosIvaCero)) {
      try {
        const parsed = JSON.parse(data.omitidosIvaCero);
        if (Array.isArray(parsed)) {
          omitidos = parsed;
        }
      } catch {
        omitidos = [];
      }
    }

    const totalRegistrosExcel = toNum(data.totalRegistrosExcel);
    const totalOmitidosIvaCero =
      data.totalOmitidosIvaCero !== undefined && !esExpresionLiteral(data.totalOmitidosIvaCero)
        ? toNum(data.totalOmitidosIvaCero)
        : omitidos.length;
    const totalRegistrosProcesados = toNum(data.totalRegistrosProcesados);
    const totalPdfsAgregados = toNum(data.totalPdfsAgregados);
    const totalXmlsAgregados = toNum(data.totalXmlsAgregados);
    const totalArchivosEnZip = toNum(data.totalArchivosEnZip);
    const nombreArchivo = limpiarTexto(data.nombreArchivo);
    const carpetaPrincipal = limpiarTexto(data.carpetaPrincipal);

    this.resultadoN8n = {
      ...this.crearResultadoN8nVacio(),
      nombreArchivo,
      carpetaPrincipal,
      totalRegistrosExcel,
      totalOmitidosIvaCero,
      totalRegistrosProcesados,
      totalPdfsAgregados,
      totalXmlsAgregados,
      totalArchivosEnZip,
      omitidosIvaCero: omitidos
    };
    this.omitidosIvaCero = omitidos;

    if (
      data.zipBase64 &&
      typeof data.zipBase64 === 'string' &&
      !esExpresionLiteral(data.zipBase64)
    ) {
      this.historialZips = [
        {
          nombreArchivo: nombreArchivo || 'archivo.zip',
          carpetaPrincipal,
          totalArchivosEnZip,
          totalRegistrosProcesados,
          fechaEjecucion: new Date().toLocaleString('es-MX'),
          zipBase64: data.zipBase64,
          zipMimeType: limpiarTexto(data.zipMimeType) || 'application/zip'
        },
        ...this.historialZips
      ];
    }

    this.guardarEstadoN8n();
  }
  descargarZip(item: ZipDescargable): void {
    if (!item.zipBase64 || !isPlatformBrowser(this.platformId)) return;

    const byteCharacters = atob(item.zipBase64);
    const byteNumbers = new Array(byteCharacters.length);
    for (let i = 0; i < byteCharacters.length; i++) {
      byteNumbers[i] = byteCharacters.charCodeAt(i);
    }
    const byteArray = new Uint8Array(byteNumbers);
    const blob = new Blob([byteArray], { type: item.zipMimeType || 'application/zip' });

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = item.nombreArchivo || 'archivo.zip';
    a.click();
    URL.revokeObjectURL(url);
  }

  cerrarSesion(): void {
    if (isPlatformBrowser(this.platformId)) {
      localStorage.removeItem('efectivaleUser');
    }
    this.router.navigate(['/login']);
  }
}