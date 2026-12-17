import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges, signal } from '@angular/core';
import { CommonModule } from '@angular/common';

interface DiaCelda {
  fechaIso: string;
  diaMes: number;
  enMesActual: boolean;
  esFinDeSemana: boolean;
  esHoy: boolean;
}

@Component({
  selector: 'app-date-picker',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="dp-box">
      <button type="button" class="dp-btn" (click)="abrirPopup()">
        <span
          class="dp-label"
          [style.color]="value ? '#0F172A' : '#475569'"
        >
          {{ value ? formatearFecha(value) : 'Elegir fecha hábil' }}
        </span>
        <span class="dp-cal-ico">📅</span>
      </button>

      @if (abierto()) {
        <div class="dp-overlay" (click)="cerrarPopup()">
          <div class="dp-card" (click)="$event.stopPropagation()">
            <div class="dp-top">
              <button type="button" class="dp-arrow" (click)="cambiarMes(-1)">‹</button>
              <span class="dp-month">{{ tituloMes() }}</span>
              <button type="button" class="dp-arrow" (click)="cambiarMes(1)">›</button>
            </div>

            <div class="dp-days-head">
              <span>L</span>
              <span>M</span>
              <span>M</span>
              <span>J</span>
              <span>V</span>
              <span class="wk-head">S</span>
              <span class="wk-head">D</span>
            </div>

            <div class="dp-days-grid">
              @for (d of dias(); track d.fechaIso) {
                <button
                  type="button"
                  class="dp-cell"
                  [class.other]="!d.enMesActual"
                  [class.wk]="d.esFinDeSemana"
                  [class.today]="d.esHoy"
                  [class.active]="d.fechaIso === value && !d.esFinDeSemana"
                  [disabled]="d.esFinDeSemana"
                  [title]="d.esFinDeSemana ? 'Sábado y domingo bloqueados' : d.fechaIso"
                  (click)="elegirDia(d)"
                >
                  {{ d.diaMes }}
                </button>
              }
            </div>

            <div class="dp-bottom">
              <span class="dp-hint">Sáb y Dom bloqueados</span>
              <div class="dp-actions">
                <button type="button" class="dp-act" (click)="borrarFecha()">Borrar</button>
                <button type="button" class="dp-act red" (click)="elegirHoyHabil()">Hoy</button>
              </div>
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .dp-box {
      position: relative;
      width: 100%;
    }
    .dp-btn {
      width: 100%;
      height: 38px;
      padding: 0 0.7rem;
      border-radius: 10px;
      border: 1px solid #CBD5E1;
      background: #FFFFFF;
      color: #0F172A;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.4rem;
      font-size: 0.78rem;
      font-weight: 500;
      cursor: pointer;
    }
    .dp-btn:hover {
      border-color: #C8102E;
    }
    .dp-label {
      color: #0F172A;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .dp-cal-ico {
      font-size: 0.85rem;
      flex-shrink: 0;
    }
    .dp-overlay {
      position: fixed;
      inset: 0;
      background: rgba(15, 23, 42, 0.28);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 9999;
      padding: 1rem;
    }
    .dp-card {
      width: 296px;
      max-width: 100%;
      background: #FFFFFF;
      border: 1px solid #E2E8F0;
      border-radius: 16px;
      padding: 0.9rem;
      box-shadow: 0 20px 44px rgba(15, 23, 42, 0.25);
    }
    .dp-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 0.7rem;
    }
    .dp-month {
      font-size: 0.88rem;
      font-weight: 700;
      color: #0F172A;
      text-transform: capitalize;
    }
    .dp-arrow {
      width: 30px;
      height: 30px;
      border-radius: 8px;
      background: #F1F5F9;
      color: #334155;
      font-size: 1.05rem;
      font-weight: 700;
      cursor: pointer;
    }
    .dp-arrow:hover {
      background: #E2E8F0;
    }
    .dp-days-head {
      display: grid;
      grid-template-columns: repeat(7, 1fr);
      text-align: center;
      font-size: 0.72rem;
      font-weight: 700;
      color: #64748B;
      margin-bottom: 0.4rem;
    }
    .wk-head {
      color: #CBD5E1;
    }
    .dp-days-grid {
      display: grid;
      grid-template-columns: repeat(7, 1fr);
      gap: 0.25rem;
    }
    .dp-cell {
      height: 34px;
      border-radius: 9px;
      font-size: 0.78rem;
      font-weight: 600;
      background: #FFFFFF;
      color: #0F172A;
      cursor: pointer;
    }
    .dp-cell:hover:not(:disabled) {
      background: #FFF1F3;
      color: #C8102E;
    }
    .dp-cell.other {
      color: #94A3B8;
      font-weight: 400;
    }
    .dp-cell.today {
      border: 1px solid #C8102E;
    }
    .dp-cell.active {
      background: #C8102E !important;
      color: #FFFFFF !important;
    }
    .dp-cell.wk,
    .dp-cell:disabled {
      background: #F8FAFC;
      color: #CBD5E1;
      text-decoration: line-through;
      cursor: not-allowed;
    }
    .dp-bottom {
      margin-top: 0.75rem;
      padding-top: 0.6rem;
      border-top: 1px solid #F1F5F9;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.5rem;
    }
    .dp-hint {
      font-size: 0.7rem;
      color: #94A3B8;
    }
    .dp-actions {
      display: flex;
      gap: 0.65rem;
    }
    .dp-act {
      background: transparent;
      font-size: 0.76rem;
      font-weight: 600;
      color: #475569;
      cursor: pointer;
    }
    .dp-act.red {
      color: #C8102E;
    }
  `]
})
export class DatePickerComponent implements OnChanges {
  @Input() value = '';
  @Output() valueChange = new EventEmitter<string>();

  abierto = signal(false);
  anio = signal(new Date().getFullYear());
  mes = signal(new Date().getMonth());

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['value'] && this.value) {
      const partes = this.value.slice(0, 10).split('-').map(Number);
      if (partes.length === 3 && !partes.some(isNaN)) {
        this.anio.set(partes[0]);
        this.mes.set(partes[1] - 1);
      }
    }
  }

  abrirPopup(): void {
    if (this.value) {
      const partes = this.value.slice(0, 10).split('-').map(Number);
      if (partes.length === 3 && !partes.some(isNaN)) {
        this.anio.set(partes[0]);
        this.mes.set(partes[1] - 1);
      }
    }
    this.abierto.set(true);
  }

  cerrarPopup(): void {
    this.abierto.set(false);
  }

  cambiarMes(delta: number): void {
    let m = this.mes() + delta;
    let a = this.anio();
    if (m < 0) {
      m = 11;
      a -= 1;
    } else if (m > 11) {
      m = 0;
      a += 1;
    }
    this.mes.set(m);
    this.anio.set(a);
  }

  tituloMes(): string {
    const fecha = new Date(this.anio(), this.mes(), 1);
    return fecha.toLocaleDateString('es-MX', { month: 'long', year: 'numeric' });
  }

  dias(): DiaCelda[] {
    const a = this.anio();
    const m = this.mes();
    const primero = new Date(a, m, 1);
    const offset = (primero.getDay() + 6) % 7;
    const inicio = new Date(a, m, 1 - offset);
    const hoyStr = this.aIso(new Date());

    const lista: DiaCelda[] = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate() + i);
      const dow = d.getDay();
      const iso = this.aIso(d);
      lista.push({
        fechaIso: iso,
        diaMes: d.getDate(),
        enMesActual: d.getMonth() === m,
        esFinDeSemana: dow === 0 || dow === 6,
        esHoy: iso === hoyStr
      });
    }
    return lista;
  }

  elegirDia(d: DiaCelda): void {
    if (d.esFinDeSemana) return;
    this.value = d.fechaIso;
    this.valueChange.emit(d.fechaIso);
    this.abierto.set(false);
  }

  borrarFecha(): void {
    this.value = '';
    this.valueChange.emit('');
    this.abierto.set(false);
  }

  elegirHoyHabil(): void {
    const d = new Date();
    while (d.getDay() === 0 || d.getDay() === 6) {
      d.setDate(d.getDate() + 1);
    }
    const iso = this.aIso(d);
    this.anio.set(d.getFullYear());
    this.mes.set(d.getMonth());
    this.value = iso;
    this.valueChange.emit(iso);
    this.abierto.set(false);
  }

  formatearFecha(iso: string): string {
    const partes = iso.slice(0, 10).split('-').map(Number);
    if (partes.length !== 3 || partes.some(isNaN)) return iso;
    const d = new Date(partes[0], partes[1] - 1, partes[2]);
    return d.toLocaleDateString('es-MX', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  }

  private aIso(d: Date): string {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }
}