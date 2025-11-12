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
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { map } from 'rxjs';
import { VaultService } from '../../core/vault/vault.service';
import { VaultEntry } from '../../shared/models/vault-entry.model';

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

  protected readonly showPassword = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form: FormGroup = this.fb.group({
    title: ['', [Validators.required]],
    username: ['', [Validators.required]],
    password: ['', [Validators.required, Validators.minLength(8)]],
    url: [''],
    notes: ['']
  });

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
}

