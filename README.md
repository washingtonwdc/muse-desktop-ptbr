# Muse Desktop — PT-BR & UI Aprimorada

Customização pessoal do **Muse Desktop (`v1.5.34`)** (baseado em `xusofty-cyber/muse-ai-Desktop`) com:

- **Tradução completa para Português do Brasil (`pt-BR`)**, mantendo `English (US)` e `简体中文` disponíveis para alternância no menu da bandeja, nas Configurações e no botão rápido `🌐 PT-BR`.
- **Interface modernizada com ícones vetoriais SVG (estilo Lucide)** em toda a aplicação:
  - **Configurações e Atalhos (`hotkeys.html`)**: cabeçalho com selo SVG do Muse, ícones nas 6 abas, títulos de seção, cards de tema/proxy, botões de ação, toggle switches deslizantes em CSS puro, teclas `kbd` refinadas e contraste otimizado em tema Escuro e Claro.
  - **Dock de Contas, Barra Flutuante, Popover e Account Hub (`preload-chat-export.js`)**: 37 ícones SVG padronizados, Account Hub em grade com busca e suporte completo ao tema claro, modais de edição/proxy/Feishu e toasts polidos.
  - **Telas Auxiliares (`lock.html`, `offline.html`, `password-prompt.html`)**: ícones SVG de cadeado, chave, diagnóstico de rede e botão de mostrar/ocultar senha.

## Como reaplicar na instalação local do Muse

Execute o script PowerShell incluído na raiz do repositório:

```powershell
.\apply-patch.ps1
```

O script cria automaticamente o backup `app.asar.bak` (caso ainda não exista), instala as dependências de produção (`js-yaml`), empacota um novo `app.asar` limpo, substitui na instalação do Muse (`%LOCALAPPDATA%\Programs\Muse\resources\app.asar`) e reinicia o aplicativo.
