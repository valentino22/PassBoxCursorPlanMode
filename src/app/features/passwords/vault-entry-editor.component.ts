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
  Validators
} from '@angular/forms';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { map, startWith } from 'rxjs';
import { VaultService } from '../../core/vault/vault.service';
import { VaultEntry } from '../../shared/models/vault-entry.model';

type PasswordStrength = 'empty' | 'weak' | 'medium' | 'strong';

@Component({
  standalone: true,
  selector: 'app-vault-entry-editor',
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './vault-entry-editor.component.html',
  styleUrl: './vault-entry-editor.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class VaultEntryEditorComponent {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly vaultService = inject(VaultService);

  private readonly entryId = toSignal(
    this.route.paramMap.pipe(map((params) => params.get('id'))),
    { initialValue: null }
  );

  private copyTimeout: ReturnType<typeof setTimeout> | null = null;

  protected readonly showPassword = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly copyStatus = signal<'idle' | 'success' | 'error'>(
    'idle'
  );

  protected readonly form: FormGroup = this.fb.group({
    title: ['', [Validators.required]],
    username: ['', [Validators.required]],
    password: ['', [Validators.required, Validators.minLength(8)]],
    url: [''],
    notes: ['']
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

  protected readonly existingEntry = computed(() => {
    const id = this.entryId();
    if (!id) {
      return undefined;
    }
    return this.vaultService.getEntry(id);
  });

  protected readonly editing = computed(() => !!this.existingEntry());

  constructor() {
    effect(() => {
      const entry = this.existingEntry();
      if (!entry) {
        return;
      }
      this.form.patchValue({
        title: entry.title,
        username: entry.username,
        password: entry.password,
        url: entry.url ?? '',
        notes: entry.notes ?? ''
      });
    });
  }

  protected togglePassword(): void {
    this.showPassword.update((value) => !value);
  }

  protected async onCopyUsername(): Promise<void> {
    const username = (this.form.get('username')?.value ?? '').trim();
    if (!username) {
      this.setCopyStatus('error');
      return;
    }
    if (!navigator?.clipboard?.writeText) {
      this.setCopyStatus('error');
      return;
    }
    try {
      await navigator.clipboard.writeText(username);
      this.setCopyStatus('success');
    } catch {
      this.setCopyStatus('error');
    }
  }

  protected onGeneratePassword(): void {
    const password = this.generatePassword(18);
    this.form.get('password')?.setValue(password);
    this.form.get('password')?.markAsDirty();
    this.showPassword.set(true);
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

  protected async onSubmit(): Promise<void> {
    if (this.form.invalid || this.busy()) {
      this.form.markAllAsTouched();
      return;
    }

    this.busy.set(true);
    this.error.set(null);

    const payload = this.form.value as {
      title: string;
      username: string;
      password: string;
      url: string;
      notes: string;
    };

    try {
      if (this.editing()) {
        const entry = this.existingEntry() as VaultEntry;
        await this.vaultService.updateEntry(entry.id, {
          title: payload.title,
          username: payload.username,
          password: payload.password,
          url: payload.url || undefined,
          notes: payload.notes || undefined
        });
      } else {
        await this.vaultService.createEntry({
          title: payload.title,
          username: payload.username,
          password: payload.password,
          url: payload.url || undefined,
          notes: payload.notes || undefined
        });
      }
      await this.router.navigateByUrl('/vault');
    } catch (error) {
      this.error.set(
        error instanceof Error
          ? error.message
          : 'Unable to save entry'
      );
    } finally {
      this.busy.set(false);
      this.setCopyStatus('idle');
    }
  }

  protected async onDelete(): Promise<void> {
    if (!this.editing() || this.busy()) {
      return;
    }
    const entry = this.existingEntry() as VaultEntry;
    const confirmed = window.confirm(
      `Delete "${entry.title}"? This cannot be undone.`
    );
    if (!confirmed) {
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    try {
      await this.vaultService.deleteEntry(entry.id);
      await this.router.navigateByUrl('/vault');
    } catch (error) {
      this.error.set(
        error instanceof Error
          ? error.message
          : 'Unable to delete entry'
      );
    } finally {
      this.busy.set(false);
    }
  }

  protected onCancel(): void {
    void this.router.navigateByUrl('/vault');
  }

  private setCopyStatus(
    status: 'idle' | 'success' | 'error'
  ): void {
    this.copyStatus.set(status);
    if (this.copyTimeout) {
      clearTimeout(this.copyTimeout);
    }
    if (status === 'idle') {
      this.copyTimeout = null;
      return;
    }
    this.copyTimeout = window.setTimeout(() => {
      this.copyStatus.set('idle');
      this.copyTimeout = null;
    }, 1800);
  }

  private generatePassword(length = 18): string {
    const uppercase = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const lowercase = 'abcdefghijklmnopqrstuvwxyz';
    const digits = '0123456789';
    const symbols = '!@#$%^&*()-_=+[]{};:,.<>/?';
    const all = uppercase + lowercase + digits + symbols;
    const segments = [
      uppercase[Math.floor(Math.random() * uppercase.length)],
      lowercase[Math.floor(Math.random() * lowercase.length)],
      digits[Math.floor(Math.random() * digits.length)],
      symbols[Math.floor(Math.random() * symbols.length)]
    ];
    for (let index = segments.length; index < length; index += 1) {
      const random = Math.floor(Math.random() * all.length);
      segments.push(all[random]);
    }
    return segments
      .sort(() => Math.random() - 0.5)
      .join('');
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

