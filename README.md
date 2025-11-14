# PassBox

PassBox is a local-first password vault built with Angular 18 and the
browser Web Crypto APIs. It keeps credentials encrypted on-device, lets
you manage entries offline, and auto-locks after inactivity so secrets
stay private even without a backend.

## Table of Contents

- Overview
- Feature Highlights
- Architecture
- Getting Started
- Available Scripts
- Testing Strategy
- Project Structure
- Environment Configuration
- Security Considerations
- Roadmap
- License

## Overview

PassBox focuses on clarity and maintainability. Standalone components,
Angular signals, and strongly typed models (see `src/app/shared/models`)
keep the codebase easy to extend while preserving responsive UX.

## Feature Highlights

- Local encryption via `VaultCryptoService` with PBKDF2 key derivation
  and AES-GCM payload encryption.
- Master password onboarding plus unlock/lock flows managed by
  `VaultService`, including configurable auto-lock timers.
- Vault overview grid with search, favicon previews, and quick entry
  navigation.
- Entry editor with form validation, password strength meter, secure
  generator, and clipboard helpers.
- Vault settings surface for auto-lock and biometric toggle management.

## Architecture

- **Framework:** Angular 18 standalone APIs with strict typing.
- **State:** Angular `signal`/`computed` primitives inside services for
  reactive UI updates.
- **Storage:** `VAULT_STORAGE` abstraction for persisting encrypted
  snapshots, enabling future swaps (e.g., IndexedDB, native bridge).
- **Styling:** Component-scoped SCSS plus global `styles.scss`.

## Getting Started

### Prerequisites

- Node.js 18+
- npm 9+
- Modern browser with Web Crypto support

### Installation

```bash
npm install
```

### Development Server

```bash
npm start
# then open http://localhost:4200
```

### Production Build

```bash
npm run build
# output lives in dist/passbox
```

## Available Scripts

- `npm start` – run the dev server with live reload.
- `npm run build` – produce a production bundle.
- `npm test` – execute unit tests with Karma/Jasmine (swap to Jest if
  desired).

## Testing Strategy

- Component logic is isolated via dependency injection, making it easy
  to cover services and views with Jest or Karma.
- Aim for ≥80% coverage, prioritizing crypto flows, form validation, and
  storage adapters.
- Prefer deterministic tests: mock clipboard, timers, and router
  navigation.

## Project Structure

```
src/
  app/
    core/          # encryption, storage, vault orchestration
    features/      # auth + password management experiences
    shared/        # models, UI primitives, utilities
  environments/    # Angular environment switches
```

## Environment Configuration

- `src/environments/environment.ts` – development flags.
- `src/environments/environment.prod.ts` – production flags.
- Add secrets via browser APIs, not plain files; never commit real
  credentials. Use `.env` only for local tooling helpers.

## Security Considerations

- All vault data is encrypted client-side before touching storage.
- Auto-lock defaults to five minutes; tune inside vault settings for
  shared machines.
- Clipboard helpers clear status indicators after use but cannot purge
  system clipboards—remind testers to clear sensitive data manually.

## Roadmap

- Optional cloud sync via WebAuthn-backed key exchange.
- Browser extension for automatic credential capture.
- Enhanced biometric unlock abstraction for native shells.

## License

No license has been selected yet. Choose the desired license (MIT,
Apache-2.0, etc.) before distributing binaries.

