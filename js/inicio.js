/* ==========================================================================
   MÓDULO INÍCIO: VITTAHUB NEO-GLASS (HERO TRANSLÚCIDO + BENTO GRID 2x2)
   ========================================================================== */

function obterSaudacaoHorario() {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return 'Bom dia';
  if (h >= 12 && h < 18) return 'Boa tarde';
  return 'Boa noite';
}

function obterDataCurtaHeaderInicio() {
  const d = new Date();
  const dias = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const meses = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  return `${dias[d.getDay()]}, ${String(d.getDate()).padStart(2, '0')} ${meses[d.getMonth()]}`;
}

function formatarValorLiquidoHero(valor) {
  const num = Number(valor) || 0;
  const absFmt = formatBRL(Math.abs(num));
  if (num < 0) {
    return `<span class="bento-minus-sign">-</span><span>${absFmt}</span>`;
  }
  return `<span>${absFmt}</span>`;
}

function abrirAtalhoFinancasInicio(sub = 'visao') {
  haptic(8);
  subAbaFinancas = sub;
  trocarAba('financas');
}

function abrirAtalhoNotasInicio(sub = 'pessoais') {
  haptic(8);
  abaAnterior = 'inicio';
  trocarAba('notas');
  if (typeof trocarSubAbaNotas === 'function') {
    trocarSubAbaNotas(sub);
  }
}

function abrirModalAcoesInicio() {
  haptic(8);
  $('modal-inicio-acoes')?.classList.add('active');
}

function executarAcaoRapidaInicio(tipo) {
  haptic(8);
  fecharModal('modal-inicio-acoes');
  if (tipo === 'financas') abrirModalNovoRegistro();
  else if (tipo === 'saude') abrirModalSaude();
  else if (tipo === 'nota') abrirModalNota();
  else if (tipo === 'compra') abrirModalCompra();
}

function animarBarrasBentoInicio() {
  const barras = document.querySelectorAll('#inicio-bento-root .bento-prog-fill[data-target-width]');
  if (!barras.length) return;

  const disparar = () => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        barras.forEach((el) => {
          el.style.width = el.dataset.targetWidth || '0%';
        });
      });
    });
  };

  const splash = document.getElementById('vh-splash');
  if (splash && splash.isConnected && !splash.classList.contains('is-done')) {
    window.addEventListener('vittahub:splash-complete', disparar, { once: true });
    setTimeout(disparar, 5500);
  } else {
    disparar();
  }
}

function renderizarInicio() {
  const container = $('inicio-bento-root');
  if (!container) return;

  // 1. Pílula de data curta no cabeçalho (Sex, 18 Dez)
  const datePillEl = $('header-home-date');
  if (datePillEl) {
    datePillEl.textContent = obterDataCurtaHeaderInicio();
  }

  // 2. Saudação dinâmica + Mês de referência
  const nome = typeof obterNomeExibicao === 'function' ? obterNomeExibicao(currentUser) : '';
  const saudacao = `${obterSaudacaoHorario()}${nome ? `, ${nome}` : ''}`;

  const mesAtual = mesAtualFormatado();
  const temNoMesAtual = historicoDespesas.some((d) => d.mes === mesAtual) || historicoReceitas.some((r) => r.mes === mesAtual);
  const mesRef = temNoMesAtual ? mesAtual : (ciclosDisponiveis[0] || mesAtual);
  const [mRefStr, aRefStr] = mesRef.split('/');
  const nomeMesRef = NOMES_MESES[mRefStr] || mRefStr;
  const rotuloMesAno = `${nomeMesRef} ${aRefStr || ''}`.trim();

  // 3. Resumo Financeiro
  const recMes = historicoReceitas.find((r) => r.mes === mesRef);
  const salarioMes = Number(recMes?.valor || 0);
  const despMes = historicoDespesas.filter((d) => d.mes === mesRef);

  let totalDespMes = 0;
  let totalCajuMes = 0;
  let totalPagasMes = 0;
  let qtdPendentesMes = 0;

  despMes.forEach((d) => {
    const val = Number(d.valor || 0);
    totalDespMes += val;
    if (isDespesaCaju(d)) totalCajuMes += val;
    if (d.status === 'PAGO') totalPagasMes += val;
    else qtdPendentesMes++;
  });

  const liquidoMes = salarioMes - (totalDespMes - totalCajuMes);
  const pctPagoMes = totalDespMes > 0 ? Math.round((totalPagasMes / totalDespMes) * 100) : 0;

  // 4. Resumo Saúde
  const agora = Date.now();
  const proximosSaude = (historicoSaude || [])
    .filter((s) => !s.concluido && typeof dataHoraTimestamp === 'function' && dataHoraTimestamp(s) >= agora)
    .sort((a, b) => dataHoraTimestamp(a) - dataHoraTimestamp(b));
  const proxSaude = proximosSaude[0] || null;
  const countdownSaude = proxSaude && typeof rotuloContagemSaude === 'function' ? rotuloContagemSaude(proxSaude.data) : '';
  const dataProxSaude = proxSaude && typeof formatarDataCurtaSaude === 'function'
    ? `${formatarDataCurtaSaude(proxSaude.data)}${proxSaude.hora ? ` • ${proxSaude.hora}` : ''}`
    : '';
  const rotuloTipoSaude = proxSaude
    ? (String(proxSaude.tipo || '').toLowerCase() === 'exame' ? 'Próximo exame' : 'Próxima consulta')
    : '';
  const medicoCurto = proxSaude?.medico
    ? String(proxSaude.medico).split(/\s[-–•]\s/)[0].trim()
    : '';

  // 5. Resumo Melinda
  const pMel = melindaPerfil || { nome: 'Melinda', data_nascimento: '' };
  const idadeMel = typeof calcularIdadeMelinda === 'function' ? calcularIdadeMelinda(pMel.data_nascimento) : '—';
  let totalDosesMel = 0;
  let aplicadasMel = 0;
  const hojeISO = new Date().toISOString().split('T')[0];
  const proxDosesMel = [];

  (melindaVacinas || []).forEach((v) => {
    const doses = Array.isArray(v.doses) ? v.doses : [];
    totalDosesMel += doses.length;
    const apl = doses.filter((d) => d.data_aplicacao).length;
    aplicadasMel += apl;
    doses.forEach((d) => {
      if (d.data_proxima && (apl < doses.length || d.data_proxima >= hojeISO)) {
        proxDosesMel.push({ vacNome: v.nome, data: d.data_proxima });
      }
    });
  });

  const pctVacMel = totalDosesMel > 0 ? Math.round((aplicadasMel / totalDosesMel) * 100) : 0;
  const proxVacMel = proxDosesMel
    .filter((x) => x.data >= hojeISO)
    .sort((a, b) => a.data.localeCompare(b.data))[0] || null;

  // 6. Resumo Anotações
  const notaDestaque = (todasNotas || []).find((n) => n.fixada) || (todasNotas || [])[0] || null;
  const totalNotas = (todasNotas || []).length;
  const chkNota = notaDestaque && Array.isArray(notaDestaque.checklist) ? notaDestaque.checklist : [];
  const feitosChkNota = chkNota.filter((c) => c.feito).length;
  const totalValorChkNota = chkNota.reduce((s, item) => {
    const val = typeof parseValorBR === 'function'
      ? parseValorBR(item.valor)
      : (parseFloat(String(item.valor || '').replace(/\./g, '').replace(',', '.')) || 0);
    return s + val;
  }, 0);
  const resumoChkNota = chkNota.length > 0
    ? `${feitosChkNota}/${chkNota.length}${totalValorChkNota > 0 ? ` • ${formatBRL(totalValorChkNota)}` : ''}`
    : '';

  // 7. Resumo Compras
  const comprasPendentes = (listaCompras || []).filter((c) => !c.concluido);
  const valorComprasPendentes = comprasPendentes.reduce((s, c) => s + Number(c.valor || 0), 0);

  // Pílulas do rodapé translúcido do Card Hero
  const footPills = [];
  if (proximosSaude.length > 0) {
    footPills.push(`
      <button type="button" class="bento-foot-pill is-accent" onclick="event.stopPropagation(); haptic(6); trocarAba('saude')">
        ${proximosSaude.length} ${proximosSaude.length === 1 ? 'compromisso' : 'compromissos'}
      </button>`);
  }
  if (totalDespMes > 0) {
    if (qtdPendentesMes > 0) {
      footPills.push(`
        <button type="button" class="bento-foot-pill" onclick="event.stopPropagation(); abrirAtalhoFinancasInicio('registros')">
          ${qtdPendentesMes} ${qtdPendentesMes === 1 ? 'pendente' : 'pendentes'}
        </button>`);
    } else {
      footPills.push(`
        <button type="button" class="bento-foot-pill is-ok" onclick="event.stopPropagation(); abrirAtalhoFinancasInicio('registros')">
          Contas em dia
        </button>`);
    }
  }
  if (footPills.length === 0) {
    footPills.push(`<span class="bento-foot-pill is-static">Tudo em dia</span>`);
  }

  container.innerHTML = `
    <!-- Bloco Editorial de Saudação (FORA do Card Hero) -->
    <div class="bento-greeting-block">
      <h1 class="bento-greeting-title">${escHtml(saudacao)}</h1>
      <p class="bento-greeting-sub">Seu resumo familiar de ${escHtml(rotuloMesAno)}</p>
    </div>

    <!-- Card Hero de Finanças (Branco + Rodapé Translúcido Neo-Glass) -->
    <div class="bento-hero bento-hero-fin" onclick="abrirAtalhoFinancasInicio('registros')">
      <div class="bento-hero-inner">
        <div class="bento-hero-top-sec">
          <div class="bento-card-head">
            <div class="bento-card-kicker">
              <span class="bento-icon-badge is-blue">
                <svg viewBox="0 0 24 24"><rect x="2.5" y="5.5" width="19" height="13" rx="3.5"></rect><path d="M16 12h.01"></path><path d="M2.5 10h19"></path></svg>
              </span>
              <span>Finanças • ${escHtml(nomeMesRef)}</span>
            </div>
            <button type="button" class="bento-visao-pill" onclick="event.stopPropagation(); abrirAtalhoFinancasInicio('visao')">
              <span>Visão</span>
              <svg viewBox="0 0 24 24"><polyline points="9 18 15 12 9 6"></polyline></svg>
            </button>
          </div>

          <div class="bento-fin-main">
            <div>
              <div class="bento-fin-label">Líquido previsto</div>
              <div class="bento-hero-val bento-secret">${formatarValorLiquidoHero(liquidoMes)}</div>
            </div>
            <div class="bento-fin-right">
              <div class="bento-fin-label">Despesas</div>
              <div class="bento-fin-subval bento-secret">${formatBRL(totalDespMes)}</div>
            </div>
          </div>
        </div>

        <div class="bento-hero-foot-sec">
          <div class="bento-hero-foot-row">
            <div class="bento-hero-foot-pills">
              ${footPills.join('')}
            </div>
            <span class="bento-hero-pct">
              ${totalDespMes === 0 ? 'Sem despesas' : `${pctPagoMes}% pago`}
            </span>
          </div>

          <div class="bento-prog-track is-hero-foot">
            <div class="bento-prog-fill is-hero-foot" data-target-width="${totalDespMes > 0 ? pctPagoMes : 0}%" style="width: 0%;"></div>
          </div>
        </div>
      </div>
    </div>

    <!-- Divisória acima do Bento Grid -->
    <div class="bento-section-divider">Visão geral</div>

    <!-- Linha 1 do Grid 2x2: Saúde + Melinda -->
    <div class="bento-grid-2">
      <!-- Card Saúde -->
      <button type="button" class="bento-card bento-saude" onclick="haptic(8); trocarAba('saude')">
        <div class="bento-card-head">
          <span class="bento-icon-badge is-teal">
            <svg viewBox="0 0 24 24"><path d="M19.5 12.572l-7.5 7.428l-7.5 -7.428a5 5 0 1 1 7.5 -6.566a5 5 0 1 1 7.5 6.572"></path><path d="M9.5 12h2l1 -2.5l1.5 5l1 -2.5h1.5"></path></svg>
          </span>
          ${countdownSaude ? `<span class="bento-chip is-accent">${escHtml(countdownSaude)}</span>` : '<span class="bento-chip">Saúde</span>'}
        </div>

        <div class="bento-card-body">
          ${proxSaude
            ? `
              <div class="bento-card-eyebrow">${escHtml(rotuloTipoSaude)}</div>
              <div class="bento-card-title">${escHtml(proxSaude.titulo)}</div>
              <div class="bento-card-meta">${escHtml(dataProxSaude)}</div>
              <div class="bento-card-foot">${escHtml(proxSaude.pessoa)}${medicoCurto ? ` • ${escHtml(medicoCurto)}` : ''}</div>
            `
            : `
              <div class="bento-card-eyebrow">Acompanhamento</div>
              <div class="bento-card-title">Tudo em dia</div>
              <div class="bento-card-meta">Nenhum agendamento futuro</div>
            `}
        </div>
      </button>

      <!-- Card Melinda -->
      <button type="button" class="bento-card bento-melinda" onclick="haptic(8); trocarAba('melinda')">
        <div class="bento-card-head">
          <span class="bento-icon-badge is-pink">
            <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"></circle><path d="M9 10h.01"></path><path d="M15 10h.01"></path><path d="M9.5 14.5a3.5 3.5 0 0 0 5 0"></path><path d="M12 3c.5 1.5 1.8 2 3 2"></path></svg>
          </span>
          <span class="bento-chip is-pink">${escHtml(idadeMel)}</span>
        </div>

        <div class="bento-card-body">
          <div class="bento-card-title">Melinda</div>
          <div class="bento-mel-vac-row">
            <span>Vacinas</span>
            <strong>${pctVacMel}%</strong>
          </div>
          <div class="bento-prog-track is-pink">
            <div class="bento-prog-fill is-pink" data-target-width="${pctVacMel}%" style="width: 0%;"></div>
          </div>
          <div class="bento-card-foot">
            ${proxVacMel ? `Próx: ${escHtml(proxVacMel.vacNome)}` : `${aplicadasMel}/${totalDosesMel} doses`}
          </div>
        </div>
      </button>
    </div>

    <!-- Linha 2 do Grid 2x2: Anotações + Compras -->
    <div class="bento-grid-2">
      <!-- Card Anotações -->
      <button type="button" class="bento-card bento-notas" onclick="abrirAtalhoNotasInicio('pessoais')">
        <div class="bento-card-head">
          <span class="bento-icon-badge is-amber">
            <svg viewBox="0 0 24 24"><path d="M14.5 3H6.5A2.5 2.5 0 0 0 4 5.5v13A2.5 2.5 0 0 0 6.5 21h11a2.5 2.5 0 0 0 2.5-2.5V8.5L14.5 3z"></path><polyline points="14 3 14 9 20 9"></polyline><line x1="8" y1="13" x2="16" y2="13"></line><line x1="8" y1="17" x2="13" y2="17"></line></svg>
          </span>
          <span class="bento-chip">${totalNotas} ${totalNotas === 1 ? 'nota' : 'notas'}</span>
        </div>

        <div class="bento-card-body">
          ${notaDestaque
            ? `
              <div class="bento-card-title">${escHtml(notaDestaque.titulo)}</div>
              ${resumoChkNota
                ? `<div class="bento-note-chk"><span class="bento-secret">${escHtml(resumoChkNota)}</span></div>`
                : `<div class="bento-card-meta">${escHtml(notaDestaque.texto || (notaDestaque.fixada ? 'Nota fixada' : 'Toque para abrir'))}</div>`}
            `
            : `
              <div class="bento-card-title">Anotações</div>
              <div class="bento-card-meta">Nenhuma nota criada ainda</div>
            `}
        </div>
      </button>

      <!-- Card Compras -->
      <button type="button" class="bento-card bento-compras" onclick="abrirAtalhoNotasInicio('compras')">
        <div class="bento-card-head">
          <span class="bento-icon-badge is-green">
            <svg viewBox="0 0 24 24"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"></path><line x1="3" y1="6" x2="21" y2="6"></line><path d="M16 10a4 4 0 0 1-8 0"></path></svg>
          </span>
          <span class="bento-chip">${comprasPendentes.length} ${comprasPendentes.length === 1 ? 'item' : 'itens'}</span>
        </div>

        <div class="bento-card-body">
          <div class="bento-card-eyebrow">Compras</div>
          <div class="bento-compras-val bento-secret">${formatBRL(valorComprasPendentes)}</div>
          <div class="bento-card-foot">${comprasPendentes.length > 0 ? 'A comprar' : 'Lista concluída'}</div>
        </div>
      </button>
    </div>
  `;

  animarBarrasBentoInicio();
}
