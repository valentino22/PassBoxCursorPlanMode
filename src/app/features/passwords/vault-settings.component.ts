import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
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

  protected readonly busy = signal(false);
  protected readonly message = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);

  protected readonly form: FormGroup = this.fb.group({
    autoLockMinutes: [
      5,
      [Validators.required, Validators.min(1), Validators.max(120)]
    ]
  });

  constructor() {
    effect(() => {
      const config = this.vaultService.configSignal();
      this.form.patchValue(config);
    });
  }

  protected async onSave(): Promise<void> {
    if (this.form.invalid || this.busy()) {
      this.form.markAllAsTouched();
      return;
    }

    this.busy.set(true);
    this.message.set(null);
    this.error.set(null);

    const config = this.form.value as VaultConfig;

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

  protected async onClearAll(): Promise<void> {
    if (this.busy()) {
      return;
    }
    const confirmed = window.confirm(
      'This will erase all vault data. Continue?'
    );
    if (!confirmed) {
      return;
    }
    this.busy.set(true);
    this.message.set(null);
    this.error.set(null);
    try {
      await this.vaultService.clearAll();
      this.message.set('Vault cleared. You need to create a new password.');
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
}

