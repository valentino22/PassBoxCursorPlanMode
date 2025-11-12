import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  signal
} from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators
} from '@angular/forms';
import { Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { VaultService } from '../../core/vault/vault.service';

type MasterMode = 'setup' | 'unlock';

@Component({
  standalone: true,
  selector: 'app-master-password',
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './master-password.component.html',
  styleUrl: './master-password.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class MasterPasswordComponent {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly vaultService = inject(VaultService);

  protected readonly mode = signal<MasterMode>('unlock');
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form: FormGroup = this.fb.group({
    password: ['', [Validators.required, Validators.minLength(8)]],
    confirm: ['']
  });

  constructor() {
    void this.resolveMode();
    effect(() => {
      if (this.mode() === 'unlock') {
        this.form.get('confirm')?.setValidators(null);
      } else {
        this.form
          .get('confirm')
          ?.setValidators([Validators.required, this.matchValidator()]);
      }
      this.form.get('confirm')?.updateValueAndValidity();
    });
    const passwordControl = this.form.get('password');
    passwordControl
      ?.valueChanges.pipe(takeUntilDestroyed())
      .subscribe(() =>
        this.form.get('confirm')?.updateValueAndValidity()
      );
  }

  protected async onSubmit(): Promise<void> {
    if (this.form.invalid || this.busy()) {
      this.form.markAllAsTouched();
      return;
    }

    this.busy.set(true);
    this.error.set(null);

    const password = this.form.get('password')?.value as string;

    try {
      if (this.mode() === 'setup') {
        await this.vaultService.initializeMasterPassword(password);
      } else {
        await this.vaultService.unlock(password);
      }
      await this.router.navigateByUrl('/vault');
    } catch (error) {
      this.error.set(
        error instanceof Error
          ? error.message
          : 'Unable to unlock vault'
      );
    } finally {
      this.busy.set(false);
      this.form.reset();
    }
  }

  private async resolveMode(): Promise<void> {
    if (this.vaultService.isUnlocked()) {
      await this.router.navigateByUrl('/vault');
      return;
    }
    const initialized = await this.vaultService.hasStoredVault();
    this.mode.set(initialized ? 'unlock' : 'setup');
  }

  private matchValidator(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const password = this.form.get('password')?.value as string;
      const confirm = control.value as string;
      return password === confirm ? null : { mismatch: true };
    };
  }
}

