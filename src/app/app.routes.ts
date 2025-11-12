import { Routes } from '@angular/router';
import { inject } from '@angular/core';
import { VaultService } from './core/vault/vault.service';

const redirectIfLocked = () => {
  const vaultService = inject(VaultService);
  return vaultService.isUnlocked() ? true : ['/'];
};

export const appRoutes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./features/auth/master-password.component').then(
        (m) => m.MasterPasswordComponent
      )
  },
  {
    path: 'vault',
    canActivate: [redirectIfLocked],
    loadComponent: () =>
      import('./features/passwords/vault-shell.component').then(
        (m) => m.VaultShellComponent
      ),
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () =>
          import('./features/passwords/vault-overview.component').then(
            (m) => m.VaultOverviewComponent
          )
      },
      {
        path: 'entries/new',
        loadComponent: () =>
          import('./features/passwords/vault-entry-editor.component').then(
            (m) => m.VaultEntryEditorComponent
          )
      },
      {
        path: 'entries/:id',
        loadComponent: () =>
          import('./features/passwords/vault-entry-editor.component').then(
            (m) => m.VaultEntryEditorComponent
          )
      },
      {
        path: 'settings',
        loadComponent: () =>
          import('./features/passwords/vault-settings.component').then(
            (m) => m.VaultSettingsComponent
          )
      }
    ]
  },
  {
    path: '**',
    redirectTo: ''
  }
];
