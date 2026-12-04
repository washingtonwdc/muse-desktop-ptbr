# Muse Desktop — PT-BR & Modern Adaptive UI

[![Muse Base](https://img.shields.io/badge/Muse%20Desktop-v1.5.34-2563eb?style=flat-square)](#)
[![Idiomas](https://img.shields.io/badge/i18n-PT--BR%20%7C%20EN%20%7C%20%E4%B8%AD%E6%96%87-10b981?style=flat-square)](#)
[![Checks](https://img.shields.io/badge/Checks-verify--all-16a34a?style=flat-square)](#testes-validação--build-de-instaladores)
[![Releases](https://img.shields.io/badge/Downloads-GitHub%20Releases-6366f1?style=flat-square)](https://github.com/washingtonwdc/muse-desktop-ptbr/releases/latest)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-f59e0b?style=flat-square)](CONTRIBUTING.md)

Pacote comunitário com **instaladores prontos para Windows**, **tradução completa (`pt-BR` / `en` / `zh-CN`)**, **interface adaptativa** e **correções de segurança/UX** para o **Muse for Desktop (`v1.5.34`)**, mantendo compatibilidade total com todas as funcionalidades nativas de multi-contas, automação, núcleo Mihomo, bloqueio mestre e exportação.

> **English summary:** Community Brazilian Portuguese (`pt-BR`) localization, adaptive UI/UX enhancements, bug fixes, and ready-to-install Windows builds (`Setup .exe`, `Portable .exe`, `win-x64 .zip`, and lightweight patcher) for **Muse for Desktop (`v1.5.34`)**. Contributions are welcome!

---

## Downloads & Instalação

Acesse a página [**GitHub Releases**](https://github.com/washingtonwdc/muse-desktop-ptbr/releases/latest) para baixar o formato ideal para você:

| Artefato | Indicado para |
| --- | --- |
| `Muse-Setup-1.5.34-PTBR.exe` | **Instalador padrão Windows (NSIS)** com atalho na Área de Trabalho, Menu Iniciar e desinstalador |
| `Muse-Portable-1.5.34-PTBR.exe` | **Executável portátil único**, sem instalação (ideal para pendrive ou uso isolado) |
| `Muse-1.5.34-PTBR-win-x64.zip` | **Pacote portátil descompactável** (`win-x64`) |
| `Muse-Patch-1.5.34-PTBR.zip` | **Patch leve** para aplicar apenas sobre uma instalação oficial já existente do Muse |

---

## Principais Melhorias e Correções

### 1. Tradução Completa (`PT-BR` | `EN` | `中文`) com Paridade Garantida
- Menus da bandeja, janela completa de Configurações/Atalhos (`hotkeys.html`), dock multi-contas, Account Hub, toasts, contagens regressivas e modais de bloqueio/offline/senha traduzidos nos 3 idiomas.
- Alternância instantânea ao vivo entre **`PT-BR`**, **`EN`** e **`中文`** sem reiniciar o aplicativo.
- Validação automática em CI ([scripts/check-i18n.js](scripts/check-i18n.js)) garantindo paridade de chaves entre os 3 idiomas.

### 2. Central de Controle e Automação Adaptativa (`#acct-settings-pop`)
- Layout responsivo construído com **CSS Container Queries (`@container`)** e **escalonamento fluido (`cqi` + `clamp()`)**, adaptando-se automaticamente a janelas estreitas, telas divididas (tiling) ou monitores menores.
- Cabeçalho fixo com rolagem interna suave, reposicionamento automático em `resize`, fechamento via `Esc` e atalho rápido **`Ctrl+Shift+,`** para abrir/fechar.
- Switches modernos para **Chave Geral**, **Permitir Todas as Ações**, ativação por site e todos os 5 escopos individuais (*Conectores*, *Arquivos*, *Links Externos*, *Execução de Código* e *Microfone e Mídia*).
- Botão rápido **Proxy** exibindo o modo ativo (*Sistema*, *Mihomo*, *Manual* ou *Direto*) ao vivo.

### 3. Configurações Completas Responsivas & Filtro Rápido (`hotkeys.html`)
- Janela de configurações redimensionável até `360×460` sem overflow horizontal (`min-inline-size: 0` e breakpoints adaptativos).
- Barra de filtro rápido (**`Ctrl+F`** para focar / **`Esc`** para limpar) que filtra itens de configuração e destaca com indicador visual todas as abas correspondentes.

### 4. Ícones de Agente no Dock e no Account Hub
- **Detecção automática aprimorada:** captura a foto circular do agente ativo (inclusive imagens `blob:` e URLs protegidas via sessão autenticada no processo principal), otimiza em `96×96` WebP e persiste no perfil.
- **Personalização manual:** clique com o botão direito em qualquer conta do dock para usar **Alterar imagem do ícone…** ou **Restaurar iniciais do ícone**, com compressão automática, validação de payload e fallback seguro para iniciais.
- **Menu de contexto inteligente:** mede as dimensões reais no DOM para nunca ser cortado na borda inferior da janela.

### 5. Identidade Visual, Segurança DOM, Tela Cheia & Widget Móvel
- Novo ícone **MUSE DESKTOP** em squircle de alta definição (`16×16` a `1024×1024`, `.ico` multi-resolução e ícone de bandeja).
- **Tela Cheia nativa (`F11` / `Alt+Enter`):** suporte completo a modo tela cheia (na janela, no botão rápido do widget, na Central de Controle, no menu da bandeja e em conteúdo HTML5), preservando o tamanho/posição normal da janela ao sair.
- **Dock / Widget Móvel e Ancorável:** arraste o widget de contas para **qualquer lugar livre da tela** pela alça de arraste (ou dê duplo clique para centralizar embaixo), ou escolha o lado de encaixe (**Embaixo**, **Em cima**, **Esquerda**, **Direita** ou **Livre**) pela Central de Controle ou clicando com o botão direito na barra.
- **Modo Agente Local (Opcional / Desligado por Padrão):** ponte local segura no Control Center (`#acct-settings-pop`) permitindo ao Muse propor e executar tarefas no Windows (`run_powershell`, `read_file`, `write_file`, `list_dir`, `open_app`) em **modo assistido** (botão *Executar no Windows* por comando) ou **loop autônomo** com limite de passos, botão *Parar Loop* e trava contra comandos destrutivos.
- Renderização DOM segura no preload (substituição de sinks `innerHTML` no popover/dock/toasts/hub por `createElement`, `textContent` e `DOMParser` para SVGs, compatível com políticas estritas de *Trusted Types*).
- Sanitização de avatares também na carga de estado (`src/state.js`) e na importação de backups.

---

## Aplicar Apenas o Patch via Código-Fonte

Se você já tem o Muse oficial instalado em `%LOCALAPPDATA%\Programs\Muse`:

```powershell
git clone https://github.com/washingtonwdc/muse-desktop-ptbr.git
cd muse-desktop-ptbr
.\apply-patch.ps1
```

> O script preserva seu idioma atual caso já esteja configurado (ou aceita `-Locale pt-BR|en|zh-CN`), cria backup automático em `app.asar.bak`, empacota um `app.asar` limpo, atualiza os atalhos e reinicia o aplicativo.

### Reverter para a Versão Original
```powershell
Copy-Item "$env:LOCALAPPDATA\Programs\Muse\resources\app.asar.bak" "$env:LOCALAPPDATA\Programs\Muse\resources\app.asar" -Force
```

---

## Testes, Validação & Build de Instaladores

```powershell
# Instalar dependências de runtime
npm install --omit=dev

# Rodar suíte completa (sintaxe JS + <script> HTML, paridade i18n, regras de links, testes de estado e auditoria de privacidade)
npm run check

# Gerar todos os instaladores Windows em .\dist\ (Setup .exe, Portable .exe, win-x64 .zip, Patch .zip + SHA256SUMS.txt)
.\scripts\build-installers.ps1
```

---

## Estrutura do Repositório

| Arquivo / Pasta | Função |
| --- | --- |
| `main.js` | Processo principal Electron, IPCs de contas/avatares/automação, bandeja e janelas |
| `preload-chat-export.js` | Dock multi-contas, Central de Controle adaptativa, detecção de avatar e exportação de chats |
| `hotkeys.html` | Janela completa e responsiva de Configurações, Filtro Rápido, Atalhos, Proxy, Mihomo e Segurança |
| `lock.html`, `offline.html`, `password-prompt.html` | Telas auxiliares (bloqueio, diagnóstico offline e senha) |
| `src/` | Módulos auxiliares (backup, proxy, regras de link, estado, updater e geometria de janela) |
| `assets/` | Ícones multi-resolução da aplicação e da bandeja (`icon.ico`, `icon.png`, `tray.png`, `icons/*`) |
| `scripts/` | Verificadores (`verify-all.js`, `check-link-rules.js`, `check-i18n.js`) e gerador de instaladores (`build-installers.ps1`) |
| `apply-patch.ps1` | Script de empacotamento limpo e deploy automatizado no Windows |

---

## Como Contribuir

Contribuições são muito bem-vindas! Confira o fluxo de trabalho, padrões de código e validação em [CONTRIBUTING.md](CONTRIBUTING.md).

## Aviso

Este é um projeto comunitário independente de tradução, correções e customização de interface para o **Muse for Desktop**, sem afiliação oficial com os autores originais do aplicativo. Nenhum dado pessoal, credencial ou configuração de conta é incluído neste repositório.
