/* ========================================================================
   MÓDULO: PLANO DE SAÚDE (CARTÃO CLEAN + PÍLULAS ELÁSTICAS + OCR)
   ======================================================================== */
let _planoScrollLockUntil = 0;

function obterPlanoPorPessoa(pessoa) {
  return planosSaude.find((p) => p.pessoa === pessoa) || null;
}

function formatarDataNascPlano(input) {
  let d = (input.value || '').replace(/\D/g, '').slice(0, 8);
  if (d.length > 4) d = `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
  else if (d.length > 2) d = `${d.slice(0, 2)}/${d.slice(2)}`;
  input.value = d;
}

function renderizarPlanosSaude() {
  const carousel = $('plano-carousel');
  const tabsWrap = $('plano-benef-tabs');

  // Monta pílulas de beneficiário 1 única vez para manter a pílula elástica suave
  if (tabsWrap) {
    const chave = BENEFICIARIOS_PLANO.join('|');
    if (tabsWrap.dataset.benefKey !== chave) {
      tabsWrap.dataset.benefKey = chave;
      tabsWrap.innerHTML = BENEFICIARIOS_PLANO.map((pessoa, idx) => `
        <button type="button" class="plano-benef-btn ${idx === indicePlanoAtual ? 'active' : ''}" data-idx="${idx}" onclick="irParaSlidePlano(${idx})">
          ${escHtml(pessoa)}
        </button>
      `).join('');
    } else {
      tabsWrap.querySelectorAll('.plano-benef-btn').forEach((btn, idx) => {
        btn.classList.toggle('active', idx === indicePlanoAtual);
      });
    }
  }

  carousel.innerHTML = BENEFICIARIOS_PLANO.map((pessoa, idx) => {
    const reg = obterPlanoPorPessoa(pessoa);
    const temDados = reg && (reg.nome_completo || reg.numero_carteirinha || reg.operadora || reg.plano);

    if (temDados) {
      const operadora = reg.operadora || 'SulAmérica';
      const nomeExibicao = reg.nome_completo || pessoa;
      const codigoLinha = [reg.produto, reg.numero_carteirinha].filter(Boolean).join(' • ') || 'Sem código informado';
      const codigoCopiar = (reg.numero_carteirinha || '').replace(/'/g, "\\'");

      return `
        <div class="plano-card-slide" data-idx="${idx}">
          <div class="health-id-card" onclick="abrirModalPlanoSaude('${escHtml(pessoa)}')">
            <div class="health-id-brand">
              <svg class="health-id-top-wave" viewBox="0 0 180 24" fill="none" aria-hidden="true">
                <defs>
                  <linearGradient id="topWaveGrad-${idx}" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stop-color="#f97316"></stop>
                    <stop offset="50%" stop-color="#ea580c"></stop>
                    <stop offset="100%" stop-color="#fb923c"></stop>
                  </linearGradient>
                </defs>
                <path d="M2 14 C 24 18, 44 4, 68 11 C 92 18, 114 21, 134 11 C 150 4, 166 10, 178 13 C 164 13, 150 9, 134 16 C 114 24, 90 21, 66 14 C 44 8, 24 20, 2 14 Z" fill="url(#topWaveGrad-${idx})"></path>
              </svg>
              <div class="health-id-operadora">${escHtml(operadora)}</div>
            </div>

            <div class="health-id-body">
              <div class="health-id-name">${escHtml(nomeExibicao)}</div>
              <div class="health-id-code plano-secret" ${codigoCopiar ? `onclick="event.stopPropagation(); copiarTexto('${escHtml(codigoCopiar)}', 'Código da carteirinha copiado!')" title="Toque para copiar o código"` : ''}>
                ${escHtml(codigoLinha)}
              </div>
            </div>

            <svg class="health-id-bottom-wave" viewBox="0 0 400 44" preserveAspectRatio="none" aria-hidden="true">
              <defs>
                <linearGradient id="botWave1-${idx}" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stop-color="#fb923c"></stop>
                  <stop offset="55%" stop-color="#f97316"></stop>
                  <stop offset="100%" stop-color="#ea580c"></stop>
                </linearGradient>
                <linearGradient id="botWave2-${idx}" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stop-color="#f97316"></stop>
                  <stop offset="100%" stop-color="#c2410c"></stop>
                </linearGradient>
              </defs>
              <path d="M0 24 Q 110 8, 225 24 T 400 8 L 400 44 L 0 44 Z" fill="url(#botWave1-${idx})"></path>
              <path d="M0 32 Q 130 22, 260 30 T 400 16 L 400 44 L 0 44 Z" fill="url(#botWave2-${idx})" opacity="0.72"></path>
            </svg>
          </div>
        </div>`;
    }

    return `
      <div class="plano-card-slide" data-idx="${idx}">
        <div class="plano-card-empty" onclick="abrirModalPlanoSaude('${escHtml(pessoa)}')">
          <svg class="section-icon" style="width:28px;height:28px;" viewBox="0 0 24 24"><rect x="2.5" y="5" width="19" height="14" rx="3"></rect><line x1="12" y1="9" x2="12" y2="15"></line><line x1="9" y1="12" x2="15" y2="12"></line></svg>
          <div class="plano-card-empty-name">${escHtml(pessoa)}</div>
          <div class="plano-card-empty-sub">Toque para cadastrar ou ler a carteirinha</div>
        </div>
      </div>`;
  }).join('');

  atualizarDetalhesPlanoAtivo(false);

  const slideAlvo = carousel.children[indicePlanoAtual];
  if (slideAlvo) carousel.scrollLeft = slideAlvo.offsetLeft - carousel.offsetLeft;
  requestAnimationFrame(() => window.atualizarSwapIndicadores?.(true));
}

(function initCarouselListener() {
  let scrollTimer;
  const carousel = $('plano-carousel');
  if (!carousel) return;
  carousel.addEventListener('scroll', () => {
    if (Date.now() < _planoScrollLockUntil) return;
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(() => {
      const slides = Array.from(carousel.children);
      if (slides.length === 0) return;
      const centro = carousel.scrollLeft + carousel.clientWidth / 2;
      let maisProximo = 0;
      let menorDist = Infinity;
      slides.forEach((s, idx) => {
        const c = s.offsetLeft + s.clientWidth / 2;
        const d = Math.abs(c - centro);
        if (d < menorDist) { menorDist = d; maisProximo = idx; }
      });
      if (maisProximo !== indicePlanoAtual) {
        indicePlanoAtual = maisProximo;
        document.querySelectorAll('#plano-benef-tabs .plano-benef-btn').forEach((btn, i) => {
          btn.classList.toggle('active', i === indicePlanoAtual);
        });
        atualizarDetalhesPlanoAtivo(true);
      }
    }, 65);
  }, { passive: true });
})();

function irParaSlidePlano(idx) {
  if (idx === indicePlanoAtual) return;
  indicePlanoAtual = idx;
  _planoScrollLockUntil = Date.now() + 420;
  haptic(6);

  const carousel = $('plano-carousel');
  const slide = carousel.children[idx];
  if (slide) slide.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });

  document.querySelectorAll('#plano-benef-tabs .plano-benef-btn').forEach((btn, i) => {
    btn.classList.toggle('active', i === idx);
  });
  atualizarDetalhesPlanoAtivo(true);
}

async function copiarComFeedback(btn, texto, msg) {
  if (!texto) return;
  haptic(8);
  await copiarTexto(texto, msg);
  if (!btn) return;

  const origHtml = btn.dataset.origHtml || btn.innerHTML;
  btn.dataset.origHtml = origHtml;
  btn.classList.add('is-copied');

  const isPill = btn.classList.contains('plano-quick-btn');
  btn.innerHTML = isPill
    ? '<svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"></polyline></svg><span>Copiado</span>'
    : '<svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"></polyline></svg>';

  clearTimeout(btn._copyTimer);
  btn._copyTimer = setTimeout(() => {
    btn.classList.remove('is-copied');
    btn.innerHTML = origHtml;
  }, 1200);
}

function atualizarDetalhesPlanoAtivo(animar = false) {
  const pessoa = BENEFICIARIOS_PLANO[indicePlanoAtual] || 'João';
  const reg = obterPlanoPorPessoa(pessoa);
  const actionsEl = $('plano-actions-row');
  const infoCard = $('plano-info-card');

  if (!reg) {
    actionsEl.innerHTML = '';
    actionsEl.classList.add('hidden');
    infoCard.innerHTML = `
      <div class="plano-empty-state">
        Nenhuma carteirinha cadastrada para <strong>${escHtml(pessoa)}</strong>. Toque no cartão acima para preencher ou ler uma imagem.
      </div>`;
    if (animar) aplicarAnimacaoDirecional(infoCard, 'anim-crossfade');
    return;
  }

  actionsEl.classList.remove('hidden');
  const numEsc = escHtml((reg.numero_carteirinha || '').replace(/'/g, "\\'"));
  const pessoaEsc = escHtml(pessoa.replace(/'/g, "\\'"));

  actionsEl.innerHTML = `
    ${reg.numero_carteirinha ? `
      <button type="button" class="plano-quick-btn" onclick="copiarComFeedback(this, '${numEsc}', 'Código copiado!')">
        <svg viewBox="0 0 24 24"><rect x="9" y="9" width="13" height="13" rx="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
        <span>Copiar número</span>
      </button>` : ''}
    <button type="button" class="plano-quick-btn" onclick="copiarResumoPlano('${pessoaEsc}', this)">
      <svg viewBox="0 0 24 24"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"></path><rect x="8" y="2" width="8" height="4" rx="1"></rect></svg>
      <span>Copiar resumo</span>
    </button>
  `;

  const svgCopy = '<svg viewBox="0 0 24 24"><rect x="9" y="9" width="13" height="13" rx="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>';

  const linhaSimples = (label, val, opts = {}) => {
    if (!val) return '';
    const valEsc = escHtml(String(val).replace(/'/g, "\\'"));
    return `
      <div class="plano-info-row">
        <div style="min-width:0;">
          <div class="plano-info-label">${escHtml(label)}</div>
          <div class="plano-info-val ${opts.secret ? 'plano-secret' : ''}">${escHtml(val)}</div>
        </div>
        ${opts.copyMsg ? `
          <button type="button" class="copy-icon-btn" onclick="copiarComFeedback(this, '${valEsc}', '${opts.copyMsg}')" title="Copiar ${escHtml(label)}" aria-label="Copiar ${escHtml(label)}">
            ${svgCopy}
          </button>` : ''}
      </div>`;
  };

  const linhaPar = (a, b) => {
    const itens = [a, b].filter((x) => x && x.val);
    if (itens.length === 0) return '';
    if (itens.length === 1) return linhaSimples(itens[0].label, itens[0].val);
    return `
      <div class="plano-info-grid-2">
        ${itens.map((x) => `
          <div class="plano-info-cell">
            <div class="plano-info-label">${escHtml(x.label)}</div>
            <div class="plano-info-val">${escHtml(x.val)}</div>
          </div>
        `).join('')}
      </div>`;
  };

  const blocoIdent = [
    linhaSimples('Nome', reg.nome_completo || pessoa),
    linhaSimples('Código de identificação', reg.numero_carteirinha, { copyMsg: 'Código copiado!', secret: true }),
    linhaSimples('CNS', reg.cns, { copyMsg: 'CNS copiado!', secret: true })
  ].filter(Boolean).join('');

  const blocoPlano = [
    linhaPar({ label: 'Plano', val: reg.plano }, { label: 'Produto', val: reg.produto }),
    linhaPar({ label: 'Acomodação', val: reg.acomodacao }, { label: 'Nascimento', val: reg.data_nascimento }),
    linhaSimples('Cobertura', reg.cobertura),
    linhaPar({ label: 'Empresa', val: reg.nome_empresa }, { label: 'Cód. empresa', val: reg.codigo_empresa })
  ].filter(Boolean).join('');

  infoCard.innerHTML = `
    ${blocoIdent ? `<div class="plano-section-kicker">Identificação</div>${blocoIdent}` : ''}
    ${blocoPlano ? `<div class="plano-section-kicker">Plano</div>${blocoPlano}` : ''}
  `;

  if (animar) aplicarAnimacaoDirecional(infoCard, 'anim-crossfade');
}

async function copiarResumoPlano(pessoa, btn = null) {
  const reg = obterPlanoPorPessoa(pessoa);
  if (!reg) return showToast('Cadastre os dados da carteirinha primeiro.');
  const linhas = [
    `*Plano de Saúde (${reg.operadora || 'SulAmérica'})*`,
    reg.nome_completo ? `Nome: ${reg.nome_completo}` : `Nome: ${pessoa}`,
    reg.plano ? `Plano: ${reg.plano}` : '',
    reg.produto ? `Produto: ${reg.produto}` : '',
    reg.numero_carteirinha ? `Carteirinha: ${reg.numero_carteirinha}` : '',
    reg.data_nascimento ? `Nascimento: ${reg.data_nascimento}` : '',
    reg.cns ? `CNS: ${reg.cns}` : ''
  ].filter(Boolean).join('\n');
  await copiarComFeedback(btn, linhas, 'Resumo copiado!');
}

async function copiarTexto(texto, msg) {
  try {
    await navigator.clipboard.writeText(texto);
    showToast(msg || 'Copiado!');
  } catch {
    showToast('Não foi possível copiar.');
  }
}

function selecionarPessoaPlanoModal(pessoa) {
  $('plano-pessoa').value = pessoa;
  $('modal-plano-titulo').textContent = `Carteirinha • ${pessoa}`;
  document.querySelectorAll('#plano-modal-pills .plano-modal-pill').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.pessoa === pessoa);
  });
  haptic(6);
}

function abrirModalPlanoSaude(pessoa = null) {
  const pessoaAlvo = pessoa || BENEFICIARIOS_PLANO[indicePlanoAtual] || 'João';
  const reg = obterPlanoPorPessoa(pessoaAlvo);

  $('plano-id').value = reg ? reg.id : '';
  selecionarPessoaPlanoModal(pessoaAlvo);
  $('plano-operadora').value = reg ? (reg.operadora || 'SulAmérica') : 'SulAmérica';
  $('plano-nome-completo').value = reg ? (reg.nome_completo || '') : '';
  $('plano-nome').value = reg ? (reg.plano || '') : '';
  $('plano-produto').value = reg ? (reg.produto || '') : '';
  $('plano-numero').value = reg ? (reg.numero_carteirinha || '') : '';
  $('plano-acomodacao').value = reg ? (reg.acomodacao || '') : '';
  $('plano-cobertura').value = reg ? (reg.cobertura || '') : '';
  $('plano-nascimento').value = reg ? (reg.data_nascimento || '') : '';
  $('plano-cod-empresa').value = reg ? (reg.codigo_empresa || '') : '';
  $('plano-nome-empresa').value = reg ? (reg.nome_empresa || '') : '';
  $('plano-cns').value = reg ? (reg.cns || '') : '';

  $('btn-excluir-plano').classList.toggle('hidden', !reg);
  $('ocr-status').classList.add('hidden');
  $('plano-ocr-input').value = '';
  $('modal-plano-saude').classList.add('active');

  requestAnimationFrame(() => window.atualizarSwapIndicadores?.(true));
}

/* Leitura de Imagem via Tesseract.js (OCR sob demanda 100% no navegador) */
async function lerDadosCarteirinhaOCR(fileList) {
  if (!fileList || fileList.length === 0) return;
  const file = fileList[0];
  const statusEl = $('ocr-status');
  statusEl.classList.remove('hidden');
  statusEl.textContent = window.Tesseract ? 'Preparando leitura da imagem...' : 'Carregando leitor OCR...';

  try {
    await garantirTesseract();
    statusEl.textContent = 'Preparando leitura da imagem...';
    const res = await Tesseract.recognize(file, 'por', {
      logger: (m) => {
        if (m.status === 'recognizing text') {
          statusEl.textContent = `Lendo informações... ${Math.round((m.progress || 0) * 100)}%`;
        }
      }
    });

    const texto = res?.data?.text || '';
    const preenchidos = aplicarTextoOCRnosCampos(texto);
    statusEl.textContent = preenchidos > 0
      ? `${preenchidos} campo(s) preenchido(s). Revise antes de salvar.`
      : 'Não foi possível identificar os campos. Preencha manualmente.';
  } catch (err) {
    statusEl.textContent = 'Erro ao ler a imagem. Tente um print mais nítido.';
  } finally {
    $('plano-ocr-input').value = '';
  }
}

function aplicarTextoOCRnosCampos(textoBruto) {
  const linhas = textoBruto
    .split('\n')
    .map((l) => l.replace(/[|©®]/g, '').trim())
    .filter((l) => l.length > 0);

  const buscarValorApos = (padroes) => {
    for (let i = 0; i < linhas.length; i++) {
      const norm = normalizarTexto(linhas[i]);
      if (padroes.some((p) => norm === p || norm.startsWith(p))) {
        const partes = linhas[i].split(':');
        if (partes.length > 1 && partes[1].trim().length > 1) return partes[1].trim();
        if (linhas[i + 1]) return linhas[i + 1].trim();
      }
    }
    return '';
  };

  const mapa = [
    { id: 'plano-nome-completo', val: buscarValorApos(['nome']) },
    { id: 'plano-nome', val: buscarValorApos(['plano']) },
    { id: 'plano-produto', val: buscarValorApos(['produto']) },
    { id: 'plano-numero', val: buscarValorApos(['codigo de identificacao', 'identificacao', 'carteirinha']) },
    { id: 'plano-acomodacao', val: buscarValorApos(['acomodacao']) },
    { id: 'plano-cobertura', val: buscarValorApos(['cobertura']) },
    { id: 'plano-nascimento', val: buscarValorApos(['data de nascimento', 'nascimento']) },
    { id: 'plano-cod-empresa', val: buscarValorApos(['codigo da empresa']) },
    { id: 'plano-nome-empresa', val: buscarValorApos(['nome da empresa', 'empresa']) },
    { id: 'plano-cns', val: buscarValorApos(['cns']) }
  ];

  if (!mapa.find((m) => m.id === 'plano-nascimento').val) {
    const mData = textoBruto.match(/\b\d{2}\/\d{2}\/\d{4}\b/);
    if (mData) mapa.find((m) => m.id === 'plano-nascimento').val = mData[0];
  }
  if (!mapa.find((m) => m.id === 'plano-cns').val) {
    const mCns = textoBruto.match(/\b\d{15}\b/);
    if (mCns) mapa.find((m) => m.id === 'plano-cns').val = mCns[0];
  }

  if (normalizarTexto(textoBruto).includes('sulamerica')) {
    $('plano-operadora').value = 'SulAmérica';
  }

  let count = 0;
  mapa.forEach((item) => {
    if (item.val) {
      $(item.id).value = item.val;
      count++;
    }
  });
  return count;
}

async function salvarPlanoSaude() {
  const pessoa = $('plano-pessoa').value;
  const existenteMesmaPessoa = obterPlanoPorPessoa(pessoa);
  const id = $('plano-id').value || (existenteMesmaPessoa ? existenteMesmaPessoa.id : '');

  const btn = $('btn-salvar-plano');
  const iconOrig = btn ? btn.innerHTML : '';
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<span class="btn-spinner"></span>';
  }

  try {
    const payload = {
      pessoa,
      operadora: $('plano-operadora').value.trim() || 'SulAmérica',
      nome_completo: $('plano-nome-completo').value.trim(),
      plano: $('plano-nome').value.trim(),
      produto: $('plano-produto').value.trim(),
      numero_carteirinha: $('plano-numero').value.trim(),
      acomodacao: $('plano-acomodacao').value.trim(),
      cobertura: $('plano-cobertura').value.trim(),
      data_nascimento: $('plano-nascimento').value.trim(),
      codigo_empresa: $('plano-cod-empresa').value.trim(),
      nome_empresa: $('plano-nome-empresa').value.trim(),
      cns: $('plano-cns').value.trim()
    };

    const { error } = id
      ? await sb.from('planos_saude').update(payload).eq('id', id)
      : await sb.from('planos_saude').insert(payload);

    if (error) throw error;

    const idxPessoa = BENEFICIARIOS_PLANO.indexOf(pessoa);
    if (idxPessoa >= 0) indicePlanoAtual = idxPessoa;

    fecharModal('modal-plano-saude');
    showToast('Carteirinha salva com sucesso!');
    await carregarTodosOsDados();
  } catch (err) {
    showToast(err.message || 'Erro ao salvar carteirinha.');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = iconOrig;
    }
  }
}

async function excluirPlanoSaude() {
  const id = $('plano-id').value;
  if (!id) return;
  if (!await confirmarAcao('Deseja excluir esta carteirinha?')) return;
  await sb.from('planos_saude').delete().eq('id', id);
  fecharModal('modal-plano-saude');
  showToast('Carteirinha excluída.');
  await carregarTodosOsDados();
}

/* VISÃO GERAL */

function dataHoraTimestamp(item) {
  if (!item?.data) return 0;
  const hora = item.hora && item.hora.includes(':') ? item.hora : '23:59';
  return new Date(`${item.data}T${hora}:00`).getTime();
}

function parsearDataSaude(dataStr) {
  if (!dataStr) return null;
  if (dataStr.includes('-')) {
    const [a, m, d] = dataStr.split('-').map(Number);
    if (a && m && d) return { d, m, a };
  } else if (dataStr.includes('/')) {
    const [d, m, a] = dataStr.split('/').map(Number);
    if (a && m && d) return { d, m, a };
  }
  return null;
}

function formatarDataCurtaSaude(dataStr) {
  const p = parsearDataSaude(dataStr);
  if (!p) return formatarDataBR(dataStr);
  const dd = String(p.d).padStart(2, '0');
  const mm = String(p.m).padStart(2, '0');
  return p.a === new Date().getFullYear() ? `${dd}/${mm}` : `${dd}/${mm}/${p.a}`;
}

function rotuloContagemSaude(dataStr) {
  const p = parsearDataSaude(dataStr);
  if (!p) return '';
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  const alvo = new Date(p.a, p.m - 1, p.d);
  const diff = Math.round((alvo - hoje) / 86400000);
  if (diff === 0) return 'Hoje';
  if (diff === 1) return 'Amanhã';
  if (diff > 1) return `Em ${diff} dias`;
  return '';
}

function renderizarSaude(direcaoFiltro = 0) {
  const pessoasFixas = ['Todos', 'João', 'Ana B.', 'Melinda'];
  const pessoasSet = new Set(pessoasFixas);
  historicoSaude.forEach((s) => { if (s.pessoa) pessoasSet.add(s.pessoa); });
  if (!pessoasSet.has(filtroPessoaSaude)) filtroPessoaSaude = 'Todos';

  const pessoasArr = Array.from(pessoasSet);
  const chipsWrap = $('saude-person-chips');
  const chavePessoas = pessoasArr.join('|');

  // Só recria os botões se a lista de pessoas mudou (evita piscar a pílula elástica)
  if (chipsWrap.dataset.pessoasKey !== chavePessoas) {
    chipsWrap.dataset.pessoasKey = chavePessoas;
    chipsWrap.innerHTML = pessoasArr.map((p) => `
      <button type="button" class="person-chip ${filtroPessoaSaude === p ? 'active' : ''}" data-pessoa="${escHtml(p)}" onclick="filtrarPessoaSaude('${escHtml(p)}')">
        ${escHtml(p)}
      </button>
    `).join('');
  } else {
    chipsWrap.querySelectorAll('.person-chip').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.pessoa === filtroPessoaSaude);
    });
  }

  const agora = Date.now();
  const filtrados = filtroPessoaSaude === 'Todos'
    ? historicoSaude
    : historicoSaude.filter((s) => s.pessoa === filtroPessoaSaude);

  const proximos = filtrados
    .filter((s) => !s.concluido && dataHoraTimestamp(s) >= agora)
    .sort((a, b) => dataHoraTimestamp(a) - dataHoraTimestamp(b));

  const historico = filtrados
    .filter((s) => Boolean(s.concluido) || dataHoraTimestamp(s) < agora)
    .sort((a, b) => dataHoraTimestamp(b) - dataHoraTimestamp(a));

  const heroSaude = $('saude-hero-body');
  const alturaAntes = direcaoFiltro !== 0 ? heroSaude.offsetHeight : 0;
  const prox = proximos[0];

  const animHeroCls = direcaoFiltro > 0
    ? 'saude-swap-right'
    : (direcaoFiltro < 0 ? 'saude-swap-left' : '');

  if (prox) {
    const mapsUrl = prox.endereco ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(prox.endereco)}` : '';
    const countdown = rotuloContagemSaude(prox.data);
    const isMel = prox.pessoa === 'Melinda';
    const dataHoraTxt = `${formatarDataCurtaSaude(prox.data)}${prox.hora ? ` • ${escHtml(prox.hora)}` : ''}`;

    heroSaude.onclick = () => abrirModalDetalhesSaude(prox.id);
    heroSaude.classList.add('is-clickable');
    heroSaude.innerHTML = `
      <div class="saude-hero-inner ${animHeroCls}">
        <div class="saude-hero-top-sec">
          <div class="hero-saude-top">
            <span class="hero-saude-kicker">Próximo Compromisso</span>
            <span class="hero-period-chip ${isMel ? 'is-melinda' : ''}">${escHtml(prox.pessoa)}</span>
          </div>

          <div class="hero-saude-title">${escHtml(prox.titulo)}</div>

          ${prox.medico ? `
            <div class="saude-hero-sub-box">
              <svg class="saude-sub-icon" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                <circle cx="12" cy="7" r="4"></circle>
              </svg>
              <span class="saude-sub-text">${escHtml(prox.medico)}</span>
            </div>` : ''}
        </div>

        <div class="saude-hero-foot-sec">
          <div class="saude-hero-foot-left">
            <span class="saude-hero-date-txt">${dataHoraTxt}</span>
            ${countdown ? `<span class="saude-countdown-pill ${isMel ? 'is-melinda' : ''}">${escHtml(countdown)}</span>` : ''}
          </div>

          ${mapsUrl ? `
            <a class="hero-maps-pill" href="${mapsUrl}" target="_blank" rel="noopener" onclick="event.stopPropagation()">
              <svg viewBox="0 0 24 24"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>
              Ver rota
            </a>` : ''}
        </div>
      </div>
    `;
  } else {
    const isMelFiltro = filtroPessoaSaude === 'Melinda';
    heroSaude.onclick = null;
    heroSaude.classList.remove('is-clickable');
    heroSaude.innerHTML = `
      <div class="saude-hero-inner ${animHeroCls}">
        <div class="saude-hero-top-sec">
          <div class="hero-saude-top">
            <span class="hero-saude-kicker">Acompanhamento de Saúde</span>
            <span class="hero-period-chip ${isMelFiltro ? 'is-melinda' : ''}">${escHtml(filtroPessoaSaude)}</span>
          </div>
          <div class="hero-saude-title is-empty-title">Nenhum agendamento futuro</div>
        </div>
        <div class="saude-hero-foot-sec">
          <span class="saude-hero-empty-foot">Tudo em dia por aqui.</span>
        </div>
      </div>
    `;
  }

  // Transição suave de altura do Hero Card (evita salto brusco quando entra/sai o bloco do médico ou "Ver rota")
  if (alturaAntes > 0) {
    heroSaude.style.height = '';
    const alturaDepois = heroSaude.offsetHeight;
    if (alturaAntes !== alturaDepois) {
      heroSaude.style.height = `${alturaAntes}px`;
      heroSaude.style.overflow = 'hidden';
      void heroSaude.offsetHeight;
      heroSaude.style.transition = 'height 0.28s cubic-bezier(0.22, 1, 0.36, 1)';
      heroSaude.style.height = `${alturaDepois}px`;
      clearTimeout(heroSaude._hTimer);
      heroSaude._hTimer = setTimeout(() => {
        heroSaude.style.height = '';
        heroSaude.style.overflow = '';
        heroSaude.style.transition = '';
      }, 300);
    }
  }

  const listaProx = $('lista-saude-proximos');
  listaProx.innerHTML = proximos.length === 0
    ? `<p style="color:var(--text-muted); font-size:0.84rem; text-align:center; padding:16px 0;">Nenhuma consulta ou exame agendado.</p>`
    : proximos.map((s) => montarLinhaSaudeHTML(s, false)).join('');

  const histCountEl = $('saude-hist-count');
  if (histCountEl) histCountEl.textContent = historico.length > 0 ? `• ${historico.length}` : '';

  const listaHist = $('lista-saude-historico');
  listaHist.innerHTML = historico.length === 0
    ? `<p style="color:var(--text-muted); font-size:0.84rem; text-align:center; padding:16px 0;">Nenhum registro anterior encontrado.</p>`
    : historico.map((s) => montarLinhaSaudeHTML(s, true)).join('');

  if (direcaoFiltro !== 0) {
    const clsLista = direcaoFiltro > 0 ? 'saude-swap-right' : 'saude-swap-left';
    [listaProx, listaHist].forEach((el) => {
      el.classList.remove('saude-swap-right', 'saude-swap-left');
      void el.offsetWidth;
      el.classList.add(clsLista);
    });
  }
}

let _saudeUltimoSalvoId = null;
let _saudeDetReqId = 0;

function filtrarPessoaSaude(pessoa) {
  if (filtroPessoaSaude === pessoa) return;
  const chips = Array.from(document.querySelectorAll('#saude-person-chips .person-chip'));
  const idxAnt = chips.findIndex((b) => b.dataset.pessoa === filtroPessoaSaude);
  const idxNovo = chips.findIndex((b) => b.dataset.pessoa === pessoa);
  const direcao = (idxAnt >= 0 && idxNovo >= 0) ? (idxNovo > idxAnt ? 1 : -1) : 1;

  haptic(6);
  filtroPessoaSaude = pessoa;
  renderizarSaude(direcao);

  // Centraliza o chip ativo caso existam muitos pacientes na barra horizontal
  const chipAtivo = document.querySelector(`#saude-person-chips .person-chip[data-pessoa="${CSS.escape(pessoa)}"]`);
  chipAtivo?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
}

function montarLinhaSaudeHTML(s, isPast) {
  const dataStr = `${formatarDataCurtaSaude(s.data)}${s.hora ? ` ${escHtml(s.hora)}` : ''}`;
  const isMel = s.pessoa === 'Melinda';
  const isJustSaved = !isPast && _saudeUltimoSalvoId && String(s.id) === String(_saudeUltimoSalvoId);
  if (isJustSaved) _saudeUltimoSalvoId = null;

  return `
    <div class="health-row ${isPast ? 'is-past' : ''} ${isJustSaved ? 'is-just-saved' : ''}" data-saude-id="${s.id}">
      ${isPast ? `
        <span class="health-past-check" aria-hidden="true">
          <svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"></polyline></svg>
        </span>` : ''}
      <div class="health-row-main" onclick="abrirModalDetalhesSaude('${s.id}')">
        <div class="health-row-title">${escHtml(s.titulo)}</div>
        <div class="health-row-sub">
          <span>${dataStr}</span>
          <span>•</span>
          <span class="${isMel ? 'is-melinda-txt' : ''}">${escHtml(s.pessoa)}</span>
        </div>
      </div>

      <button type="button" class="kebab-btn" onclick="abrirAcoesSaude(event, '${s.id}')" aria-label="Mais opções">
        <svg viewBox="0 0 24 24">
          <circle cx="12" cy="5" r="1.8"></circle>
          <circle cx="12" cy="12" r="1.8"></circle>
          <circle cx="12" cy="19" r="1.8"></circle>
        </svg>
      </button>
    </div>
  `;
}

function abrirAcoesSaude(e, id) {
  e.stopPropagation();
  const s = historicoSaude.find((item) => item.id === id);
  if (!s) return;

  const acaoStatusLabel = s.concluido ? 'Reabrir' : 'Concluído';
  const proximoEstado = !s.concluido;
  const iconeStatus = s.concluido
    ? '<svg viewBox="0 0 24 24"><polyline points="1 4 1 10 7 10"></polyline><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"></path></svg>'
    : '<svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"></polyline></svg>';

  $('modal-saude-acoes-body').innerHTML = `
    <div class="detail-header" style="margin-bottom: 12px;">
      <div style="min-width:0;">
        <div class="detail-kicker">${escHtml(s.tipo)} • ${escHtml(s.pessoa)}</div>
        <h2 class="detail-title">${escHtml(s.titulo)}</h2>
      </div>
      <div class="modal-header-actions">
        <button type="button" class="modal-icon-btn" onclick="fecharModal('modal-saude-acoes')" title="Fechar" aria-label="Fechar">
          <svg viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
        </button>
      </div>
    </div>

    <div class="saude-actions-grid">
      <button type="button" class="saude-action-tile ${s.concluido ? '' : 'is-success'}" onclick="fecharModal('modal-saude-acoes'); alternarConcluidoSaude('${s.id}', ${proximoEstado})">
        <div class="saude-action-icon">${iconeStatus}</div>
        <span>${acaoStatusLabel}</span>
      </button>

      <button type="button" class="saude-action-tile" onclick="fecharModal('modal-saude-acoes'); abrirModalSaude('${s.id}')">
        <div class="saude-action-icon">
          <svg viewBox="0 0 24 24"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
        </div>
        <span>Editar</span>
      </button>

      <button type="button" class="saude-action-tile is-danger" onclick="fecharModal('modal-saude-acoes'); excluirSaude('${s.id}')">
        <div class="saude-action-icon">
          <svg viewBox="0 0 24 24"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path><path d="M10 11v6"></path><path d="M14 11v6"></path></svg>
        </div>
        <span>Excluir</span>
      </button>
    </div>
  `;

  haptic(8);
  $('modal-saude-acoes').classList.add('active');
}

async function alternarConcluidoSaude(id, concluir) {
  fecharTodosKebabs();
  const item = historicoSaude.find((s) => s.id === id);
  if (!item) return;
  const anterior = Boolean(item.concluido);

  item.concluido = concluir;
  renderizarSaude();
  if (typeof renderizarInicio === 'function') renderizarInicio();

  showToast(concluir ? 'Movido para o Histórico de Saúde.' : 'Agendamento reaberto.', async () => {
    item.concluido = anterior;
    renderizarSaude();
    if (typeof renderizarInicio === 'function') renderizarInicio();
    await sb.from('saude').update({ concluido: anterior }).eq('id', id);
    showToast('Ação desfeita.');
  });

  const { error } = await sb.from('saude').update({ concluido: concluir }).eq('id', id);
  if (error) {
    item.concluido = anterior;
    renderizarSaude();
    if (typeof renderizarInicio === 'function') renderizarInicio();
    showToast('Erro ao atualizar status.');
  }
}

function executarCtaDetalhesSaude(btn, id, concluir) {
  if (!btn || btn.dataset.ctaLock === '1') return;
  btn.dataset.ctaLock = '1';
  haptic(10);
  btn.classList.add('is-cta-pop');
  setTimeout(() => {
    fecharModal('modal-saude-detalhes');
    alternarConcluidoSaude(id, concluir);
  }, 170);
}

function formatarDataHumanaSaude(dataStr) {
  const p = parsearDataSaude(dataStr);
  if (!p) return formatarDataBR(dataStr);
  const dt = new Date(p.a, p.m - 1, p.d);
  const diasSem = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const meses = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  const dd = String(p.d).padStart(2, '0');
  const anoSuffix = p.a === new Date().getFullYear() ? '' : ` ${p.a}`;
  return `${diasSem[dt.getDay()]}, ${dd} ${meses[p.m - 1]}${anoSuffix}`;
}

function abrirModalDetalhesSaude(id) {
  const s = historicoSaude.find((item) => item.id === id);
  if (!s) return;

  const reqId = ++_saudeDetReqId;
  const anexos = Array.isArray(s.anexos) ? s.anexos : [];
  const mapsUrl = s.endereco ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(s.endereco)}` : '';
  const countdown = !s.concluido ? rotuloContagemSaude(s.data) : '';
  const dataHumana = `${formatarDataHumanaSaude(s.data)}${s.hora ? ` • ${escHtml(s.hora)}` : ''}`;

  const anexosPlaceholderHtml = anexos.length > 0
    ? `
      <div class="saude-det-att-block">
        <div class="saude-det-kicker">Anexos (${anexos.length})</div>
        <div class="attachments-strip" id="saude-det-att-strip">
          ${anexos.map(() => '<div class="att-thumb skeleton"></div>').join('')}
        </div>
      </div>`
    : '';

  const ctaCls = s.concluido ? 'is-reopen' : 'is-complete';
  const ctaIcon = s.concluido
    ? '<svg viewBox="0 0 24 24"><polyline points="1 4 1 10 7 10"></polyline><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"></path></svg>'
    : '<svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"></polyline></svg>';
  const ctaLabel = s.concluido ? 'Reabrir agendamento' : 'Marcar como realizada';

  $('modal-saude-detalhes-body').innerHTML = `
    <div class="detail-header saude-det-header">
      <div style="min-width:0;">
        <h2 class="detail-title saude-det-title">${escHtml(s.titulo)}</h2>
        <div class="saude-det-pills">
          <span class="saude-det-pill ${s.pessoa === 'Melinda' ? 'is-melinda' : ''}">${escHtml(s.pessoa)}</span>
          <span class="saude-det-pill">${escHtml(s.tipo)}</span>
          ${s.concluido
            ? '<span class="saude-det-pill is-done">Realizada</span>'
            : (countdown ? `<span class="saude-det-pill is-urgent ${s.pessoa === 'Melinda' ? 'is-melinda' : ''}">${escHtml(countdown)}</span>` : '')}
        </div>
      </div>
      <div class="modal-header-actions">
        <button type="button" class="modal-icon-btn" onclick="fecharModal('modal-saude-detalhes'); abrirModalSaude('${s.id}')" title="Editar" aria-label="Editar">
          <svg viewBox="0 0 24 24"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
        </button>
        <button type="button" class="modal-icon-btn danger" onclick="fecharModal('modal-saude-detalhes'); excluirSaude('${s.id}')" title="Excluir" aria-label="Excluir">
          <svg viewBox="0 0 24 24"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path><path d="M10 11v6"></path><path d="M14 11v6"></path></svg>
        </button>
        <button type="button" class="modal-icon-btn" onclick="fecharModal('modal-saude-detalhes')" title="Fechar" aria-label="Fechar">
          <svg viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
        </button>
      </div>
    </div>

    <div class="saude-det-card">
      <div class="saude-det-row">
        <span class="saude-det-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="18" rx="3"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
        </span>
        <div class="saude-det-info">
          <div class="saude-det-label">Data e horário</div>
          <div class="saude-det-val">${dataHumana}</div>
        </div>
      </div>

      ${s.medico ? `
        <div class="saude-det-row">
          <span class="saude-det-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>
          </span>
          <div class="saude-det-info">
            <div class="saude-det-label">Médico(a) / Clínica</div>
            <div class="saude-det-val">${escHtml(s.medico)}</div>
          </div>
        </div>` : ''}

      ${s.endereco ? `
        <div class="saude-det-row">
          <span class="saude-det-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>
          </span>
          <div class="saude-det-info">
            <div class="saude-det-label">Endereço</div>
            <div class="saude-det-val">${escHtml(s.endereco)}</div>
          </div>
          <a class="saude-det-maps-pill" href="${mapsUrl}" target="_blank" rel="noopener" onclick="event.stopPropagation()">
            <svg viewBox="0 0 24 24"><polygon points="3 11 22 2 13 21 11 13 3 11"></polygon></svg>
            Rotas
          </a>
        </div>` : ''}
    </div>

    ${s.obs ? `
      <div class="saude-det-obs-card">
        <div class="saude-det-kicker">Observações</div>
        <div class="saude-det-obs-text">${escHtml(s.obs)}</div>
      </div>` : ''}

    ${anexosPlaceholderHtml}

    <button type="button" class="saude-det-cta-btn ${ctaCls}" onclick="executarCtaDetalhesSaude(this, '${s.id}', ${!s.concluido})">
      ${ctaIcon}
      <span>${ctaLabel}</span>
    </button>
  `;

  $('modal-saude-detalhes').classList.add('active');

  if (anexos.length > 0) {
    Promise.all(anexos.map((p) => obterSignedUrl(p))).then((urls) => {
      if (reqId !== _saudeDetReqId) return;
      const strip = $('saude-det-att-strip');
      if (!strip) return;
      strip.innerHTML = anexos.map((p, idx) => {
        if (!urls[idx]) return '';
        if (isPdfPath(p)) {
          return `
            <a class="att-pdf-tile" href="${urls[idx]}" target="_blank" rel="noopener" title="Abrir PDF">
              <svg viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline></svg>
              <span>PDF</span>
            </a>`;
        }
        return `
          <div class="att-thumb is-loading-img" onclick="abrirLightboxPorPath('${escHtml(p)}')" title="Toque para ampliar">
            <img src="${urls[idx]}" alt="Anexo" onload="this.classList.add('is-loaded'); this.parentElement?.classList.remove('is-loading-img')" />
          </div>`;
      }).join('');
    });
  }
}

async function obterSignedUrl(path) {
  if (signedUrlCache[path]) return signedUrlCache[path];
  const { data, error } = await sb.storage.from(BUCKET_SAUDE).createSignedUrl(path, 3600);
  if (error || !data?.signedUrl) return '';
  signedUrlCache[path] = data.signedUrl;
  return data.signedUrl;
}

async function abrirLightboxPorPath(path) {
  const url = await obterSignedUrl(path);
  if (!url) return showToast('Não foi possível carregar a imagem.');
  $('lightbox-img').src = url;
  $('lightbox-download').href = url;
  $('lightbox').classList.add('active');
}

function fecharLightbox(e) {
  if (e && e.target && e.target.closest('.lightbox-bar, .lightbox-img')) return;
  $('lightbox').classList.remove('active');
  $('lightbox-img').src = '';
}

/* ========================================================================
   MODAL NOVO / EDITAR SAÚDE: PÍLULAS INLINE DE PACIENTE + DESCARTE SEGURO
   ======================================================================== */
const PESSOAS_PADRAO_SAUDE = ['João', 'Ana B.', 'Melinda'];
let _saudePessoaCustom = '';
let _saudeEditandoPessoaInline = false;
let _saudeSnapshotInicial = '';

function selecionarTipoSaudeModal(tipo) {
  $('saude-tipo').value = tipo;
  document.querySelectorAll('#saude-tipo-pills .saude-tipo-pill').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tipo === tipo);
  });
  haptic(6);
}

function renderizarPillsPessoaSaude(animarNova = false) {
  const wrap = $('saude-pessoa-pills');
  if (!wrap) return;
  const atual = $('saude-pessoa-select')?.value || 'João';

  let html = PESSOAS_PADRAO_SAUDE.map((p) => `
    <button type="button" class="saude-pessoa-pill ${atual === p ? 'active' : ''}" data-pessoa="${escHtml(p)}" onclick="selecionarPessoaSaudeModal('${escHtml(p)}')">
      ${escHtml(p)}
    </button>
  `).join('');

  if (_saudePessoaCustom) {
    const customAtiva = atual === _saudePessoaCustom;
    html += `
      <button type="button" class="saude-pessoa-pill is-custom ${customAtiva ? 'active' : ''} ${animarNova ? 'is-pop-in' : ''}" data-pessoa="${escHtml(_saudePessoaCustom)}" onclick="clicarPessoaCustomSaude()" title="Toque para remover">
        <span>${escHtml(_saudePessoaCustom)}</span>
        <svg class="saude-custom-x" viewBox="0 0 24 24" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
      </button>
    `;
  } else if (_saudeEditandoPessoaInline) {
    html += `
      <span class="saude-pessoa-inline-wrap">
        <input
          type="text"
          id="saude-pessoa-inline-input"
          class="saude-pessoa-inline-input"
          placeholder="Paciente..."
          maxlength="24"
          onkeydown="if(event.key==='Enter'){ event.preventDefault(); confirmarPessoaInlineSaude(); } else if(event.key==='Escape'){ cancelarPessoaInlineSaude(); }"
        />
        <button type="button" class="tag-inline-ok" onclick="confirmarPessoaInlineSaude()" title="Adicionar paciente" aria-label="Confirmar paciente">
          <svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"></polyline></svg>
        </button>
        <button type="button" class="tag-inline-cancel" onclick="cancelarPessoaInlineSaude()" title="Cancelar" aria-label="Cancelar">
          <svg viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
        </button>
      </span>
    `;
  } else {
    html += `
      <button type="button" class="saude-pessoa-add-btn" onclick="iniciarPessoaInlineSaude()" title="Outro paciente" aria-label="Outro paciente">
        <svg viewBox="0 0 24 24"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
      </button>
    `;
  }

  wrap.innerHTML = html;
}

function selecionarPessoaSaudeModal(pessoa) {
  _saudeEditandoPessoaInline = false;
  $('saude-pessoa-select').value = pessoa;
  haptic(6);
  renderizarPillsPessoaSaude(false);
}

function iniciarPessoaInlineSaude() {
  _saudeEditandoPessoaInline = true;
  haptic(8);
  renderizarPillsPessoaSaude(false);
  setTimeout(() => $('saude-pessoa-inline-input')?.focus(), 40);
}

function cancelarPessoaInlineSaude() {
  _saudeEditandoPessoaInline = false;
  window.fecharTecladoAtivo?.();
  haptic(6);
  renderizarPillsPessoaSaude(false);
}

function confirmarPessoaInlineSaude() {
  const input = $('saude-pessoa-inline-input');
  const nome = (input?.value || '').trim();
  if (!nome) {
    cancelarPessoaInlineSaude();
    return;
  }

  const existentePadrao = PESSOAS_PADRAO_SAUDE.find((p) => normalizarTexto(p) === normalizarTexto(nome));
  _saudeEditandoPessoaInline = false;

  if (existentePadrao) {
    _saudePessoaCustom = '';
    $('saude-pessoa-select').value = existentePadrao;
    haptic(8);
    renderizarPillsPessoaSaude(false);
  } else {
    _saudePessoaCustom = nome;
    $('saude-pessoa-select').value = nome;
    haptic(10);
    renderizarPillsPessoaSaude(true);
  }
  window.fecharTecladoAtivo?.();
}

function clicarPessoaCustomSaude() {
  haptic(8);
  const estavaAtiva = $('saude-pessoa-select')?.value === _saudePessoaCustom;
  _saudePessoaCustom = '';
  if (estavaAtiva) $('saude-pessoa-select').value = 'João';
  renderizarPillsPessoaSaude(false);
}

function obterSnapshotSaudeModal() {
  return JSON.stringify({
    tipo: $('saude-tipo')?.value || 'Consulta',
    pessoa: $('saude-pessoa-select')?.value || 'João',
    pessoaCustom: _saudePessoaCustom || '',
    pessoaDigitando: ($('saude-pessoa-inline-input')?.value || '').trim(),
    titulo: ($('saude-titulo')?.value || '').trim(),
    data: $('saude-data')?.value || '',
    hora: $('saude-hora')?.value || '',
    medico: ($('saude-medico')?.value || '').trim(),
    endereco: ($('saude-endereco')?.value || '').trim(),
    obs: ($('saude-obs')?.value || '').trim(),
    anexosExist: anexosExistentesModal.join('|'),
    anexosNovos: novosArquivosModal.length
  });
}

function temAlteracoesNaoSalvasSaude() {
  if (!$('modal-saude')?.classList.contains('active')) return false;
  return obterSnapshotSaudeModal() !== _saudeSnapshotInicial;
}

function tentarFecharModalSaude() {
  if (!$('modal-saude')?.classList.contains('active')) return;
  window.fecharTecladoAtivo?.();

  if (temAlteracoesNaoSalvasSaude()) {
    const isEdicao = Boolean($('saude-id')?.value);
    if ($('descartar-saude-titulo')) {
      $('descartar-saude-titulo').textContent = isEdicao ? 'Descartar alterações?' : 'Descartar registro?';
    }
    if ($('descartar-saude-msg')) {
      $('descartar-saude-msg').textContent = isEdicao
        ? 'As alterações feitas ainda não foram salvas e serão perdidas.'
        : 'Os dados preenchidos ainda não foram salvos e serão perdidos.';
    }
    haptic(10);
    $('modal-descartar-saude')?.classList.add('active');
    return;
  }

  _saudeEditandoPessoaInline = false;
  fecharModal('modal-saude');
}

function fecharModalDescartarSaude() {
  $('modal-descartar-saude')?.classList.remove('active');
}

function confirmarDescartarSaude() {
  fecharModalDescartarSaude();
  _saudeEditandoPessoaInline = false;
  fecharModal('modal-saude');
}

async function abrirModalSaude(id = null) {
  const item = id ? historicoSaude.find((s) => s.id === id) : null;
  $('modal-saude-titulo').textContent = item ? 'Editar Registro' : 'Novo Registro';
  $('saude-id').value = item ? item.id : '';
  $('btn-excluir-saude-modal')?.classList.toggle('hidden', !item);

  selecionarTipoSaudeModal(item ? (item.tipo || 'Consulta') : 'Consulta');

  _saudeEditandoPessoaInline = false;
  const pessoaInicial = item
    ? (item.pessoa || 'João')
    : (filtroPessoaSaude !== 'Todos' ? filtroPessoaSaude : 'João');

  if (PESSOAS_PADRAO_SAUDE.includes(pessoaInicial)) {
    _saudePessoaCustom = '';
    $('saude-pessoa-select').value = pessoaInicial;
  } else {
    _saudePessoaCustom = pessoaInicial;
    $('saude-pessoa-select').value = pessoaInicial;
  }
  renderizarPillsPessoaSaude(false);

  const hojeISO = new Date().toISOString().split('T')[0];
  $('saude-titulo').value = item ? item.titulo : '';
  $('saude-data').value = item ? item.data : hojeISO;
  $('saude-hora').value = item ? (item.hora || '') : '';
  $('saude-medico').value = item ? (item.medico || '') : '';
  $('saude-endereco').value = item ? (item.endereco || '') : '';
  $('saude-obs').value = item ? (item.obs || '') : '';

  anexosExistentesModal = item && Array.isArray(item.anexos) ? [...item.anexos] : [];
  anexosRemovidosModal = [];
  novosArquivosModal = [];
  if ($('saude-input-galeria')) $('saude-input-galeria').value = '';
  if ($('saude-input-camera')) $('saude-input-camera').value = '';
  if ($('saude-input-pdf')) $('saude-input-pdf').value = '';

  await renderizarPreviewAnexosModal();
  $('modal-saude').classList.add('active');
  _saudeSnapshotInicial = obterSnapshotSaudeModal();

  requestAnimationFrame(() => {
    window.atualizarSwapIndicadores?.(true);
    window.atualizarPlaceholdersPicker?.();
  });
}

const isPdfPath = (p) => String(p || '').toLowerCase().endsWith('.pdf');

function adicionarArquivosSaude(fileList) {
  if (!fileList || fileList.length === 0) return;
  Array.from(fileList).forEach((file) => {
    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (file.type.startsWith('image/') || isPdf) {
      const item = {
        file,
        isPdf,
        name: file.name,
        previewUrl: isPdf ? '' : URL.createObjectURL(file),
        status: 'loading'
      };
      novosArquivosModal.push(item);

      setTimeout(() => {
        if (!novosArquivosModal.includes(item)) return;
        item.status = 'done';
        haptic(8);
        renderizarPreviewAnexosModal();
        setTimeout(() => {
          if (!novosArquivosModal.includes(item)) return;
          item.status = 'ready';
          renderizarPreviewAnexosModal();
        }, 550);
      }, 900);
    }
  });
  if ($('saude-input-galeria')) $('saude-input-galeria').value = '';
  if ($('saude-input-camera')) $('saude-input-camera').value = '';
  if ($('saude-input-pdf')) $('saude-input-pdf').value = '';
  renderizarPreviewAnexosModal();
}

function removerAnexoExistente(idx) {
  const [removido] = anexosExistentesModal.splice(idx, 1);
  if (removido) anexosRemovidosModal.push(removido);
  renderizarPreviewAnexosModal();
}

function removerNovoArquivo(idx) {
  const [removido] = novosArquivosModal.splice(idx, 1);
  if (removido?.previewUrl) URL.revokeObjectURL(removido.previewUrl);
  renderizarPreviewAnexosModal();
}

async function renderizarPreviewAnexosModal() {
  const wrap = $('saude-anexos-wrap');
  const grid = $('saude-preview-grid');
  if (!grid) return;

  const total = anexosExistentesModal.length + novosArquivosModal.length;
  if (wrap) wrap.classList.toggle('hidden', total === 0);
  if (total === 0) {
    grid.innerHTML = '';
    return;
  }

  const svgX = '<svg viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>';
  let html = '';

  for (let i = 0; i < anexosExistentesModal.length; i++) {
    const path = anexosExistentesModal[i];
    if (isPdfPath(path)) {
      html += `
        <div class="preview-item" style="display:grid;place-items:center;background:var(--danger-soft);color:var(--danger);font-weight:800;font-size:0.72rem;">
          PDF
          <button type="button" class="preview-remove" onclick="removerAnexoExistente(${i})" aria-label="Remover">${svgX}</button>
        </div>`;
    } else {
      const url = await obterSignedUrl(path);
      html += `
        <div class="preview-item">
          <img src="${url}" alt="Anexo salvo" />
          <button type="button" class="preview-remove" onclick="removerAnexoExistente(${i})" aria-label="Remover">${svgX}</button>
        </div>`;
    }
  }

  novosArquivosModal.forEach((item, i) => {
    const overlayHtml = item.status === 'loading'
      ? '<div class="att-loading-overlay"><span class="att-mini-spinner"></span></div>'
      : (item.status === 'done'
        ? '<div class="att-loading-overlay is-done"><svg class="att-done-check" viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"></polyline></svg></div>'
        : '');

    if (item.isPdf) {
      html += `
        <div class="preview-item" style="display:grid;place-items:center;background:var(--danger-soft);color:var(--danger);font-weight:800;font-size:0.72rem;" title="${escHtml(item.name)}">
          PDF
          ${overlayHtml}
          <button type="button" class="preview-remove" onclick="removerNovoArquivo(${i})" aria-label="Remover">${svgX}</button>
        </div>`;
    } else {
      html += `
        <div class="preview-item">
          <img src="${item.previewUrl}" alt="Novo anexo" />
          ${overlayHtml}
          <button type="button" class="preview-remove" onclick="removerNovoArquivo(${i})" aria-label="Remover">${svgX}</button>
        </div>`;
    }
  });

  grid.innerHTML = html;
}

function comprimirArquivoImagem(file, maxLado = 1400) {
  return new Promise((resolve) => {
    if (!file.type.startsWith('image/')) return resolve(file);
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width, height } = img;
      if (width > maxLado || height > maxLado) {
        const ratio = Math.min(maxLado / width, maxLado / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      canvas.getContext('2d').drawImage(img, 0, 0, width, height);
      canvas.toBlob((blob) => {
        if (!blob) return resolve(file);
        resolve(new File([blob], file.name.replace(/\.[^.]+$/, '.jpg'), { type: 'image/jpeg' }));
      }, 'image/jpeg', 0.8);
    };
    img.onerror = () => { URL.revokeObjectURL(url); resolve(file); };
    img.src = url;
  });
}

function sinalizarErroCampoSaude(inputEl) {
  const row = inputEl?.closest('.saude-group-row, .saude-split-cell');
  if (!row) return;
  row.classList.remove('is-field-error');
  void row.offsetWidth;
  row.classList.add('is-field-error');
  haptic(14);
  clearTimeout(row._errTimer);
  row._errTimer = setTimeout(() => row.classList.remove('is-field-error'), 560);
}

async function salvarSaude() {
  // Se o usuário digitou o nome de um novo paciente na pílula inline mas clicou direto no salvar
  if (_saudeEditandoPessoaInline && ($('saude-pessoa-inline-input')?.value || '').trim()) {
    confirmarPessoaInlineSaude();
  }

  const titulo = $('saude-titulo').value.trim();
  const data = $('saude-data').value;
  if (!titulo) {
    sinalizarErroCampoSaude($('saude-titulo'));
    return showToast('Escolha o nome da consulta ou exame.');
  }
  if (!data) {
    sinalizarErroCampoSaude($('saude-data'));
    return showToast('Informe a data.');
  }

  const btn = $('btn-salvar-saude');
  const iconOrig = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = '<span class="btn-spinner"></span>';

  try {
    const id = $('saude-id').value;
    const pessoa = ($('saude-pessoa-select').value || 'João').trim();

    const novosPaths = await Promise.all(novosArquivosModal.map(async (item) => {
      const arquivoFinal = item.isPdf ? item.file : await comprimirArquivoImagem(item.file);
      const ext = item.isPdf ? 'pdf' : 'jpg';
      const path = `${currentUser.id}/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error: upErr } = await sb.storage.from(BUCKET_SAUDE).upload(path, arquivoFinal, {
        cacheControl: '3600',
        upsert: false
      });
      if (upErr) throw new Error('Falha ao enviar anexo.');
      return path;
    }));

    const pathsFinais = [...anexosExistentesModal, ...novosPaths];

    if (anexosRemovidosModal.length > 0) {
      await sb.storage.from(BUCKET_SAUDE).remove(anexosRemovidosModal).catch(() => {});
    }

    const payload = {
      tipo: $('saude-tipo').value,
      titulo,
      pessoa,
      data,
      hora: $('saude-hora').value || '',
      medico: $('saude-medico').value.trim(),
      endereco: $('saude-endereco').value.trim(),
      obs: $('saude-obs').value.trim(),
      anexos: pathsFinais
    };

    let salvoId = id;
    if (id) {
      const { error } = await sb.from('saude').update(payload).eq('id', id);
      if (error) throw error;
    } else {
      const { data: inserido, error } = await sb.from('saude').insert(payload).select('id').single();
      if (error) throw error;
      salvoId = inserido?.id || null;
    }

    _saudeUltimoSalvoId = salvoId;
    _saudeEditandoPessoaInline = false;
    fecharModal('modal-saude');
    showToast('Registro de saúde salvo!');
    await carregarTodosOsDados();

    // Rola suavemente para o topo para exibir o Hero atualizado inteiro
    window.scrollTo({ top: 0, behavior: 'smooth' });
    $('swipe-area')?.scrollTo({ top: 0, behavior: 'smooth' });
  } catch (err) {
    showToast(err.message || 'Erro ao salvar registro de saúde.');
  } finally {
    btn.disabled = false;
    btn.innerHTML = iconOrig;
  }
}

async function excluirSaudeDoModal() {
  window.fecharTecladoAtivo?.();
  const id = $('saude-id')?.value;
  if (!id) return;
  const ok = await excluirSaude(id);
  if (ok) {
    _saudeEditandoPessoaInline = false;
    fecharModal('modal-saude');
  }
}

async function excluirSaude(id) {
  if (!await confirmarAcao('Deseja excluir este registro de saúde e seus anexos?')) return false;
  const item = historicoSaude.find((s) => s.id === id);
  const cardEl = document.querySelector(`.health-row[data-saude-id="${id}"]`);

  await animarExclusaoElemento(cardEl);

  if (item && Array.isArray(item.anexos) && item.anexos.length > 0) {
    try { await sb.storage.from(BUCKET_SAUDE).remove(item.anexos); } catch {}
  }

  const { error } = await sb.from('saude').delete().eq('id', id);
  if (error) {
    showToast(error.message || 'Erro ao excluir registro de saúde.');
    return false;
  }

  historicoSaude = historicoSaude.filter((s) => s.id !== id);
  renderizarSaude();
  if (typeof renderizarInicio === 'function') renderizarInicio();
  showToast('Registro de saúde excluído.');
  return true;
}
