/* ==========================================================================
   UI NATIVA: SWIPE, BOTTOM SHEETS, PICKERS, DRAWER, TEMAS & SERVICE WORKER
   ========================================================================== */

(function initSwipeNavigation() {
  let startX = 0, startY = 0, tracking = false;

  document.addEventListener('touchstart', (e) => {
    if (!currentUser || e.touches.length !== 1) return;
    if (abaAtual === 'plano-saude') return;
    if (document.querySelector('.modal-overlay.active, .lightbox-overlay.active')) return;
    if (typeof modoReordenarNotas !== 'undefined' && modoReordenarNotas) return;
    if (e.target.closest('.person-chips, .plano-carousel, .floating-dock, .finance-hero-card, .consumo-carousel, .drag-handle, canvas, input, select, textarea, .kebab-menu, .profile-menu')) return;
    startX = e.touches[0].clientX;
    startY = e.touches[0].clientY;
    tracking = true;
  }, { passive: true });

  document.addEventListener('touchend', (e) => {
    if (!tracking || e.changedTouches.length !== 1) return;
    tracking = false;
    const dx = e.changedTouches[0].clientX - startX;
    const dy = e.changedTouches[0].clientY - startY;

    if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      // 0. Sub-abas de Finanças (Visão <-> Registros)
      if (abaAtual === 'financas') {
        const subFin = ['visao', 'registros'];
        const sIdx = subFin.indexOf(subAbaFinancas);
        if (dx < 0 && sIdx < subFin.length - 1) return trocarSubAbaFinancas(subFin[sIdx + 1]);
        if (dx > 0 && sIdx > 0) return trocarSubAbaFinancas(subFin[sIdx - 1]);
      }
      // 1. Sub-abas de Melinda (Vacinas <-> Crescimento <-> Anotações)
      if (abaAtual === 'melinda') {
        const subMel = ['vacinas', 'crescimento', 'notas'];
        const sIdx = subMel.indexOf(subAbaMelinda);
        if (dx < 0 && sIdx < subMel.length - 1) return trocarSubAbaMelinda(subMel[sIdx + 1]);
        if (dx > 0 && sIdx > 0) return trocarSubAbaMelinda(subMel[sIdx - 1]);
      }

      // 2. Sub-abas de Anotações (Anotações Pessoais <-> Compras / Desejos)
      if (abaAtual === 'notas') {
        const subNotas = ['pessoais', 'compras'];
        const sIdx = subNotas.indexOf(subAbaNotas);
        if (dx < 0 && sIdx < subNotas.length - 1) return trocarSubAbaNotas(subNotas[sIdx + 1]);
        if (dx > 0 && sIdx > 0) return trocarSubAbaNotas(subNotas[sIdx - 1]);
        return;
      }

      // 3. Abas principais do rodapé (arrastar p/ direita no Início abre o Drawer)
      const idx = ORDEM_ABAS.indexOf(abaAtual);
      if (dx < 0 && idx >= 0 && idx < ORDEM_ABAS.length - 1) trocarAba(ORDEM_ABAS[idx + 1]);
      else if (dx > 0 && idx > 0) trocarAba(ORDEM_ABAS[idx - 1]);
      else if (dx > 0 && idx === 0 && typeof abrirMenuLateral === 'function') abrirMenuLateral();
    }
  }, { passive: true });

  (function initDrawerSwipeClose() {
    const drawer = $('drawer-overlay');
    if (!drawer) return;
    let sx = 0, sy = 0, tracking = false;
    drawer.addEventListener('touchstart', (e) => {
      if (!drawer.classList.contains('active') || e.touches.length !== 1) return;
      sx = e.touches[0].clientX;
      sy = e.touches[0].clientY;
      tracking = true;
    }, { passive: true });
    drawer.addEventListener('touchend', (e) => {
      if (!tracking || e.changedTouches.length !== 1) return;
      tracking = false;
      const dx = e.changedTouches[0].clientX - sx;
      const dy = e.changedTouches[0].clientY - sy;
      if (dx < -55 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        fecharMenuLateral();
      }
    }, { passive: true });
  })();
})();


(function initNativeUX() {
  const overlays = Array.from(document.querySelectorAll('.modal-overlay'));

  const atualizarScrollLock = () => {
    const algumAberto = overlays.some((m) => m.classList.contains('active'));
    document.body.classList.toggle('modal-open', algumAberto);
  };

  const obs = new MutationObserver(atualizarScrollLock);

  overlays.forEach((overlay) => {
    obs.observe(overlay, { attributes: true, attributeFilter: ['class'] });

    // Toque fora (no fundo borrado) só fecha se o toque começou no fundo
    let iniciouNoFundo = false;
    overlay.addEventListener('pointerdown', (e) => {
      iniciouNoFundo = (e.target === overlay);
    });
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay && iniciouNoFundo) {
        if (overlay.id === 'modal-melinda-vacina' && typeof tentarFecharNovaVacina === 'function') {
          tentarFecharNovaVacina();
          iniciouNoFundo = false;
          return;
        }
        if (overlay.id === 'modal-nota' && typeof tentarFecharModalNota === 'function') {
          tentarFecharModalNota();
          iniciouNoFundo = false;
          return;
        }
        if (overlay.id === 'modal-saude' && typeof tentarFecharModalSaude === 'function') {
          tentarFecharModalSaude();
          iniciouNoFundo = false;
          return;
        }
        overlay.classList.remove('active');
      }
    });

    // Arrastar o Bottom Sheet para baixo para fechar
    const box = overlay.querySelector('.modal-box');
    if (!box) return;
    let startY = 0, currentDy = 0, dragging = false;

    box.addEventListener('touchstart', (e) => {
      if (e.touches.length !== 1 || box.scrollTop > 4) return;
      if (e.target.closest('input, textarea, select')) return;
      startY = e.touches[0].clientY;
      currentDy = 0;
      dragging = true;
      box.style.transition = 'none';
    }, { passive: true });

    box.addEventListener('touchmove', (e) => {
      if (!dragging) return;
      const dy = e.touches[0].clientY - startY;
      if (dy > 0) {
        currentDy = dy;
        box.style.transform = `translateY(${dy}px)`;
      }
    }, { passive: true });

    const finalizarArraste = () => {
      if (!dragging) return;
      dragging = false;
      box.style.transition = '';
      if (currentDy > 95) {
        haptic(8);
        if (overlay.id === 'modal-melinda-vacina' && typeof tentarFecharNovaVacina === 'function') {
          tentarFecharNovaVacina();
        } else if (overlay.id === 'modal-nota' && typeof tentarFecharModalNota === 'function') {
          tentarFecharModalNota();
        } else if (overlay.id === 'modal-saude' && typeof tentarFecharModalSaude === 'function') {
          tentarFecharModalSaude();
        } else {
          overlay.classList.remove('active');
        }
      }
      box.style.transform = '';
      currentDy = 0;
    };

    box.addEventListener('touchend', finalizarArraste, { passive: true });
    box.addEventListener('touchcancel', finalizarArraste, { passive: true });
  });

  // Feedback tátil leve em cliques de ação principal
  document.addEventListener('click', (e) => {
    if (e.target.closest('.mob-fab, .modal-circle-action, .wish-check, .note-chk-item, .note-pin-btn, .btn-success')) {
      haptic(10);
    }
  });
})();


let _dpTargetInput = null;
let _dpViewYear = new Date().getFullYear();
let _dpViewMonth = new Date().getMonth();
let _dpSelectedISO = '';

const DP_MESES_CURTOS = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

function formatarDataExtensoDP(iso) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '';
  const [a, m, d] = iso.split('-').map(Number);
  const dd = String(d).padStart(2, '0');
  return `${dd} ${DP_MESES_CURTOS[m - 1] || ''}, ${a}`;
}

function atualizarDisplayDP() {
  const input = $('dp-date-input');
  if (!input || document.activeElement === input) return;
  input.value = formatarDataExtensoDP(_dpSelectedISO);
}

function focarDataManualDP(el) {
  el.value = formatarDataBR(_dpSelectedISO);
  requestAnimationFrame(() => {
    try { el.setSelectionRange(0, el.value.length); } catch {}
  });
}

function sairDataManualDP(el) {
  el.value = formatarDataExtensoDP(_dpSelectedISO);
}

function abrirDatePicker(inputEl) {
  _dpTargetInput = inputEl;
  const val = inputEl.value;
  const hoje = new Date();

  if (val && /^\d{4}-\d{2}-\d{2}$/.test(val)) {
    const [a, m] = val.split('-').map(Number);
    _dpViewYear = a;
    _dpViewMonth = m - 1;
    _dpSelectedISO = val;
  } else {
    _dpViewYear = hoje.getFullYear();
    _dpViewMonth = hoje.getMonth();
    _dpSelectedISO = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(hoje.getDate()).padStart(2, '0')}`;
  }

  const inputDP = $('dp-date-input');
  if (inputDP) inputDP.value = formatarDataExtensoDP(_dpSelectedISO);

  const isMel = document.body.classList.contains('melinda-theme') || Boolean(inputEl.closest('[id^="modal-melinda"]'));
  $('modal-datepicker').classList.toggle('is-melinda', isMel);
  renderizarDatePicker(0);
  $('modal-datepicker').classList.add('active');
}

function renderizarDatePicker(direcao = 0) {
  const grid = $('dp-days-grid');
  if (!grid) return;

  const primeiroDiaSemana = new Date(_dpViewYear, _dpViewMonth, 1).getDay();
  const diasNoMes = new Date(_dpViewYear, _dpViewMonth + 1, 0).getDate();
  const diasMesAnterior = new Date(_dpViewYear, _dpViewMonth, 0).getDate();

  const hoje = new Date();
  const hojeISO = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(hoje.getDate()).padStart(2, '0')}`;

  let html = '';
  for (let i = 0; i < 42; i++) {
    let ano = _dpViewYear, mes = _dpViewMonth, dia = 1, outside = false;

    if (i < primeiroDiaSemana) {
      outside = true;
      dia = diasMesAnterior - (primeiroDiaSemana - 1 - i);
      mes = _dpViewMonth - 1;
      if (mes < 0) { mes = 11; ano--; }
    } else if (i >= primeiroDiaSemana + diasNoMes) {
      outside = true;
      dia = i - (primeiroDiaSemana + diasNoMes) + 1;
      mes = _dpViewMonth + 1;
      if (mes > 11) { mes = 0; ano++; }
    } else {
      dia = i - primeiroDiaSemana + 1;
    }

    const iso = `${ano}-${String(mes + 1).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
    const classes = [
      'dp-day',
      outside ? 'is-outside' : '',
      iso === hojeISO ? 'is-today' : '',
      iso === _dpSelectedISO ? 'is-selected' : ''
    ].filter(Boolean).join(' ');

    html += `<button type="button" class="${classes}" onclick="selecionarDiaDP('${iso}')">${dia}</button>`;
  }

  grid.innerHTML = html;

  if (direcao !== 0) {
    const cls = direcao > 0 ? 'dp-slide-right' : 'dp-slide-left';
    grid.classList.remove('dp-slide-right', 'dp-slide-left');
    void grid.offsetWidth;
    grid.classList.add(cls);
  }
}

function navegarMesDP(delta) {
  _dpViewMonth += delta;
  if (_dpViewMonth < 0) { _dpViewMonth = 11; _dpViewYear--; }
  else if (_dpViewMonth > 11) { _dpViewMonth = 0; _dpViewYear++; }

  // Mantém o dia selecionado sincronizado (ajustando dias 29/30/31 para o limite do mês)
  const diaAtual = _dpSelectedISO ? parseInt(_dpSelectedISO.split('-')[2], 10) : 1;
  const maxDiaMes = new Date(_dpViewYear, _dpViewMonth + 1, 0).getDate();
  const diaFinal = Math.min(diaAtual || 1, maxDiaMes);
  _dpSelectedISO = `${_dpViewYear}-${String(_dpViewMonth + 1).padStart(2, '0')}-${String(diaFinal).padStart(2, '0')}`;

  atualizarDisplayDP();
  haptic(6);
  renderizarDatePicker(delta);
}

function selecionarDiaDP(iso) {
  _dpSelectedISO = iso;
  const [a, m] = iso.split('-').map(Number);
  const mudouMes = a !== _dpViewYear || (m - 1) !== _dpViewMonth;
  const direcao = mudouMes ? (a > _dpViewYear || (a === _dpViewYear && (m - 1) > _dpViewMonth) ? 1 : -1) : 0;

  _dpViewYear = a;
  _dpViewMonth = m - 1;
  atualizarDisplayDP();
  haptic(8);
  renderizarDatePicker(direcao);

  const selBtn = $('dp-days-grid')?.querySelector('.dp-day.is-selected');
  if (selBtn) {
    selBtn.classList.add('is-pop');
  }
}

function editarDataManualDP(el) {
  let digits = el.value.replace(/\D/g, '').slice(0, 8);
  let fmt = digits;
  if (digits.length > 4) fmt = `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
  else if (digits.length > 2) fmt = `${digits.slice(0, 2)}/${digits.slice(2)}`;
  el.value = fmt;

  if (digits.length === 8) {
    const d = parseInt(digits.slice(0, 2), 10);
    const m = parseInt(digits.slice(2, 4), 10);
    const a = parseInt(digits.slice(4, 8), 10);
    const dt = new Date(a, m - 1, d);
    if (dt.getFullYear() === a && dt.getMonth() === m - 1 && dt.getDate() === d) {
      _dpViewYear = a;
      _dpViewMonth = m - 1;
      _dpSelectedISO = `${a}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      renderizarDatePicker(0);
    }
  }
}

function selecionarHojeDP() {
  const h = new Date();
  const iso = `${h.getFullYear()}-${String(h.getMonth() + 1).padStart(2, '0')}-${String(h.getDate()).padStart(2, '0')}`;
  selecionarDiaDP(iso);
}

function limparDatePicker() {
  if (_dpTargetInput) {
    _dpTargetInput.value = '';
    _dpTargetInput.dispatchEvent(new Event('change', { bubbles: true }));
  }
  fecharModal('modal-datepicker');
}

function confirmarDatePicker() {
  if (_dpTargetInput && _dpSelectedISO) {
    _dpTargetInput.value = _dpSelectedISO;
    _dpTargetInput.dispatchEvent(new Event('change', { bubbles: true }));
  }
  fecharModal('modal-datepicker');
}

/* Swipe horizontal direto sobre a grade de dias para alternar o mês */
(function initDatePickerSwipe() {
  const grid = $('dp-days-grid');
  if (!grid) return;
  let sx = 0, sy = 0, tracking = false;

  grid.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) return;
    sx = e.touches[0].clientX;
    sy = e.touches[0].clientY;
    tracking = true;
  }, { passive: true });

  grid.addEventListener('touchend', (e) => {
    if (!tracking || e.changedTouches.length !== 1) return;
    tracking = false;
    const dx = e.changedTouches[0].clientX - sx;
    const dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      navegarMesDP(dx < 0 ? 1 : -1);
    }
  }, { passive: true });
})();


(function initInputsAndBackGesture() {
  // 1. Teclado numérico nos campos numéricos (mantendo "Lote" com teclado normal)
  const camposInteiros = ['plano-produto', 'plano-numero', 'plano-cod-empresa', 'plano-cns', 'plano-nascimento'];
  const camposDecimais = ['mel-p-altura', 'mel-p-peso', 'cresc-comp', 'cresc-peso', 'cresc-pc'];
  camposInteiros.forEach((id) => { const el = $(id); if (el) el.setAttribute('inputmode', 'numeric'); });
  camposDecimais.forEach((id) => { const el = $(id); if (el) el.setAttribute('inputmode', 'decimal'); });

  // 2. Interceptar todos os campos de data para abrir o calendário personalizado
  document.querySelectorAll('input[type="date"]').forEach((input) => {
    input.addEventListener('click', (e) => {
      e.preventDefault();
      input.blur();
      abrirDatePicker(input);
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        abrirDatePicker(input);
      }
    });
  });

  // 3. Cancelar confirmação se fechar o modal tocando fora ou arrastando
  $('modal-confirm').addEventListener('click', (e) => {
    if (e.target === $('modal-confirm')) responderConfirmacao(false);
  });

  // 4. Controle real de histórico (1 nível por modal/aba aberta via toque)
  let aguardandoSegundoVoltar = false;
  let timerSair = null;
  let ignorarProximoPop = false;

  const empilharHistorico = () => {
    try { history.pushState({ appLayer: Date.now() }, ''); } catch {}
  };
  window._empilharHistorico = empilharHistorico;

  try {
    history.replaceState({ base: true }, '');
    empilharHistorico();
  } catch {}

  // Sempre que QUALQUER modal ou lightbox for aberto pelo usuário, empilha um nível real
  const obsHistorico = new MutationObserver((muts) => {
    muts.forEach((m) => {
      const el = m.target;
      const abriu = el.classList.contains('active');
      const estavaAberto = el.dataset.wasActive === '1';
      if (abriu && !estavaAberto) {
        el.dataset.wasActive = '1';
        empilharHistorico();
      } else if (!abriu && estavaAberto) {
        el.dataset.wasActive = '0';
      }
    });
  });

  document.querySelectorAll('.modal-overlay, #lightbox').forEach((el) => {
    obsHistorico.observe(el, { attributes: true, attributeFilter: ['class'] });
  });

  window.addEventListener('popstate', () => {
    if (ignorarProximoPop) { ignorarProximoPop = false; return; }

    // Prioridade 1: Modais de confirmação / descarte
    if ($('modal-confirm')?.classList.contains('active')) {
      responderConfirmacao(false);
      return;
    }

    if ($('modal-descartar-vacina')?.classList.contains('active')) {
      fecharModalDescartarVacina();
      return;
    }

    if ($('modal-descartar-nota')?.classList.contains('active')) {
      fecharModalDescartarNota();
      return;
    }

    if ($('modal-descartar-saude')?.classList.contains('active')) {
      fecharModalDescartarSaude();
      return;
    }

    // Prioridade 2: Seletor de lista, horário ou calendário
    if ($('modal-select-picker')?.classList.contains('active')) {
      fecharModal('modal-select-picker');
      return;
    }
    if ($('modal-timepicker')?.classList.contains('active')) {
      fecharModal('modal-timepicker');
      return;
    }
    if ($('modal-yearpicker')?.classList.contains('active')) {
      fecharModal('modal-yearpicker');
      return;
    }
    if ($('modal-monthpicker')?.classList.contains('active')) {
      fecharModal('modal-monthpicker');
      return;
    }
    if ($('modal-datepicker')?.classList.contains('active')) {
      fecharModal('modal-datepicker');
      return;
    }
    // Prioridade 3: Lightbox de imagem
    if ($('lightbox')?.classList.contains('active')) {
      fecharLightbox();
      return;
    }
    // Prioridade 4: Modal de doses no modo edição volta para lista de doses
    if ($('modal-melinda-doses')?.classList.contains('active') && !$('dose-form-wrap')?.classList.contains('hidden')) {
      cancelarFormDose();
      empilharHistorico();
      return;
    }

    // Modal Nova Vacina: volta etapa por etapa ou pede confirmação se houver dados
    if ($('modal-melinda-vacina')?.classList.contains('active')) {
      if (typeof _novaVacStep !== 'undefined' && _novaVacStep > 1) {
        voltarEtapaNovaVacina();
        empilharHistorico();
        return;
      }
      if (typeof temDadosNaoSalvosNovaVacina === 'function' && temDadosNaoSalvosNovaVacina()) {
        tentarFecharNovaVacina();
        empilharHistorico();
        return;
      }
    }

    // Modal Anotação: volta do Checklist para a tela principal ou pede confirmação se houve alterações
    if ($('modal-nota')?.classList.contains('active')) {
      if (typeof _notaStep !== 'undefined' && _notaStep === 2) {
        voltarParaNotaStep1();
        empilharHistorico();
        return;
      }
      if (typeof temAlteracoesNaoSalvasNota === 'function' && temAlteracoesNaoSalvasNota()) {
        tentarFecharModalNota();
        empilharHistorico();
        return;
      }
    }

    // Modal Saúde: pede confirmação se houve dados preenchidos ou alterados
    if ($('modal-saude')?.classList.contains('active')) {
      if (typeof temAlteracoesNaoSalvasSaude === 'function' && temAlteracoesNaoSalvasSaude()) {
        tentarFecharModalSaude();
        empilharHistorico();
        return;
      }
    }

    // Prioridade 5: Qualquer outro modal aberto (fecha o último aberto)
    const modaisAbertos = Array.from(document.querySelectorAll('.modal-overlay.active'));
    if (modaisAbertos.length > 0) {
      const ultimo = modaisAbertos[modaisAbertos.length - 1];
      if (ultimo.id === 'modal-nota' && typeof pararDitadoNota === 'function') pararDitadoNota();
      ultimo.classList.remove('active');
      return;
    }

    // Se estiver no modo de reordenação (shake) em Anotações, encerra o modo
    if (abaAtual === 'notas' && typeof modoReordenarNotas !== 'undefined' && modoReordenarNotas) {
      sairModoReordenarNotas();
      return;
    }

    // Se estiver dentro de um grupo de anotações expandido, volta para os grupos
    if (abaAtual === 'notas' && typeof grupoNotaAberto !== 'undefined' && grupoNotaAberto) {
      fecharGrupoNota();
      return;
    }

    // Prioridade 6: Voltar para a aba anterior ou Início
    if (abaAtual !== 'inicio') {
      const destino = (abaAtual === 'notas' || abaAtual === 'plano-saude') ? (abaAnterior || 'inicio') : 'inicio';
      window.trocarAba(destino, true);
      return;
    }

    // Na tela inicial: exige segundo gesto em até 2s para sair do app
    if (!aguardandoSegundoVoltar) {
      aguardandoSegundoVoltar = true;
      showToast('Deslize novamente para sair do app');
      clearTimeout(timerSair);
      timerSair = setTimeout(() => {
        aguardandoSegundoVoltar = false;
        empilharHistorico();
      }, 2000);
    }
  });
})();

/* ========================================================================
   SELETOR DE HORÁRIO PERSONALIZADO (ROLETA 24H)
   ======================================================================== */
let _tpTargetInput = null;
let _tpHour = 12;
let _tpMin = 0;
const TP_ITEM_H = 46;

(function initTimePicker() {
  const colH = $('tp-col-hora');
  const colM = $('tp-col-min');
  if (!colH || !colM) return;

  colH.innerHTML = Array.from({ length: 24 }, (_, i) => {
    const txt = String(i).padStart(2, '0');
    return `<div class="tp-item" data-val="${i}" onclick="rolarColunaTP('hora', ${i})">${txt}</div>`;
  }).join('');

  colM.innerHTML = Array.from({ length: 60 }, (_, i) => {
    const txt = String(i).padStart(2, '0');
    return `<div class="tp-item" data-val="${i}" onclick="rolarColunaTP('min', ${i})">${txt}</div>`;
  }).join('');

  const bindScroll = (col, tipo) => {
    let timer;
    col.addEventListener('scroll', () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        const idx = Math.round(col.scrollTop / TP_ITEM_H);
        const max = tipo === 'hora' ? 23 : 59;
        const clamped = Math.max(0, Math.min(max, idx));
        if (tipo === 'hora') {
          if (_tpHour !== clamped) { _tpHour = clamped; haptic(6); }
        } else {
          if (_tpMin !== clamped) { _tpMin = clamped; haptic(6); }
        }
        destacarAtivosTP();
      }, 45);
    }, { passive: true });
  };

  bindScroll(colH, 'hora');
  bindScroll(colM, 'min');

  // Interceptar todos os campos de horário do app
  document.querySelectorAll('input[type="time"]').forEach((input) => {
    input.addEventListener('click', (e) => {
      e.preventDefault();
      input.blur();
      abrirTimePicker(input);
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        abrirTimePicker(input);
      }
    });
  });
})();

function formatarHoraTP(h, m) {
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function atualizarDisplayTP() {
  const input = $('tp-time-input');
  if (!input || document.activeElement === input) return;
  input.value = formatarHoraTP(_tpHour, _tpMin);
}

function focarHoraManualTP(el) {
  el.value = formatarHoraTP(_tpHour, _tpMin);
  requestAnimationFrame(() => {
    try { el.setSelectionRange(0, el.value.length); } catch {}
  });
}

function sairHoraManualTP(el) {
  el.value = formatarHoraTP(_tpHour, _tpMin);
}

function editarHoraManualTP(el) {
  const digits = (el.value || '').replace(/\D/g, '').slice(0, 4);
  el.value = digits.length > 2 ? `${digits.slice(0, 2)}:${digits.slice(2)}` : digits;

  if (digits.length === 4) {
    const h = parseInt(digits.slice(0, 2), 10);
    const m = parseInt(digits.slice(2, 4), 10);
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
      rolarColunaTP('hora', h);
      rolarColunaTP('min', m);
    }
  }
}

function destacarAtivosTP() {
  $('tp-col-hora').querySelectorAll('.tp-item').forEach((el, i) => el.classList.toggle('is-active', i === _tpHour));
  $('tp-col-min').querySelectorAll('.tp-item').forEach((el, i) => el.classList.toggle('is-active', i === _tpMin));
  atualizarDisplayTP();
}

function rolarColunaTP(tipo, valor, instantaneo = false) {
  const col = tipo === 'hora' ? $('tp-col-hora') : $('tp-col-min');
  if (tipo === 'hora') _tpHour = valor;
  else _tpMin = valor;
  col.scrollTo({ top: valor * TP_ITEM_H, behavior: instantaneo ? 'auto' : 'smooth' });
  destacarAtivosTP();
}

function abrirTimePicker(inputEl) {
  _tpTargetInput = inputEl;
  const val = inputEl.value;
  const agora = new Date();

  if (val && /^\d{2}:\d{2}/.test(val)) {
    const [h, m] = val.split(':').map(Number);
    _tpHour = Math.max(0, Math.min(23, h || 0));
    _tpMin = Math.max(0, Math.min(59, m || 0));
  } else {
    _tpHour = agora.getHours();
    _tpMin = agora.getMinutes();
  }

  const inputTP = $('tp-time-input');
  if (inputTP) inputTP.value = formatarHoraTP(_tpHour, _tpMin);

  const isMel = document.body.classList.contains('melinda-theme') || Boolean(inputEl.closest('[id^="modal-melinda"]'));
  $('modal-timepicker').classList.toggle('is-melinda', isMel);
  $('modal-timepicker').classList.add('active');

  requestAnimationFrame(() => {
    rolarColunaTP('hora', _tpHour, true);
    rolarColunaTP('min', _tpMin, true);
  });
}

function selecionarAgoraTP() {
  const d = new Date();
  haptic(8);
  rolarColunaTP('hora', d.getHours());
  rolarColunaTP('min', d.getMinutes());
}

function limparTimePicker() {
  if (_tpTargetInput) {
    _tpTargetInput.value = '';
    _tpTargetInput.dispatchEvent(new Event('change', { bubbles: true }));
  }
  fecharModal('modal-timepicker');
}

function confirmarTimePicker() {
  if (_tpTargetInput) {
    _tpTargetInput.value = formatarHoraTP(_tpHour, _tpMin);
    _tpTargetInput.dispatchEvent(new Event('change', { bubbles: true }));
  }
  fecharModal('modal-timepicker');
}

/* ========================================================================
   SELETOR PERSONALIZADO GLOBAL + SUGESTÕES DE CONSULTAS E EXAMES (SAÚDE)
   ======================================================================== */
const OPCOES_CONSULTAS_SAUDE = [
  'Pediatra',
  'Neuropediatra',
  'Gastropediatra',
  'Endocrinologista',
  'Nutricionista',
  'Proctologista',
  'Clínico Geral',
  'Cardiologista',
  'Dermatologista',
  'Ginecologista'
];

const OPCOES_EXAMES_SAUDE = [
  'Exame de Sangue (Hemograma)',
  'Exame de Urina (EAS)',
  'Exame de Fezes',
  'Ultrassonografia',
  'Raio-X',
  'Eletrocardiograma',
  'Glicemia / Jejum',
  'Colesterol (Perfil Lipídico)',
  'Tireoide (TSH / T4)',
  'Tomografia / Ressonância'
];

let _spTargetSelect = null;
let _spTargetInput = null;

function abrirSelectPicker(selectEl) {
  _spTargetSelect = selectEl;
  _spTargetInput = null;

  const labelEl = selectEl.id ? document.querySelector(`label[for="${selectEl.id}"]`) : null;
  const titulo = (labelEl?.textContent || selectEl.getAttribute('aria-label') || 'Escolha uma opção').replace('*', '').trim();
  const atual = selectEl.value;

  $('sp-kicker').textContent = 'Selecionar';
  $('sp-title').textContent = titulo;

  const isGrupoCompra = selectEl.id === 'compra-grupo';
  const isUnidadeVac = selectEl.id === 'dose-unidade-select' || selectEl.id === 'vac-novo-unidade';
  const permiteCustom = isGrupoCompra || isUnidadeVac;

  $('sp-custom-wrap').classList.toggle('hidden', !permiteCustom);
  if (permiteCustom) {
    $('sp-custom-input').value = '';
    $('sp-custom-input').placeholder = isUnidadeVac
      ? 'Ou digite outra unidade (ex: UBS Galba)...'
      : 'Ou digite um novo grupo...';
  }

  const opcoes = Array.from(selectEl.options)
    .filter((o) => !(isUnidadeVac && o.value === ''))
    .map((o) => ({ value: o.value, label: o.textContent.trim() }));
  renderizarOpcoesSP(opcoes, atual);

  const isMel = document.body.classList.contains('melinda-theme') || Boolean(selectEl.closest('[id^="modal-melinda"]'));
  $('modal-select-picker').classList.toggle('is-melinda', isMel);
  $('modal-select-picker').classList.add('active');
}

function abrirSaudeTituloPicker() {
  const inputEl = $('saude-titulo');
  if (!inputEl) return;
  _spTargetSelect = null;
  _spTargetInput = inputEl;

  const isExame = $('saude-tipo')?.value === 'Exame';
  const lista = isExame ? OPCOES_EXAMES_SAUDE : OPCOES_CONSULTAS_SAUDE;
  const atual = inputEl.value.trim();

  $('sp-kicker').textContent = isExame ? 'Sugestões de Exames' : 'Sugestões de Consultas';
  $('sp-title').textContent = isExame ? 'Qual é o exame?' : 'Qual é a consulta?';
  $('sp-custom-wrap').classList.remove('hidden');
  $('sp-custom-input').value = lista.includes(atual) ? '' : atual;
  $('sp-custom-input').placeholder = isExame ? 'Ou digite outro exame...' : 'Ou digite outra especialidade...';

  renderizarOpcoesSP(lista.map((nome) => ({ value: nome, label: nome })), atual);

  $('modal-select-picker').classList.toggle('is-melinda', false);
  $('modal-select-picker').classList.add('active');
}

function renderizarOpcoesSP(opcoes, valorAtual) {
  const listEl = $('sp-list');
  if (!listEl) return;

  listEl.innerHTML = opcoes.map((opt) => {
    const selected = opt.value === valorAtual;
    return `
      <button type="button" class="sp-option ${selected ? 'is-selected' : ''}" onclick="selecionarOpcaoSP('${escHtml(opt.value).replace(/'/g, "\\'")}')">
        <span>${escHtml(opt.label)}</span>
        <span class="sp-check">
          <svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"></polyline></svg>
        </span>
      </button>`;
  }).join('');

  requestAnimationFrame(() => {
    const selItem = listEl.querySelector('.sp-option.is-selected');
    if (selItem) selItem.scrollIntoView({ block: 'center', behavior: 'auto' });
    else listEl.scrollTop = 0;
  });
}

function selecionarOpcaoSP(valor) {
  haptic(8);
  if (_spTargetSelect) {
    const limpo = String(valor || '').trim();
    const existente = Array.from(_spTargetSelect.options).find(
      (o) => normalizarTexto(o.value) === normalizarTexto(limpo)
    );
    const valorFinal = existente ? existente.value : limpo;

    if (!existente && valorFinal) {
      const opt = document.createElement('option');
      opt.value = valorFinal;
      opt.textContent = valorFinal;
      _spTargetSelect.appendChild(opt);
    }

    if (_spTargetSelect.id === 'compra-grupo' && typeof registrarGrupoCompraLocal === 'function') {
      registrarGrupoCompraLocal(valorFinal);
    }
    if ((_spTargetSelect.id === 'dose-unidade-select' || _spTargetSelect.id === 'vac-novo-unidade') && typeof registrarUnidadeVacinaLocal === 'function') {
      registrarUnidadeVacinaLocal(valorFinal);
    }

    _spTargetSelect.value = valorFinal;
    _spTargetSelect.dispatchEvent(new Event('change', { bubbles: true }));
  } else if (_spTargetInput) {
    _spTargetInput.value = valor;
    _spTargetInput.dispatchEvent(new Event('input', { bubbles: true }));
  }
  fecharModal('modal-select-picker');
}

function confirmarCustomSP() {
  const input = $('sp-custom-input');
  const val = (input?.value || '').trim();
  if (!val) {
    input?.focus();
    return showToast('Digite uma opção para continuar.');
  }
  selecionarOpcaoSP(val);
}

(function initCustomSelects() {
  // 1. Substituir TODOS os <select> nativos pelo modal personalizado sem abrir teclado
  document.querySelectorAll('select').forEach((sel) => {
    sel.addEventListener('mousedown', (e) => {
      e.preventDefault();
      window.fecharTecladoAtivo?.();
      sel.blur();
      abrirSelectPicker(sel);
    });
    sel.addEventListener('click', (e) => {
      e.preventDefault();
      sel.blur();
    });
    sel.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
        e.preventDefault();
        window.fecharTecladoAtivo?.();
        abrirSelectPicker(sel);
      }
    });
  });

  // 2. Tornar o campo "Nome da consulta ou exame" clicável com sugestões dinâmicas
  const saudeTitulo = $('saude-titulo');
  if (saudeTitulo) {
    saudeTitulo.setAttribute('readonly', 'readonly');
    saudeTitulo.style.cursor = 'pointer';
    saudeTitulo.addEventListener('click', (e) => {
      e.preventDefault();
      window.fecharTecladoAtivo?.();
      saudeTitulo.blur();
      abrirSaudeTituloPicker();
    });
  }
})();


/* ========================================================================
   MENU LATERAL + SAUDAÇÃO + CONFIGURAÇÕES (DARK MODE/TEMAS) + SEM ZOOM
   ======================================================================== */
const CORES_META_APP = {
  azul: '#0d47a1', petroleo: '#003842', indigo: '#1e1b4b', esmeralda: '#064e3b', grafite: '#1e293b', terracota: '#7c2d12'
};
const CORES_META_MEL = {
  'pink-sorbet': '#b02554', rosa: '#6b1d47', lavanda: '#5c4982', pessego: '#8c4f3b', menta: '#326b5c', 'azul-bebe': '#386285'
};

function abrirMenuLateral() {
  fecharTodosKebabs();
  haptic(8);
  $('drawer-overlay')?.classList.add('active');
}

function fecharMenuLateral() {
  $('drawer-overlay')?.classList.remove('active');
}

function atualizarCorBarraStatus() {
  const meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) return;
  if (document.body.classList.contains('vh-splash-active')) {
    meta.setAttribute('content', '#041842');
    return;
  }
  const dark = document.body.classList.contains('dark-mode');
  const isMelinda = document.body.classList.contains('melinda-theme');
  if (isMelinda) {
    meta.setAttribute('content', dark ? '#1f0b16' : '#330A21');
    return;
  }
  meta.setAttribute('content', dark ? '#0b1120' : '#F2F2F2');
}

function aplicarPreferenciasVisuais() {
  const dark = localStorage.getItem('gp_dark_mode') === '1';
  const appTheme = localStorage.getItem('gp_app_theme') || 'azul';
  const melTheme = localStorage.getItem('gp_mel_theme') || 'pink-sorbet';

  document.body.classList.toggle('dark-mode', dark);
  document.body.dataset.appTheme = appTheme;
  document.body.dataset.melTheme = melTheme;

  if ($('cfg-dark-mode')) $('cfg-dark-mode').checked = dark;
  document.querySelectorAll('#cfg-app-themes .theme-swatch-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.theme === appTheme);
  });
  document.querySelectorAll('#cfg-mel-themes .theme-swatch-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.theme === melTheme);
  });
  atualizarCorBarraStatus();
}

function alternarDarkMode(ativo) {
  localStorage.setItem('gp_dark_mode', ativo ? '1' : '0');
  haptic(8);
  aplicarPreferenciasVisuais();
  if (abaAtual === 'financas' && subAbaFinancas === 'visao') renderizarVisaoGeral();
  else if (abaAtual === 'melinda' && subAbaMelinda === 'crescimento') renderizarCrescimentoMelinda();
}

function selecionarTemaApp(tema) {
  localStorage.setItem('gp_app_theme', tema);
  haptic(8);
  aplicarPreferenciasVisuais();
  if (abaAtual === 'financas' && subAbaFinancas === 'visao') renderizarVisaoGeral();
}

function selecionarTemaMelinda(tema) {
  localStorage.setItem('gp_mel_theme', tema);
  haptic(8);
  aplicarPreferenciasVisuais();
  if (abaAtual === 'melinda' && subAbaMelinda === 'crescimento') renderizarCrescimentoMelinda();
}

function obterNomeExibicao(user) {
  const meta = user?.user_metadata || {};
  const salvo = (meta.display_name || '').trim();
  if (salvo) return salvo;
  const googleName = (meta.full_name || meta.name || '').trim();
  if (googleName) return googleName.split(/\s+/)[0];
  return (localStorage.getItem('gp_user_name') || '').trim();
}

function atualizarSaudacaoHeader() {
  const el = $('header-greeting');
  if (!el) return;
  el.classList.add('vh-header-brand');
  el.innerHTML = '<strong>Vitta</strong><span>Hub</span>';
}

function trocarSubAbaConfig(sub) {
  const modalBox = document.querySelector('#modal-config .modal-box');
  const alturaAntes = modalBox && $('modal-config')?.classList.contains('active') ? modalBox.offsetHeight : 0;

  $('cfg-tab-perfil').classList.toggle('active', sub === 'perfil');
  $('cfg-tab-app').classList.toggle('active', sub === 'app');
  $('cfg-painel-perfil').classList.toggle('hidden', sub !== 'perfil');
  $('cfg-painel-app').classList.toggle('hidden', sub !== 'app');

  const painelAtivo = sub === 'perfil' ? $('cfg-painel-perfil') : $('cfg-painel-app');
  aplicarAnimacaoDirecional(painelAtivo, 'anim-crossfade');

  if (modalBox && alturaAntes > 0) {
    const alturaDepois = modalBox.offsetHeight;
    if (alturaAntes !== alturaDepois) {
      modalBox.style.height = `${alturaAntes}px`;
      modalBox.style.overflow = 'hidden';
      void modalBox.offsetHeight;
      modalBox.style.transition = 'height 0.24s cubic-bezier(0.22, 1, 0.36, 1)';
      modalBox.style.height = `${alturaDepois}px`;
      setTimeout(() => {
        modalBox.style.height = '';
        modalBox.style.overflow = '';
        modalBox.style.transition = '';
      }, 260);
    }
  }
}

function abrirModalConfiguracoes() {
  aplicarPreferenciasVisuais();
  $('cfg-nome').value = obterNomeExibicao(currentUser);
  trocarSubAbaConfig('perfil');
  $('modal-config').classList.add('active');
}

async function salvarConfiguracoes() {
  const nomeNovo = $('cfg-nome').value.trim();
  const nomeAtual = obterNomeExibicao(currentUser);

  localStorage.setItem('gp_user_name', nomeNovo);
  atualizarSaudacaoHeader({ user_metadata: { display_name: nomeNovo } });
  if (typeof renderizarInicio === 'function') renderizarInicio();
  fecharModal('modal-config');
  showToast('Configurações salvas!');

  if (currentUser && nomeNovo !== nomeAtual) {
    sb.auth.updateUser({ data: { display_name: nomeNovo } }).then(({ data }) => {
      if (data?.user) currentUser = data.user;
    });
  }
}

(function initDrawerThemesAndNoZoom() {
  aplicarPreferenciasVisuais();

  // Atualiza saudação ao detectar login e mantém cor da barra sincronizada ao trocar de aba
  sb.auth.onAuthStateChange((_ev, session) => {
    if (session?.user) atualizarSaudacaoHeader(session.user);
  });

  // Bloqueio extra de gesto de pinça (iOS Safari e Android WebView/Chrome)
  document.addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false });
  document.addEventListener('gesturechange', (e) => e.preventDefault(), { passive: false });
  document.addEventListener('touchmove', (e) => {
    if (e.touches && e.touches.length > 1) e.preventDefault();
  }, { passive: false });
})();


/* ========================================================================
   SELETOR DE MÊS PERSONALIZADO (SUBSTITUI INPUT[TYPE="MONTH"])
   ======================================================================== */
let _mpTargetInput = null;
let _mpViewYear = new Date().getFullYear();
let _mpSelectedYM = '';
let _mpCustomCallback = null;

function abrirMonthPicker(inputEl) {
  _mpTargetInput = inputEl;
  _mpCustomCallback = null;
  const val = inputEl.value;
  const hoje = new Date();
  if (val && /^\d{4}-\d{2}$/.test(val)) {
    _mpViewYear = parseInt(val.split('-')[0], 10);
    _mpSelectedYM = val;
  } else {
    _mpViewYear = hoje.getFullYear();
    _mpSelectedYM = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}`;
  }

  const isMel = document.body.classList.contains('melinda-theme') || Boolean(inputEl.closest('[id^="modal-melinda"]'));
  $('modal-monthpicker').classList.toggle('is-melinda', isMel);
  renderizarMonthPicker();
  $('modal-monthpicker').classList.add('active');
}

function renderizarMonthPicker() {
  $('mp-year-label').textContent = _mpViewYear;
  const hoje = new Date();
  const atualYM = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}`;
  const meses = ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'];

  $('mp-grid').innerHTML = meses.map((m) => {
    const ym = `${_mpViewYear}-${m}`;
    const cls = [
      'mp-month-btn',
      ym === atualYM ? 'is-current' : '',
      ym === _mpSelectedYM ? 'is-selected' : ''
    ].filter(Boolean).join(' ');
    return `<button type="button" class="${cls}" onclick="selecionarMesMP('${ym}')">${MESES_CURTOS[m]}</button>`;
  }).join('');
}

function navegarAnoMP(delta) {
  _mpViewYear += delta;
  haptic(6);
  renderizarMonthPicker();
}

function selecionarMesMP(ym) {
  haptic(8);
  if (_mpCustomCallback) {
    const cb = _mpCustomCallback;
    _mpCustomCallback = null;
    fecharModal('modal-monthpicker');
    cb(ym);
    return;
  }
  if (_mpTargetInput) {
    _mpTargetInput.value = ym;
    _mpTargetInput.dispatchEvent(new Event('change', { bubbles: true }));
  }
  fecharModal('modal-monthpicker');
}

(function initMonthPickers() {
  document.querySelectorAll('input[type="month"]').forEach((input) => {
    input.addEventListener('click', (e) => {
      e.preventDefault();
      input.blur();
      abrirMonthPicker(input);
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        abrirMonthPicker(input);
      }
    });
  });
})();


/* ========================================================================
   SELETOR DE ANO PERSONALIZADO (BOTTOM SHEET) + FADE DO CARROSSEL HERO
   ======================================================================== */
function abrirYearPicker() {
  const sel = $('seletor-ano-geral');
  const atual = sel?.value || String(new Date().getFullYear());
  const anoHoje = new Date().getFullYear();

  const anosSet = new Set([anoHoje - 1, anoHoje, anoHoje + 1]);
  if (sel) {
    Array.from(sel.options).forEach((o) => {
      if (/^\d{4}$/.test(o.value)) anosSet.add(Number(o.value));
    });
  }
  const anos = Array.from(anosSet).sort((a, b) => a - b);

  $('yp-all-btn')?.classList.toggle('is-selected', atual === 'todos');

  const grid = $('yp-grid');
  if (grid) {
    grid.innerHTML = anos.map((ano) => {
      const anoStr = String(ano);
      const cls = [
        'mp-month-btn',
        ano === anoHoje ? 'is-current' : '',
        anoStr === atual ? 'is-selected' : ''
      ].filter(Boolean).join(' ');
      return `<button type="button" class="${cls}" onclick="selecionarAnoYP('${anoStr}')">${anoStr}</button>`;
    }).join('');
  }

  haptic(8);
  $('modal-yearpicker')?.classList.add('active');
}

function selecionarAnoYP(valor) {
  haptic(8);
  const sel = $('seletor-ano-geral');
  if (sel) {
    if (valor !== 'todos' && !Array.from(sel.options).some((o) => o.value === valor)) {
      const opt = document.createElement('option');
      opt.value = valor;
      opt.textContent = valor;
      sel.appendChild(opt);
    }
    sel.value = valor;
  }
  if ($('label-ano-btn')) $('label-ano-btn').textContent = valor === 'todos' ? 'Todos' : valor;
  fecharModal('modal-yearpicker');
  renderizarVisaoGeral();
}

/* ========================================================================
   FASE 6 (BLOCO A): TECLADO VIRTUAL (VISUALVIEWPORT) + SOMBRA DO TOPO FIXO
   ======================================================================== */
(function initViewportAndStickyHeader() {
  const root = document.documentElement;
  let rafId = null;

  const aplicarViewport = () => {
    rafId = null;
    const vv = window.visualViewport;
    if (!vv) return;

    const vvh = Math.round(vv.height);
    const kbH = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));

    root.style.setProperty('--vvh', `${vvh}px`);
    root.style.setProperty('--vvt', `${Math.round(vv.offsetTop)}px`);
    root.style.setProperty('--kb-h', `${kbH}px`);

    const tecladoAberto = kbH > 80 || vv.height < window.innerHeight * 0.78;
    document.body.classList.toggle('keyboard-open', tecladoAberto);
  };

  const agendarViewport = () => {
    if (rafId) return;
    rafId = requestAnimationFrame(aplicarViewport);
  };

  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', agendarViewport);
    window.visualViewport.addEventListener('scroll', agendarViewport);
    aplicarViewport();
  }

  // Rola apenas o interior do modal se o campo focado ficar parcialmente oculto (sem mover a janela)
  document.addEventListener('focusin', (e) => {
    const campo = e.target;
    const box = campo?.closest?.('.modal-box');
    if (!campo || !box || !campo.matches('input, textarea')) return;

    setTimeout(() => {
      const cRect = campo.getBoundingClientRect();
      const bRect = box.getBoundingClientRect();
      if (cRect.bottom > bRect.bottom - 12 || cRect.top < bRect.top + 12) {
        const alvoTop = box.scrollTop + (cRect.top - bRect.top) - (bRect.height / 2) + (cRect.height / 2);
        box.scrollTo({ top: Math.max(0, alvoTop), behavior: 'smooth' });
      }
    }, 260);
  });

  // Vidro fosco dinâmico no cabeçalho fixo ao rolar a página
  const banner = $('hero-banner');
  const scroller = $('swipe-area');
  if (banner) {
    const onScroll = () => {
      const y = Math.max(window.scrollY || 0, scroller ? scroller.scrollTop : 0);
      banner.classList.toggle('is-scrolled', y > 8);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    if (scroller) scroller.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }
})();

function irParaSlideFinancas(idx) {
  const track = $('finance-hero-track');
  if (!track) return;
  haptic(6);
  track.scrollTo({ left: idx * track.clientWidth, behavior: 'smooth' });
  document.querySelectorAll('#finance-hero-dots .fh-dot').forEach((dot, i) => {
    dot.classList.toggle('active', i === idx);
  });
}

(function initFinanceHeroCarousel() {
  const track = $('finance-hero-track');
  if (!track) return;
  let timer;
  track.addEventListener('scroll', () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (!track.clientWidth) return;
      const idx = Math.round(track.scrollLeft / track.clientWidth);
      document.querySelectorAll('#finance-hero-dots .fh-dot').forEach((dot, i) => {
        dot.classList.toggle('active', i === idx);
      });
    }, 55);
  }, { passive: true });
})();

function atualizarIndicadorConsumo(idx) {
  document.querySelectorAll('#consumo-tabs .consumo-tab-btn').forEach((btn, i) => {
    btn.classList.toggle('active', i === idx);
  });
  document.querySelectorAll('#consumo-dots .consumo-dot').forEach((dot, i) => {
    dot.classList.toggle('active', i === idx);
  });
}

function irParaSlideConsumo(idx) {
  const track = $('consumo-carousel');
  if (!track) return;
  const slide = track.children[idx];
  if (!slide) return;
  haptic(6);
  slide.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  atualizarIndicadorConsumo(idx);
}

(function initConsumoCarousel() {
  const track = $('consumo-carousel');
  if (!track) return;
  let timer;
  track.addEventListener('scroll', () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const slides = Array.from(track.children);
      if (!slides.length) return;
      const centro = track.scrollLeft + track.clientWidth / 2;
      let maisProximo = 0;
      let menorDist = Infinity;
      slides.forEach((s, i) => {
        const c = s.offsetLeft + s.clientWidth / 2;
        const d = Math.abs(c - centro);
        if (d < menorDist) { menorDist = d; maisProximo = i; }
      });
      atualizarIndicadorConsumo(maisProximo);
    }, 60);
  }, { passive: true });
})();

/* Registro do Service Worker (PWA) */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

/* ==========================================================================
   MOTOR DE MICRO-ANIMAÇÕES: INDICADOR DESLIZANTE ELÁSTICO (SWAP PILL)
   ========================================================================== */
(function initSwapIndicators() {
  const SELECTORS = [
    { container: '.mobile-nav', item: '.mob-btn' },
    { container: '.consumo-tabs', item: '.consumo-tab-btn' },
    { container: '.person-chips', item: '.person-chip' },
    { container: '.melinda-nav-cards', item: '.melinda-nav-card' },
    { container: '.sub-tabs', item: '.sub-tab-btn' },
    { container: '.reg-type-pills', item: '.reg-type-pill' },
    { container: '.prio-pills', item: '.prio-pill' },
    { container: '.mel-cat-pills', item: '.mel-seg-pill' },
    { container: '.mel-doses-pills', item: '.mel-seg-pill' },
    { container: '.plano-benef-tabs', item: '.plano-benef-btn' },
    { container: '.plano-modal-pills', item: '.plano-modal-pill' },
    { container: '.notes-filter-pills', item: '.notes-filter-pill' },
    { container: '.saude-tipo-pills', item: '.saude-tipo-pill' }
  ];

  const lastRects = new WeakMap();
  const isInternal = new WeakSet();

  function getOrCreateIndicator(container) {
    let ind = container.querySelector(':scope > .swap-indicator');
    if (!ind) {
      isInternal.add(container);
      ind = document.createElement('span');
      ind.className = 'swap-indicator';
      ind.setAttribute('aria-hidden', 'true');
      container.prepend(ind);
      setTimeout(() => isInternal.delete(container), 0);
    }
    return ind;
  }

  function applyRect(ind, rect) {
    ind.style.width = `${rect.width}px`;
    ind.style.height = `${rect.height}px`;
    ind.style.transform = `translate3d(${rect.left}px, ${rect.top}px, 0)`;
    ind.style.opacity = '1';
  }

  function updateContainer(container, itemSel, instant = false) {
    if (!container) return;
    const active = container.querySelector(`:scope > ${itemSel}.active`);
    if (!active || active.offsetWidth === 0 || active.offsetHeight === 0) return;

    const target = {
      left: active.offsetLeft,
      top: active.offsetTop,
      width: active.offsetWidth,
      height: active.offsetHeight
    };

    const prev = lastRects.get(container);
    const hadIndicator = Boolean(container.querySelector(':scope > .swap-indicator'));
    const ind = getOrCreateIndicator(container);
    container.classList.add('has-swap-ready');

    // Se o container foi reconstruído via innerHTML (ex: chips de Saúde),
    // reposiciona no local anterior sem animação e desliza suavemente até o novo.
    if (!hadIndicator && prev && !instant) {
      ind.classList.add('is-instant');
      applyRect(ind, prev);
      void ind.offsetWidth;
      ind.classList.remove('is-instant');
      applyRect(ind, target);
    } else if (instant || !prev) {
      ind.classList.add('is-instant');
      applyRect(ind, target);
      void ind.offsetWidth;
      ind.classList.remove('is-instant');
    } else {
      applyRect(ind, target);
    }

    lastRects.set(container, target);
  }

  function syncAll(instant = false) {
    SELECTORS.forEach(({ container: cSel, item: iSel }) => {
      document.querySelectorAll(cSel).forEach((el) => updateContainer(el, iSel, instant));
    });
  }

  const ro = typeof ResizeObserver !== 'undefined'
    ? new ResizeObserver((entries) => {
        entries.forEach((entry) => {
          const el = entry.target;
          const cfg = SELECTORS.find((s) => el.matches(s.container));
          if (cfg && entry.contentRect.width > 0) {
            updateContainer(el, cfg.item, !lastRects.has(el));
          }
        });
      })
    : null;

  function bindAll() {
    SELECTORS.forEach(({ container: cSel, item: iSel }) => {
      document.querySelectorAll(cSel).forEach((el) => {
        if (el.dataset.swapBound) return;
        el.dataset.swapBound = '1';

        const mo = new MutationObserver((mutations) => {
          if (isInternal.has(el)) return;
          const relevant = mutations.some((m) => {
            if (m.type === 'attributes') return m.target !== el && !m.target.classList?.contains('swap-indicator');
            return true;
          });
          if (relevant) requestAnimationFrame(() => updateContainer(el, iSel, false));
        });

        mo.observe(el, {
          childList: true,
          subtree: true,
          attributes: true,
          attributeFilter: ['class']
        });

        if (ro) ro.observe(el);
        updateContainer(el, iSel, true);
      });
    });
  }

  window.atualizarSwapIndicadores = syncAll;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindAll);
  } else {
    bindAll();
  }

  window.addEventListener('resize', () => syncAll(true));
  if (document.fonts?.ready) {
    document.fonts.ready.then(() => syncAll(true));
  }
})();

/* ==========================================================================
   CONTROLE INTELIGENTE DE TECLADO (SÓ ABRE AO TOCAR EM CAMPO DIGITÁVEL)
   ========================================================================== */
(function initSmartKeyboardControl() {
  function fecharTecladoAtivo() {
    const ativo = document.activeElement;
    if (!ativo) return;
    if (ativo.matches('input, textarea, select, [contenteditable="true"]')) {
      ativo.blur();
    }
  }

  window.fecharTecladoAtivo = fecharTecladoAtivo;

  // 1. Recolhe o teclado sempre que qualquer modal/seletor for aberto
  const obsModais = new MutationObserver((muts) => {
    muts.forEach((m) => {
      const el = m.target;
      const abriu = el.classList.contains('active');
      const estava = el.dataset.kbWasActive === '1';
      if (abriu && !estava) {
        el.dataset.kbWasActive = '1';
        fecharTecladoAtivo();
        requestAnimationFrame(fecharTecladoAtivo);
      } else if (!abriu && estava) {
        el.dataset.kbWasActive = '0';
      }
    });
  });

  document.querySelectorAll('.modal-overlay').forEach((overlay) => {
    obsModais.observe(overlay, { attributes: true, attributeFilter: ['class'] });
  });

  // 2. Recolhe o teclado no click (após soltar o dedo, sem deslocar o modal durante o toque)
  document.addEventListener('click', (e) => {
    const ativo = document.activeElement;
    if (!ativo || !ativo.matches('input, textarea, [contenteditable="true"]')) return;

    const clicouEmCampoDigitavel = e.target.closest(
      'input:not([type="date"]):not([type="time"]):not([type="month"]):not([type="checkbox"]):not([type="radio"]):not([readonly]), textarea, [contenteditable="true"], .compra-val-wrap, .chk-val-wrap, .unit-input-wrap, .nota-voice-card'
    );
    if (!clicouEmCampoDigitavel) {
      ativo.blur();
    }
  }, true);
})();

/* ==========================================================================
   PLACEHOLDERS PADRONIZADOS EM TODOS OS CAMPOS DE DATA, HORA E MÊS
   ========================================================================== */
(function initPickerPlaceholders() {
  const PLACEHOLDERS = {
    date: '00/00/0000',
    time: '00:00',
    month: '00/0000'
  };

  const inputs = Array.from(
    document.querySelectorAll('input[type="date"].soft-input, input[type="time"].soft-input, input[type="month"].soft-input')
  );

  function syncOne(input) {
    const wrap = input.closest('.picker-field-wrap');
    if (!wrap) return;
    wrap.classList.toggle('is-empty', !input.value);
  }

  function syncAll() {
    inputs.forEach(syncOne);
  }

  inputs.forEach((input) => {
    if (input.closest('.picker-field-wrap')) return;
    const wrap = document.createElement('span');
    wrap.className = 'picker-field-wrap';

    const ph = document.createElement('span');
    ph.className = 'picker-placeholder';
    ph.setAttribute('aria-hidden', 'true');
    ph.textContent = input.dataset.placeholder || PLACEHOLDERS[input.type] || '';

    input.parentNode.insertBefore(wrap, input);
    wrap.appendChild(input);
    wrap.appendChild(ph);

    input.addEventListener('change', () => syncOne(input));
    input.addEventListener('input', () => syncOne(input));
    syncOne(input);
  });

  // Sincroniza sempre que qualquer modal abrir ou quando houver troca interna de formulário
  const obs = new MutationObserver(() => requestAnimationFrame(syncAll));
  document.querySelectorAll('.modal-overlay').forEach((overlay) => {
    obs.observe(overlay, { attributes: true, attributeFilter: ['class'] });
  });

  document.addEventListener('click', (e) => {
    if (e.target.closest('.modal-box')) requestAnimationFrame(syncAll);
  });

  window.atualizarPlaceholdersPicker = syncAll;
})();

/* ==========================================================================
   ROLETA (ODÔMETRO) POR DELTA NOS BIG NUMBERS — POUSO SUAVE E BLINDADO
   ========================================================================== */
(function initBigNumberOdometer() {
  const prefersReduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const lastVisibleVal = new Map();
  const internalMut = new WeakSet();

  const DIRECT_IDS = [
    'hero-liquido-val',
    'dock-despesas-val',
    'dock-salario-val',
    'dock-caju-val',
    'wish-total-pendente',
    'wish-total-concluido'
  ];

  function extrairDigitos(str) {
    return (String(str || '').match(/\d/g) || []).map(Number);
  }

  function formatarTextoHeroNegativo(texto) {
    return String(texto || '').replace(/^-\s*/, '- ');
  }

  function aplicarSinalNegativoHero(el, texto) {
    if (!el || el.id !== 'hero-liquido-val') return false;
    const limpo = formatarTextoHeroNegativo(texto);
    if (!limpo.startsWith('-')) return false;
    internalMut.add(el);
    el.innerHTML = `<span class="fh-minus-sign">-</span>${limpo.slice(1)}`;
    setTimeout(() => internalMut.delete(el), 0);
    return true;
  }

  function animarElementoOdometro(el, key) {
    if (!el || internalMut.has(el)) return;
    if (el.querySelector('.odo-digit')) return;

    const bruto = (el.textContent || '').trim();
    const novoTexto = el.id === 'hero-liquido-val' ? formatarTextoHeroNegativo(bruto) : bruto;
    if (!novoTexto || !/\d/.test(novoTexto)) return;

    const visivel = el.offsetParent !== null && el.getBoundingClientRect().width > 0;
    if (!visivel) {
      aplicarSinalNegativoHero(el, novoTexto);
      return;
    }

    const anterior = lastVisibleVal.get(key);
    if (prefersReduced() || document.body.classList.contains('privacy-mode')) {
      lastVisibleVal.set(key, novoTexto);
      aplicarSinalNegativoHero(el, novoTexto);
      return;
    }

    if (anterior === novoTexto) {
      if (el.id === 'hero-liquido-val' && !el.querySelector('.fh-minus-sign')) {
        aplicarSinalNegativoHero(el, novoTexto);
      }
      return;
    }
    if (anterior === undefined && /^R\$\s*0,00$|^0%$/.test(novoTexto)) return;

    const prevDigits = extrairDigitos(anterior || '');
    const newDigits = extrairDigitos(novoTexto);
    lastVisibleVal.set(key, novoTexto);

    if (newDigits.length === 0) return;

    clearTimeout(el._odoTimer);
    internalMut.add(el);

    const frag = document.createDocumentFragment();
    let digitIdx = 0;
    let animCount = 0;
    const totalDigits = newDigits.length;
    const tracksParaAnimar = [];

    for (const ch of novoTexto) {
      if (/\d/.test(ch)) {
        const dNovo = Number(ch);
        const posDireita = totalDigits - 1 - digitIdx;
        const idxPrev = prevDigits.length - 1 - posDireita;
        const dAnt = idxPrev >= 0 ? prevDigits[idxPrev] : 0;
        digitIdx++;

        if (dAnt === dNovo) {
          frag.appendChild(document.createTextNode(ch));
        } else {
          const delay = Math.min(animCount * 28, 160);
          animCount++;

          const slot = document.createElement('span');
          slot.className = 'odo-digit';
          slot.setAttribute('aria-hidden', 'true');

          const spacer = document.createElement('span');
          spacer.className = 'odo-spacer';
          spacer.textContent = ch;

          const track = document.createElement('span');
          track.className = 'odo-track';
          track.style.transform = `translate3d(0, ${-dAnt * 100}%, 0)`;
          track.style.transitionDelay = `${delay}ms`;

          for (let n = 0; n <= 9; n++) {
            const num = document.createElement('span');
            num.textContent = String(n);
            track.appendChild(num);
          }

          slot.appendChild(spacer);
          slot.appendChild(track);
          frag.appendChild(slot);
          tracksParaAnimar.push({ track, alvo: dNovo });
        }
      } else if (el.id === 'hero-liquido-val' && ch === '-') {
        const minus = document.createElement('span');
        minus.className = 'fh-minus-sign';
        minus.textContent = '-';
        frag.appendChild(minus);
      } else {
        frag.appendChild(document.createTextNode(ch));
      }
    }

    if (tracksParaAnimar.length === 0) {
      internalMut.delete(el);
      aplicarSinalNegativoHero(el, novoTexto);
      return;
    }

    el.setAttribute('aria-label', novoTexto);
    el.textContent = '';
    el.appendChild(frag);

    void el.offsetHeight;

    requestAnimationFrame(() => {
      tracksParaAnimar.forEach(({ track, alvo }) => {
        track.classList.add('is-rolling');
        track.style.transform = `translate3d(0, ${-alvo * 100}%, 0)`;
      });
    });

    const maxDelay = Math.min(Math.max(0, animCount - 1) * 28, 160);
    el._odoTimer = setTimeout(() => {
      if (!el.isConnected || !el.querySelector('.odo-digit')) return;
      internalMut.add(el);
      if (el.id === 'hero-liquido-val' && novoTexto.startsWith('-')) {
        el.innerHTML = `<span class="fh-minus-sign">-</span>${novoTexto.slice(1)}`;
      } else {
        el.textContent = novoTexto;
      }
      el.removeAttribute('aria-label');
      setTimeout(() => internalMut.delete(el), 0);
    }, 680 + maxDelay);

    setTimeout(() => internalMut.delete(el), 0);
  }

  function verificarTodosBigNumbers() {
    DIRECT_IDS.forEach((id) => animarElementoOdometro($(id), id));
    document.querySelectorAll('#melinda-hero-card .melinda-birth-val').forEach((el, i) => {
      animarElementoOdometro(el, `mel-birth-${i}`);
    });
    const melPct = document.querySelector('#mel-vac-resumo .mel-prog-pct');
    if (melPct) animarElementoOdometro(melPct, 'mel-vac-pct');
  }

  DIRECT_IDS.forEach((id) => {
    const el = $(id);
    if (!el) return;
    const mo = new MutationObserver(() => {
      if (internalMut.has(el)) return;
      animarElementoOdometro(el, id);
    });
    mo.observe(el, { childList: true, characterData: true, subtree: true });
  });

  ['melinda-hero-card', 'mel-vac-resumo'].forEach((containerId) => {
    const box = $(containerId);
    if (!box) return;
    const mo = new MutationObserver(() => {
      requestAnimationFrame(verificarTodosBigNumbers);
    });
    mo.observe(box, { childList: true });
  });

  document.addEventListener('click', (e) => {
    if (e.target.closest('.mob-btn, .nav-btn, .sub-tab-btn, .melinda-nav-card, .drawer-item')) {
      setTimeout(verificarTodosBigNumbers, 60);
    }
  });

  window.atualizarOdometros = verificarTodosBigNumbers;
})();

/* ==========================================================================
   MICROANIMAÇÕES SEMÂNTICAS EM ÍCONES E BOTÕES (2 RITMOS)
   ========================================================================== */
(function initSemanticIconMotion() {
  const prefersReduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  function dispararAnimacao(btn, cls, duracao = 280) {
    btn.classList.remove(cls);
    void btn.offsetWidth;
    btn.classList.add(cls);
    clearTimeout(btn._iconAnimTimer);
    btn._iconAnimTimer = setTimeout(() => btn.classList.remove(cls), duracao);
  }

  document.addEventListener('click', (e) => {
    // Deixa cliques programáticos (do nosso bypass) seguirem direto
    if (!e.isTrusted || prefersReduced()) return;

    const btn = e.target.closest('button');
    if (!btn || btn.disabled || btn.dataset.animLock === '1') return;

    // 1. Ações síncronas (sem atraso): privacidade, pino e botão fechar "X"
    if (btn.id === 'btn-privacy-toggle') {
      dispararAnimacao(btn, 'is-anim-blink', 260);
      return;
    }
    if (btn.classList.contains('note-pin-btn')) {
      dispararAnimacao(btn, 'is-anim-pin', 280);
      return;
    }
    if (btn.classList.contains('wish-dd-trigger')) {
      dispararAnimacao(btn, 'is-anim-pop', 220);
      return;
    }
    if (btn.matches('.modal-icon-btn[title="Fechar"], .reg-sheet-close:not(.danger)')) {
      dispararAnimacao(btn, 'is-anim-close', 220);
      return;
    }

    // Não atrasa ações que exigem gesto síncrono (copiar, voz)
    if (btn.matches('.copy-icon-btn, .plano-quick-btn, .nota-voice-card, #btn-search-voice')) return;

    // 2. Botão "Excluir / Descartar" dentro dos modais de confirmação (~180ms de microanimação)
    if (btn.classList.contains('confirm-btn-danger')) {
      e.preventDefault();
      e.stopImmediatePropagation();
      btn.dataset.animLock = '1';
      haptic(12);
      dispararAnimacao(btn, 'is-anim-danger-confirm', 240);
      setTimeout(() => {
        try {
          btn.click();
        } finally {
          setTimeout(() => delete btn.dataset.animLock, 180);
        }
      }, 180);
      return;
    }

    // 3. Ritmo de Conclusão (~300ms): botão circular "✓" nos Bottom Sheets
    if (btn.classList.contains('modal-circle-action')) {
      const isCheck = Boolean(btn.querySelector('polyline[points*="20 6"]'));
      const isAdvance = Boolean(btn.querySelector('polyline[points*="12 5 19 12"]'));
      const isPlus = Boolean(btn.querySelector('line[x1="12"][y1="5"]'));

      e.preventDefault();
      e.stopImmediatePropagation();
      btn.dataset.animLock = '1';
      haptic(10);

      if (isCheck) {
        btn.classList.add('is-confirming');
        setTimeout(() => {
          try {
            btn.click();
          } finally {
            setTimeout(() => {
              btn.classList.remove('is-confirming');
              delete btn.dataset.animLock;
            }, 220);
          }
        }, 300);
      } else {
        const cls = isAdvance ? 'is-anim-advance' : (isPlus ? 'is-anim-plus' : 'is-anim-pop');
        dispararAnimacao(btn, cls, 260);
        setTimeout(() => {
          try {
            btn.click();
          } finally {
            setTimeout(() => delete btn.dataset.animLock, 120);
          }
        }, 85);
      }
      return;
    }

    // 4. Ritmo de Conclusão rápida (~220ms): check de pagar despesa e concluir compra
    if (btn.matches('.pay-circle-btn, .wish-check:not(.checked)')) {
      e.preventDefault();
      e.stopImmediatePropagation();
      btn.dataset.animLock = '1';
      haptic(10);
      btn.classList.add('is-check-pop');
      setTimeout(() => {
        try {
          btn.click();
        } finally {
          setTimeout(() => {
            btn.classList.remove('is-check-pop');
            delete btn.dataset.animLock;
          }, 160);
        }
      }, 220);
      return;
    }

    // 5. Ritmo de Abertura (~85ms | Lixeira ~130ms): FAB "+", engrenagem, lixeira, editar, filtro
    let animCls = '';
    if (btn.classList.contains('mob-fab')) {
      animCls = 'is-anim-plus';
    } else if (btn.id === 'btn-melinda-config') {
      animCls = 'is-anim-gear';
    } else if (btn.matches('.modal-icon-btn.danger, .icon-action-btn.danger, .reg-sheet-close.danger')) {
      animCls = 'is-anim-trash';
    } else if (btn.matches('#btn-plano-editar-topo, .modal-icon-btn[title*="Editar"], .icon-action-btn[title*="Editar"]')) {
      animCls = 'is-anim-pencil';
    } else if (btn.matches('.icon-action-btn, .hero-year-btn, .nota-chk-entry-btn')) {
      animCls = 'is-anim-pop';
    }

    if (animCls) {
      e.preventDefault();
      e.stopImmediatePropagation();
      btn.dataset.animLock = '1';
      haptic(8);
      dispararAnimacao(btn, animCls, 280);
      const atraso = animCls === 'is-anim-trash' ? 130 : 85;
      setTimeout(() => {
        try {
          btn.click();
        } finally {
          setTimeout(() => delete btn.dataset.animLock, 160);
        }
      }, atraso);
    }
  }, true);
})();
