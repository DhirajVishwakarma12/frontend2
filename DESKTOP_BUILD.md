# Windows desktop installer

The Windows setup EXE is built with:

```powershell
npm install
npm run build:win
```

The installer is written to `release/squirrel-installer/`. The desktop app opens the hosted frontend at `https://frontend2-zat1.onrender.com`, which also provides the API. Users sign in to the hosted workspace; the installer does not configure or run a local backend. Internet access is required.

The installer is unsigned unless a trusted Authenticode certificate is configured. Windows Smart App Control may warn about or block an unsigned installer; changing app code cannot override that policy. A trusted code-signing certificate is required for a verified publisher identity.
