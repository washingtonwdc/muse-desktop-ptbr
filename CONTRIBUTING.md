# Guia de Contribuição

Obrigado pelo interesse em contribuir com o **Muse Desktop — PT-BR & Modern Adaptive UI**!

## Fluxo de Trabalho

1. Faça um **fork** do repositório e clone localmente:
   ```powershell
   git clone https://github.com/<seu-usuario>/muse-desktop-ptbr.git
   cd muse-desktop-ptbr
   ```
2. Crie uma branch descritiva para sua alteração:
   ```powershell
   git checkout -b feat/melhoria-exemplo
   ```
3. Faça suas alterações mantendo a compatibilidade com os 3 idiomas (`pt-BR`, `en`, `zh-CN`) e ambos os temas (**Escuro** e **Claro**).
4. Valide a sintaxe de todos os arquivos JavaScript antes de commitar:
   ```powershell
   Get-ChildItem -Recurse -Filter '*.js' | Where-Object { $_.FullName -notmatch 'node_modules' } | ForEach-Object { node --check $_.FullName }
   ```
5. Teste o empacotamento e a execução localmente com:
   ```powershell
   .\apply-patch.ps1
   ```
6. Envie seu commit seguindo o padrão [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `docs:`, `refactor:`) e abra um **Pull Request** descrevendo claramente o que foi alterado (inclua prints se houver mudanças visuais).

## Boas Práticas

- **Segurança & Privacidade:** nunca commite arquivos `app-state.json`, tokens, cookies, backups `.bak` ou caminhos absolutos do seu usuário.
- **Compatibilidade Electron:** lembre-se de que `preload-chat-export.js` roda com `contextIsolation: true` e `sandbox: true`, portanto não utilize `require()` de módulos locais no preload.
- **UI Responsiva:** prefira CSS Container Queries (`@container`), `clamp()` e variáveis CSS em vez de dimensões fixas que possam quebrar em janelas divididas.
- **Acessibilidade e Contraste:** verifique legibilidade tanto no tema Escuro quanto no tema Claro (`[data-ui-theme="light"]`).
