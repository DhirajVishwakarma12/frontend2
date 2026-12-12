# IET Billing System

Billing workspace for creating, reviewing, and printing proforma invoices.

## Download and install on Windows

The Windows installer is generated at:

```text
release/squirrel-installer/IET Billing System Setup 1.0.4.exe
```

To install it on another Windows device:

1. Copy or download the Setup `.exe` to that device.
2. Double-click **IET Billing System Setup 1.0.4.exe** and allow setup to finish.
3. Open **IET Billing System** from the Start menu.
4. On first launch, enter the hosted MongoDB connection details if prompted.

The app needs internet access to connect to its hosted database. This build is unsigned, so Windows Smart App Control may block it. For distribution, use a build signed with a trusted code-signing certificate or ask your IT administrator to approve it; do not disable Windows security.

To build the installer from source on Windows, install the project dependencies and run:

```powershell
npm ci
npm --prefix frontend ci
npm run build:win
```

The generated installer is written to `release/squirrel-installer`.

## Screenshots

### Sign in

![IET Billing System sign-in screen](docs/screenshots/login.png)

### Billing home

![Billing home with invoice actions](docs/screenshots/billing-home.png)

### Invoice workspace

![Invoice workspace](docs/screenshots/invoice-workspace.png)

