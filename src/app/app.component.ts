import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  inject
} from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  RouterLink,
  RouterLinkActive,
  RouterOutlet
} from '@angular/router';
import { VaultService } from './core/vault/vault.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AppComponent {
  private readonly vaultService = inject(VaultService);

  protected readonly unlocked = this.vaultService.unlockedSignal;
  protected readonly userLabel = this.vaultService.userLabelSignal;

  @HostListener('document:keydown', ['$event'])
  @HostListener('document:click')
  @HostListener('document:mousemove')
  onUserActivity(): void {
    this.vaultService.markActivity();
  }

  protected onLockClick(): void {
    this.vaultService.lock();
  }
}
