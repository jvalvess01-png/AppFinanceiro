/* ==========================================================================
   MÓDULO ANOTAÇÕES (MURAL, CHECKLIST R$, TAGS) & COMPRAS / DESEJOS
   ========================================================================== */

function formatarIntervaloNota(n) {
  const ini = n.data_inicio ? formatarDataBR(n.data_inicio) : '';
  const fim = n.data_fim ? formatarDataBR(n.data_fim) : '';
  if (ini && fim) return `${ini} até ${fim}`;
  if (ini) return `Início: ${ini}`;
  if (fim) return `Término: ${fim}`;
  return '';
}

let checklistModalTemp = [];
let reconhecimentoVoz = null;
let ditandoNota = false;

function tempoRelativoNota(iso) {
  if (!iso) return 'Recente';
  const diffDias = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  if (diffDias <= 0) return 'Hoje';
  if (diffDias === 1) return 'Ontem';
  if (diffDias < 30) return `Há ${diffDias} dias`;
  return new Date(iso).toLocaleDateString('pt-BR');
}

let filtroTagNota = 'Todas';

function filtrarTagNota(tag) {
  filtroTagNota = tag;
  renderizarAnotacoesPorAno();
}


async function alternarFixadaNota(notaId) {
  const nota = todasNotas.find((n) => n.id === notaId);
  if (!nota) return;
  const anterior = Boolean(nota.fixada);
  const novoEstado = !anterior;

  nota.fixada = novoEstado;
  renderizarAnotacoesPorAno();

  showToast(novoEstado ? 'Nota fixada no topo!' : 'Nota desafixada.', async () => {
    nota.fixada = anterior;
    renderizarAnotacoesPorAno();
    await sb.from('notas').update({ fixada: anterior }).eq('id', notaId);
    showToast('Ação desfeita.');
  });

  const { error } = await sb.from('notas').update({ fixada: novoEstado }).eq('id', notaId);
  if (error) {
    nota.fixada = anterior;
    renderizarAnotacoesPorAno();
    showToast('Erro ao fixar nota.');
  }
}

function formatarDataCurtaNota(iso) {
  if (!iso || !iso.includes('-')) return formatarDataBR(iso);
  const [a, m, d] = iso.split('-');
  const anoAtual = String(new Date().getFullYear());
  return a === anoAtual ? `${d}/${m}` : `${d}/${m}/${a.slice(-2)}`;
}

function renderizarAnotacoesPorAno() {
  const container = $('lista-notas');
  const chipsEl = $('notes-tag-chips');
  const busca = normalizarTexto($('notes-search-input')?.value || '');

  // Monta chips de tags automaticamente
  const tagsSet = new Set(['Todas']);
  todasNotas.forEach((n) => {
    if (Array.isArray(n.tags)) n.tags.forEach((t) => { if (t && t.trim()) tagsSet.add(t.trim()); });
  });
  if (!tagsSet.has(filtroTagNota)) filtroTagNota = 'Todas';

  if (chipsEl) {
    chipsEl.innerHTML = Array.from(tagsSet).map((t) => `
      <button type="button" class="person-chip ${filtroTagNota === t ? 'active' : ''}" onclick="filtrarTagNota('${escHtml(t)}')">
        ${escHtml(t)}
      </button>
    `).join('');
  }

  // Filtra por tag + busca e ordena fixadas primeiro
  const filtradas = todasNotas
    .filter((n) => {
      if (filtroTagNota !== 'Todas') {
        const tags = Array.isArray(n.tags) ? n.tags : [];
        if (!tags.includes(filtroTagNota)) return false;
      }
      if (!busca) return true;
      const tagsTxt = Array.isArray(n.tags) ? n.tags.join(' ') : '';
      const chkTxt = Array.isArray(n.checklist) ? n.checklist.map((c) => c.texto).join(' ') : '';
      return normalizarTexto(`${n.titulo} ${n.texto} ${tagsTxt} ${chkTxt}`).includes(busca);
    })
    .sort((a, b) => Number(Boolean(b.fixada)) - Number(Boolean(a.fixada)));

  if (filtradas.length === 0) {
    container.innerHTML = `<p style="grid-column:1/-1; color:var(--text-muted); font-size:0.86rem; text-align:center; padding:22px 0;">Nenhuma anotação encontrada.</p>`;
    return;
  }

  container.innerHTML = filtradas.map((n) => {
    const corClass = `note-bg-${n.cor || 'azul'}`;
    const tags = Array.isArray(n.tags) ? n.tags.filter(Boolean).slice(0, 2) : [];
    const checklistCompleto = Array.isArray(n.checklist) ? n.checklist : [];
    const checklist = checklistCompleto.slice(0, 4);
    const restantesChk = Math.max(0, checklistCompleto.length - 4);
    const totalValorChk = checklistCompleto.reduce((s, item) => s + parseValorBR(item.valor), 0);
    const intervalo = formatarIntervaloNota(n);
    const dataLabel = (n.data_inicio && n.data_fim)
     ? `${formatarDataCurtaNota(n.data_inicio)} – ${formatarDataCurtaNota(n.data_fim)}`
     : (n.data_inicio ? formatarDataCurtaNota(n.data_inicio) : (n.data_fim ? formatarDataCurtaNota(n.data_fim) : ''));

    return `
      <div class="recent-note-card ${corClass}" onclick="abrirModalNota('${n.id}')">
        <div class="recent-note-top">
          <div class="recent-note-title">${escHtml(n.titulo)}</div>
          <button type="button" class="note-pin-btn ${n.fixada ? 'pinned' : ''}" onclick="event.stopPropagation(); alternarFixadaNota('${n.id}')" title="${n.fixada ? 'Desafixar' : 'Fixar no topo'}" aria-label="Fixar nota">
            <svg viewBox="0 0 24 24"><path d="M12 17v5"></path><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"></path></svg>
          </button>
        </div>

        ${checklist.length > 0 ? `
          <div class="note-checklist">
            ${checklist.map((item, idx) => `
              <div class="note-chk-item ${item.feito ? 'done' : ''}" onclick="event.stopPropagation(); alternarChecklistNota('${n.id}', ${idx})">
                <div class="note-chk-box"><svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"></polyline></svg></div>
                <span style="flex:1; min-width:0;">${escHtml(item.texto)}</span>
                ${item.valor ? `<span class="note-chk-val">R$ ${escHtml(item.valor)}</span>` : ''}
              </div>
            `).join('')}
          </div>` : ''}

        ${(restantesChk > 0 || totalValorChk > 0) ? `
          <div class="note-chk-summary">
            ${restantesChk > 0 ? `<span>+${restantesChk} ${restantesChk === 1 ? 'item' : 'itens'}</span>` : '<span>Total</span>'}
            ${totalValorChk > 0 ? `<span class="note-chk-summary-val">${formatBRL(totalValorChk)}</span>` : ''}
          </div>` : ''}

        ${n.texto ? `<div class="recent-note-body">${escHtml(n.texto)}</div>` : ''}

        <div class="recent-note-footer">
          <div class="note-tags-row">
            ${tags.map((t) => `<span class="note-tag-pill">${escHtml(t)}</span>`).join('')}
          </div>
          <span class="note-date-label">${escHtml(dataLabel)}</span>
        </div>
      </div>`;
  }).join('');
}


async function alternarChecklistNota(notaId, idx) {
  const nota = todasNotas.find((n) => n.id === notaId);
  if (!nota || !Array.isArray(nota.checklist) || !nota.checklist[idx]) return;
  const novaLista = nota.checklist.map((c, i) => (i === idx ? { ...c, feito: !c.feito } : c));
  nota.checklist = novaLista;
  renderizarAnotacoesPorAno();
  await sb.from('notas').update({ checklist: novaLista }).eq('id', notaId);
}

function selecionarCorNota(cor) {
  $('nota-cor').value = cor;
  document.querySelectorAll('#nota-color-dots .color-dot-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.cor === cor);
  });
}

let tagsModalTemp = [];

function parseValorBR(str) {
  return parseFloat(String(str || '').replace(/\./g, '').replace(',', '.')) || 0;
}

function atualizarTotalChecklistModal() {
  const total = checklistModalTemp.reduce((s, item) => s + parseValorBR(item.valor), 0);
  const wrap = $('nota-checklist-total');
  if (!wrap) return;
  wrap.classList.toggle('hidden', total <= 0);
  $('nota-checklist-total-val').textContent = formatBRL(total);
}

function renderizarChecklistEditor() {
  const el = $('nota-checklist-editor');
  el.innerHTML = checklistModalTemp.map((item, idx) => `
    <div class="modal-chk-row">
      <input type="checkbox" ${item.feito ? 'checked' : ''} onchange="checklistModalTemp[${idx}].feito = this.checked" />
      <input type="text" class="soft-input chk-txt-input" value="${escHtml(item.texto)}" placeholder="Item da lista..." oninput="checklistModalTemp[${idx}].texto = this.value" />
      <div class="chk-val-wrap">
        <span class="chk-val-prefix">R$</span>
        <input type="text" class="chk-val-input" inputmode="numeric" value="${escHtml(item.valor || '')}" placeholder="0,00" oninput="formatarMoeda(this); checklistModalTemp[${idx}].valor = this.value; atualizarTotalChecklistModal()" />
      </div>
      <button type="button" class="icon-action-btn danger" style="width:32px;height:32px;" onclick="checklistModalTemp.splice(${idx},1); renderizarChecklistEditor()" aria-label="Remover item"><svg viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg></button>
    </div>
  `).join('');
  atualizarTotalChecklistModal();
}

function adicionarItemChecklistModal() {
  checklistModalTemp.push({ texto: '', valor: '', feito: false });
  renderizarChecklistEditor();
}

function renderizarTagsNotaModal() {
  const el = $('nota-tags-pills');
  if (!el) return;
  const pillsHtml = tagsModalTemp.map((tag, idx) => `
    <span class="tag-edit-pill">
      <svg viewBox="0 0 24 24"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"></path><line x1="7" y1="7" x2="7.01" y2="7"></line></svg>
      <span>${escHtml(tag)}</span>
      <button type="button" class="tag-remove-x" onclick="removerTagModal(${idx})" title="Remover tag" aria-label="Remover tag">
        <svg viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
      </button>
    </span>
  `).join('');

  el.innerHTML = `${pillsHtml}
    <button type="button" class="tag-add-btn" onclick="abrirModalNovaTag()">
      <svg viewBox="0 0 24 24"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
      Adicionar
    </button>`;
}

function removerTagModal(idx) {
  tagsModalTemp.splice(idx, 1);
  haptic(8);
  renderizarTagsNotaModal();
}

function abrirModalNovaTag() {
  $('nova-tag-input').value = '';
  const existentes = new Set();
  todasNotas.forEach((n) => {
    if (Array.isArray(n.tags)) n.tags.forEach((t) => { if (t && t.trim()) existentes.add(t.trim()); });
  });
  const disponiveis = Array.from(existentes).filter((t) => !tagsModalTemp.some((x) => normalizarTexto(x) === normalizarTexto(t)));

  const wrap = $('nova-tag-sugestoes-wrap');
  if (disponiveis.length > 0) {
    wrap.classList.remove('hidden');
    $('nova-tag-sugestoes').innerHTML = disponiveis.map((t) => `
      <button type="button" class="person-chip" onclick="adicionarTagDireta('${escHtml(t).replace(/'/g, "\\'")}')">${escHtml(t)}</button>
    `).join('');
  } else {
    wrap.classList.add('hidden');
  }

  $('modal-nova-tag').classList.add('active');
  setTimeout(() => $('nova-tag-input').focus(), 180);
}

function adicionarTagDireta(nome) {
  const limpo = String(nome || '').trim();
  if (!limpo) return;
  if (!tagsModalTemp.some((t) => normalizarTexto(t) === normalizarTexto(limpo))) {
    tagsModalTemp.push(limpo);
  }
  haptic(8);
  renderizarTagsNotaModal();
  fecharModal('modal-nova-tag');
}

function confirmarNovaTag() {
  const val = $('nova-tag-input').value.trim();
  if (!val) { $('nova-tag-input').focus(); return showToast('Digite o nome da tag.'); }
  adicionarTagDireta(val);
}

function abrirModalNota(id = null, modoRapido = 'texto') {
  pararDitadoNota();
  const nota = id ? todasNotas.find((n) => n.id === id) : null;
  $('modal-nota-titulo').textContent = nota ? 'Editar Anotação' : 'Nova Anotação';
  $('nota-id').value = nota ? nota.id : '';
  $('nota-inicio').value = nota ? (nota.data_inicio || '') : '';
  $('nota-fim').value = nota ? (nota.data_fim || '') : '';
  $('nota-titulo').value = nota ? nota.titulo : '';
  $('nota-texto').value = nota ? (nota.texto || '') : '';
  selecionarCorNota(nota?.cor || 'azul');

  tagsModalTemp = nota && Array.isArray(nota.tags) ? nota.tags.map((t) => String(t).trim()).filter(Boolean) : [];
  renderizarTagsNotaModal();

  checklistModalTemp = nota && Array.isArray(nota.checklist) ? nota.checklist.map((c) => ({ valor: '', ...c })) : [];
  renderizarChecklistEditor();

  $('btn-excluir-nota-modal').classList.toggle('hidden', !nota);
  $('modal-nota').classList.add('active');

  if (!nota && modoRapido === 'voz') {
    setTimeout(() => alternarDitadoNota(), 250);
  } else if (!nota && modoRapido === 'imagem') {
    setTimeout(() => $('nota-ocr-input').click(), 250);
  } else if (!nota && modoRapido === 'checklist') {
    adicionarItemChecklistModal();
    setTimeout(() => document.querySelector('#nota-checklist-editor .chk-txt-input')?.focus(), 220);
  }
}

function alternarDitadoNota() {
  if (ditandoNota) return pararDitadoNota();
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRec) return showToast('Seu navegador não suporta ditado por voz.');

  reconhecimentoVoz = new SpeechRec();
  reconhecimentoVoz.lang = 'pt-BR';
  reconhecimentoVoz.continuous = true;
  reconhecimentoVoz.interimResults = false;

  reconhecimentoVoz.onstart = () => {
    ditandoNota = true;
    $('btn-nota-voz').classList.add('recording');
    showToast('Ouvindo... pode falar.');
  };
  reconhecimentoVoz.onresult = (event) => {
    const ultimo = event.results[event.results.length - 1][0].transcript;
    const campo = $('nota-texto');
    campo.value = (campo.value ? campo.value + ' ' : '') + ultimo.trim();
  };
  reconhecimentoVoz.onerror = () => pararDitadoNota();
  reconhecimentoVoz.onend = () => pararDitadoNota();
  reconhecimentoVoz.start();
}

function pararDitadoNota() {
  if (reconhecimentoVoz) { try { reconhecimentoVoz.stop(); } catch {} }
  ditandoNota = false;
  if ($('btn-nota-voz')) $('btn-nota-voz').classList.remove('recording');
}

function iniciarDitadoBusca() {
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRec) return showToast('Busca por voz indisponível neste navegador.');
  const rec = new SpeechRec();
  rec.lang = 'pt-BR';
  $('btn-search-voice').classList.add('recording');
  rec.onresult = (e) => {
    $('notes-search-input').value = e.results[0][0].transcript;
    renderizarAnotacoesPorAno();
  };
  rec.onend = () => $('btn-search-voice').classList.remove('recording');
  rec.start();
}


async function lerTextoImagemNota(fileList) {
  if (!fileList || !fileList.length) return;
  showToast(window.Tesseract ? 'Lendo texto da imagem...' : 'Carregando leitor OCR...');
  try {
    await garantirTesseract();
    const res = await Tesseract.recognize(fileList[0], 'por');
    const txt = (res?.data?.text || '').trim();
    if (txt) {
      const campo = $('nota-texto');
      campo.value = (campo.value ? campo.value + '\n' : '') + txt;
      showToast('Texto extraído com sucesso!');
    } else {
      showToast('Nenhum texto identificado na imagem.');
    }
  } catch {
    showToast('Erro ao ler imagem.');
  } finally {
    $('nota-ocr-input').value = '';
  }
}

async function salvarNota() {
  pararDitadoNota();
  const id = $('nota-id').value;
  const agora = new Date();
  const mes = `${String(agora.getMonth() + 1).padStart(2, '0')}/${agora.getFullYear()}`;
  const checklist = checklistModalTemp
    .filter((c) => c.texto.trim().length > 0)
    .map((c) => ({ texto: c.texto.trim(), valor: (c.valor || '').trim(), feito: Boolean(c.feito) }));

  const payload = {
    mes,
    data_inicio: $('nota-inicio').value || '',
    data_fim: $('nota-fim').value || '',
    titulo: $('nota-titulo').value.trim() || 'Sem título',
    texto: $('nota-texto').value.trim(),
    cor: $('nota-cor').value || 'azul',
    tags: [...tagsModalTemp],
    checklist
  };
  const { error } = id ? await sb.from('notas').update(payload).eq('id', id) : await sb.from('notas').insert(payload);
  if (error) return showToast('Erro ao salvar anotação.');
  fecharModal('modal-nota');
  showToast('Anotação salva!');
  await carregarTodosOsDados($('seletor-mes').value);
}

async function excluirNotaDoModal() {
  const id = $('nota-id').value;
  if (!id || !await confirmarAcao('Deseja excluir esta anotação?')) return;
  await sb.from('notas').delete().eq('id', id);
  fecharModal('modal-nota');
  showToast('Anotação excluída.');
  await carregarTodosOsDados($('seletor-mes').value);
}

/* ========================================================================
   MÓDULO: ANOTAÇÕES + LISTA DE COMPRAS / DESEJOS (GRUPOS + DRAG HANDLE ⋮⋮)
   ======================================================================== */
function trocarSubAbaNotas(sub) {
  const mudou = sub !== subAbaNotas;
  subAbaNotas = sub;
  $('subtab-pessoais').classList.toggle('active', sub === 'pessoais');
  $('subtab-compras').classList.toggle('active', sub === 'compras');
  $('painel-notas-pessoais').classList.toggle('hidden', sub !== 'pessoais');
  $('painel-notas-compras').classList.toggle('hidden', sub !== 'compras');

  if (mudou) {
    const alvo = sub === 'compras' ? $('painel-notas-compras') : $('painel-notas-pessoais');
    aplicarAnimacaoDirecional(alvo, sub === 'compras' ? 'anim-slide-right' : 'anim-slide-left');
  }

  if (sub === 'compras') renderizarCompras();
}

function fecharWishDropdowns() {
  document.querySelectorAll('.wish-dd-wrap.open').forEach((el) => el.classList.remove('open'));
}

function toggleWishDropdown(e, tipo) {
  e.stopPropagation();
  const alvo = $(`wish-dd-${tipo}`);
  if (!alvo) return;
  const estavaAberto = alvo.classList.contains('open');
  fecharWishDropdowns();
  if (!estavaAberto) {
    alvo.classList.add('open');
    haptic(6);
  }
}

function filtrarPrioCompra(prio) {
  filtroPrioCompra = prio;
  fecharWishDropdowns();
  haptic(6);
  renderizarCompras();
}

let filtroGrupoCompra = 'Todos';

function obterGruposCompras() {
  const set = new Set(['Geral']);
  try {
    const salvos = JSON.parse(localStorage.getItem('gp_grupos_compras') || '[]');
    if (Array.isArray(salvos)) salvos.forEach((g) => { if (g && g.trim()) set.add(g.trim()); });
  } catch {}
  listaCompras.forEach((c) => { if (c.grupo && c.grupo.trim()) set.add(c.grupo.trim()); });
  return Array.from(set);
}

function filtrarGrupoCompra(grupo) {
  filtroGrupoCompra = grupo;
  fecharWishDropdowns();
  haptic(6);
  renderizarCompras();
}

function abrirModalNovoGrupoCompra() {
  $('novo-grupo-input').value = '';
  $('modal-novo-grupo').classList.add('active');
  setTimeout(() => $('novo-grupo-input').focus(), 180);
}

function salvarNovoGrupoCompra() {
  const nome = $('novo-grupo-input').value.trim();
  if (!nome) { $('novo-grupo-input').focus(); return showToast('Digite o nome do grupo.'); }

  const grupos = obterGruposCompras();
  if (!grupos.some((g) => normalizarTexto(g) === normalizarTexto(nome))) {
    grupos.push(nome);
    localStorage.setItem('gp_grupos_compras', JSON.stringify(grupos));
  }

  filtroGrupoCompra = nome;
  fecharModal('modal-novo-grupo');
  haptic(8);
  showToast(`Grupo "${nome}" criado!`);
  renderizarCompras();
}

function renderizarCompras() {
  const grupos = obterGruposCompras();
  if (filtroGrupoCompra !== 'Todos' && !grupos.includes(filtroGrupoCompra)) {
    filtroGrupoCompra = 'Todos';
  }

  const checkSvg = '<svg class="wish-dd-check" viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"></polyline></svg>';

  const menuGrupo = $('wish-dd-grupo-menu');
  if (menuGrupo) {
    menuGrupo.innerHTML = `
      <div class="wish-dd-header">Grupos</div>
      ${['Todos', ...grupos].map((g) => `
        <button type="button" class="wish-dd-item ${filtroGrupoCompra === g ? 'is-selected' : ''}" onclick="filtrarGrupoCompra('${escHtml(g).replace(/'/g, "\\'")}')">
          <span class="wish-dd-item-left">${escHtml(g)}</span>
          ${filtroGrupoCompra === g ? checkSvg : ''}
        </button>
      `).join('')}
      <div class="wish-dd-sep"></div>
      <button type="button" class="wish-dd-item wish-dd-add" onclick="fecharWishDropdowns(); abrirModalNovoGrupoCompra()">
        <span class="wish-dd-item-left">+ Novo grupo</span>
      </button>
    `;
  }
  $('btn-wish-grupo')?.classList.toggle('has-filter', filtroGrupoCompra !== 'Todos');
  $('dot-wish-grupo')?.classList.toggle('active', filtroGrupoCompra !== 'Todos');

  const menuPrio = $('wish-dd-prio-menu');
  if (menuPrio) {
    const prios = [
      { val: 'Todas', cor: '' },
      { val: 'Alta', cor: '#dc2626' },
      { val: 'Média', cor: '#d97706' },
      { val: 'Baixa', cor: '#64748b' }
    ];
    menuPrio.innerHTML = `
      <div class="wish-dd-header">Prioridade</div>
      ${prios.map((p) => `
        <button type="button" class="wish-dd-item ${filtroPrioCompra === p.val ? 'is-selected' : ''}" onclick="filtrarPrioCompra('${p.val}')">
          <span class="wish-dd-item-left">
            ${p.cor ? `<span class="wish-dd-dot" style="background:${p.cor};"></span>` : ''}
            ${p.val}
          </span>
          ${filtroPrioCompra === p.val ? checkSvg : ''}
        </button>
      `).join('')}
    `;
  }
  $('btn-wish-prio')?.classList.toggle('has-filter', filtroPrioCompra !== 'Todas');
  $('dot-wish-prio')?.classList.toggle('active', filtroPrioCompra !== 'Todas');

  const porGrupo = filtroGrupoCompra === 'Todos'
    ? listaCompras
    : listaCompras.filter((c) => (c.grupo || 'Geral') === filtroGrupoCompra);

  const pendentesTotal = porGrupo.filter((c) => !c.concluido).reduce((s, c) => s + Number(c.valor || 0), 0);
  const concluidosTotal = porGrupo.filter((c) => c.concluido).reduce((s, c) => s + Number(c.valor || 0), 0);

  $('wish-total-pendente').textContent = formatBRL(pendentesTotal);
  $('wish-total-concluido').textContent = formatBRL(concluidosTotal);

  const filtrados = filtroPrioCompra === 'Todas'
    ? porGrupo
    : porGrupo.filter((c) => c.prioridade === filtroPrioCompra);

  const pendentes = filtrados.filter((c) => !c.concluido);
  const concluidos = filtrados.filter((c) => c.concluido);

  const montarLinha = (c) => {
    const prioClass = c.prioridade === 'Alta' ? 'prio-alta' : (c.prioridade === 'Baixa' ? 'prio-baixa' : 'prio-media');
    const grupoItem = c.grupo || 'Geral';
    return `
      <div class="wish-row ${c.concluido ? 'is-done' : ''}" data-wish-id="${c.id}">
        ${!c.concluido ? `
          <div class="drag-handle" title="Arrastar para reordenar" onpointerdown="iniciarArrasteCompra(event, '${c.id}')">
            <svg viewBox="0 0 24 24">
              <circle cx="9" cy="6" r="1.6"></circle><circle cx="15" cy="6" r="1.6"></circle>
              <circle cx="9" cy="12" r="1.6"></circle><circle cx="15" cy="12" r="1.6"></circle>
              <circle cx="9" cy="18" r="1.6"></circle><circle cx="15" cy="18" r="1.6"></circle>
            </svg>
          </div>` : ''}
        <button type="button" class="wish-check ${c.concluido ? 'checked' : ''}" onclick="alternarConcluidoCompra('${c.id}', ${!c.concluido})" aria-label="Marcar como concluído">
          <svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"></polyline></svg>
        </button>
        <div class="wish-main" onclick="abrirModalCompra('${c.id}')">
          <div class="wish-title-row">
            <span class="wish-title">${escHtml(c.titulo)}</span>
            <span class="badge ${prioClass}">${escHtml(c.prioridade)}</span>
            ${filtroGrupoCompra === 'Todos' && grupoItem !== 'Geral' ? `<span class="badge wish-group-badge">${escHtml(grupoItem)}</span>` : ''}
          </div>
          <div class="wish-meta">
            ${Number(c.valor) > 0 ? `<span><strong>${formatBRL(c.valor)}</strong></span>` : ''}
            ${c.prazo ? `<span>Prazo: ${formatarDataBR(c.prazo)}</span>` : ''}
          </div>
        </div>
      </div>`;
  };

  $('lista-compras-pendentes').innerHTML = pendentes.length === 0
    ? `<p style="color:var(--text-muted); font-size:0.84rem; text-align:center; padding:16px 0;">Nenhum item pendente.</p>`
    : pendentes.map(montarLinha).join('');

  $('lista-compras-concluidas').innerHTML = concluidos.length === 0
    ? `<p style="color:var(--text-muted); font-size:0.84rem; text-align:center; padding:16px 0;">Nenhuma compra concluída ainda.</p>`
    : concluidos.map(montarLinha).join('');
}

function iniciarArrasteCompra(e, id) {
  if (e.button && e.button !== 0) return;

  const container = $('lista-compras-pendentes');
  const dropZone = container?.closest('.card');
  const row = container?.querySelector(`[data-wish-id="${id}"]`);
  if (!row || !dropZone) return;

  const startX = e.clientX;
  const startY = e.clientY;
  let lastX = startX;
  let lastY = startY;
  let arrasteAtivo = false;

  const cancelarContextMenu = (ev) => ev.preventDefault();

  const cancelarEspera = () => {
    clearTimeout(holdTimer);
    window.removeEventListener('pointermove', onHoldMove);
    window.removeEventListener('pointerup', cancelarEspera);
    window.removeEventListener('pointercancel', cancelarEspera);
    window.removeEventListener('scroll', cancelarEspera, true);
    window.removeEventListener('contextmenu', cancelarContextMenu);
  };

  const onHoldMove = (ev) => {
    lastX = ev.clientX;
    lastY = ev.clientY;
    if (Math.hypot(lastX - startX, lastY - startY) > 8) {
      cancelarEspera();
    }
  };

  const ativarArraste = () => {
    cancelarEspera();
    arrasteAtivo = true;
    haptic(18);

    const rect = row.getBoundingClientRect();
    const offsetX = lastX - rect.left;
    const offsetY = lastY - rect.top;
    const origNextSibling = row.nextElementSibling;

    document.body.classList.add('is-dragging-wish');

    const bloquearTouchScroll = (ev) => {
      if (arrasteAtivo) ev.preventDefault();
    };
    window.addEventListener('touchmove', bloquearTouchScroll, { passive: false });
    window.addEventListener('contextmenu', cancelarContextMenu);

    // Placeholder pontilhado na posição do card
    const placeholder = document.createElement('div');
    placeholder.className = 'wish-placeholder';
    placeholder.style.height = `${rect.height}px`;
    container.insertBefore(placeholder, row);

    // Eleva o card flutuando sobre a página
    row.classList.add('is-floating');
    row.style.width = `${rect.width}px`;
    row.style.left = `${rect.left}px`;
    row.style.top = `${rect.top}px`;
    row.style.transform = 'scale(1.03)';

    dropZone.classList.add('wish-drop-zone', 'is-drag-active');

    let estaFora = false;
    let scrollFrame = null;
    let lastClientY = lastY;

    const autoScroll = () => {
      const margem = 72;
      if (lastClientY < margem) window.scrollBy(0, -7);
      else if (lastClientY > window.innerHeight - margem) window.scrollBy(0, 7);
      scrollFrame = requestAnimationFrame(autoScroll);
    };
    scrollFrame = requestAnimationFrame(autoScroll);

    const moverPlaceholderComFLIP = (referencia) => {
      const irmaos = Array.from(container.querySelectorAll('.wish-row:not(.is-floating)'));
      const antes = new Map(irmaos.map((el) => [el, el.getBoundingClientRect().top]));

      if (referencia) container.insertBefore(placeholder, referencia);
      else container.appendChild(placeholder);

      irmaos.forEach((el) => {
        const dy = antes.get(el) - el.getBoundingClientRect().top;
        if (Math.abs(dy) > 1) {
          el.style.transition = 'none';
          el.style.transform = `translateY(${dy}px)`;
          el.offsetHeight;
          el.style.transition = 'transform 0.2s cubic-bezier(0.22, 1, 0.36, 1)';
          el.style.transform = '';
        }
      });
    };

    const onMove = (ev) => {
      lastClientY = ev.clientY;
      const dx = (ev.clientX - offsetX) - rect.left;
      const dy = (ev.clientY - offsetY) - rect.top;
      row.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(1.03)`;

      const zoneRect = dropZone.getBoundingClientRect();
      const tol = 24;
      estaFora = (
        ev.clientX < zoneRect.left - tol ||
        ev.clientX > zoneRect.right + tol ||
        ev.clientY < zoneRect.top - tol ||
        ev.clientY > zoneRect.bottom + tol
      );

      dropZone.classList.toggle('is-drag-outside', estaFora);
      row.classList.toggle('is-outside', estaFora);

      if (!estaFora) {
        const siblings = Array.from(container.querySelectorAll('.wish-row:not(.is-floating)'));
        const nextSibling = siblings.find((sib) => {
          const box = sib.getBoundingClientRect();
          return ev.clientY < box.top + box.height / 2;
        });
        if (nextSibling !== placeholder.nextElementSibling) {
          moverPlaceholderComFLIP(nextSibling || null);
        }
      }
    };

    const onUp = async () => {
      arrasteAtivo = false;
      cancelAnimationFrame(scrollFrame);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('touchmove', bloquearTouchScroll);
      window.removeEventListener('contextmenu', cancelarContextMenu);
      document.body.classList.remove('is-dragging-wish');

      // Se soltou fora, devolve o placeholder à posição original
      if (estaFora) {
        if (origNextSibling && origNextSibling.parentNode === container) {
          moverPlaceholderComFLIP(origNextSibling);
        } else {
          moverPlaceholderComFLIP(null);
        }
      }

      // Anima o card flutuante encaixando suavemente no destino
      const destino = placeholder.getBoundingClientRect();
      const targetDx = destino.left - rect.left;
      const targetDy = destino.top - rect.top;

      row.style.transition = 'transform 0.26s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.2s ease, box-shadow 0.2s ease';
      row.classList.remove('is-outside');
      row.style.transform = `translate3d(${targetDx}px, ${targetDy}px, 0) scale(1)`;

      await new Promise((r) => setTimeout(r, 260));

      dropZone.classList.remove('is-drag-active', 'is-drag-outside');
      row.classList.remove('is-floating');
      row.style.cssText = '';
      container.insertBefore(row, placeholder);
      placeholder.remove();

      if (estaFora) {
        haptic(6);
        return;
      }

      haptic(10);
      const idsOrdenados = Array.from(container.querySelectorAll('.wish-row')).map((el) => el.dataset.wishId);
      await Promise.all(idsOrdenados.map((itemId, idx) =>
        sb.from('compras_desejos').update({ ordem: idx }).eq('id', itemId)
      ));
      idsOrdenados.forEach((itemId, idx) => {
        const item = listaCompras.find((c) => c.id === itemId);
        if (item) item.ordem = idx;
      });
      listaCompras.sort((a, b) => (a.ordem || 0) - (b.ordem || 0));
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const tempoSegurar = e.pointerType === 'mouse' ? 180 : 320;
  const holdTimer = setTimeout(ativarArraste, tempoSegurar);

  window.addEventListener('pointermove', onHoldMove);
  window.addEventListener('pointerup', cancelarEspera);
  window.addEventListener('pointercancel', cancelarEspera);
  window.addEventListener('scroll', cancelarEspera, true);
  window.addEventListener('contextmenu', cancelarContextMenu);
}

function abrirModalCompra(id = null) {
  const item = id ? listaCompras.find((c) => c.id === id) : null;
  const grupos = obterGruposCompras();
  const grupoPadrao = item?.grupo || (filtroGrupoCompra !== 'Todos' ? filtroGrupoCompra : 'Geral');
  if (!grupos.includes(grupoPadrao)) grupos.push(grupoPadrao);

  $('compra-grupo').innerHTML = grupos.map((g) => `<option value="${escHtml(g)}">${escHtml(g)}</option>`).join('');
  $('compra-grupo').value = grupoPadrao;

  $('modal-compra-titulo').textContent = item ? 'Editar Item' : 'Novo Item';
  $('compra-id').value = item ? item.id : '';
  $('compra-titulo').value = item ? item.titulo : '';
  $('compra-prioridade').value = item ? item.prioridade : 'Média';
  $('compra-valor').value = item && Number(item.valor) > 0 ? Number(item.valor).toFixed(2).replace('.', ',') : '';
  $('compra-prazo').value = item ? (item.prazo || '') : '';
  $('compra-obs').value = item ? (item.obs || '') : '';
  $('btn-excluir-compra').classList.toggle('hidden', !item);
  $('modal-compra').classList.add('active');
}

async function salvarCompra() {
  const titulo = $('compra-titulo').value.trim();
  if (!titulo) { $('compra-titulo').focus(); return showToast('Informe o nome do item.'); }

  const id = $('compra-id').value;
  const valor = parseFloat(($('compra-valor').value || '').replace(/\./g, '').replace(',', '.')) || 0;
  const payload = {
    titulo,
    grupo: $('compra-grupo').value || 'Geral',
    prioridade: $('compra-prioridade').value,
    valor,
    prazo: $('compra-prazo').value || '',
    obs: $('compra-obs').value.trim()
  };

  const { error } = id
    ? await sb.from('compras_desejos').update(payload).eq('id', id)
    : await sb.from('compras_desejos').insert({ ...payload, ordem: listaCompras.length });

  if (error) return showToast('Erro ao salvar item.');
  fecharModal('modal-compra');
  showToast('Item salvo!');
  await carregarTodosOsDados();
}


async function alternarConcluidoCompra(id, concluido) {
  const item = listaCompras.find((c) => c.id === id);
  if (!item) return;
  const anterior = Boolean(item.concluido);

  item.concluido = concluido;
  renderizarCompras();

  showToast(concluido ? 'Compra concluída!' : 'Item movido para A Comprar.', async () => {
    item.concluido = anterior;
    renderizarCompras();
    await sb.from('compras_desejos').update({ concluido: anterior }).eq('id', id);
    showToast('Ação desfeita.');
  });

  const { error } = await sb.from('compras_desejos').update({ concluido }).eq('id', id);
  if (error) {
    item.concluido = anterior;
    renderizarCompras();
    showToast('Erro ao atualizar item.');
  }
}

async function excluirCompraModal() {
  const id = $('compra-id').value;
  if (!id || !await confirmarAcao('Deseja excluir este item da lista?')) return;
  await sb.from('compras_desejos').delete().eq('id', id);
  fecharModal('modal-compra');
  showToast('Item excluído.');
  await carregarTodosOsDados();
}

