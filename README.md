# NVIDIA AI Chat for VS Code

Estensione VS Code che aggiunge un partecipante chat (`@nvidia`) che usa i modelli NVIDIA NIM.

## Uso

1. Installa l'estensione.
2. Apri il pannello Chat di VS Code.
3. Esegui il comando **NVIDIA: Imposta API Key** e incolla la key da [build.nvidia.com](https://build.nvidia.com).
4. Scrivi `@nvidia` seguito dalla tua domanda.

## Configurazione

- `nvidia.model`: ID del modello NIM (default `meta/llama-3.1-8b-instruct`).
- Comando **NVIDIA: Scegli modello** per cambiare modello.

## Sviluppo

```bash
npm install
npm run compile
```

Premi F5 in VS Code per avviare l'Extension Development Host.