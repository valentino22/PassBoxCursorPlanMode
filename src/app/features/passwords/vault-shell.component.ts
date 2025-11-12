import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

@Component({
  standalone: true,
  selector: 'app-vault-shell',
  imports: [CommonModule, RouterOutlet],
  templateUrl: './vault-shell.component.html',
  styleUrl: './vault-shell.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class VaultShellComponent {}

