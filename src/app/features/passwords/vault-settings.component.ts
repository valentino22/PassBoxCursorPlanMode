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
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  Validators
} from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { startWith } from 'rxjs';
import { VaultService } from '../../core/vault/vault.service';
import { VaultConfig } from '../../shared/models/vault-config.model';

@Component({
  standalone: true,
  selector: 'app-vault-settings',
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './vault-settings.component.html',
  styleUrl: './vault-settings.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class VaultSettingsComponent {
  private readonly fb = inject(FormBuilder);
  private readonly vaultService = inject(VaultService);
  private readonly presetDurations = [1, 5, 15, 30, 60];
  private readonly defaultCustomAutoLock = 10;

  protected readonly busy = signal(false);
  protected readonly message = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly clearDialogStep = signal<0 | 1 | 2>(0);
  protected readonly deletePhrase = signal('');
  protected readonly autoLockSelectValue = signal<string>('15');

  protected readonly form: FormGroup = this.fb.group({
    autoLockMinutes: [
      5,
      [Validators.required, Validators.min(1), Validators.max(120)]
    ],
    biometricUnlockEnabled: [false]
  });

  protected readonly autoLockOptions = [...this.presetDurations];
  protected readonly isCustomAutoLock = computed(
    () => this.autoLockSelectValue() === 'custom'
  );
  protected readonly confirmDisabled = computed(
    () =>
      this.deletePhrase().trim().toUpperCase() !== 'DELETE' || this.busy()
  );

  constructor() {
    effect(() => {
      const config = this.vaultService.configSignal();
      this.form.patchValue(config);
      this.syncAutoLockSelect(config.autoLockMinutes);
    });
    const control = this.form.get('autoLockMinutes');
    control
      ?.valueChanges.pipe(
        startWith(control.value),
        takeUntilDestroyed()
      )
      .subscribe((value) => this.syncAutoLockSelect(value as number));
  }

  protected async onSave(): Promise<void> {
    if (this.form.invalid || this.busy()) {
      this.form.markAllAsTouched();
      return;
    }

    this.busy.set(true);
    this.message.set(null);
    this.error.set(null);

    const config = this.form.getRawValue() as VaultConfig;

    try {
      await this.vaultService.updateConfig(config);
      this.message.set('Settings saved.');
    } catch (error) {
      this.error.set(
        error instanceof Error
          ? error.message
          : 'Unable to save settings'
      );
    } finally {
      this.busy.set(false);
    }
  }

  protected startClearFlow(): void {
    if (this.busy()) {
      return;
    }
    this.message.set(null);
    this.error.set(null);
    this.deletePhrase.set('');
    this.clearDialogStep.set(1);
  }

  protected goToFinalClearStep(): void {
    this.deletePhrase.set('');
    this.clearDialogStep.set(2);
  }

  protected goBackToSummary(): void {
    if (this.busy()) {
      return;
    }
    this.deletePhrase.set('');
    this.clearDialogStep.set(1);
  }

  protected cancelClearFlow(): void {
    if (this.busy()) {
      return;
    }
    this.clearDialogStep.set(0);
    this.deletePhrase.set('');
  }

  protected onDeletePhraseInput(event: Event): void {
    const value = (event.target as HTMLInputElement | null)?.value ?? '';
    this.deletePhrase.set(value);
  }

  protected async confirmClearFlow(): Promise<void> {
    if (this.confirmDisabled()) {
      return;
    }
    this.busy.set(true);
    this.message.set(null);
    this.error.set(null);
    try {
      await this.vaultService.clearAll();
      this.message.set(
        'Vault cleared. You need to create a new password.'
      );
      this.clearDialogStep.set(0);
      this.deletePhrase.set('');
    } catch (error) {
      this.error.set(
        error instanceof Error
          ? error.message
          : 'Unable to clear vault'
      );
    } finally {
      this.busy.set(false);
    }
  }

  protected onAutoLockSelect(event: Event): void {
    const select = event.target as HTMLSelectElement | null;
    const value = select?.value ?? '';
    if (value === 'custom') {
      if (!this.isCustomAutoLock()) {
        const control = this.form.get('autoLockMinutes');
        control?.setValue(this.defaultCustomAutoLock);
        control?.markAsDirty();
      }
      return;
    }
    const minutes = Number(value);
    if (Number.isNaN(minutes)) {
      return;
    }
    const control = this.form.get('autoLockMinutes');
    control?.setValue(minutes);
    control?.markAsDirty();
  }

  private syncAutoLockSelect(value: unknown): void {
    const minutes = Number(value ?? this.defaultCustomAutoLock);
    if (this.presetDurations.includes(minutes)) {
      this.autoLockSelectValue.set(minutes.toString());
      return;
    }
    this.autoLockSelectValue.set('custom');
  }
}

