/* ==========================================================================
   CORE: SUPABASE, ESTADO GLOBAL, AUTENTICAÇÃO, SPLASH VITTAHUB & DADOS
   ========================================================================== */

const SUPABASE_URL = 'https://ptikrowvplbperzoxqxl.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_Vso2AcWP08SWLsV4q3xBAg_-plZNVb3';
const BUCKET_SAUDE = 'saude_anexos';

const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const ORDEM_ABAS = ['inicio', 'financas', 'saude', 'melinda'];
let subAbaFinancas = 'visao';
let subAbaNotas = 'pessoais';
let filtroPrioCompra = 'Todas';
let listaCompras = [];
let subAbaMelinda = 'vacinas';
let melindaPerfil = null;
let melindaVacinas = [];
let melindaCrescimento = [];
let melindaNotas = [];
let vacinaAbertaId = null;
let vacinasJaInicializadas = false;
let chartMelComp = null, chartMelPeso = null, chartMelPc = null;
const BENEFICIARIOS_PLANO = ['João', 'Ana B.', 'Melinda'];

const NOMES_MESES = {
  '01': 'Janeiro', '02': 'Fevereiro', '03': 'Março', '04': 'Abril',
  '05': 'Maio', '06': 'Junho', '07': 'Julho', '08': 'Agosto',
  '09': 'Setembro', '10': 'Outubro', '11': 'Novembro', '12': 'Dezembro'
};

const MESES_CURTOS = {
  '01': 'Jan', '02': 'Fev', '03': 'Mar', '04': 'Abr',
  '05': 'Mai', '06': 'Jun', '07': 'Jul', '08': 'Ago',
  '09': 'Set', '10': 'Out', '11': 'Nov', '12': 'Dez'
};

let currentUser = null;
let authMode = 'login';
let abaAtual = 'inicio';
let abaAnterior = 'inicio';
let filtroPessoaSaude = 'Todos';
let modoSelecaoAtivo = false;
let isLoggingOut = false;

let ciclosDisponiveis = [];
let historicoReceitas = [];
let historicoDespesas = [];
let todasNotas = [];
let historicoSaude = [];
let planosSaude = [];
let indicePlanoAtual = 0;

let anexosExistentesModal = [];
let anexosRemovidosModal = [];
let novosArquivosModal = [];
const signedUrlCache = {};

let chartStatus = null;
let chartEnergia = null;
let chartAgua = null;

const $ = (id) => document.getElementById(id);
const formatBRL = (v) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(v) || 0);
const normalizarTexto = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
const isDespesaCaju = (d) => normalizarTexto(d.obs).includes('caju');
const escHtml = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function mesParaNumero(mesStr) {
  if (!mesStr || !mesStr.includes('/')) return 0;
  const [m, a] = mesStr.split('/');
  return Number(a) * 100 + Number(m);
}

let toastTimer;
let _toastUndoAction = null;

function showToast(msg, undoFn = null) {
  const el = $('toast');
  _toastUndoAction = typeof undoFn === 'function' ? undoFn : null;
  el.innerHTML = `<span>${escHtml(msg)}</span>${_toastUndoAction ? '<button type="button" class="toast-undo-btn" onclick="executarDesfazerToast()">Desfazer</button>' : ''}`;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.classList.remove('show');
    _toastUndoAction = null;
  }, _toastUndoAction ? 5200 : 3200);
}

async function executarDesfazerToast() {
  const fn = _toastUndoAction;
  _toastUndoAction = null;
  clearTimeout(toastTimer);
  $('toast').classList.remove('show');
  if (fn) {
    haptic(10);
    await fn();
  }
}

function haptic(ms = 10) {
  try { if (navigator.vibrate) navigator.vibrate(ms); } catch {}
}

function animarExclusaoElemento(el) {
  return new Promise((resolve) => {
    if (!el) return resolve();
    el.style.maxHeight = `${el.offsetHeight}px`;
    el.offsetHeight;
    el.classList.add('is-deleting');
    setTimeout(resolve, 290);
  });
}

let _confirmResolver = null;

function confirmarAcao(mensagem, titulo = 'Confirmar exclusão', opcoes = {}) {
  return new Promise((resolve) => {
    _confirmResolver = resolve;
    const isPrimary = opcoes.variant === 'primary';
    const iconEl = document.querySelector('#modal-confirm .confirm-icon');
    const okBtn = document.querySelector('#modal-confirm .confirm-actions button:last-child');

    $('confirm-modal-title').textContent = titulo;
    $('confirm-modal-msg').textContent = mensagem;

    if (iconEl) {
      iconEl.classList.toggle('is-primary', isPrimary);
      iconEl.innerHTML = opcoes.icon === 'copy'
        ? '<svg viewBox="0 0 24 24"><rect x="9" y="9" width="13" height="13" rx="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>'
        : '<svg viewBox="0 0 24 24"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path><path d="M10 11v6"></path><path d="M14 11v6"></path></svg>';
    }
    if (okBtn) {
      okBtn.textContent = opcoes.confirmText || 'Excluir';
      okBtn.classList.toggle('confirm-btn-danger', !isPrimary);
      okBtn.classList.toggle('confirm-btn-primary', isPrimary);
    }

    $('modal-confirm').classList.toggle('is-melinda', document.body.classList.contains('melinda-theme'));
    $('modal-confirm').classList.add('active');
    haptic(12);
  });
}

function responderConfirmacao(aceito) {
  fecharModal('modal-confirm');
  if (_confirmResolver) {
    const fn = _confirmResolver;
    _confirmResolver = null;
    fn(aceito);
  }
}

/* Carregamento sob demanda (Lazy-Load) para bibliotecas pesadas */
const _scriptsCarregados = {};

function carregarScriptSobDemanda(src) {
  if (_scriptsCarregados[src]) return _scriptsCarregados[src];
  _scriptsCarregados[src] = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      delete _scriptsCarregados[src];
      reject(new Error('Falha ao carregar recurso externo.'));
    };
    document.head.appendChild(s);
  });
  return _scriptsCarregados[src];
}

async function garantirTesseract() {
  if (window.Tesseract) return;
  await carregarScriptSobDemanda('https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js');
}

async function garantirJsPDF() {
  if (window.jspdf?.jsPDF) return;
  await carregarScriptSobDemanda('https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js');
}

/* ========================================================================
   CONTROLADOR DA SPLASH SCREEN VITTAHUB (MESH GRADIENT + FOCUS PULL)
   ======================================================================== */
let loaderInterval = null;
let loaderProgress = 0;
let _splashStartTime = Date.now();

function iniciarLoader(alvoMaximo = 88, forcarReset = false) {
  clearInterval(loaderInterval);
  const overlay = $('app-loader');
  if (!overlay) return;
  const jaAtivo = overlay.classList.contains('active') && !overlay.classList.contains('exiting');
  overlay.classList.remove('exiting');
  overlay.classList.add('active');

  if (forcarReset || !jaAtivo) {
    _splashStartTime = Date.now();
    loaderProgress = 0;
    atualizarBarraLoader(0);
  }

  loaderInterval = setInterval(() => {
    if (loaderProgress < alvoMaximo) {
      const passo = loaderProgress < 50 ? 5 : (loaderProgress < 75 ? 3 : 1);
      loaderProgress = Math.min(alvoMaximo, loaderProgress + passo);
      atualizarBarraLoader(loaderProgress);
    }
  }, 45);
}

function atualizarBarraLoader(valor) {
  const v = Math.round(valor);
  if ($('loader-fill')) $('loader-fill').style.width = `${v}%`;
  if ($('loader-pct')) $('loader-pct').textContent = `${v}%`;
}

function finalizarLoader() {
  return new Promise((resolve) => {
    clearInterval(loaderInterval);
    const overlay = $('app-loader');
    if (!overlay || !overlay.classList.contains('active')) return resolve();

    // Garante tempo mínimo suave (~950ms) para a coreografia da Splash aparecer sem cortes
    const decorrido = Date.now() - _splashStartTime;
    const esperaMin = Math.max(0, 950 - decorrido);

    setTimeout(() => {
      const stepTo100 = setInterval(() => {
        loaderProgress = Math.min(100, loaderProgress + 10);
        atualizarBarraLoader(loaderProgress);
        if (loaderProgress >= 100) {
          clearInterval(stepTo100);
          setTimeout(() => {
            overlay.classList.add('exiting');
            setTimeout(() => {
              overlay.classList.remove('active', 'exiting');
              resolve();
            }, 460);
          }, 160);
        }
      }, 22);
    }, esperaMin);
  });
}

function ocultarLoaderImediato() {
  clearInterval(loaderInterval);
  $('app-loader')?.classList.remove('active', 'exiting');
}

function fecharTodosKebabs() {
  document.querySelectorAll('.kebab-wrap.open').forEach((el) => {
    el.classList.remove('open', 'open-up', 'open-left');
  });
}

function toggleKebab(e, id) {
  e.stopPropagation();
  $('profile-wrap')?.classList.remove('open');
  const target = $(`kebab-${id}`);
  const wasOpen = target.classList.contains('open');
  fecharTodosKebabs();
  if (!wasOpen) {
    const rect = target.getBoundingClientRect();
    const espacoAbaixo = window.innerHeight - rect.bottom;
    if (espacoAbaixo < 230) target.classList.add('open-up');
    if (rect.right < 200) target.classList.add('open-left');
    target.classList.add('open');
  }
}

document.addEventListener('click', (e) => {
  if (!e.target.closest('#profile-wrap')) $('profile-wrap')?.classList.remove('open');
  if (!e.target.closest('.kebab-wrap')) fecharTodosKebabs();
  if (!e.target.closest('.wish-dd-wrap') && typeof fecharWishDropdowns === 'function') fecharWishDropdowns();
});

function abrirAlterarSenhaLogado() {
  $('profile-wrap')?.classList.remove('open');
  $('modal-nova-senha').classList.add('active');
}

function abrirPaginaPlanoSaude() {
  $('profile-wrap')?.classList.remove('open');
  if (abaAtual !== 'plano-saude') abaAnterior = abaAtual;
  trocarAba('plano-saude');
}

function voltarDePlanoSaude() {
  haptic(8);
  trocarAba(abaAnterior && abaAnterior !== 'plano-saude' ? abaAnterior : 'inicio');
}

function abrirPaginaAnotacoes() {
  $('profile-wrap')?.classList.remove('open');
  if (abaAtual !== 'notas' && abaAtual !== 'plano-saude') abaAnterior = abaAtual;
  trocarAba('notas');
}

function voltarDePerfil() {
  haptic(8);
  trocarAba(abaAnterior && abaAnterior !== 'notas' && abaAnterior !== 'plano-saude' ? abaAnterior : 'inicio');
}

function mesAtualFormatado() {
  const d = new Date();
  return `${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}

function formatarRotuloCiclo(mesStr) {
  const [m, a] = mesStr.split('/');
  return `${NOMES_MESES[m] || m} / ${a}`;
}

function formatarCicloResumido(mesStr) {
  if (!mesStr || !mesStr.includes('/')) return mesStr || '';
  const [m, a] = mesStr.split('/');
  return `${MESES_CURTOS[m] || m}/${a}`;
}

function mesParaInputMonth(mesStr) {
  const [m, a] = (mesStr || mesAtualFormatado()).split('/');
  return `${a}-${m}`;
}

function inputMonthParaMes(val) {
  if (!val || !val.includes('-')) return '';
  const [a, m] = val.split('-');
  return `${m}/${a}`;
}

function formatarDataBR(isoDate) {
  if (!isoDate || !isoDate.includes('-')) return isoDate || '-';
  const [a, m, d] = isoDate.split('-');
  return `${d}/${m}/${a}`;
}

/* LOGIN / CADASTRO */
function setAuthMode(mode) {
  authMode = mode;
  const isSignup = mode === 'signup';
  $('auth-heading').textContent = isSignup ? 'Criar conta' : 'Entrar';
  $('auth-submit-btn').textContent = isSignup ? 'Criar conta' : 'Entrar';
  $('wrap-confirm-pass').classList.toggle('hidden', !isSignup);
  $('auth-password-confirm').required = isSignup;
  $('auth-forgot-row').classList.toggle('hidden', isSignup);
  $('auth-back-btn').classList.toggle('hidden', !isSignup);
  $('auth-switch-text').textContent = isSignup ? 'Já tem uma conta?' : 'Não tem uma conta?';
  $('auth-switch-btn').textContent = isSignup ? 'Entrar' : 'Criar conta';
}

function alternarModoAuth() { setAuthMode(authMode === 'login' ? 'signup' : 'login'); }

function toggleSenhaVisivel(inputId, btn) {
  const input = $(inputId);
  const isPass = input.type === 'password';
  input.type = isPass ? 'text' : 'password';
  btn.innerHTML = isPass
    ? `<svg viewBox="0 0 24 24"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>`
    : `<svg viewBox="0 0 24 24"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>`;
}

async function entrarComGoogle() {
  const { error } = await sb.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.origin }
  });
  if (error) showToast(error.message || 'Erro ao conectar com o Google.');
}

function abrirModalEsqueciSenha() {
  $('reset-email-input').value = $('auth-email').value.trim();
  $('modal-esqueci').classList.add('active');
}

async function enviarEmailRecuperacao() {
  const email = $('reset-email-input').value.trim();
  if (!email) return showToast('Digite seu e-mail.');
  const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin });
  if (error) return showToast(error.message || 'Erro ao enviar e-mail.');
  fecharModal('modal-esqueci');
  showToast('Link enviado! Confira seu e-mail para alterar a senha.');
}

async function salvarNovaSenha() {
  const novaSenha = $('new-password-input').value;
  if (novaSenha.length < 6) return showToast('A senha deve ter no mínimo 6 caracteres.');
  const { error } = await sb.auth.updateUser({ password: novaSenha });
  if (error) return showToast(error.message || 'Erro ao atualizar senha.');
  fecharModal('modal-nova-senha');
  $('new-password-input').value = '';
  showToast('Senha atualizada com sucesso!');
}

$('auth-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = $('auth-email').value.trim();
  const password = $('auth-password').value;
  const btn = $('auth-submit-btn');

  if (authMode === 'signup') {
    const confirmPass = $('auth-password-confirm').value;
    if (password !== confirmPass) {
      $('auth-password-confirm').focus();
      return showToast('As senhas não coincidem.');
    }
  }

  btn.disabled = true;
  btn.textContent = 'Aguarde...';

  try {
    if (authMode === 'login') {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw error;
    } else {
      const { error } = await sb.auth.signUp({ email, password });
      if (error) throw error;
      showToast('Conta criada! Faça login para continuar.');
      setAuthMode('login');
    }
  } catch (err) {
    showToast(err.message || 'Erro na autenticação.');
  } finally {
    btn.disabled = false;
    btn.textContent = authMode === 'login' ? 'Entrar' : 'Criar conta';
  }
});

function salvarCacheLocalDados(userId) {
  if (!userId) return;
  try {
    localStorage.setItem(`gp_data_cache_${userId}`, JSON.stringify({
      historicoReceitas,
      historicoDespesas,
      todasNotas,
      historicoSaude,
      planosSaude,
      listaCompras,
      melindaPerfil,
      melindaVacinas,
      melindaCrescimento,
      melindaNotas
    }));
  } catch {}
}

function carregarCacheLocalDados(userId) {
  if (!userId) return false;
  try {
    const raw = localStorage.getItem(`gp_data_cache_${userId}`);
    if (!raw) return false;
    const cache = JSON.parse(raw);
    if (!cache || !Array.isArray(cache.historicoDespesas)) return false;

    historicoReceitas = cache.historicoReceitas || [];
    historicoDespesas = cache.historicoDespesas || [];
    todasNotas = cache.todasNotas || [];
    historicoSaude = cache.historicoSaude || [];
    planosSaude = cache.planosSaude || [];
    listaCompras = cache.listaCompras || [];
    melindaPerfil = cache.melindaPerfil || null;
    melindaVacinas = cache.melindaVacinas || [];
    melindaCrescimento = cache.melindaCrescimento || [];
    melindaNotas = cache.melindaNotas || [];

    atualizarCiclosFinancas(null);
    renderizarAnotacoesPorAno();
    renderizarCompras();
    renderizarSaude();
    if (typeof renderizarInicio === 'function') renderizarInicio();
    if (abaAtual === 'melinda') renderizarMelinda();
    else if (abaAtual === 'plano-saude') renderizarPlanosSaude();
    else if (abaAtual === 'financas') {
      if (subAbaFinancas === 'registros') renderizarRegistrosMes();
      else renderizarVisaoGeral();
    }
    atualizarControlesHeader();
    return true;
  } catch {
    return false;
  }
}

async function fazerLogout() {
  $('profile-wrap')?.classList.remove('open');
  const uidAnterior = currentUser?.id;
  isLoggingOut = true;
  iniciarLoader(90, true);
  await new Promise((r) => setTimeout(r, 650));
  if (uidAnterior) {
    try { localStorage.removeItem(`gp_data_cache_${uidAnterior}`); } catch {}
  }
  await sb.auth.signOut();
  $('app-layout').classList.remove('active');
  $('auth-screen').classList.remove('hidden');
  await finalizarLoader();
  isLoggingOut = false;
  showToast('Sessão encerrada.');
}

iniciarLoader(82);

sb.auth.onAuthStateChange(async (event, session) => {
  if (event === 'PASSWORD_RECOVERY') $('modal-nova-senha').classList.add('active');

  if (session?.user) {
    const jaLogadoMesmoUsuario = currentUser && currentUser.id === session.user.id;
    currentUser = session.user;
    $('auth-screen').classList.add('hidden');
    $('app-layout').classList.add('active');
    $('user-email-label').textContent = session.user.email;

    if (!jaLogadoMesmoUsuario) {
      const usouCache = carregarCacheLocalDados(session.user.id);
      if (usouCache) {
        await finalizarLoader();
        carregarTodosOsDados(null, 'todos', true).catch((err) => console.warn('Sync em segundo plano:', err));
      } else {
        iniciarLoader(92);
        try {
          await carregarTodosOsDados(null, 'todos');
        } catch (err) {
          console.error(err);
          showToast('Erro ao carregar: ' + (err?.message || 'verifique o console'));
        } finally {
          await finalizarLoader();
        }
      }
    }
  } else {
    currentUser = null;
    if (!isLoggingOut) {
      $('app-layout').classList.remove('active');
      $('auth-screen').classList.remove('hidden');
      ocultarLoaderImediato();
    }
  }
});

/* Navegação & Cabeçalho */
function atualizarIndicadoresCalendario() {
  const anoSel = $('seletor-ano-geral')?.value || String(new Date().getFullYear());
  const mesSel = $('seletor-mes')?.value || mesAtualFormatado();

  if ($('label-ano-btn')) $('label-ano-btn').textContent = anoSel === 'todos' ? 'Todos' : anoSel;
  if ($('label-mes-mobile')) $('label-mes-mobile').textContent = formatarCicloResumido(mesSel);
  if ($('dot-mes-mobile')) $('dot-mes-mobile').classList.toggle('active', mesSel !== mesAtualFormatado());
}

function atualizarControlesHeader() {
  const emInicio = abaAtual === 'inicio';
  const emFinancas = abaAtual === 'financas';
  const emVisaoGeral = emFinancas && subAbaFinancas === 'visao';

  $('btn-privacy-toggle')?.classList.toggle('hidden', !(emFinancas || emInicio));
  $('wrap-seletor-ano')?.classList.toggle('hidden', !emVisaoGeral);
  $('wrap-seletor-mes')?.classList.add('hidden');
  $('financas-hero-body')?.classList.toggle('hidden', !emFinancas);
  $('financas-floating-dock')?.classList.toggle('hidden', !emFinancas);
  $('hero-banner')?.classList.toggle('no-dock', !emFinancas);

  atualizarIndicadoresCalendario();
}

function aplicarAnimacaoDirecional(el, classe) {
  if (!el || !classe) return;
  el.classList.remove('anim-slide-right', 'anim-slide-left', 'anim-push-in', 'anim-pop-in', 'anim-crossfade');
  void el.offsetWidth;
  el.classList.add(classe);
}

function trocarSubAbaFinancas(sub, animar = true) {
  const mudou = sub !== subAbaFinancas;
  subAbaFinancas = sub;
  if (modoSelecaoAtivo && sub !== 'registros') toggleSelecao(false);

  $('fintab-visao')?.classList.toggle('active', sub === 'visao');
  $('fintab-registros')?.classList.toggle('active', sub === 'registros');
  $('painel-financas-visao')?.classList.toggle('hidden', sub !== 'visao');
  $('painel-financas-registros')?.classList.toggle('hidden', sub !== 'registros');

  atualizarControlesHeader();

  if (mudou && animar) {
    const alvo = sub === 'registros' ? $('painel-financas-registros') : $('painel-financas-visao');
    aplicarAnimacaoDirecional(alvo, sub === 'registros' ? 'anim-slide-right' : 'anim-slide-left');
  }

  if (sub === 'registros') renderizarRegistrosMes();
  else renderizarVisaoGeral();

  requestAnimationFrame(() => window.atualizarSwapIndicadores?.(false));
}

function trocarAba(nome, viaPopstate = false) {
  // Compatibilidade com chamadas legadas ('visao-geral' e 'registros')
  if (nome === 'visao-geral') {
    nome = 'financas';
    subAbaFinancas = 'visao';
  } else if (nome === 'registros') {
    nome = 'financas';
    subAbaFinancas = 'registros';
  }

  const anterior = abaAtual;
  const mudou = nome !== anterior;
  fecharTodosKebabs();
  if (modoSelecaoAtivo && nome !== 'financas') toggleSelecao(false);
  abaAtual = nome;

  const isMelinda = nome === 'melinda';
  document.body.classList.toggle('melinda-theme', isMelinda);
  if (typeof atualizarCorBarraStatus === 'function') {
    atualizarCorBarraStatus();
  } else {
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', isMelinda ? '#330A21' : '#0D47A1');
  }

  const todasAbas = [...ORDEM_ABAS, 'plano-saude', 'notas'];
  todasAbas.forEach((a) => {
    $(`aba-${a}`)?.classList.toggle('active', a === nome);
    $(`nav-${a}`)?.classList.toggle('active', a === nome);
    $(`mob-${a}`)?.classList.toggle('active', a === nome);
  });

  if (mudou) {
    const subPaginas = ['plano-saude', 'notas'];
    const alvoEl = $(`aba-${nome}`);
    let animClass = '';
    if (subPaginas.includes(nome)) {
      animClass = 'anim-push-in';
    } else if (subPaginas.includes(anterior)) {
      animClass = 'anim-pop-in';
    } else {
      const idxAnt = ORDEM_ABAS.indexOf(anterior);
      const idxNovo = ORDEM_ABAS.indexOf(nome);
      if (idxAnt >= 0 && idxNovo >= 0) {
        animClass = idxNovo > idxAnt ? 'anim-slide-right' : 'anim-slide-left';
      }
    }
    aplicarAnimacaoDirecional(alvoEl, animClass);
  }

  atualizarControlesHeader();

  if (nome === 'inicio') {
    if (typeof renderizarInicio === 'function') renderizarInicio();
  } else if (nome === 'financas') {
    trocarSubAbaFinancas(subAbaFinancas, false);
  } else if (nome === 'saude') {
    renderizarSaude();
  } else if (nome === 'plano-saude') {
    renderizarPlanosSaude();
  } else if (nome === 'melinda') {
    renderizarMelinda();
  }

  if (mudou && !viaPopstate && typeof window._empilharHistorico === 'function') {
    window._empilharHistorico();
  }
}

const _heroPrevVals = { liquido: null, salario: null, despesas: null, caju: null };

function animarNumeroBRL(el, valorFinal, chave) {
  if (!el) return;
  const destino = Number(valorFinal) || 0;
  const anterior = _heroPrevVals[chave];
  _heroPrevVals[chave] = destino;

  if (el._rafId) cancelAnimationFrame(el._rafId);

  const reduzido = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  if (anterior === null || anterior === destino || reduzido) {
    el.textContent = formatBRL(destino);
    return;
  }

  const duracao = 280;
  const inicio = performance.now();
  const passo = (agora) => {
    const t = Math.min(1, (agora - inicio) / duracao);
    const ease = 1 - Math.pow(1 - t, 3);
    el.textContent = formatBRL(anterior + (destino - anterior) * ease);
    if (t < 1) el._rafId = requestAnimationFrame(passo);
    else el._rafId = null;
  };
  el._rafId = requestAnimationFrame(passo);
}

function atualizarHeroCards({ subtitulo, salarioLabel, salarioSub, salario, despesas, caju, liquido }) {
  if ($('hero-liquido-sub')) $('hero-liquido-sub').textContent = subtitulo;

  const heroVal = $('hero-liquido-val');
  animarNumeroBRL(heroVal, liquido, 'liquido');
  heroVal?.classList.toggle('is-negative', liquido < 0);

  if ($('dock-salario-label')) $('dock-salario-label').textContent = salarioLabel;
  if ($('dock-salario-sub')) $('dock-salario-sub').textContent = salarioSub;
  animarNumeroBRL($('dock-salario-val'), salario, 'salario');
  animarNumeroBRL($('dock-despesas-val'), despesas, 'despesas');
  animarNumeroBRL($('dock-caju-val'), caju, 'caju');
}

/* Carregamento Supabase */
function renderSkeletonLista() {
  const skel = `
    <div class="skeleton" style="height:64px;"></div>
    <div class="skeleton" style="height:64px;"></div>
    <div class="skeleton" style="height:64px;"></div>
  `;
  if ($('lista-despesas')) $('lista-despesas').innerHTML = skel;
  if ($('lista-saude-proximos')) $('lista-saude-proximos').innerHTML = skel;
}

async function carregarTodosOsDados(cicloFoco = null, escopo = 'auto', silencioso = false) {
  const modo = escopo === 'auto' ? abaAtual : escopo;

  if (modo === 'todos' || modo === 'inicio') {
    if (!silencioso && modo === 'todos') renderSkeletonLista();
    const [resRec, resDesp, resNotas, resSaude, resPlanos, resCompras, resMelPerfil, resMelVac, resMelCresc, resMelNotas] = await Promise.all([
      sb.from('receitas').select('*'),
      sb.from('despesas').select('*').order('created_at', { ascending: true }),
      sb.from('notas').select('*').order('created_at', { ascending: false }),
      sb.from('saude').select('*').order('data', { ascending: true }),
      sb.from('planos_saude').select('*'),
      sb.from('compras_desejos').select('*').order('ordem', { ascending: true }).order('created_at', { ascending: false }),
      sb.from('melinda_perfil').select('*').limit(1),
      sb.from('melinda_vacinas').select('*').order('ordem', { ascending: true }).order('created_at', { ascending: true }),
      sb.from('melinda_crescimento').select('*').order('mes_ref', { ascending: true }),
      sb.from('melinda_notas').select('*').order('created_at', { ascending: false })
    ]);

    historicoReceitas = resRec.data || [];
    historicoDespesas = resDesp.data || [];
    todasNotas = resNotas.data || [];
    historicoSaude = resSaude.data || [];
    planosSaude = resPlanos.data || [];
    listaCompras = resCompras.data || [];
    melindaPerfil = (resMelPerfil.data && resMelPerfil.data[0]) || null;
    melindaVacinas = resMelVac.data || [];
    melindaCrescimento = resMelCresc.data || [];
    melindaNotas = resMelNotas.data || [];

    if (melindaVacinas.length === 0 && !vacinasJaInicializadas) {
      vacinasJaInicializadas = true;
      await inicializarCalendarioVacinasPadrao();
    }

    atualizarCiclosFinancas(cicloFoco);
    renderizarAnotacoesPorAno();
    renderizarCompras();
    renderizarSaude();
    if (typeof renderizarInicio === 'function') renderizarInicio();
    if (abaAtual === 'melinda') renderizarMelinda();
    if (abaAtual === 'plano-saude') renderizarPlanosSaude();
    if (abaAtual === 'financas') {
      if (subAbaFinancas === 'registros') renderizarRegistrosMes();
      else renderizarVisaoGeral();
    }
    atualizarControlesHeader();
    if (currentUser?.id) salvarCacheLocalDados(currentUser.id);
    return;
  }

  if (modo === 'financas' || modo === 'visao-geral' || modo === 'registros') {
    const [resRec, resDesp] = await Promise.all([
      sb.from('receitas').select('*'),
      sb.from('despesas').select('*').order('created_at', { ascending: true })
    ]);
    historicoReceitas = resRec.data || [];
    historicoDespesas = resDesp.data || [];
    atualizarCiclosFinancas(cicloFoco);
    if (subAbaFinancas === 'registros') renderizarRegistrosMes();
    else renderizarVisaoGeral();
    if (typeof renderizarInicio === 'function') renderizarInicio();
    if (currentUser?.id) salvarCacheLocalDados(currentUser.id);
    return;
  }

  if (modo === 'saude') {
    const resSaude = await sb.from('saude').select('*').order('data', { ascending: true });
    historicoSaude = resSaude.data || [];
    renderizarSaude();
    if (typeof renderizarInicio === 'function') renderizarInicio();
    if (currentUser?.id) salvarCacheLocalDados(currentUser.id);
    return;
  }

  if (modo === 'plano-saude') {
    const resPlanos = await sb.from('planos_saude').select('*');
    planosSaude = resPlanos.data || [];
    renderizarPlanosSaude();
    if (currentUser?.id) salvarCacheLocalDados(currentUser.id);
    return;
  }

  if (modo === 'notas') {
    if (subAbaNotas === 'compras') {
      const resCompras = await sb.from('compras_desejos').select('*').order('ordem', { ascending: true }).order('created_at', { ascending: false });
      listaCompras = resCompras.data || [];
      renderizarCompras();
    } else {
      const resNotas = await sb.from('notas').select('*').order('created_at', { ascending: false });
      todasNotas = resNotas.data || [];
      renderizarAnotacoesPorAno();
    }
    if (typeof renderizarInicio === 'function') renderizarInicio();
    if (currentUser?.id) salvarCacheLocalDados(currentUser.id);
    return;
  }

  if (modo === 'melinda') {
    const [resPerfil, resSub] = await Promise.all([
      sb.from('melinda_perfil').select('*').limit(1),
      subAbaMelinda === 'vacinas'
        ? sb.from('melinda_vacinas').select('*').order('ordem', { ascending: true }).order('created_at', { ascending: true })
        : subAbaMelinda === 'crescimento'
          ? sb.from('melinda_crescimento').select('*').order('mes_ref', { ascending: true })
          : sb.from('melinda_notas').select('*').order('created_at', { ascending: false })
    ]);
    melindaPerfil = (resPerfil.data && resPerfil.data[0]) || null;
    if (subAbaMelinda === 'vacinas') melindaVacinas = resSub.data || [];
    else if (subAbaMelinda === 'crescimento') melindaCrescimento = resSub.data || [];
    else melindaNotas = resSub.data || [];
    renderizarMelinda();
    if (typeof renderizarInicio === 'function') renderizarInicio();
  }
  if (currentUser?.id) salvarCacheLocalDados(currentUser.id);
}

function atualizarCiclosFinancas(cicloFoco = null) {
  const setMeses = new Set([mesAtualFormatado()]);
  [...historicoReceitas, ...historicoDespesas].forEach((r) => {
    if (r.mes) setMeses.add(r.mes);
  });
  ciclosDisponiveis = Array.from(setMeses).sort((a, b) => mesParaNumero(b) - mesParaNumero(a));
  popularSelectCiclos(cicloFoco);
  popularSelectAnosGeral();
}

function popularSelectCiclos(selecionar) {
  const sel = $('seletor-mes');
  const atual = selecionar || sel.value || ciclosDisponiveis[0];
  sel.innerHTML = ciclosDisponiveis.map((c) => `<option value="${c}">${formatarCicloResumido(c)}</option>`).join('');
  sel.value = ciclosDisponiveis.includes(atual) ? atual : ciclosDisponiveis[0];
}

function popularSelectAnosGeral() {
  const sel = $('seletor-ano-geral');
  const anosSet = new Set([String(new Date().getFullYear())]);
  [...historicoReceitas, ...historicoDespesas].forEach((r) => {
    if (r.mes && r.mes.includes('/')) anosSet.add(r.mes.split('/')[1]);
  });
  const anosOrdenados = Array.from(anosSet).sort((a, b) => Number(b) - Number(a));
  const valorAnterior = sel.value;

  sel.innerHTML = `<option value="todos">Todos os anos</option>` +
    anosOrdenados.map((a) => `<option value="${a}">${a}</option>`).join('');

  const anoAtualStr = String(new Date().getFullYear());
  sel.value = (valorAnterior && (valorAnterior === 'todos' || anosOrdenados.includes(valorAnterior)))
    ? valorAnterior
    : anoAtualStr;
  if ($('label-ano-btn')) $('label-ano-btn').textContent = sel.value === 'todos' ? 'Todos' : sel.value;
}

/* MODAIS & CRUD CONTEXTUAL */
function abrirModalContextual() {
  if (abaAtual === 'notas') {
    if (subAbaNotas === 'compras') abrirModalCompra();
    else abrirModalNota();
  } else if (abaAtual === 'saude') {
    abrirModalSaude();
  } else if (abaAtual === 'plano-saude') {
    abrirModalPlanoSaude(BENEFICIARIOS_PLANO[indicePlanoAtual]);
  } else if (abaAtual === 'melinda') {
    if (subAbaMelinda === 'vacinas') abrirModalNovaVacina();
    else if (subAbaMelinda === 'crescimento') abrirModalCrescimento();
    else abrirModalNotaMelinda();
  } else {
    abrirModalNovoRegistro();
  }
}

function fecharModal(id) { $(id).classList.remove('active'); }

function verificarOutros(selId, txtId) {
  const isOutros = $(selId).value === 'Outros';
  const wrap = $(`wrap-${txtId}`);
  if (wrap) wrap.classList.toggle('hidden', !isOutros);
  else $(txtId).classList.toggle('hidden', !isOutros);
  if (isOutros) $(txtId).focus();
}

function formatarMoeda(el) {
  let v = el.value.replace(/\D/g, '');
  if (!v) { el.value = ''; return; }
  v = (parseInt(v, 10) / 100).toFixed(2);
  el.value = v.replace('.', ',').replace(/(\d)(?=(\d{3})+(?!\d))/g, '$1.');
}
