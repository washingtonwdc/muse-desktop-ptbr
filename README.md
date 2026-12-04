# Muse Desktop — PT-BR & Modern Adaptive UI

[![Muse Base](https://img.shields.io/badge/Muse%20Desktop-v1.5.34-2563eb?style=flat-square)](#)
[![Idiomas](https://img.shields.io/badge/i18n-PT--BR%20%7C%20EN%20%7C%20%E4%B8%AD%E6%96%87-10b981?style=flat-square)](#)
[![Platform](https://img.shields.io/badge/Electron-Windows-6366f1?style=flat-square)](#)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-f59e0b?style=flat-square)](CONTRIBUTING.md)

Pacote comunitário de **tradução completa para Português do Brasil (`pt-BR`)** e **aprimoramentos de interface** para o **Muse for Desktop (`v1.5.34`)**, mantendo total compatibilidade com os idiomas originais (`English` e `简体中文`) e com todas as funcionalidades nativas de multi-contas, automação, proxy e exportação.

> **English summary:** Community Brazilian Portuguese (`pt-BR`) localization and UI/UX enhancement patch for **Muse for Desktop (`v1.5.34`)**, featuring an adaptive Control Center popover, automatic agent avatar icons in the dock, crisp SVG iconography, and a one-command Windows patcher (`apply-patch.ps1`). Contributions are welcome!

---

## Principais Melhorias

### 1. Tradução Completa (`pt-BR`) com Alternância ao Vivo
- Interface traduzida de ponta a ponta: menus da bandeja, janela de configurações/atalhos, dock multi-contas, Account Hub, modais de bloqueio/senha/offline e toasts.
- Alternância instantânea entre **`PT-BR`**, **`EN`** e **`中文`** sem reiniciar o aplicativo.

### 2. Central de Controle e Automação Adaptativa (`#acct-settings-pop`)
- Layout responsivo construído com **CSS Container Queries (`@container`)** e **escalonamento fluido (`cqi` + `clamp()`)**, adaptando-se automaticamente a janelas estreitas, telas divididas (tiling) ou monitores menores.
- Cabeçalho fixo com rolagem interna suave e reposicionamento automático em tempo real ao redimensionar a janela.
- Switches modernos para **Chave Geral (Master Switch)**, **Permitir Todas as Ações (Allow All)**, ativação por site e escopos individuais (*Conectores*, *Acesso a Arquivos*, *Links Externos* e *Execução de Código*).
- Grade de ações rápidas (**Claro/Escuro**, **Proxy**, **Idioma**) com troca de tema ao vivo.

### 3. Ícones de Agente no Dock e no Account Hub
- **Detecção automática:** captura a foto circular do agente ativo na página, otimiza em `96×96` (WebP) e persiste no perfil da conta para exibição contínua no dock e no Painel de Contas (Grade), mesmo ao alternar entre perfis.
- **Personalização manual:** clique com o botão direito em qualquer conta no dock para usar **Alterar imagem do ícone…** ou **Restaurar iniciais do ícone**, com fallback seguro para as iniciais coloridas.

### 4. Identidade Visual & Ícones Vetoriais
- Novo ícone **MUSE DESKTOP** em squircle de alta definição (`16×16` a `1024×1024`, `.ico` multi-resolução e ícone de bandeja).
- Ícones vetoriais SVG padronizados (estilo Lucide) em `hotkeys.html`, `preload-chat-export.js`, `lock.html`, `offline.html` e `password-prompt.html`, com suporte refinado aos temas **Escuro** e **Claro**.

---

## Pré-requisitos

- **Muse for Desktop** instalado no Windows (padrão: `%LOCALAPPDATA%\Programs\Muse`)
- **Node.js 18+** (com `npm` e `npx` no `PATH`)
- **PowerShell** (Windows PowerShell 5.1+ ou PowerShell 7+)

---

## Como Instalar / Aplicar o Patch

1. Clone este repositório:
   ```powershell
   git clone https://github.com/washingtonwdc/muse-desktop-ptbr.git
   cd muse-desktop-ptbr
   ```

2. Execute o script automatizado de build e aplicação:
   ```powershell
   .\apply-patch.ps1
   ```

O script `apply-patch.ps1`:
- Cria automaticamente um backup do original em `%LOCALAPPDATA%\Programs\Muse\resources\app.asar.bak` (se ainda não existir);
- Instala as dependências de produção (`js-yaml`) em uma pasta temporária limpa;
- Empacota um novo `app.asar` via `@electron/asar`;
- Encerra o Muse (se estiver aberto), aplica o novo `app.asar` e atualiza o ícone dos atalhos;
- Define o idioma padrão para `pt-BR` e reinicia o aplicativo automaticamente.

### Como Reverter para a Versão Original
Feche o Muse e restaure o backup salvo automaticamente:
```powershell
Copy-Item "$env:LOCALAPPDATA\Programs\Muse\resources\app.asar.bak" "$env:LOCALAPPDATA\Programs\Muse\resources\app.asar" -Force
```

---

## Estrutura do Repositório

| Arquivo / Pasta | Função |
| --- | --- |
| `main.js` | Processo principal Electron, IPCs de contas/avatares/automação, bandeja e janelas |
| `preload-chat-export.js` | Dock multi-contas, Central de Controle adaptativa, detecção de avatar e exportação de chats |
| `hotkeys.html` | Janela completa de Configurações, Atalhos, Proxy, Automação e Backup |
| `lock.html`, `offline.html`, `password-prompt.html` | Telas auxiliares (bloqueio, diagnóstico offline e senha) |
| `src/` | Módulos auxiliares (backup, proxy, regras de link, estado, updater e geometria de janela) |
| `assets/` | Ícones multi-resolução da aplicação e da bandeja (`icon.ico`, `icon.png`, `tray.png`, `icons/*`) |
| `apply-patch.ps1` | Script de empacotamento limpo e deploy automatizado no Windows |

---

## Como Contribuir

Contribuições são muito bem-vindas! Seja corrigindo traduções, aprimorando a responsividade de `hotkeys.html`, adicionando novos temas ou melhorando o suporte a macOS/Linux, confira o guia completo em [CONTRIBUTING.md](CONTRIBUTING.md).

### Ideias de Contribuição Abertas
- [ ] Tornar `hotkeys.html` totalmente responsivo em janelas estreitas
- [ ] Adicionar script de patch para **macOS** e **Linux** (`apply-patch.sh`)
- [ ] Modularizar `preload-chat-export.js` e `main.js`
- [ ] Adicionar atalho de teclado global para abrir/fechar a Central de Controle (`Esc` para fechar)

---

## Aviso

Este é um projeto comunitário independente de tradução e customização de interface para o **Muse for Desktop**, sem afiliação oficial com os autores originais do aplicativo. Nenhum dado pessoal, credencial ou configuração de conta é incluído neste repositório.
