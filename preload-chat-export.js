// Runs in an isolated world with full DOM access. Exposes a single chat
// scraper to the main process via contextBridge, plus a small floating
// "Export chat" button that asks the main process to run the export.
// It never touches the network and never modifies the page content,
// except for the floating button and a brief scroll used to coax
// paginated history into the DOM (restored afterwards).
const { contextBridge, ipcRenderer } = require('electron');

// 桥暴露最小化 (v1.5.14, 评审 P0-3): offlineAPI 只供本地离线页 (file://)
// 使用; 远程页面 (muse.ai/meta.ai 及其子 frame) 零暴露, 页面主世界脚本
// 不应能触达任何应用控制通道。
if (window.location && window.location.protocol === 'file:') {
  contextBridge.exposeInMainWorld('offlineAPI', {
    selfHealToSystem: () => ipcRenderer.invoke('proxy-set', { mode: 'system', enabled: false }),
    openProxySettings: () => ipcRenderer.invoke('open-settings', 'tab-proxy'),
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- Lucide-style SVG Icon Helper -------------------------------------------
const UI_ICONS = {
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/>',
  plus: '<path d="M12 5v14"/><path d="M5 12h14"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
  zap: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
  folder: '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>',
  refresh: '<path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/>',
  loader: '<path d="M21 12a9 9 0 1 1-6.219-8.56"/>',
  edit: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>',
  fileText: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>',
  trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/>',
  lock: '<rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
  pin: '<line x1="12" y1="17" x2="12" y2="22"/><path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
  moon: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
  copy: '<rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  check: '<polyline points="20 6 9 17 4 12"/>',
  alert: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
  info: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>',
  close: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
  search: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
  sort: '<path d="m3 16 4 4 4-4"/><path d="M7 20V4"/><path d="m21 8-4-4-4 4"/><path d="M17 4v16"/>',
  clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  server: '<rect x="2" y="2" width="20" height="8" rx="2" ry="2"/><rect x="2" y="14" width="20" height="8" rx="2" ry="2"/><line x1="6" y1="6" x2="6.01" y2="6"/><line x1="6" y1="18" x2="6.01" y2="18"/>',
  monitor: '<rect x="2" y="3" width="20" height="14" rx="2" ry="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/>',
  plug: '<path d="M12 22v-5"/><path d="M9 8V2"/><path d="M15 8V2"/><path d="M18 8v5a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V8Z"/>',
  file: '<path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><polyline points="13 2 13 9 20 9"/>',
  external: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>',
  code: '<polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/>',
  mic: '<path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/>',
  users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  chevronUp: '<polyline points="18 15 12 9 6 15"/>',
  chevronDown: '<polyline points="6 9 12 15 18 9"/>',
  chevronLeft: '<polyline points="15 18 9 12 15 6"/>',
  chevronRight: '<polyline points="9 18 15 12 9 6"/>',
  maximize: '<path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/>',
  minimize: '<path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3"/>',
  grip: '<circle cx="9" cy="5" r="1.1" fill="currentColor" stroke="none"/><circle cx="15" cy="5" r="1.1" fill="currentColor" stroke="none"/><circle cx="9" cy="12" r="1.1" fill="currentColor" stroke="none"/><circle cx="15" cy="12" r="1.1" fill="currentColor" stroke="none"/><circle cx="9" cy="19" r="1.1" fill="currentColor" stroke="none"/><circle cx="15" cy="19" r="1.1" fill="currentColor" stroke="none"/>',
  barChart: '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>',
  tag: '<path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/>',
  crown: '<path d="m2 4 3 12h14l3-12-6 7-4-7-4 7-6-7zm3 16h14"/>',
  list: '<line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>',
};

// Build static SVG icons directly with createElementNS so strict Trusted Types CSP never triggers console violations.
function createSvgElement(name, size = 14, extraClass = '') {
  const svgNS = 'http://www.w3.org/2000/svg';
  const cls = extraClass ? `muse-ui-icon ${extraClass}` : 'muse-ui-icon';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('class', cls);
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.8');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  const body = UI_ICONS[name] || '';
  const tagRe = /<(path|rect|circle|line|polyline|polygon)\b([^>]*?)\s*\/?>/g;
  const attrRe = /([a-zA-Z0-9:-]+)\s*=\s*"([^"]*)"/g;
  let m;
  while ((m = tagRe.exec(body)) !== null) {
    const child = document.createElementNS(svgNS, m[1]);
    attrRe.lastIndex = 0;
    let am;
    while ((am = attrRe.exec(m[2])) !== null) {
      child.setAttribute(am[1], am[2]);
    }
    svg.appendChild(child);
  }
  return svg;
}

function setNodeContent(el, iconName, iconSize, text, extraIconClass = '') {
  if (!el) return el;
  const kids = [];
  if (iconName) kids.push(createSvgElement(iconName, iconSize, extraIconClass));
  if (text !== undefined && text !== null) {
    const sp = document.createElement('span');
    sp.textContent = String(text);
    kids.push(sp);
  }
  el.replaceChildren(...kids);
  return el;
}

function domEl(tag, opts = {}, ...children) {
  const node = document.createElement(tag);
  if (opts.className) node.className = opts.className;
  if (opts.id) node.id = opts.id;
  if (opts.type) node.type = opts.type;
  if (opts.title) node.title = opts.title;
  if (opts.text !== undefined) node.textContent = String(opts.text);
  if (opts.attrs) {
    for (const [k, v] of Object.entries(opts.attrs)) {
      if (v !== undefined && v !== null) node.setAttribute(k, String(v));
    }
  }
  for (const c of children) {
    if (c !== null && c !== undefined && c !== false) node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
  }
  return node;
}

const _museToastTimers = Object.create(null);
function showMuseToast(text, opts = {}) {
  const id = opts.id || 'acct-toast';
  const parent = document.body || document.documentElement;
  if (!parent) return;
  let toast = document.getElementById(id);
  if (!toast) {
    toast = document.createElement('div');
    toast.id = id;
    parent.appendChild(toast);
  }
  const textStr = stripLeadingIcon(text);
  let iconName = opts.icon || 'zap';
  if (id === 'hub-toast') {
    const kind = opts.type || (/falha|erro|aviso|failed|error|失败|警告/i.test(textStr) ? 'error' : (/concluíd|restaurad|exportad|ordenad|salva|sucesso|restored|exported|sorted|synced|updated|完成|成功|已保存|已排序/i.test(textStr) ? 'success' : 'info'));
    iconName = kind === 'error' ? 'alert' : (kind === 'success' ? 'check' : 'info');
    toast.className = `toast-${kind}`;
  }
  setNodeContent(toast, iconName, id === 'hub-toast' ? 15 : 14, textStr);
  toast.style.opacity = '1';
  toast.style.transform = id === 'hub-toast' ? 'translateX(-50%) translateY(0)' : 'translateY(0)';
  if (_museToastTimers[id]) clearTimeout(_museToastTimers[id]);
  _museToastTimers[id] = setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = id === 'hub-toast' ? 'translateX(-50%) translateY(-8px)' : 'translateY(10px)';
  }, 3000);
}

function stripLeadingIcon(str) {
  return String(str || '').replace(/^[\u2600-\u27BF\u{1F300}-\u{1FAFF}\uFE0F\s]+/u, '');
}

// ---- Theme & AutoHide Engine (Dark / Light + Corner Auto-Fade) --------------
let currentTheme = 'dark';
let currentLocale = 'pt-BR';
let uiSettings = { autoHideButtons: true };

const I18N_RENDERER = {
  'pt-BR': {
    expandDock: 'Expandir barra de contas',
    collapseDock: 'Recolher barra de contas',
    pinDock: 'Fixar barra (Manter aberta)',
    unpinDock: 'Desafixar barra (Recolher automaticamente ao sair)',
    myAccount: 'Minha conta',
    currentAccountBadge: 'Atual',
    clickToSwitch: 'Clique para alternar (Arraste para reordenar)',
    addAccountPromptTitle: 'Adicionar Nova Conta',
    addAccountPlaceholder: 'Digite o apelido da conta...',
    addAccountDefaultName: (n) => `Conta ${n}`,
    addAccountTooltip: 'Adicionar nova conta (multissessão)',
    themeLightTooltip: 'Atual: Modo Claro (Clique para alternar para o Modo Escuro)',
    themeDarkTooltip: 'Atual: Modo Escuro (Clique para alternar para o Modo Claro)',
    settingsCenterTooltip: 'Central de Controle e Configurações (Aprovação Automática e Preferências)',
    renameAccount: 'Renomear conta',
    renamePromptTitle: (name) => `Renomear conta (${name})`,
    signOutAccount: 'Sair desta conta',
    signOutConfirm: (name) => `Tem certeza de que deseja sair da conta [${name}]? As credenciais da sessão serão limpas.`,
    deleteAccount: 'Excluir esta conta',
    deleteConfirm: (name) => `Tem certeza de que deseja excluir a conta [${name}]? Todos os dados locais associados serão removidos.`,
    networkProxy: 'Configurações de Rede e Proxy…',
    cancel: 'Cancelar',
    confirm: 'Confirmar',
    popoverTitle: '⚙ Central de Controle e Automação',
    autoAllowTitle: 'Aprovação Automática (Auto-Allow)',
    masterSwitch: 'Chave Geral (Master Switch)',
    allowAll: 'Permitir Todas as Ações (Allow All)',
    enableOnSite: (host) => `Ativar neste site (${host})`,
    actionScope: 'Escopo de ações permitidas:',
    actConnectors: 'Integrações de Apps / Conectores (Connectors)',
    actFile: 'Acesso a Arquivos e Dados (File Access)',
    actLinks: 'Links Externos e Navegação (External Links)',
    actCode: 'Execução de Código e Scripts (Code Execution)',
    actMedia: 'Microfone e Mídia (Media)',
    themeBtnLight: '☀️ Claro',
    themeBtnDark: '🌙 Escuro',
    proxyBtn: '🌐 Proxy',
    proxyModes: { system: 'Sistema', mihomo: 'Mihomo', custom: 'Manual', direct: 'Direto' },
    langBtn: '🌐 PT-BR',
    fullSettingsBtn: '⚙ Abrir Configurações Completas e Atalhos…',
    badgeOff: '⚡ Auto-Allow: DESLIGADO',
    badgeAll: '⚡ Auto-Allow: TUDO',
    badgeOn: '⚡ Auto-Allow: LIGADO',
    badgePaused: '⚡ Auto-Allow: PAUSADO',
    autoApprovedToast: (txt) => `Ação aprovada automaticamente: "${txt}"`,
    downloadCompleteTitle: 'Download Concluído',
    downloadFailedTitle: 'Falha no Download',
    openFolder: 'Abrir Pasta',
    openFile: 'Abrir Arquivo',
    closeToast: 'Fechar',
    accountHubTitle: 'Central de Contas · Visão em Grade',
    openAccountHubTooltip: 'Abrir Visão em Grade de Contas (Central multissessão)',
    gridBadge: 'Grade',
    hubCountSummary: (profiles, groups) => `${profiles} contas · ${groups} grupos`,
    emptySearchTitle: 'Nenhuma conta correspondente encontrada',
    emptySearchSub: 'Tente outro termo de busca ou selecione outro grupo',
    allGroups: 'Todos os Grupos',
    searchAccountPlaceholder: 'Buscar por nome, finalidade ou grupo...',
    manageGroups: 'Gerenciar Grupos',
    feishuSyncBtn: 'Sincronizar Feishu',
    feishuConfigBtnLabel: 'Config. Feishu',
    feishuSyncSettings: 'Configurações do Feishu',
    feishuAutoSyncBadge: (m) => `Sincronização automática: a cada ${m} min`,
    feishuSyncNow: 'Sincronizar Agora',
    feishuSyncing: 'Sincronizando...',
    sortByResetBtnLabel: 'Ordenar por Redefinição',
    sortByResetTooltip: 'Ordenar contas pelo horário de redefinição (mais cedo à esquerda)',
    sortSuccessToast: 'Contas ordenadas por horário de redefinição (mais cedo à esquerda no Dock)',
    sortFailToast: (e) => `Falha ao ordenar: ${e}`,
    exportSuccessToast: (n) => `Exportadas ${n} contas e configurações de proxy (sem credenciais ou chaves)`,
    exportFailToast: (e) => `Falha ao exportar: ${e}`,
    importSuccessToast: (n) => `${n} contas e configurações de proxy restauradas com sucesso!`,
    importFailToast: (e) => `Falha ao importar: ${e}`,
    feishuSyncSuccessToast: (n) => `Sincronização Feishu concluída: ${n} conta(s) atualizada(s)`,
    feishuSavedToast: (n) => `Configuração Feishu salva e sincronizada: ${n} conta(s) atualizada(s)`,
    feishuSyncWarnToast: (e) => `Aviso da sincronização Feishu: ${e}`,
    feishuSyncFailToast: (e) => `Falha na sincronização Feishu: ${e}`,
    keepOneAccountToast: 'Mantenha pelo menos uma conta',
    changeIconAvatar: 'Alterar imagem do ícone…',
    resetIconAvatar: 'Restaurar iniciais do ícone',
    avatarUpdatedToast: 'Imagem do ícone atualizada com sucesso',
    avatarResetToast: 'Ícone restaurado para as iniciais',
    avatarErrorToast: (e) => `Não foi possível atualizar o ícone: ${e}`,
    resetNow: 'Hora de redefinir',
    resetInMins: (m) => `em ${m} min`,
    resetInHours: (h, m) => (m > 0 ? `em ${h}h ${m}min` : `em ${h}h`),
    resetInDays: (d, h) => (h > 0 ? `em ${d}d ${h}h` : `em ${d}d`),
    usageLabelLine: (val, note) => `Uso: ${val}${note}`,
    usageExhausted: ' (Cota esgotada)',
    usageFree: ' (Cota livre)',
    resetLabelLine: (dt) => `Redefinição: ${dt}`,
    resetNotSynced: 'Redefinição: Não sincronizado',
    purposeLabel: 'Finalidade',
    noPurpose: 'Nenhuma finalidade definida',
    tokenResetLabel: 'Redefinição de Token',
    noResetInfo: 'Sem registro de redefinição',
    usageLabel: 'Uso Atual',
    switchToAccount: 'Alternar para esta conta',
    currentActive: 'Ativa Agora',
    editMeta: 'Editar Detalhes',
    groupLabel: 'Grupo',
    usagePercentLabel: 'Cota de Uso (0-100%)',
    saveChanges: 'Salvar Alterações',
    feishuAppId: 'Feishu App ID (cli_xxx)',
    feishuAppSecret: 'Feishu App Secret',
    feishuAppToken: 'Bitable Base Token (bascnxxx)',
    feishuTableId: 'ID da Tabela (tblxxx)',
    feishuAutoSync: 'Sincronização automática em segundo plano',
    feishuInterval: 'Intervalo (minutos)',
    feishuFieldMap: 'Mapeamento de Colunas',
    editProfileTitle: (name) => `Editar Detalhes da Conta (${name})`,
    groupManagerTitle: 'Gerenciar Grupos de Contas',
    addGroupPrompt: 'Digite o nome do novo grupo:',
    exportConfigBtn: 'Exportar Backup',
    importConfigBtn: 'Importar Config.',
    openDataDirBtn: 'Pasta de Dados',
    exportConfigTooltip: 'Exportar todas as contas, filas de proxy e configurações para um arquivo .json',
    importConfigTooltip: 'Restaurar todas as contas e filas de proxy a partir de um backup .json',
    openDataDirTooltip: 'Abrir diretório local de dados do Muse (%APPDATA%\\Muse)',
    dragDockTooltip: 'Arrastar barra para qualquer lugar (Duplo clique: centralizar embaixo · Botão direito: escolher lado)',
    dockPositionLabel: 'Posição do Widget',
    posBottom: 'Embaixo',
    posTop: 'Em cima',
    posLeft: 'Esquerda',
    posRight: 'Direita',
    posFree: 'Livre',
    fullscreenBtn: 'Tela Cheia',
    exitFullscreenBtn: 'Sair Tela Cheia',
    fullscreenTooltip: 'Alternar Tela Cheia (F11 / Alt+Enter)',
    localAgentTitle: 'Agente Local (Sistema Windows)',
    localAgentEnable: 'Ativar Acesso Local (Shell / Arquivos)',
    localAgentAutoLoop: 'Loop Autônomo (Auto-Executar)',
    localAgentPromptBtn: 'Inserir Prompt do Agente no Chat',
    localAgentPromptInjected: 'Prompt do Agente inserido no chat (e copiado)! Envie para ativar.',
    localAgentPromptCopied: 'Prompt do Agente copiado! Cole e envie no chat para ativar.',
    localAgentRunBtn: 'Executar no Windows',
    localAgentRunning: 'Executando…',
    localAgentDone: 'Concluído',
    localAgentError: 'Erro',
    localAgentBlocked: 'Bloqueado',
    localAgentSendResult: 'Enviar resultado ao chat',
    localAgentStopLoop: 'Parar Loop',
    localAgentLoopBadge: (step, max) => `Agente Local · Passo ${step}/${max}`,
    localAgentLoopStopped: 'Loop autônomo interrompido pelo usuário.',
    localAgentLoopLimit: (max) => `Limite de ${max} passos automáticos atingido.`,
  },
  en: {
    expandDock: 'Expand accounts dock',
    collapseDock: 'Collapse accounts dock',
    pinDock: 'Pin dock (Keep open)',
    unpinDock: 'Unpin dock (Auto-collapse on leave)',
    myAccount: 'My account',
    currentAccountBadge: 'Current',
    clickToSwitch: 'Click to switch (Drag to reorder)',
    addAccountPromptTitle: 'Add New Account',
    addAccountPlaceholder: 'Enter profile nickname...',
    addAccountDefaultName: (n) => `Account ${n}`,
    addAccountTooltip: 'Add new account (multi-session)',
    themeLightTooltip: 'Current: Light mode (Click to switch to Dark mode)',
    themeDarkTooltip: 'Current: Dark mode (Click to switch to Light mode)',
    settingsCenterTooltip: 'Control Center & Settings (Auto-Allow & Preferences)',
    renameAccount: 'Rename account',
    renamePromptTitle: (name) => `Rename account (${name})`,
    signOutAccount: 'Sign out this account',
    signOutConfirm: (name) => `Are you sure you want to sign out [${name}]? Session credentials will be cleared.`,
    deleteAccount: 'Delete this account',
    deleteConfirm: (name) => `Are you sure you want to delete [${name}]? All associated local data will be deleted.`,
    networkProxy: 'Network & Proxy settings…',
    cancel: 'Cancel',
    confirm: 'Confirm',
    popoverTitle: '⚙ Control Center & Auto-Allow',
    autoAllowTitle: 'Auto-Approval (Auto-Allow)',
    masterSwitch: 'Master Switch',
    allowAll: 'Allow All Actions',
    enableOnSite: (host) => `Enable on this site (${host})`,
    actionScope: 'Allowed action scope:',
    actConnectors: 'App / Connector Integrations (Connectors)',
    actFile: 'File & Data Access (File Access)',
    actLinks: 'External Links & Navigation (External Links)',
    actCode: 'Code Execution & Scripts (Code Execution)',
    actMedia: 'Microphone & Media (Media)',
    themeBtnLight: '☀️ Light',
    themeBtnDark: '🌙 Dark',
    proxyBtn: '🌐 Proxy',
    proxyModes: { system: 'System', mihomo: 'Mihomo', custom: 'Manual', direct: 'Direct' },
    langBtn: '🌐 EN',
    fullSettingsBtn: '⚙ Open Full Settings & Hotkeys…',
    badgeOff: '⚡ Auto Allow: OFF',
    badgeAll: '⚡ Auto Allow: ALL',
    badgeOn: '⚡ Auto Allow: ON',
    badgePaused: '⚡ Auto Allow: PAUSED',
    autoApprovedToast: (txt) => `Auto-approved action: "${txt}"`,
    downloadCompleteTitle: 'Download Completed',
    downloadFailedTitle: 'Download Failed',
    openFolder: 'Open Folder',
    openFile: 'Open File',
    closeToast: 'Close',
    accountHubTitle: 'Account Hub · Grid Overview',
    openAccountHubTooltip: 'Open Account Grid Overview (Multi-session hub)',
    gridBadge: 'Grid',
    hubCountSummary: (profiles, groups) => `${profiles} accounts · ${groups} groups`,
    emptySearchTitle: 'No matching accounts found',
    emptySearchSub: 'Try another search term or select another group',
    allGroups: 'All Groups',
    searchAccountPlaceholder: 'Search name, purpose, or group...',
    manageGroups: 'Manage Groups',
    feishuSyncBtn: 'Feishu Sync',
    feishuConfigBtnLabel: 'Feishu Config',
    feishuSyncSettings: 'Feishu Settings',
    feishuAutoSyncBadge: (m) => `Auto-sync every ${m} min`,
    feishuSyncNow: 'Sync Now',
    feishuSyncing: 'Syncing...',
    sortByResetBtnLabel: 'Sort by Reset',
    sortByResetTooltip: 'Sort accounts by token reset time (earliest on the left)',
    sortSuccessToast: 'Accounts sorted by reset time (earliest on the left)',
    sortFailToast: (e) => `Sort failed: ${e}`,
    exportSuccessToast: (n) => `Exported ${n} accounts and proxy settings (without secrets)`,
    exportFailToast: (e) => `Export failed: ${e}`,
    importSuccessToast: (n) => `Restored ${n} accounts and proxy settings!`,
    importFailToast: (e) => `Import failed: ${e}`,
    feishuSyncSuccessToast: (n) => `Feishu sync completed: ${n} account(s) updated`,
    feishuSavedToast: (n) => `Feishu settings saved and synced: ${n} account(s) updated`,
    feishuSyncWarnToast: (e) => `Feishu sync warning: ${e}`,
    feishuSyncFailToast: (e) => `Feishu sync failed: ${e}`,
    keepOneAccountToast: 'Keep at least one account',
    changeIconAvatar: 'Change icon image…',
    resetIconAvatar: 'Reset icon to initials',
    avatarUpdatedToast: 'Account icon image updated',
    avatarResetToast: 'Account icon reset to initials',
    avatarErrorToast: (e) => `Could not update icon: ${e}`,
    resetNow: 'Reset due',
    resetInMins: (m) => `in ${m} min`,
    resetInHours: (h, m) => (m > 0 ? `in ${h}h ${m}m` : `in ${h}h`),
    resetInDays: (d, h) => (h > 0 ? `in ${d}d ${h}h` : `in ${d}d`),
    usageLabelLine: (val, note) => `Usage: ${val}${note}`,
    usageExhausted: ' (Exhausted)',
    usageFree: ' (Free)',
    resetLabelLine: (dt) => `Reset: ${dt}`,
    resetNotSynced: 'Reset: Not synced',
    purposeLabel: 'Purpose',
    noPurpose: 'No purpose specified',
    tokenResetLabel: 'Token Reset',
    noResetInfo: 'No reset info',
    usageLabel: 'Usage',
    switchToAccount: 'Switch to this account',
    currentActive: 'Active Now',
    editMeta: 'Edit Details',
    groupLabel: 'Group',
    usagePercentLabel: 'Usage Quota (%)',
    saveChanges: 'Save Changes',
    feishuAppId: 'Feishu App ID',
    feishuAppSecret: 'Feishu App Secret',
    feishuAppToken: 'Bitable Base Token',
    feishuTableId: 'Table ID',
    feishuAutoSync: 'Auto sync in background',
    feishuInterval: 'Interval (minutes)',
    feishuFieldMap: 'Column Mappings',
    editProfileTitle: (name) => `Edit Account Details (${name})`,
    groupManagerTitle: 'Manage Account Groups',
    addGroupPrompt: 'Enter new group name:',
    exportConfigBtn: 'Export Backup',
    importConfigBtn: 'Import Config',
    openDataDirBtn: 'Data Folder',
    exportConfigTooltip: 'Export all accounts, proxy queues and settings to a .json file',
    importConfigTooltip: 'Restore all accounts and proxy queues from a .json backup',
    openDataDirTooltip: 'Open Muse local data directory (%APPDATA%\\Muse)',
    dragDockTooltip: 'Drag dock anywhere (Double-click: reset bottom · Right-click: choose side)',
    dockPositionLabel: 'Widget Position',
    posBottom: 'Bottom',
    posTop: 'Top',
    posLeft: 'Left',
    posRight: 'Right',
    posFree: 'Free',
    fullscreenBtn: 'Fullscreen',
    exitFullscreenBtn: 'Exit Fullscreen',
    fullscreenTooltip: 'Toggle Fullscreen (F11 / Alt+Enter)',
    localAgentTitle: 'Local Agent (System Access)',
    localAgentEnable: 'Enable Local Access (Shell / Files)',
    localAgentAutoLoop: 'Autonomous Loop (Auto-Execute)',
    localAgentPromptBtn: 'Insert Agent Prompt in Chat',
    localAgentPromptInjected: 'Agent prompt inserted into chat (and copied)! Send to activate.',
    localAgentPromptCopied: 'Agent prompt copied! Paste and send in chat to activate.',
    localAgentRunBtn: 'Run Locally',
    localAgentRunning: 'Running…',
    localAgentDone: 'Done',
    localAgentError: 'Error',
    localAgentBlocked: 'Blocked',
    localAgentSendResult: 'Send result to chat',
    localAgentStopLoop: 'Stop Loop',
    localAgentLoopBadge: (step, max) => `Local Agent · Step ${step}/${max}`,
    localAgentLoopStopped: 'Autonomous loop stopped by user.',
    localAgentLoopLimit: (max) => `Reached max auto-step limit (${max}).`,
  },
  'zh-CN': {
    expandDock: '展开多账号栏',
    collapseDock: '收起多账号栏',
    pinDock: '固定侧边栏 (保持展开)',
    unpinDock: '取消固定 (移开后自动收起)',
    myAccount: '我的账号',
    currentAccountBadge: '当前账号',
    clickToSwitch: '点击切换 (可上下拖动排序)',
    addAccountPromptTitle: '添加新账号',
    addAccountPlaceholder: '输入账号备注昵称...',
    addAccountDefaultName: (n) => `账号 ${n}`,
    addAccountTooltip: '添加新账号（家庭成员/多会话）',
    themeLightTooltip: '当前：浅色模式（点击切换为深色模式）',
    themeDarkTooltip: '当前：深色模式（点击切换为浅色模式）',
    settingsCenterTooltip: '设置与自动化控制中心 (Auto-Allow & Settings)',
    renameAccount: '修改备注名称',
    renamePromptTitle: (name) => `修改账号名称 (${name})`,
    signOutAccount: '退出此账号登录',
    signOutConfirm: (name) => `确定要退出账号 [${name}] 的登录状态吗？将清除此账号的登录凭据。`,
    deleteAccount: '删除此账号',
    deleteConfirm: (name) => `确定要删除账号 [${name}] 吗？该账号的所有独立本地数据将被清理。`,
    networkProxy: '网络代理设置…',
    cancel: '取消',
    confirm: '确定',
    popoverTitle: '⚙ 控制中心 & 自动化',
    autoAllowTitle: '自动审批授权 (Auto-Allow)',
    masterSwitch: '启用自动同意 (Master Switch)',
    allowAll: '一键允许所有行为 (Allow All)',
    enableOnSite: (host) => `在此网站启用 (${host})`,
    actionScope: '细分动作允许范围：',
    actConnectors: '应用集成 / 插件授权 (Connectors)',
    actFile: '文件与数据访问 (File Access)',
    actLinks: '外部链接与窗口跳转 (External Links)',
    actCode: '代码执行与脚本运行 (Code Execution)',
    actMedia: '麦克风与媒体权限 (Media)',
    themeBtnLight: '☀️ 浅色',
    themeBtnDark: '🌙 深色',
    proxyBtn: '🌐 网络代理',
    proxyModes: { system: '系统', mihomo: 'Mihomo', custom: '手动', direct: '直连' },
    langBtn: '🌐 中文',
    fullSettingsBtn: '⚙ 打开完整设置与快捷键…',
    badgeOff: '⚡ 自动同意: 关闭',
    badgeAll: '⚡ 自动同意: 全部',
    badgeOn: '⚡ 自动同意: 开启',
    badgePaused: '⚡ 自动同意: 暂停',
    autoApprovedToast: (txt) => `已自动批准操作: "${txt}"`,
    downloadCompleteTitle: '下载已完成',
    downloadFailedTitle: '下载失败',
    openFolder: '打开所在文件夹',
    openFile: '打开文件',
    closeToast: '关闭',
    accountHubTitle: '多账号管理中心 · 九宫格看板',
    openAccountHubTooltip: '打开九宫格账号管理看板 (全景视图)',
    gridBadge: '九宫格',
    hubCountSummary: (profiles, groups) => `${profiles} 个账号 · ${groups} 个群组`,
    emptySearchTitle: '未找到匹配的账号',
    emptySearchSub: '请尝试其他关键词或切换群组',
    allGroups: '全部群组',
    searchAccountPlaceholder: '搜索账号昵称、主要用途或群组...',
    manageGroups: '群组管理',
    feishuSyncBtn: '飞书同步',
    feishuConfigBtnLabel: '飞书配置',
    feishuSyncSettings: '飞书同步配置',
    feishuAutoSyncBadge: (m) => `自动同步已启用: 每 ${m} 分钟`,
    feishuSyncNow: '立即从飞书同步',
    feishuSyncing: '正在同步多维表格...',
    sortByResetBtnLabel: '按重置时间排序',
    sortByResetTooltip: '按 Token 重置时间升序排列账号（最早在左侧）',
    sortSuccessToast: '已按重置时间排序（最早重置在左侧）',
    sortFailToast: (e) => `排序失败: ${e}`,
    exportSuccessToast: (n) => `已导出 ${n} 个账号与代理配置（不含凭据和密钥）`,
    exportFailToast: (e) => `导出失败: ${e}`,
    importSuccessToast: (n) => `已成功恢复 ${n} 个账号与代理配置！`,
    importFailToast: (e) => `导入失败: ${e}`,
    feishuSyncSuccessToast: (n) => `飞书同步完成: 已更新 ${n} 个账号`,
    feishuSavedToast: (n) => `飞书配置已保存并同步: 更新 ${n} 个账号`,
    feishuSyncWarnToast: (e) => `飞书同步警告: ${e}`,
    feishuSyncFailToast: (e) => `飞书同步失败: ${e}`,
    keepOneAccountToast: '请至少保留一个账号',
    changeIconAvatar: '更换图标图片…',
    resetIconAvatar: '恢复默认文字头像',
    avatarUpdatedToast: '账号图标已更新',
    avatarResetToast: '已恢复默认文字图标',
    avatarErrorToast: (e) => `更新图标失败: ${e}`,
    resetNow: '已到重置时间',
    resetInMins: (m) => `${m} 分钟后`,
    resetInHours: (h, m) => (m > 0 ? `${h} 小时 ${m} 分后` : `${h} 小时后`),
    resetInDays: (d, h) => (h > 0 ? `${d} 天 ${h} 小时后` : `${d} 天后`),
    usageLabelLine: (val, note) => `用量: ${val}${note}`,
    usageExhausted: ' (已耗尽)',
    usageFree: ' (空闲)',
    resetLabelLine: (dt) => `重置: ${dt}`,
    resetNotSynced: '重置: 未同步',
    purposeLabel: '主要用途',
    noPurpose: '未设定用途（点击编辑补充）',
    tokenResetLabel: 'Token 重置',
    noResetInfo: '暂无重置记录',
    usageLabel: '当前用量',
    switchToAccount: '切换至此账号',
    currentActive: '当前正在使用',
    editMeta: '编辑详情',
    groupLabel: '所属群组',
    usagePercentLabel: '当前用量占比 (0-100%)',
    saveChanges: '保存并应用',
    feishuAppId: '自建应用 App ID (cli_xxx)',
    feishuAppSecret: '自建应用 App Secret',
    feishuAppToken: '多维表格 Base Token (bascnxxx)',
    feishuTableId: '数据表 Table ID (tblxxx)',
    feishuAutoSync: '开启后台定时自动同步',
    feishuInterval: '自动同步轮询周期 (分钟)',
    feishuFieldMap: '多维表格列名映射关系',
    editProfileTitle: (name) => `编辑账号信息 (${name})`,
    groupManagerTitle: '管理业务群组与分类',
    addGroupPrompt: '输入新群组名称：',
    exportConfigBtn: '导出配置',
    importConfigBtn: '导入配置',
    openDataDirBtn: '数据目录',
    exportConfigTooltip: '导出当前所有账号与代理出口队列至 .json 备份文件',
    importConfigTooltip: '从 .json 备份文件一键恢复所有账号与代理配置',
    openDataDirTooltip: '打开本地数据与配置目录 (%APPDATA%\\Muse)',
    dragDockTooltip: '拖动工具栏到任意位置（双击重置到底部 · 右键选择停靠方向）',
    dockPositionLabel: '悬浮栏位置',
    posBottom: '底部',
    posTop: '顶部',
    posLeft: '左侧',
    posRight: '右侧',
    posFree: '自由',
    fullscreenBtn: '全屏模式',
    exitFullscreenBtn: '退出全屏',
    fullscreenTooltip: '切换全屏模式 (F11 / Alt+Enter)',
    localAgentTitle: '本地代理 (系统执行权限)',
    localAgentEnable: '启用本地访问 (命令行 / 文件)',
    localAgentAutoLoop: '自动循环执行 (Autonomous)',
    localAgentPromptBtn: '向聊天注入代理提示词',
    localAgentPromptInjected: '已注入代理提示词到输入框（并已复制），发送即可启用。',
    localAgentPromptCopied: '已复制代理提示词，请粘贴到聊天中发送。',
    localAgentRunBtn: '本地执行',
    localAgentRunning: '执行中…',
    localAgentDone: '已完成',
    localAgentError: '错误',
    localAgentBlocked: '已拦截',
    localAgentSendResult: '将结果发送回聊天',
    localAgentStopLoop: '停止循环',
    localAgentLoopBadge: (step, max) => `本地代理 · 第 ${step}/${max} 步`,
    localAgentLoopStopped: '已手动停止自动循环。',
    localAgentLoopLimit: (max) => `已达到单次自动执行上限 (${max} 步)。`,
  },
};

function getT() {
  return I18N_RENDERER[currentLocale] || I18N_RENDERER['pt-BR'] || I18N_RENDERER.en;
}

function applyLocale(locale) {
  if (locale === 'pt-BR' || locale === 'zh-CN' || locale === 'en') {
    currentLocale = locale;
    if (typeof window.__museRenderDock === 'function') {
      window.__museRenderDock();
    }
    const pop = document.getElementById('acct-settings-pop');
    if (pop && pop.style.display === 'flex' && typeof window.__museRenderSettingsPopoverContent === 'function') {
      window.__museRenderSettingsPopoverContent();
    }
  }
}

let isWindowFullscreen = false;
let getDockPositionFn = () => 'bottom';
let setDockPositionFn = null;
let localAgentState = {
  enabled: false,
  autoExecute: false,
  maxAutoSteps: 10,
  workingDir: '',
  allowShell: true,
  allowFileWrite: true,
};
let injectLocalAgentPromptFn = null;
let onLocalAgentStateChangeFn = null;

ipcRenderer.invoke('local-agent:get-config').then((cfg) => {
  if (cfg && typeof cfg === 'object') {
    localAgentState = { ...localAgentState, ...cfg };
    if (typeof onLocalAgentStateChangeFn === 'function') onLocalAgentStateChangeFn(localAgentState);
  }
}).catch(() => {});

ipcRenderer.on('local-agent:changed', (_e, cfg) => {
  if (cfg && typeof cfg === 'object') {
    localAgentState = { ...localAgentState, ...cfg };
    if (typeof onLocalAgentStateChangeFn === 'function') onLocalAgentStateChangeFn(localAgentState);
    const pop = document.getElementById('acct-settings-pop');
    if (pop && pop.style.display === 'flex' && typeof window.__museRenderSettingsPopoverContent === 'function') {
      window.__museRenderSettingsPopoverContent();
    }
  }
});

function syncFullscreenButtonsUI() {
  const t = getT();
  const dockFsBtn = document.getElementById('acct-dock-fullscreen-btn');
  if (dockFsBtn) {
    dockFsBtn.replaceChildren(createSvgElement(isWindowFullscreen ? 'minimize' : 'maximize', 14));
    dockFsBtn.title = t.fullscreenTooltip;
    dockFsBtn.classList.toggle('active', !!isWindowFullscreen);
  }
  const popFsBtn = document.getElementById('acct-pop-fullscreen-btn');
  if (popFsBtn) {
    popFsBtn.replaceChildren(
      createSvgElement(isWindowFullscreen ? 'minimize' : 'maximize', 13),
      domEl('span', { text: isWindowFullscreen ? t.exitFullscreenBtn : t.fullscreenBtn })
    );
    popFsBtn.classList.toggle('active', !!isWindowFullscreen);
  }
}

ipcRenderer.invoke('window:get-fullscreen').then((fs) => {
  isWindowFullscreen = !!fs;
  syncFullscreenButtonsUI();
}).catch(() => {});

ipcRenderer.on('window:fullscreen-changed', (_e, fs) => {
  isWindowFullscreen = !!fs;
  syncFullscreenButtonsUI();
});


function injectThemeStyles() {
  if (document.getElementById('ui-autohide-styles')) return;
  const style = document.createElement('style');
  style.id = 'ui-autohide-styles';
  style.textContent = `
    /* Shared SVG Icon Base */
    .muse-ui-icon {
      display: inline-block;
      vertical-align: middle;
      flex-shrink: 0;
    }
    @keyframes museIconSpin {
      from { transform: rotate(0deg); }
      to { transform: rotate(360deg); }
    }
    .muse-ui-icon.spin {
      animation: museIconSpin 0.9s linear infinite;
    }

    /* Left-Bottom Integrated Settings Popover & Controls (Adaptive Control Center UI) */
    #acct-settings-pop {
      --pop-bg-body: #0f172a;
      --pop-bg-card: #1e293b;
      --pop-bg-badge: #334155;
      --pop-bg-badge-active: #064e3b;
      --pop-bg-badge-paused: rgba(245, 158, 11, 0.16);
      --pop-border: #334155;
      --pop-text-primary: #f8fafc;
      --pop-text-secondary: #cbd5e1;
      --pop-text-muted: #94a3b8;
      --pop-accent-blue: #2563eb;
      --pop-accent-blue-hover: #1d4ed8;
      --pop-accent-purple: #818cf8;
      --pop-badge-text: #cbd5e1;
      --pop-badge-text-active: #4ade80;
      --pop-badge-text-paused: #fbbf24;
      --pop-toggle-off: #475569;
      --pop-toggle-on: #2563eb;
      --pop-shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.25);
      --pop-shadow-md: 0 4px 12px rgba(0, 0, 0, 0.35);

      container-type: inline-size;
      container-name: muse-popover;
      position: fixed;
      left: 56px;
      bottom: 14px;
      z-index: 2147483646;
      width: clamp(276px, 26vw, 336px);
      max-width: calc(100vw - 24px);
      max-height: calc(100vh - 64px);
      max-height: min(500px, calc(100dvh - 64px));
      overflow: hidden;
      background: var(--pop-bg-body);
      border: 1px solid var(--pop-border);
      border-radius: 14px;
      padding: 0;
      box-shadow: 0 18px 44px rgba(0, 0, 0, 0.52), 0 4px 12px rgba(0, 0, 0, 0.28);
      color: var(--pop-text-primary);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
      font-size: clamp(11.5px, 3.7cqi, 12.5px);
      user-select: none;
      display: none;
      flex-direction: column;
      gap: 0;
      animation: musePopoverFadeIn 0.18s cubic-bezier(0.16, 1, 0.3, 1);
      box-sizing: border-box;
    }
    #acct-settings-pop *, #acct-settings-pop *::before, #acct-settings-pop *::after {
      box-sizing: border-box;
    }
    @keyframes musePopoverFadeIn {
      from { opacity: 0; transform: translateY(6px) scale(0.97); }
      to { opacity: 1; transform: translateY(0) scale(1); }
    }
    .acct-popover-header {
      flex-shrink: 0;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      padding: clamp(9px, 3cqi, 12px) clamp(12px, 4cqi, 15px);
      background: var(--pop-bg-card);
      border-bottom: 1px solid var(--pop-border);
      border-radius: 14px 14px 0 0;
    }
    .acct-popover-title {
      font-weight: 700;
      font-size: clamp(12.5px, 4.1cqi, 14px);
      letter-spacing: -0.01em;
      color: var(--pop-text-primary);
      display: flex;
      align-items: center;
      gap: 8px;
      min-width: 0;
    }
    .acct-popover-title > span {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .acct-popover-title .muse-ui-icon {
      color: var(--pop-accent-purple);
      flex-shrink: 0;
    }
    .acct-popover-close {
      background: transparent;
      border: none;
      color: var(--pop-text-muted);
      cursor: pointer;
      width: 24px;
      height: 24px;
      flex-shrink: 0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      border-radius: 6px;
      transition: background-color 0.15s ease, color 0.15s ease, transform 0.12s ease;
    }
    .acct-popover-close:hover {
      background: var(--pop-bg-badge);
      color: var(--pop-text-primary);
    }
    .acct-popover-close:active {
      transform: scale(0.92);
    }
    .acct-popover-close:focus-visible,
    .acct-pop-btn:focus-visible {
      outline: 2px solid var(--pop-accent-blue);
      outline-offset: 2px;
    }
    .acct-pop-body {
      padding: clamp(10px, 3.2cqi, 13px);
      display: flex;
      flex-direction: column;
      gap: clamp(8px, 2.6cqi, 10px);
      overflow-y: auto;
      overscroll-behavior: contain;
      min-height: 0;
      flex: 1 1 auto;
    }
    .acct-pop-body::-webkit-scrollbar {
      width: 5px;
    }
    .acct-pop-body::-webkit-scrollbar-track {
      background: transparent;
    }
    .acct-pop-body::-webkit-scrollbar-thumb {
      background: var(--pop-border);
      border-radius: 999px;
    }
    .acct-pop-card {
      background: var(--pop-bg-card);
      border: 1px solid var(--pop-border);
      border-radius: 12px;
      padding: clamp(10px, 3.2cqi, 13px);
      box-shadow: var(--pop-shadow-sm);
    }
    .acct-pop-card-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 8px;
      margin-bottom: 10px;
    }
    .acct-pop-card-title-group {
      display: flex;
      align-items: center;
      gap: 8px;
      min-width: 0;
    }
    .acct-pop-card-title-group .muse-ui-icon {
      color: var(--pop-text-primary);
      flex-shrink: 0;
    }
    .acct-pop-card-title {
      font-size: clamp(12px, 3.9cqi, 13px);
      font-weight: 700;
      line-height: 1.25;
      color: var(--pop-text-primary);
    }
    .acct-pop-card-subtitle {
      font-size: 11px;
      font-weight: 500;
      color: var(--pop-text-muted);
      margin-top: 1px;
    }
    .acct-pop-badge {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 3px 8px;
      border-radius: 999px;
      background: var(--pop-bg-badge);
      color: var(--pop-badge-text);
      font-size: 10.5px;
      font-weight: 700;
      letter-spacing: 0.02em;
      white-space: nowrap;
      border: 1px solid var(--pop-border);
      transition: background-color 0.2s ease, color 0.2s ease, border-color 0.2s ease;
    }
    .acct-pop-badge.on {
      background: var(--pop-bg-badge-active);
      color: var(--pop-badge-text-active);
      border-color: transparent;
    }
    .acct-pop-badge.paused {
      background: var(--pop-bg-badge-paused);
      color: var(--pop-badge-text-paused);
      border-color: rgba(245, 158, 11, 0.35);
    }
    .acct-pop-badge.off {
      background: var(--pop-bg-badge);
      color: var(--pop-badge-text);
      border-color: var(--pop-border);
    }
    .acct-pop-list {
      display: flex;
      flex-direction: column;
      gap: clamp(7px, 2.2cqi, 9px);
    }
    .acct-pop-control-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      min-height: 22px;
      cursor: pointer;
    }
    .acct-pop-control-label {
      display: flex;
      align-items: center;
      gap: 7px;
      min-width: 0;
      font-size: clamp(11.5px, 3.7cqi, 12.5px);
      font-weight: 500;
      color: var(--pop-text-primary);
      line-height: 1.3;
    }
    .acct-pop-control-label > span {
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .acct-pop-control-label .muse-ui-icon {
      color: var(--pop-text-muted);
      flex-shrink: 0;
    }
    .acct-pop-control-label .acct-sub {
      color: var(--pop-text-muted);
      font-weight: 400;
      font-size: 0.92em;
    }
    .acct-pop-divider {
      border: none;
      border-top: 1px dashed var(--pop-border);
      margin: 10px 0 8px;
    }
    .acct-pop-section-label {
      font-size: 11px;
      font-weight: 600;
      color: var(--pop-text-muted);
      margin-bottom: 8px;
    }
    .acct-pop-switch {
      position: relative;
      display: inline-block;
      width: 32px;
      height: 18px;
      flex-shrink: 0;
    }
    .acct-pop-switch input {
      opacity: 0;
      width: 0;
      height: 0;
      position: absolute;
    }
    .acct-pop-slider {
      position: absolute;
      inset: 0;
      background-color: var(--pop-toggle-off);
      border-radius: 999px;
      transition: background-color 0.2s ease;
    }
    .acct-pop-slider::before {
      content: "";
      position: absolute;
      height: 12px;
      width: 12px;
      left: 3px;
      bottom: 3px;
      background-color: #ffffff;
      border-radius: 50%;
      box-shadow: 0 1px 2px rgba(0, 0, 0, 0.25);
      transition: transform 0.2s ease;
    }
    .acct-pop-switch input:checked + .acct-pop-slider {
      background-color: var(--pop-toggle-on);
    }
    .acct-pop-switch input:checked + .acct-pop-slider::before {
      transform: translateX(14px);
    }
    .acct-pop-switch input:focus-visible + .acct-pop-slider {
      outline: 2px solid var(--pop-accent-blue);
      outline-offset: 2px;
    }
    .acct-pop-quick-actions {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 6px;
    }
    .acct-pop-pos-group {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .acct-pop-pos-pills {
      display: grid;
      grid-template-columns: repeat(5, minmax(0, 1fr));
      gap: 4px;
    }
    .acct-pop-pos-pill {
      padding: 5px 4px;
      border-radius: 7px;
      background: var(--pop-bg-body);
      border: 1px solid var(--pop-border);
      color: var(--pop-text-secondary);
      font-size: clamp(10px, 3.1cqi, 11px);
      font-weight: 600;
      cursor: pointer;
      text-align: center;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
    }
    .acct-pop-pos-pill:hover {
      background: var(--pop-bg-badge);
      color: var(--pop-text-primary);
    }
    .acct-pop-pos-pill.active {
      background: var(--pop-accent-blue);
      border-color: var(--pop-accent-blue);
      color: #ffffff;
    }
    .acct-pop-btn {
      width: 100%;
      min-width: 0;
      padding: 7px 8px;
      background: var(--pop-bg-card);
      border: 1px solid var(--pop-border);
      color: var(--pop-text-primary);
      border-radius: 9px;
      cursor: pointer;
      font-size: clamp(11px, 3.5cqi, 12px);
      font-weight: 600;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 5px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      box-shadow: var(--pop-shadow-sm);
      transition: background-color 0.15s ease, border-color 0.15s ease, transform 0.1s ease;
    }
    .acct-pop-btn:hover {
      background: var(--pop-bg-badge);
    }
    .acct-pop-btn:active {
      transform: scale(0.98);
    }
    .acct-pop-btn.active {
      background: var(--pop-accent-blue);
      border-color: var(--pop-accent-blue);
      color: #ffffff;
    }
    .acct-pop-btn.primary {
      padding: 9px 12px;
      background: var(--pop-accent-blue);
      border: none;
      color: #ffffff;
      font-size: clamp(11.5px, 3.7cqi, 12.5px);
      font-weight: 600;
      box-shadow: var(--pop-shadow-md);
    }
    .acct-pop-btn.primary:hover {
      background: var(--pop-accent-blue-hover);
    }
    .acct-pop-btn.primary:active {
      transform: scale(0.99);
    }

    /* Adaptive Container & Viewport Density Rules */
    @container muse-popover (max-width: 305px) {
      .acct-pop-control-label .acct-sub {
        display: none;
      }
      .acct-pop-btn {
        padding: 6px 6px;
        gap: 4px;
      }
    }
    @media (max-height: 620px) {
      .acct-popover-header {
        padding: 8px 12px;
      }
      .acct-pop-body {
        padding: 9px 10px;
        gap: 7px;
      }
      .acct-pop-card {
        padding: 9px 10px;
      }
      .acct-pop-card-header {
        margin-bottom: 7px;
      }
      .acct-pop-card-subtitle {
        display: none;
      }
      .acct-pop-list {
        gap: 6px;
      }
      .acct-pop-divider {
        margin: 8px 0 6px;
      }
      .acct-pop-section-label {
        margin-bottom: 6px;
      }
      .acct-pop-scope-list {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 6px 10px;
      }
      .acct-pop-scope-list .acct-sub {
        display: none;
      }
      .acct-pop-btn {
        padding: 6px 7px;
      }
      .acct-pop-btn.primary {
        padding: 8px 10px;
      }
    }

    /* Automation & Hub Toasts */
    #acct-toast {
      position: fixed;
      bottom: 22px;
      right: 22px;
      z-index: 2147483647;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      background: rgba(18, 22, 31, 0.94);
      color: #e2e8f0;
      border: 1px solid rgba(99, 102, 241, 0.42);
      border-radius: 11px;
      padding: 10px 15px;
      font-size: 12.5px;
      font-weight: 600;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      box-shadow: 0 12px 32px rgba(0, 0, 0, 0.45), 0 0 0 1px rgba(255, 255, 255, 0.05);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      transition: opacity 0.25s ease, transform 0.25s cubic-bezier(0.16, 1, 0.3, 1);
      opacity: 0;
      transform: translateY(10px);
      pointer-events: none;
    }
    #acct-toast .muse-ui-icon {
      color: #34d399;
    }
    [data-ui-theme="light"] #acct-toast {
      background: rgba(255, 255, 255, 0.96);
      color: #0f172a;
      border-color: rgba(59, 130, 246, 0.35);
      box-shadow: 0 10px 28px rgba(15, 23, 42, 0.14);
    }
    [data-ui-theme="light"] #acct-toast .muse-ui-icon {
      color: #059669;
    }

    /* Light Mode Theme Overrides */
    [data-ui-theme="light"] #acct-settings-pop {
      --pop-bg-body: #f8fafc;
      --pop-bg-card: #ffffff;
      --pop-bg-badge: #eef2f6;
      --pop-bg-badge-active: #dcfce7;
      --pop-bg-badge-paused: #fef3c7;
      --pop-border: #e2e8f0;
      --pop-text-primary: #0f172a;
      --pop-text-secondary: #475569;
      --pop-text-muted: #64748b;
      --pop-accent-blue: #2563eb;
      --pop-accent-blue-hover: #1d4ed8;
      --pop-accent-purple: #6366f1;
      --pop-badge-text: #64748b;
      --pop-badge-text-active: #15803d;
      --pop-badge-text-paused: #b45309;
      --pop-toggle-off: #cbd5e1;
      --pop-toggle-on: #2563eb;
      --pop-shadow-sm: 0 1px 2px rgba(15, 23, 42, 0.05);
      --pop-shadow-md: 0 4px 12px rgba(15, 23, 42, 0.06);
      box-shadow: 0 20px 48px rgba(15, 23, 42, 0.16), 0 4px 12px rgba(15, 23, 42, 0.06) !important;
    }
    [data-ui-theme="light"] #acct-dock {
      background: rgba(255, 255, 255, 0.92) !important;
      border-color: rgba(15, 23, 42, 0.08) !important;
      box-shadow: 0 4px 16px rgba(15, 23, 42, 0.08), 0 1px 2px rgba(15, 23, 42, 0.04) !important;
    }
    [data-ui-theme="light"] .acct-dock-collapse-btn {
      color: #64748b !important;
    }
    [data-ui-theme="light"] .acct-dock-collapse-btn:hover {
      color: #0f172a !important;
      background: rgba(15, 23, 42, 0.06) !important;
    }
    [data-ui-theme="light"] .acct-dock-pin-btn {
      color: #64748b !important;
    }
    [data-ui-theme="light"] .acct-dock-pin-btn:hover {
      color: #0f172a !important;
      background: rgba(15, 23, 42, 0.06) !important;
    }
    [data-ui-theme="light"] .acct-dock-pin-btn.pinned {
      color: #2563eb !important;
      background: rgba(37, 99, 235, 0.14) !important;
    }
    [data-ui-theme="light"] .acct-dock-drag-handle {
      color: #64748b !important;
    }
    [data-ui-theme="light"] .acct-dock-drag-handle:hover {
      color: #0f172a !important;
      background: rgba(15, 23, 42, 0.06) !important;
    }
    [data-ui-theme="light"] .acct-dock-add-btn.active {
      color: #2563eb !important;
      background: rgba(37, 99, 235, 0.14) !important;
      border-color: rgba(37, 99, 235, 0.35) !important;
    }
    [data-ui-theme="light"] .acct-dock-list {
      scrollbar-width: none !important;
      -ms-overflow-style: none !important;
    }
    [data-ui-theme="light"] .acct-dock-list::-webkit-scrollbar {
      display: none !important;
      width: 0 !important;
      height: 0 !important;
    }
    [data-ui-theme="light"] .acct-dock-hub-btn {
      background: rgba(15, 23, 42, 0.04) !important;
      border-color: rgba(15, 23, 42, 0.12) !important;
      color: #334155 !important;
      box-shadow: none !important;
    }
    [data-ui-theme="light"] .acct-dock-hub-btn:hover {
      background: rgba(15, 23, 42, 0.09) !important;
      color: #0f172a !important;
      border-color: rgba(15, 23, 42, 0.2) !important;
    }
    [data-ui-theme="light"] .acct-dock-divider {
      background: rgba(15, 23, 42, 0.1) !important;
    }
    [data-ui-theme="light"] .acct-dock-add-btn {
      background: rgba(15, 23, 42, 0.05) !important;
      border-color: rgba(15, 23, 42, 0.14) !important;
      color: #334155 !important;
    }
    [data-ui-theme="light"] .acct-dock-add-btn:hover {
      background: rgba(15, 23, 42, 0.1) !important;
      border-color: rgba(15, 23, 42, 0.24) !important;
      color: #0f172a !important;
    }
    [data-ui-theme="light"] .acct-dock-tooltip {
      background: rgba(255, 255, 255, 0.97) !important;
      border-color: rgba(15, 23, 42, 0.12) !important;
      color: #0f172a !important;
      box-shadow: 0 8px 24px rgba(15, 23, 42, 0.14) !important;
    }
    [data-ui-theme="light"] .acct-dock-tooltip-hint {
      color: #64748b !important;
    }
    [data-ui-theme="light"] .acct-context-menu {
      background: rgba(255, 255, 255, 0.98) !important;
      border-color: #e2e8f0 !important;
      color: #1e293b !important;
      box-shadow: 0 12px 32px rgba(15, 23, 42, 0.14) !important;
    }
    [data-ui-theme="light"] .acct-context-item {
      color: #334155 !important;
    }
    [data-ui-theme="light"] .acct-context-item:hover {
      background: #f1f5f9 !important;
      color: #0f172a !important;
    }
    [data-ui-theme="light"] .acct-context-item.danger {
      color: #dc2626 !important;
    }
    [data-ui-theme="light"] .acct-context-item.danger:hover {
      background: rgba(239, 68, 68, 0.1) !important;
      color: #b91c1c !important;
    }
    [data-ui-theme="light"] .acct-modal-card {
      background: #ffffff !important;
      border-color: #e2e8f0 !important;
      color: #0f172a !important;
      box-shadow: 0 24px 60px rgba(15, 23, 42, 0.18) !important;
    }
    [data-ui-theme="light"] .acct-modal-input,
    [data-ui-theme="light"] .hub-form-input,
    [data-ui-theme="light"] .hub-form-select,
    [data-ui-theme="light"] .hub-form-textarea {
      background: #f8fafc !important;
      border-color: #cbd5e1 !important;
      color: #0f172a !important;
    }
    [data-ui-theme="light"] .acct-modal-btn.cancel {
      border-color: #cbd5e1 !important;
      color: #475569 !important;
    }
    [data-ui-theme="light"] .acct-modal-btn.cancel:hover {
      background: #f1f5f9 !important;
      color: #0f172a !important;
    }
    [data-ui-theme="light"] .hub-form-label {
      color: #475569 !important;
    }
  `;
  (document.head || document.documentElement).appendChild(style);
}

function applyTheme(theme) {
  currentTheme = (theme === 'light') ? 'light' : 'dark';
  const root = document.documentElement || document.body;
  if (root) {
    root.setAttribute('data-ui-theme', currentTheme);
  }
  const themeBtn = document.getElementById('acct-dock-theme-toggle');
  if (themeBtn) {
    const t = getT();
    themeBtn.replaceChildren(createSvgElement(currentTheme === 'light' ? 'sun' : 'moon', 14));
    themeBtn.title = currentTheme === 'light' ? t.themeLightTooltip : t.themeDarkTooltip;
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', injectThemeStyles);
} else {
  injectThemeStyles();
}

ipcRenderer.invoke('theme-get').then((theme) => {
  applyTheme(theme);
}).catch(() => {});

ipcRenderer.on('theme:changed', (e, theme) => {
  applyTheme(theme);
});

ipcRenderer.invoke('locale-get').then((loc) => {
  applyLocale(loc);
}).catch(() => {});

ipcRenderer.on('locale:changed', (e, loc) => {
  applyLocale(loc);
});

// Floating widgets have been relocated to the unified left-bottom settings center.

// ---- light HTML -> Markdown ------------------------------------------------
function nodeToMarkdown(node) {
  if (!node) return '';
  if (node.nodeType === 3) return node.textContent;
  if (node.nodeType !== 1) return '';
  const tag = node.tagName.toLowerCase();
  if (['script', 'style', 'svg', 'button', 'noscript'].includes(tag)) return '';
  if (tag === 'pre') {
    const code = node.querySelector('code');
    const cls = (code && code.className) || '';
    const lang = (cls.match(/language-([\w+-]+)/) || [])[1] || '';
    const text = ((code || node).innerText || '').replace(/\n+$/, '');
    return `\n\`\`\`${lang}\n${text}\n\`\`\`\n`;
  }
  const inner = Array.from(node.childNodes).map(nodeToMarkdown).join('');
  switch (tag) {
    case 'code': return `\`${(node.innerText || '').replace(/\n/g, ' ')}\``;
    case 'strong':
    case 'b': return `**${inner}**`;
    case 'em':
    case 'i': return `*${inner}*`;
    case 'a': {
      const href = node.getAttribute('href') || '';
      const t = inner.trim();
      return href && href !== t ? `[${t}](${href})` : t;
    }
    case 'h1': return `\n# ${inner.trim()}\n`;
    case 'h2': return `\n## ${inner.trim()}\n`;
    case 'h3': return `\n### ${inner.trim()}\n`;
    case 'h4': return `\n#### ${inner.trim()}\n`;
    case 'li': return `\n- ${inner.trim()}`;
    case 'ul':
    case 'ol': return `\n${inner}\n`;
    case 'blockquote': {
      return inner.split('\n').map((l) => (l.trim() ? `> ${l}` : '')).join('\n') + '\n';
    }
    case 'br': return '\n';
    case 'p':
    case 'div':
    case 'section':
    case 'article': return `${inner}\n\n`;
    case 'img': {
      const alt = node.getAttribute('alt');
      return alt ? ` [image: ${alt}] ` : ' [image] ';
    }
    case 'hr': return '\n---\n';
    default: return inner;
  }
}

function cleanMarkdown(md) {
  return md
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/(\*\*|__)\s+(\S)/g, '$1$2')
    .trim();
}

// ---- message detection ------------------------------------------------------
const ATTRIBUTE_SELECTORS = [
  '[data-message-author-role]',
  '[data-testid*="conversation-turn"]',
  '[data-testid*="message"]',
  '[data-message-id]',
  '[data-hatch-message]',
];

function classifyRole(el) {
  const attr =
    el.getAttribute('data-message-author-role') ||
    el.getAttribute('data-role') ||
    '';
  const a = attr.toLowerCase();
  if (a.includes('user') || a === 'human') return 'user';
  if (a.includes('assistant') || a.includes('bot') || a.includes('ai')) return 'assistant';

  const label = (el.getAttribute('aria-label') || '').toLowerCase().trim();
  if (/^(you|user)$/.test(label)) return 'user';
  if (/muse|meta ai|assistant/.test(label)) return 'assistant';

  const img = el.querySelector('img[alt]');
  if (img) {
    const alt = (img.getAttribute('alt') || '').toLowerCase();
    if (/muse|meta ai|assistant/.test(alt)) return 'assistant';
    if (/^(you|user)$/.test(alt.trim())) return 'user';
  }

  const firstLine = (el.innerText || '').split('\n')[0].trim().toLowerCase();
  if (/^(you|user)$/.test(firstLine)) return 'user';
  if (/^(muse|meta ai|assistant)$/.test(firstLine)) return 'assistant';

  return 'unknown';
}

function timestampOf(el) {
  const t = el.querySelector('time[datetime]');
  return t ? t.getAttribute('datetime') : null;
}

function dedupeNested(els) {
  const set = new Set(els);
  return els.filter((el) => {
    let p = el.parentElement;
    while (p && p !== document.body) {
      if (set.has(p)) return false;
      p = p.parentElement;
    }
    return true;
  });
}

function attributeMessages() {
  for (const sel of ATTRIBUTE_SELECTORS) {
    let els = [];
    try {
      els = Array.from(document.querySelectorAll(sel));
    } catch {
      continue;
    }
    els = dedupeNested(els).filter((el) => (el.innerText || '').trim().length > 0);
    if (els.length >= 2) return els;
  }
  return [];
}

// Structural fallback: descend into the content area looking for a run of
// sibling blocks that look like messages (same tag + class family).
function structuralMessages(root) {
  let node = root;
  for (let depth = 0; depth < 10; depth++) {
    const kids = Array.from(node.children).filter(
      (el) => (el.innerText || '').trim().length > 5
    );
    if (kids.length >= 2 && kids.length <= 300) {
      const key = (k) => `${k.tagName}|${(k.className || '').split(' ')[0]}`;
      const groups = {};
      for (const k of kids) {
        const kk = key(k);
        (groups[kk] = groups[kk] || []).push(k);
      }
      const best = Object.values(groups).sort((a, b) => b.length - a.length)[0];
      if (best && best.length >= 2) return dedupeNested(best);
    }
    if (!kids.length) break;
    kids.sort((x, y) => y.innerText.length - x.innerText.length);
    if (kids[0] === node) break;
    node = kids[0];
  }
  return [];
}

function fixRoles(messages) {
  // Chats alternate user/assistant. Fill 'unknown' from neighbours; a chat
  // almost always opens with the user.
  const out = messages.map((m) => ({ ...m }));
  const beforeRoles = messages.map((m) => m.role);
  for (let i = 0; i < out.length; i++) {
    if (out[i].role !== 'unknown') continue;
    const prev = i > 0 ? out[i - 1].role : null;
    if (prev === 'user') out[i].role = 'assistant';
    else if (prev === 'assistant') out[i].role = 'user';
    else {
      const nextKnown = out.slice(i + 1).find((m) => m.role !== 'unknown');
      if (nextKnown) {
        // walk backwards from the next known role
        let r = nextKnown.role;
        for (let j = out.indexOf(nextKnown) - 1; j >= i; j--) {
          r = r === 'user' ? 'assistant' : 'user';
          if (out[j].role === 'unknown') out[j].role = r;
        }
      } else {
        out[i].role = i === 0 ? 'user' : out[i - 1].role === 'user' ? 'assistant' : 'user';
      }
    }
  }
  // 被交替规律填充的发言人打上 guessed 标记, 导出时如实标注 (v1.5.17)
  out.forEach((m, i) => {
    if (beforeRoles[i] === 'unknown' && m.role !== 'unknown') m.guessed = true;
  });
  return out;
}

function findScroller() {
  const candidates = [document.scrollingElement, ...document.querySelectorAll('main div')];
  let best = null;
  let bestScore = 0;
  for (const el of candidates) {
    if (!el || el === document.body) continue;
    try {
      if (el.scrollHeight > el.clientHeight + 200 && el.innerText.length > bestScore) {
        bestScore = el.innerText.length;
        best = el;
      }
    } catch {
      /* ignore */
    }
  }
  return best;
}

async function scrapeChat() {
  // Coax paginated history into the DOM, then restore the view.
  // 增量收集 (v1.5.17, 评审 P2): 聊天是虚拟列表, 屏外消息会被卸载出 DOM。
  // 旧实现上滚几下后只读一次最终 DOM, 被卸载的早期消息静默丢失且导出无
  // 任何提示。现在边滚边收集去重, 并记录是否真正到达顶部以便如实标注。
  const collected = new Map();
  let method = 'attributes';
  let reachedTop = false;
  const collectNow = () => {
    const rootEl = document.querySelector('main') || document.body;
    let els = attributeMessages();
    if (!els.length) {
      els = structuralMessages(rootEl);
      if (els.length) method = 'structural';
    }
    for (const el of els) {
      const text = cleanMarkdown(nodeToMarkdown(el));
      if (!text) continue;
      const key = `${text.length}|${text.slice(0, 200)}`;
      if (!collected.has(key)) {
        collected.set(key, { role: classifyRole(el), text, timestamp: timestampOf(el) });
      }
    }
  };

  const scroller = findScroller();
  if (scroller) {
    try {
      let lastH = scroller.scrollHeight;
      let stableTop = 0;
      for (let i = 0; i < 12; i++) {
        scroller.scrollTop = 0;
        await sleep(500);
        collectNow();
        if (scroller.scrollHeight <= lastH + 50) {
          if (++stableTop >= 2) { reachedTop = true; break; }
        } else {
          stableTop = 0;
        }
        lastH = scroller.scrollHeight;
      }
      if (scroller.scrollTop <= 0) reachedTop = true;
      let lastTop = -1;
      for (let i = 0; i < 80; i++) {
        collectNow();
        if (scroller.scrollTop >= scroller.scrollHeight - scroller.clientHeight - 5) break;
        scroller.scrollTop = Math.min(
          scroller.scrollTop + Math.floor(scroller.clientHeight * 0.9),
          scroller.scrollHeight
        );
        await sleep(250);
        if (scroller.scrollTop === lastTop) break;
        lastTop = scroller.scrollTop;
      }
      collectNow();
      scroller.scrollTop = scroller.scrollHeight;
    } catch {
      /* scrolling is best-effort */
    }
  } else {
    collectNow();
  }

  let messages = [...collected.values()];

  if (!messages.length) {
    const root = document.querySelector('main') || document.body;
    // Last resort: whole readable text of the content area.
    const text = cleanMarkdown(nodeToMarkdown(root)).slice(0, 500000);
    if (text.length > 100) {
      messages = [{ role: 'unknown', text, timestamp: null }];
      method = 'fulltext-fallback';
    }
  }

  messages = fixRoles(messages);

  return {
    ok: true,
    method,
    url: location.href,
    title: document.title,
    scrapedAt: new Date().toISOString(),
    stats: {
      reachedTop,
      guessedRoles: messages.filter((mm) => mm.guessed).length,
      total: messages.length,
    },
    messages,
  };
}

// v1.5.14 (评审 P0-3): museExport 与 automationAPI 桥已整体删除。
// 此前它们把聊天抓取与 Auto-Allow 最高敏感开关暴露给网页主世界, 任意页面
// 脚本一行调用即可全开自动审批。本 preload 自身的功能全部走隔离世界的
// ipcRenderer 直连 (Dock/Popover/自动化引擎均是), 无需向主世界暴露任何 API。
// 聊天抓取改由主进程经 IPC 点名触发, 在本隔离世界执行后回传结果:
ipcRenderer.on('muse-export:scrape', async () => {
  try {
    const data = await scrapeChat();
    ipcRenderer.send('muse-export:result', { ok: true, data });
  } catch (err) {
    ipcRenderer.send('muse-export:result', { ok: false, error: String((err && err.message) || err) });
  }
});

// ---- Automation On-Screen Widget & Auto-Approval Engine --------------------
(function initAutomationEngine() {
  if (window.top !== window) return;
  if (window.__museAutomationInjected) return;
  window.__museAutomationInjected = true;

  let autoState = {
    enabled: false,
    autoAllowAll: false,
    showOnScreenWidget: true,
    actions: {
      connectors: true,
      file_access: true,
      external_links: true,
      media_permissions: true,
      code_execution: true,
    },
    sites: {},
    siteActions: {},
  };

  function isCurrentSiteAllowed() {
    if (!autoState.enabled) return false;
    const hostname = location.hostname.toLowerCase();
    // autoAllowAll 只覆盖 Muse / Meta AI 自家站点 (加固): 「全部放行」若对
    // 任意站点生效, 任何第三方页面 (含 OAuth 同意屏) 的按钮都可能被代点;
    // 其他站点仍可通过每站点开关单独启用
    if (autoState.autoAllowAll) return /^(?:.+\.)?(muse\.ai|meta\.ai)$/.test(hostname);
    return autoState.sites[hostname] === true;
  }

  function isActionAllowed(actionKey) {
    if (!autoState.enabled) return false;
    if (autoState.autoAllowAll) return true;
    if (!isCurrentSiteAllowed()) return false;
    const hostname = location.hostname.toLowerCase();
    const siteRules = autoState.siteActions && autoState.siteActions[hostname];
    if (siteRules && siteRules[actionKey] !== undefined) return !!siteRules[actionKey];
    return autoState.actions[actionKey] === true;
  }

  // --- UI Widget ---
  let widgetContainer = null;
  let panelContainer = null;

  function showToast(text, iconName = 'zap') {
    showMuseToast(text, { id: 'acct-toast', icon: iconName });
  }

  // --- Integrated Settings & Auto-Allow Center ---
  let popoverContainer = null;
  let cachedProxyBadgeMode = '';

  function refreshProxyModeSummary() {
    Promise.all([
      ipcRenderer.invoke('mihomo:get-config').catch(() => null),
      ipcRenderer.invoke('proxy-get').catch(() => null),
    ]).then(([mCfg, pCfg]) => {
      const next = (mCfg && mCfg.enabled) ? 'mihomo' : ((pCfg && pCfg.mode) || 'system');
      if (next !== cachedProxyBadgeMode) {
        cachedProxyBadgeMode = next;
        if (popoverContainer && popoverContainer.style.display === 'flex') {
          renderSettingsPopoverContent();
        }
      }
    }).catch(() => {});
  }

  function ensureSettingsPopover() {
    if (popoverContainer && popoverContainer.parentNode) return popoverContainer;
    const parent = document.body || document.documentElement;
    if (!parent) return null;

    popoverContainer = document.createElement('div');
    popoverContainer.id = 'acct-settings-pop';
    popoverContainer.setAttribute('role', 'dialog');
    popoverContainer.setAttribute('aria-modal', 'false');
    parent.appendChild(popoverContainer);

    document.addEventListener('click', (e) => {
      const settingsBtn = document.getElementById('acct-dock-settings-btn');
      if (popoverContainer && !popoverContainer.contains(e.target) && (!settingsBtn || !settingsBtn.contains(e.target))) {
        popoverContainer.style.display = 'none';
      }
    });

    window.addEventListener('resize', () => {
      if (popoverContainer && popoverContainer.style.display === 'flex') {
        positionSettingsPopover(popoverContainer);
      }
    });

    return popoverContainer;
  }

  function positionSettingsPopover(pop) {
    if (!pop) return;
    const settingsBtn = document.getElementById('acct-dock-settings-btn');
    const margin = 12;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const popWidth = Math.min(pop.offsetWidth || 320, vw - margin * 2);
    const popHeight = Math.min(pop.offsetHeight || 380, vh - margin * 2);
    const pos = typeof getDockPositionFn === 'function' ? getDockPositionFn() : 'bottom';

    if (settingsBtn) {
      const rect = settingsBtn.getBoundingClientRect();
      if (pos === 'left' && vw - rect.right - 10 - margin >= popWidth) {
        const left = rect.right + 10;
        const top = Math.max(margin, Math.min(vh - popHeight - margin, rect.bottom - popHeight));
        pop.style.left = `${Math.round(left)}px`;
        pop.style.bottom = 'auto';
        pop.style.top = `${Math.round(top)}px`;
        pop.style.maxHeight = `${Math.round(Math.min(520, vh - top - margin))}px`;
        return;
      }
      if (pos === 'right' && rect.left - 10 - margin >= popWidth) {
        const left = rect.left - popWidth - 10;
        const top = Math.max(margin, Math.min(vh - popHeight - margin, rect.bottom - popHeight));
        pop.style.left = `${Math.round(left)}px`;
        pop.style.bottom = 'auto';
        pop.style.top = `${Math.round(top)}px`;
        pop.style.maxHeight = `${Math.round(Math.min(520, vh - top - margin))}px`;
        return;
      }

      const preferredLeft = rect.right - popWidth;
      const left = Math.max(margin, Math.min(vw - popWidth - margin, preferredLeft));
      const spaceAbove = rect.top - margin - 8;
      const spaceBelow = vh - rect.bottom - margin - 8;

      pop.style.left = `${Math.round(left)}px`;
      if ((pos !== 'top' && spaceAbove >= 260) || spaceAbove >= spaceBelow) {
        const bottom = Math.max(margin, vh - rect.top + 8);
        const availH = Math.max(200, vh - bottom - margin);
        pop.style.top = 'auto';
        pop.style.bottom = `${Math.round(bottom)}px`;
        pop.style.maxHeight = `${Math.round(Math.min(520, availH))}px`;
      } else {
        const top = Math.max(margin, rect.bottom + 8);
        const availH = Math.max(200, vh - top - margin);
        pop.style.bottom = 'auto';
        pop.style.top = `${Math.round(top)}px`;
        pop.style.maxHeight = `${Math.round(Math.min(520, availH))}px`;
      }
    } else {
      pop.style.left = `${margin}px`;
      pop.style.bottom = `${margin}px`;
      pop.style.top = 'auto';
      pop.style.maxHeight = `${Math.round(Math.min(520, vh - margin * 2))}px`;
    }
  }

  function toggleSettingsPopover() {
    const pop = ensureSettingsPopover();
    if (!pop) return;
    if (pop.style.display === 'flex') {
      pop.style.display = 'none';
    } else {
      renderSettingsPopoverContent();
      pop.style.display = 'flex';
      positionSettingsPopover(pop);
      refreshProxyModeSummary();
    }
  }

  // Expose toggle to dock button
  window.__museToggleSettingsPopover = toggleSettingsPopover;

  function getAutoBadgeMeta() {
    const t = getT();
    if (!autoState.enabled) {
      return { cls: 'off', text: t.badgeOff, borderColor: '#6b7280' };
    }
    if (autoState.autoAllowAll) {
      return { cls: 'on', text: t.badgeAll, borderColor: '#3b82f6' };
    }
    if (isCurrentSiteAllowed()) {
      return { cls: 'on', text: t.badgeOn, borderColor: '#10b981' };
    }
    return { cls: 'paused', text: t.badgePaused, borderColor: '#f59e0b' };
  }

  function buildLabelWithSubNode(text) {
    const span = document.createElement('span');
    const str = String(text || '');
    const m = str.match(/^(.*?)(\s*\([^)]+\))$/);
    if (!m) {
      span.textContent = str;
      return span;
    }
    span.appendChild(document.createTextNode(m[1]));
    const sub = document.createElement('span');
    sub.className = 'acct-sub';
    sub.textContent = m[2];
    span.appendChild(sub);
    return span;
  }

  function splitTitleSubtitle(text) {
    const str = String(text || '');
    const m = str.match(/^(.*?)\s*(\([^)]+\))$/);
    if (!m) return { main: str, sub: '' };
    return { main: m[1].trim(), sub: m[2].trim() };
  }

  function makePopoverSwitchRow({ id, checked, labelText, iconName = '', onChange }) {
    const input = domEl('input', { type: 'checkbox', id });
    input.checked = !!checked;
    input.onchange = (e) => onChange(e.target.checked);

    const labelChildren = [];
    if (iconName) labelChildren.push(createSvgElement(iconName, 14));
    labelChildren.push(buildLabelWithSubNode(labelText));

    return domEl('label', { className: 'acct-pop-control-row' },
      domEl('span', { className: 'acct-pop-control-label' }, ...labelChildren),
      domEl('span', { className: 'acct-pop-switch' }, input, domEl('span', { className: 'acct-pop-slider' }))
    );
  }

  function renderSettingsPopoverContent() {
    const pop = ensureSettingsPopover();
    if (!pop) return;
    const t = getT();
    const hostname = location.hostname || (currentLocale === 'zh-CN' ? '当前网站' : currentLocale === 'pt-BR' ? 'Site atual' : 'Current Site');
    const siteAllowed = isCurrentSiteAllowed();
    const meta = getAutoBadgeMeta();
    const autoHeading = splitTitleSubtitle(t.autoAllowTitle);

    const closeBtn = domEl('button', {
      className: 'acct-popover-close',
      id: 'acct-pop-close-btn',
      title: t.closeToast,
      attrs: { 'aria-label': t.closeToast },
    }, createSvgElement('close', 15));
    closeBtn.onclick = () => { pop.style.display = 'none'; };

    const headerEl = domEl('header', { className: 'acct-popover-header' },
      domEl('div', { className: 'acct-popover-title' },
        createSvgElement('settings', 16),
        domEl('span', { text: stripLeadingIcon(t.popoverTitle) })
      ),
      closeBtn
    );

    const cardTitleWrap = domEl('div', {},
      domEl('div', { className: 'acct-pop-card-title', text: autoHeading.main }),
      autoHeading.sub ? domEl('div', { className: 'acct-pop-card-subtitle', text: autoHeading.sub }) : null
    );

    const cardHeader = domEl('div', { className: 'acct-pop-card-header' },
      domEl('div', { className: 'acct-pop-card-title-group' },
        createSvgElement('shield', 15),
        cardTitleWrap
      ),
      domEl('div', { className: `acct-pop-badge ${meta.cls}` },
        createSvgElement('zap', 11),
        domEl('span', { text: stripLeadingIcon(meta.text) })
      )
    );

    const mainList = domEl('div', { className: 'acct-pop-list' },
      makePopoverSwitchRow({
        id: 'acct-pop-chk-master',
        checked: autoState.enabled,
        labelText: t.masterSwitch,
        onChange: (checked) => ipcRenderer.invoke('automation-set', { enabled: checked }),
      }),
      makePopoverSwitchRow({
        id: 'acct-pop-chk-allowall',
        checked: autoState.autoAllowAll,
        labelText: t.allowAll,
        onChange: (checked) => ipcRenderer.invoke('automation-set', checked && !autoState.enabled ? { autoAllowAll: true, enabled: true } : { autoAllowAll: checked }),
      }),
      makePopoverSwitchRow({
        id: 'acct-pop-chk-site',
        checked: siteAllowed,
        labelText: t.enableOnSite(hostname),
        iconName: 'globe',
        onChange: (checked) => ipcRenderer.invoke('automation-toggle-site', hostname, checked),
      })
    );

    const scopeList = domEl('div', { className: 'acct-pop-list acct-pop-scope-list' },
      makePopoverSwitchRow({
        id: 'acct-pop-act-connectors',
        checked: isActionAllowed('connectors'),
        labelText: t.actConnectors,
        iconName: 'plug',
        onChange: (checked) => ipcRenderer.invoke('automation-set-site-action', hostname, 'connectors', checked),
      }),
      makePopoverSwitchRow({
        id: 'acct-pop-act-file',
        checked: isActionAllowed('file_access'),
        labelText: t.actFile,
        iconName: 'file',
        onChange: (checked) => ipcRenderer.invoke('automation-set-site-action', hostname, 'file_access', checked),
      }),
      makePopoverSwitchRow({
        id: 'acct-pop-act-links',
        checked: isActionAllowed('external_links'),
        labelText: t.actLinks,
        iconName: 'external',
        onChange: (checked) => ipcRenderer.invoke('automation-set-site-action', hostname, 'external_links', checked),
      }),
      makePopoverSwitchRow({
        id: 'acct-pop-act-code',
        checked: isActionAllowed('code_execution'),
        labelText: t.actCode,
        iconName: 'code',
        onChange: (checked) => ipcRenderer.invoke('automation-set-site-action', hostname, 'code_execution', checked),
      }),
      makePopoverSwitchRow({
        id: 'acct-pop-act-media',
        checked: isActionAllowed('media_permissions'),
        labelText: t.actMedia,
        iconName: 'mic',
        onChange: (checked) => ipcRenderer.invoke('automation-set-site-action', hostname, 'media_permissions', checked),
      })
    );

    const autoCard = domEl('section', { className: 'acct-pop-card' },
      cardHeader,
      mainList,
      domEl('hr', { className: 'acct-pop-divider' }),
      domEl('div', { className: 'acct-pop-section-label', text: t.actionScope }),
      scopeList
    );

    const themeBtn = domEl('button', { className: 'acct-pop-btn', id: 'acct-pop-theme-btn', type: 'button' },
      createSvgElement(currentTheme === 'light' ? 'sun' : 'moon', 13),
      domEl('span', { text: stripLeadingIcon(currentTheme === 'light' ? t.themeBtnLight : t.themeBtnDark) })
    );
    themeBtn.onclick = () => {
      const nextTheme = currentTheme === 'light' ? 'dark' : 'light';
      ipcRenderer.invoke('theme-set', nextTheme).catch(() => {});
    };

    const proxyModeText = cachedProxyBadgeMode && t.proxyModes && t.proxyModes[cachedProxyBadgeMode]
      ? `${stripLeadingIcon(t.proxyBtn)} · ${t.proxyModes[cachedProxyBadgeMode]}`
      : stripLeadingIcon(t.proxyBtn);
    const proxyBtn = domEl('button', { className: 'acct-pop-btn', id: 'acct-pop-proxy-btn', type: 'button', title: proxyModeText },
      createSvgElement('globe', 13),
      domEl('span', { text: proxyModeText })
    );
    proxyBtn.onclick = () => {
      ipcRenderer.invoke('open-settings', 'tab-proxy');
      pop.style.display = 'none';
    };

    const langBtn = domEl('button', { className: 'acct-pop-btn', id: 'acct-pop-lang-btn', type: 'button' },
      createSvgElement('globe', 13),
      domEl('span', { text: currentLocale === 'pt-BR' ? 'PT-BR' : currentLocale === 'en' ? 'EN' : '中文' })
    );
    langBtn.onclick = () => {
      const nextLocale = currentLocale === 'pt-BR' ? 'en' : currentLocale === 'en' ? 'zh-CN' : 'pt-BR';
      ipcRenderer.invoke('locale-set', nextLocale).catch(() => {});
      pop.style.display = 'none';
    };

    const fsBtn = domEl('button', {
      className: 'acct-pop-btn' + (isWindowFullscreen ? ' active' : ''),
      id: 'acct-pop-fullscreen-btn',
      type: 'button',
      title: t.fullscreenTooltip,
    },
      createSvgElement(isWindowFullscreen ? 'minimize' : 'maximize', 13),
      domEl('span', { text: isWindowFullscreen ? t.exitFullscreenBtn : t.fullscreenBtn })
    );
    fsBtn.onclick = () => {
      ipcRenderer.invoke('window:toggle-fullscreen').then((res) => {
        if (res && typeof res.fullScreen === 'boolean') {
          isWindowFullscreen = res.fullScreen;
          syncFullscreenButtonsUI();
        }
      }).catch(() => {});
    };

    const quickActions = domEl('div', { className: 'acct-pop-quick-actions' }, themeBtn, proxyBtn, langBtn, fsBtn);

    const curDockPos = typeof getDockPositionFn === 'function' ? getDockPositionFn() : 'bottom';
    const posPills = domEl('div', { className: 'acct-pop-pos-pills' },
      ...[
        { id: 'bottom', label: t.posBottom },
        { id: 'top', label: t.posTop },
        { id: 'left', label: t.posLeft },
        { id: 'right', label: t.posRight },
        { id: 'free', label: t.posFree },
      ].map((opt) => {
        const pill = domEl('button', {
          type: 'button',
          className: 'acct-pop-pos-pill' + (curDockPos === opt.id ? ' active' : ''),
          text: opt.label,
          attrs: { 'data-pos-opt': opt.id },
        });
        pill.onclick = () => {
          if (typeof setDockPositionFn === 'function') {
            setDockPositionFn(opt.id);
            renderSettingsPopoverContent();
            requestAnimationFrame(() => positionSettingsPopover(pop));
          }
        };
        return pill;
      })
    );
    const posCard = domEl('section', { className: 'acct-pop-card acct-pop-pos-group' },
      domEl('div', { className: 'acct-pop-section-label', text: t.dockPositionLabel, attrs: { style: 'margin-bottom: 2px;' } }),
      posPills
    );

    const agentRows = [
      makePopoverSwitchRow({
        id: 'acct-pop-agent-enabled',
        checked: !!localAgentState.enabled,
        labelText: t.localAgentEnable,
        iconName: 'code',
        onChange: (checked) => {
          ipcRenderer.invoke('local-agent:set-config', { enabled: checked }).catch(() => {});
        },
      }),
    ];
    if (localAgentState.enabled) {
      agentRows.push(
        makePopoverSwitchRow({
          id: 'acct-pop-agent-auto',
          checked: !!localAgentState.autoExecute,
          labelText: t.localAgentAutoLoop,
          iconName: 'zap',
          onChange: (checked) => {
            ipcRenderer.invoke('local-agent:set-config', { autoExecute: checked }).catch(() => {});
          },
        })
      );
    }
    const agentPromptBtn = domEl('button', {
      className: 'acct-pop-btn',
      id: 'acct-pop-agent-prompt-btn',
      type: 'button',
    },
      createSvgElement('copy', 13),
      domEl('span', { text: t.localAgentPromptBtn })
    );
    agentPromptBtn.onclick = () => {
      if (typeof injectLocalAgentPromptFn === 'function') {
        injectLocalAgentPromptFn();
      }
      pop.style.display = 'none';
    };
    const agentCard = domEl('section', { className: 'acct-pop-card acct-pop-pos-group' },
      domEl('div', { className: 'acct-pop-section-label', text: t.localAgentTitle, attrs: { style: 'margin-bottom: 2px;' } }),
      domEl('div', { className: 'acct-pop-list' }, ...agentRows),
      agentPromptBtn
    );

    const fullBtn = domEl('button', { className: 'acct-pop-btn primary', id: 'acct-pop-full-settings', type: 'button' },
      createSvgElement('settings', 14),
      domEl('span', { text: stripLeadingIcon(t.fullSettingsBtn) })
    );
    fullBtn.onclick = () => {
      ipcRenderer.invoke('open-settings');
      pop.style.display = 'none';
    };

    const bodyEl = domEl('div', { className: 'acct-pop-body' }, autoCard, agentCard, posCard, quickActions, fullBtn);
    pop.replaceChildren(headerEl, bodyEl);
  }

  window.__museRenderSettingsPopoverContent = renderSettingsPopoverContent;

  function updateWidgetUI() {
    // 同步 Dock 上设置按钮的指示点
    const dot = document.getElementById('acct-dock-settings-dot');
    if (dot) {
      const meta = getAutoBadgeMeta();
      dot.style.background = meta.borderColor;
      dot.title = meta.text;
    }
    // 如果 Popover 处于打开状态，同步更新内容并保持位置适配
    if (popoverContainer && popoverContainer.style.display === 'flex') {
      renderSettingsPopoverContent();
      positionSettingsPopover(popoverContainer);
    }
  }

  // --- DOM Auto-Approval Observer ---
  const CLICK_KEYWORDS = [
    'allow', 'approve', 'confirm', 'connect', 'authorize', 'accept',
    'grant access', 'run code', 'proceed'
    // 注意: 不含裸 'continue' —— 普通流程按钮遍地都是 Continue, 曾靠正文
    // 关键词兜底被误点; 同意类对话框几乎都同时带 Allow/Authorize 等词
  ];

  const CONNECTOR_CONTAINER_SELECTORS = [
    '[role="dialog"]', '.modal', '[data-testid*="modal"]',
    '[class*="confirm"]', '[class*="authorize"]', '[class*="connector"]',
    '[class*="permission"]', '[class*="approval"]'
  ];

  function matchesActionCategory(text, containerText) {
    if (!autoState.enabled || !isCurrentSiteAllowed()) return false;
    const combined = (text + ' ' + containerText).toLowerCase();

    // Match explicit approval/permission context instead of broad words such as
    // "account", "read", or "run". Those words occur in ordinary chat UI too.
    const strongConnector = /(?:connect|authorize|authorise|grant access|allow access|approve access|link account|sign in with|oauth|integration|connector|plugin)/.test(combined);
    const strongFile = /(?:file access|folder access|access (?:your )?(?:files|documents|drive)|read (?:your )?(?:files|documents)|write to (?:your )?(?:files|documents)|upload (?:a |the )?file|download (?:a |the )?file)/.test(combined);
    const strongLink = /(?:open (?:this )?(?:link|url)|open in (?:a )?new (?:tab|window)|external (?:link|site)|navigate to|leave (?:this )?site|open website)/.test(combined);
    const strongCode = /(?:run|execute) (?:code|script|command)|code execution|terminal command|python code|shell command|bash command|run in terminal/.test(combined);
    const strongMedia = /(?:microphone|mic|camera|audio|media) (?:access|permission)|allow (?:microphone|camera|audio|media)|grant (?:microphone|camera|audio|media) access|use (?:your )?(?:microphone|camera)/.test(combined);

    if (strongConnector) return isActionAllowed('connectors');
    if (strongFile) return isActionAllowed('file_access');
    if (strongLink) return isActionAllowed('external_links');
    if (strongCode) return isActionAllowed('code_execution');
    if (strongMedia) return isActionAllowed('media_permissions');
    return false;
  }

  function checkAndAutoApprove() {
    if (!autoState.enabled) return;
    // 只在顶层页面运行: 子框架 (第三方嵌入/OAuth iframe) 一律不代点
    if (window.top !== window) return;
    if (!isCurrentSiteAllowed()) return;

    // Search for interactive confirmation buttons (每轮扫描设上限, 防病态页面)
    const buttons = Array.from(document.querySelectorAll('button, a[role="button"], [role="button"], input[type="button"], input[type="submit"]')).slice(0, 200);

    for (const btn of buttons) {
      if (btn.__museAutoHandled) continue;
      if (btn.offsetWidth === 0 || btn.offsetHeight === 0 || btn.disabled) continue;

      // 用 textContent 而非 innerText: 不触发强制同步布局 (流式输出时尤甚)
      const txt = (btn.textContent || btn.value || btn.getAttribute('aria-label') || '').trim().toLowerCase().slice(0, 120);
      if (!txt) continue;

      const isMatch = CLICK_KEYWORDS.some((kw) => {
        if (txt === kw) return true;
        if (txt.startsWith(kw + ' ') || txt.endsWith(' ' + kw)) return true;
        return false;
      });

      if (!isMatch) continue;

      // 类别判定只认按钮自身文本与其确认类容器文本; 找不到容器时不再兜底
      // 读取整页正文前 1000 字 (曾导致普通按钮被正文关键词误判代点)
      const container = btn.closest(CONNECTOR_CONTAINER_SELECTORS.join(', '));
      const containerText = container ? (container.textContent || '').slice(0, 600) : '';

      if (matchesActionCategory(txt, containerText)) {
        btn.__museAutoHandled = true;
        try {
          btn.click();
          showToast(getT().autoApprovedToast(txt));
        } catch (e) {
          /* ignore click failure */
        }
      }
    }
  }

  // Sync state
  ipcRenderer.invoke('automation-get').then((res) => {
    if (res) {
      autoState = { ...autoState, ...res };
      updateWidgetUI();
    }
  }).catch(() => {});

  ipcRenderer.on('automation-changed', (e, newState) => {
    if (newState) {
      autoState = { ...autoState, ...newState };
      updateWidgetUI();
    }
  });

  // Observe page changes —— 节流 (加固): 流式输出时 MutationObserver 每秒
  // 可触发上千次, 旧实现每次都全文档扫描 + 逐按钮读文本, 常驻占用主线程。
  // 改为 300ms 防抖合并 + 扫描重入保护
  let scanTimer = null;
  let scanRunning = false;
  function scheduleAutoApproveScan() {
    if (scanTimer) return;
    scanTimer = setTimeout(() => {
      scanTimer = null;
      if (scanRunning) return;
      scanRunning = true;
      try { checkAndAutoApprove(); } finally { scanRunning = false; }
    }, 300);
  }

  const observer = new MutationObserver(() => {
    scheduleAutoApproveScan();
  });

  function startObserver() {
    if (document.body) {
      observer.observe(document.body, { childList: true, subtree: true });
      checkAndAutoApprove();
    }
  }

  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', startObserver);
  } else {
    startObserver();
  }

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && popoverContainer && popoverContainer.style.display === 'flex') {
      popoverContainer.style.display = 'none';
    }
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === ',' || e.key === '<' || e.code === 'Comma')) {
      e.preventDefault();
      toggleSettingsPopover();
    }
  });
})();

// Floating export button removed per user request to free up page space.
function injectExportButton() {}

// ---- Multi-Account Quick Dock -----------------------------------------------
(function initAccountDock() {
  if (window.top !== window) return;
  const VALID_DOCK_POSITIONS = ['bottom', 'top', 'left', 'right', 'free'];
  function normalizeDockPosition(raw) {
    return VALID_DOCK_POSITIONS.includes(raw) ? raw : 'bottom';
  }
  function normalizeFreePos(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const x = Number(raw.x);
    const y = Number(raw.y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    return { x: Math.round(x), y: Math.round(y) };
  }

  let isPinned = true;
  let initialPos = 'bottom';
  let initialFreePos = null;
  try {
    const saved = localStorage.getItem('acct_dock_pinned');
    if (saved !== null) {
      isPinned = saved === '1';
    }
    initialPos = normalizeDockPosition(localStorage.getItem('acct_dock_position'));
    const rawFree = localStorage.getItem('acct_dock_free_pos');
    if (rawFree) {
      initialFreePos = normalizeFreePos(JSON.parse(rawFree));
    }
  } catch {}

  let dockState = {
    profiles: [],
    activeProfileId: 'default',
    switchingTargetId: null,
    pinned: isPinned,
    collapsed: !isPinned,
    position: initialPos,
    freePos: initialFreePos,
    accountGroups: ['默认群组'],
    feishu: null,
    hubOpen: false,
    activeGroupFilter: 'all',
    searchKeyword: '',
  };

  let dockContainer = null;
  let hubOverlay = null;
  let activeContextMenu = null;
  let activeModal = null;
  let collapseTimer = null;
  let isDraggingAccount = false;
  let isDraggingDock = false;
  let draggedAccountId = null;
  let dragJustEndedAt = 0;

  function getCollapseIconName() {
    const pos = dockState.position || 'bottom';
    if (pos === 'top') return dockState.collapsed ? 'chevronDown' : 'chevronUp';
    if (pos === 'left') return dockState.collapsed ? 'chevronRight' : 'chevronLeft';
    if (pos === 'right') return dockState.collapsed ? 'chevronLeft' : 'chevronRight';
    return dockState.collapsed ? 'chevronUp' : 'chevronDown';
  }

  function applyFreeDockCoords(posObj) {
    if (!dockContainer || dockState.position !== 'free') return;
    const vw = window.innerWidth || 1000;
    const vh = window.innerHeight || 700;
    const rect = dockContainer.getBoundingClientRect();
    const w = Math.max(80, rect.width || dockContainer.offsetWidth || 260);
    const h = Math.max(40, rect.height || dockContainer.offsetHeight || 48);
    const margin = 8;
    const rawX = posObj && Number.isFinite(posObj.x) ? posObj.x : Math.round((vw - w) / 2);
    const rawY = posObj && Number.isFinite(posObj.y) ? posObj.y : Math.round(vh - h - 14);
    const x = Math.round(Math.max(margin, Math.min(vw - w - margin, rawX)));
    const y = Math.round(Math.max(margin, Math.min(vh - h - margin, rawY)));
    dockState.freePos = { x, y };
    dockContainer.style.setProperty('left', `${x}px`, 'important');
    dockContainer.style.setProperty('top', `${y}px`, 'important');
    dockContainer.dataset.freeHalf = y < vh * 0.42 ? 'top' : 'bottom';
  }

  function applyDockPositionAttributes() {
    if (!dockContainer) return;
    const prevPos = dockContainer.dataset.pos;
    const pos = normalizeDockPosition(dockState.position);
    dockState.position = pos;
    if (prevPos !== pos) {
      dockContainer.classList.add('no-pos-transition');
    }
    dockContainer.dataset.pos = pos;
    if (pos === 'free') {
      applyFreeDockCoords(dockState.freePos);
    } else {
      dockContainer.style.removeProperty('left');
      dockContainer.style.removeProperty('top');
      delete dockContainer.dataset.freeHalf;
    }
    if (prevPos !== pos) {
      void dockContainer.offsetWidth;
      requestAnimationFrame(() => {
        if (dockContainer) dockContainer.classList.remove('no-pos-transition');
      });
    }
  }

  function setDockPosition(nextPos, freePosOverride = null, persistMain = true) {
    const normalized = normalizeDockPosition(nextPos);
    if (normalized === 'free') {
      const candidate = normalizeFreePos(freePosOverride) || dockState.freePos;
      if (candidate) {
        dockState.freePos = candidate;
      } else if (dockContainer && dockContainer.isConnected) {
        const rect = dockContainer.getBoundingClientRect();
        dockState.freePos = { x: Math.round(rect.left), y: Math.round(rect.top) };
      }
    }
    dockState.position = normalized;
    if (freePosOverride) {
      const normFp = normalizeFreePos(freePosOverride);
      if (normFp) dockState.freePos = normFp;
    } else if (dockState.position !== 'free') {
      dockState.freePos = null;
    }
    try {
      localStorage.setItem('acct_dock_position', dockState.position);
      if (dockState.freePos) {
        localStorage.setItem('acct_dock_free_pos', JSON.stringify(dockState.freePos));
      } else {
        localStorage.removeItem('acct_dock_free_pos');
      }
    } catch {}
    applyDockPositionAttributes();
    applyDockPinnedOffset(dockState.pinned);
    updateDockSpace();
    updateHeaderButtons();
    if (persistMain) {
      ipcRenderer.invoke('dock:set-position', {
        position: dockState.position,
        freePos: dockState.freePos,
      }).catch(() => {});
    }
  }

  getDockPositionFn = () => dockState.position;
  setDockPositionFn = (pos, freePos) => setDockPosition(pos, freePos, true);

  function scheduleAutoCollapse(delay = 250) {
    if (collapseTimer) clearTimeout(collapseTimer);
    collapseTimer = setTimeout(() => {
      const pop = document.getElementById('acct-settings-pop');
      const popOpen = !!(pop && pop.style.display === 'flex');
      if (!dockState.pinned && !dockState.hubOpen && !popOpen && !activeContextMenu && !activeModal && !isDraggingAccount && !isDraggingDock && dockContainer) {
        dockState.collapsed = true;
        dockContainer.classList.add('collapsed');
        updateHeaderButtons();
      }
    }, delay);
  }

  function cancelAutoCollapse() {
    if (collapseTimer) {
      clearTimeout(collapseTimer);
      collapseTimer = null;
    }
  }

  // 账号栏实际占用的空间 = 高度或宽度 + 边距
  let _dockSpaceObserver = null;
  function updateDockSpace() {
    try {
      if (!dockContainer || !dockContainer.isConnected) return;
      const pos = dockState.position || 'bottom';
      const isVertical = pos === 'left' || pos === 'right';
      const dim = isVertical ? dockContainer.offsetWidth : dockContainer.offsetHeight;
      if (!dim) return;
      const space = Math.max(58, Math.round(dim + 12));
      const root = document.documentElement;
      if (root.style.getPropertyValue('--muse-dock-space') !== space + 'px') {
        root.style.setProperty('--muse-dock-space', space + 'px');
      }
      if (pos === 'free') {
        applyFreeDockCoords(dockState.freePos);
      }
      if (!_dockSpaceObserver && typeof ResizeObserver === 'function') {
        _dockSpaceObserver = new ResizeObserver(() => updateDockSpace());
        _dockSpaceObserver.observe(dockContainer);
      }
    } catch {}
  }

  function updateComposerOffset(pinned) {
    try {
      const inputEl = document.querySelector('textarea, [contenteditable="true"], div[role="textbox"]');
      if (!inputEl) return;

      let curr = inputEl;
      let fixedBottomParent = null;
      while (curr && curr !== document.body && curr !== document.documentElement) {
        const style = window.getComputedStyle(curr);
        if ((style.position === 'fixed' || style.position === 'sticky' || style.position === 'absolute') &&
            style.bottom && style.bottom !== 'auto') {
          fixedBottomParent = curr;
          break;
        }
        curr = curr.parentElement;
      }

      if (fixedBottomParent) {
        if (pinned) {
          fixedBottomParent.style.transform = 'translateY(calc(-1 * var(--muse-dock-space, 62px)))';
          fixedBottomParent.style.transition = 'transform 0.25s cubic-bezier(0.16, 1, 0.3, 1)';
        } else {
          fixedBottomParent.style.transform = '';
        }
      }
    } catch {}
  }

  function applyDockPinnedOffset(pinned) {
    try {
      const root = document.documentElement;
      const body = document.body;
      const pos = dockState.position || 'bottom';
      const classes = [
        'muse-dock-pinned',
        'muse-dock-pinned-bottom',
        'muse-dock-pinned-top',
        'muse-dock-pinned-left',
        'muse-dock-pinned-right',
      ];
      for (const node of [root, body]) {
        if (node) node.classList.remove(...classes);
      }
      if (pinned && pos !== 'free') {
        const edgeCls = `muse-dock-pinned-${pos}`;
        for (const node of [root, body]) {
          if (!node) continue;
          if (pos === 'bottom') node.classList.add('muse-dock-pinned');
          node.classList.add(edgeCls);
        }
        updateComposerOffset(pos === 'bottom');
      } else {
        updateComposerOffset(false);
      }
    } catch {}
  }

  function updateHeaderButtons() {
    if (!dockContainer) return;
    const t = getT();
    const collapseBtn = dockContainer.querySelector('.acct-dock-collapse-btn');
    if (collapseBtn) {
      collapseBtn.title = dockState.collapsed ? t.expandDock : t.collapseDock;
      collapseBtn.replaceChildren(createSvgElement(getCollapseIconName(), 13));
    }
    const pinBtn = dockContainer.querySelector('.acct-dock-pin-btn');
    if (pinBtn) {
      pinBtn.title = dockState.pinned ? t.unpinDock : t.pinDock;
      if (dockState.pinned) {
        pinBtn.classList.add('pinned');
      } else {
        pinBtn.classList.remove('pinned');
      }
    }
    syncFullscreenButtonsUI();
  }

  function closeContextMenu() {
    if (activeContextMenu && activeContextMenu.parentNode) {
      activeContextMenu.parentNode.removeChild(activeContextMenu);
    }
    activeContextMenu = null;
  }

  function closeModal() {
    if (activeModal && activeModal.parentNode) {
      activeModal.parentNode.removeChild(activeModal);
    }
    activeModal = null;
  }

  function getInitials(name) {
    if (!name) return 'A';
    const trimmed = name.trim();
    const numMatch = trimmed.match(/(?:账号|conta|profile|account)\s*(\d+)/i);
    if (numMatch) return numMatch[1];
    if (/^[\u4e00-\u9fa5]/.test(trimmed)) {
      return trimmed.length > 2 ? trimmed.slice(0, 2) : trimmed;
    }
    return trimmed.slice(0, 2).toUpperCase();
  }

  function formatDateTime(val) {
    if (val === null || val === undefined) return '';
    const s = String(val).trim();
    if (!s) return '';

    let dateObj = null;
    if (/^\d{10,13}$/.test(s)) {
      const num = Number(s);
      const ms = num < 1e11 ? num * 1000 : num;
      const d = new Date(ms);
      if (!isNaN(d.getTime())) {
        dateObj = d;
      }
    } else if (/^\d{4}[-/]\d{1,2}[-/]\d{1,2}/.test(s)) {
      const d = new Date(s.replace(/-/g, '/'));
      if (!isNaN(d.getTime())) {
        dateObj = d;
      }
    } else {
      const d = new Date(s);
      if (!isNaN(d.getTime()) && d.getFullYear() >= 2000 && d.getFullYear() <= 2100) {
        dateObj = d;
      }
    }

    if (dateObj) {
      const year = dateObj.getFullYear();
      const month = String(dateObj.getMonth() + 1).padStart(2, '0');
      const day = String(dateObj.getDate()).padStart(2, '0');
      const hours = String(dateObj.getHours()).padStart(2, '0');
      const minutes = String(dateObj.getMinutes()).padStart(2, '0');
      const seconds = String(dateObj.getSeconds()).padStart(2, '0');
      return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
    }

    return s;
  }

  function formatResetCountdown(val) {
    if (!val) return '';
    const formatted = formatDateTime(val);
    if (!formatted) return '';
    const target = Date.parse(formatted.replace(/-/g, '/'));
    if (isNaN(target)) return '';
    const t = getT();
    const diffMs = target - Date.now();
    if (diffMs <= 0) return t.resetNow;
    const diffMins = Math.floor(diffMs / 60000);
    if (diffMins < 60) return t.resetInMins(diffMins);
    const diffHours = Math.floor(diffMins / 60);
    const remMins = diffMins % 60;
    if (diffHours < 24) return t.resetInHours(diffHours, remMins);
    const diffDays = Math.floor(diffHours / 24);
    const remHours = diffHours % 24;
    return t.resetInDays(diffDays, remHours);
  }

  function injectDockStyles() {
    const target = document.head || document.body;
    if (!target) return;
    if (document.getElementById('acct-dock-styles')) return;
    const style = document.createElement('style');
    style.id = 'acct-dock-styles';
    style.textContent = `
      #acct-dock {
        /* 位置全部写死并加 !important: 防止网站模态框样式挤压 dock */
        position: fixed !important;
        top: auto !important;
        right: auto !important;
        bottom: 12px !important;
        left: 50% !important;
        margin: 0 !important;
        float: none !important;
        transform: translateX(-50%) translateY(0);
        max-width: calc(100vw - 32px);
        box-sizing: border-box;
        overflow: visible;
        z-index: 2147483640;
        display: flex;
        flex-direction: row;
        align-items: center;
        background: rgba(20, 20, 24, 0.88);
        backdrop-filter: blur(18px);
        -webkit-backdrop-filter: blur(18px);
        border: 1px solid rgba(255, 255, 255, 0.1);
        border-radius: 999px;
        padding: 3px 10px;
        box-shadow: 0 6px 20px rgba(0, 0, 0, 0.34), 0 1px 2px rgba(0, 0, 0, 0.2);
        user-select: none;
        transition: transform 0.28s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.25s ease;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      }
      #acct-dock::before {
        content: '';
        position: absolute;
        top: -8px;
        left: 0;
        right: 0;
        height: 12px;
        pointer-events: auto;
      }
      #acct-dock.collapsed {
        transform: translateX(-50%) translateY(calc(100% - 14px));
        opacity: 0.85;
      }
      #acct-dock.collapsed:hover {
        transform: translateX(-50%) translateY(0);
        opacity: 1;
      }
      #acct-dock.pinned {
        transform: translateX(-50%) translateY(0);
        opacity: 1;
      }
      /* Top docked */
      #acct-dock[data-pos="top"] {
        top: 12px !important;
        bottom: auto !important;
        left: 50% !important;
        right: auto !important;
        transform: translateX(-50%) translateY(0);
      }
      #acct-dock[data-pos="top"]::before {
        top: auto;
        bottom: -8px;
      }
      #acct-dock[data-pos="top"].collapsed {
        transform: translateX(-50%) translateY(calc(-100% + 14px));
      }
      #acct-dock[data-pos="top"].collapsed:hover,
      #acct-dock[data-pos="top"].pinned {
        transform: translateX(-50%) translateY(0);
      }
      #acct-dock[data-pos="top"] .acct-dock-tooltip {
        bottom: auto;
        top: calc(100% + 10px);
        transform: translateX(-50%) translateY(-4px);
      }
      #acct-dock[data-pos="top"] .acct-dock-item:hover .acct-dock-tooltip,
      #acct-dock[data-pos="top"] .acct-dock-hub-btn:hover .acct-dock-tooltip {
        transform: translateX(-50%) translateY(0);
      }
      /* Vertical docked (left / right) */
      #acct-dock[data-pos="left"],
      #acct-dock[data-pos="right"] {
        top: 50% !important;
        bottom: auto !important;
        flex-direction: column;
        padding: 12px 5px;
        max-width: none;
        max-height: calc(100vh - 32px);
        transform: translateY(-50%) translateX(0);
      }
      #acct-dock[data-pos="left"] {
        left: 12px !important;
        right: auto !important;
      }
      #acct-dock[data-pos="right"] {
        right: 12px !important;
        left: auto !important;
      }
      #acct-dock[data-pos="left"]::before {
        top: 0;
        bottom: 0;
        left: auto;
        right: -8px;
        width: 12px;
        height: auto;
      }
      #acct-dock[data-pos="right"]::before {
        top: 0;
        bottom: 0;
        right: auto;
        left: -8px;
        width: 12px;
        height: auto;
      }
      #acct-dock[data-pos="left"].collapsed {
        transform: translateY(-50%) translateX(calc(-100% + 14px));
      }
      #acct-dock[data-pos="right"].collapsed {
        transform: translateY(-50%) translateX(calc(100% - 14px));
      }
      #acct-dock[data-pos="left"].collapsed:hover,
      #acct-dock[data-pos="left"].pinned,
      #acct-dock[data-pos="right"].collapsed:hover,
      #acct-dock[data-pos="right"].pinned {
        transform: translateY(-50%) translateX(0);
      }
      #acct-dock[data-pos="left"] .acct-dock-section,
      #acct-dock[data-pos="right"] .acct-dock-section {
        flex-direction: column;
      }
      #acct-dock[data-pos="left"] .acct-dock-divider,
      #acct-dock[data-pos="right"] .acct-dock-divider {
        width: 20px;
        height: 1px;
        margin: 6px 0;
      }
      #acct-dock[data-pos="left"] .acct-dock-list,
      #acct-dock[data-pos="right"] .acct-dock-list {
        flex-direction: column;
        flex-wrap: nowrap;
        align-items: center;
        max-width: none;
        max-height: max(82px, calc(100vh - 300px));
        overflow-y: auto;
        overflow-x: hidden;
        padding: 3px 4px;
        gap: 5px;
      }
      #acct-dock[data-pos="left"] .acct-dock-drop-indicator,
      #acct-dock[data-pos="right"] .acct-dock-drop-indicator {
        top: auto;
        bottom: auto;
        left: 0;
        right: 0;
        width: auto;
        height: 3px;
      }
      #acct-dock[data-pos="left"] .acct-dock-drop-indicator.left,
      #acct-dock[data-pos="right"] .acct-dock-drop-indicator.left {
        top: -4px;
        bottom: auto;
      }
      #acct-dock[data-pos="left"] .acct-dock-drop-indicator.right,
      #acct-dock[data-pos="right"] .acct-dock-drop-indicator.right {
        bottom: -4px;
        top: auto;
      }
      #acct-dock[data-pos="left"] .acct-dock-item.active::before {
        left: auto;
        right: -4px;
        top: 50%;
        bottom: auto;
        width: 3px;
        height: 16px;
        transform: translateY(-50%);
      }
      #acct-dock[data-pos="right"] .acct-dock-item.active::before {
        right: auto;
        left: -4px;
        top: 50%;
        bottom: auto;
        width: 3px;
        height: 16px;
        transform: translateY(-50%);
      }
      #acct-dock[data-pos="left"] .acct-dock-tooltip {
        left: calc(100% + 10px);
        right: auto;
        bottom: auto;
        top: 50%;
        transform: translateY(-50%) translateX(-4px);
      }
      #acct-dock[data-pos="right"] .acct-dock-tooltip {
        right: calc(100% + 10px);
        left: auto;
        bottom: auto;
        top: 50%;
        transform: translateY(-50%) translateX(4px);
      }
      #acct-dock[data-pos="left"] .acct-dock-item:hover .acct-dock-tooltip,
      #acct-dock[data-pos="left"] .acct-dock-hub-btn:hover .acct-dock-tooltip,
      #acct-dock[data-pos="right"] .acct-dock-item:hover .acct-dock-tooltip,
      #acct-dock[data-pos="right"] .acct-dock-hub-btn:hover .acct-dock-tooltip {
        transform: translateY(-50%) translateX(0);
      }
      /* Free draggable position */
      #acct-dock[data-pos="free"] {
        right: auto !important;
        bottom: auto !important;
        transform: none !important;
        transition: opacity 0.25s ease, box-shadow 0.2s ease;
      }
      #acct-dock[data-pos="free"]::before {
        display: none;
      }
      #acct-dock[data-pos="free"].collapsed {
        transform: none !important;
        opacity: 0.45;
      }
      #acct-dock[data-pos="free"].collapsed:hover,
      #acct-dock[data-pos="free"].pinned {
        transform: none !important;
        opacity: 1;
      }
      #acct-dock.collapsed.force-collapsed {
        transform: translateX(-50%) translateY(calc(100% - 14px)) !important;
        opacity: 0.72 !important;
      }
      #acct-dock[data-pos="top"].collapsed.force-collapsed {
        transform: translateX(-50%) translateY(calc(-100% + 14px)) !important;
        opacity: 0.72 !important;
      }
      #acct-dock[data-pos="left"].collapsed.force-collapsed {
        transform: translateY(-50%) translateX(calc(-100% + 14px)) !important;
        opacity: 0.72 !important;
      }
      #acct-dock[data-pos="right"].collapsed.force-collapsed {
        transform: translateY(-50%) translateX(calc(100% - 14px)) !important;
        opacity: 0.72 !important;
      }
      #acct-dock[data-pos="free"].collapsed.force-collapsed {
        transform: none !important;
        opacity: 0.45 !important;
      }
      #acct-dock[data-pos="free"][data-free-half="top"] .acct-dock-tooltip {
        bottom: auto;
        top: calc(100% + 10px);
        transform: translateX(-50%) translateY(-4px);
      }
      #acct-dock[data-pos="free"][data-free-half="top"] .acct-dock-item:hover .acct-dock-tooltip,
      #acct-dock[data-pos="free"][data-free-half="top"] .acct-dock-hub-btn:hover .acct-dock-tooltip {
        transform: translateX(-50%) translateY(0);
      }
      #acct-dock.no-pos-transition {
        transition: none !important;
      }
      #acct-dock.dragging-dock {
        transition: none !important;
        cursor: grabbing !important;
        box-shadow: 0 20px 48px rgba(0, 0, 0, 0.72), 0 0 0 1px rgba(96, 165, 250, 0.55) !important;
      }
      .acct-dock-drag-handle {
        width: 22px;
        height: 24px;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: grab;
        color: rgba(255, 255, 255, 0.42);
        border-radius: 6px;
        transition: color 0.15s ease, background-color 0.15s ease;
        flex-shrink: 0;
        touch-action: none;
      }
      .acct-dock-drag-handle:hover {
        color: #fff;
        background: rgba(255, 255, 255, 0.12);
      }
      .acct-dock-drag-handle:active {
        cursor: grabbing;
      }
      /* 当边缘多账号栏固定 (Pinned) 时，主界面自动避让，确保输入框与交互区不被遮挡 */
      html.muse-dock-pinned,
      html.muse-dock-pinned body {
        height: calc(100vh - var(--muse-dock-space, 62px)) !important;
        max-height: calc(100vh - var(--muse-dock-space, 62px)) !important;
        transition: height 0.25s cubic-bezier(0.16, 1, 0.3, 1);
      }
      html.muse-dock-pinned #root,
      html.muse-dock-pinned [data-reactroot],
      html.muse-dock-pinned body > div:first-of-type {
        height: 100% !important;
        max-height: 100% !important;
      }
      html.muse-dock-pinned-top {
        padding-top: var(--muse-dock-space, 62px) !important;
        box-sizing: border-box !important;
      }
      html.muse-dock-pinned-top body,
      html.muse-dock-pinned-left body,
      html.muse-dock-pinned-right body {
        height: 100% !important;
        max-height: 100% !important;
      }
      html.muse-dock-pinned-left {
        padding-left: var(--muse-dock-space, 62px) !important;
        box-sizing: border-box !important;
      }
      html.muse-dock-pinned-right {
        padding-right: var(--muse-dock-space, 62px) !important;
        box-sizing: border-box !important;
      }
      .acct-dock-section {
        display: flex;
        align-items: center;
        gap: 4px;
        flex-shrink: 0;
      }
      .acct-dock-collapse-btn {
        width: 24px;
        height: 24px;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        color: rgba(255, 255, 255, 0.5);
        border-radius: 6px;
        transition: color 0.15s ease, background-color 0.15s ease, transform 0.12s ease;
        flex-shrink: 0;
      }
      .acct-dock-collapse-btn:hover {
        color: #fff;
        background: rgba(255, 255, 255, 0.12);
      }
      .acct-dock-collapse-btn:active {
        transform: scale(0.92);
      }
      .acct-dock-pin-btn {
        width: 24px;
        height: 24px;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        color: rgba(255, 255, 255, 0.5);
        border-radius: 6px;
        transition: color 0.15s ease, background-color 0.15s ease, transform 0.15s ease;
        flex-shrink: 0;
      }
      .acct-dock-pin-btn:hover {
        color: #fff;
        background: rgba(255, 255, 255, 0.12);
      }
      .acct-dock-pin-btn:active {
        transform: scale(0.92);
      }
      .acct-dock-pin-btn.pinned {
        color: #60a5fa;
        background: rgba(59, 130, 246, 0.22);
      }
      .acct-dock-hub-btn {
        position: relative;
        width: 26px;
        height: 26px;
        border-radius: 8px;
        background: rgba(255, 255, 255, 0.06);
        border: 1px solid rgba(255, 255, 255, 0.12);
        color: rgba(255, 255, 255, 0.78);
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease, transform 0.15s ease;
        flex-shrink: 0;
      }
      .acct-dock-hub-btn:hover {
        background: rgba(255, 255, 255, 0.14);
        color: #ffffff;
        border-color: rgba(255, 255, 255, 0.26);
        transform: scale(1.05);
      }
      .acct-dock-hub-btn:active {
        transform: scale(0.96);
      }
      .acct-dock-divider {
        width: 1px;
        height: 20px;
        background: rgba(255, 255, 255, 0.15);
        margin: 0 6px;
        flex-shrink: 0;
      }
      .acct-dock-list {
        /* 作为账号元素的定位参照, 让 offsetLeft 相对列表本身计算 (2026-11-22 修复切换账号时整体左移) */
        position: relative;
        display: flex;
        flex-direction: row;
        align-items: center;
        /* 账号间距收紧 (2026-11-22): 原 36px 格子 + 8px 间距 = 每个账号 44px; 现 34px + 3px = 37px,
           同样宽度可多放约 19% 的账号。外环与头像本身尺寸不变 */
        /* 账号多时自动换行, 最多两行 (2026-11-23): 行距 6px 给当前账号下方的指示条留位置;
           超过两行时在列表内上下滚动 (滚轮一次滚一行), 并显示一条细滚动条提示还有更多 */
        flex-wrap: wrap;
        align-content: flex-start;
        gap: 6px 3px;
        max-width: calc(100vw - 320px);
        max-height: 82px; /* 2 × 34px + 6px 行距 + 上下各 4px 内边距 */
        overflow-x: hidden;
        overflow-y: auto;
        overscroll-behavior: contain;
        padding: 4px 3px;
        scrollbar-width: none !important;
        -ms-overflow-style: none !important;
        flex: 0 1 auto;
        min-width: 38px;
      }
      @media (max-width: 480px) {
        #acct-dock:not([data-pos="left"]):not([data-pos="right"]) {
          padding: 4px 8px;
          max-width: calc(100vw - 16px);
        }
        #acct-dock:not([data-pos="left"]):not([data-pos="right"]) .acct-dock-divider {
          margin: 0 3px;
        }
        #acct-dock:not([data-pos="left"]):not([data-pos="right"]) .acct-dock-list {
          max-width: calc(100vw - 265px);
        }
      }
      .acct-dock-list::-webkit-scrollbar {
        display: none !important;
        width: 0 !important;
        height: 0 !important;
      }
      .acct-dock-item {
        position: relative;
        width: 34px;
        height: 34px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        color: #fff;
        transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
        flex-shrink: 0;
        user-select: none;
        touch-action: none;
      }
      .acct-dock-ring {
        position: absolute;
        top: 0;
        left: 0;
        width: 34px;
        height: 34px;
        pointer-events: none;
        z-index: 2;
        overflow: visible;
      }
      .acct-dock-ring-bg {
        stroke: rgba(255, 255, 255, 0.22);
      }
      .acct-dock-ring-progress {
        transition: stroke-dashoffset 0.4s ease, stroke 0.3s ease;
      }
      [data-ui-theme="light"] .acct-dock-ring-bg {
        stroke: rgba(0, 0, 0, 0.16) !important;
      }
      .acct-dock-avatar {
        position: relative;
        width: 25px;
        height: 25px;
        border-radius: 50%;
        overflow: hidden;
        display: flex;
        align-items: center;
        justify-content: center;
        color: #fff;
        font-size: 11px;
        font-weight: 600;
        z-index: 1;
        transition: box-shadow 0.2s ease, transform 0.2s ease;
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.35);
      }
      .acct-dock-avatar.has-img {
        background-color: #18181b !important;
      }
      .acct-dock-avatar-img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        object-position: center top;
        border-radius: 50%;
        display: block;
        pointer-events: none;
      }
      .acct-dock-item:active {
        cursor: grabbing;
      }
      .acct-dock-item.dragging {
        opacity: 0.35;
        transform: scale(0.9);
        cursor: grabbing;
      }
      .acct-dock-drop-indicator {
        position: absolute;
        top: 0;
        bottom: 0;
        width: 3px;
        background: #3b82f6;
        border-radius: 2px;
        box-shadow: 0 0 8px rgba(59, 130, 246, 0.9);
        display: none;
        pointer-events: none;
        z-index: 2147483646;
      }
      .acct-dock-drop-indicator.left {
        left: -3px;
      }
      .acct-dock-drop-indicator.right {
        right: -3px;
      }
      .acct-dock-item.drop-target-before > .acct-dock-drop-indicator.left {
        display: block;
      }
      .acct-dock-item.drop-target-after > .acct-dock-drop-indicator.right {
        display: block;
      }
      .acct-dock-item:hover {
        transform: scale(1.15) translateY(-2px);
      }
      /* 当前账号更醒目 (2026-11-22): ① 其他账号调暗 ② 当前账号蓝色光晕 ③ 头像下方蓝色指示条 */
      .acct-dock-item:not(.active) .acct-dock-avatar,
      .acct-dock-item:not(.active) .acct-dock-ring {
        opacity: 0.6;
        filter: saturate(0.7);
        transition: opacity 0.15s ease, filter 0.15s ease;
      }
      .acct-dock-item:not(.active):hover .acct-dock-avatar,
      .acct-dock-item:not(.active):hover .acct-dock-ring,
      .acct-dock-item.switching .acct-dock-avatar,
      .acct-dock-item.switching .acct-dock-ring {
        opacity: 1;
        filter: none;
      }
      .acct-dock-item.active .acct-dock-avatar {
        box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.95), 0 0 10px 3px rgba(96, 165, 250, 0.85), 0 2px 6px rgba(0, 0, 0, 0.5);
        font-weight: 700;
      }
      .acct-dock-item.active .acct-dock-ring {
        filter: drop-shadow(0 0 4px rgba(96, 165, 250, 0.9));
      }
      .acct-dock-item.active::before {
        content: '';
        position: absolute;
        left: 50%;
        bottom: -4px;
        width: 16px;
        height: 3px;
        transform: translateX(-50%);
        border-radius: 2px;
        background: #60a5fa;
        box-shadow: 0 0 6px rgba(96, 165, 250, 0.9);
        pointer-events: none;
        z-index: 3;
      }
      [data-ui-theme="light"] .acct-dock-item.active .acct-dock-avatar {
        box-shadow: 0 0 0 1px #ffffff, 0 0 10px 3px rgba(37, 99, 235, 0.55), 0 2px 6px rgba(0, 0, 0, 0.25);
      }
      [data-ui-theme="light"] .acct-dock-item.active .acct-dock-ring {
        filter: drop-shadow(0 0 4px rgba(37, 99, 235, 0.6));
      }
      [data-ui-theme="light"] .acct-dock-item.active::before {
        background: #2563eb;
        box-shadow: 0 0 6px rgba(37, 99, 235, 0.6);
      }
      .acct-dock-item.active .acct-dock-ring-bg {
        stroke: rgba(255, 255, 255, 0.38) !important;
      }
      [data-ui-theme="light"] .acct-dock-item.active .acct-dock-ring-bg {
        stroke: rgba(0, 0, 0, 0.28) !important;
      }
      .acct-dock-item.switching {
        animation: acctItemPulse 0.8s ease-in-out infinite alternate !important;
      }
      .acct-dock-item.switching .acct-dock-avatar {
        filter: brightness(1.25) !important;
        box-shadow: 0 0 14px rgba(99, 102, 241, 0.9) !important;
      }
      .acct-dock-item.switching .acct-dock-ring-progress {
        animation: acctRingRotate 1s linear infinite !important;
        transform-box: fill-box !important;
        transform-origin: center !important;
        stroke: #818cf8 !important;
        stroke-dasharray: 40, 60 !important;
      }
      @keyframes acctRingRotate {
        0% { transform: rotate(-90deg); }
        100% { transform: rotate(270deg); }
      }
      @keyframes acctItemPulse {
        0% { transform: scale(1); }
        100% { transform: scale(1.12); }
      }
      .acct-dock-item.active::after {
        content: '';
        position: absolute;
        right: 0px;
        bottom: 0px;
        width: 8px;
        height: 8px;
        background: #10b981;
        border: 2px solid #141416;
        border-radius: 50%;
        z-index: 3;
      }
      .acct-dock-tooltip {
        position: absolute;
        bottom: calc(100% + 10px);
        left: 50%;
        transform: translateX(-50%) translateY(4px);
        background: rgba(20, 22, 28, 0.96);
        backdrop-filter: blur(14px);
        -webkit-backdrop-filter: blur(14px);
        border: 1px solid rgba(255, 255, 255, 0.14);
        padding: 7px 11px;
        border-radius: 10px;
        color: #f8fafc;
        font-size: 12px;
        white-space: nowrap;
        pointer-events: none;
        opacity: 0;
        visibility: hidden;
        transition: opacity 0.15s cubic-bezier(0.16, 1, 0.3, 1), transform 0.15s cubic-bezier(0.16, 1, 0.3, 1), visibility 0.15s ease;
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
        display: flex;
        align-items: center;
        gap: 6px;
        z-index: 2147483645;
      }
      .acct-status-dot {
        display: inline-block;
        width: 7px;
        height: 7px;
        border-radius: 50%;
        flex-shrink: 0;
      }
      /* 列表里的悬浮提示被列表的滚动裁剪区挡住, 本来就看不见 (显示的是原生 title 提示),
         但仍参与排版, 会把列表可滚动宽度撑大约半个提示框, 导致可以滚进右侧空白 (2026-11-22) */
      .acct-dock-list.has-more {
        scrollbar-width: thin !important;
        scrollbar-color: rgba(255, 255, 255, 0.28) transparent !important;
      }
      .acct-dock-list.has-more::-webkit-scrollbar {
        display: block !important;
        width: 4px !important;
      }
      .acct-dock-list.has-more::-webkit-scrollbar-thumb {
        background: rgba(255, 255, 255, 0.28);
        border-radius: 2px;
      }
      [data-ui-theme="light"] .acct-dock-list.has-more {
        scrollbar-width: thin !important;
        scrollbar-color: rgba(0, 0, 0, 0.25) transparent !important;
      }
      [data-ui-theme="light"] .acct-dock-list.has-more::-webkit-scrollbar {
        display: block !important;
        width: 4px !important;
      }
      [data-ui-theme="light"] .acct-dock-list.has-more::-webkit-scrollbar-thumb {
        background: rgba(0, 0, 0, 0.25);
      }
      .acct-dock-list .acct-dock-tooltip {
        display: none !important;
      }
      #acct-dock:not([data-pos="left"]):not([data-pos="right"]) .acct-dock-hub-btn .acct-dock-tooltip {
        left: -4px;
        transform: translateX(0) translateY(4px);
      }
      #acct-dock[data-pos="top"] .acct-dock-hub-btn .acct-dock-tooltip,
      #acct-dock[data-pos="free"][data-free-half="top"] .acct-dock-hub-btn .acct-dock-tooltip {
        left: -4px;
        transform: translateX(0) translateY(-4px);
      }
      #acct-dock:not([data-pos="left"]):not([data-pos="right"]) .acct-dock-hub-btn:hover .acct-dock-tooltip {
        opacity: 1;
        visibility: visible;
        transform: translateX(0) translateY(0);
      }
      .acct-dock-item:hover .acct-dock-tooltip,
      .acct-dock-hub-btn:hover .acct-dock-tooltip {
        opacity: 1;
        visibility: visible;
        transform: translateX(-50%) translateY(0);
      }
      .acct-dock-tooltip-badge {
        font-size: 10px;
        padding: 1px 4px;
        border-radius: 4px;
        background: rgba(16, 185, 129, 0.25);
        color: #34d399;
        font-weight: 500;
      }
      .acct-dock-tooltip-hint {
        font-size: 10px;
        color: rgba(255, 255, 255, 0.4);
      }
      .acct-dock-add-btn {
        width: 28px;
        height: 28px;
        border-radius: 50%;
        border: 1px solid rgba(255, 255, 255, 0.16);
        background: rgba(255, 255, 255, 0.06);
        color: rgba(255, 255, 255, 0.78);
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        transition: background-color 0.18s ease, border-color 0.18s ease, color 0.18s ease, transform 0.18s cubic-bezier(0.34, 1.56, 0.64, 1);
        flex-shrink: 0;
      }
      .acct-dock-add-btn:hover {
        background: rgba(255, 255, 255, 0.16);
        color: #fff;
        border-color: rgba(255, 255, 255, 0.38);
        transform: scale(1.08);
      }
      .acct-dock-add-btn:active {
        transform: scale(0.94);
      }
      .acct-dock-add-btn.active {
        background: rgba(59, 130, 246, 0.24);
        border-color: rgba(96, 165, 250, 0.6);
        color: #93c5fd;
      }
      .acct-dock-add-btn:focus-visible,
      .acct-dock-hub-btn:focus-visible,
      .acct-dock-pin-btn:focus-visible,
      .acct-dock-collapse-btn:focus-visible,
      .acct-dock-drag-handle:focus-visible {
        outline: 2px solid #3b82f6;
        outline-offset: 2px;
      }
      .acct-context-menu {
        position: fixed;
        z-index: 2147483647;
        background: rgba(24, 26, 33, 0.96);
        backdrop-filter: blur(24px) saturate(140%);
        -webkit-backdrop-filter: blur(24px) saturate(140%);
        border: 1px solid rgba(255, 255, 255, 0.13);
        border-radius: 12px;
        padding: 6px;
        box-shadow: 0 16px 40px rgba(0, 0, 0, 0.6), 0 0 0 1px rgba(255, 255, 255, 0.04);
        min-width: 175px;
        color: #e2e8f0;
        font-size: 12.5px;
        display: flex;
        flex-direction: column;
        gap: 2px;
      }
      .acct-context-item {
        padding: 7px 10px;
        border-radius: 7px;
        cursor: pointer;
        display: flex;
        align-items: center;
        gap: 9px;
        transition: background-color 0.14s ease, color 0.14s ease;
      }
      .acct-context-item .muse-ui-icon {
        opacity: 0.78;
      }
      .acct-context-item:hover {
        background: rgba(255, 255, 255, 0.1);
        color: #fff;
      }
      .acct-context-item:hover .muse-ui-icon {
        opacity: 1;
      }
      .acct-context-item.danger {
        color: #f87171;
      }
      .acct-context-item.danger:hover {
        background: rgba(239, 68, 68, 0.18);
        color: #fca5a5;
      }
      .acct-modal-overlay {
        position: fixed;
        inset: 0;
        z-index: 2147483646;
        background: rgba(0, 0, 0, 0.62);
        backdrop-filter: blur(6px);
        -webkit-backdrop-filter: blur(6px);
        display: flex;
        align-items: center;
        justify-content: center;
      }
      .acct-modal-card {
        background: #1a1c24;
        border: 1px solid rgba(255, 255, 255, 0.13);
        border-radius: 16px;
        padding: 20px;
        width: 340px;
        box-shadow: 0 24px 56px rgba(0, 0, 0, 0.68), inset 0 1px 0 rgba(255, 255, 255, 0.06);
        color: #f1f5f9;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      }
      .acct-modal-card::-webkit-scrollbar { width: 5px; }
      .acct-modal-card::-webkit-scrollbar-thumb { background: rgba(148, 163, 184, 0.3); border-radius: 3px; }
      .acct-modal-title {
        font-size: 15px;
        font-weight: 700;
        letter-spacing: -0.01em;
        margin-bottom: 12px;
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .acct-modal-input {
        width: 100%;
        box-sizing: border-box;
        padding: 9px 12px;
        border-radius: 9px;
        background: rgba(255, 255, 255, 0.06);
        border: 1px solid rgba(255, 255, 255, 0.15);
        color: #f8fafc;
        font-size: 13.5px;
        outline: none;
        margin-bottom: 16px;
        transition: border-color 0.15s ease, box-shadow 0.15s ease;
      }
      .acct-modal-input:focus {
        border-color: #3b82f6;
        box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.25);
      }
      .acct-modal-actions {
        display: flex;
        justify-content: flex-end;
        gap: 8px;
      }
      .acct-modal-btn {
        padding: 7px 14px;
        border-radius: 8px;
        font-size: 12.5px;
        cursor: pointer;
        border: 1px solid transparent;
        font-weight: 600;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease, transform 0.12s ease, opacity 0.15s ease;
      }
      .acct-modal-btn:active:not(:disabled) {
        transform: scale(0.97);
      }
      .acct-modal-btn:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }
      .acct-modal-btn:focus-visible,
      .hub-btn:focus-visible,
      .hub-close-btn:focus-visible,
      .hub-card-switch-btn:focus-visible,
      .hub-card-icon-btn:focus-visible {
        outline: 2px solid #3b82f6;
        outline-offset: 2px;
      }
      .acct-modal-btn.cancel {
        background: transparent;
        border-color: rgba(255, 255, 255, 0.15);
        color: #cbd5e1;
      }
      .acct-modal-btn.cancel:hover {
        background: rgba(255, 255, 255, 0.08);
        color: #fff;
      }
      .acct-modal-btn.confirm {
        background: #3b82f6;
        color: #fff;
      }
      .acct-modal-btn.confirm:hover:not(:disabled) {
        background: #2563eb;
      }

      /* Account Hub 全屏/居中看板弹层 */
      #acct-hub-overlay {
        position: fixed;
        inset: 0;
        z-index: 2147483646;
        background: rgba(8, 10, 16, 0.72);
        backdrop-filter: blur(12px);
        -webkit-backdrop-filter: blur(12px);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 24px;
        box-sizing: border-box;
        animation: hubFadeIn 0.2s cubic-bezier(0.16, 1, 0.3, 1);
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        color: #f1f5f9;
        user-select: none;
      }
      @keyframes hubFadeIn {
        from { opacity: 0; transform: scale(0.98); }
        to { opacity: 1; transform: scale(1); }
      }
      .acct-hub-modal {
        width: 1080px;
        max-width: 95vw;
        height: 740px;
        max-height: 90vh;
        background: rgba(19, 21, 28, 0.96);
        border: 1px solid rgba(255, 255, 255, 0.12);
        border-radius: 18px;
        box-shadow: 0 28px 70px rgba(0, 0, 0, 0.72), 0 0 0 1px rgba(255, 255, 255, 0.05), inset 0 1px 0 rgba(255, 255, 255, 0.06);
        display: flex;
        flex-direction: column;
        overflow: hidden;
      }
      .hub-header {
        padding: 15px 20px;
        border-bottom: 1px solid rgba(255, 255, 255, 0.08);
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 14px;
        flex-shrink: 0;
        flex-wrap: wrap;
      }
      .hub-title-wrap {
        display: flex;
        align-items: center;
        gap: 10px;
      }
      .hub-title {
        font-size: 15.5px;
        font-weight: 700;
        letter-spacing: -0.01em;
        color: #f8fafc;
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .hub-title .muse-ui-icon {
        color: #818cf8;
      }
      .hub-count-badge {
        font-size: 11px;
        padding: 2px 9px;
        border-radius: 999px;
        background: rgba(255, 255, 255, 0.08);
        color: #94a3b8;
        font-weight: 500;
      }
      .hub-search-wrap {
        position: relative;
        display: inline-flex;
        align-items: center;
      }
      .hub-search-icon {
        position: absolute;
        left: 10px;
        color: #64748b;
        pointer-events: none;
        display: inline-flex;
        align-items: center;
      }
      .hub-search-input {
        width: 240px;
        padding: 7px 12px 7px 32px;
        border-radius: 9px;
        background: rgba(0, 0, 0, 0.32);
        border: 1px solid rgba(255, 255, 255, 0.12);
        color: #f8fafc;
        font-size: 12.5px;
        outline: none;
        transition: border-color 0.18s ease, box-shadow 0.18s ease, width 0.2s ease, background-color 0.18s ease;
      }
      .hub-search-input:focus {
        border-color: #3b82f6;
        box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.22);
        width: 268px;
      }
      .hub-actions {
        display: flex;
        align-items: center;
        gap: 7px;
        flex-wrap: wrap;
      }
      .hub-btn {
        padding: 7px 11px;
        border-radius: 8px;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease, transform 0.12s ease, box-shadow 0.15s ease;
        border: 1px solid transparent;
      }
      .hub-btn:active:not(:disabled) {
        transform: scale(0.97);
      }
      .hub-btn-default {
        background: rgba(255, 255, 255, 0.07);
        color: #e2e8f0;
        border-color: rgba(255, 255, 255, 0.1);
      }
      .hub-btn-default:hover {
        background: rgba(255, 255, 255, 0.14);
        border-color: rgba(255, 255, 255, 0.18);
        color: #fff;
      }
      .hub-btn-primary {
        background: linear-gradient(180deg, #3b82f6 0%, #2563eb 100%);
        color: #fff;
        box-shadow: 0 2px 8px rgba(37, 99, 235, 0.35);
      }
      .hub-btn-primary:hover {
        background: linear-gradient(180deg, #4b8df8 0%, #1d4ed8 100%);
        box-shadow: 0 4px 12px rgba(37, 99, 235, 0.45);
      }
      .hub-btn-feishu {
        background: rgba(16, 185, 129, 0.14);
        color: #34d399;
        border-color: rgba(16, 185, 129, 0.3);
      }
      .hub-btn-feishu:hover {
        background: rgba(16, 185, 129, 0.24);
        color: #6ee7b7;
      }
      .hub-close-btn {
        width: 30px;
        height: 30px;
        border-radius: 8px;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        color: #94a3b8;
        transition: background-color 0.15s ease, color 0.15s ease, transform 0.12s ease;
      }
      .hub-close-btn:hover {
        background: rgba(255, 255, 255, 0.1);
        color: #fff;
      }
      .hub-close-btn:active {
        transform: scale(0.92);
      }
      .hub-group-tabs {
        padding: 10px 20px;
        border-bottom: 1px solid rgba(255, 255, 255, 0.06);
        display: flex;
        align-items: center;
        gap: 8px;
        overflow-x: auto;
        flex-shrink: 0;
      }
      .hub-group-tabs::-webkit-scrollbar { height: 4px; }
      .hub-group-tabs::-webkit-scrollbar-thumb { background: rgba(255, 255, 255, 0.15); border-radius: 2px; }
      .hub-tab-item {
        padding: 5px 12px;
        border-radius: 16px;
        font-size: 12px;
        cursor: pointer;
        color: #94a3b8;
        background: rgba(255, 255, 255, 0.04);
        border: 1px solid transparent;
        white-space: nowrap;
        transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease;
        display: flex;
        align-items: center;
        gap: 6px;
      }
      .hub-tab-item:hover {
        color: #f1f5f9;
        background: rgba(255, 255, 255, 0.08);
      }
      .hub-tab-item.active {
        color: #fff;
        background: #3b82f6;
        font-weight: 600;
        box-shadow: 0 2px 8px rgba(59, 130, 246, 0.35);
      }
      .hub-tab-badge {
        font-size: 10px;
        opacity: 0.8;
      }
      .hub-grid-body {
        flex: 1;
        overflow-y: auto;
        padding: 20px;
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
        gap: 16px;
        align-content: start;
      }
      .hub-grid-body::-webkit-scrollbar { width: 6px; }
      .hub-grid-body::-webkit-scrollbar-thumb { background: rgba(148, 163, 184, 0.25); border-radius: 3px; }
      .hub-grid-body::-webkit-scrollbar-thumb:hover { background: rgba(148, 163, 184, 0.42); }
      .hub-card {
        background: rgba(255, 255, 255, 0.032);
        border: 1px solid rgba(255, 255, 255, 0.085);
        border-radius: 14px;
        padding: 16px;
        display: flex;
        flex-direction: column;
        gap: 12px;
        transition: background-color 0.18s ease, border-color 0.18s ease, transform 0.2s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.2s ease;
        cursor: pointer;
        position: relative;
      }
      .hub-card:hover {
        background: rgba(255, 255, 255, 0.058);
        border-color: rgba(255, 255, 255, 0.18);
        transform: translateY(-2px);
        box-shadow: 0 12px 28px rgba(0, 0, 0, 0.32);
      }
      .hub-card.active {
        border-color: rgba(59, 130, 246, 0.85);
        background: rgba(59, 130, 246, 0.08);
        box-shadow: 0 0 0 1px rgba(59, 130, 246, 0.7), 0 10px 26px rgba(59, 130, 246, 0.18);
      }
      .hub-card-header {
        display: flex;
        align-items: center;
        gap: 12px;
      }
      .hub-card-avatar {
        width: 38px;
        height: 38px;
        border-radius: 50%;
        overflow: hidden;
        display: flex;
        align-items: center;
        justify-content: center;
        color: #fff;
        font-weight: 700;
        font-size: 14px;
        flex-shrink: 0;
        box-shadow: 0 2px 10px rgba(0, 0, 0, 0.35), inset 0 1px 1px rgba(255, 255, 255, 0.25);
      }
      .hub-card-avatar.has-img {
        background-color: #18181b !important;
      }
      .hub-card-info {
        flex: 1;
        min-width: 0;
      }
      .hub-card-title-row {
        display: flex;
        align-items: center;
        gap: 6px;
      }
      .hub-card-name {
        font-size: 14px;
        font-weight: 700;
        color: #f8fafc;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .hub-card-group-tag {
        font-size: 10px;
        padding: 2px 6px;
        border-radius: 5px;
        background: rgba(255, 255, 255, 0.08);
        color: #94a3b8;
        flex-shrink: 0;
      }
      .hub-card-active-pill {
        font-size: 10px;
        padding: 2px 7px;
        border-radius: 999px;
        background: rgba(16, 185, 129, 0.18);
        color: #34d399;
        border: 1px solid rgba(16, 185, 129, 0.3);
        font-weight: 600;
        flex-shrink: 0;
      }
      .hub-card-meta {
        background: rgba(0, 0, 0, 0.24);
        border: 1px solid rgba(255, 255, 255, 0.05);
        border-radius: 10px;
        padding: 9px 11px;
        display: flex;
        flex-direction: column;
        gap: 6px;
        font-size: 11.5px;
      }
      .hub-meta-row {
        display: flex;
        align-items: flex-start;
        gap: 6px;
        color: #cbd5e1;
        line-height: 1.45;
      }
      .hub-meta-label {
        color: #64748b;
        flex-shrink: 0;
        display: inline-flex;
        align-items: center;
        gap: 4px;
      }
      .hub-meta-val {
        color: #e2e8f0;
        word-break: break-word;
      }
      .hub-proxy-pill {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        font-weight: 600;
      }
      .hub-usage-wrap {
        display: flex;
        flex-direction: column;
        gap: 5px;
      }
      .hub-usage-head {
        display: flex;
        justify-content: space-between;
        align-items: center;
        font-size: 11px;
      }
      .hub-usage-title {
        color: #64748b;
        display: inline-flex;
        align-items: center;
        gap: 5px;
        font-weight: 500;
      }
      .hub-usage-stat { font-weight: 700; color: #cbd5e1; font-variant-numeric: tabular-nums; }
      .hub-progress-track {
        height: 6px;
        background: rgba(255, 255, 255, 0.09);
        border-radius: 999px;
        overflow: hidden;
      }
      .hub-progress-bar {
        height: 100%;
        border-radius: 999px;
        transition: width 0.35s cubic-bezier(0.16, 1, 0.3, 1);
      }
      .hub-progress-bar.normal { background: linear-gradient(90deg, #10b981, #34d399); }
      .hub-progress-bar.warning { background: linear-gradient(90deg, #f59e0b, #fbbf24); }
      .hub-progress-bar.exhausted { background: linear-gradient(90deg, #ef4444, #f87171); }
      .hub-card-actions {
        display: flex;
        align-items: center;
        gap: 6px;
        margin-top: auto;
        padding-top: 4px;
      }
      .hub-card-switch-btn {
        flex: 1;
        padding: 7px 10px;
        border-radius: 8px;
        background: #2563eb;
        color: #fff;
        font-size: 11.5px;
        font-weight: 600;
        text-align: center;
        border: none;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 5px;
        transition: background-color 0.15s ease, transform 0.12s ease;
      }
      .hub-card-switch-btn:hover { background: #1d4ed8; }
      .hub-card-switch-btn:active { transform: scale(0.98); }
      .hub-card-switch-btn.active {
        background: rgba(16, 185, 129, 0.16);
        color: #34d399;
        border: 1px solid rgba(16, 185, 129, 0.25);
        cursor: default;
      }
      .hub-card-switch-btn.active:active { transform: none; }
      .hub-card-icon-btn {
        width: 30px;
        height: 30px;
        border-radius: 8px;
        background: rgba(255, 255, 255, 0.06);
        border: 1px solid rgba(255, 255, 255, 0.09);
        color: #94a3b8;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease, transform 0.12s ease;
      }
      .hub-card-icon-btn:hover {
        background: rgba(255, 255, 255, 0.13);
        color: #fff;
      }
      .hub-card-icon-btn:active {
        transform: scale(0.93);
      }
      .hub-card-icon-btn.danger:hover {
        background: rgba(239, 68, 68, 0.18);
        color: #f87171;
        border-color: rgba(239, 68, 68, 0.32);
      }
      .hub-empty-state {
        grid-column: 1 / -1;
        text-align: center;
        padding: 64px 20px;
        color: #64748b;
        font-size: 14px;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 10px;
      }
      .hub-empty-icon {
        width: 52px;
        height: 52px;
        border-radius: 50%;
        background: rgba(148, 163, 184, 0.1);
        display: flex;
        align-items: center;
        justify-content: center;
        color: #94a3b8;
      }

      /* 详情编辑表单 & 子弹窗 */
      .hub-form-row {
        margin-bottom: 12px;
        display: flex;
        flex-direction: column;
        gap: 5px;
        text-align: left;
      }
      .hub-form-label {
        font-size: 12px;
        color: #94a3b8;
        font-weight: 500;
        display: inline-flex;
        align-items: center;
        gap: 5px;
      }
      .hub-form-input, .hub-form-select, .hub-form-textarea {
        width: 100%;
        box-sizing: border-box;
        padding: 8px 10px;
        border-radius: 8px;
        background: rgba(0, 0, 0, 0.28);
        border: 1px solid rgba(255, 255, 255, 0.14);
        color: #f8fafc;
        font-size: 13px;
        outline: none;
        transition: border-color 0.15s ease, box-shadow 0.15s ease;
      }
      .hub-form-input:focus, .hub-form-select:focus, .hub-form-textarea:focus {
        border-color: #3b82f6;
        box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.2);
      }
      .hub-form-textarea {
        resize: vertical;
        min-height: 54px;
      }
      .hub-subbox {
        background: rgba(0, 0, 0, 0.22);
        border: 1px solid rgba(255, 255, 255, 0.1);
        border-radius: 9px;
        padding: 9px 10px;
        font-size: 11.5px;
      }
      .hub-batch-list {
        flex: 1;
        max-height: 260px;
        overflow-y: auto;
        background: rgba(0, 0, 0, 0.26);
        border: 1px solid rgba(255, 255, 255, 0.1);
        border-radius: 8px;
        padding: 4px 6px;
        margin-bottom: 12px;
      }
      .hub-batch-list::-webkit-scrollbar { width: 5px; }
      .hub-batch-list::-webkit-scrollbar-thumb { background: rgba(148, 163, 184, 0.28); border-radius: 3px; }
      .hub-batch-item {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 6px 8px;
        border-bottom: 1px solid rgba(255, 255, 255, 0.06);
        border-radius: 5px;
        cursor: pointer;
        user-select: none;
        font-size: 11.5px;
        transition: background-color 0.12s ease;
      }
      .hub-batch-item:hover {
        background: rgba(255, 255, 255, 0.05);
      }
      .hub-quick-chip {
        background: rgba(255, 255, 255, 0.05);
        border: 1px solid rgba(255, 255, 255, 0.14);
        color: #a5b4fc;
        border-radius: 6px;
        padding: 3px 7px;
        font-size: 10.5px;
        cursor: pointer;
        transition: border-color 0.15s ease, background-color 0.15s ease, color 0.15s ease;
      }
      .hub-quick-chip:hover {
        border-color: #6366f1;
        background: rgba(99, 102, 241, 0.14);
      }
      #hub-toast {
        position: fixed;
        top: 24px;
        left: 50%;
        transform: translateX(-50%) translateY(-8px);
        z-index: 2147483647;
        display: inline-flex;
        align-items: center;
        gap: 8px;
        background: rgba(20, 24, 34, 0.96);
        backdrop-filter: blur(14px);
        -webkit-backdrop-filter: blur(14px);
        border: 1px solid rgba(255, 255, 255, 0.14);
        color: #f8fafc;
        padding: 10px 16px;
        border-radius: 11px;
        font-size: 13px;
        font-weight: 500;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        box-shadow: 0 12px 32px rgba(0, 0, 0, 0.5);
        transition: opacity 0.22s ease, transform 0.22s cubic-bezier(0.16, 1, 0.3, 1);
        opacity: 0;
        pointer-events: none;
      }
      #hub-toast.toast-success .muse-ui-icon { color: #34d399; }
      #hub-toast.toast-error .muse-ui-icon { color: #f87171; }
      #hub-toast.toast-info .muse-ui-icon { color: #60a5fa; }

      /* Light Mode Overrides for Account Hub & Submodals */
      [data-ui-theme="light"] #acct-hub-overlay {
        background: rgba(15, 23, 42, 0.42);
        color: #0f172a;
      }
      [data-ui-theme="light"] .acct-hub-modal {
        background: rgba(255, 255, 255, 0.97);
        border-color: rgba(15, 23, 42, 0.12);
        box-shadow: 0 28px 70px rgba(15, 23, 42, 0.2);
      }
      [data-ui-theme="light"] .hub-header {
        border-bottom-color: rgba(15, 23, 42, 0.08);
      }
      [data-ui-theme="light"] .hub-title {
        color: #0f172a;
      }
      [data-ui-theme="light"] .hub-title .muse-ui-icon {
        color: #4f46e5;
      }
      [data-ui-theme="light"] .hub-count-badge {
        background: #f1f5f9;
        color: #475569;
      }
      [data-ui-theme="light"] .hub-search-input {
        background: #f8fafc;
        border-color: #cbd5e1;
        color: #0f172a;
      }
      [data-ui-theme="light"] .hub-btn-default {
        background: #f1f5f9;
        color: #1e293b;
        border-color: #cbd5e1;
      }
      [data-ui-theme="light"] .hub-btn-default:hover {
        background: #e2e8f0;
        color: #0f172a;
      }
      [data-ui-theme="light"] .hub-btn-feishu {
        background: rgba(16, 185, 129, 0.12);
        color: #059669;
        border-color: rgba(16, 185, 129, 0.35);
      }
      [data-ui-theme="light"] .hub-close-btn {
        color: #64748b;
      }
      [data-ui-theme="light"] .hub-close-btn:hover {
        background: rgba(15, 23, 42, 0.06);
        color: #0f172a;
      }
      [data-ui-theme="light"] .hub-card {
        background: #ffffff;
        border-color: #e2e8f0;
        box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
      }
      [data-ui-theme="light"] .hub-card:hover {
        background: #f8fafc;
        border-color: #cbd5e1;
        box-shadow: 0 10px 24px rgba(15, 23, 42, 0.09);
      }
      [data-ui-theme="light"] .hub-card.active {
        background: rgba(59, 130, 246, 0.06);
        border-color: #3b82f6;
      }
      [data-ui-theme="light"] .hub-card-name {
        color: #0f172a;
      }
      [data-ui-theme="light"] .hub-card-meta {
        background: #f8fafc;
        border-color: #e2e8f0;
      }
      [data-ui-theme="light"] .hub-meta-row,
      [data-ui-theme="light"] .hub-meta-val,
      [data-ui-theme="light"] .hub-usage-stat {
        color: #334155;
      }
      [data-ui-theme="light"] .hub-progress-track {
        background: #e2e8f0;
      }
      [data-ui-theme="light"] .hub-card-icon-btn {
        background: #f1f5f9;
        border-color: #e2e8f0;
        color: #475569;
      }
      [data-ui-theme="light"] .hub-card-icon-btn:hover {
        background: #e2e8f0;
        color: #0f172a;
      }
      [data-ui-theme="light"] .hub-subbox,
      [data-ui-theme="light"] .hub-batch-list {
        background: #f8fafc !important;
        border-color: #e2e8f0 !important;
      }
      [data-ui-theme="light"] .hub-batch-item {
        border-bottom-color: #e2e8f0;
        color: #1e293b;
      }
      [data-ui-theme="light"] .hub-batch-item:hover {
        background: #f1f5f9;
      }
      [data-ui-theme="light"] .hub-quick-chip {
        background: #f1f5f9;
        border-color: #cbd5e1;
        color: #4338ca;
      }
      [data-ui-theme="light"] #hub-toast {
        background: rgba(255, 255, 255, 0.97);
        border-color: rgba(15, 23, 42, 0.12);
        color: #0f172a;
        box-shadow: 0 12px 32px rgba(15, 23, 42, 0.16);
      }
    `;
    target.appendChild(style);
  }

  function showPromptModal(title, initialValue, onConfirm) {
    closeModal();
    const t = getT();
    const overlay = document.createElement('div');
    overlay.className = 'acct-modal-overlay';

    const card = document.createElement('div');
    card.className = 'acct-modal-card';

    const titleEl = document.createElement('div');
    titleEl.className = 'acct-modal-title';
    titleEl.textContent = title;

    const input = document.createElement('input');
    input.className = 'acct-modal-input';
    input.value = initialValue || '';
    input.placeholder = t.addAccountPlaceholder;

    const actions = document.createElement('div');
    actions.className = 'acct-modal-actions';

    const cancelBtn = document.createElement('button');
    cancelBtn.className = 'acct-modal-btn cancel';
    cancelBtn.textContent = t.cancel;
    cancelBtn.onclick = closeModal;

    const confirmBtn = document.createElement('button');
    confirmBtn.className = 'acct-modal-btn confirm';
    confirmBtn.textContent = t.confirm;
    confirmBtn.onclick = () => {
      const val = input.value.trim();
      closeModal();
      onConfirm(val);
    };

    input.onkeydown = (e) => {
      if (e.key === 'Enter') confirmBtn.click();
      if (e.key === 'Escape') closeModal();
    };

    actions.appendChild(cancelBtn);
    actions.appendChild(confirmBtn);
    card.appendChild(titleEl);
    card.appendChild(input);
    card.appendChild(actions);
    overlay.appendChild(card);
    document.body.appendChild(overlay);
    activeModal = overlay;

    setTimeout(() => {
      input.focus();
      input.select();
    }, 50);
  }

  function showToast(msg, type) {
    showMuseToast(msg, { id: 'hub-toast', type });
  }

  // ---- 九宫格/多宫格账号管理看板 (Account Hub) -------------------------------
  function closeAccountHub() {
    dockState.hubOpen = false;
    if (hubOverlay && hubOverlay.parentNode) {
      hubOverlay.parentNode.removeChild(hubOverlay);
    }
    hubOverlay = null;
    if (!dockState.pinned) {
      scheduleAutoCollapse(350);
    }
  }

  function openAccountHub() {
    closeContextMenu();
    closeModal();
    dockState.hubOpen = true;
    cancelAutoCollapse();
    if (!dockState.pinned) {
      dockState.collapsed = false;
      if (dockContainer) dockContainer.classList.remove('collapsed');
      updateHeaderButtons();
    }
    renderAccountHub();
  }

  function renderAccountHub() {
    const t = getT();
    if (!hubOverlay) {
      hubOverlay = document.createElement('div');
      hubOverlay.id = 'acct-hub-overlay';
      hubOverlay.onclick = (e) => {
        if (e.target === hubOverlay) closeAccountHub();
      };
      document.body.appendChild(hubOverlay);
    }
    hubOverlay.replaceChildren();

    const modal = document.createElement('div');
    modal.className = 'acct-hub-modal';
    modal.onclick = (e) => e.stopPropagation();

    // 1. Header
    const header = document.createElement('div');
    header.className = 'hub-header';

    const titleWrap = document.createElement('div');
    titleWrap.className = 'hub-title-wrap';

    const title = document.createElement('div');
    title.className = 'hub-title';
    setNodeContent(title, 'grid', 17, t.accountHubTitle);

    const countBadge = document.createElement('span');
    countBadge.className = 'hub-count-badge';
    countBadge.textContent = t.hubCountSummary(dockState.profiles.length, (dockState.accountGroups || []).length);
    titleWrap.appendChild(title);
    titleWrap.appendChild(countBadge);

    const searchWrap = document.createElement('div');
    searchWrap.className = 'hub-search-wrap';
    const searchIconEl = document.createElement('span');
    searchIconEl.className = 'hub-search-icon';
    searchIconEl.appendChild(createSvgElement('search', 14));
    const searchInput = document.createElement('input');
    searchInput.type = 'text';
    searchInput.className = 'hub-search-input';
    searchInput.placeholder = t.searchAccountPlaceholder;
    searchInput.value = dockState.searchKeyword || '';
    searchInput.oninput = (e) => {
      dockState.searchKeyword = e.target.value.trim().toLowerCase();
      renderHubGridCards();
    };
    searchWrap.appendChild(searchIconEl);
    searchWrap.appendChild(searchInput);

    const actions = document.createElement('div');
    actions.className = 'hub-actions';

    // 导出配置备份按钮
    const exportConfigBtn = document.createElement('button');
    exportConfigBtn.className = 'hub-btn hub-btn-default';
    exportConfigBtn.type = 'button';
    exportConfigBtn.title = t.exportConfigTooltip;
    setNodeContent(exportConfigBtn, 'download', 13, t.exportConfigBtn);
    exportConfigBtn.onclick = async () => {
      exportConfigBtn.disabled = true;
      try {
        const res = await ipcRenderer.invoke('config:export');
        if (res && res.ok) {
          showToast(t.exportSuccessToast(res.profileCount), 'success');
        } else if (res && !res.canceled) {
          showToast(t.exportFailToast(res.error || 'Unknown error'), 'error');
        }
      } catch (err) {
        showToast(t.exportFailToast(err.message), 'error');
      } finally {
        exportConfigBtn.disabled = false;
      }
    };

    // 导入配置备份按钮
    const importConfigBtn = document.createElement('button');
    importConfigBtn.className = 'hub-btn hub-btn-default';
    importConfigBtn.type = 'button';
    importConfigBtn.title = t.importConfigTooltip;
    setNodeContent(importConfigBtn, 'upload', 13, t.importConfigBtn);
    importConfigBtn.onclick = async () => {
      importConfigBtn.disabled = true;
      try {
        const res = await ipcRenderer.invoke('config:import');
        if (res && res.ok) {
          showToast(t.importSuccessToast(res.profileCount), 'success');
          renderAccountHub();
        } else if (res && !res.canceled) {
          showToast(t.importFailToast(res.error || 'Unknown error'), 'error');
        }
      } catch (err) {
        showToast(t.importFailToast(err.message), 'error');
      } finally {
        importConfigBtn.disabled = false;
      }
    };

    // 打开本地数据目录按钮
    const openDirBtn = document.createElement('button');
    openDirBtn.className = 'hub-btn hub-btn-default';
    openDirBtn.type = 'button';
    openDirBtn.title = t.openDataDirTooltip;
    setNodeContent(openDirBtn, 'folder', 13, t.openDataDirBtn);
    openDirBtn.onclick = () => {
      ipcRenderer.invoke('config:open-data-dir').catch(() => {});
    };

    // 飞书同步按钮
    const feishuSyncBtn = document.createElement('button');
    feishuSyncBtn.className = 'hub-btn hub-btn-feishu';
    feishuSyncBtn.type = 'button';
    setNodeContent(feishuSyncBtn, 'refresh', 13, t.feishuSyncBtn);
    feishuSyncBtn.title = t.feishuSyncNow;
    feishuSyncBtn.onclick = async () => {
      feishuSyncBtn.disabled = true;
      setNodeContent(feishuSyncBtn, 'loader', 13, t.feishuSyncing, 'spin');
      try {
        const res = await ipcRenderer.invoke('feishu:sync-now');
        if (res && res.ok) {
          showToast(t.feishuSyncSuccessToast(res.updatedProfiles), 'success');
        } else {
          showToast(t.feishuSyncWarnToast((res && res.error) || 'Unknown error'), 'error');
        }
      } catch (err) {
        showToast(t.feishuSyncFailToast(err.message), 'error');
      } finally {
        feishuSyncBtn.disabled = false;
        setNodeContent(feishuSyncBtn, 'refresh', 13, t.feishuSyncBtn);
      }
    };

    // 飞书配置按钮
    const feishuConfigBtn = document.createElement('button');
    feishuConfigBtn.className = 'hub-btn hub-btn-default';
    feishuConfigBtn.type = 'button';
    const isAutoSyncOn = dockState.feishu && dockState.feishu.enabled && dockState.feishu.autoSync;
    const intervalMins = (dockState.feishu && dockState.feishu.syncIntervalMinutes) || 5;
    feishuConfigBtn.title = isAutoSyncOn
      ? `${t.feishuSyncSettings} (${t.feishuAutoSyncBadge(intervalMins)})`
      : t.feishuSyncSettings;
    setNodeContent(feishuConfigBtn, 'settings', 13, t.feishuConfigBtnLabel);
    if (isAutoSyncOn) {
      const autoDot = domEl('span', { title: t.feishuAutoSyncBadge(intervalMins) });
      autoDot.style.cssText = 'display:inline-block;width:6px;height:6px;border-radius:50%;background:#10b981;margin-left:2px;';
      feishuConfigBtn.appendChild(autoDot);
    }
    feishuConfigBtn.onclick = () => openFeishuSettingsModal();

    // 按重置时间升序排序按钮 (从早到晚，Dock 从左到右)
    const sortByResetBtn = document.createElement('button');
    sortByResetBtn.className = 'hub-btn hub-btn-default';
    sortByResetBtn.type = 'button';
    sortByResetBtn.title = t.sortByResetTooltip;
    setNodeContent(sortByResetBtn, 'sort', 13, t.sortByResetBtnLabel);
    sortByResetBtn.onclick = async () => {
      try {
        const res = await ipcRenderer.invoke('account:sort-by-reset-time');
        if (res && res.ok) {
          dockState.profiles = res.profiles || dockState.profiles;
          renderAccountHub();
          renderDock();
          showToast(t.sortSuccessToast, 'success');
        }
      } catch (err) {
        showToast(t.sortFailToast(err.message), 'error');
      }
    };

    // 新增账号按钮
    const addBtn = document.createElement('button');
    addBtn.className = 'hub-btn hub-btn-primary';
    addBtn.type = 'button';
    setNodeContent(addBtn, 'plus', 13, t.addAccountPromptTitle);
    addBtn.onclick = () => {
      showPromptModal(t.addAccountPromptTitle, t.addAccountDefaultName(dockState.profiles.length + 1), (name) => {
        ipcRenderer.invoke('account:add', { name }).catch(() => {});
      });
    };

    // 关闭按钮
    const closeBtn = document.createElement('div');
    closeBtn.className = 'hub-close-btn';
    closeBtn.title = t.closeToast;
    closeBtn.appendChild(createSvgElement('close', 16));
    closeBtn.onclick = closeAccountHub;

    actions.appendChild(exportConfigBtn);
    actions.appendChild(importConfigBtn);
    actions.appendChild(openDirBtn);
    actions.appendChild(feishuSyncBtn);
    actions.appendChild(feishuConfigBtn);
    actions.appendChild(sortByResetBtn);
    actions.appendChild(addBtn);
    actions.appendChild(closeBtn);

    header.appendChild(titleWrap);
    header.appendChild(searchWrap);
    header.appendChild(actions);
    modal.appendChild(header);

    // Grid 卡片网格容器 (全景卡片直观陈列，无需分组层级)
    const gridBody = document.createElement('div');
    gridBody.className = 'hub-grid-body';
    modal.appendChild(gridBody);

    function renderHubGridCards() {
      gridBody.replaceChildren();
      const kw = (dockState.searchKeyword || '').toLowerCase();

      const filtered = (dockState.profiles || []).filter((p) => {
        if (!kw) return true;
        const matchName = (p.name || '').toLowerCase().includes(kw);
        const matchPurpose = (p.purpose || '').toLowerCase().includes(kw);
        return matchName || matchPurpose;
      });

      if (filtered.length === 0) {
        const empty = domEl('div', { className: 'hub-empty-state' },
          domEl('div', { className: 'hub-empty-icon' }, createSvgElement('search', 24)),
          domEl('div', { text: t.emptySearchTitle }),
          domEl('div', { text: t.emptySearchSub })
        );
        empty.children[1].style.fontWeight = '600';
        empty.children[2].style.cssText = 'font-size:12px;opacity:0.75;';
        gridBody.appendChild(empty);
        return;
      }

      filtered.forEach((p) => {
        const card = document.createElement('div');
        const isActive = p.id === dockState.activeProfileId;
        card.className = 'hub-card' + (isActive ? ' active' : '');

        // 点击卡片主体快捷切号并关闭
        card.onclick = (e) => {
          if (p.id !== dockState.activeProfileId) {
            ipcRenderer.invoke('account:switch', { id: p.id }).catch(() => {});
            closeAccountHub();
          }
        };

        // 卡片头部
        const cardHeader = document.createElement('div');
        cardHeader.className = 'hub-card-header';

        const avatar = document.createElement('div');
        avatar.className = 'hub-card-avatar';
        renderProfileAvatar(avatar, p);

        const cardInfo = document.createElement('div');
        cardInfo.className = 'hub-card-info';

        const titleRow = document.createElement('div');
        titleRow.className = 'hub-card-title-row';

        const nameEl = document.createElement('span');
        nameEl.className = 'hub-card-name';
        nameEl.textContent = p.name;
        titleRow.appendChild(nameEl);

        if (isActive) {
          const activePill = document.createElement('span');
          activePill.className = 'hub-card-active-pill';
          activePill.textContent = t.currentActive;
          titleRow.appendChild(activePill);
        }

        cardInfo.appendChild(titleRow);
        cardHeader.appendChild(avatar);
        cardHeader.appendChild(cardInfo);
        card.appendChild(cardHeader);

        // 卡片内容：主要用途与 Token 重置
        const metaBox = document.createElement('div');
        metaBox.className = 'hub-card-meta';
        // 值存在时按纯文本显示, 否则显示灰色斜体占位文字
        const metaValue = (value, placeholder) => {
          const val = document.createElement('span');
          val.className = 'hub-meta-val';
          if (value) {
            val.textContent = String(value);
          } else {
            const em = document.createElement('span');
            em.style.cssText = 'color:#64748b;font-style:italic;';
            em.textContent = placeholder;
            val.appendChild(em);
          }
          return val;
        };

        // 主要用途
        const purposeRow = document.createElement('div');
        purposeRow.className = 'hub-meta-row';
        // 用途/用量/重置时间来自飞书表格或导入的备份, 一律按纯文本显示, 不拼进 HTML (2026-11-22 审查 H1)
        const purposeLbl = domEl('span', { className: 'hub-meta-label' },
          createSvgElement('tag', 12),
          domEl('span', { text: `${t.purposeLabel}:` })
        );
        purposeRow.appendChild(purposeLbl);
        purposeRow.appendChild(metaValue(p.purpose, t.noPurpose));
        metaBox.appendChild(purposeRow);

        // 重置倒计时
        const resetRow = document.createElement('div');
        resetRow.className = 'hub-meta-row';
        const displayReset = p.tokenResetAt ? formatDateTime(p.tokenResetAt) : '';
        const resetLbl = domEl('span', { className: 'hub-meta-label' },
          createSvgElement('clock', 12),
          domEl('span', { text: `${t.tokenResetLabel}:` })
        );
        resetRow.appendChild(resetLbl);
        resetRow.appendChild(metaValue(displayReset, t.noResetInfo));
        metaBox.appendChild(resetRow);

        // 代理模式与出口队列
        const proxyRow = document.createElement('div');
        proxyRow.className = 'hub-meta-row';

        const proxyLabel = domEl('span', { className: 'hub-meta-label' },
          createSvgElement('shield', 12),
          domEl('span', { text: 'Modo de Proxy:' })
        );

        const proxyVal = document.createElement('span');
        proxyVal.className = 'hub-meta-val';

        const acctMode = p.proxyMode || 'inherit';
        let queueIcon = 'globe';
        let queueText = '';
        let queueTitle = '';
        let queueColor = '#818cf8';

        if (acctMode === 'system') {
          queueIcon = 'monitor';
          queueText = 'Proxy do Sistema / TUN';
          queueTitle = 'Forçar uso independente do proxy de rede do Windows e placa virtual TUN';
          queueColor = '#38bdf8';
        } else if (acctMode === 'direct') {
          queueIcon = 'zap';
          queueText = 'Conexão Direta (Direct)';
          queueTitle = 'Ignorar qualquer proxy e conectar diretamente à internet';
          queueColor = '#fbbf24';
        } else if (acctMode === 'custom') {
          const cPort = (p.proxyCustom && p.proxyCustom.port) || 7897;
          queueIcon = 'settings';
          queueText = `Proxy Personalizado (:${cPort})`;
          queueTitle = `Proxy personalizado independente: ${(p.proxyCustom && p.proxyCustom.type) || 'HTTP'}://${(p.proxyCustom && p.proxyCustom.host) || '127.0.0.1'}:${cPort}`;
          queueColor = '#c084fc';
        } else {
          // inherit or mihomo
          const queue = Array.isArray(p.proxyQueue) && p.proxyQueue.length > 0 ? p.proxyQueue : null;
          if (queue) {
            queueIcon = 'server';
            queueText = queue.length === 1 ? queue[0] : `${queue[0]} (+${queue.length - 1} reserva)`;
            queueTitle = queue.join(' ➔ ');
            queueColor = '#818cf8';
          } else {
            queueIcon = acctMode === 'mihomo' ? 'shield' : 'globe';
            queueText = acctMode === 'mihomo' ? 'Todos os nós disponíveis' : 'Seguir configuração global';
            queueTitle = 'Seguir as configurações globais de rede e proxy do aplicativo';
            queueColor = '#64748b';
          }
        }

        proxyVal.title = queueTitle;
        const proxyInner = document.createElement('span');
        proxyInner.className = 'hub-proxy-pill';
        proxyInner.style.color = queueColor;
        proxyInner.replaceChildren(createSvgElement(queueIcon, 12));
        const proxyTextEl = document.createElement('span');
        proxyTextEl.textContent = queueText;
        proxyInner.appendChild(proxyTextEl);

        proxyVal.appendChild(proxyInner);
        proxyRow.appendChild(proxyLabel);
        proxyRow.appendChild(proxyVal);
        metaBox.appendChild(proxyRow);

        card.appendChild(metaBox);

        // 用量进度条
        const usageWrap = document.createElement('div');
        usageWrap.className = 'hub-usage-wrap';

        const usagePercent = typeof p.usagePercent === 'number' ? p.usagePercent : 0;
        const usageHead = document.createElement('div');
        usageHead.className = 'hub-usage-head';
        const displayUsage = p.usageText ? (p.usageText.includes('%') ? p.usageText : `${usagePercent}%`) : `${usagePercent}%`;
        const usageTitleEl = domEl('span', { className: 'hub-usage-title' }, createSvgElement('barChart', 12), domEl('span', { text: t.usageLabel }));
        usageHead.appendChild(usageTitleEl);
        const usageStat = document.createElement('span');
        usageStat.className = 'hub-usage-stat';
        usageStat.textContent = displayUsage;
        usageHead.appendChild(usageStat);

        const track = document.createElement('div');
        track.className = 'hub-progress-track';

        const bar = document.createElement('div');
        let statusClass = 'normal';
        if (usagePercent >= 90 || p.status === 'exhausted') statusClass = 'exhausted';
        else if (usagePercent >= 70 || p.status === 'warning') statusClass = 'warning';
        bar.className = `hub-progress-bar ${statusClass}`;
        bar.style.width = `${Math.min(100, Math.max(0, usagePercent))}%`;

        track.appendChild(bar);
        usageWrap.appendChild(usageHead);
        usageWrap.appendChild(track);
        card.appendChild(usageWrap);

        // 卡片底部操作按钮栏
        const cardActions = document.createElement('div');
        cardActions.className = 'hub-card-actions';

        const switchBtn = document.createElement('button');
        switchBtn.className = 'hub-card-switch-btn' + (isActive ? ' active' : '');
        switchBtn.type = 'button';
        setNodeContent(switchBtn, isActive ? 'check' : '', 13, isActive ? t.currentActive : t.switchToAccount);
        switchBtn.onclick = (e) => {
          e.stopPropagation();
          if (!isActive) {
            ipcRenderer.invoke('account:switch', { id: p.id }).catch(() => {});
            closeAccountHub();
          }
        };

        const editBtn = document.createElement('button');
        editBtn.className = 'hub-card-icon-btn';
        editBtn.type = 'button';
        editBtn.title = t.editMeta;
        editBtn.appendChild(createSvgElement('edit', 13));
        editBtn.onclick = (e) => {
          e.stopPropagation();
          openEditProfileModal(p);
        };

        const delBtn = document.createElement('button');
        delBtn.className = 'hub-card-icon-btn danger';
        delBtn.type = 'button';
        delBtn.title = t.deleteAccount;
        delBtn.appendChild(createSvgElement('trash', 13));
        delBtn.onclick = (e) => {
          e.stopPropagation();
          if (dockState.profiles.length <= 1) {
            showToast(t.keepOneAccountToast, 'error');
            return;
          }
          if (confirm(t.deleteConfirm(p.name))) {
            ipcRenderer.invoke('account:delete', { id: p.id }).catch(() => {});
          }
        };

        cardActions.appendChild(switchBtn);
        cardActions.appendChild(editBtn);
        if (!isActive && dockState.profiles.length > 1) {
          cardActions.appendChild(delBtn);
        }

        card.appendChild(cardActions);
        gridBody.appendChild(card);
      });
    }

    renderHubGridCards();
    hubOverlay.appendChild(modal);
  }

  // 编辑账号元数据模态框
  // 批量多选代理节点模态框 (嵌套浮层)
  function openBatchNodeSelectModal({ allNodes, currentQueue, onAddBatch }) {
    const batchOverlay = document.createElement('div');
    batchOverlay.className = 'acct-modal-overlay';
    batchOverlay.style.zIndex = '2147483647';

    const bCard = document.createElement('div');
    bCard.className = 'acct-modal-card';
    bCard.style.cssText = 'width:510px; max-height:86vh; display:flex; flex-direction:column; padding:18px;';

    // 头部标题
    const bHeader = document.createElement('div');
    bHeader.style.cssText = 'display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;';
    const bTitleWrap = domEl('div', {},
      domEl('span', {}, createSvgElement('server', 15)),
      domEl('span', { text: 'Selecionar Nós de Proxy em Lote' }),
      domEl('span', { text: `(${allNodes.length} disponíveis)` })
    );
    bTitleWrap.style.cssText = 'font-size:14.5px; font-weight:700; display:flex; align-items:center; gap:8px;';
    bTitleWrap.children[0].style.cssText = 'color:#818cf8; display:inline-flex;';
    bTitleWrap.children[2].style.cssText = 'font-size:11.5px; color:#818cf8; font-weight:500;';
    bHeader.appendChild(bTitleWrap);
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'hub-close-btn';
    closeBtn.style.cssText = 'background:transparent; border:none; width:26px; height:26px;';
    closeBtn.replaceChildren(createSvgElement('close', 14));
    closeBtn.onclick = () => batchOverlay.remove();
    bHeader.appendChild(closeBtn);
    bCard.appendChild(bHeader);

    // 实时搜索框
    const batchSearchWrap = document.createElement('div');
    batchSearchWrap.className = 'hub-search-wrap';
    batchSearchWrap.style.cssText = 'width:100%; margin-bottom:9px;';
    const batchSearchIcon = document.createElement('span');
    batchSearchIcon.className = 'hub-search-icon';
    batchSearchIcon.replaceChildren(createSvgElement('search', 13));
    const searchInput = document.createElement('input');
    searchInput.type = 'text';
    searchInput.className = 'hub-form-input';
    searchInput.placeholder = 'Digite para buscar nós (ex.: us, hk, 0.1, nome do nó)...';
    searchInput.style.cssText = 'padding:7px 10px 7px 30px; font-size:12px;';
    batchSearchWrap.appendChild(batchSearchIcon);
    batchSearchWrap.appendChild(searchInput);
    bCard.appendChild(batchSearchWrap);

    // 快捷地区筛选标签
    const filterChipsWrap = document.createElement('div');
    filterChipsWrap.style.cssText = 'display:flex; gap:5px; flex-wrap:wrap; margin-bottom:8px;';
    const filterOptions = [
      { id: 'all', label: 'Todos' },
      { id: 'us', label: 'EUA (US)' },
      { id: 'hk', label: 'Hong Kong (HK)' },
      { id: 'jp', label: 'Japão (JP)' },
      { id: 'sg', label: 'Singapura (SG)' },
      { id: 'unadded', label: 'Fora da fila' },
    ];
    let activeFilter = 'all';

    const selectedSet = new Set();

    const matchesFilter = (node, filterId, query) => {
      if (!node || !node.name) return false;
      const name = String(node.name).toLowerCase();
      if (filterId === 'us') {
        const isUS = /us|美国|united states|america|洛杉矶|圣何塞|西雅图|硅谷|纽约|芝加哥|凤凰城/.test(name);
        if (!isUS) return false;
      } else if (filterId === 'hk') {
        const isHK = /hk|香港|hong kong/.test(name);
        if (!isHK) return false;
      } else if (filterId === 'jp') {
        const isJP = /jp|日本|japan|东京|大阪/.test(name);
        if (!isJP) return false;
      } else if (filterId === 'sg') {
        const isSG = /sg|新加坡|singapore/.test(name);
        if (!isSG) return false;
      } else if (filterId === 'unadded') {
        if (currentQueue.includes(node.name)) return false;
      }
      if (query) {
        const q = query.trim().toLowerCase();
        const srcName = String(node._sourceName || '').toLowerCase();
        if (!name.includes(q) && !srcName.includes(q) && !(node.type || '').toLowerCase().includes(q)) {
          return false;
        }
      }
      return true;
    };

    // 操作工具条 (全选当前筛选, 反选, 清空勾选)
    const actionRow = document.createElement('div');
    actionRow.style.cssText = 'display:flex; justify-content:space-between; align-items:center; margin-bottom:8px; font-size:11px;';
    
    const actionLeft = document.createElement('div');
    actionLeft.style.cssText = 'display:flex; gap:6px;';

    const btnSelectAllFiltered = document.createElement('button');
    btnSelectAllFiltered.type = 'button';
    btnSelectAllFiltered.className = 'acct-modal-btn';
    btnSelectAllFiltered.style.cssText = 'padding:2px 8px; font-size:11px; height:24px;';
    btnSelectAllFiltered.textContent = 'Selecionar filtrados';

    const btnInvertFiltered = document.createElement('button');
    btnInvertFiltered.type = 'button';
    btnInvertFiltered.className = 'acct-modal-btn';
    btnInvertFiltered.style.cssText = 'padding:2px 8px; font-size:11px; height:24px;';
    btnInvertFiltered.textContent = 'Inverter';

    const btnClearSelected = document.createElement('button');
    btnClearSelected.type = 'button';
    btnClearSelected.className = 'acct-modal-btn';
    btnClearSelected.style.cssText = 'padding:2px 8px; font-size:11px; height:24px; color:#94a3b8;';
    btnClearSelected.textContent = 'Limpar seleção';

    actionLeft.appendChild(btnSelectAllFiltered);
    actionLeft.appendChild(btnInvertFiltered);
    actionLeft.appendChild(btnClearSelected);

    const selectionSummary = document.createElement('span');
    selectionSummary.style.cssText = 'color:#a5b4fc; font-weight:600; font-size:11px;';
    selectionSummary.textContent = '0 nós selecionados';

    actionRow.appendChild(actionLeft);
    actionRow.appendChild(selectionSummary);
    bCard.appendChild(actionRow);

    // 节点列表可滚动区域
    const listWrap = document.createElement('div');
    listWrap.className = 'hub-batch-list';
    bCard.appendChild(listWrap);

    let currentFilteredList = [];

    const updateSummary = () => {
      selectionSummary.textContent = `${selectedSet.size} nó(s) selecionado(s)`;
      confirmBatchBtn.textContent = `Adicionar à fila (+ ${selectedSet.size})`;
      confirmBatchBtn.disabled = selectedSet.size === 0;
    };

    const renderList = () => {
      listWrap.replaceChildren();
      const q = searchInput.value;
      currentFilteredList = allNodes.filter(n => matchesFilter(n, activeFilter, q));

      if (currentFilteredList.length === 0) {
        const emptyNode = domEl('div', { text: 'Nenhum nó de proxy correspondente' });
        emptyNode.style.cssText = 'color:#64748b; font-size:11.5px; text-align:center; padding:20px;';
        listWrap.appendChild(emptyNode);
        return;
      }

      currentFilteredList.forEach((node) => {
        const item = document.createElement('label');
        item.className = 'hub-batch-item';
        
        const leftBox = document.createElement('div');
        leftBox.style.cssText = 'display:flex; align-items:center; gap:8px; min-width:0; flex:1;';

        const chk = document.createElement('input');
        chk.type = 'checkbox';
        chk.style.cssText = 'accent-color:#6366f1; cursor:pointer; flex-shrink:0;';
        chk.checked = selectedSet.has(node.name);
        chk.onchange = () => {
          if (chk.checked) selectedSet.add(node.name);
          else selectedSet.delete(node.name);
          updateSummary();
        };

        const typeBadge = document.createElement('span');
        typeBadge.style.cssText = 'font-size:10px; color:#818cf8; font-weight:600; flex-shrink:0;';
        typeBadge.textContent = `[${String(node.type || '').toUpperCase()}]`;

        const nameSpan = document.createElement('span');
        nameSpan.style.cssText = 'overflow:hidden; text-overflow:ellipsis; white-space:nowrap;';
        nameSpan.textContent = node.name;
        nameSpan.title = node.name;

        leftBox.appendChild(chk);
        leftBox.appendChild(typeBadge);
        leftBox.appendChild(nameSpan);

        const rightBox = document.createElement('div');
        rightBox.style.cssText = 'display:flex; align-items:center; gap:6px; flex-shrink:0;';

        if (node._sourceName) {
          const srcBadge = document.createElement('span');
          srcBadge.style.cssText = 'font-size:10px; color:#64748b; background:#1e2128; padding:1px 4px; border-radius:3px;';
          srcBadge.textContent = node._sourceName;
          rightBox.appendChild(srcBadge);
        }

        if (currentQueue.includes(node.name)) {
          const inQueueBadge = document.createElement('span');
          inQueueBadge.style.cssText = 'font-size:10px; color:#818cf8; background:rgba(99,102,241,0.15); border:1px solid rgba(99,102,241,0.3); padding:1px 5px; border-radius:3px;';
          inQueueBadge.textContent = 'Na fila';
          rightBox.appendChild(inQueueBadge);
        }

        item.appendChild(leftBox);
        item.appendChild(rightBox);
        listWrap.appendChild(item);
      });
    };

    filterOptions.forEach(opt => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'acct-modal-btn';
      chip.style.cssText = 'padding:2px 8px; font-size:11px; height:22px; border-radius:11px;';
      chip.textContent = opt.label;
      const updateChipStyle = () => {
        if (activeFilter === opt.id) {
          chip.style.background = '#4f46e5';
          chip.style.color = '#fff';
          chip.style.borderColor = '#6366f1';
        } else {
          chip.style.background = '#23262e';
          chip.style.color = '#94a3b8';
          chip.style.borderColor = '#3a3f4b';
        }
      };
      updateChipStyle();
      chip.onclick = () => {
        activeFilter = opt.id;
        Array.from(filterChipsWrap.children).forEach((c, idx) => {
          c.style.background = (filterOptions[idx].id === activeFilter) ? '#4f46e5' : '#23262e';
          c.style.color = (filterOptions[idx].id === activeFilter) ? '#fff' : '#94a3b8';
          c.style.borderColor = (filterOptions[idx].id === activeFilter) ? '#6366f1' : '#3a3f4b';
        });
        renderList();
      };
      filterChipsWrap.appendChild(chip);
    });
    bCard.insertBefore(filterChipsWrap, actionRow);

    btnSelectAllFiltered.onclick = () => {
      currentFilteredList.forEach(n => selectedSet.add(n.name));
      renderList();
      updateSummary();
    };

    btnInvertFiltered.onclick = () => {
      currentFilteredList.forEach(n => {
        if (selectedSet.has(n.name)) selectedSet.delete(n.name);
        else selectedSet.add(n.name);
      });
      renderList();
      updateSummary();
    };

    btnClearSelected.onclick = () => {
      selectedSet.clear();
      renderList();
      updateSummary();
    };

    searchInput.oninput = () => renderList();

    // 底部操作按钮
    const bFooter = document.createElement('div');
    bFooter.style.cssText = 'display:flex; justify-content:flex-end; gap:8px;';

    const cancelBatchBtn = document.createElement('button');
    cancelBatchBtn.type = 'button';
    cancelBatchBtn.className = 'acct-modal-btn cancel';
    cancelBatchBtn.textContent = 'Cancelar';
    cancelBatchBtn.onclick = () => batchOverlay.remove();

    const confirmBatchBtn = document.createElement('button');
    confirmBatchBtn.type = 'button';
    confirmBatchBtn.className = 'acct-modal-btn confirm';
    confirmBatchBtn.textContent = 'Adicionar à fila (+ 0)';
    confirmBatchBtn.disabled = true;
    confirmBatchBtn.onclick = () => {
      const addedList = Array.from(selectedSet);
      batchOverlay.remove();
      if (typeof onAddBatch === 'function') {
        onAddBatch(addedList);
      }
    };

    bFooter.appendChild(cancelBatchBtn);
    bFooter.appendChild(confirmBatchBtn);
    bCard.appendChild(bFooter);

    batchOverlay.appendChild(bCard);
    document.body.appendChild(batchOverlay);

    renderList();
    updateSummary();
  }

  // 编辑账号信息模态框
  function openEditProfileModal(p) {
    closeModal();
    const t = getT();
    const overlay = document.createElement('div');
    overlay.className = 'acct-modal-overlay';

    const card = document.createElement('div');
    card.className = 'acct-modal-card';
    card.style.cssText = 'width:460px; max-height:92vh; overflow-y:auto;';

    const titleEl = document.createElement('div');
    titleEl.className = 'acct-modal-title';
    titleEl.textContent = t.editProfileTitle(p.name);

    // 1. 昵称
    const nameRow = document.createElement('div');
    nameRow.className = 'hub-form-row';
    nameRow.appendChild(domEl('label', { className: 'hub-form-label', text: t.renameAccount }));
    const nameInput = document.createElement('input');
    nameInput.className = 'hub-form-input';
    nameInput.value = p.name || '';
    nameRow.appendChild(nameInput);

    // 2. 主要用途
    const purposeRow = document.createElement('div');
    purposeRow.className = 'hub-form-row';
    purposeRow.appendChild(domEl('label', { className: 'hub-form-label', text: t.purposeLabel }));
    const purposeInput = document.createElement('textarea');
    purposeInput.className = 'hub-form-textarea';
    purposeInput.value = p.purpose || '';
    purposeInput.placeholder = 'Ex.: Pesquisa técnica, testes automatizados, atendimento...';
    purposeRow.appendChild(purposeInput);

    // 3. 用量占比与明细
    const usageRow = document.createElement('div');
    usageRow.className = 'hub-form-row';
    usageRow.appendChild(domEl('label', { className: 'hub-form-label', text: t.usagePercentLabel }));
    const usageInput = document.createElement('input');
    usageInput.type = 'number';
    usageInput.className = 'hub-form-input';
    usageInput.min = '0';
    usageInput.max = '100';
    usageInput.value = typeof p.usagePercent === 'number' ? p.usagePercent : 0;
    usageRow.appendChild(usageInput);

    // 4. Token 重置时间
    const resetRow = document.createElement('div');
    resetRow.className = 'hub-form-row';
    resetRow.appendChild(domEl('label', { className: 'hub-form-label', text: t.tokenResetLabel }));
    const resetInput = document.createElement('input');
    resetInput.type = 'text';
    resetInput.className = 'hub-form-input';
    resetInput.placeholder = 'Ex.: 2026-11-05 00:00:00 ou em 12 horas';
    resetInput.value = p.tokenResetAt ? formatDateTime(p.tokenResetAt) : '';
    resetRow.appendChild(resetInput);

    // 5. 账号独立网络代理模式选择
    let currentProxyMode = p.proxyMode || 'inherit';
    let currentCustom = (p.proxyCustom && typeof p.proxyCustom === 'object') ? { ...p.proxyCustom } : { type: 'http', host: '127.0.0.1', port: 7897 };

    const proxyModeRow = document.createElement('div');
    proxyModeRow.className = 'hub-form-row';
    proxyModeRow.style.marginTop = '10px';
    proxyModeRow.appendChild(domEl('label', { className: 'hub-form-label' },
      createSvgElement('globe', 13),
      domEl('span', { text: 'Modo de Proxy da Conta (Connection Mode)' })
    ));

    const modeSelect = document.createElement('select');
    modeSelect.className = 'hub-form-input';
    modeSelect.style.cssText = 'padding:6px 8px; font-size:12px;';
    for (const [val, lbl] of [
      ['inherit', 'Seguir configuração global de rede (Padrão)'],
      ['system', 'Forçar Proxy do Sistema / Placa Virtual TUN (System)'],
      ['mihomo', 'Fila de Saída Exclusiva Mihomo (Isolamento multi-conta)'],
      ['direct', 'Conexão Direta (Direct - Sem proxy)'],
      ['custom', 'Proxy Personalizado Independente (IP/Porta manual)'],
    ]) {
      const o = document.createElement('option');
      o.value = val;
      o.textContent = lbl;
      modeSelect.appendChild(o);
    }
    modeSelect.value = currentProxyMode;
    proxyModeRow.appendChild(modeSelect);

    const modeTipEl = document.createElement('div');
    modeTipEl.style.cssText = 'font-size:10.5px; color:#8a909d; margin-top:4px; line-height:1.4;';
    proxyModeRow.appendChild(modeTipEl);

    // 自定义代理配置行 (仅在选 custom 时显示)
    const customConfigWrap = document.createElement('div');
    customConfigWrap.className = 'hub-subbox';
    customConfigWrap.style.cssText = 'display:none; margin-top:6px;';
    const customHdr = domEl('div', { text: 'Endereço do servidor proxy independente:' });
    customHdr.style.cssText = 'font-size:11px; color:#818cf8; margin-bottom:6px; font-weight:600;';
    const customRow = domEl('div');
    customRow.style.cssText = 'display:flex; gap:6px; align-items:center;';
    const cTypeSel = domEl('select', { id: 'acct-custom-type', className: 'hub-form-input' },
      domEl('option', { value: 'http', text: 'HTTP', attrs: { value: 'http' } }),
      domEl('option', { value: 'socks5', text: 'SOCKS5', attrs: { value: 'socks5' } })
    );
    cTypeSel.style.cssText = 'width:auto; padding:5px 7px; font-size:11.5px;';
    const cHostInp = domEl('input', { type: 'text', id: 'acct-custom-host', className: 'hub-form-input', attrs: { placeholder: '127.0.0.1' } });
    cHostInp.style.cssText = 'flex:1; padding:5px 8px; font-size:11.5px;';
    const cPortInp = domEl('input', { type: 'number', id: 'acct-custom-port', className: 'hub-form-input', attrs: { placeholder: '7897' } });
    cPortInp.style.cssText = 'width:74px; padding:5px 8px; font-size:11.5px;';
    customRow.append(cTypeSel, cHostInp, cPortInp);
    customConfigWrap.append(customHdr, customRow);
    // 代理地址可能来自导入的备份: 通过属性赋值, 不拼进 HTML (2026-11-22 审查 H1)
    cTypeSel.value = currentCustom.type === 'socks5' ? 'socks5' : 'http';
    cHostInp.value = String(currentCustom.host || '127.0.0.1');
    cPortInp.value = String(parseInt(currentCustom.port, 10) || 7897);
    proxyModeRow.appendChild(customConfigWrap);

    // 6. 专属代理出口队列 (Mihomo)
    const proxyRow = document.createElement('div');
    proxyRow.className = 'hub-form-row';
    proxyRow.style.marginTop = '10px';
    proxyRow.appendChild(domEl('label', { className: 'hub-form-label' },
      createSvgElement('shield', 13),
      domEl('span', { text: 'Fila de Saída de Proxy Exclusiva (Failover Mihomo)' })
    ));

    const queueWrap = document.createElement('div');
    queueWrap.className = 'hub-subbox';

    const queueNotice = document.createElement('div');
    queueNotice.style.cssText = 'font-size:11px; padding:6px 9px; background:rgba(56,189,248,0.12); color:#38bdf8; border:1px solid rgba(56,189,248,0.28); border-radius:6px; margin-bottom:8px; display:none; align-items:flex-start; gap:6px;';
    queueWrap.appendChild(queueNotice);

    const queueSummaryEl = document.createElement('div');
    queueSummaryEl.style.cssText = 'font-size:10.5px; color:#8a909d; margin-bottom:6px;';
    queueWrap.appendChild(queueSummaryEl);

    let currentQueue = Array.isArray(p.proxyQueue) ? [...p.proxyQueue] : [];
    let currentStrategy = p.proxyStrategy || 'fallback';
    let allAvailableNodes = [];

    const tagsBox = document.createElement('div');
    tagsBox.style.cssText = 'max-height:120px; overflow-y:auto; min-height:28px; display:flex; flex-wrap:wrap; align-items:center; margin-bottom:8px; gap:4px;';

    const renderQueueTags = () => {
      tagsBox.replaceChildren();
      queueSummaryEl.textContent = `${currentQueue.length} nó(s) de saída configurado(s) (o 1º é o principal, com failover automático)`;
      if (currentQueue.length === 0) {
        const em = domEl('span', { text: 'Nenhuma fila exclusiva definida (seguirá o sistema / todos os nós disponíveis)' });
        em.style.cssText = 'color:#64748b;font-style:italic;';
        tagsBox.appendChild(em);
        return;
      }
      currentQueue.forEach((nodeName, idx) => {
        const tag = document.createElement('span');
        tag.style.cssText = 'display:inline-flex; align-items:center; gap:4px; background:rgba(99,102,241,0.16); color:#818cf8; border:1px solid rgba(99,102,241,0.32); border-radius:6px; padding:2px 7px; font-size:11px; font-weight:500;';

        if (idx === 0) {
          const crownEl = document.createElement('span');
          crownEl.style.cssText = 'color:#f59e0b; display:inline-flex;';
          crownEl.replaceChildren(createSvgElement('crown', 11));
          tag.appendChild(crownEl);
        }

        const titleSpan = document.createElement('span');
        titleSpan.textContent = idx === 0 ? nodeName : `${idx + 1}. ${nodeName}`;

        const delSpan = document.createElement('span');
        delSpan.style.cssText = 'margin-left:3px; cursor:pointer; color:#f87171; display:inline-flex; align-items:center;';
        delSpan.replaceChildren(createSvgElement('close', 11));
        delSpan.onclick = () => {
          currentQueue.splice(idx, 1);
          renderQueueTags();
        };

        tag.appendChild(titleSpan);
        tag.appendChild(delSpan);
        tagsBox.appendChild(tag);
      });
    };
    renderQueueTags();
    queueWrap.appendChild(tagsBox);

    // 节点选择工具栏 (单选下拉 + 批量选择模态框 + 清空)
    const addWrap = document.createElement('div');
    addWrap.style.cssText = 'display:flex; gap:6px; align-items:center; flex-wrap:wrap;';

    const nodeSelect = document.createElement('select');
    nodeSelect.className = 'hub-form-input';
    nodeSelect.style.cssText = 'flex:1; min-width:160px; padding:4px 8px; font-size:11.5px; height:28px;';
    nodeSelect.replaceChildren(domEl('option', { text: '-- Selecione um nó para adicionar à fila --', attrs: { value: '' } }));

    ipcRenderer.invoke('mihomo:get-nodes').then((nodes) => {
      allAvailableNodes = Array.isArray(nodes) ? nodes : [];
      if (allAvailableNodes.length > 0) {
        allAvailableNodes.forEach((n) => {
          const opt = document.createElement('option');
          opt.value = n.name;
          opt.textContent = `[${String(n.type || '').toUpperCase()}] ${n.name}`;
          nodeSelect.appendChild(opt);
        });
      } else {
        nodeSelect.replaceChildren(domEl('option', { text: '(Nenhuma assinatura sincronizada; sincronize nas configurações de rede)', attrs: { value: '' } }));
      }
    }).catch(() => {});

    const addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.className = 'acct-modal-btn';
    addBtn.style.cssText = 'padding:4px 9px; font-size:11px; height:28px; flex-shrink:0;';
    setNodeContent(addBtn, 'plus', 12, 'Adicionar');
    addBtn.onclick = () => {
      const val = nodeSelect.value;
      if (val && !currentQueue.includes(val)) {
        currentQueue.push(val);
        renderQueueTags();
      }
    };

    const btnBatchSelectModal = document.createElement('button');
    btnBatchSelectModal.type = 'button';
    btnBatchSelectModal.className = 'acct-modal-btn';
    btnBatchSelectModal.style.cssText = 'padding:4px 10px; font-size:11px; height:28px; flex-shrink:0; background:#4f46e5; color:#fff; border-color:#6366f1;';
    setNodeContent(btnBatchSelectModal, 'server', 12, 'Selecionar em lote...');
    btnBatchSelectModal.onclick = () => {
      openBatchNodeSelectModal({
        allNodes: allAvailableNodes,
        currentQueue,
        onAddBatch: (addedList) => {
          let newlyAdded = 0;
          addedList.forEach(name => {
            if (!currentQueue.includes(name)) {
              currentQueue.push(name);
              newlyAdded++;
            }
          });
          renderQueueTags();
          if (newlyAdded > 0) {
            queueSummaryEl.textContent = `${newlyAdded} nó(s) adicionado(s) em lote! Total atual: ${currentQueue.length}`;
          }
        }
      });
    };

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'acct-modal-btn';
    clearBtn.style.cssText = 'padding:4px 8px; font-size:11px; height:28px; flex-shrink:0; color:#94a3b8;';
    clearBtn.textContent = 'Limpar';
    clearBtn.onclick = () => {
      currentQueue = [];
      renderQueueTags();
    };

    addWrap.appendChild(nodeSelect);
    addWrap.appendChild(addBtn);
    addWrap.appendChild(btnBatchSelectModal);
    addWrap.appendChild(clearBtn);
    queueWrap.appendChild(addWrap);

    // 快捷批量添加快捷标签栏
    const quickWrap = document.createElement('div');
    quickWrap.style.cssText = 'display:flex; align-items:center; gap:5px; flex-wrap:wrap; margin-top:8px; padding-top:7px; border-top:1px dashed rgba(148,163,184,0.22);';
    
    const quickLabel = document.createElement('span');
    quickLabel.style.cssText = 'font-size:10.5px; color:#8a909d; flex-shrink:0;';
    quickLabel.textContent = 'Atalhos em lote:';
    quickWrap.appendChild(quickLabel);

    const makeQuickBtn = (label, filterFn) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'hub-quick-chip';
      btn.textContent = label;
      btn.onclick = () => {
        if (!allAvailableNodes || allAvailableNodes.length === 0) return;
        const matching = allAvailableNodes.filter(filterFn).map(n => n.name);
        let addedCount = 0;
        matching.forEach(name => {
          if (!currentQueue.includes(name)) {
            currentQueue.push(name);
            addedCount++;
          }
        });
        renderQueueTags();
        if (addedCount > 0) {
          queueSummaryEl.textContent = `${addedCount} novo(s) nó(s) adicionado(s)! Total atual: ${currentQueue.length}`;
        }
      };
      return btn;
    };

    quickWrap.appendChild(makeQuickBtn('+ Todos', () => true));
    quickWrap.appendChild(makeQuickBtn('+ Todos EUA', n => /us|美国|united states|america|洛杉矶|圣何塞|西雅图|硅谷|纽约|芝加哥|凤凰城/i.test(n.name)));
    quickWrap.appendChild(makeQuickBtn('+ Todos HK', n => /hk|香港|hong kong/i.test(n.name)));
    quickWrap.appendChild(makeQuickBtn('+ Todos Japão', n => /jp|日本|japan|东京|大阪/i.test(n.name)));
    quickWrap.appendChild(makeQuickBtn('+ Todos Singapura', n => /sg|新加坡|singapore/i.test(n.name)));

    const customMatchBtn = document.createElement('button');
    customMatchBtn.type = 'button';
    customMatchBtn.style.cssText = 'background:#1a1d24; border:1px dashed #4b5563; color:#94a3b8; border-radius:4px; padding:2px 6px; font-size:10.5px; cursor:pointer;';
    customMatchBtn.textContent = '+ Por palavra-chave...';
    customMatchBtn.onclick = () => {
      const kw = prompt('Digite uma palavra-chave para adicionar nós em lote (ex.: 0.1, IEPL, US):');
      if (!kw || !kw.trim()) return;
      const cleanKw = kw.trim().toLowerCase();
      let addedCount = 0;
      allAvailableNodes.forEach(n => {
        if (n && n.name && n.name.toLowerCase().includes(cleanKw)) {
          if (!currentQueue.includes(n.name)) {
            currentQueue.push(n.name);
            addedCount++;
          }
        }
      });
      renderQueueTags();
      if (addedCount > 0) {
        queueSummaryEl.textContent = `${addedCount} nó(s) adicionado(s) pela palavra-chave [${cleanKw}]! Total atual: ${currentQueue.length}`;
      } else {
        alert(`Nenhum novo nó encontrado contendo "${cleanKw}"`);
      }
    };
    quickWrap.appendChild(customMatchBtn);
    queueWrap.appendChild(quickWrap);

    // 模式切换联动
    const updateModeView = (mode) => {
      currentProxyMode = mode;
      if (mode === 'system') {
        modeTipEl.textContent = 'Esta conta usará de forma independente o proxy do sistema e a placa virtual TUN (ignorando o núcleo Mihomo integrado).';
        modeTipEl.style.color = '#38bdf8';
        customConfigWrap.style.display = 'none';
        queueNotice.style.display = 'flex';
        setNodeContent(queueNotice, 'info', 13, 'Aviso: Esta conta está configurada para Proxy do Sistema/TUN. A fila abaixo só terá efeito se mudar para Mihomo.');
      } else if (mode === 'direct') {
        modeTipEl.textContent = 'Esta conta ignora qualquer proxy do sistema, VPN ou Mihomo, conectando-se diretamente à internet.';
        modeTipEl.style.color = '#fbbf24';
        customConfigWrap.style.display = 'none';
        queueNotice.style.display = 'flex';
        setNodeContent(queueNotice, 'info', 13, 'Aviso: Esta conta está configurada para Conexão Direta. Todo o tráfego irá direto para a internet.');
      } else if (mode === 'custom') {
        modeTipEl.textContent = 'O tráfego desta conta será encaminhado obrigatoriamente para o servidor proxy local/LAN configurado abaixo.';
        modeTipEl.style.color = '#c084fc';
        customConfigWrap.style.display = 'block';
        queueNotice.style.display = 'flex';
        setNodeContent(queueNotice, 'info', 13, 'Aviso: Esta conta está configurada para Proxy Personalizado. A fila abaixo só terá efeito se mudar para Mihomo.');
      } else if (mode === 'mihomo') {
        modeTipEl.textContent = 'Esta conta é gerenciada pelo Mihomo integrado com porta de saída local dedicada e fila exclusiva de failover.';
        modeTipEl.style.color = '#818cf8';
        customConfigWrap.style.display = 'none';
        queueNotice.style.display = 'none';
      } else {
        // inherit
        modeTipEl.textContent = 'Segue a política global de rede das Configurações (se o Mihomo global estiver ativo, usa a fila exclusiva; caso contrário, segue o modo global).';
        modeTipEl.style.color = '#8a909d';
        customConfigWrap.style.display = 'none';
        queueNotice.style.display = 'none';
      }
    };

    modeSelect.onchange = () => updateModeView(modeSelect.value);
    updateModeView(currentProxyMode);

    proxyRow.appendChild(queueWrap);

    // 底部操作
    const actions = document.createElement('div');
    actions.className = 'acct-modal-actions';
    actions.style.marginTop = '16px';

    const cancelBtn = document.createElement('button');
    cancelBtn.className = 'acct-modal-btn cancel';
    cancelBtn.textContent = t.cancel;
    cancelBtn.onclick = closeModal;

    const confirmBtn = document.createElement('button');
    confirmBtn.className = 'acct-modal-btn confirm';
    confirmBtn.textContent = t.saveChanges;
    confirmBtn.onclick = async () => {
      const newName = nameInput.value.trim() || p.name;
      const newPurpose = purposeInput.value.trim();
      const newUsage = parseFloat(usageInput.value) || 0;
      const newReset = resetInput.value.trim();

      const finalCustom = {
        type: document.getElementById('acct-custom-type')?.value || 'http',
        host: document.getElementById('acct-custom-host')?.value?.trim() || '127.0.0.1',
        port: parseInt(document.getElementById('acct-custom-port')?.value, 10) || 7897,
      };

      closeModal();
      await ipcRenderer.invoke('account:update-meta', {
        id: p.id,
        name: newName,
        purpose: newPurpose,
        usagePercent: newUsage,
        usageText: `${newUsage}%`,
        tokenResetAt: newReset ? formatDateTime(newReset) : '',
      }).catch(() => {});

      await ipcRenderer.invoke('account:set-proxy-queue', {
        profileId: p.id,
        proxyQueue: currentQueue,
        proxyStrategy: currentStrategy,
        proxyMode: currentProxyMode,
        proxyCustom: finalCustom,
      }).catch(() => {});

      if (dockState.hubOpen) renderAccountHub();
    };

    actions.appendChild(cancelBtn);
    actions.appendChild(confirmBtn);

    card.appendChild(titleEl);
    card.appendChild(nameRow);
    card.appendChild(purposeRow);
    card.appendChild(usageRow);
    card.appendChild(resetRow);
    card.appendChild(proxyModeRow);
    card.appendChild(proxyRow);
    card.appendChild(actions);

    overlay.appendChild(card);
    document.body.appendChild(overlay);
    activeModal = overlay;
  }

  // 飞书多维表格同步配置模态框
  async function openFeishuSettingsModal() {
    closeModal();
    const t = getT();
    const overlay = document.createElement('div');
    overlay.className = 'acct-modal-overlay';

    const card = document.createElement('div');
    card.className = 'acct-modal-card';
    card.style.width = '480px';
    card.style.maxHeight = '85vh';
    card.style.display = 'flex';
    card.style.flexDirection = 'column';
    card.style.overflow = 'hidden';

    const titleEl = document.createElement('div');
    titleEl.className = 'acct-modal-title';
    titleEl.textContent = t.feishuSyncSettings;
    titleEl.style.flexShrink = '0';
    titleEl.style.marginBottom = '12px';

    const bodyScroll = document.createElement('div');
    bodyScroll.style.flex = '1';
    bodyScroll.style.overflowY = 'auto';
    bodyScroll.style.paddingRight = '6px';
    bodyScroll.style.display = 'flex';
    bodyScroll.style.flexDirection = 'column';
    bodyScroll.style.gap = '2px';

    let cfg = {};
    try {
      cfg = (await ipcRenderer.invoke('feishu:get-config')) || {};
    } catch {}

    const createField = (label, value, placeholder = '', type = 'text') => {
      const row = document.createElement('div');
      row.className = 'hub-form-row';
      row.appendChild(domEl('label', { className: 'hub-form-label', text: label }));
      const input = document.createElement('input');
      input.type = type;
      input.className = 'hub-form-input';
      input.value = value || '';
      input.placeholder = placeholder;
      row.appendChild(input);
      return { row, input };
    };

    // 内置飞书引擎状态条
    const cliStatusBox = document.createElement('div');
    cliStatusBox.style.fontSize = '12px';
    cliStatusBox.style.padding = '8px 12px';
    cliStatusBox.style.borderRadius = '8px';
    cliStatusBox.style.background = 'rgba(16, 185, 129, 0.15)';
    cliStatusBox.style.color = '#34d399';
    cliStatusBox.style.border = '1px solid rgba(16, 185, 129, 0.25)';
    cliStatusBox.style.marginBottom = '8px';
    cliStatusBox.style.display = 'flex';
    cliStatusBox.style.alignItems = 'center';
    cliStatusBox.style.gap = '8px';
    cliStatusBox.replaceChildren(
      createSvgElement('zap', 15),
      domEl('span', {},
        domEl('strong', { text: 'Feishu CLI:' }),
        ' Integrado nativamente (zero dependências, sem precisar instalar ferramentas externas)'
      )
    );

    const appIdF = createField(t.feishuAppId, cfg.appId, 'cli_a1b2c3d4e5f6');
    const secretF = createField(t.feishuAppSecret, cfg.appSecret, '••••••••••••••••', 'password');
    const tokenF = createField(t.feishuAppToken, cfg.appToken, 'bascnXXXXXXXXXXXX');
    const tableF = createField(t.feishuTableId, cfg.tableId, 'tblXXXXXXXXXXXX');

    // 自动同步开关
    const autoRow = document.createElement('div');
    autoRow.className = 'hub-form-row';
    autoRow.style.flexDirection = 'row';
    autoRow.style.alignItems = 'center';
    autoRow.style.justifyContent = 'space-between';
    autoRow.appendChild(domEl('label', { className: 'hub-form-label', text: t.feishuAutoSync }));
    const autoCheck = document.createElement('input');
    autoCheck.type = 'checkbox';
    autoCheck.checked = !!cfg.autoSync;
    autoRow.appendChild(autoCheck);

    // 自动按重置时间从早到晚排序开关 (Dock 从左到右)
    const sortRow = document.createElement('div');
    sortRow.className = 'hub-form-row';
    sortRow.style.flexDirection = 'row';
    sortRow.style.alignItems = 'center';
    sortRow.style.justifyContent = 'space-between';
    sortRow.appendChild(domEl('label', { className: 'hub-form-label', text: 'Ordenar por horário de redefinição após sincronizar (Dock da esq. para dir.)' }));
    const sortCheck = document.createElement('input');
    sortCheck.type = 'checkbox';
    sortCheck.checked = cfg.sortByResetTime !== false;
    sortRow.appendChild(sortCheck);

    const intervalF = createField(t.feishuInterval, cfg.syncIntervalMinutes || 5, '5', 'number');

    const intervalTip = document.createElement('div');
    intervalTip.style.cssText = 'font-size:11px; color:#38bdf8; margin-top:-4px; margin-bottom:8px; line-height:1.45; display:flex; align-items:flex-start; gap:6px;';
    setNodeContent(intervalTip, 'info', 13, 'Quando ativado, busca automaticamente o uso e o horário de redefinição mais recentes no Feishu em segundo plano, atualizando os anéis de uso e a ordenação do Dock.');

    // 字段映射折叠区
    const fMapTitle = document.createElement('div');
    fMapTitle.style.cssText = 'font-size:12px; font-weight:600; margin-top:10px; margin-bottom:6px; color:#38bdf8; display:flex; align-items:center; gap:6px;';
    setNodeContent(fMapTitle, 'list', 13, t.feishuFieldMap);

    const fm = cfg.fieldMap || {};
    const mapNameF = createField('Coluna de Nome da Conta', fm.name || '账号名称');
    const mapPurposeF = createField('Coluna de Finalidade', fm.purpose || '主要用途');
    const mapUsageF = createField('Coluna de Uso Atual', fm.usage || '当前用量');
    const mapResetF = createField('Coluna de Horário de Redefinição', fm.tokenReset || '重置时间');

    // 状态提示
    const statusBox = document.createElement('div');
    statusBox.style.fontSize = '11px';
    statusBox.style.color = '#94a3b8';
    statusBox.style.margin = '8px 0';
    statusBox.style.padding = '8px 10px';
    statusBox.style.background = 'rgba(0, 0, 0, 0.25)';
    statusBox.style.borderRadius = '6px';
    statusBox.style.lineHeight = '1.4';
    statusBox.textContent = cfg.lastSyncStatus || 'Ainda não sincronizado com a tabela Bitable';

    // 底部常驻吸底操作栏 (固定在弹窗底部，绝不被表单滚动遮盖)
    const actions = document.createElement('div');
    actions.className = 'acct-modal-actions';
    actions.style.flexShrink = '0';
    actions.style.marginTop = '10px';
    actions.style.paddingTop = '10px';
    actions.style.borderTop = '1px solid rgba(255, 255, 255, 0.12)';

    const cancelBtn = document.createElement('button');
    cancelBtn.className = 'acct-modal-btn cancel';
    cancelBtn.textContent = t.cancel;
    cancelBtn.onclick = closeModal;

    const saveAndSyncBtn = document.createElement('button');
    saveAndSyncBtn.className = 'acct-modal-btn confirm';
    saveAndSyncBtn.textContent = 'Salvar e Sincronizar Agora';
    saveAndSyncBtn.onclick = async () => {
      const minutesVal = Math.max(1, parseInt(intervalF.input.value, 10) || 5);
      const newConfig = {
        enabled: true,
        syncMode: 'auto',
        appId: appIdF.input.value.trim(),
        appSecret: secretF.input.value.trim(),
        appToken: tokenF.input.value.trim(),
        tableId: tableF.input.value.trim(),
        autoSync: autoCheck.checked,
        sortByResetTime: sortCheck.checked,
        syncIntervalMinutes: minutesVal,
        fieldMap: {
          name: mapNameF.input.value.trim() || '账号名称',
          purpose: mapPurposeF.input.value.trim() || '主要用途',
          usage: mapUsageF.input.value.trim() || '当前用量',
          tokenReset: mapResetF.input.value.trim() || '重置时间',
        },
      };

      saveAndSyncBtn.disabled = true;
      saveAndSyncBtn.textContent = t.feishuSyncing;
      await ipcRenderer.invoke('feishu:save-config', newConfig).catch(() => {});
      try {
        const res = await ipcRenderer.invoke('feishu:sync-now');
        if (res && res.ok) {
          showToast(t.feishuSavedToast(res.updatedProfiles), 'success');
        } else {
          showToast(t.feishuSyncWarnToast((res && res.error) || 'Unknown error'), 'error');
        }
      } catch (err) {
        showToast(t.feishuSyncFailToast(err.message), 'error');
      }
      closeModal();
      if (dockState.hubOpen) renderAccountHub();
    };

    actions.appendChild(cancelBtn);
    actions.appendChild(saveAndSyncBtn);

    bodyScroll.appendChild(cliStatusBox);
    bodyScroll.appendChild(appIdF.row);
    bodyScroll.appendChild(secretF.row);
    bodyScroll.appendChild(tokenF.row);
    bodyScroll.appendChild(tableF.row);
    bodyScroll.appendChild(autoRow);
    bodyScroll.appendChild(sortRow);
    bodyScroll.appendChild(intervalF.row);
    bodyScroll.appendChild(intervalTip);
    bodyScroll.appendChild(fMapTitle);
    bodyScroll.appendChild(mapNameF.row);
    bodyScroll.appendChild(mapPurposeF.row);
    bodyScroll.appendChild(mapUsageF.row);
    bodyScroll.appendChild(mapResetF.row);
    bodyScroll.appendChild(statusBox);

    card.appendChild(titleEl);
    card.appendChild(bodyScroll);
    card.appendChild(actions);

    overlay.appendChild(card);
    document.body.appendChild(overlay);
    activeModal = overlay;
  }

  function openItemContextMenu(e, profile) {
    e.preventDefault();
    e.stopPropagation();
    closeContextMenu();
    const t = getT();

    const menu = document.createElement('div');
    menu.className = 'acct-context-menu';

    const mkCtxItem = (iconName, label, danger, onClick) => {
      const it = domEl('div', { className: 'acct-context-item' + (danger ? ' danger' : '') },
        createSvgElement(iconName, 14),
        domEl('span', { text: label })
      );
      it.onclick = onClick;
      return it;
    };

    // 0. 打开账号九宫格总览看板
    menu.appendChild(mkCtxItem('grid', t.accountHubTitle, false, () => {
      closeContextMenu();
      openAccountHub();
    }));

    // 1. 编辑详情 (含用途、用量与群组)
    menu.appendChild(mkCtxItem('fileText', t.editMeta, false, () => {
      closeContextMenu();
      openEditProfileModal(profile);
    }));

    // 2. 修改备注
    menu.appendChild(mkCtxItem('edit', t.renameAccount, false, () => {
      closeContextMenu();
      showPromptModal(t.renamePromptTitle(profile.name), profile.name, (newName) => {
        if (newName && newName !== profile.name) {
          ipcRenderer.invoke('account:rename', { id: profile.id, name: newName });
        }
      });
    }));

    // 2b. Alterar / restaurar imagem do ícone do agente
    menu.appendChild(mkCtxItem('image', t.changeIconAvatar, false, () => {
      closeContextMenu();
      pickCustomProfileAvatar(profile);
    }));

    if (profile.avatarDataUrl) {
      menu.appendChild(mkCtxItem('close', t.resetIconAvatar, false, () => {
        closeContextMenu();
        ipcRenderer.invoke('account:set-avatar', { id: profile.id, avatarDataUrl: '', manual: true })
          .then((res) => { if (res && res.ok) showToast(t.avatarResetToast, 'success'); })
          .catch(() => {});
      }));
    }

    // 2. 退出登录
    menu.appendChild(mkCtxItem('logout', t.signOutAccount, false, () => {
      closeContextMenu();
      if (confirm(t.signOutConfirm(profile.name))) {
        ipcRenderer.invoke('account:sign-out', { id: profile.id });
      }
    }));

    // 3. 删除账号
    if (dockState.profiles.length > 1) {
      menu.appendChild(mkCtxItem('trash', t.deleteAccount, true, () => {
        closeContextMenu();
        if (confirm(t.deleteConfirm(profile.name))) {
          ipcRenderer.invoke('account:delete', { id: profile.id });
        }
      }));
    }

    // 4. 网络代理设置
    menu.appendChild(mkCtxItem('globe', t.networkProxy, false, () => {
      closeContextMenu();
      ipcRenderer.invoke('open-settings', 'tab-proxy');
    }));

    menu.style.visibility = 'hidden';
    document.body.appendChild(menu);
    const realHeight = menu.offsetHeight || 240;
    const realWidth = menu.offsetWidth || 180;
    const margin = 10;
    const top = (e.clientY + realHeight + margin > window.innerHeight)
      ? Math.max(margin, e.clientY - realHeight - 4)
      : Math.max(margin, e.clientY + 5);
    const left = Math.max(margin, Math.min(e.clientX + 5, window.innerWidth - realWidth - margin));
    menu.style.top = `${Math.round(top)}px`;
    menu.style.left = `${Math.round(left)}px`;
    menu.style.visibility = 'visible';
    activeContextMenu = menu;
  }

  function openDockContextMenu(e) {
    e.preventDefault();
    e.stopPropagation();
    closeContextMenu();
    const t = getT();
    const menu = document.createElement('div');
    menu.className = 'acct-context-menu';

    const curPos = dockState.position || 'bottom';
    const positions = [
      { id: 'bottom', label: t.posBottom },
      { id: 'top', label: t.posTop },
      { id: 'left', label: t.posLeft },
      { id: 'right', label: t.posRight },
      { id: 'free', label: t.posFree },
    ];
    for (const opt of positions) {
      const it = domEl('div', { className: 'acct-context-item' },
        createSvgElement(curPos === opt.id ? 'check' : 'grip', 13),
        domEl('span', { text: `${t.dockPositionLabel}: ${opt.label}` })
      );
      it.onclick = () => {
        closeContextMenu();
        setDockPosition(opt.id, null, true);
      };
      menu.appendChild(it);
    }

    const pinIt = domEl('div', { className: 'acct-context-item' },
      createSvgElement('pin', 13),
      domEl('span', { text: dockState.pinned ? t.unpinDock : t.pinDock })
    );
    pinIt.onclick = () => {
      closeContextMenu();
      const pinBtn = dockContainer && dockContainer.querySelector('.acct-dock-pin-btn');
      if (pinBtn) pinBtn.click();
    };
    menu.appendChild(pinIt);

    const fsIt = domEl('div', { className: 'acct-context-item' },
      createSvgElement(isWindowFullscreen ? 'minimize' : 'maximize', 13),
      domEl('span', { text: isWindowFullscreen ? t.exitFullscreenBtn : t.fullscreenBtn })
    );
    fsIt.onclick = () => {
      closeContextMenu();
      ipcRenderer.invoke('window:toggle-fullscreen').catch(() => {});
    };
    menu.appendChild(fsIt);

    menu.style.visibility = 'hidden';
    document.body.appendChild(menu);
    const realHeight = menu.offsetHeight || 220;
    const realWidth = menu.offsetWidth || 210;
    const margin = 10;
    const top = (e.clientY + realHeight + margin > window.innerHeight)
      ? Math.max(margin, e.clientY - realHeight - 4)
      : Math.max(margin, e.clientY + 5);
    const left = Math.max(margin, Math.min(e.clientX + 5, window.innerWidth - realWidth - margin));
    menu.style.top = `${Math.round(top)}px`;
    menu.style.left = `${Math.round(left)}px`;
    menu.style.visibility = 'visible';
    activeContextMenu = menu;
  }

  function bindDockFreeDrag(triggerEl, requireNonInteractive = false) {
    if (!triggerEl) return;
    triggerEl.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || !dockContainer) return;
      if (requireNonInteractive && e.target && e.target.closest &&
          e.target.closest('button, a, input, select, textarea, .acct-dock-item, .acct-dock-collapse-btn, .acct-dock-pin-btn, .acct-dock-hub-btn, .acct-dock-list, .acct-dock-drag-handle')) {
        return;
      }
      const startX = e.clientX;
      const startY = e.clientY;
      const startRect = dockContainer.getBoundingClientRect();
      let moved = false;

      if (typeof triggerEl.setPointerCapture === 'function') {
        try { triggerEl.setPointerCapture(e.pointerId); } catch {}
      }

      const onMove = (mv) => {
        const dx = mv.clientX - startX;
        const dy = mv.clientY - startY;
        if (!moved && Math.hypot(dx, dy) < 4) return;
        if (!moved) {
          moved = true;
          isDraggingDock = true;
          cancelAutoCollapse();
          dockState.position = 'free';
          dockContainer.dataset.pos = 'free';
          dockContainer.classList.add('dragging-dock');
          applyDockPinnedOffset(dockState.pinned);
        }
        applyFreeDockCoords({ x: startRect.left + dx, y: startRect.top + dy });
      };

      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
        if (typeof triggerEl.releasePointerCapture === 'function') {
          try { triggerEl.releasePointerCapture(e.pointerId); } catch {}
        }
        if (moved) {
          isDraggingDock = false;
          dockContainer.classList.remove('dragging-dock');
          setDockPosition('free', dockState.freePos, true);
        }
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
    });
  }

  function renderDock() {
    // 挂在 <html> 下而不是 <body> 下 (2026-11-22): 网站给 body 加 transform / filter / 高度限制时,
    // body 的子元素会以 body 为定位基准, fixed 的账号栏就不再贴着窗口底部
    const parent = document.documentElement;
    if (!parent || !document.body) return;
    const t = getT();

    if (!dockContainer) {
      dockContainer = document.createElement('div');
      dockContainer.id = 'acct-dock';
      dockContainer.addEventListener('mouseenter', () => {
        cancelAutoCollapse();
        dockContainer.classList.remove('force-collapsed');
        if (!dockState.pinned) {
          dockState.collapsed = false;
          dockContainer.classList.remove('collapsed');
          updateHeaderButtons();
        }
      });
      dockContainer.addEventListener('mouseleave', () => {
        dockContainer.classList.remove('force-collapsed');
        if (!dockState.pinned && !isDraggingAccount && !isDraggingDock) {
          scheduleAutoCollapse(250);
        }
      });
      dockContainer.addEventListener('contextmenu', (e) => {
        if (e.target && e.target.closest && e.target.closest('.acct-dock-item')) return;
        openDockContextMenu(e);
      });
      bindDockFreeDrag(dockContainer, true);
      parent.appendChild(dockContainer);
    } else if (!dockContainer.parentNode || dockContainer.parentNode !== parent) {
      parent.appendChild(dockContainer);
    }

    if (dockState.pinned) {
      dockState.collapsed = false;
      dockContainer.classList.remove('collapsed');
      dockContainer.classList.add('pinned');
    } else if (dockState.collapsed) {
      dockContainer.classList.add('collapsed');
      dockContainer.classList.remove('pinned');
    } else {
      dockContainer.classList.remove('collapsed');
      dockContainer.classList.remove('pinned');
    }

    dockContainer.replaceChildren();
    applyDockPositionAttributes();

    // 左侧区域 (拖拽把手、折叠按钮、固定图钉、九宫格总览看板)
    const leftSection = document.createElement('div');
    leftSection.className = 'acct-dock-section';

    const dragHandle = document.createElement('div');
    dragHandle.className = 'acct-dock-drag-handle';
    dragHandle.title = t.dragDockTooltip;
    dragHandle.replaceChildren(createSvgElement('grip', 13));
    dragHandle.ondblclick = (e) => {
      e.stopPropagation();
      setDockPosition('bottom', null, true);
      renderDock();
    };
    dragHandle.oncontextmenu = (e) => openDockContextMenu(e);
    bindDockFreeDrag(dragHandle, false);
    leftSection.appendChild(dragHandle);

    const collapseBtn = document.createElement('div');
    collapseBtn.className = 'acct-dock-collapse-btn';
    collapseBtn.title = dockState.collapsed ? t.expandDock : t.collapseDock;
    collapseBtn.replaceChildren(createSvgElement(getCollapseIconName(), 13));
    collapseBtn.onclick = (e) => {
      e.stopPropagation();
      if (dockState.collapsed) {
        dockState.collapsed = false;
        dockContainer.classList.remove('collapsed', 'force-collapsed');
      } else {
        dockState.collapsed = true;
        dockContainer.classList.add('collapsed', 'force-collapsed');
        if (dockState.pinned) {
          dockState.pinned = false;
          try { localStorage.setItem('acct_dock_pinned', '0'); } catch {}
          ipcRenderer.invoke('dock:set-pinned', { pinned: false }).catch(() => {});
          applyDockPinnedOffset(false);
        }
      }
      updateHeaderButtons();
    };
    leftSection.appendChild(collapseBtn);

    const pinBtn = document.createElement('div');
    pinBtn.className = 'acct-dock-pin-btn' + (dockState.pinned ? ' pinned' : '');
    pinBtn.title = dockState.pinned ? t.unpinDock : t.pinDock;
    pinBtn.replaceChildren(createSvgElement('pin', 13));
    pinBtn.onclick = (e) => {
      e.stopPropagation();
      dockState.pinned = !dockState.pinned;
      try { localStorage.setItem('acct_dock_pinned', dockState.pinned ? '1' : '0'); } catch {}
      ipcRenderer.invoke('dock:set-pinned', { pinned: dockState.pinned }).catch(() => {});
      if (dockState.pinned) {
        cancelAutoCollapse();
        dockState.collapsed = false;
        dockContainer.classList.remove('collapsed');
        dockContainer.classList.add('pinned');
      } else {
        dockContainer.classList.remove('pinned');
        scheduleAutoCollapse(350);
      }
      applyDockPinnedOffset(dockState.pinned);
      renderDock();
    };
    leftSection.appendChild(pinBtn);

    const hubBtn = document.createElement('div');
    hubBtn.className = 'acct-dock-hub-btn';
    hubBtn.replaceChildren(createSvgElement('grid', 15));
    hubBtn.title = t.openAccountHubTooltip;

    const hubTooltip = document.createElement('div');
    hubTooltip.className = 'acct-dock-tooltip';
    const hubSpan = document.createElement('span');
    hubSpan.textContent = t.accountHubTitle;
    hubTooltip.appendChild(hubSpan);
    const hubBadge = document.createElement('span');
    hubBadge.className = 'acct-dock-tooltip-badge';
    hubBadge.style.background = 'rgba(99, 102, 241, 0.25)';
    hubBadge.style.color = '#818cf8';
    hubBadge.textContent = t.gridBadge;
    hubTooltip.appendChild(hubBadge);
    hubBtn.appendChild(hubTooltip);

    hubBtn.onclick = (e) => {
      e.stopPropagation();
      openAccountHub();
    };
    leftSection.appendChild(hubBtn);

    dockContainer.appendChild(leftSection);

    // 左侧垂直分割线
    const dividerLeft = document.createElement('div');
    dividerLeft.className = 'acct-dock-divider';
    dockContainer.appendChild(dividerLeft);

    // 中间账号列表
    const list = document.createElement('div');
    list.className = 'acct-dock-list';

    // 鼠标滚轮: 超过两行时一次滚一行 (34px 格子 + 6px 行距); 两行以内不拦截
    list.addEventListener('wheel', (e) => {
      if (e.deltaY === 0 || list.scrollHeight <= list.clientHeight + 1) return;
      e.preventDefault();
      const ROW = 40;
      const target = Math.round((list.scrollTop + Math.sign(e.deltaY) * ROW) / ROW) * ROW;
      list.scrollTop = Math.max(0, Math.min(target, list.scrollHeight - list.clientHeight));
    }, { passive: false });

    // 保底至少渲染一个当前账号徽章
    const profilesToRender = (dockState.profiles && dockState.profiles.length > 0)
      ? dockState.profiles
      : [{ id: dockState.activeProfileId || 'default', name: t.myAccount, color: '#3b82f6' }];

    const canDrag = profilesToRender.length > 1;

    const cleanupAllDropIndicators = () => {
      list.querySelectorAll('.acct-dock-item').forEach((el) => {
        el.classList.remove('drop-target-before', 'drop-target-after');
      });
    };

    profilesToRender.forEach((p) => {
      const item = document.createElement('div');
      item.className = 'acct-dock-item';
      item.style.position = 'relative';
      item.style.width = '34px';
      item.style.height = '34px';
      item.style.flexShrink = '0';
      if (dockState.switchingTargetId === p.id) {
        item.classList.add('switching');
      }
      if (p.id === dockState.activeProfileId) {
        item.classList.add('active');
      }

      // 用量外环计算 (SVG 环形进度条，半径 15.2，周长 95.50，描边 2.6)
      const pct = Math.max(0, Math.min(100, typeof p.usagePercent === 'number' ? p.usagePercent : 0));
      let ringColor = '#10b981'; // 默认健康翠绿 (<70%)
      let glowFilter = '';
      if (pct >= 90) {
        ringColor = '#ef4444'; // 严重耗尽/用满 (>=90%)
        if (pct >= 95) glowFilter = 'filter: drop-shadow(0 0 2px rgba(239, 68, 68, 0.7));';
      } else if (pct >= 70) {
        ringColor = '#f59e0b'; // 适中偏高告警 (70%~89%)
      }
      const radius = 15.2;
      const circumference = +(2 * Math.PI * radius).toFixed(2); // 95.50
      // 0% 时不展示进度段（底环完整显露）；非 0% 时保证按比例并带圆润线帽
      const strokeOffset = pct === 0 ? circumference : +(circumference * (1 - pct / 100)).toFixed(2);

      const svgNS = 'http://www.w3.org/2000/svg';
      const ringSvg = document.createElementNS(svgNS, 'svg');
      ringSvg.setAttribute('class', 'acct-dock-ring');
      // 只裁掉外环外侧的空白: 视口取 (1,1)-(35,35), 外环 (直径 33) 与头像按 1:1 显示, 尺寸不变
      ringSvg.setAttribute('viewBox', '1 1 34 34');
      ringSvg.setAttribute('width', '34');
      ringSvg.setAttribute('height', '34');
      ringSvg.style.position = 'absolute';
      ringSvg.style.top = '0';
      ringSvg.style.left = '0';
      ringSvg.style.width = '34px';
      ringSvg.style.height = '34px';
      ringSvg.style.pointerEvents = 'none';
      const ringBg = document.createElementNS(svgNS, 'circle');
      ringBg.setAttribute('class', 'acct-dock-ring-bg');
      ringBg.setAttribute('cx', '18');
      ringBg.setAttribute('cy', '18');
      ringBg.setAttribute('r', String(radius));
      ringBg.setAttribute('stroke-width', '2.6');
      ringBg.setAttribute('fill', 'none');
      const ringProg = document.createElementNS(svgNS, 'circle');
      ringProg.setAttribute('class', 'acct-dock-ring-progress');
      ringProg.setAttribute('cx', '18');
      ringProg.setAttribute('cy', '18');
      ringProg.setAttribute('r', String(radius));
      ringProg.setAttribute('stroke-width', '2.6');
      ringProg.setAttribute('stroke', ringColor);
      ringProg.setAttribute('stroke-linecap', 'round');
      ringProg.setAttribute('stroke-dasharray', String(circumference));
      ringProg.setAttribute('stroke-dashoffset', String(strokeOffset));
      ringProg.setAttribute('fill', 'none');
      ringProg.setAttribute('transform', 'rotate(-90 18 18)');
      if (glowFilter) ringProg.setAttribute('style', glowFilter);
      ringSvg.append(ringBg, ringProg);
      item.appendChild(ringSvg);

      // 内层账号圆形头像 (25px 直径，居中陈列，与外圈 30.4px 环保留 1.4px 间隙，形成悬浮活动环)
      const avatar = document.createElement('div');
      avatar.className = 'acct-dock-avatar';
      avatar.style.width = '25px';
      avatar.style.height = '25px';
      avatar.style.borderRadius = '50%';
      renderProfileAvatar(avatar, p);
      item.appendChild(avatar);

      // 左右拖拽高亮指示线
      const indLeft = document.createElement('div');
      indLeft.className = 'acct-dock-drop-indicator left';
      item.appendChild(indLeft);

      const indRight = document.createElement('div');
      indRight.className = 'acct-dock-drop-indicator right';
      item.appendChild(indRight);

      item.dataset.profileId = p.id;
      const displayReset = p.tokenResetAt ? formatDateTime(p.tokenResetAt) : '';
      const countdown = p.tokenResetAt ? formatResetCountdown(p.tokenResetAt) : '';
      const titleCountdown = countdown ? ` (${countdown})` : '';
      item.title = `${p.name} · ${t.usageLabelLine(p.usageText || (pct + '%'), '')} · ${displayReset ? t.resetLabelLine(displayReset) : t.resetNotSynced}${titleCountdown}`;

      // Clique confiável para trocar de conta (não conflita com arraste de reordenação)
      item.onclick = () => {
        if (Date.now() - dragJustEndedAt < 250) return;
        if (p.id !== dockState.activeProfileId) {
          dockState.switchingTargetId = p.id;
          renderDock();
          const targetSwitchId = p.id;
          setTimeout(() => {
            if (dockState.switchingTargetId === targetSwitchId) {
              dockState.switchingTargetId = null;
              renderDock();
            }
          }, 5000);
          ipcRenderer.invoke('account:switch', { id: p.id }).then((res) => {
            if (res && res.activeProfileId && dockState.switchingTargetId === res.activeProfileId) {
              dockState.switchingTargetId = null;
              renderDock();
            }
          }).catch(() => {
            if (dockState.switchingTargetId === targetSwitchId) {
              dockState.switchingTargetId = null;
              renderDock();
            }
          });
        }
      };

      // Reordenação por ponteiro com limiar de 6px (suporta horizontal e vertical sem bloquear cliques)
      if (canDrag) {
        item.addEventListener('pointerdown', (e) => {
          if (e.button !== 0) return;
          const startX = e.clientX;
          const startY = e.clientY;
          let moved = false;
          let activeTargetId = null;
          let insertBefore = true;

          const onMove = (mv) => {
            const dx = mv.clientX - startX;
            const dy = mv.clientY - startY;
            if (!moved && Math.hypot(dx, dy) < 6) return;
            if (!moved) {
              moved = true;
              isDraggingAccount = true;
              draggedAccountId = p.id;
              item.classList.add('dragging');
              cancelAutoCollapse();
            }
            cleanupAllDropIndicators();
            activeTargetId = null;
            const isVert = dockState.position === 'left' || dockState.position === 'right';
            const candidates = Array.from(list.querySelectorAll('.acct-dock-item'));
            for (const cand of candidates) {
              const cid = cand.dataset.profileId;
              if (!cid || cid === draggedAccountId) continue;
              const cr = cand.getBoundingClientRect();
              if (mv.clientX >= cr.left - 4 && mv.clientX <= cr.right + 4 &&
                  mv.clientY >= cr.top - 4 && mv.clientY <= cr.bottom + 4) {
                activeTargetId = cid;
                insertBefore = isVert
                  ? (mv.clientY < cr.top + cr.height / 2)
                  : (mv.clientX < cr.left + cr.width / 2);
                cand.classList.add(insertBefore ? 'drop-target-before' : 'drop-target-after');
                break;
              }
            }
          };

          const onUp = () => {
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', onUp);
            window.removeEventListener('pointercancel', onUp);
            if (!moved) return;
            dragJustEndedAt = Date.now();
            isDraggingAccount = false;
            const srcId = draggedAccountId;
            draggedAccountId = null;
            item.classList.remove('dragging');
            cleanupAllDropIndicators();
            if (activeTargetId && srcId && activeTargetId !== srcId) {
              const currentProfiles = [...(dockState.profiles || [])];
              const srcIdx = currentProfiles.findIndex((x) => x.id === srcId);
              const tgtIdx = currentProfiles.findIndex((x) => x.id === activeTargetId);
              if (srcIdx !== -1 && tgtIdx !== -1 && srcIdx !== tgtIdx) {
                const [movedProf] = currentProfiles.splice(srcIdx, 1);
                let insertIdx = currentProfiles.findIndex((x) => x.id === activeTargetId);
                if (!insertBefore) insertIdx += 1;
                currentProfiles.splice(insertIdx, 0, movedProf);
                dockState.profiles = currentProfiles;
                renderDock();
                ipcRenderer.invoke('account:reorder', {
                  orderedIds: currentProfiles.map((x) => x.id),
                }).catch((err) => {
                  console.warn('[Account] Reorder sync error:', err);
                });
              }
            }
            if (!dockState.pinned) scheduleAutoCollapse(350);
          };

          window.addEventListener('pointermove', onMove);
          window.addEventListener('pointerup', onUp);
          window.addEventListener('pointercancel', onUp);
        });
      }

      // 右键管理
      item.oncontextmenu = (e) => openItemContextMenu(e, p);

      list.appendChild(item);
    });

    dockContainer.appendChild(list);

    // 账号列表横向位置保护：杜绝 scrollIntoView 导致整条 dock 偏移或左侧账号隐藏
    // 位置自检: 仅当停靠底部时检测是否贴底
    requestAnimationFrame(() => {
      try {
        if (dockState.position !== 'bottom') return;
        if (!dockContainer || !dockContainer.isConnected || dockContainer.classList.contains('collapsed')) return;
        const r = dockContainer.getBoundingClientRect();
        if (r.height > 0 && window.innerHeight - r.bottom > 60) {
          const cs = getComputedStyle(dockContainer);
          let cb = dockContainer.parentElement, chain = [];
          for (let el = dockContainer.parentElement; el; el = el.parentElement) {
            const st = getComputedStyle(el);
            if (st.transform !== 'none' || st.filter !== 'none' || st.backdropFilter !== 'none' || st.perspective !== 'none' || /paint|layout|strict|content/.test(st.contain || '')) {
              chain.push(`${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}.${String(el.className || '').slice(0, 60)}`);
            }
          }
          console.warn('[Dock] 账号栏位置异常', { top: cs.top, bottom: cs.bottom, transform: cs.transform, parent: cb && cb.tagName, rectBottom: r.bottom, viewport: window.innerHeight, containingBlockAncestors: chain });
        }
      } catch {}
    });

    // 换行后不再横向滚动 (2026-11-23): 列表最多两行, 再多时在列表内上下滚动
    requestAnimationFrame(() => {
      if (!list || !list.isConnected) return;
      list.scrollLeft = 0;
      const overflow = list.scrollHeight > list.clientHeight + 1;
      list.classList.toggle('has-more', overflow);
      if (overflow) {
        const activeEl = list.querySelector('.acct-dock-item.active');
        if (activeEl) {
          // 用屏幕坐标比较, 不受悬停缩放影响; 把当前账号所在的行滚进可见区
          const margin = 4;
          const lr = list.getBoundingClientRect();
          const ar = activeEl.getBoundingClientRect();
          if (ar.top < lr.top + margin) {
            list.scrollTop -= (lr.top + margin) - ar.top;
          } else if (ar.bottom > lr.bottom - margin) {
            list.scrollTop += ar.bottom - (lr.bottom - margin);
          }
        }
      } else {
        list.scrollTop = 0;
      }
      updateDockSpace();
    });

    // 右侧垂直分割线
    const dividerRight = document.createElement('div');
    dividerRight.className = 'acct-dock-divider';
    dockContainer.appendChild(dividerRight);

    // 右侧功能区 (添加账号、主题切换、控制中心)
    const rightSection = document.createElement('div');
    rightSection.className = 'acct-dock-section';

    // 新增账号按钮
    const addBtn = document.createElement('button');
    addBtn.className = 'acct-dock-add-btn';
    addBtn.type = 'button';
    addBtn.title = t.addAccountTooltip;
    addBtn.replaceChildren(createSvgElement('plus', 14));
    addBtn.onclick = () => {
      showPromptModal(t.addAccountPromptTitle, t.addAccountDefaultName(profilesToRender.length + 1), (name) => {
        ipcRenderer.invoke('account:add', { name }).catch(() => {});
      });
    };
    rightSection.appendChild(addBtn);

    // 主题切换快捷按钮 (Dark / Light)
    const themeBtn = document.createElement('button');
    themeBtn.id = 'acct-dock-theme-toggle';
    themeBtn.className = 'acct-dock-add-btn';
    themeBtn.type = 'button';
    themeBtn.replaceChildren(createSvgElement(currentTheme === 'light' ? 'sun' : 'moon', 14));
    themeBtn.title = currentTheme === 'light' ? t.themeLightTooltip : t.themeDarkTooltip;
    themeBtn.onclick = () => {
      const nextTheme = currentTheme === 'light' ? 'dark' : 'light';
      ipcRenderer.invoke('theme-set', nextTheme).catch(() => {});
    };
    rightSection.appendChild(themeBtn);

    // ⛶ Tela Cheia / Fullscreen 快捷按钮
    const fsBtn = document.createElement('button');
    fsBtn.id = 'acct-dock-fullscreen-btn';
    fsBtn.className = 'acct-dock-add-btn' + (isWindowFullscreen ? ' active' : '');
    fsBtn.type = 'button';
    fsBtn.replaceChildren(createSvgElement(isWindowFullscreen ? 'minimize' : 'maximize', 14));
    fsBtn.title = t.fullscreenTooltip;
    fsBtn.onclick = (e) => {
      e.stopPropagation();
      ipcRenderer.invoke('window:toggle-fullscreen').then((res) => {
        if (res && typeof res.fullScreen === 'boolean') {
          isWindowFullscreen = res.fullScreen;
          syncFullscreenButtonsUI();
        }
      }).catch(() => {});
    };
    rightSection.appendChild(fsBtn);

    // ⚙ 配置与自动化控制中心按钮 (Settings & Auto-Allow Center)
    const settingsBtn = document.createElement('button');
    settingsBtn.id = 'acct-dock-settings-btn';
    settingsBtn.className = 'acct-dock-add-btn';
    settingsBtn.type = 'button';
    settingsBtn.style.position = 'relative';
    settingsBtn.replaceChildren(createSvgElement('settings', 14));
    settingsBtn.title = t.settingsCenterTooltip;

    // 右下角微型自动化状态指示圆点
    const dot = document.createElement('span');
    dot.id = 'acct-dock-settings-dot';
    Object.assign(dot.style, {
      position: 'absolute',
      right: '1px',
      bottom: '1px',
      width: '7px',
      height: '7px',
      borderRadius: '50%',
      backgroundColor: '#10b981',
      border: '1.5px solid rgba(18, 18, 22, 0.9)',
      pointerEvents: 'none',
      transition: 'background-color 0.2s ease',
    });
    settingsBtn.appendChild(dot);

    settingsBtn.onclick = (e) => {
      e.stopPropagation();
      if (typeof window.__museToggleSettingsPopover === 'function') {
        window.__museToggleSettingsPopover();
      }
    };
    rightSection.appendChild(settingsBtn);

    dockContainer.appendChild(rightSection);
  }

  window.__museRenderDock = renderDock;

  // 全局点击关闭上下文菜单
  window.addEventListener('click', () => closeContextMenu());
  window.addEventListener('contextmenu', (e) => {
    if (activeContextMenu && !activeContextMenu.contains(e.target)) {
      closeContextMenu();
    }
  });

  // 监听主进程广播的账号变化
  ipcRenderer.on('account:changed', (e, newState) => {
    dockState.switchingTargetId = null;
    if (newState) {
      dockState.profiles = newState.profiles || [];
      dockState.activeProfileId = newState.activeProfileId || 'default';
      dockState.accountGroups = newState.accountGroups || ['默认群组'];
      dockState.feishu = newState.feishu || null;
      if (typeof newState.dockPinned === 'boolean') {
        dockState.pinned = newState.dockPinned;
        if (dockState.pinned) {
          dockState.collapsed = false;
        }
      }
      if (newState.dockPosition) {
        dockState.position = normalizeDockPosition(newState.dockPosition);
        try { localStorage.setItem('acct_dock_position', dockState.position); } catch {}
      }
      if (newState.dockFreePos !== undefined) {
        dockState.freePos = normalizeFreePos(newState.dockFreePos);
        try {
          if (dockState.freePos && dockState.position === 'free') {
            localStorage.setItem('acct_dock_free_pos', JSON.stringify(dockState.freePos));
          } else {
            localStorage.removeItem('acct_dock_free_pos');
          }
        } catch {}
      }
      applyDockPinnedOffset(dockState.pinned);
      renderDock();
      if (dockState.hubOpen) {
        renderAccountHub();
      }
    }
  });

  // 监听账号切换中状态（呈现平滑脉冲/旋转指示）
  ipcRenderer.on('account:switching', (e, payload) => {
    if (payload && payload.targetProfileId) {
      dockState.switchingTargetId = payload.targetProfileId;
      renderDock();
    }
  });

  ipcRenderer.on('account:open-hub', () => {
    openAccountHub();
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (activeContextMenu) closeContextMenu();
      else if (activeModal) closeModal();
      else if (dockState.hubOpen) closeAccountHub();
    }
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'g' || e.key === 'G')) {
      e.preventDefault();
      if (dockState.hubOpen) {
        closeAccountHub();
      } else {
        openAccountHub();
      }
    }
  });

  window.addEventListener('resize', () => {
    if (dockState.position === 'free' && dockContainer && dockContainer.isConnected) {
      applyFreeDockCoords(dockState.freePos);
    }
    updateDockSpace();
  });

  let dockStateLoaded = false;
  let dockSyncInFlight = false;
  function startDock() {
    if (!document.documentElement || !document.body) return;
    if (dockContainer && dockContainer.isConnected && dockStateLoaded) {
      return;
    }
    try {
      const saved = localStorage.getItem('acct_dock_pinned');
      if (saved !== null) {
        dockState.pinned = saved === '1';
        dockState.collapsed = !dockState.pinned;
      } else {
        dockState.pinned = true;
        dockState.collapsed = false;
      }
      const savedPos = localStorage.getItem('acct_dock_position');
      if (savedPos) dockState.position = normalizeDockPosition(savedPos);
      const rawFree = localStorage.getItem('acct_dock_free_pos');
      if (rawFree) dockState.freePos = normalizeFreePos(JSON.parse(rawFree));
    } catch {}
    injectDockStyles();
    if (!dockContainer || !dockContainer.isConnected || dockContainer.children.length === 0) {
      renderDock();
      applyDockPinnedOffset(dockState.pinned);
    }
    if (dockStateLoaded || dockSyncInFlight) return;
    dockSyncInFlight = true;
    ipcRenderer.invoke('account:get-state').then((res) => {
      dockSyncInFlight = false;
      dockStateLoaded = true;
      if (res) {
        dockState.profiles = res.profiles || [];
        dockState.activeProfileId = res.activeProfileId || 'default';
        dockState.accountGroups = res.accountGroups || ['默认群组'];
        dockState.feishu = res.feishu || null;
        if (typeof res.dockPinned === 'boolean') {
          dockState.pinned = res.dockPinned;
          if (dockState.pinned) {
            dockState.collapsed = false;
          }
        }
        if (res.dockPosition) {
          dockState.position = normalizeDockPosition(res.dockPosition);
        }
        if (res.dockFreePos !== undefined) {
          dockState.freePos = normalizeFreePos(res.dockFreePos);
        }
      }
      applyDockPinnedOffset(dockState.pinned);
      renderDock();
      if (dockState.hubOpen) {
        renderAccountHub();
      }
      scheduleAgentAvatarSync(600);
    }).catch(() => {
      dockSyncInFlight = false;
      applyDockPinnedOffset(dockState.pinned);
      renderDock();
    });
  }

  function renderProfileAvatar(el, profile) {
    el.replaceChildren();
    el.classList.remove('has-img');
    el.style.backgroundColor = (profile && profile.color) || '#3b82f6';
    const src = profile && profile.avatarDataUrl;
    if (src && /^(data:image\/|https?:\/\/)/i.test(src)) {
      const img = document.createElement('img');
      img.className = 'acct-dock-avatar-img';
      img.src = src;
      img.alt = (profile && profile.name) || 'Agent';
      img.draggable = false;
      img.onerror = () => {
        el.replaceChildren();
        el.classList.remove('has-img');
        el.style.backgroundColor = (profile && profile.color) || '#3b82f6';
        el.textContent = getInitials(profile && profile.name);
      };
      el.classList.add('has-img');
      el.appendChild(img);
    } else {
      el.textContent = getInitials(profile && profile.name);
    }
  }

  function imageToSquareDataUrl(img, size = 96) {
    try {
      const nw = img.naturalWidth || img.width;
      const nh = img.naturalHeight || img.height;
      if (!nw || !nh) return null;
      const side = Math.min(nw, nh);
      const sx = Math.max(0, (nw - side) / 2);
      const sy = Math.max(0, (nh - side) / 3);
      for (const dim of [size, 72]) {
        const canvas = document.createElement('canvas');
        canvas.width = dim;
        canvas.height = dim;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, sx, sy, side, side, 0, 0, dim, dim);
        for (const q of [0.88, 0.72, 0.55]) {
          const out = canvas.toDataURL('image/webp', q);
          if (out && out.length <= 240000) return out;
        }
      }
      return null;
    } catch {
      return null;
    }
  }

  function dataUrlToSquareWebp(rawDataUrl, size = 96) {
    return new Promise((resolve) => {
      const tmp = new Image();
      tmp.onload = () => resolve(imageToSquareDataUrl(tmp, size) || null);
      tmp.onerror = () => resolve(null);
      tmp.src = rawDataUrl;
    });
  }

  function pickCustomProfileAvatar(profile) {
    const t = getT();
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/png,image/jpeg,image/webp,image/gif';
    input.style.display = 'none';
    const cleanup = () => { if (input.parentNode) input.parentNode.removeChild(input); };
    input.addEventListener('cancel', cleanup);
    input.onchange = () => {
      const file = input.files && input.files[0];
      if (!file) { cleanup(); return; }
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const raw = String(reader.result || '');
          const compressed = await dataUrlToSquareWebp(raw, 96);
          const dataUrl = compressed || (raw.length <= 250000 ? raw : '');
          if (!dataUrl) {
            showToast(t.avatarErrorToast('Avatar too large'), 'error');
            return;
          }
          const res = await ipcRenderer.invoke('account:set-avatar', { id: profile.id, avatarDataUrl: dataUrl, manual: true });
          if (res && res.ok) {
            showToast(t.avatarUpdatedToast, 'success');
          } else {
            showToast(t.avatarErrorToast((res && res.error) || 'Failed'), 'error');
          }
        } catch (err) {
          showToast(t.avatarErrorToast(err.message), 'error');
        } finally {
          cleanup();
        }
      };
      reader.onerror = () => {
        showToast(t.avatarErrorToast('Read failed'), 'error');
        cleanup();
      };
      reader.readAsDataURL(file);
    };
    (document.body || document.documentElement).appendChild(input);
    input.click();
  }

  let _avatarSyncTimer = null;
  let _lastAutoAvatarSrc = '';
  let _avatarSyncInFlight = false;
  function scheduleAgentAvatarSync(delay = 1200) {
    clearTimeout(_avatarSyncTimer);
    _avatarSyncTimer = setTimeout(syncActiveAgentAvatar, delay);
  }

  function hasRoundedAncestor(el, width) {
    let cur = el;
    for (let depth = 0; depth < 3 && cur; depth++, cur = cur.parentElement) {
      const cs = window.getComputedStyle(cur);
      if (parseFloat(cs.borderTopLeftRadius) >= width * 0.35) return true;
      if (/rounded-full|avatar|circle/i.test(String(cur.className || ''))) return true;
    }
    return false;
  }

  function findAgentAvatarImg() {
    const imgs = Array.from(document.querySelectorAll('img'));
    let best = null;
    let bestScore = 0;
    for (const img of imgs) {
      if (!img.complete || !img.naturalWidth || !img.naturalHeight) continue;
      if (img.closest('#acct-dock, #acct-settings-pop, #acct-hub-overlay, .acct-context-menu, .acct-modal-overlay')) continue;
      const src = img.currentSrc || img.src || '';
      if (!src || src.startsWith('data:image/svg+xml') || /\.svg(\?|$)/i.test(src)) continue;
      const rect = img.getBoundingClientRect();
      if (rect.width < 26 || rect.height < 26 || rect.width > 360 || rect.height > 360) continue;
      const ratio = rect.width / rect.height;
      if (ratio < 0.75 || ratio > 1.33) continue;

      if (!hasRoundedAncestor(img, rect.width)) continue;
      let score = 45;

      const metaText = `${img.alt || ''} ${img.title || ''} ${img.className || ''} ${src}`.toLowerCase();
      if (/avatar|agent|bot|muse|assistant|profile|portrait|persona/.test(metaText)) score += 30;
      if (/scontent|fbcdn|cloudfront|googleusercontent|blob:|data:image\/(png|jpeg|webp)/.test(metaText)) score += 15;
      if (rect.width >= 48 && rect.width <= 180) score += 20;
      if (rect.top >= 0 && rect.top <= window.innerHeight) score += 10;

      if (score > bestScore) {
        bestScore = score;
        best = img;
      }
    }
    return bestScore >= 55 ? best : null;
  }

  async function resolveAvatarDataUrl(img, profileId, rawSrc) {
    const direct = imageToSquareDataUrl(img, 96);
    if (direct) return direct;
    if (rawSrc.startsWith('blob:')) {
      try {
        const blob = await fetch(rawSrc).then((r) => r.blob());
        const b64 = await new Promise((resolve) => {
          const fr = new FileReader();
          fr.onload = () => resolve(String(fr.result || ''));
          fr.onerror = () => resolve('');
          fr.readAsDataURL(blob);
        });
        if (b64) return (await dataUrlToSquareWebp(b64, 96)) || (b64.length <= 250000 ? b64 : '');
      } catch {}
    }
    if (/^https?:\/\//i.test(rawSrc)) {
      try {
        const res = await ipcRenderer.invoke('account:fetch-avatar-data-url', { id: profileId, url: rawSrc });
        if (res && res.ok && res.dataUrl) {
          return (await dataUrlToSquareWebp(res.dataUrl, 96)) || (res.dataUrl.length <= 250000 ? res.dataUrl : rawSrc);
        }
      } catch {}
      return rawSrc;
    }
    return '';
  }

  async function syncActiveAgentAvatar() {
    if (_avatarSyncInFlight) return;
    _avatarSyncInFlight = true;
    try {
      const activeId = dockState.activeProfileId;
      if (!activeId) return;
      const profile = (dockState.profiles || []).find((p) => p.id === activeId);
      if (!profile || (profile.avatarManual && profile.avatarDataUrl)) return;
      const img = findAgentAvatarImg();
      if (!img) return;
      const rawSrc = img.currentSrc || img.src || '';
      if (!rawSrc || rawSrc === _lastAutoAvatarSrc) return;
      const dataUrl = await resolveAvatarDataUrl(img, activeId, rawSrc);
      if (!dataUrl || dataUrl === profile.avatarDataUrl) return;
      _lastAutoAvatarSrc = rawSrc;
      await ipcRenderer.invoke('account:set-avatar', { id: activeId, avatarDataUrl: dataUrl, manual: false }).catch(() => {});
    } catch {
      // ignore non-critical avatar sync failures
    } finally {
      _avatarSyncInFlight = false;
    }
  }

  // 动态监听 DOM 变化以确保 SPA 路由切换时输入框避让生效
  try {
    const _dockDomObserver = new MutationObserver(() => {
      if (dockState.pinned) {
        updateComposerOffset(true);
      }
      scheduleAgentAvatarSync(1500);
    });
    if (document.body || document.documentElement) {
      _dockDomObserver.observe(document.body || document.documentElement, { childList: true, subtree: true });
    }
  } catch {}

  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', startDock);
  } else {
    startDock();
  }
  window.addEventListener('load', startDock);
  setTimeout(startDock, 500);
  setTimeout(startDock, 2000);
})();

// ---- Global External Link Handling (Open In Default Browser) ---------------
(function initExternalLinkCapture() {
  function extractTargetUrl(rawUrl) {
    if (!rawUrl || typeof rawUrl !== 'string') return null;
    try {
      let cleanUrl = rawUrl.trim().replace(/[，。；、？！）》」"',;!]+$/, '');
      const parsed = new URL(cleanUrl, window.location.href);
      const host = parsed.hostname.toLowerCase();
      // 与主进程一致: 解包已知跳转站与内部重定向包装的参数 (含 Meta AI / Facebook / Instagram / Google 等)
      const REDIRECTOR_HOSTS = new Set([
        'www.google.com', 'google.com', 'www.bing.com', 'bing.com',
        'duckduckgo.com', 'html.duckduckgo.com',
        'link.meta.com', 'l.facebook.com', 'lm.facebook.com',
        'l.instagram.com', 'l.messenger.com', 'www.facebook.com', 'facebook.com',
        'out.reddit.com', 'www.youtube.com',
        'muse.ai', 'meta.ai', 'meta.com',
        // Meta AI / Muse 聊天里的外链会先经过 l.meta.ai/?u=... 中转 (2026-11-22 修复白屏)
        'l.meta.ai', 'lm.meta.ai', 'l.muse.ai', 'lm.muse.ai', 'l.meta.com', 'lm.meta.com',
      ]);
      if (!REDIRECTOR_HOSTS.has(host) && !REDIRECTOR_HOSTS.has(host.replace(/^www\./, ''))) return null;
      const redirectKeys = ['u', 'url', 'target', 'dest', 'destination', 'link', 'href', 'q'];
      for (const key of redirectKeys) {
        const candidate = parsed.searchParams.get(key);
        if (candidate) {
          try {
            const candUrl = new URL(candidate);
            if (candUrl.protocol === 'http:' || candUrl.protocol === 'https:') {
              const candHost = candUrl.hostname.toLowerCase();
              const isInternal = candHost === 'muse.ai' || candHost.endsWith('.muse.ai') ||
                               candHost === 'meta.ai' || candHost.endsWith('.meta.ai');
              if (!isInternal) {
                return candidate;
              }
            }
          } catch {}
        }
      }
    } catch {}
    return null;
  }

  function isShareOrDocumentUrl(rawUrl) {
    if (!rawUrl || typeof rawUrl !== 'string') return false;
    try {
      const parsed = new URL(rawUrl, window.location.href);
      const pathname = parsed.pathname.toLowerCase();
      const search = parsed.search.toLowerCase();
      // [LINK-RULES:share] 与 src/link-rules.js 保持一致, 由 scripts/check-link-rules.js 校验
      // 按完整路径段匹配 (审查 M4): 此前 includes('/doc') 会把 /doctor、/docs 帮助中心等误判为分享链接
      const segs = pathname.split('/').filter(Boolean);
      const FIRST_SEGMENTS = ['share', 's', 'doc', 'd', 'file', 'files', 'f', 'p', 'v']; // 仅作为首段时才算
      const ANY_SEGMENTS = ['artifact', 'artifacts', 'attachment', 'attachments', 'download', 'export', 'preview'];
      if (segs.length && FIRST_SEGMENTS.includes(segs[0]) && segs.length > 1) return true;
      if (segs.length && segs[0] === 'share') return true;
      if (segs.some((s) => ANY_SEGMENTS.includes(s))) return true;
      // 只认明确的签名/临时资源参数; 去掉过宽的 token= / key=
      const params = parsed.searchParams;
      if (['share', 'expires', 'signature', 'sig'].some((k) => params.has(k))) return true;
      return false;
    } catch {
      return false;
    }
  }

  function isInternalUrl(rawUrl) {
    try {
      if (extractTargetUrl(rawUrl)) return false;
      if (isShareOrDocumentUrl(rawUrl)) return false;
      const parsed = new URL(rawUrl, window.location.href);
      const host = parsed.hostname.toLowerCase();
      if (host === 'muse.ai' || host.endsWith('.muse.ai')) return true;
      if (host === 'meta.ai' || host.endsWith('.meta.ai')) return true;
      if (host === 'meta.com' || host.endsWith('.meta.com')) return true;
      return false;
    } catch {
      return false;
    }
  }

  function isAuthOrConnectorUrl(rawUrl) {
    if (typeof rawUrl !== 'string') return false;
    const trimmed = rawUrl.trim();
    if (trimmed === '' || trimmed === 'about:blank' || trimmed.startsWith('about:')) return true;
    try {
      const parsed = new URL(trimmed, window.location.href);
      const host = parsed.hostname.toLowerCase();
      const pathname = parsed.pathname.toLowerCase();
      const search = parsed.search.toLowerCase();

      // 0. Meta / Muse 跨域 SSO 与 AYMH ("Accounts You Might Have") 握手链
      if (pathname.includes('/aymh') || (search.includes('origin=') && host.endsWith('muse.ai'))) {
        return true;
      }

      // 1. 专属纯身份认证域名
      const dedicatedAuthHosts = [
        'accounts.google.com',
        'appleid.apple.com',
        'auth.meta.com',
        'account.meta.com',
        'family.meta.com',
        'work.meta.com',
        'login.microsoftonline.com',
        'login.live.com',
        'accounts.spotify.com',
      ];
      if (dedicatedAuthHosts.some((h) => host === h || host.endsWith('.' + h))) {
        return true;
      }

      // 2. Meta 家族 (Facebook / Instagram / Messenger) 的认证、授权与 SSO 路径
      const metaFamilyHosts = ['facebook.com', 'fb.com', 'instagram.com', 'messenger.com'];
      if (metaFamilyHosts.some((h) => host === h || host.endsWith('.' + h))) {
        if (
          pathname.includes('/aymh') ||
          pathname.includes('/login') ||
          pathname.includes('/signin') ||
          pathname.includes('/oauth') ||
          pathname.includes('/dialog') ||
          pathname.includes('/checkpoint') ||
          pathname.includes('/recover') ||
          search.includes('client_id=') ||
          search.includes('redirect_uri=')
        ) {
          return true;
        }
      }

      // 3. 内部站点的连接器中转授权与登录路由
      const isInternal = host === 'muse.ai' || host.endsWith('.muse.ai') ||
                         host === 'meta.ai' || host.endsWith('.meta.ai') ||
                         host === 'meta.com' || host.endsWith('.meta.com');
      if (isInternal) {
        if (
          pathname.includes('/connector') ||
          pathname.includes('/auth') ||
          pathname.includes('/oauth') ||
          pathname.includes('/login') ||
          pathname.includes('/signin') ||
          search.includes('connector') ||
          search.includes('error=') ||
          search.includes('code=') ||
          search.includes('state=') ||
          search.includes('token=')
        ) {
          return true;
        }
      }

      // 4. 通用 OAuth 特征参数
      if (
        (search.includes('client_id=') || search.includes('response_type=')) &&
        (search.includes('redirect_uri=') || pathname.includes('oauth') || pathname.includes('auth'))
      ) {
        return true;
      }

      // 5. 第三方常用开放平台的特定登录/授权路径（普通仓库、主页、文档绝不属于 Auth）
      // [LINK-RULES:oauth-hosts] 与 src/link-rules.js 保持一致
      const thirdPartyOAuthHosts = [
        'github.com',
        'spotify.com',
        'dropbox.com',
        'zoom.us',
        'canva.com',
        'onepeloton.com',
        'peloton.com',
        'slack.com',
        'notion.so',
        'live.com',
        'linkedin.com',
        'twitter.com',
        'x.com',
        'plaid.com',
        'functionhealth.com',
        'healthex.com',
      ];
      if (thirdPartyOAuthHosts.some((h) => host === h || host.endsWith('.' + h))) {
        if (
          pathname.includes('/oauth') ||
          pathname.startsWith('/login') ||
          pathname.startsWith('/signin') ||
          pathname.includes('/authorize') ||
          search.includes('client_id=') ||
          search.includes('redirect_uri=')
        ) {
          return true;
        }
      }

      return false;
    } catch {
      return false;
    }
  }

  // 使用捕获阶段 (capture: true)，仅拦截用户对真正超链接元素 (a 标签 / role="link" / data-href) 的显式点击
  document.addEventListener(
    'click',
    (e) => {
      try {
        // 仅处理常规鼠标左键单点，带修饰键（Ctrl/Alt/Shift）或用户正在选中文本时绝不拦截
        if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
        if (window.getSelection && window.getSelection().toString().trim().length > 0) return;

        // 严禁在输入框、文本编辑区、应用自身注入组件或左侧导航/侧边栏中触发外链跳转
        if (e.target && e.target.closest) {
          if (e.target.closest('#acct-dock, #muse-export-btn, [id^="acct-"], input, textarea, select, [contenteditable="true"]')) {
            return;
          }
        }
        // 导航栏、侧边栏、快捷栏等应用框架区域: 其中的站内链接交给网站自己处理 (见下方 isInternalUrl 分支)。
        // 2026-11-22 修复: 此前这里直接 return, 连站外链接也不拦, 结果点击后页面开始整体跳转,
        // 再由主进程 will-navigate 中途取消, 网站已开始卸载页面, 窗口只剩空白。站外链接现在一律在点击时拦下。
        const inAppChrome = !!(e.target && e.target.closest &&
          e.target.closest('nav, aside, [role="navigation"], [class*="sidebar"], [class*="rail"], [class*="navbar"], [class*="nav-"], [id*="sidebar"], [id*="nav"]'));

        // 核心守卫：必须确切命中 a 标签、带 data-href/data-url/data-link 的元素或 role="link"
        const anchor = e.target && e.target.closest
          ? (e.target.closest('a') || e.target.closest('[data-href], [data-url], [data-link], [data-target], [data-share-url], [role="link"]'))
          : null;

        // 如果用户点击的不是超链接元素（如普通文本、气泡背景、邮箱、Key 等普通文字），坚决不拦截！
        if (!anchor) return;

        // 多属性候选提取：支持 href、data-href、data-url、data-link、data-target 等
        let rawHref = null;
        const candidateAttrs = ['href', 'data-href', 'data-url', 'data-link', 'data-target', 'data-share-url', 'data-download-url', 'data-raw-url', 'data-to'];
        for (const attr of candidateAttrs) {
          const val = anchor.getAttribute && anchor.getAttribute(attr);
          if (val && val !== '#' && !val.startsWith('#') && !val.startsWith('javascript:')) {
            rawHref = val;
            break;
          }
        }
        if (!rawHref && anchor.href && typeof anchor.href === 'string' && !anchor.href.startsWith('#') && !anchor.href.startsWith('javascript:') && !anchor.href.endsWith('#')) {
          rawHref = anchor.href;
        }
        if (!rawHref && anchor.getAttribute) {
          const titleVal = anchor.getAttribute('title');
          if (titleVal && /^https?:\/\//i.test(titleVal.trim())) {
            rawHref = titleVal.trim();
          }
        }

        // 若 href 为 "#"、"javascript:..." 或为空（常见于 React/Slate 等前端组件）：
        // 若该 anchor 自身纯文本内容包含 URL，亦可作为回退提取
        if (!rawHref) {
          const anchorText = (anchor.innerText || anchor.textContent || '').trim();
          const match = anchorText.match(/https?:\/\/[^\s，。；、？！）》」"'\`<>]+/i);
          if (match) {
            rawHref = match[0];
          }
        }

        if (!rawHref) return;

        let fullHref = rawHref.trim().replace(/[，。；、？！）》」"',;!]+$/, '');
        try {
          fullHref = new URL(fullHref, window.location.href).href;
        } catch {
          return;
        }

        if (!fullHref.startsWith('http://') && !fullHref.startsWith('https://') && !fullHref.startsWith('mailto:')) {
          return;
        }

        // 关键防御：如果是身份验证或连接器相关 URL，交由主进程 setWindowOpenHandler 弹窗处理
        if (isAuthOrConnectorUrl(fullHref)) {
          return;
        }

        // 关键防御：内部主站点链接（如 muse.ai / meta.ai）：
        // 仅当明确属于分享/文档/产物临时资源（isShareOrDocumentUrl）时才调起外部浏览器；
        // 其余所有常规内部路由（如 /chat, /c/..., /, /settings 等），绝对交由主窗口内部处理，杜绝弹出外部标签页！
        if (isInternalUrl(fullHref)) {
          if (inAppChrome || !isShareOrDocumentUrl(fullHref)) {
            return;
          }
        }

        // 外部链接、分享/文档链接或聊天内点击的链接：调用系统默认外部浏览器打开，阻止应用内无响应或误拦截
        const externalTarget = extractTargetUrl(fullHref);
        const finalUrl = (externalTarget || fullHref).trim().replace(/[，。；、？！）》」"',;!]+$/, '');

        console.log('[ExternalLink Preload] Opening external URL in default browser:', finalUrl);
        e.preventDefault();
        e.stopPropagation();
        ipcRenderer.send('open-external-url', finalUrl);
      } catch (err) {
        console.warn('[Preload] External link intercept error:', err);
      }
    },
    true
  );

  // ---- In-App Download Toast Component (Scheme A) ------------------------
  function formatBytes(bytes) {
    if (!bytes || typeof bytes !== 'number' || bytes <= 0) return '';
    const units = ['B', 'KB', 'MB', 'GB'];
    let i = 0;
    let size = bytes;
    while (size >= 1024 && i < units.length - 1) {
      size /= 1024;
      i++;
    }
    return `${size.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
  }

  function showDownloadToast(data) {
    try {
      const { state, fileName, savePath, fileSize } = data || {};
      const isSuccess = state === 'completed';
      const t = getT();

      let container = document.getElementById('acct-download-toast-container');
      if (!container) {
        container = document.createElement('div');
        container.id = 'acct-download-toast-container';
        container.style.cssText = `
          position: fixed;
          right: 24px;
          bottom: 24px;
          z-index: 2147483647;
          display: flex;
          flex-direction: column-reverse;
          gap: 10px;
          pointer-events: none;
          max-width: 380px;
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        `;
        (document.body || document.documentElement).appendChild(container);
      }

      const isLight = currentTheme === 'light';
      const toast = document.createElement('div');
      toast.className = `acct-download-toast ${isLight ? 'light-mode' : 'dark-mode'}`;
      toast.style.cssText = `
        pointer-events: auto;
        min-width: 300px;
        max-width: 360px;
        padding: 12px 14px;
        border-radius: 12px;
        background: ${isLight ? 'rgba(255, 255, 255, 0.94)' : 'rgba(24, 28, 38, 0.94)'};
        color: ${isLight ? '#1e293b' : '#f1f5f9'};
        border: 1px solid ${isLight ? 'rgba(0, 0, 0, 0.1)' : 'rgba(255, 255, 255, 0.12)'};
        box-shadow: 0 12px 32px rgba(0, 0, 0, ${isLight ? '0.15' : '0.45'});
        backdrop-filter: blur(16px);
        -webkit-backdrop-filter: blur(16px);
        display: flex;
        flex-direction: column;
        gap: 8px;
        transform: translateY(20px) scale(0.96);
        opacity: 0;
        transition: transform 0.28s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.28s cubic-bezier(0.16, 1, 0.3, 1);
      `;

      const formattedSize = formatBytes(fileSize);

      const badgeCircle = domEl('span');
      badgeCircle.style.cssText = `display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:50%;background:${isSuccess ? 'rgba(16,185,129,0.16)' : 'rgba(239,68,68,0.16)'};`;
      badgeCircle.appendChild(createSvgElement(isSuccess ? 'check' : 'alert', 13));

      let sizeSpan = null;
      if (formattedSize) {
        sizeSpan = domEl('span', { text: `(${formattedSize})` });
        sizeSpan.style.cssText = 'font-size:11px;opacity:0.65;font-weight:400;margin-left:6px;';
      }

      const headerTitle = domEl('div', {},
        badgeCircle,
        domEl('span', { text: isSuccess ? t.downloadCompleteTitle : t.downloadFailedTitle }),
        sizeSpan
      );
      headerTitle.style.cssText = `display:flex;align-items:center;gap:8px;font-size:13px;font-weight:600;color:${isSuccess ? '#10b981' : '#ef4444'};`;

      const closeBtn = domEl('button', { className: 'acct-toast-close', title: t.closeToast, type: 'button' }, createSvgElement('close', 14));
      closeBtn.style.cssText = 'background:none;border:none;cursor:pointer;color:inherit;opacity:0.65;padding:3px;border-radius:6px;line-height:1;display:inline-flex;align-items:center;justify-content:center;';

      const header = domEl('div', {}, headerTitle, closeBtn);
      header.style.cssText = 'display: flex; align-items: center; justify-content: space-between; gap: 8px;';

      const body = document.createElement('div');
      body.style.cssText = `
        font-size: 12.5px;
        color: ${isLight ? '#334155' : '#cbd5e1'};
        word-break: break-all;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        font-weight: 500;
      `;
      body.title = fileName || '';
      body.textContent = fileName || '';

      const actions = document.createElement('div');
      actions.style.cssText = 'display: flex; gap: 8px; margin-top: 4px;';

      if (isSuccess && savePath) {
        const btnFolder = document.createElement('button');
        setNodeContent(btnFolder, 'folder', 13, t.openFolder);
        btnFolder.style.cssText = `
          flex: 1;
          padding: 6px 10px;
          font-size: 11.5px;
          font-weight: 600;
          border-radius: 7px;
          border: none;
          cursor: pointer;
          background: #3b82f6;
          color: #ffffff;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          transition: background-color 0.15s ease;
        `;
        btnFolder.onmouseenter = () => { btnFolder.style.background = '#2563eb'; };
        btnFolder.onmouseleave = () => { btnFolder.style.background = '#3b82f6'; };
        btnFolder.onclick = () => {
          ipcRenderer.invoke('download:open-folder', savePath);
          removeToast();
        };
        actions.appendChild(btnFolder);

        const btnFile = document.createElement('button');
        setNodeContent(btnFile, 'external', 13, t.openFile);
        btnFile.style.cssText = `
          padding: 6px 10px;
          font-size: 11.5px;
          font-weight: 600;
          border-radius: 7px;
          border: 1px solid ${isLight ? 'rgba(0,0,0,0.15)' : 'rgba(255,255,255,0.2)'};
          cursor: pointer;
          background: ${isLight ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.08)'};
          color: inherit;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 5px;
          transition: background-color 0.15s ease;
        `;
        btnFile.onmouseenter = () => { btnFile.style.background = isLight ? 'rgba(0,0,0,0.1)' : 'rgba(255,255,255,0.15)'; };
        btnFile.onmouseleave = () => { btnFile.style.background = isLight ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.08)'; };
        btnFile.onclick = () => {
          ipcRenderer.invoke('download:open-file', savePath);
          removeToast();
        };
        actions.appendChild(btnFile);
      }

      toast.appendChild(header);
      toast.appendChild(body);
      if (isSuccess && savePath) toast.appendChild(actions);

      container.appendChild(toast);

      requestAnimationFrame(() => {
        toast.style.transform = 'translateY(0) scale(1)';
        toast.style.opacity = '1';
      });

      let dismissTimer = null;
      function startDismiss() {
        dismissTimer = setTimeout(removeToast, 6000);
      }
      function stopDismiss() {
        if (dismissTimer) clearTimeout(dismissTimer);
      }

      function removeToast() {
        stopDismiss();
        toast.style.transform = 'translateY(16px) scale(0.96)';
        toast.style.opacity = '0';
        setTimeout(() => {
          if (toast.parentNode) toast.parentNode.removeChild(toast);
        }, 280);
      }

      toast.onmouseenter = stopDismiss;
      toast.onmouseleave = startDismiss;
      startDismiss();

      closeBtn.onclick = (e) => {
        e.stopPropagation();
        removeToast();
      };
    } catch (e) {
      console.warn('[Preload] showDownloadToast error:', e);
    }
  }

  ipcRenderer.on('download:completed', (e, data) => {
    showDownloadToast(data);
  });
})();

// ---- Local Agent Bridge (Assisted & Autonomous System Execution) -----------
(function initLocalAgentBridge() {
  if (window.top !== window) return;
  if (window.__museLocalAgentInjected) return;
  window.__museLocalAgentInjected = true;

  const SUPPORTED_TOOLS = new Set([
    'run_powershell',
    'run_cmd',
    'run_python',
    'run_command',
    'shell',
    'read_file',
    'write_file',
    'list_dir',
    'open_app',
  ]);

  const AGENT_PROTOCOL_PROMPT = [
    'Vou trabalhar com você no modo passo a passo no meu Windows (eu mesmo reviso e rodo os comandos aqui no meu PC).',
    'Sempre que eu pedir uma tarefa local, entregue apenas UM bloco de código curto e pronto para rodar em ```powershell (ou ```python / ```cmd) por vez, sem placeholders, e aguarde eu te mandar a saída do comando antes de sugerir o próximo passo.',
    'Pode confirmar?',
  ].join('\n');

  const blockStateMap = new WeakMap();
  const autoExecutedHashes = new Set();
  let autoLoopSteps = 0;
  let autoLoopStopped = false;
  let scanTimer = null;
  let loopBarEl = null;

  function injectAgentStyles() {
    if (document.getElementById('muse-local-agent-styles')) return;
    const style = document.createElement('style');
    style.id = 'muse-local-agent-styles';
    style.textContent = `
      .muse-agent-card {
        margin: 8px 0 10px !important;
        padding: 8px 10px !important;
        border-radius: 10px !important;
        background: rgba(255, 255, 255, 0.04);
        border: 1px solid rgba(255, 255, 255, 0.1);
        color: #e2e8f0;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        font-size: 12px;
        display: flex !important;
        flex-direction: column !important;
        gap: 7px !important;
        box-sizing: border-box !important;
        width: 100% !important;
        max-width: 100% !important;
        overflow: hidden !important;
      }
      .muse-agent-card *, .muse-agent-card *::before, .muse-agent-card *::after {
        box-sizing: border-box !important;
      }
      [data-ui-theme="light"] .muse-agent-card {
        background: #f8fafc;
        color: #334155;
        border-color: rgba(15, 23, 42, 0.09);
      }
      .muse-agent-card-head {
        display: flex !important;
        align-items: center !important;
        justify-content: space-between !important;
        gap: 8px !important;
        width: 100% !important;
        min-width: 0 !important;
      }
      .muse-agent-card-meta {
        display: flex !important;
        align-items: center !important;
        gap: 6px !important;
        min-width: 0 !important;
        flex: 1 1 auto !important;
        overflow: hidden !important;
      }
      .muse-agent-tool-pill {
        padding: 2px 7px !important;
        border-radius: 6px !important;
        background: rgba(255, 255, 255, 0.08);
        color: #94a3b8;
        font-size: 10.5px !important;
        font-weight: 600 !important;
        line-height: 1.3 !important;
        font-family: Consolas, monospace;
        flex-shrink: 0 !important;
        white-space: nowrap !important;
      }
      [data-ui-theme="light"] .muse-agent-tool-pill {
        background: rgba(15, 23, 42, 0.06);
        color: #475569;
      }
      .muse-agent-summary {
        font-family: Consolas, monospace;
        font-size: 11px !important;
        line-height: 1.3 !important;
        opacity: 0.72;
        overflow: hidden !important;
        text-overflow: ellipsis !important;
        white-space: nowrap !important;
        min-width: 0 !important;
        flex: 1 1 auto !important;
      }
      .muse-agent-actions {
        display: flex !important;
        align-items: center !important;
        flex-wrap: wrap !important;
        gap: 6px !important;
        width: 100% !important;
      }
      .muse-agent-btn {
        position: static !important;
        display: inline-flex !important;
        align-items: center !important;
        justify-content: center !important;
        gap: 5px !important;
        padding: 5px 10px !important;
        margin: 0 !important;
        border-radius: 7px !important;
        border: 1px solid rgba(255, 255, 255, 0.14) !important;
        background: transparent;
        color: #e2e8f0;
        font-size: 11.5px !important;
        font-weight: 600 !important;
        line-height: 1.25 !important;
        white-space: nowrap !important;
        cursor: pointer;
        flex-shrink: 0 !important;
        transition: background-color 0.15s ease, border-color 0.15s ease, opacity 0.15s ease;
      }
      .muse-agent-btn:hover:not(:disabled) {
        background: rgba(255, 255, 255, 0.09);
      }
      .muse-agent-btn:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }
      .muse-agent-btn.primary {
        background: #f8fafc;
        border-color: #f8fafc;
        color: #0f172a;
      }
      .muse-agent-btn.primary:hover:not(:disabled) {
        background: #e2e8f0;
      }
      [data-ui-theme="light"] .muse-agent-btn {
        background: #ffffff;
        color: #334155;
        border-color: rgba(15, 23, 42, 0.12);
      }
      [data-ui-theme="light"] .muse-agent-btn:hover:not(:disabled) {
        background: #f1f5f9;
        color: #0f172a;
      }
      [data-ui-theme="light"] .muse-agent-btn.primary {
        background: #111827;
        border-color: #111827;
        color: #ffffff;
      }
      [data-ui-theme="light"] .muse-agent-btn.primary:hover:not(:disabled) {
        background: #1f2937;
      }
      .muse-agent-status {
        font-size: 10.5px;
        font-weight: 600;
      }
      .muse-agent-status.ok { color: #16a34a; }
      .muse-agent-status.err { color: #dc2626; }
      .muse-agent-output {
        margin: 0;
        padding: 7px 9px;
        border-radius: 7px;
        background: rgba(0, 0, 0, 0.32);
        border: 1px solid rgba(255, 255, 255, 0.07);
        color: #cbd5e1;
        font-family: Consolas, monospace;
        font-size: 11px;
        line-height: 1.45;
        max-height: 165px;
        overflow: auto;
        white-space: pre-wrap;
        word-break: break-word;
      }
      [data-ui-theme="light"] .muse-agent-output {
        background: #f1f5f9;
        border-color: rgba(15, 23, 42, 0.08);
        color: #1e293b;
      }
      #muse-agent-loop-bar {
        position: fixed;
        top: 12px;
        right: 14px;
        z-index: 2147483645;
        display: none;
        align-items: center;
        gap: 8px;
        padding: 5px 10px;
        border-radius: 999px;
        background: rgba(20, 20, 24, 0.9);
        backdrop-filter: blur(14px);
        -webkit-backdrop-filter: blur(14px);
        border: 1px solid rgba(255, 255, 255, 0.12);
        color: #f8fafc;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        font-size: 11.5px;
        font-weight: 600;
        box-shadow: 0 4px 16px rgba(0, 0, 0, 0.28);
      }
      [data-ui-theme="light"] #muse-agent-loop-bar {
        background: rgba(255, 255, 255, 0.94);
        border-color: rgba(15, 23, 42, 0.1);
        color: #0f172a;
        box-shadow: 0 4px 14px rgba(15, 23, 42, 0.1);
      }
      .muse-agent-stop-btn {
        padding: 3px 9px;
        border-radius: 999px;
        border: none;
        background: #ef4444;
        color: #ffffff;
        font-size: 10.5px;
        font-weight: 600;
        cursor: pointer;
      }
      .muse-agent-stop-btn:hover {
        background: #dc2626;
      }
    `;
    (document.head || document.documentElement).appendChild(style);
  }

  function ensureLoopBar() {
    if (loopBarEl && loopBarEl.isConnected) return loopBarEl;
    const parent = document.body || document.documentElement;
    if (!parent) return null;
    const t = getT();
    loopBarEl = domEl('div', { id: 'muse-agent-loop-bar' },
      createSvgElement('zap', 13),
      domEl('span', { id: 'muse-agent-loop-label', text: t.localAgentLoopBadge(autoLoopSteps, localAgentState.maxAutoSteps) }),
      domEl('button', { type: 'button', className: 'muse-agent-stop-btn', id: 'muse-agent-stop-btn', text: t.localAgentStopLoop })
    );
    loopBarEl.querySelector('#muse-agent-stop-btn').onclick = () => {
      autoLoopStopped = true;
      updateLoopBar(false);
      ipcRenderer.invoke('local-agent:set-config', { autoExecute: false }).catch(() => {});
      showMuseToast(getT().localAgentLoopStopped, { id: 'acct-toast', icon: 'alert' });
    };
    parent.appendChild(loopBarEl);
    return loopBarEl;
  }

  function updateLoopBar(visible) {
    const bar = ensureLoopBar();
    if (!bar) return;
    const t = getT();
    const lbl = bar.querySelector('#muse-agent-loop-label');
    if (lbl) lbl.textContent = t.localAgentLoopBadge(autoLoopSteps, localAgentState.maxAutoSteps);
    bar.style.display = visible ? 'inline-flex' : 'none';
  }

  function findChatInput() {
    const selectors = [
      'textarea:not([readonly]):not([disabled])',
      'div[role="textbox"][contenteditable="true"]',
      '[contenteditable="true"]',
    ];
    for (const sel of selectors) {
      const list = Array.from(document.querySelectorAll(sel));
      const match = list.find((el) => {
        if (el.closest('#acct-dock, #acct-settings-pop, #acct-hub-overlay, .acct-modal-overlay')) return false;
        const r = el.getBoundingClientRect();
        return r.width > 80 && r.height > 18;
      });
      if (match) return match;
    }
    return null;
  }

  function setChatInputValue(inputEl, text) {
    if (!inputEl) return false;
    try {
      inputEl.focus();
      if (inputEl.tagName === 'TEXTAREA' || inputEl.tagName === 'INPUT') {
        const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value')?.set;
        if (setter) setter.call(inputEl, text);
        else inputEl.value = text;
        inputEl.dispatchEvent(new Event('input', { bubbles: true }));
        inputEl.dispatchEvent(new Event('change', { bubbles: true }));
        return true;
      }
      if (inputEl.isContentEditable) {
        inputEl.textContent = text;
        inputEl.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: text }));
        return true;
      }
    } catch {}
    return false;
  }

  function submitChatInput(inputEl) {
    if (!inputEl) return false;
    const form = inputEl.closest('form');
    const sendBtn = (form && form.querySelector('button[type="submit"]:not([disabled])')) ||
      Array.from(document.querySelectorAll('button:not([disabled])')).find((b) => {
        if (b.closest('#acct-dock, #acct-settings-pop, #acct-hub-overlay, .muse-agent-card')) return false;
        const lbl = `${b.getAttribute('aria-label') || ''} ${b.title || ''} ${b.textContent || ''}`.toLowerCase();
        return /\b(send|enviar|submit)\b|发送/.test(lbl);
      });
    if (sendBtn) {
      sendBtn.click();
      return true;
    }
    inputEl.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true }));
    return true;
  }

  function sendMessageToChat(text, autoSubmit = true) {
    const input = findChatInput();
    if (!input) return false;
    const setOk = setChatInputValue(input, text);
    if (!setOk) return false;
    if (autoSubmit) {
      setTimeout(() => submitChatInput(input), 120);
    }
    return true;
  }

  function injectLocalAgentPrompt() {
    const t = getT();
    try { navigator.clipboard?.writeText(AGENT_PROTOCOL_PROMPT).catch(() => {}); } catch {}
    const input = findChatInput();
    if (input && setChatInputValue(input, AGENT_PROTOCOL_PROMPT)) {
      showMuseToast(t.localAgentPromptInjected, { id: 'acct-toast', icon: 'zap' });
    } else {
      showMuseToast(t.localAgentPromptCopied, { id: 'acct-toast', icon: 'copy' });
    }
  }
  injectLocalAgentPromptFn = injectLocalAgentPrompt;

  function detectCodeBlockMeta(blockEl, codeEl) {
    const langRe = /\b(muse-agent|powershell|pwsh|ps1|cmd|bat|batch|python|py|json)\b/i;
    const clsRe = /(?:language-|lang-)(muse-agent|powershell|pwsh|ps1|cmd|bat|batch|python|py|json)\b/i;

    const directStr = [
      blockEl.className || '',
      codeEl.className || '',
      blockEl.getAttribute?.('data-language') || '',
      blockEl.getAttribute?.('data-lang') || '',
      codeEl.getAttribute?.('data-language') || '',
      codeEl.getAttribute?.('data-lang') || '',
    ].join(' ');
    const dm = directStr.match(clsRe);
    let foundLang = dm ? dm[1].toLowerCase() : '';
    let anchorEl = blockEl;

    // Walk up up to 4 levels to find React/Markdown code-card headers (e.g. "powershell" + copy/download icons)
    let curr = blockEl;
    for (let depth = 0; depth < 4 && curr && curr !== document.body && curr !== document.documentElement; depth++) {
      const parent = curr.parentElement;
      if (!parent || parent === document.body) break;
      const candidates = [];
      if (curr.previousElementSibling) candidates.push(curr.previousElementSibling);
      if (parent.firstElementChild && parent.firstElementChild !== curr) candidates.push(parent.firstElementChild);

      for (const h of candidates) {
        if (!h || h.contains(blockEl)) continue;
        const txt = (h.textContent || '').trim();
        if (txt && txt.length <= 60) {
          const hm = txt.match(langRe);
          if (hm) {
            if (!foundLang) foundLang = hm[1].toLowerCase();
            anchorEl = parent;
            return { lang: foundLang, anchorEl };
          }
        }
      }
      curr = parent;
    }

    return { lang: foundLang, anchorEl };
  }

  function parseAgentBlock(preEl) {
    if (!preEl || preEl.closest('.muse-agent-card, #acct-settings-pop, #acct-dock, #acct-hub-overlay')) return null;
    const codeEl = preEl.querySelector('code') || preEl;
    const raw = (codeEl.textContent || '').trim();
    if (!raw || raw.length > 25000) return null;
    if (raw.includes('[MUSE-AGENT-PROTOCOL]') || raw.includes('<comando>')) return null;
    const msgBox = preEl.closest('[data-message-author-role], article, [role="listitem"]') || preEl.parentElement;
    if (msgBox && (msgBox.textContent || '').includes('[MUSE-AGENT-RESULT]')) return null;

    const { lang, anchorEl } = detectCodeBlockMeta(preEl, codeEl);
    const cleaned = raw.replace(/^muse-agent\s*\n/i, '').trim();

    // 1. Structured JSON tool block (```muse-agent or ```json with valid "tool")
    if (cleaned.startsWith('{') && cleaned.endsWith('}')) {
      try {
        const parsed = JSON.parse(cleaned);
        if (parsed && typeof parsed === 'object' && parsed.tool) {
          const tool = String(parsed.tool).trim().toLowerCase();
          if (SUPPORTED_TOOLS.has(tool)) {
            return { action: parsed, tool, rawJson: cleaned, anchorEl };
          }
        }
      } catch {}
    }

    // 2. Native runnable script blocks that Muse outputs naturally (powershell / cmd / python)
    if (lang === 'powershell' || lang === 'pwsh' || lang === 'ps1') {
      return { action: { tool: 'run_powershell', command: raw }, tool: 'run_powershell', rawJson: `ps:${raw}`, anchorEl };
    }
    if (lang === 'cmd' || lang === 'bat' || lang === 'batch') {
      return { action: { tool: 'run_cmd', command: raw }, tool: 'run_cmd', rawJson: `cmd:${raw}`, anchorEl };
    }
    if (lang === 'python' || lang === 'py') {
      return { action: { tool: 'run_python', command: raw }, tool: 'run_python', rawJson: `py:${raw}`, anchorEl };
    }

    // 3. Fallback heuristic for unlabeled PowerShell cmdlet blocks
    if (!lang && /\b(?:Get|Set|New|Remove|Test|Invoke|Write|Select|Where|ForEach|Start|Stop|Resolve|Copy|Move|Format|Measure|Sort)-[A-Z][a-zA-Z]+\b/.test(raw)) {
      return { action: { tool: 'run_powershell', command: raw }, tool: 'run_powershell', rawJson: `ps:${raw}`, anchorEl };
    }
    return null;
  }

  function formatActionSummary(action, tool) {
    if (tool === 'run_powershell' || tool === 'run_cmd' || tool === 'run_python' || tool === 'run_command' || tool === 'shell') {
      return String(action.command || action.cmd || action.code || '').replace(/\s+/g, ' ').slice(0, 120);
    }
    if (tool === 'read_file' || tool === 'write_file' || tool === 'list_dir') {
      return String(action.path || '.').slice(0, 120);
    }
    if (tool === 'open_app') {
      return String(action.target || action.path || '').slice(0, 120);
    }
    return tool;
  }

  function formatResultForChat(tool, res) {
    const payload = {
      tool,
      ok: !!res.ok,
      exitCode: res.exitCode,
      error: res.error,
      stdout: res.stdout,
      stderr: res.stderr,
      path: res.path,
      content: res.content,
      items: res.items,
      bytes: res.bytes,
      blocked: res.blocked,
    };
    const clean = {};
    for (const [k, v] of Object.entries(payload)) {
      if (v !== undefined && v !== '') clean[k] = v;
    }
    return `[MUSE-AGENT-RESULT]\n\`\`\`json\n${JSON.stringify(clean, null, 2)}\n\`\`\``;
  }

  function renderCardForPre(preEl, parsed) {
    injectAgentStyles();
    const t = getT();
    let rec = blockStateMap.get(preEl);
    if (rec && rec.rawJson === parsed.rawJson && rec.card && rec.card.isConnected) {
      return rec;
    }
    if (rec && rec.card && rec.card.parentNode) {
      rec.card.parentNode.removeChild(rec.card);
    }

    const statusEl = domEl('span', { className: 'muse-agent-status' });
    const runBtn = domEl('button', { type: 'button', className: 'muse-agent-btn primary' },
      createSvgElement('zap', 12),
      domEl('span', { text: t.localAgentRunBtn })
    );
    const sendBtn = domEl('button', { type: 'button', className: 'muse-agent-btn', attrs: { style: 'display:none;' } },
      createSvgElement('upload', 12),
      domEl('span', { text: t.localAgentSendResult })
    );
    const outputEl = domEl('pre', { className: 'muse-agent-output', attrs: { style: 'display:none;' } });

    const card = domEl('div', { className: 'muse-agent-card', attrs: { 'data-agent-tool': parsed.tool } },
      domEl('div', { className: 'muse-agent-card-head' },
        domEl('div', { className: 'muse-agent-card-meta' },
          createSvgElement('code', 13),
          domEl('span', { className: 'muse-agent-tool-pill', text: parsed.tool.replace(/^run_/, '') }),
          domEl('span', { className: 'muse-agent-summary', text: formatActionSummary(parsed.action, parsed.tool) })
        ),
        statusEl
      ),
      domEl('div', { className: 'muse-agent-actions' }, runBtn, sendBtn),
      outputEl
    );

    let lastResultText = '';
    const executeNow = async (autoSendBack = false) => {
      const tt = getT();
      runBtn.disabled = true;
      statusEl.className = 'muse-agent-status';
      statusEl.textContent = tt.localAgentRunning;
      try {
        const res = await ipcRenderer.invoke('local-agent:execute', parsed.action);
        const ok = !!(res && res.ok);
        statusEl.className = `muse-agent-status ${ok ? 'ok' : 'err'}`;
        statusEl.textContent = res && res.blocked ? tt.localAgentBlocked : (ok ? tt.localAgentDone : tt.localAgentError);
        const displayOut = res
          ? (res.stdout || res.content || (res.items ? JSON.stringify(res.items, null, 2) : '') || res.stderr || res.error || (ok ? `(OK · código ${res.exitCode ?? 0}, sem saída de texto)` : JSON.stringify(res, null, 2)))
          : 'No response';
        outputEl.textContent = displayOut;
        outputEl.style.display = 'block';
        lastResultText = formatResultForChat(parsed.tool, res || { ok: false, error: 'Empty response' });
        sendBtn.style.display = 'inline-flex';
        if (autoSendBack && !autoLoopStopped) {
          sendMessageToChat(lastResultText, true);
        }
        return res;
      } catch (err) {
        statusEl.className = 'muse-agent-status err';
        statusEl.textContent = tt.localAgentError;
        outputEl.textContent = String((err && err.message) || err);
        outputEl.style.display = 'block';
        return { ok: false, error: String((err && err.message) || err) };
      } finally {
        runBtn.disabled = false;
      }
    };

    runBtn.onclick = () => {
      autoLoopStopped = false;
      executeNow(false);
    };
    sendBtn.onclick = () => {
      if (lastResultText) sendMessageToChat(lastResultText, true);
    };

    const anchor = (parsed.anchorEl && parsed.anchorEl.parentNode) ? parsed.anchorEl : preEl;
    if (anchor.parentNode) {
      anchor.parentNode.insertBefore(card, anchor.nextSibling);
    }
    rec = { card, rawJson: parsed.rawJson, executeNow, stableCount: 0 };
    blockStateMap.set(preEl, rec);
    return rec;
  }

  function scanForAgentBlocks() {
    if (!localAgentState.enabled) {
      updateLoopBar(false);
      return;
    }
    const seen = new Set();
    const candidates = [];
    for (const el of document.querySelectorAll('pre, code')) {
      const target = el.tagName === 'CODE' ? (el.closest('pre') || el) : el;
      if (target.tagName === 'CODE' && (target.textContent || '').trim().length < 8) continue;
      if (!seen.has(target)) {
        seen.add(target);
        candidates.push(target);
      }
    }
    const pres = candidates.slice(-50);
    for (const preEl of pres) {
      const parsed = parseAgentBlock(preEl);
      if (!parsed) continue;
      const rec = renderCardForPre(preEl, parsed);
      if (localAgentState.autoExecute && !autoLoopStopped) {
        const hash = `${parsed.tool}:${parsed.rawJson}`;
        if (autoExecutedHashes.has(hash)) continue;
        rec.stableCount = (rec.stableCount || 0) + 1;
        if (rec.stableCount < 1) continue;
        if (autoLoopSteps >= (localAgentState.maxAutoSteps || 10)) {
          autoLoopStopped = true;
          updateLoopBar(false);
          showMuseToast(getT().localAgentLoopLimit(localAgentState.maxAutoSteps || 10), { id: 'acct-toast', icon: 'alert' });
          continue;
        }
        autoExecutedHashes.add(hash);
        autoLoopSteps += 1;
        updateLoopBar(true);
        rec.executeNow(true);
        break;
      }
    }
  }

  function scheduleScan(delay = 900) {
    if (!localAgentState.enabled) return;
    if (scanTimer) clearTimeout(scanTimer);
    scanTimer = setTimeout(() => {
      scanTimer = null;
      scanForAgentBlocks();
    }, delay);
  }

  onLocalAgentStateChangeFn = (cfg) => {
    if (cfg && cfg.enabled) {
      if (cfg.autoExecute) {
        autoLoopStopped = false;
        autoLoopSteps = 0;
      } else {
        updateLoopBar(false);
      }
      scheduleScan(300);
    } else {
      updateLoopBar(false);
    }
  };

  try {
    const mo = new MutationObserver(() => {
      if (localAgentState.enabled) scheduleScan(900);
    });
    const startMo = () => {
      if (document.body) {
        mo.observe(document.body, { childList: true, subtree: true, characterData: true });
        if (localAgentState.enabled) scheduleScan(600);
      }
    };
    if (document.readyState === 'loading') {
      window.addEventListener('DOMContentLoaded', startMo);
    } else {
      startMo();
    }
  } catch {}
})();



