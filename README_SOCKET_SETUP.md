Instruções rápidas para rodar em dev com ngrok e sockets

Contexto:
- Frontend roda por padrão na porta 3001 (dev `npm start`).
- Backend roda por padrão na porta 3000 (`npm run dev` no `button/backend`).
- O cliente React decide o `socketUrl` assim (em `AppComprador.js`/`AppFornecedor.js`):
  - se `window.location.hostname === 'localhost'` então usa `http://localhost:3000`
  - senão tenta `REACT_APP_SOCKET_URL` -> `REACT_APP_API_URL` -> origin atual

Recomendação para comunicação em tempo real via ngrok:
1) Exponha o backend (porta 3000) com ngrok:

```powershell
cd button/backend
ngrok http 3000
```

2) Copie o URL público gerado pelo ngrok (ex.: `https://abcd-1234.ngrok.app`).

3) Configure o frontend para apontar para o socket do backend antes de iniciar o `npm start`:

No Windows Powershell:

```powershell
$env:REACT_APP_SOCKET_URL = 'https://abcd-1234.ngrok.app'
cd button/frontend-web
npm start
```

Ou crie um `.env.development` em `button/frontend-web` com a linha:

REACT_APP_SOCKET_URL=https://abcd-1234.ngrok.app

4) Certifique-se que o `CORS_ORIGIN` do backend inclui o domínio do ngrok (opcional, backend já tem `cors: { origin: '*' }` para socket.io, mas o middleware Express pode restringir AJAX). Exemplo em `.env` do backend:

CORS_ORIGIN=https://abcd-1234.ngrok.app

5) Acesse os dois apps (comprador e fornecedor) usando o frontend dev server (porta 3001) ou build servido: ambos devem conectar ao socket público do backend.

Dicas de depuração:
- Verifique console do browser por erros de CORS / WebSocket falhou.
- No backend, verifique logs quando um cliente conectar: há `io.on('connection', ...)` que loga eventos.
- Se usar ngrok com TLS (https), use o URL `https://...` no `REACT_APP_SOCKET_URL`.

Se quiser, eu aplico uma alteração para tornar `CORS_ORIGIN` permissivo por padrão em desenvolvimento (ex.: `*`) e adiciono exemplos de scripts no `package.json` para facilitar o start com ngrok.