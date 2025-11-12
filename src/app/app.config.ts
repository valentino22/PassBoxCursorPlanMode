import { ApplicationConfig } from '@angular/core';
import {
  provideRouter,
  withComponentInputBinding
} from '@angular/router';
import { provideAnimations } from '@angular/platform-browser/animations';
import { provideHttpClient } from '@angular/common/http';
import { appRoutes } from './app.routes';
import { LocalVaultStorageService } from './core/storage/local-vault-storage.service';
import { VAULT_STORAGE } from './core/storage/vault-storage';

/**
 * The application configuration wires providers shared across the web
 * and future Ionic builds. When promoting to an Nx workspace or shared
 * library setup, this configuration can move into a platform-agnostic
 * package that both platforms import to remain consistent.
 */
export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(appRoutes, withComponentInputBinding()),
    provideAnimations(),
    provideHttpClient(),
    { provide: VAULT_STORAGE, useExisting: LocalVaultStorageService }
  ]
};
