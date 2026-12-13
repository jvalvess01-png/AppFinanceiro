/* ==========================================================================
   MÓDULO ANOTAÇÕES (GRUPOS EMPILHADOS, VOZ, ANEXOS, CHECKLIST R$, TAGS)
   ========================================================================== */

let checklistModalTemp = [];
let tagsModalTemp = [];
let notaAnexosExistentes = [];
let notaAnexosRemovidos = [];
let notaNovosAnexos = [];

let reconhecimentoVoz = null;
let ditandoNota = false;
let _vozTextoBase = '';
let _vozPararTimer = null;

let grupoNotaAberto = null;
let _pinGrupoAlvo = null;

function obterGruposFixadosNotas() {
  const meta = currentUser?.user_metadata?.pinned_note_groups;
  if (Array.isArray(meta)) return meta.map((g) => String(g).trim()).filter(Boolean);
  try {
    const local = JSON.parse(localStorage.getItem('gp_pinned_note_groups') || '[]');
    return Array.isArray(local) ? local : [];
  } catch {
    return [];
  }
}

async function salvarGruposFixadosNotas(lista) {
  const unicos = Array.from(new Set(lista.map((g) => String(g).trim()).filter(Boolean)));
  localStorage.setItem('gp_pinned_note_groups', JSON.stringify(unicos));
  if (currentUser) {
    currentUser.user_metadata = { ...(currentUser.user_metadata || {}), pinned_note_groups: unicos };
    sb.auth.updateUser({ data: { pinned_note_groups: unicos } }).catch(() => {});
  }
}

function formatarDataCurtaNota(iso) {
  if (!iso || !iso.includes('-')) return formatarDataBR(iso);
  const [a, m, d] = iso.split('-');
  const anoAtual = String(new Date().getFullYear());
  return a === anoAtual ? `${d}/${m}` : `${d}/${m}/${a.slice(-2)}`;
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

function abrirGrupoNota(tag) {
  grupoNotaAberto = tag;
  haptic(8);
  window._empilharHistorico?.();
  renderizarAnotacoesPorAno(true);
}

function fecharGrupoNota() {
  if (!grupoNotaAberto) return;
  grupoNotaAberto = null;
  haptic(6);
  renderizarAnotacoesPorAno(true);
}

function abrirModalPinGrupo(tag) {
  _pinGrupoAlvo = tag;
  const fixados = obterGruposFixadosNotas();
  const jaFixado = fixados.includes(tag);

  $('pin-grupo-titulo').textContent = jaFixado ? `Desafixar "${tag}"?` : `Fixar "${tag}" no topo?`;
  $('pin-grupo-msg').textContent = jaFixado
    ? 'Este grupo voltará para a ordem normal no mural.'
    : 'Este grupo ficará sempre em destaque no início do seu mural.';
  $('pin-grupo-confirm-btn').textContent = jaFixado ? 'Desafixar' : 'Fixar';

  haptic(14);
  $('modal-pin-grupo').classList.add('active');
}

function fecharModalPinGrupo() {
  $('modal-pin-grupo')?.classList.remove('active');
  _pinGrupoAlvo = null;
}

async function confirmarPinGrupo() {
  if (!_pinGrupoAlvo) return;
  const tag = _pinGrupoAlvo;
  const fixados = obterGruposFixadosNotas();
  const jaFixado = fixados.includes(tag);
  const novaLista = jaFixado ? fixados.filter((g) => g !== tag) : [tag, ...fixados];

  fecharModalPinGrupo();
  await salvarGruposFixadosNotas(novaLista);
  haptic(10);
  renderizarAnotacoesPorAno();
  showToast(jaFixado ? `Grupo "${tag}" desafixado.` : `Grupo "${tag}" fixado no topo!`);
}

function vincularLongPressGrupos() {
  document.querySelectorAll('#lista-notas .note-stack-card').forEach((card) => {
    const tag = card.dataset.groupTag;
    if (!tag) return;

    let timer = null;
    let startX = 0;
    let startY = 0;
    let segurou = false;

    const cancelar = () => {
      clearTimeout(timer);
      card.classList.remove('is-pressing');
    };

    card.addEventListener('pointerdown', (e) => {
      if (e.button && e.button !== 0) return;
      segurou = false;
      startX = e.clientX;
      startY = e.clientY;
      card.classList.add('is-pressing');
      timer = setTimeout(() => {
        segurou = true;
        card.classList.remove('is-pressing');
        abrirModalPinGrupo(tag);
      }, 450);
    });

    card.addEventListener('pointermove', (e) => {
      if (Math.hypot(e.clientX - startX, e.clientY - startY) > 8) cancelar();
    });

    card.addEventListener('pointerup', cancelar);
    card.addEventListener('pointercancel', cancelar);
    card.addEventListener('contextmenu', (e) => e.preventDefault());

    card.addEventListener('click', (e) => {
      if (segurou) {
        e.preventDefault();
        e.stopPropagation();
        segurou = false;
        return;
      }
      abrirGrupoNota(tag);
    });
  });
}

function montarCardNotaHTML(n, idxStagger = -1) {
  const corClass = `note-bg-${n.cor || 'azul'}`;
  const tags = Array.isArray(n.tags) ? n.tags.filter(Boolean).slice(0, 2) : [];
  const checklistCompleto = Array.isArray(n.checklist) ? n.checklist : [];
  const checklist = checklistCompleto.slice(0, 4);
  const restantesChk = Math.max(0, checklistCompleto.length - 4);
  const totalValorChk = checklistCompleto.reduce((s, item) => s + parseValorBR(item.valor), 0);
  const qtdAnexos = Array.isArray(n.anexos) ? n.anexos.length : 0;
  const dataLabel = (n.data_inicio && n.data_fim)
    ? `${formatarDataCurtaNota(n.data_inicio)} – ${formatarDataCurtaNota(n.data_fim)}`
    : (n.data_inicio ? formatarDataCurtaNota(n.data_inicio) : (n.data_fim ? formatarDataCurtaNota(n.data_fim) : ''));

  const staggerAttr = idxStagger >= 0 ? `style="--stagger:${Math.min(idxStagger, 6)}"` : '';
  const animCls = idxStagger >= 0 ? 'note-card-enter' : '';

  return `
    <div class="recent-note-card ${corClass} ${animCls}" ${staggerAttr} onclick="abrirModalNota('${n.id}')">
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
          ${qtdAnexos > 0 ? `
            <span class="note-att-badge" title="${qtdAnexos} anexo(s)">
              <svg viewBox="0 0 24 24"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"></path></svg>
              ${qtdAnexos}
            </span>` : ''}
        </div>
        ${dataLabel ? `<span class="note-date-label">${escHtml(dataLabel)}</span>` : ''}
      </div>
    </div>`;
}

function renderizarAnotacoesPorAno(animar = false) {
  const container = $('lista-notas');
  const groupBar = $('notes-group-bar');
  const busca = normalizarTexto($('notes-search-input')?.value || '');

  // 1. Modo busca: desempilha automaticamente e exibe todas as notas correspondentes
  if (busca) {
    if (groupBar) groupBar.classList.add('hidden');
    const filtradas = todasNotas
      .filter((n) => {
        const tagsTxt = Array.isArray(n.tags) ? n.tags.join(' ') : '';
        const chkTxt = Array.isArray(n.checklist) ? n.checklist.map((c) => c.texto).join(' ') : '';
        return normalizarTexto(`${n.titulo} ${n.texto} ${tagsTxt} ${chkTxt}`).includes(busca);
      })
      .sort((a, b) => Number(Boolean(b.fixada)) - Number(Boolean(a.fixada)));

    container.innerHTML = filtradas.length === 0
      ? `<p style="grid-column:1/-1; color:var(--text-muted); font-size:0.86rem; text-align:center; padding:22px 0;">Nenhuma anotação encontrada.</p>`
      : filtradas.map((n) => montarCardNotaHTML(n)).join('');
    return;
  }

  // 2. Modo grupo expandido: exibe apenas notas daquela tag + barra de voltar
  if (grupoNotaAberto) {
    const doGrupo = todasNotas
      .filter((n) => Array.isArray(n.tags) && n.tags.map((t) => String(t).trim()).includes(grupoNotaAberto))
      .sort((a, b) => Number(Boolean(b.fixada)) - Number(Boolean(a.fixada)));

    if (doGrupo.length === 0) {
      grupoNotaAberto = null;
    } else {
      const fixados = obterGruposFixadosNotas();
      const estaFixado = fixados.includes(grupoNotaAberto);
      if (groupBar) {
        groupBar.classList.remove('hidden');
        groupBar.innerHTML = `
          <button type="button" class="notes-group-back" onclick="fecharGrupoNota()">
            <svg viewBox="0 0 24 24"><polyline points="15 18 9 12 15 6"></polyline></svg>
            Voltar
          </button>
          <div class="notes-group-info">
            <span class="notes-group-name">${escHtml(grupoNotaAberto)}</span>
            <span class="notes-group-count">${doGrupo.length} ${doGrupo.length === 1 ? 'nota' : 'notas'}</span>
          </div>
          <button type="button" class="note-pin-btn ${estaFixado ? 'pinned' : ''}" onclick="abrirModalPinGrupo('${escHtml(grupoNotaAberto).replace(/'/g, "\\'")}')" title="${estaFixado ? 'Desafixar grupo' : 'Fixar grupo'}" aria-label="Fixar grupo">
            <svg viewBox="0 0 24 24"><path d="M12 17v5"></path><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"></path></svg>
          </button>
        `;
      }
      container.innerHTML = doGrupo.map((n, i) => montarCardNotaHTML(n, animar ? i : -1)).join('');
      return;
    }
  }

  // 3. Modo mural padrão: empilha tags com 2+ notas (multi-tag aparece em todos os seus grupos)
  if (groupBar) groupBar.classList.add('hidden');

  if (todasNotas.length === 0) {
    container.innerHTML = `<p style="grid-column:1/-1; color:var(--text-muted); font-size:0.86rem; text-align:center; padding:22px 0;">Nenhuma anotação criada ainda.</p>`;
    return;
  }

  const mapaTags = new Map();
  todasNotas.forEach((n) => {
    const tagsLimpas = Array.isArray(n.tags)
      ? Array.from(new Set(n.tags.map((t) => String(t).trim()).filter(Boolean)))
      : [];
    tagsLimpas.forEach((t) => {
      if (!mapaTags.has(t)) mapaTags.set(t, []);
      mapaTags.get(t).push(n);
    });
  });

  const gruposFixados = obterGruposFixadosNotas();
  const gruposEmpilhados = [];
  const tagsEmpilhadasSet = new Set();

  mapaTags.forEach((notasGrupo, tag) => {
    if (notasGrupo.length >= 2) {
      tagsEmpilhadasSet.add(tag);
      const ordenadas = [...notasGrupo].sort((a, b) => Number(Boolean(b.fixada)) - Number(Boolean(a.fixada)));
      gruposEmpilhados.push({
        tag,
        notas: ordenadas,
        fixado: gruposFixados.includes(tag)
      });
    }
  });

  gruposEmpilhados.sort((a, b) => {
    if (a.fixado !== b.fixado) return Number(b.fixado) - Number(a.fixado);
    return a.tag.localeCompare(b.tag, 'pt-BR');
  });

  // Cards individuais: notas sem tag OU notas que têm alguma tag com apenas 1 nota
  const notasIndividuais = todasNotas
    .filter((n) => {
      const tagsLimpas = Array.isArray(n.tags) ? n.tags.map((t) => String(t).trim()).filter(Boolean) : [];
      if (tagsLimpas.length === 0) return true;
      return tagsLimpas.some((t) => !tagsEmpilhadasSet.has(t));
    })
    .sort((a, b) => Number(Boolean(b.fixada)) - Number(Boolean(a.fixada)));

  let idxAnim = 0;

  const htmlGrupos = gruposEmpilhados.map((g) => {
    const principal = g.notas[0];
    const corClass = `note-bg-${principal?.cor || 'azul'}`;
    const previews = g.notas.slice(0, 3);
    const restantes = Math.max(0, g.notas.length - 3);
    const staggerAttr = animar ? `style="--stagger:${Math.min(idxAnim++, 6)}"` : '';
    const animCls = animar ? 'note-card-enter' : '';

    return `
      <div class="note-stack-card ${corClass} ${animCls}" ${staggerAttr} data-group-tag="${escHtml(g.tag)}">
        <div class="note-stack-top">
          <div class="note-stack-title">${escHtml(g.tag)}</div>
          ${g.fixado ? `
            <span class="note-stack-pin-badge" title="Grupo fixado">
              <svg viewBox="0 0 24 24"><path d="M12 17v5"></path><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"></path></svg>
            </span>` : ''}
        </div>

        <div class="note-stack-previews">
          ${previews.map((item) => `<div class="note-stack-preview-line">• ${escHtml(item.titulo)}</div>`).join('')}
          ${restantes > 0 ? `<div class="note-stack-more">+${restantes} ${restantes === 1 ? 'outra' : 'outras'}</div>` : ''}
        </div>

        <div class="note-stack-footer">
          <span class="note-stack-count">${g.notas.length} notas</span>
        </div>
      </div>`;
  }).join('');

  const htmlIndividuais = notasIndividuais.map((n) => montarCardNotaHTML(n, animar ? idxAnim++ : -1)).join('');

  container.innerHTML = htmlGrupos + htmlIndividuais;
  vincularLongPressGrupos();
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

function parseValorBR(str) {
  return parseFloat(String(str || '').replace(/\./g, '').replace(',', '.')) || 0;
}

let _notaStep = 1;
let _notaSnapshotInicial = '';

function animarAlturaModalNota(fnTroca, elAnimar = null, animCls = '') {
  const box = document.querySelector('#modal-nota .modal-box');
  const aberto = $('modal-nota')?.classList.contains('active');
  const hAntes = box && aberto ? box.offsetHeight : 0;

  fnTroca();

  const dispararSlide = () => {
    if (!elAnimar || !animCls) return;
    elAnimar.classList.remove('nota-swap-push', 'nota-swap-pop');
    void elAnimar.offsetWidth;
    elAnimar.classList.add(animCls);
  };

  if (box && hAntes > 0) {
    const hDepois = box.offsetHeight;
    if (Math.abs(hAntes - hDepois) > 4) {
      box.style.height = `${hAntes}px`;
      box.style.overflow = 'hidden';
      void box.offsetHeight;

      requestAnimationFrame(() => {
        box.style.transition = 'height 0.3s cubic-bezier(0.22, 1, 0.36, 1)';
        box.style.height = `${hDepois}px`;
        dispararSlide();
      });

      clearTimeout(box._notaHeightTimer);
      box._notaHeightTimer = setTimeout(() => {
        box.style.height = '';
        box.style.overflow = '';
        box.style.transition = '';
      }, 320);
      return;
    }
  }

  requestAnimationFrame(dispararSlide);
}

function obterChecklistValidoTemp() {
  return checklistModalTemp
    .filter((c) => String(c.texto || '').trim().length > 0 || String(c.valor || '').trim().length > 0)
    .map((c) => ({
      texto: String(c.texto || '').trim(),
      valor: String(c.valor || '').trim(),
      feito: Boolean(c.feito)
    }));
}

function obterSnapshotNotaAtual() {
  return JSON.stringify({
    titulo: ($('nota-titulo')?.value || '').trim(),
    texto: ($('nota-texto')?.value || '').trim(),
    inicio: $('nota-inicio')?.value || '',
    fim: $('nota-fim')?.value || '',
    cor: $('nota-cor')?.value || 'azul',
    tags: [...tagsModalTemp],
    checklist: obterChecklistValidoTemp(),
    anexosExistentes: [...notaAnexosExistentes],
    novosAnexos: notaNovosAnexos.length
  });
}

function temAlteracoesNaoSalvasNota() {
  if (!_notaSnapshotInicial) return false;
  return obterSnapshotNotaAtual() !== _notaSnapshotInicial;
}

function tentarFecharModalNota() {
  pararDitadoNota();
  window.fecharTecladoAtivo?.();
  if (temAlteracoesNaoSalvasNota()) {
    haptic(12);
    $('modal-descartar-nota')?.classList.add('active');
    return;
  }
  _notaStep = 1;
  fecharModal('modal-nota');
}

function fecharModalDescartarNota() {
  $('modal-descartar-nota')?.classList.remove('active');
}

function confirmarDescartarNota() {
  fecharModalDescartarNota();
  pararDitadoNota();
  _notaStep = 1;
  _notaSnapshotInicial = '';
  fecharModal('modal-nota');
}

function atualizarResumoChecklistCard() {
  const subEl = $('nota-chk-entry-sub');
  const btnEl = $('nota-chk-entry-btn');
  if (!subEl) return;

  const validos = obterChecklistValidoTemp();
  if (validos.length === 0) {
    subEl.textContent = 'Opcional • Adicionar itens ou orçamento';
    btnEl?.classList.remove('has-items');
    return;
  }

  const feitos = validos.filter((c) => c.feito).length;
  const total = validos.reduce((s, item) => s + parseValorBR(item.valor), 0);
  const partes = [`${feitos}/${validos.length} ${validos.length === 1 ? 'concluído' : 'concluídos'}`];
  if (total > 0) partes.push(formatBRL(total));

  subEl.textContent = partes.join(' • ');
  btnEl?.classList.add('has-items');
}

function atualizarTotalChecklistModal() {
  const validos = obterChecklistValidoTemp();
  const feitos = validos.filter((c) => c.feito).length;
  const total = validos.reduce((s, item) => s + parseValorBR(item.valor), 0);
  const wrap = $('nota-checklist-total');

  if (wrap) {
    wrap.classList.toggle('hidden', validos.length === 0 && total <= 0);
    if ($('nota-checklist-status')) {
      $('nota-checklist-status').textContent = `${feitos}/${validos.length} ${validos.length === 1 ? 'concluído' : 'concluídos'}`;
    }
    if ($('nota-checklist-total-val')) {
      $('nota-checklist-total-val').textContent = total > 0 ? `Total ${formatBRL(total)}` : '';
    }
  }
  atualizarResumoChecklistCard();
}

function renderizarChecklistEditor() {
  const el = $('nota-checklist-editor');
  if (!el) return;
  el.innerHTML = checklistModalTemp.map((item, idx) => `
    <div class="modal-chk-row">
      <input type="checkbox" ${item.feito ? 'checked' : ''} onchange="checklistModalTemp[${idx}].feito = this.checked; atualizarTotalChecklistModal()" />
      <input type="text" class="soft-input chk-txt-input" value="${escHtml(item.texto)}" placeholder="Item da lista..." oninput="checklistModalTemp[${idx}].texto = this.value; atualizarTotalChecklistModal()" />
      <div class="chk-val-wrap">
        <span class="chk-val-prefix">R$</span>
        <input type="text" class="chk-val-input" inputmode="numeric" value="${escHtml(item.valor || '')}" placeholder="0,00" oninput="formatarMoeda(this); checklistModalTemp[${idx}].valor = this.value; atualizarTotalChecklistModal()" />
      </div>
      <button type="button" class="nota-chk-remove-btn" onclick="checklistModalTemp.splice(${idx},1); renderizarChecklistEditor()" aria-label="Remover item">
        <svg viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
      </button>
    </div>
  `).join('');
  atualizarTotalChecklistModal();
}

function adicionarItemChecklistModal() {
  checklistModalTemp.push({ texto: '', valor: '', feito: false });
  haptic(6);
  renderizarChecklistEditor();
}

function abrirChecklistStepNota() {
  pararDitadoNota();
  const tecladoEstavaAberto = document.body.classList.contains('keyboard-open');
  window.fecharTecladoAtivo?.();

  const executar = () => {
    if (checklistModalTemp.length === 0) {
      checklistModalTemp.push({ texto: '', valor: '', feito: false });
    }
    renderizarChecklistEditor();

    const tituloAtual = ($('nota-titulo')?.value || '').trim();

    animarAlturaModalNota(() => {
      _notaStep = 2;
      if ($('nota-modal-kicker')) $('nota-modal-kicker').textContent = 'Anotações • Checklist';
      $('modal-nota-titulo').textContent = tituloAtual || 'Checklist';
      $('btn-nota-voltar')?.classList.remove('hidden');
      $('btn-nota-anexo-img')?.classList.add('hidden');
      $('btn-nota-anexo-pdf')?.classList.add('hidden');
      $('btn-excluir-nota-modal')?.classList.add('hidden');
      $('nota-step-1')?.classList.add('hidden');
      $('nota-step-2')?.classList.remove('hidden');
    }, $('nota-step-2'), 'nota-swap-push');

    haptic(8);
    window._empilharHistorico?.();
  };

  if (tecladoEstavaAberto) setTimeout(executar, 90);
  else executar();
}

function voltarParaNotaStep1() {
  window.fecharTecladoAtivo?.();

  checklistModalTemp = checklistModalTemp.filter(
    (c) => String(c.texto || '').trim().length > 0 || String(c.valor || '').trim().length > 0
  );
  atualizarResumoChecklistCard();

  const editando = Boolean($('nota-id')?.value);

  animarAlturaModalNota(() => {
    _notaStep = 1;
    if ($('nota-modal-kicker')) $('nota-modal-kicker').textContent = 'Anotações';
    $('modal-nota-titulo').textContent = editando ? 'Editar Anotação' : 'Nova Anotação';
    $('btn-nota-voltar')?.classList.add('hidden');
    $('btn-nota-anexo-img')?.classList.remove('hidden');
    $('btn-nota-anexo-pdf')?.classList.remove('hidden');
    $('btn-excluir-nota-modal')?.classList.toggle('hidden', !editando);
    $('nota-step-2')?.classList.add('hidden');
    $('nota-step-1')?.classList.remove('hidden');
  }, $('nota-step-1'), 'nota-swap-pop');

  haptic(6);
  requestAnimationFrame(() => window.atualizarPlaceholdersPicker?.());
}

function renderizarTagsNotaModal() {
  const el = $('nota-tags-pills');
  if (!el) return;
  const pillsHtml = tagsModalTemp.map((tag, idx) => `
    <span class="tag-edit-pill">
      <svg viewBox="0 0 24 24"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"></path><line x1="7" y1="7" x2="7.01" y2="7"></line></svg>
      <span>${escHtml(tag)}</span>
      <button type="button" class="tag-remove-x" onclick="event.stopPropagation(); removerTagModal(${idx})" title="Remover tag" aria-label="Remover tag">
        <svg viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
      </button>
    </span>
  `).join('');

  el.innerHTML = `${pillsHtml}
    <button type="button" class="tag-add-btn" onclick="event.stopPropagation(); abrirModalNovaTag()">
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
  window.fecharTecladoAtivo?.();
  const modal = $('modal-nova-tag');
  const input = $('nova-tag-input');
  if (!modal || !input) return;

  input.value = '';
  const existentes = new Set();
  (todasNotas || []).forEach((n) => {
    if (Array.isArray(n.tags)) {
      n.tags.forEach((t) => {
        const limpo = String(t || '').trim();
        if (limpo) existentes.add(limpo);
      });
    }
  });

  const disponiveis = Array.from(existentes).filter(
    (t) => !tagsModalTemp.some((x) => normalizarTexto(x) === normalizarTexto(t))
  );

  const wrap = $('nova-tag-sugestoes-wrap');
  const listaEl = $('nova-tag-sugestoes');
  if (wrap && listaEl) {
    if (disponiveis.length > 0) {
      wrap.classList.remove('hidden');
      listaEl.innerHTML = disponiveis.map((t) => `
        <button type="button" class="tag-sugestao-chip" onclick="adicionarTagDireta('${escHtml(t).replace(/'/g, "\\'")}')">${escHtml(t)}</button>
      `).join('');
    } else {
      wrap.classList.add('hidden');
      listaEl.innerHTML = '';
    }
  }

  haptic(8);
  modal.classList.add('active');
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

/* ANEXOS (FOTOS E PDFS) NA ANOTAÇÃO */
function adicionarAnexosNota(fileList) {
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
      notaNovosAnexos.push(item);

      setTimeout(() => {
        if (!notaNovosAnexos.includes(item)) return;
        item.status = 'done';
        haptic(8);
        renderizarPreviewAnexosNota();
        setTimeout(() => {
          if (!notaNovosAnexos.includes(item)) return;
          item.status = 'ready';
          renderizarPreviewAnexosNota();
        }, 550);
      }, 900);
    }
  });
  if ($('nota-input-img')) $('nota-input-img').value = '';
  if ($('nota-input-pdf')) $('nota-input-pdf').value = '';
  renderizarPreviewAnexosNota();
}

function removerAnexoExistenteNota(idx) {
  const [removido] = notaAnexosExistentes.splice(idx, 1);
  if (removido) notaAnexosRemovidos.push(removido);
  renderizarPreviewAnexosNota();
}

function removerNovoAnexoNota(idx) {
  const [removido] = notaNovosAnexos.splice(idx, 1);
  if (removido?.previewUrl) URL.revokeObjectURL(removido.previewUrl);
  renderizarPreviewAnexosNota();
}

async function renderizarPreviewAnexosNota() {
  const wrap = $('nota-anexos-wrap');
  const grid = $('nota-preview-grid');
  if (!wrap || !grid) return;

  const total = notaAnexosExistentes.length + notaNovosAnexos.length;
  wrap.classList.toggle('hidden', total === 0);
  if (total === 0) {
    grid.innerHTML = '';
    return;
  }

  const svgX = '<svg viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>';
  let html = '';

  for (let i = 0; i < notaAnexosExistentes.length; i++) {
    const path = notaAnexosExistentes[i];
    const url = await obterSignedUrl(path);
    if (isPdfPath(path)) {
      html += `
        <div class="preview-item" style="display:grid;place-items:center;background:var(--danger-soft);color:var(--danger);font-weight:800;font-size:0.72rem;">
          <a href="${url}" target="_blank" rel="noopener" style="color:inherit;text-decoration:none;width:100%;height:100%;display:grid;place-items:center;">PDF</a>
          <button type="button" class="preview-remove" onclick="removerAnexoExistenteNota(${i})" aria-label="Remover">${svgX}</button>
        </div>`;
    } else {
      html += `
        <div class="preview-item">
          <img src="${url}" alt="Anexo salvo" onclick="abrirLightboxPorPath('${escHtml(path)}')" style="cursor:pointer;" />
          <button type="button" class="preview-remove" onclick="removerAnexoExistenteNota(${i})" aria-label="Remover">${svgX}</button>
        </div>`;
    }
  }

  notaNovosAnexos.forEach((item, i) => {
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
          <button type="button" class="preview-remove" onclick="removerNovoAnexoNota(${i})" aria-label="Remover">${svgX}</button>
        </div>`;
    } else {
      html += `
        <div class="preview-item">
          <img src="${item.previewUrl}" alt="Novo anexo" />
          ${overlayHtml}
          <button type="button" class="preview-remove" onclick="removerNovoAnexoNota(${i})" aria-label="Remover">${svgX}</button>
        </div>`;
    }
  });

  grid.innerHTML = html;
}

async function abrirModalNota(id = null) {
  pararDitadoNota();
  _notaStep = 1;

  const nota = id ? todasNotas.find((n) => n.id === id) : null;
  if ($('nota-modal-kicker')) $('nota-modal-kicker').textContent = 'Anotações';
  $('modal-nota-titulo').textContent = nota ? 'Editar Anotação' : 'Nova Anotação';
  $('btn-nota-voltar')?.classList.add('hidden');
  $('btn-nota-anexo-img')?.classList.remove('hidden');
  $('btn-nota-anexo-pdf')?.classList.remove('hidden');
  $('nota-step-1')?.classList.remove('hidden');
  $('nota-step-2')?.classList.add('hidden');

  $('nota-id').value = nota ? nota.id : '';
  $('nota-inicio').value = nota ? (nota.data_inicio || '') : '';
  $('nota-fim').value = nota ? (nota.data_fim || '') : '';
  $('nota-titulo').value = nota ? nota.titulo : '';
  $('nota-texto').value = nota ? (nota.texto || '') : '';
  selecionarCorNota(nota?.cor || 'azul');

  // Pré-seleciona a tag do grupo aberto quando estiver criando nova nota dentro de um grupo
  if (nota) {
    tagsModalTemp = Array.isArray(nota.tags) ? nota.tags.map((t) => String(t).trim()).filter(Boolean) : [];
  } else {
    tagsModalTemp = grupoNotaAberto ? [grupoNotaAberto] : [];
  }
  renderizarTagsNotaModal();

  checklistModalTemp = nota && Array.isArray(nota.checklist) ? nota.checklist.map((c) => ({ valor: '', ...c })) : [];
  renderizarChecklistEditor();

  notaAnexosExistentes = nota && Array.isArray(nota.anexos) ? [...nota.anexos] : [];
  notaAnexosRemovidos = [];
  notaNovosAnexos = [];
  if ($('nota-input-img')) $('nota-input-img').value = '';
  if ($('nota-input-pdf')) $('nota-input-pdf').value = '';
  await renderizarPreviewAnexosNota();

  $('btn-excluir-nota-modal').classList.toggle('hidden', !nota);
  _notaSnapshotInicial = obterSnapshotNotaAtual();
  $('modal-nota').classList.add('active');

  requestAnimationFrame(() => window.atualizarPlaceholdersPicker?.());
}

/* CARD DE VOZ: SEGURAR PARA FALAR + TOQUE RÁPIDO CONTÍNUO */
function iniciarDitadoNota() {
  clearTimeout(_vozPararTimer);
  if (ditandoNota) return;

  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRec) return showToast('Seu navegador não suporta ditado por voz.');

  const campo = $('nota-texto');
  _vozTextoBase = campo ? campo.value.trim() : '';

  reconhecimentoVoz = new SpeechRec();
  reconhecimentoVoz.lang = 'pt-BR';
  reconhecimentoVoz.continuous = true;
  reconhecimentoVoz.interimResults = true;

  reconhecimentoVoz.onstart = () => {
    ditandoNota = true;
    $('btn-nota-voz')?.classList.add('recording');
    if ($('nota-voice-label')) $('nota-voice-label').textContent = 'Ouvindo';
    haptic(10);
  };

  reconhecimentoVoz.onresult = (event) => {
    let finalTxt = '';
    let interimTxt = '';
    for (let i = 0; i < event.results.length; i++) {
      const trecho = event.results[i][0].transcript;
      if (event.results[i].isFinal) finalTxt += trecho + ' ';
      else interimTxt += trecho;
    }
    const transcrito = (finalTxt + interimTxt).trim();
    if (campo) {
      campo.value = [_vozTextoBase, transcrito].filter(Boolean).join(_vozTextoBase ? ' ' : '');
    }
  };

  reconhecimentoVoz.onerror = () => pararDitadoNota();
  reconhecimentoVoz.onend = () => {
    ditandoNota = false;
    $('btn-nota-voz')?.classList.remove('recording');
    if ($('nota-voice-label')) $('nota-voice-label').textContent = 'Falar';
  };

  try { reconhecimentoVoz.start(); } catch {}
}

function pararDitadoNota() {
  clearTimeout(_vozPararTimer);
  if (reconhecimentoVoz) { try { reconhecimentoVoz.stop(); } catch {} }
  ditandoNota = false;
  $('btn-nota-voz')?.classList.remove('recording');
  if ($('nota-voice-label')) $('nota-voice-label').textContent = 'Falar';
}

(function initVoiceCardGestures() {
  const btn = $('btn-nota-voz');
  if (!btn) return;

  let pressStart = 0;
  let estavaGravandoAoTocar = false;

  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    pressStart = Date.now();
    estavaGravandoAoTocar = ditandoNota;
    if (!ditandoNota) iniciarDitadoNota();
  });

  const finalizarToque = (e) => {
    if (!pressStart) return;
    e.stopPropagation();
    const duracao = Date.now() - pressStart;
    pressStart = 0;

    if (estavaGravandoAoTocar) {
      pararDitadoNota();
      return;
    }
    // Se segurou por mais de 320ms, para automaticamente com folga de 350ms para não cortar a última palavra
    if (duracao >= 320) {
      _vozPararTimer = setTimeout(() => pararDitadoNota(), 350);
    }
  };

  btn.addEventListener('pointerup', finalizarToque);
  btn.addEventListener('pointercancel', finalizarToque);
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
})();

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

async function salvarNota() {
  pararDitadoNota();
  const id = $('nota-id').value;
  const btn = $('btn-salvar-nota');
  const iconOrig = btn ? btn.innerHTML : '';
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<span class="btn-spinner"></span>';
  }

  try {
    const novosPaths = await Promise.all(notaNovosAnexos.map(async (item) => {
      const arquivoFinal = item.isPdf ? item.file : await comprimirArquivoImagem(item.file);
      const ext = item.isPdf ? 'pdf' : 'jpg';
      const path = `${currentUser.id}/nota_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error: upErr } = await sb.storage.from(BUCKET_SAUDE).upload(path, arquivoFinal, {
        cacheControl: '3600',
        upsert: false
      });
      if (upErr) throw new Error('Falha ao enviar anexo.');
      return path;
    }));

    const anexosFinais = [...notaAnexosExistentes, ...novosPaths];

    if (notaAnexosRemovidos.length > 0) {
      await sb.storage.from(BUCKET_SAUDE).remove(notaAnexosRemovidos).catch(() => {});
    }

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
      checklist,
      anexos: anexosFinais
    };

    const { error } = id ? await sb.from('notas').update(payload).eq('id', id) : await sb.from('notas').insert(payload);
    if (error) throw error;

    fecharModal('modal-nota');
    showToast('Anotação salva!');
    await carregarTodosOsDados($('seletor-mes').value);
  } catch (err) {
    showToast(err.message || 'Erro ao salvar anotação.');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = iconOrig;
    }
  }
}

async function excluirNotaDoModal() {
  const id = $('nota-id').value;
  if (!id || !await confirmarAcao('Deseja excluir esta anotação?')) return;
  const nota = todasNotas.find((n) => n.id === id);
  if (nota && Array.isArray(nota.anexos) && nota.anexos.length > 0) {
    try { await sb.storage.from(BUCKET_SAUDE).remove(nota.anexos); } catch {}
  }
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
    const grupoItem = (c.grupo || 'Geral').trim();
    const mostrarGrupo = filtroGrupoCompra === 'Todos' && grupoItem !== 'Geral';
    const dataCurta = c.prazo ? formatarDataCurtaNota(c.prazo) : '';
    const subTexto = [mostrarGrupo ? grupoItem : '', dataCurta].filter(Boolean).join(' • ');

    const prioDot = !c.concluido && (c.prioridade === 'Alta' || c.prioridade === 'Média')
      ? `<span class="wish-prio-dot ${c.prioridade === 'Alta' ? 'is-alta' : 'is-media'}" title="Prioridade ${escHtml(c.prioridade)}"></span>`
      : '';

    return `
      <div class="wish-row ${c.concluido ? 'is-done' : ''}" data-wish-id="${c.id}">
        ${!c.concluido ? `
          <div class="drag-handle" title="Arrastar para reordenar" onpointerdown="iniciarArrasteCompra(event, '${c.id}')">
            <svg viewBox="0 0 24 24">
              <circle cx="9" cy="6" r="1.5"></circle><circle cx="15" cy="6" r="1.5"></circle>
              <circle cx="9" cy="12" r="1.5"></circle><circle cx="15" cy="12" r="1.5"></circle>
              <circle cx="9" cy="18" r="1.5"></circle><circle cx="15" cy="18" r="1.5"></circle>
            </svg>
          </div>` : ''}
        <button type="button" class="wish-check ${c.concluido ? 'checked' : ''}" onclick="alternarConcluidoCompra('${c.id}', ${!c.concluido})" aria-label="Marcar como concluído">
          <svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"></polyline></svg>
        </button>
        <div class="wish-main" onclick="abrirModalCompra('${c.id}')">
          <div class="wish-title-row">
            ${prioDot}
            <span class="wish-title">${escHtml(c.titulo)}</span>
          </div>
          ${subTexto ? `<div class="wish-meta">${escHtml(subTexto)}</div>` : ''}
        </div>
        ${Number(c.valor) > 0 ? `<div class="wish-val" onclick="abrirModalCompra('${c.id}')">${formatBRL(c.valor)}</div>` : ''}
      </div>`;
  };

  $('lista-compras-pendentes').innerHTML = pendentes.length === 0
    ? `<p style="color:var(--text-muted); font-size:0.84rem; text-align:center; padding:18px 0;">Nenhum item pendente.</p>`
    : pendentes.map(montarLinha).join('');

  const doneCard = $('wish-done-card');
  const doneCount = $('wish-done-count');
  if (doneCard) doneCard.classList.toggle('hidden', concluidos.length === 0);
  if (doneCount) doneCount.textContent = concluidos.length > 0 ? `• ${concluidos.length}` : '';

  $('lista-compras-concluidas').innerHTML = concluidos.map(montarLinha).join('');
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
    const startScrollX = window.scrollX;
    const startScrollY = window.scrollY;
    const origNextSibling = row.nextElementSibling;

    document.body.classList.add('is-dragging-wish');

    const bloquearTouchScroll = (ev) => {
      if (arrasteAtivo) ev.preventDefault();
    };
    window.addEventListener('touchmove', bloquearTouchScroll, { passive: false });
    window.addEventListener('contextmenu', cancelarContextMenu);

    // Placeholder pontilhado na posição original do card
    const placeholder = document.createElement('div');
    placeholder.className = 'wish-placeholder';
    placeholder.style.height = `${rect.height}px`;
    container.insertBefore(placeholder, row);

    // Eleva o card exatamente onde está (compensa ancestrais com transform/animação)
    row.classList.add('is-floating');
    row.style.width = `${rect.width}px`;
    row.style.left = `${rect.left}px`;
    row.style.top = `${rect.top}px`;
    row.style.transform = 'none';

    const actual = row.getBoundingClientRect();
    const corrX = actual.left - rect.left;
    const corrY = actual.top - rect.top;
    if (Math.abs(corrX) > 0.5 || Math.abs(corrY) > 0.5) {
      row.style.left = `${rect.left - corrX}px`;
      row.style.top = `${rect.top - corrY}px`;
    }
    row.style.transform = 'scale(1.02)';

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
      const scrollCompX = Math.abs(corrX) > 0.5 ? (window.scrollX - startScrollX) : 0;
      const scrollCompY = Math.abs(corrY) > 0.5 ? (window.scrollY - startScrollY) : 0;
      const dx = (ev.clientX - offsetX) - rect.left + scrollCompX;
      const dy = (ev.clientY - offsetY) - rect.top + scrollCompY;
      row.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(1.02)`;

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

      if (estaFora) {
        if (origNextSibling && origNextSibling.parentNode === container) {
          moverPlaceholderComFLIP(origNextSibling);
        } else {
          moverPlaceholderComFLIP(null);
        }
      }

      const destino = placeholder.getBoundingClientRect();
      const scrollCompX = Math.abs(corrX) > 0.5 ? (window.scrollX - startScrollX) : 0;
      const scrollCompY = Math.abs(corrY) > 0.5 ? (window.scrollY - startScrollY) : 0;
      const targetDx = (destino.left - rect.left) + scrollCompX;
      const targetDy = (destino.top - rect.top) + scrollCompY;

      row.style.transition = 'transform 0.24s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.2s ease, box-shadow 0.2s ease';
      row.classList.remove('is-outside');
      row.style.transform = `translate3d(${targetDx}px, ${targetDy}px, 0) scale(1)`;

      await new Promise((r) => setTimeout(r, 240));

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

function registrarGrupoCompraLocal(nome) {
  const limpo = String(nome || '').trim();
  if (!limpo) return;
  const grupos = obterGruposCompras();
  if (!grupos.some((g) => normalizarTexto(g) === normalizarTexto(limpo))) {
    grupos.push(limpo);
    localStorage.setItem('gp_grupos_compras', JSON.stringify(grupos));
  }
}

function selecionarPrioridadeCompra(prio) {
  $('compra-prioridade').value = prio;
  document.querySelectorAll('#compra-prio-pills .prio-pill').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.prio === prio);
  });
  haptic(6);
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
  selecionarPrioridadeCompra(item ? (item.prioridade || 'Média') : 'Média');
  $('compra-valor').value = item && Number(item.valor) > 0
    ? Number(item.valor).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : '';
  $('compra-prazo').value = item ? (item.prazo || '') : '';
  $('compra-obs').value = item ? (item.obs || '') : '';
  $('btn-excluir-compra').classList.toggle('hidden', !item);
  $('modal-compra').classList.add('active');

  requestAnimationFrame(() => window.atualizarSwapIndicadores?.(true));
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

