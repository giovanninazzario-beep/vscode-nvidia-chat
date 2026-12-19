import * as vscode from 'vscode';

const PARTICIPANT_ID = 'nvidia.chat';
const SECRET_KEY = 'nvidia.apiKey';
const ENDPOINT = 'https://integrate.api.nvidia.com/v1/chat/completions';

interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export function activate(context: vscode.ExtensionContext) {
  const participant = vscode.chat.createChatParticipant(PARTICIPANT_ID, async (request, chatContext, stream, token) => {
    const apiKey = await context.secrets.get(SECRET_KEY);
    if (!apiKey) {
      stream.markdown('Imposta la API key NVIDIA con il comando **NVIDIA: Imposta API Key**.');
      return;
    }

    const cfg = vscode.workspace.getConfiguration('nvidia');
    const model = cfg.get<string>('model') || 'meta/llama-3.1-8b-instruct';

    const messages: ChatMessage[] = [{ role: 'system', content: 'Sei un assistente utile e conciso.' }];

    for (const turn of chatContext.history) {
      if (turn instanceof vscode.ChatRequestTurn) {
        messages.push({ role: 'user', content: turn.prompt });
      } else if (turn instanceof vscode.ChatResponseTurn) {
        const text = (turn.response as any[]).map((f: any) => (typeof f.value === 'string' ? f.value : '')).join('');
        if (text) messages.push({ role: 'assistant', content: text });
      }
    }
    messages.push({ role: 'user', content: request.prompt });

    const controller = new AbortController();
    token.onCancellationRequested(() => controller.abort());

    let resp: Response;
    try {
      resp = await fetch(ENDPOINT, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ model, messages, stream: true }),
        signal: controller.signal,
      });
    } catch (e: any) {
      stream.markdown(`Errore di rete: ${e?.message ?? e}`);
      return;
    }

    if (!resp.ok) {
      const body = await resp.text().catch(() => '');
      stream.markdown(`Errore ${resp.status}: ${body || resp.statusText}`);
      return;
    }

    if (!resp.body) {
      stream.markdown('Nessun corpo nella risposta.');
      return;
    }

    const reader = resp.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith('data:')) continue;
          const data = trimmed.slice(5).trim();
          if (data === '[DONE]') continue;
          try {
            const json = JSON.parse(data);
            const content = json.choices?.[0]?.delta?.content;
            if (typeof content === 'string' && content.length > 0) {
              stream.markdown(content);
            }
          } catch {
            // ignore malformed chunks
          }
        }
      }
    } catch (e: any) {
      if (!token.isCancellationRequested) {
        stream.markdown(`\n\nErrore durante lo streaming: ${e?.message ?? e}`);
      }
    }
  });

  participant.iconPath = new vscode.ThemeIcon('hubot');

  context.subscriptions.push(participant);

  context.subscriptions.push(
    vscode.commands.registerCommand('nvidia.setApiKey', async () => {
      const key = await vscode.window.showInputBox({
        prompt: 'Incolla la API key NVIDIA (da build.nvidia.com)',
        password: true,
        ignoreFocusOut: true,
      });
      if (key) {
        await context.secrets.store(SECRET_KEY, key.trim());
        vscode.window.showInformationMessage('API key NVIDIA salvata.');
      }
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('nvidia.setModel', async () => {
      const model = await vscode.window.showInputBox({
        prompt: 'ID modello NVIDIA NIM',
        value: vscode.workspace.getConfiguration('nvidia').get<string>('model') || '',
        ignoreFocusOut: true,
      });
      if (model) {
        await vscode.workspace.getConfiguration('nvidia').update('model', model.trim(), vscode.ConfigurationTarget.Global);
        vscode.window.showInformationMessage(`Modello impostato: ${model.trim()}`);
      }
    })
  );
}

export function deactivate() {}
