import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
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
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { startWith } from 'rxjs';
import { VaultService } from '../../core/vault/vault.service';

type MasterMode = 'setup' | 'unlock';
type PasswordStrength = 'empty' | 'weak' | 'medium' | 'strong';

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
  protected readonly showPassword = signal(false);
  protected readonly showConfirm = signal(false);

  protected readonly form: FormGroup = this.fb.group({
    password: ['', [Validators.required, Validators.minLength(8)]],
    confirm: ['']
  });

  private readonly passwordValue = toSignal(
    (this.form.get('password') as AbstractControl).valueChanges.pipe(
      startWith(this.form.get('password')?.value ?? '')
    ),
    { initialValue: this.form.get('password')?.value ?? '' }
  );

  protected readonly passwordStrength = computed<PasswordStrength>(() =>
    this.evaluateStrength((this.passwordValue() as string) ?? '')
  );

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
    effect(() => {
      if (this.mode() === 'unlock') {
        this.showConfirm.set(false);
      }
    });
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
      this.showPassword.set(false);
      this.showConfirm.set(false);
    }
  }

  protected heading(): string {
    return this.mode() === 'setup'
      ? 'Create Your Master Password'
      : 'Welcome Back';
  }

  protected description(): string {
    return this.mode() === 'setup'
      ? 'Choose a strong, memorable password. Only you can unlock your vault.'
      : 'Unlock your vault to continue managing your passwords securely.';
  }

  protected helperText(): string {
    return this.mode() === 'setup'
      ? 'We cannot recover your master password. Store it securely.'
      : 'Forgotten your password? Clearing data in settings will remove the vault permanently.';
  }

  protected passwordAutocomplete(): string {
    return this.mode() === 'setup' ? 'new-password' : 'current-password';
  }

  protected toggleVisibility(field: 'password' | 'confirm'): void {
    if (field === 'password') {
      this.showPassword.update((value) => !value);
      return;
    }
    this.showConfirm.update((value) => !value);
  }

  protected passwordStrengthLabel(): string {
    switch (this.passwordStrength()) {
      case 'weak':
        return 'Weak';
      case 'medium':
        return 'Medium';
      case 'strong':
        return 'Strong';
      default:
        return 'Start typing';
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

  private evaluateStrength(value: string): PasswordStrength {
    const password = value ?? '';
    if (!password) {
      return 'empty';
    }
    const lengthScore = password.length >= 12 ? 2 : password.length >= 8 ? 1 : 0;
    const hasUpper = /[A-Z]/.test(password);
    const hasLower = /[a-z]/.test(password);
    const hasDigit = /\d/.test(password);
    const hasSymbol = /[^A-Za-z0-9]/.test(password);
    const complexity =
      Number(hasUpper && hasLower) + Number(hasDigit) + Number(hasSymbol);
    const totalScore = lengthScore + complexity;
    if (totalScore <= 1) {
      return 'weak';
    }
    if (totalScore <= 3) {
      return 'medium';
    }
    return 'strong';
  }
}


