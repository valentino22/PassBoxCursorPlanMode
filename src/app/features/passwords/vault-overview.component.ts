import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { VaultService } from '../../core/vault/vault.service';
import { VaultEntry } from '../../shared/models/vault-entry.model';

@Component({
  standalone: true,
  selector: 'app-vault-overview',
  imports: [CommonModule, FormsModule],
  templateUrl: './vault-overview.component.html',
  styleUrl: './vault-overview.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class VaultOverviewComponent {
  private readonly router = inject(Router);
  private readonly vaultService = inject(VaultService);

  protected readonly query = signal('');
  protected readonly entries = this.vaultService.entriesSignal;

  protected readonly filteredEntries = computed(() => {
    const entries = [...this.entries()];
    entries.sort((left, right) =>
      right.updatedAt.localeCompare(left.updatedAt)
    );

    const value = this.query().toLowerCase().trim();
    if (!value) {
      return entries;
    }

    return entries.filter((entry) => {
      return (
        entry.title.toLowerCase().includes(value) ||
        entry.username.toLowerCase().includes(value)
      );
    });
  });

  protected onCreate(): void {
    void this.router.navigateByUrl('/vault/entries/new');
  }

  protected onOpen(entry: VaultEntry): void {
    void this.router.navigate(['/vault/entries', entry.id]);
  }

  protected faviconFor(entry: VaultEntry): string | null {
    const value = entry.url?.trim();
    if (!value) {
      return null;
    }
    const normalised = value.startsWith('http')
      ? value
      : `https://${value}`;
    try {
      const { hostname } = new URL(normalised);
      return `https://www.google.com/s2/favicons?domain=${hostname}&sz=128`;
    } catch {
      return null;
    }
  }

  protected trackById(_: number, entry: VaultEntry): string {
    return entry.id;
  }
}

