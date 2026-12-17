import { Component, OnDestroy, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { PortalService } from '../services/portal.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="auth-screen">
      <div class="auth-card fade-in">
        <div class="brand-header">
          <div class="brand-left">
            <span class="brand-logo">EFECTIVALE</span>
            <span class="brand-sub">Portal Corporativo</span>
          </div>
          <span class="secure-badge">Acceso Seguro</span>
        </div>

        @if (mensajeError()) {
          <div class="alert-error">{{ mensajeError() }}</div>
        }

        @if (paso() === 'email') {
          <div>
            <div class="heading-box">
              <h1>{{ modoRecuperacion() ? 'Recuperar contraseña' : 'Iniciar sesión' }}</h1>
              <p>
                @if (modoRecuperacion()) {
                  Ingresa tu correo para enviarte un token de 6 dígitos y restablecer tu acceso.
                } @else {
                  Ingresa tu correo y contraseña. Usa <strong>amin&#64;correo.com</strong> para Super Admin o cualquier otro correo para Usuario Normal.
                }
              </p>
            </div>

            <form (ngSubmit)="enviarCorreo()" class="form-stack">
              <div class="field-group">
                <label for="emailInput">Correo electrónico</label>
                <input
                  id="emailInput"
                  type="email"
                  name="email"
                  [(ngModel)]="email"
                  required
                  placeholder="amin@correo.com"
                />
              </div>

              @if (!modoRecuperacion()) {
                <div class="field-group">
                  <label for="passInput">Contraseña</label>
                  <input
                    id="passInput"
                    type="password"
                    name="password"
                    [(ngModel)]="password"
                    required
                    placeholder="Ingresa tu contraseña"
                  />
                </div>
              }

              <div class="role-row">
                <span class="role-hint">
                  Rol por correo:
                  <strong [class.text-crimson]="rolDetectado() === 'Super Admin'">{{ rolDetectado() }}</strong>
                </span>
                <button type="button" class="link-crimson" (click)="toggleRecuperacion()">
                  {{ modoRecuperacion() ? 'Volver a iniciar sesión' : 'Recuperar contraseña' }}
                </button>
              </div>

              <button type="submit" class="btn-crimson" [disabled]="cargando()">
                {{ cargando() ? 'Procesando...' : (modoRecuperacion() ? 'Enviar token de recuperación' : 'Continuar y validar token →') }}
              </button>
            </form>
          </div>
        }

        @if (paso() === 'token') {
          <div>
            <button type="button" class="back-btn" (click)="volverACorreo()">← Cambiar correo</button>

            <h2 class="step-title">Validar token</h2>
            <p class="step-sub">
              Enviamos un código de 6 dígitos a <strong>{{ email }}</strong>.
            </p>

            <div class="demo-box">
              <div>
                <span>Código demo:</span>
                <strong class="demo-code">{{ codigoDemo() }}</strong>
              </div>
              <button type="button" class="link-crimson" (click)="autocompletarToken()">Autocompletar</button>
            </div>

            <form (ngSubmit)="validarToken()" class="form-stack">
              <div class="otp-grid">
                @for (d of digitos; track $index) {
                  <input
                    type="text"
                    maxlength="1"
                    inputmode="numeric"
                    class="otp-box"
                    [name]="'otp_' + $index"
                    [(ngModel)]="digitos[$index]"
                    (input)="onDigitInput($event, $index)"
                    (keydown)="onDigitKeydown($event, $index)"
                    (paste)="onDigitPaste($event)"
                    required
                  />
                }
              </div>

              @if (modoRecuperacion()) {
                <div class="field-group">
                  <label for="nuevaPassInput">Nueva contraseña</label>
                  <input
                    id="nuevaPassInput"
                    type="password"
                    name="nuevaPassword"
                    [(ngModel)]="nuevaPassword"
                    placeholder="Escribe tu nueva contraseña"
                    required
                  />
                </div>
              }

              <div class="role-row">
                <span class="role-hint">Vigencia: <strong>{{ formatoTiempo() }}</strong></span>
                <button type="button" class="link-crimson" (click)="generarNuevoToken()">Reenviar token</button>
              </div>

              <button type="submit" class="btn-crimson" [disabled]="cargando()">
                {{ cargando() ? 'Validando...' : '✓ Validar token e ingresar' }}
              </button>
            </form>
          </div>
        }
      </div>
    </div>
  `,
  styles: [`
    .auth-screen {
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 1.5rem;
      background: var(--canvas);
    }
    .auth-card {
      width: 100%;
      max-width: 430px;
      background: #FFFFFF;
      border-radius: 16px;
      border: 1px solid rgba(226, 232, 240, 0.9);
      box-shadow: var(--shadow-float);
      padding: 2rem;
    }
    .brand-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding-bottom: 1.25rem;
      margin-bottom: 1.5rem;
      border-bottom: 1px solid #F1F5F9;
    }
    .brand-left {
      display: flex;
      align-items: center;
      gap: 0.65rem;
    }
    .brand-logo {
      font-family: 'Plus Jakarta Sans', sans-serif;
      font-weight: 800;
      font-size: 1.25rem;
      letter-spacing: -0.02em;
      color: var(--crimson);
    }
    .brand-sub {
      font-size: 0.7rem;
      font-weight: 500;
      color: #94A3B8;
      border-left: 1px solid #E2E8F0;
      padding-left: 0.65rem;
    }
    .secure-badge {
      font-size: 0.7rem;
      font-weight: 500;
      color: #64748B;
      background: #F8FAFC;
      border: 1px solid #E2E8F0;
      padding: 0.2rem 0.6rem;
      border-radius: 999px;
    }
    .heading-box {
      margin-bottom: 1.25rem;
    }
    .heading-box h1, .step-title {
      font-size: 1.25rem;
      font-weight: 700;
      color: #0F172A;
    }
    .heading-box p, .step-sub {
      font-size: 0.78rem;
      color: #64748B;
      margin-top: 0.3rem;
      line-height: 1.45;
    }
    .form-stack {
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }
    .field-group {
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
    }
    .field-group label {
      font-size: 0.78rem;
      font-weight: 600;
      color: #334155;
    }
    .field-group input {
      width: 100%;
      padding: 0.65rem 0.85rem;
      font-size: 0.875rem;
    }
    .role-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 0.78rem;
    }
    .role-hint {
      color: #64748B;
    }
    .text-crimson {
      color: var(--crimson);
    }
    .link-crimson {
      background: transparent;
      color: var(--crimson);
      font-weight: 600;
      font-size: 0.78rem;
      padding: 0;
    }
    .link-crimson:hover {
      color: var(--crimson-hover);
      text-decoration: underline;
    }
    .btn-crimson {
      width: 100%;
      padding: 0.7rem 1rem;
      border-radius: 12px;
      background: var(--crimson);
      color: #FFFFFF;
      font-weight: 600;
      font-size: 0.875rem;
    }
    .btn-crimson:hover:not(:disabled) {
      background: var(--crimson-hover);
    }
    .back-btn {
      background: transparent;
      color: #64748B;
      font-size: 0.78rem;
      font-weight: 600;
      padding: 0;
      margin-bottom: 1rem;
    }
    .back-btn:hover {
      color: #0F172A;
    }
    .demo-box {
      margin: 1rem 0 1.25rem;
      padding: 0.65rem 0.85rem;
      border-radius: 12px;
      background: var(--canvas);
      border: 1px solid #E2E8F0;
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 0.78rem;
      color: #475569;
    }
    .demo-code {
      font-family: monospace;
      font-size: 0.9rem;
      color: var(--crimson);
      letter-spacing: 0.15em;
      margin-left: 0.4rem;
    }
    .otp-grid {
      display: grid;
      grid-template-columns: repeat(6, minmax(0, 1fr));
      gap: 0.4rem;
      width: 100%;
    }
    .otp-box {
      width: 100%;
      min-width: 0;
      height: 2.85rem;
      padding: 0;
      text-align: center;
      font-family: 'Plus Jakarta Sans', sans-serif;
      font-size: 1.05rem;
      font-weight: 700;
    }
    .alert-error {
      background: var(--crimson-soft);
      color: var(--crimson);
      border: 1px solid var(--crimson-border);
      border-radius: 10px;
      padding: 0.65rem 0.85rem;
      font-size: 0.78rem;
      margin-bottom: 1rem;
    }
  `]
})
export class LoginComponent implements OnDestroy {
  private portalService = inject(PortalService);
  private router = inject(Router);
  private platformId = inject(PLATFORM_ID);

  email = 'amin@correo.com';
  password = '••••••••••••';
  nuevaPassword = '';
  digitos: string[] = ['', '', '', '', '', ''];

  paso = signal<'email' | 'token'>('email');
  modoRecuperacion = signal(false);
  cargando = signal(false);
  mensajeError = signal('');
  codigoDemo = signal('482910');
  segundosRestantes = signal(120);
  private timerId: any = null;

  rolDetectado = computed(() =>
    this.email.trim().toLowerCase() === 'amin@correo.com' ? 'Super Admin' : 'Usuario Normal'
  );

  formatoTiempo = computed(() => {
    const s = this.segundosRestantes();
    const min = String(Math.floor(s / 60)).padStart(2, '0');
    const sec = String(s % 60).padStart(2, '0');
    return `${min}:${sec}`;
  });

  ngOnDestroy(): void {
    if (this.timerId) clearInterval(this.timerId);
  }

  toggleRecuperacion(): void {
    this.modoRecuperacion.update(v => !v);
    this.mensajeError.set('');
  }

  enviarCorreo(): void {
    const cleanEmail = this.email.trim().toLowerCase();
    if (!cleanEmail) return;

    this.mensajeError.set('');
    this.cargando.set(true);

    this.portalService.solicitarToken(cleanEmail).subscribe({
      next: (resp) => {
        this.cargando.set(false);
        const tokenBackend = resp?.token || String(Math.floor(100000 + Math.random() * 900000));
        this.codigoDemo.set(String(tokenBackend));
        this.iniciarTemporizador();
        this.paso.set('token');
      },
      error: () => {
        this.cargando.set(false);
        this.generarNuevoToken();
        this.paso.set('token');
      }
    });
  }

  generarNuevoToken(): void {
    this.codigoDemo.set(String(Math.floor(100000 + Math.random() * 900000)));
    this.digitos = ['', '', '', '', '', ''];
    this.iniciarTemporizador();
  }

  private iniciarTemporizador(): void {
    if (this.timerId) clearInterval(this.timerId);
    this.segundosRestantes.set(120);
    if (!isPlatformBrowser(this.platformId)) return;

    this.timerId = setInterval(() => {
      this.segundosRestantes.update(v => {
        if (v <= 1) {
          clearInterval(this.timerId);
          return 0;
        }
        return v - 1;
      });
    }, 1000);
  }

  volverACorreo(): void {
    if (this.timerId) clearInterval(this.timerId);
    this.paso.set('email');
    this.mensajeError.set('');
  }

  autocompletarToken(): void {
    this.digitos = this.codigoDemo().split('').slice(0, 6);
  }

  onDigitInput(event: Event, index: number): void {
    const input = event.target as HTMLInputElement;
    const val = input.value.replace(/\D/g, '').slice(0, 1);
    this.digitos[index] = val;
    input.value = val;
    if (val && index < 5) {
      const next = input.parentElement?.querySelectorAll('input')[index + 1] as HTMLInputElement;
      next?.focus();
    }
  }

  onDigitKeydown(event: KeyboardEvent, index: number): void {
    if (event.key === 'Backspace' && !this.digitos[index] && index > 0) {
      const input = event.target as HTMLInputElement;
      const prev = input.parentElement?.querySelectorAll('input')[index - 1] as HTMLInputElement;
      prev?.focus();
    }
  }

  onDigitPaste(event: ClipboardEvent): void {
    event.preventDefault();
    const pasted = (event.clipboardData?.getData('text') || '').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    pasted.split('').forEach((ch, idx) => {
      this.digitos[idx] = ch;
    });
  }

  validarToken(): void {
    const code = this.digitos.join('');
    if (code.length < 6) {
      this.mensajeError.set('Ingresa los 6 dígitos del token.');
      return;
    }
    if (code !== this.codigoDemo()) {
      this.mensajeError.set('Token inválido. Usa el código demo o haz clic en Autocompletar.');
      return;
    }

    const cleanEmail = this.email.trim().toLowerCase();
    const isSuperAdmin = cleanEmail === 'amin@correo.com';
    const localName = cleanEmail.split('@')[0] || 'usuario';
    const displayName = isSuperAdmin
      ? 'Amin Admin'
      : localName.charAt(0).toUpperCase() + localName.slice(1);

    const sessionUser = {
      id: isSuperAdmin ? '1' : String(Date.now()),
      nombre: displayName,
      email: cleanEmail,
      rol: isSuperAdmin ? 'SUPER_ADMIN' : 'USUARIO_NORMAL',
      rolLabel: isSuperAdmin ? 'Super Admin' : 'Usuario Normal',
      iniciales: displayName.slice(0, 2).toUpperCase()
    };

    if (isPlatformBrowser(this.platformId)) {
      localStorage.setItem('efectivaleUser', JSON.stringify(sessionUser));
    }
    if (this.timerId) clearInterval(this.timerId);
    this.router.navigate(['/dashboard']);
  }
}