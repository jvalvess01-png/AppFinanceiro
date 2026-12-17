/* ==========================================================================
   MÓDULO ANOTAÇÕES (GRID SIMÉTRICO, VOZ, ANEXOS, CHECKLIST R$, TAGS E COMPRAS)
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

let modoReordenarNotas = false;
let _arrasteNotaAtivo = false;
let filtroTagNota = 'Todas';
let _ultimasChavesMural = [];

function obterOrdemMuralNotas() {
  const meta = currentUser?.user_metadata?.notes_mural_order;
  if (Array.isArray(meta) && meta.length > 0) return meta.map(String);
  try {
    const local = JSON.parse(localStorage.getItem('gp_notes_mural_order') || '[]');
    return Array.isArray(local) ? local.map(String) : [];
  } catch {
    return [];
  }
}

function salvarOrdemMuralNotas(listaChaves) {
  const unicos = Array.from(new Set(listaChaves.map(String).filter(Boolean)));
  localStorage.setItem('gp_notes_mural_order', JSON.stringify(unicos));
  if (currentUser) {
    currentUser.user_metadata = { ...(currentUser.user_metadata || {}), notes_mural_order: unicos };
    sb.auth.updateUser({ data: { notes_mural_order: unicos } }).catch(() => {});
  }
}

function ordenarItensMural(itens) {
  const ordemSalva = obterOrdemMuralNotas();
  const mapaIdx = new Map(ordemSalva.map((k, i) => [k, i]));

  return [...itens].sort((a, b) => {
    if (a.fixado !== b.fixado) return Number(b.fixado) - Number(a.fixado);
    const idxA = mapaIdx.has(a.key) ? mapaIdx.get(a.key) : Number.MAX_SAFE_INTEGER;
    const idxB = mapaIdx.has(b.key) ? mapaIdx.get(b.key) : Number.MAX_SAFE_INTEGER;
    if (idxA !== idxB) return idxA - idxB;
    return a.fallbackSort.localeCompare(b.fallbackSort, 'pt-BR');
  });
}

function obterChavesVisiveisOrdenadas() {
  return [..._ultimasChavesMural];
}

function mesclarOrdemMural(novasVisiveis) {
  const antiga = obterOrdemMuralNotas();
  const setNovas = new Set(novasVisiveis);
  const restantes = antiga.filter((k) => !setNovas.has(k));
  return [...novasVisiveis, ...restantes];
}

function obterTagsExtrasNotas() {
  const fixas = new Set(['pessoal', 'trabalho']);
  const mapa = new Map();
  (todasNotas || []).forEach((n) => {
    if (Array.isArray(n.tags)) {
      n.tags.forEach((t) => {
        const limpo = String(t || '').trim();
        const norm = normalizarTexto(limpo);
        if (limpo && !fixas.has(norm) && !mapa.has(norm)) {
          mapa.set(norm, limpo);
        }
      });
    }
  });
  return Array.from(mapa.values()).sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

function fecharNotesOutrosDropdown() {
  $('notes-filter-bar')?.classList.remove('is-outros-open');
}

function atualizarPillsFiltroNotas() {
  const isFixa = filtroTagNota === 'Todas' || filtroTagNota === 'Pessoal' || filtroTagNota === 'Trabalho';
  document.querySelectorAll('#notes-filter-pills .notes-filter-pill').forEach((btn) => {
    const f = btn.dataset.filter;
    const ativo = f === 'Outros' ? !isFixa : (f === filtroTagNota);
    btn.classList.toggle('active', ativo);
  });

  const labelOutros = $('notes-outros-label');
  if (labelOutros) {
    labelOutros.textContent = isFixa ? 'Outros' : filtroTagNota;
  }
}

function renderizarMenuOutrosNotas() {
  const menu = $('notes-outros-menu');
  if (!menu) return;

  const extras = obterTagsExtrasNotas();
  const checkSvg = '<svg class="wish-dd-check" viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"></polyline></svg>';

  if (extras.length === 0) {
    menu.innerHTML = `
      <div class="wish-dd-header">Outras tags</div>
      <div class="notes-outros-empty">Nenhuma outra tag criada ainda.</div>
    `;
    return;
  }

  menu.innerHTML = `
    <div class="wish-dd-header">Filtrar por tag</div>
    ${extras.map((tag) => {
      const sel = normalizarTexto(filtroTagNota) === normalizarTexto(tag);
      const tagEsc = escHtml(tag).replace(/'/g, "\\'");
      return `
        <button type="button" class="wish-dd-item ${sel ? 'is-selected' : ''}" onclick="selecionarTagOutrosNota('${tagEsc}')">
          <span class="wish-dd-item-left">${escHtml(tag)}</span>
          ${sel ? checkSvg : ''}
        </button>`;
    }).join('')}
  `;
}

function selecionarFiltroNota(cat) {
  fecharNotesOutrosDropdown();
  if (filtroTagNota === cat) return;
  filtroTagNota = cat;
  haptic(6);
  atualizarPillsFiltroNotas();
  renderizarAnotacoesPorAno(true);
}

function toggleNotesOutrosDropdown(e) {
  e.stopPropagation();
  const bar = $('notes-filter-bar');
  if (!bar) return;
  const estavaAberto = bar.classList.contains('is-outros-open');
  if (!estavaAberto) {
    renderizarMenuOutrosNotas();
    bar.classList.add('is-outros-open');
    haptic(6);
  } else {
    bar.classList.remove('is-outros-open');
  }
}

function selecionarTagOutrosNota(tag) {
  filtroTagNota = tag;
  fecharNotesOutrosDropdown();
  haptic(6);
  atualizarPillsFiltroNotas();
  renderizarAnotacoesPorAno(true);
  requestAnimationFrame(() => window.atualizarSwapIndicadores?.(false));
}

document.addEventListener('click', (e) => {
  if (!e.target.closest('#notes-filter-bar')) fecharNotesOutrosDropdown();
});

function entrarModoReordenarNotas() {
  if (modoReordenarNotas) return;
  modoReordenarNotas = true;
  fecharNotesOutrosDropdown();
  $('notes-reorder-bar')?.classList.remove('hidden');
  $('lista-notas')?.classList.add('is-reordering-notes');
  window._empilharHistorico?.();
}

function sairModoReordenarNotas() {
  if (!modoReordenarNotas) return;
  modoReordenarNotas = false;
  $('notes-reorder-bar')?.classList.add('hidden');
  $('lista-notas')?.classList.remove('is-reordering-notes');
  haptic(6);
}

function iniciarArrasteCardMural(card, startEvent) {
  const keyArrastada = card.dataset.muralKey;
  if (!keyArrastada) return;

  _arrasteNotaAtivo = true;
  entrarModoReordenarNotas();
  haptic(16);

  const rect = card.getBoundingClientRect();
  const offsetX = startEvent.clientX - rect.left;
  const offsetY = startEvent.clientY - rect.top;

  const ghost = card.cloneNode(true);
  ghost.className = `${card.className} note-drag-ghost`;
  ghost.style.width = `${rect.width}px`;
  ghost.style.height = `${rect.height}px`;
  ghost.style.left = `${rect.left}px`;
  ghost.style.top = `${rect.top}px`;
  ghost.style.margin = '0';
  document.body.appendChild(ghost);

  document.body.classList.add('is-dragging-note');
  const marcarOrigem = () => {
    document.querySelectorAll('#lista-notas [data-mural-key]').forEach((el) => {
      el.classList.toggle('is-drag-source', el.dataset.muralKey === keyArrastada);
    });
  };
  marcarOrigem();

  let ordemAtual = Array.from(document.querySelectorAll('#lista-notas [data-mural-key]'))
    .map((el) => ({ key: el.dataset.muralKey, fixado: el.dataset.muralPinned === '1' }));

  let chavesAtuais = obterChavesVisiveisOrdenadas();
  let lastClientY = startEvent.clientY;
  let scrollFrame = null;

  const autoScroll = () => {
    const margem = 76;
    if (lastClientY < margem) window.scrollBy(0, -8);
    else if (lastClientY > window.innerHeight - margem) window.scrollBy(0, 8);
    scrollFrame = requestAnimationFrame(autoScroll);
  };
  scrollFrame = requestAnimationFrame(autoScroll);

  const bloquearTouchScroll = (ev) => {
    if (_arrasteNotaAtivo) ev.preventDefault();
  };
  const cancelarMenu = (ev) => ev.preventDefault();

  window.addEventListener('touchmove', bloquearTouchScroll, { passive: false });
  window.addEventListener('contextmenu', cancelarMenu);

  const onMove = (ev) => {
    lastClientY = ev.clientY;
    const dx = (ev.clientX - offsetX) - rect.left;
    const dy = (ev.clientY - offsetY) - rect.top;
    ghost.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(1.04)`;

    const cards = Array.from(document.querySelectorAll('#lista-notas [data-mural-key]'));
    const infoOrigem = ordemAtual.find((x) => x.key === keyArrastada);

    let alvo = null;
    for (const c of cards) {
      if (c.dataset.muralKey === keyArrastada) continue;
      if (infoOrigem && (c.dataset.muralPinned === '1') !== infoOrigem.fixado) continue;
      const b = c.getBoundingClientRect();
      if (ev.clientX >= b.left && ev.clientX <= b.right && ev.clientY >= b.top && ev.clientY <= b.bottom) {
        alvo = c;
        break;
      }
    }

    if (alvo) {
      const keyAlvo = alvo.dataset.muralKey;
      const idxOrig = chavesAtuais.indexOf(keyArrastada);
      const idxAlvo = chavesAtuais.indexOf(keyAlvo);
      if (idxOrig >= 0 && idxAlvo >= 0 && idxOrig !== idxAlvo) {
        chavesAtuais.splice(idxOrig, 1);
        chavesAtuais.splice(idxAlvo, 0, keyArrastada);
        salvarOrdemMuralNotas(mesclarOrdemMural(chavesAtuais));
        haptic(6);
        renderizarAnotacoesPorAno(false);
        marcarOrigem();
        ordemAtual = Array.from(document.querySelectorAll('#lista-notas [data-mural-key]'))
          .map((el) => ({ key: el.dataset.muralKey, fixado: el.dataset.muralPinned === '1' }));
      }
    }
  };

  const onUp = () => {
    _arrasteNotaAtivo = false;
    cancelAnimationFrame(scrollFrame);
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onUp);
    window.removeEventListener('touchmove', bloquearTouchScroll);
    window.removeEventListener('contextmenu', cancelarMenu);
    document.body.classList.remove('is-dragging-note');

    const cardDestino = document.querySelector(`#lista-notas [data-mural-key="${CSS.escape(keyArrastada)}"]`);
    if (cardDestino) {
      const destRect = cardDestino.getBoundingClientRect();
      ghost.style.transition = 'transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.2s ease';
      ghost.style.transform = `translate3d(${destRect.left - rect.left}px, ${destRect.top - rect.top}px, 0) scale(1)`;
      setTimeout(() => {
        ghost.remove();
        cardDestino.classList.remove('is-drag-source');
      }, 220);
    } else {
      ghost.remove();
    }
    haptic(10);
  };

  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
}

function vincularInteracoesMural() {
  const cards = document.querySelectorAll('#lista-notas [data-mural-key]');
  cards.forEach((card) => {
    let holdTimer = null;
    let startX = 0;
    let startY = 0;
    let arrastou = false;

    const cancelarHold = () => {
      clearTimeout(holdTimer);
      card.classList.remove('is-pressing');
      window.removeEventListener('pointermove', onPreMove);
      window.removeEventListener('pointerup', cancelarHold);
      window.removeEventListener('pointercancel', cancelarHold);
    };

    const onPreMove = (ev) => {
      if (Math.hypot(ev.clientX - startX, ev.clientY - startY) > 8) cancelarHold();
    };

    card.addEventListener('pointerdown', (e) => {
      if (e.button && e.button !== 0) return;
      if (e.target.closest('button')) return;
      if (($('notes-search-input')?.value || '').trim()) return;

      arrastou = false;
      startX = e.clientX;
      startY = e.clientY;
      card.classList.add('is-pressing');

      const delay = modoReordenarNotas ? 120 : 400;
      const evSnapshot = { clientX: e.clientX, clientY: e.clientY };

      holdTimer = setTimeout(() => {
        cancelarHold();
        arrastou = true;
        iniciarArrasteCardMural(card, evSnapshot);
      }, delay);

      window.addEventListener('pointermove', onPreMove);
      window.addEventListener('pointerup', cancelarHold);
      window.addEventListener('pointercancel', cancelarHold);
    });

    card.addEventListener('contextmenu', (e) => e.preventDefault());

    card.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      if (arrastou || modoReordenarNotas) {
        e.preventDefault();
        e.stopPropagation();
        arrastou = false;
        return;
      }
      if (card.dataset.noteId) abrirModalNota(card.dataset.noteId);
    });
  });
}

function montarCardNotaHTML(n, idxStagger = -1) {
  const corClass = `note-bg-${n.cor || 'azul'}`;
  const tags = Array.isArray(n.tags) ? n.tags.map((t) => String(t).trim()).filter(Boolean) : [];
  const checklistCompleto = Array.isArray(n.checklist) ? n.checklist : [];
  const feitosChk = checklistCompleto.filter((c) => c.feito).length;
  const totalValorChk = checklistCompleto.reduce((s, item) => s + parseValorBR(item.valor), 0);
  const qtdAnexos = Array.isArray(n.anexos) ? n.anexos.length : 0;

  let dataLabel = '';
  if (n.data_inicio && n.data_fim) {
    dataLabel = n.data_inicio === n.data_fim
      ? formatarDataCurtaNota(n.data_inicio)
      : `${formatarDataCurtaNota(n.data_inicio)} – ${formatarDataCurtaNota(n.data_fim)}`;
  } else if (n.data_inicio || n.data_fim) {
    dataLabel = formatarDataCurtaNota(n.data_inicio || n.data_fim);
  }

  const staggerAttr = idxStagger >= 0 ? `style="--stagger:${Math.min(idxStagger, 6)}"` : '';
  const animCls = idxStagger >= 0 ? 'note-card-enter' : '';
  const tagExibir = filtroTagNota === 'Todas' ? tags[0] : '';

  return `
    <div class="recent-note-card ${corClass} ${animCls}" ${staggerAttr} data-note-id="${escHtml(n.id)}" data-mural-key="note:${escHtml(n.id)}" data-mural-pinned="${n.fixada ? '1' : '0'}">
      <div class="recent-note-top">
        <div class="recent-note-title">${escHtml(n.titulo)}</div>
        ${n.fixada ? `
          <span class="note-pin-indicator" title="Nota fixada" aria-label="Nota fixada">
            <svg viewBox="0 0 24 24"><path d="M12 17v5"></path><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"></path></svg>
          </span>` : ''}
      </div>

      ${n.texto ? `<div class="recent-note-body">${escHtml(n.texto)}</div>` : ''}

      ${checklistCompleto.length > 0 ? `
        <div class="note-chk-pill-summary">
          <svg viewBox="0 0 24 24"><polyline points="9 11 12 14 22 4"></polyline><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"></path></svg>
          <span>${feitosChk}/${checklistCompleto.length}</span>
          ${totalValorChk > 0 ? `<span class="note-chk-pill-val">• ${formatBRL(totalValorChk)}</span>` : ''}
        </div>` : ''}

      <div class="recent-note-footer">
        <div class="note-tags-row">
          ${tagExibir ? `<span class="note-tag-pill">${escHtml(tagExibir)}</span>` : ''}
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
  if (!container) return;

  // Se uma tag selecionada em "Outros" não existe mais, volta para "Todas"
  if (filtroTagNota !== 'Todas' && filtroTagNota !== 'Pessoal' && filtroTagNota !== 'Trabalho') {
    const extras = obterTagsExtrasNotas();
    if (!extras.some((t) => normalizarTexto(t) === normalizarTexto(filtroTagNota))) {
      filtroTagNota = 'Todas';
    }
  }
  atualizarPillsFiltroNotas();

  const busca = normalizarTexto($('notes-search-input')?.value || '');
  let lista = [...(todasNotas || [])];

  if (busca) {
    if (modoReordenarNotas) sairModoReordenarNotas();
    lista = lista.filter((n) => {
      const tagsTxt = Array.isArray(n.tags) ? n.tags.join(' ') : '';
      const chkTxt = Array.isArray(n.checklist) ? n.checklist.map((c) => c.texto).join(' ') : '';
      return normalizarTexto(`${n.titulo} ${n.texto} ${tagsTxt} ${chkTxt}`).includes(busca);
    });
  } else if (filtroTagNota !== 'Todas') {
    const alvoNorm = normalizarTexto(filtroTagNota);
    lista = lista.filter((n) =>
      Array.isArray(n.tags) && n.tags.some((t) => normalizarTexto(t) === alvoNorm)
    );
  }

  container.classList.remove('is-masonry');
  container.classList.add('notes-sym-grid');

  if (lista.length === 0) {
    const msg = busca
      ? 'Nenhuma anotação encontrada.'
      : (filtroTagNota === 'Todas'
        ? 'Nenhuma anotação criada ainda.'
        : `Nenhuma anotação em "${escHtml(filtroTagNota)}".`);
    container.innerHTML = `<p class="notes-empty-msg">${msg}</p>`;
    return;
  }

  const itens = lista.map((n) => ({
    nota: n,
    key: `note:${n.id}`,
    fixado: Boolean(n.fixada),
    fallbackSort: n.titulo || ''
  }));

  const ordenados = ordenarItensMural(itens);
  _ultimasChavesMural = ordenados.map((x) => x.key);

  container.innerHTML = ordenados
    .map((item, idx) => montarCardNotaHTML(item.nota, animar ? idx : -1))
    .join('');

  container.classList.toggle('is-reordering-notes', modoReordenarNotas);
  vincularInteracoesMural();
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
  const corFinal = cor || 'azul';
  $('nota-cor').value = corFinal;
  $('nota-canvas')?.setAttribute('data-cor', corFinal);
  document.querySelectorAll('#nota-color-dots .color-dot-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.cor === corFinal);
  });
}

function alternarPinNotaModal() {
  const input = $('nota-fixada');
  if (!input) return;
  const novoEstado = input.value !== '1';
  input.value = novoEstado ? '1' : '0';
  $('btn-pin-nota-modal')?.classList.toggle('is-pinned', novoEstado);
  haptic(8);
}

function atualizarResumoPeriodoNota() {
  const ini = $('nota-inicio')?.value || '';
  const fim = $('nota-fim')?.value || '';
  const subEl = $('nota-periodo-sub');
  const toggleEl = $('nota-periodo-toggle');
  if (!subEl) return;

  if (!ini && !fim) {
    subEl.textContent = 'Opcional • Definir início e término';
    toggleEl?.classList.remove('has-items');
    return;
  }

  let texto = '';
  if (ini && fim) {
    texto = ini === fim
      ? formatarDataCurtaNota(ini)
      : `${formatarDataCurtaNota(ini)} – ${formatarDataCurtaNota(fim)}`;
  } else {
    texto = formatarDataCurtaNota(ini || fim);
  }
  subEl.textContent = texto;
  toggleEl?.classList.add('has-items');
}

function togglePeriodoNotaModal(forcar = null) {
  const wrap = $('nota-periodo-collapse');
  const btn = $('nota-periodo-toggle');
  if (!wrap) return;
  const abrir = forcar !== null ? Boolean(forcar) : !wrap.classList.contains('is-open');
  wrap.classList.toggle('is-open', abrir);
  btn?.classList.toggle('is-open', abrir);
  if (forcar === null) haptic(6);
  if (abrir) requestAnimationFrame(() => window.atualizarPlaceholdersPicker?.());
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
    fixada: $('nota-fixada')?.value === '1',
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

function alternarItemChecklistModal(idx, btnEl) {
  if (!checklistModalTemp[idx]) return;
  const novoEstado = !checklistModalTemp[idx].feito;
  checklistModalTemp[idx].feito = novoEstado;
  haptic(8);

  const row = btnEl?.closest('.nota-chk-row');
  if (row) {
    row.classList.toggle('is-done', novoEstado);
    btnEl.classList.toggle('is-done', novoEstado);
    if (novoEstado) {
      btnEl.classList.remove('is-spring');
      void btnEl.offsetWidth;
      btnEl.classList.add('is-spring');
    }
  }
  atualizarTotalChecklistModal();
}

function renderizarChecklistEditor(animarUltimo = false) {
  const el = $('nota-checklist-editor');
  if (!el) return;
  const ultimoIdx = checklistModalTemp.length - 1;

  el.innerHTML = checklistModalTemp.map((item, idx) => {
    const temValor = String(item.valor || '').trim().length > 0;
    const isNew = animarUltimo && idx === ultimoIdx;
    return `
      <div class="nota-chk-row ${item.feito ? 'is-done' : ''} ${isNew ? 'is-new' : ''}">
        <button type="button" class="nota-chk-circle ${item.feito ? 'is-done' : ''}" onclick="alternarItemChecklistModal(${idx}, this)" aria-label="Marcar item">
          <svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"></polyline></svg>
        </button>
        <input type="text" class="nota-chk-text-input" value="${escHtml(item.texto)}" placeholder="Novo item..."
          oninput="checklistModalTemp[${idx}].texto = this.value; atualizarTotalChecklistModal()"
          onkeydown="if(event.key==='Enter'){ event.preventDefault(); adicionarItemChecklistModal(true); }" />
        <div class="nota-chk-val-chip ${temValor ? 'has-val' : ''}">
          <span class="chk-val-prefix">R$</span>
          <input type="text" class="nota-chk-val-input" inputmode="numeric" value="${escHtml(item.valor || '')}" placeholder="0,00"
            oninput="formatarMoeda(this); checklistModalTemp[${idx}].valor = this.value; this.parentElement.classList.toggle('has-val', this.value.trim().length > 0); atualizarTotalChecklistModal()" />
        </div>
        <button type="button" class="nota-chk-del-btn" onclick="checklistModalTemp.splice(${idx},1); renderizarChecklistEditor()" aria-label="Remover item">
          <svg viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
        </button>
      </div>`;
  }).join('');
  atualizarTotalChecklistModal();
}

function adicionarItemChecklistModal(focar = false) {
  checklistModalTemp.push({ texto: '', valor: '', feito: false });
  haptic(6);
  renderizarChecklistEditor(true);
  if (focar) {
    requestAnimationFrame(() => {
      const inputs = document.querySelectorAll('#nota-checklist-editor .nota-chk-text-input');
      inputs[inputs.length - 1]?.focus();
    });
  }
}

function abrirChecklistStepNota() {
  pararDitadoNota();
  const tecladoEstavaAberto = document.body.classList.contains('keyboard-open');
  window.fecharTecladoAtivo?.();

  const executar = () => {
    if (checklistModalTemp.length === 0) {
      checklistModalTemp.push({ texto: '', valor: '', feito: false });
    }
    renderizarChecklistEditor(false);

    const tituloAtual = ($('nota-titulo')?.value || '').trim();

    animarAlturaModalNota(() => {
      _notaStep = 2;
      if ($('nota-modal-kicker')) $('nota-modal-kicker').textContent = tituloAtual ? 'Checklist' : 'Anotações';
      $('modal-nota-titulo').textContent = tituloAtual || 'Checklist';
      $('btn-nota-voltar')?.classList.remove('hidden');
      $('btn-pin-nota-modal')?.classList.add('hidden');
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
    $('btn-pin-nota-modal')?.classList.remove('hidden');
    $('btn-nota-anexo-img')?.classList.remove('hidden');
    $('btn-nota-anexo-pdf')?.classList.remove('hidden');
    $('btn-excluir-nota-modal')?.classList.toggle('hidden', !editando);
    $('nota-step-2')?.classList.add('hidden');
    $('nota-step-1')?.classList.remove('hidden');
  }, $('nota-step-1'), 'nota-swap-pop');

  haptic(6);
  requestAnimationFrame(() => window.atualizarPlaceholdersPicker?.());
}

let _criandoTagInline = false;

function obterTodasTagsExistentesNotas() {
  const mapa = new Map();
  const registrar = (t) => {
    const limpo = String(t || '').trim();
    if (!limpo) return;
    const chave = normalizarTexto(limpo);
    if (!mapa.has(chave)) mapa.set(chave, limpo);
  };

  registrar('Pessoal');
  registrar('Trabalho');

  (todasNotas || []).forEach((n) => {
    if (Array.isArray(n.tags)) n.tags.forEach(registrar);
  });
  (tagsModalTemp || []).forEach(registrar);

  const fixas = ['Pessoal', 'Trabalho'];
  const extras = Array.from(mapa.values())
    .filter((t) => !fixas.some((f) => normalizarTexto(f) === normalizarTexto(t)))
    .sort((a, b) => a.localeCompare(b, 'pt-BR'));

  return [...fixas, ...extras];
}

function alternarTagNotaModal(nomeTag) {
  const limpo = String(nomeTag || '').trim();
  if (!limpo) return;
  const idx = tagsModalTemp.findIndex((t) => normalizarTexto(t) === normalizarTexto(limpo));
  if (idx >= 0) tagsModalTemp.splice(idx, 1);
  else tagsModalTemp.push(limpo);

  haptic(6);
  renderizarTagsNotaModal();
}

function renderizarTagsNotaModal() {
  const el = $('nota-tags-pills');
  if (!el) return;

  const todasTags = obterTodasTagsExistentesNotas();

  const pillsHtml = todasTags.map((tag) => {
    const ativa = tagsModalTemp.some((t) => normalizarTexto(t) === normalizarTexto(tag));
    const tagEsc = escHtml(tag).replace(/'/g, "\\'");
    return `
      <button type="button" class="tag-choice-pill ${ativa ? 'is-active' : ''}" onclick="event.stopPropagation(); alternarTagNotaModal('${tagEsc}')">
        <span class="tag-hash">#</span><span>${escHtml(tag)}</span>
      </button>`;
  }).join('');

  const addHtml = _criandoTagInline
    ? `
      <div class="tag-inline-wrap" onclick="event.stopPropagation()">
        <span class="tag-inline-hash">#</span>
        <input type="text" id="tag-inline-input" class="tag-inline-input" placeholder="nova tag..." maxlength="24"
          onkeydown="if(event.key==='Enter'){ event.preventDefault(); confirmarTagInline(); } else if(event.key==='Escape'){ cancelarTagInline(); }" />
        <button type="button" class="tag-inline-ok" onclick="confirmarTagInline()" title="Confirmar tag" aria-label="Confirmar tag">
          <svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"></polyline></svg>
        </button>
        <button type="button" class="tag-inline-cancel" onclick="cancelarTagInline()" title="Cancelar" aria-label="Cancelar">
          <svg viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
        </button>
      </div>`
    : `
      <button type="button" class="tag-add-plus-btn" onclick="event.stopPropagation(); abrirTagInline()" title="Nova tag" aria-label="Nova tag">
        <svg viewBox="0 0 24 24"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
      </button>`;

  el.innerHTML = `${pillsHtml}${addHtml}`;
}

function abrirTagInline() {
  _criandoTagInline = true;
  haptic(6);
  renderizarTagsNotaModal();
  setTimeout(() => $('tag-inline-input')?.focus(), 40);
}

function cancelarTagInline() {
  _criandoTagInline = false;
  window.fecharTecladoAtivo?.();
  renderizarTagsNotaModal();
}

function confirmarTagInline() {
  const input = $('tag-inline-input');
  const val = (input?.value || '').trim();
  if (!val) {
    cancelarTagInline();
    return;
  }
  if (!tagsModalTemp.some((t) => normalizarTexto(t) === normalizarTexto(val))) {
    tagsModalTemp.push(val);
  }
  _criandoTagInline = false;
  window.fecharTecladoAtivo?.();
  haptic(8);
  renderizarTagsNotaModal();
}

function removerTagModal(idx) {
  tagsModalTemp.splice(idx, 1);
  haptic(8);
  renderizarTagsNotaModal();
}

function abrirModalNovaTag() {
  abrirTagInline();
}

function adicionarTagDireta(nome) {
  const limpo = String(nome || '').trim();
  if (!limpo) return;
  if (!tagsModalTemp.some((t) => normalizarTexto(t) === normalizarTexto(limpo))) {
    tagsModalTemp.push(limpo);
  }
  haptic(8);
  renderizarTagsNotaModal();
}

function confirmarNovaTag() {
  confirmarTagInline();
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
  _criandoTagInline = false;

  const nota = id ? todasNotas.find((n) => n.id === id) : null;
  if ($('nota-modal-kicker')) $('nota-modal-kicker').textContent = 'Anotações';
  $('modal-nota-titulo').textContent = nota ? 'Editar Anotação' : 'Nova Anotação';
  $('btn-nota-voltar')?.classList.add('hidden');
  $('btn-nota-anexo-img')?.classList.remove('hidden');
  $('btn-nota-anexo-pdf')?.classList.remove('hidden');

  const estaFixada = Boolean(nota?.fixada);
  if ($('nota-fixada')) $('nota-fixada').value = estaFixada ? '1' : '0';
  $('btn-pin-nota-modal')?.classList.remove('hidden');
  $('btn-pin-nota-modal')?.classList.toggle('is-pinned', estaFixada);

  $('nota-step-1')?.classList.remove('hidden');
  $('nota-step-2')?.classList.add('hidden');

  $('nota-id').value = nota ? nota.id : '';
  $('nota-inicio').value = nota ? (nota.data_inicio || '') : '';
  $('nota-fim').value = nota ? (nota.data_fim || '') : '';
  atualizarResumoPeriodoNota();
  togglePeriodoNotaModal(Boolean(nota?.data_inicio || nota?.data_fim));

  $('nota-titulo').value = nota ? nota.titulo : '';
  $('nota-texto').value = nota ? (nota.texto || '') : '';
  selecionarCorNota(nota?.cor || 'azul');

  // Pré-seleciona automaticamente a tag do filtro ativo ao criar nova nota
  if (nota) {
    tagsModalTemp = Array.isArray(nota.tags) ? nota.tags.map((t) => String(t).trim()).filter(Boolean) : [];
  } else {
    tagsModalTemp = (filtroTagNota && filtroTagNota !== 'Todas') ? [filtroTagNota] : [];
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
      fixada: $('nota-fixada')?.value === '1',
      tags: [...tagsModalTemp],
      checklist,
      anexos: anexosFinais
    };

    const { error } = id ? await sb.from('notas').update(payload).eq('id', id) : await sb.from('notas').insert(payload);
    if (error) throw error;

    _notaStep = 1;
    _notaSnapshotInicial = '';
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
  pararDitadoNota();
  window.fecharTecladoAtivo?.();

  const id = $('nota-id')?.value;
  if (!id) return;

  const confirmou = await confirmarAcao('Deseja excluir esta anotação?');
  if (!confirmou) return;

  const nota = todasNotas.find((n) => n.id === id);
  if (nota && Array.isArray(nota.anexos) && nota.anexos.length > 0) {
    try { await sb.storage.from(BUCKET_SAUDE).remove(nota.anexos); } catch {}
  }

  const { error } = await sb.from('notas').delete().eq('id', id);
  if (error) return showToast('Erro ao excluir anotação.');

  _notaStep = 1;
  _notaSnapshotInicial = '';
  fecharModal('modal-nota');
  showToast('Anotação excluída.');
  await carregarTodosOsDados($('seletor-mes').value);
}

/* ========================================================================
   MÓDULO: LISTA DE COMPRAS / DESEJOS (ESTILO APPLE LEMBRETES + LONG-PRESS)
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
let _compraArrastouRecente = false;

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

  // Pílulas discretas de filtros ativos (Grupo / Prioridade)
  const filtrosAtivosEl = $('wish-active-filters');
  if (filtrosAtivosEl) {
    const chips = [];
    if (filtroGrupoCompra !== 'Todos') {
      chips.push(`
        <button type="button" class="wish-active-chip" onclick="filtrarGrupoCompra('Todos')">
          <span>${escHtml(filtroGrupoCompra)}</span>
          <svg viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
        </button>`);
    }
    if (filtroPrioCompra !== 'Todas') {
      chips.push(`
        <button type="button" class="wish-active-chip" onclick="filtrarPrioCompra('Todas')">
          <span>Prioridade ${escHtml(filtroPrioCompra)}</span>
          <svg viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
        </button>`);
    }
    filtrosAtivosEl.classList.toggle('hidden', chips.length === 0);
    filtrosAtivosEl.innerHTML = chips.join('');
  }

  const montarLinha = (c) => {
    const grupoItem = (c.grupo || 'Geral').trim();
    const mostrarGrupo = filtroGrupoCompra === 'Todos' && grupoItem !== 'Geral';
    const dataCurta = c.prazo ? formatarDataCurtaNota(c.prazo) : '';
    const subTexto = [mostrarGrupo ? grupoItem : '', dataCurta].filter(Boolean).join(' • ');

    const prioCls = !c.concluido
      ? (c.prioridade === 'Alta' ? 'is-prio-alta' : (c.prioridade === 'Média' ? 'is-prio-media' : 'is-prio-baixa'))
      : '';

    return `
      <div class="wish-row ${c.concluido ? 'is-done' : ''}" data-wish-id="${c.id}" ${!c.concluido ? `onpointerdown="iniciarArrasteCompra(event, '${c.id}')"` : ''}>
        <button type="button" class="wish-check ${c.concluido ? 'checked' : ''} ${prioCls}" onclick="event.stopPropagation(); alternarConcluidoCompra('${c.id}', ${!c.concluido})" aria-label="Marcar como concluído">
          <svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"></polyline></svg>
        </button>
        <div class="wish-main" onclick="if(!_compraArrastouRecente) abrirModalCompra('${c.id}')">
          <div class="wish-title-row">
            <span class="wish-title">${escHtml(c.titulo)}</span>
          </div>
          ${subTexto ? `<div class="wish-meta">${escHtml(subTexto)}</div>` : ''}
        </div>
        ${Number(c.valor) > 0 ? `<div class="wish-val" onclick="if(!_compraArrastouRecente) abrirModalCompra('${c.id}')">${formatBRL(c.valor)}</div>` : ''}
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
  if (e.target.closest('button, .wish-check')) return;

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
    _compraArrastouRecente = true;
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

    const placeholder = document.createElement('div');
    placeholder.className = 'wish-placeholder';
    placeholder.style.height = `${rect.height}px`;
    container.insertBefore(placeholder, row);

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
      setTimeout(() => { _compraArrastouRecente = false; }, 260);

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

  if (concluido) {
    const rowEl = document.querySelector(`.wish-row[data-wish-id="${id}"]`);
    if (rowEl) {
      rowEl.classList.add('is-completing');
      await new Promise((r) => setTimeout(r, 260));
    }
  }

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
