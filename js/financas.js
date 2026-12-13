/* ==========================================================================
   MÓDULO FINANÇAS: VISÃO GERAL, GRÁFICOS, REGISTROS & MODO DISCRETO
   ========================================================================== */

function renderizarVisaoGeral() {
  const filtroAno = $('seletor-ano-geral').value || 'todos';
  const rotuloPeriodo = filtroAno === 'todos' ? 'Todos os anos' : `Ano ${filtroAno}`;
  atualizarIndicadoresCalendario();

  const receitasFiltradas = filtroAno === 'todos'
    ? historicoReceitas
    : historicoReceitas.filter((r) => r.mes && r.mes.endsWith('/' + filtroAno));

  const despesasFiltradas = filtroAno === 'todos'
    ? historicoDespesas
    : historicoDespesas.filter((d) => d.mes && d.mes.endsWith('/' + filtroAno));

  const salarioTotal = receitasFiltradas.reduce((s, r) => s + Number(r.valor || 0), 0);
  let totalDespesas = 0, totalCaju = 0;
  despesasFiltradas.forEach((d) => {
    const val = Number(d.valor || 0);
    totalDespesas += val;
    if (isDespesaCaju(d)) totalCaju += val;
  });

  const liquidoTotal = salarioTotal - (totalDespesas - totalCaju);

  if (abaAtual === 'visao-geral') {
    atualizarHeroCards({
      subtitulo: 'Saldo livre acumulado • Salário − (Despesas − Caju)',
      salarioLabel: 'Salário Acumulado',
      salarioSub: rotuloPeriodo,
      salario: salarioTotal,
      despesas: totalDespesas,
      caju: totalCaju,
      liquido: liquidoTotal
    });
  }

  const pagas = despesasFiltradas.filter((d) => d.status === 'PAGO').reduce((s, d) => s + Number(d.valor || 0), 0);
  const pendentes = despesasFiltradas.filter((d) => d.status !== 'PAGO').reduce((s, d) => s + Number(d.valor || 0), 0);
  renderizarBateriaStatus(pagas, pendentes);

  const mapaCat = {};
  despesasFiltradas.forEach((d) => {
    mapaCat[d.nome] = (mapaCat[d.nome] || 0) + Number(d.valor || 0);
  });
  const catsOrdenadas = Object.entries(mapaCat).sort((a, b) => b[1] - a[1]);
  const maiorCat = catsOrdenadas.length > 0 ? catsOrdenadas[0][1] : 0;
  const totalCatGeral = catsOrdenadas.reduce((s, c) => s + c[1], 0);
  const csApp = getComputedStyle(document.body);
  const corTemaPrim = csApp.getPropertyValue('--primary').trim() || '#007E94';
  const corTemaMid = csApp.getPropertyValue('--hero-mid').trim() || '#005867';
  const corTemaDark = csApp.getPropertyValue('--hero-bg').trim() || '#003842';
  const coresBreakdown = [corTemaPrim, corTemaMid, corTemaDark, '#059669', '#d97706', '#64828a'];

  const iconeCategoria = (nome) => {
    const n = normalizarTexto(nome);
    if (n.includes('energia')) return '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon>';
    if (n.includes('agua')) return '<path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"></path>';
    if (n.includes('internet')) return '<path d="M5 12.55a11 11 0 0 1 14.08 0"></path><path d="M8.53 16.11a6 6 0 0 1 6.95 0"></path><line x1="12" y1="20" x2="12.01" y2="20"></line>';
    if (n.includes('seguro')) return '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>';
    if (n.includes('financ')) return '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path><polyline points="9 22 9 12 15 12 15 22"></polyline>';
    return '<rect x="2.5" y="5.5" width="19" height="13" rx="3.5"></rect><path d="M2.5 10h19"></path>';
  };

  const bdEl = $('lista-categorias-breakdown');
  if (catsOrdenadas.length === 0) {
    bdEl.innerHTML = `<p style="color:var(--text-muted); font-size:0.84rem; text-align:center; padding:18px 0;">Nenhuma despesa no período.</p>`;
  } else {
    bdEl.innerHTML = catsOrdenadas.map(([nome, valor], idx) => {
      const pctBarra = maiorCat > 0 ? Math.max(6, Math.round((valor / maiorCat) * 100)) : 0;
      const pctTotal = totalCatGeral > 0 ? Math.round((valor / totalCatGeral) * 100) : 0;
      const cor = coresBreakdown[idx % coresBreakdown.length];
      return `
        <div class="cat-bd-row">
          <div class="cat-bd-icon" style="background:${cor}18; color:${cor};">
            <svg viewBox="0 0 24 24">${iconeCategoria(nome)}</svg>
          </div>
          <div class="cat-bd-mid">
            <div class="cat-bd-top">
              <span class="cat-bd-name">${escHtml(nome)}<span class="cat-bd-pct">${pctTotal}%</span></span>
              <span class="cat-bd-val">${formatBRL(valor)}</span>
            </div>
            <div class="cat-bd-track">
              <div class="cat-bd-fill" style="width:${pctBarra}%; background:${cor};"></div>
            </div>
          </div>
        </div>`;
    }).join('');
  }
  chartEnergia = criarGraficoConsumo({
    canvasId: 'chart-energia',
    instanciaAtual: chartEnergia,
    despesas: despesasFiltradas,
    palavraChave: 'energia',
    corPadrao: corTemaPrim,
    mediaLabelId: 'media-energia-label',
    mostrarAnoNoEixo: filtroAno === 'todos'
  });

  chartAgua = criarGraficoConsumo({
    canvasId: 'chart-agua',
    instanciaAtual: chartAgua,
    despesas: despesasFiltradas,
    palavraChave: 'agua',
    corPadrao: corTemaMid,
    mediaLabelId: 'media-agua-label',
    mostrarAnoNoEixo: filtroAno === 'todos'
  });
}

let _ultimoStatusDespesas = { pagas: 0, pendentes: 0, total: 0, pctPago: 0, pctPendente: 0 };

function renderizarBateriaStatus(pagas, pendentes) {
  const total = pagas + pendentes;
  const pctPago = total > 0 ? Math.round((pagas / total) * 100) : 0;
  const pctPendente = total > 0 ? 100 - pctPago : 0;
  _ultimoStatusDespesas = { pagas, pendentes, total, pctPago, pctPendente };

  const pctEl = $('hero-status-pct');
  const fillEl = $('hero-status-fill');
  const pillEl = $('hero-status-pill');

  if (pctEl) pctEl.textContent = `${pctPago}%`;
  if (fillEl) {
    const largura = total > 0 && pctPago > 0 ? Math.max(8, pctPago) : 0;
    fillEl.style.width = `${largura}%`;
  }
  if (pillEl) {
    pillEl.classList.toggle('is-empty', total <= 0);
  }
}

function mostrarDetalhesStatusDespesas() {
  haptic(8);
  const { pendentes, total, pctPendente } = _ultimoStatusDespesas;
  if (total <= 0) return showToast('Nenhuma despesa registrada no período.');
  if (pendentes <= 0 || pctPendente <= 0) return showToast('Tudo pago • 0% pendente');
  if (document.body.classList.contains('privacy-mode')) {
    return showToast(`${pctPendente}% ainda pendente`);
  }
  showToast(`${pctPendente}% pendente • Restam ${formatBRL(pendentes)}`);
}

function criarGraficoConsumo({ canvasId, instanciaAtual, despesas, palavraChave, corPadrao, mediaLabelId, mostrarAnoNoEixo }) {
  const filtradas = despesas.filter((d) => normalizarTexto(d.nome).includes(palavraChave));

  const mapaMes = {};
  filtradas.forEach((d) => {
    if (!d.mes) return;
    mapaMes[d.mes] = (mapaMes[d.mes] || 0) + Number(d.valor || 0);
  });

  const mesesOrdenados = Object.keys(mapaMes).sort((a, b) => mesParaNumero(a) - mesParaNumero(b));
  const valores = mesesOrdenados.map((m) => mapaMes[m]);
  const media = valores.length > 0 ? valores.reduce((s, v) => s + v, 0) / valores.length : 0;
  $(mediaLabelId).textContent = formatBRL(media);

  const labelsEixo = mesesOrdenados.map((m) => {
    const [mes, ano] = m.split('/');
    return mostrarAnoNoEixo ? `${MESES_CURTOS[mes] || mes}/${String(ano).slice(-2)}` : (MESES_CURTOS[mes] || mes);
  });

  const coresBarras = valores.map((_, idx) => (idx === valores.length - 1 ? '#0284c7' : corPadrao));
  const linhaMedia = valores.map(() => media);

  if (instanciaAtual) instanciaAtual.destroy();

  return new Chart($(canvasId), {
    type: 'bar',
    data: {
      labels: labelsEixo,
      datasets: [
        {
          type: 'line',
          label: 'Média',
          data: linhaMedia,
          borderColor: '#d97706',
          borderWidth: 2.5,
          borderDash: [6, 5],
          pointRadius: 0,
          pointHoverRadius: 0,
          fill: false,
          order: 1
        },
        {
          type: 'bar',
          label: 'Consumo',
          data: valores,
          backgroundColor: coresBarras,
          hoverBackgroundColor: coresBarras,
          borderRadius: { topLeft: 6, topRight: 6 },
          maxBarThickness: 40,
          order: 2
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      events: ['click', 'mousemove', 'touchstart', 'mouseout'],
      interaction: { mode: 'index', intersect: true },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#0f172a',
          cornerRadius: 10,
          padding: 10,
          displayColors: false,
          filter: (item) => item.dataset.type === 'bar',
          callbacks: {
            title: (items) => {
              const idx = items[0]?.dataIndex;
              const mesRaw = mesesOrdenados[idx];
              return mesRaw ? formatarRotuloCiclo(mesRaw) : '';
            },
            label: (ctx) => `Valor: ${formatBRL(ctx.parsed.y)}`
          }
        }
      },
      scales: {
        y: {
          beginAtZero: true,
          grid: { color: document.body.classList.contains('dark-mode') ? 'rgba(255, 255, 255, 0.08)' : '#f1f5f9' },
          ticks: {
            color: document.body.classList.contains('dark-mode') ? '#9fb5bd' : '#64828a',
            font: { family: 'Inter', size: 11 },
            callback: (val) => `R$ ${val}`
          }
        },
        x: {
          grid: { display: false },
          ticks: {
            color: document.body.classList.contains('dark-mode') ? '#9fb5bd' : '#64828a',
            font: { family: 'Inter', size: 11 }
          }
        }
      }
    }
  });
}

/* REGISTROS MENSAIS */

/* REGISTROS MENSAIS */
let filtroStatusReg = 'todos';

function renderizarRegistrosMes() {
  const mes = $('seletor-mes').value;
  if (!mes) return;
  atualizarIndicadoresCalendario();

  const [mPill, aPill] = mes.split('/');
  if ($('reg-pill-mes-titulo')) $('reg-pill-mes-titulo').textContent = `${NOMES_MESES[mPill] || mPill} ${aPill}`;

  const recMes = historicoReceitas.find((r) => r.mes === mes);
  const salario = Number(recMes?.valor || 0);
  const despesasMes = historicoDespesas.filter((d) => d.mes === mes);

  let totalDespesas = 0, totalCaju = 0;
  despesasMes.forEach((d) => {
    const val = Number(d.valor || 0);
    totalDespesas += val;
    if (isDespesaCaju(d)) totalCaju += val;
  });

  const liquido = salario - (totalDespesas - totalCaju);

  if (abaAtual === 'registros') {
    atualizarHeroCards({
      subtitulo: 'Sobra prevista do salário no mês selecionado',
      salarioLabel: 'Último Salário',
      salarioSub: 'Entrada do mês',
      salario: salario,
      despesas: totalDespesas,
      caju: totalCaju,
      liquido: liquido
    });
  }

  const pagasMes = despesasMes.filter((d) => d.status === 'PAGO').reduce((s, d) => s + Number(d.valor || 0), 0);
  const pendentesMes = despesasMes.filter((d) => d.status !== 'PAGO').reduce((s, d) => s + Number(d.valor || 0), 0);
  renderizarBateriaStatus(pagasMes, pendentesMes);

  const despesasVisiveis = filtroStatusReg === 'todos'
    ? despesasMes
    : despesasMes.filter((d) => (d.status || 'PENDENTE') === filtroStatusReg);

  const totalItensVisiveis = despesasVisiveis.length + (salario > 0 && filtroStatusReg === 'todos' ? 1 : 0);
  if (totalItensVisiveis === 0) {
    $('titulo-registros').textContent = 'Registros';
  } else if (filtroStatusReg === 'PENDENTE') {
    $('titulo-registros').textContent = `${totalItensVisiveis} ${totalItensVisiveis === 1 ? 'pendente' : 'pendentes'}`;
  } else if (filtroStatusReg === 'PAGO') {
    $('titulo-registros').textContent = `${totalItensVisiveis} ${totalItensVisiveis === 1 ? 'pago' : 'pagos'}`;
  } else {
    $('titulo-registros').textContent = `${totalItensVisiveis} ${totalItensVisiveis === 1 ? 'lançamento' : 'lançamentos'}`;
  }

  const hojeZero = new Date();
  hojeZero.setHours(0, 0, 0, 0);

  const analisarVencimento = (vencStr, isPago) => {
    if (!vencStr || !vencStr.includes('/')) return { curto: '', vencida: false };
    const partes = vencStr.split('/');
    const curto = `${partes[0]}/${partes[1]}`;
    if (isPago || partes.length < 3) return { curto, vencida: false };
    const dt = new Date(Number(partes[2]), Number(partes[1]) - 1, Number(partes[0]));
    return { curto, vencida: dt < hojeZero };
  };

  const container = $('lista-despesas');
  let html = '';

  if (salario > 0 && filtroStatusReg === 'todos') {
    html += `
      <div class="expense-item is-income-row" onclick="clicarCardRegistro(event, 'receita')">
        <div class="expense-left">
          <input type="checkbox" class="chk-select" value="receita" onclick="event.stopPropagation()" />
          <div class="expense-info">
            <div class="expense-name">Receita / Salário</div>
            <div class="expense-meta">Entrada do mês</div>
          </div>
        </div>
        <div class="expense-right">
          <span class="expense-val is-income">+ ${formatBRL(salario)}</span>
          <span class="pay-circle-done is-income" aria-hidden="true">
            <svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"></polyline></svg>
          </span>
        </div>
      </div>`;
  }

  if (despesasMes.length === 0 && salario === 0) {
    html = `
      <div class="empty-action-box">
        <span>Nenhum registro em ${formatarCicloResumido(mes)}.</span>
        <button type="button" class="btn btn-secondary btn-sm" onclick="duplicarMesAnterior()">
          Copiar despesas do mês anterior
        </button>
      </div>`;
  } else if (despesasVisiveis.length === 0 && (filtroStatusReg !== 'todos' || salario === 0)) {
    const rotulo = filtroStatusReg === 'PENDENTE' ? 'pendente' : 'paga';
    html = `<p style="color:var(--text-muted); font-size:0.86rem; text-align:center; padding:22px 0;">Nenhuma despesa ${rotulo} neste mês.</p>`;
  } else {
    despesasVisiveis.forEach((d) => {
      const isPago = d.status === 'PAGO';
      const isCaju = isDespesaCaju(d);
      const { curto, vencida } = analisarVencimento(d.vencimento, isPago);

      const metaPartes = [];
      if (curto) metaPartes.push(escHtml(curto));
      if (vencida) metaPartes.push('<span class="meta-overdue">Vencida</span>');
      if (isCaju) metaPartes.push('<span class="meta-caju">Caju</span>');
      if (d.obs && !isCaju) metaPartes.push(escHtml(d.obs));

      html += `
        <div class="expense-item ${isPago ? 'is-paid-row' : ''}" onclick="clicarCardRegistro(event, '${d.id}')">
          <div class="expense-left">
            <input type="checkbox" class="chk-select" value="${d.id}" onclick="event.stopPropagation()" />
            <div class="expense-info">
              <div class="expense-name">${escHtml(d.nome)}</div>
              ${metaPartes.length ? `<div class="expense-meta">${metaPartes.join(' • ')}</div>` : ''}
            </div>
          </div>
          <div class="expense-right">
            <span class="expense-val">${formatBRL(d.valor)}</span>
            ${!isPago ? `
              <button type="button" class="pay-circle-btn" onclick="event.stopPropagation(); marcarPago('${d.id}')" title="Marcar como pago" aria-label="Marcar como pago">
                <svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"></polyline></svg>
              </button>` : `
              <span class="pay-circle-done" title="Pago" aria-label="Pago">
                <svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"></polyline></svg>
              </span>`}
          </div>
        </div>`;
    });
  }
  container.innerHTML = html;
}

  const pagasMes = despesasMes.filter((d) => d.status === 'PAGO').reduce((s, d) => s + Number(d.valor || 0), 0);
  const pendentesMes = despesasMes.filter((d) => d.status !== 'PAGO').reduce((s, d) => s + Number(d.valor || 0), 0);
  renderizarBateriaStatus(pagasMes, pendentesMes); 
   
  const despesasVisiveis = filtroStatusReg === 'todos'
    ? despesasMes
    : despesasMes.filter((d) => (d.status || 'PENDENTE') === filtroStatusReg);

  const container = $('lista-despesas');
  let html = '';

  if (salario > 0 && filtroStatusReg === 'todos') {
    html += `
      <div class="expense-item" onclick="clicarCardRegistro(event, 'receita')">
        <div class="expense-left">
          <input type="checkbox" class="chk-select" value="receita" onclick="event.stopPropagation()" />
          <div>
            <div class="expense-name">Receita / Salário <span class="badge badge-recebido">Recebido</span></div>
            <div class="expense-meta">Valor: <strong>${formatBRL(salario)}</strong></div>
          </div>
        </div>
      </div>`;
  }

  if (despesasMes.length === 0 && salario === 0) {
    html = `
      <div class="empty-action-box">
        <span>Nenhum registro em ${formatarCicloResumido(mes)}.</span>
        <button type="button" class="btn btn-secondary btn-sm" onclick="duplicarMesAnterior()">
          Copiar despesas do mês anterior
        </button>
      </div>`;
  } else if (despesasVisiveis.length === 0 && (filtroStatusReg !== 'todos' || salario === 0)) {
    const rotulo = filtroStatusReg === 'PENDENTE' ? 'pendente' : 'paga';
    html = `<p style="color:var(--text-muted); font-size:0.86rem; text-align:center; padding:22px 0;">Nenhuma despesa ${rotulo} neste mês.</p>`;
  } else {
    despesasVisiveis.forEach((d) => {
      const isPago = d.status === 'PAGO';
      const isCaju = isDespesaCaju(d);
      html += `
        <div class="expense-item" onclick="clicarCardRegistro(event, '${d.id}')">
          <div class="expense-left">
            <input type="checkbox" class="chk-select" value="${d.id}" onclick="event.stopPropagation()" />
            <div>
              <div class="expense-name">
                ${escHtml(d.nome)}
                ${isCaju ? '<span class="badge badge-caju">Caju</span>' : ''}
                <span class="badge ${isPago ? 'badge-pago' : 'badge-pendente'}">${isPago ? 'Pago' : 'Pendente'}</span>
              </div>
              <div class="expense-meta">Venc: <strong>${escHtml(d.vencimento || '-')}</strong> • Valor: <strong>${formatBRL(d.valor)}</strong> ${d.obs && !isCaju ? `• ${escHtml(d.obs)}` : ''}</div>
            </div>
          </div>
          ${!isPago ? `
            <div class="expense-actions">
              <button class="btn btn-success btn-sm" onclick="event.stopPropagation(); marcarPago('${d.id}')">Pagar</button>
            </div>` : ''}
        </div>`;
    });
  }
  container.innerHTML = html;
}


function clicarCardRegistro(e, id) {
  if (modoSelecaoAtivo) {
    const chk = e.currentTarget.querySelector('.chk-select');
    if (chk) chk.checked = !chk.checked;
    return;
  }
  if (id === 'receita') editarReceita();
  else abrirModalEdicao(id);
}

/* MÓDULO SAÚDE */

function selecionarTipoRegistro(tipo) {
  $('reg-tipo').value = tipo;
  $('pill-tipo-despesa').classList.toggle('active', tipo === 'despesa');
  $('pill-tipo-receita').classList.toggle('active', tipo === 'receita');
  alternarCamposTipo();
  atualizarBotaoSalvarReg();
}

function selecionarCategoriaReg(cat) {
  $('reg-nome-select').value = cat;
  document.querySelectorAll('#reg-cat-grid .cat-tile').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.cat === cat);
  });
  const isOutros = cat === 'Outros';
  $('reg-nome-texto').classList.toggle('hidden', !isOutros);
  if (isOutros) $('reg-nome-texto').focus();
}

function toggleObsChip(valor) {
  const campo = $('reg-obs-texto');
  campo.value = campo.value.trim() === valor ? '' : valor;
  sincronizarChipsObs();
}

function sincronizarChipsObs() {
  const atual = $('reg-obs-texto').value.trim();
  document.querySelectorAll('.obs-chip').forEach((chip) => {
    chip.classList.toggle('active', chip.dataset.obs === atual);
  });
}

function atualizarBotaoSalvarReg() {
  const isRec = $('reg-tipo').value === 'receita';
  const valTxt = $('reg-valor').value.trim();
  const base = isRec ? 'Salvar Receita' : 'Salvar Despesa';
  const label = valTxt ? `${base} • R$ ${valTxt}` : base;
  $('btn-salvar-reg').title = label;
  $('btn-salvar-reg').setAttribute('aria-label', label);
}

function abrirModalNovoRegistro() {
  $('modal-reg-titulo').textContent = 'Novo Registro';
  $('reg-id').value = '';
  $('reg-mes').value = mesParaInputMonth($('seletor-mes').value || mesAtualFormatado());
  $('reg-venc').value = '';
  $('reg-valor').value = '';
  $('reg-nome-texto').value = '';
  $('reg-obs-texto').value = '';
  sincronizarChipsObs();
  selecionarCategoriaReg('Financiamento');
  selecionarTipoRegistro('despesa');
  $('wrap-status').classList.add('hidden');
  $('btn-excluir-reg-modal').classList.add('hidden');
  $('modal-registro').classList.add('active');
}

function editarReceita() {
  const mes = $('seletor-mes').value;
  const recMes = historicoReceitas.find((r) => r.mes === mes);
  abrirModalNovoRegistro();
  $('modal-reg-titulo').textContent = 'Editar Salário / Receita';
  $('reg-id').value = 'receita';
  $('reg-mes').value = mesParaInputMonth(mes);
  $('reg-valor').value = Number(recMes?.valor || 0).toFixed(2).replace('.', ',');
  $('btn-excluir-reg-modal').classList.remove('hidden');
  selecionarTipoRegistro('receita');
}

function abrirModalEdicao(id) {
  const d = historicoDespesas.find((item) => item.id === id);
  if (!d) return;
  abrirModalNovoRegistro();
  $('modal-reg-titulo').textContent = 'Editar Despesa';
  $('reg-id').value = d.id;
  $('reg-mes').value = mesParaInputMonth(d.mes);
  $('wrap-status').classList.remove('hidden');
  $('reg-status').value = d.status || 'PENDENTE';
  $('btn-excluir-reg-modal').classList.remove('hidden');

  const nomesPadrao = ['Financiamento', 'Energia', 'Água', 'Internet', 'Seguro'];
  if (nomesPadrao.includes(d.nome)) {
    selecionarCategoriaReg(d.nome);
  } else {
    selecionarCategoriaReg('Outros');
    $('reg-nome-texto').value = d.nome;
  }

  if (d.vencimento && d.vencimento.includes('/')) {
    const [dia, mes, ano] = d.vencimento.split('/');
    $('reg-venc').value = `${ano}-${mes}-${dia}`;
  }
  $('reg-valor').value = Number(d.valor).toFixed(2).replace('.', ',');
  $('reg-obs-texto').value = d.obs || '';
  sincronizarChipsObs();
  selecionarTipoRegistro('despesa');
}

function alternarCamposTipo() {
  const isRec = $('reg-tipo').value === 'receita';
  $('wrap-nome').classList.toggle('hidden', isRec);
  $('wrap-venc').classList.toggle('hidden', isRec);
  $('wrap-obs').classList.toggle('hidden', isRec);
  if (isRec) $('wrap-status').classList.add('hidden');
}


async function salvarRegistro() {
  const mesRaw = $('reg-mes').value;
  if (!mesRaw) {
    $('reg-mes').focus();
    return showToast('Preencha o Mês de referência.');
  }

  const mes = inputMonthParaMes(mesRaw);
  const id = $('reg-id').value;
  const tipo = $('reg-tipo').value;
  const valor = parseFloat($('reg-valor').value.replace(/\./g, '').replace(',', '.')) || 0;

  if (tipo === 'receita') {
    const { error } = await sb.from('receitas').upsert({ mes, valor }, { onConflict: 'user_id,mes' });
    if (error) return showToast('Erro ao salvar receita.');
  } else {
    const nome = $('reg-nome-select').value === 'Outros' ? $('reg-nome-texto').value.trim() : $('reg-nome-select').value;
    const obs = $('reg-obs-texto').value.trim();
    let vencimento = '';
    if ($('reg-venc').value) { const [a, m, d] = $('reg-venc').value.split('-'); vencimento = `${d}/${m}/${a}`; }
    const payload = { mes, nome: nome || 'Despesa', vencimento, valor, obs, status: id ? $('reg-status').value : 'PENDENTE' };
    const { error } = id ? await sb.from('despesas').update(payload).eq('id', id) : await sb.from('despesas').insert(payload);
    if (error) return showToast('Erro ao salvar despesa.');
  }
  fecharModal('modal-registro');
  showToast('Registro salvo na nuvem!');
  await carregarTodosOsDados(mes);
}

async function excluirRegistroDoModal() {
  const id = $('reg-id').value;
  if (!id) return;
  const mes = $('seletor-mes').value;

  if (id === 'receita') {
    if (!await confirmarAcao('Deseja excluir o salário/receita deste mês?')) return;
    await sb.from('receitas').delete().eq('mes', mes);
    fecharModal('modal-registro');
    showToast('Receita excluída.');
    await carregarTodosOsDados(mes);
  } else {
    if (!await confirmarAcao('Deseja excluir esta despesa?')) return;
    await sb.from('despesas').delete().eq('id', id);
    fecharModal('modal-registro');
    showToast('Despesa excluída.');
    await carregarTodosOsDados(mes);
  }
}


async function excluirSelecionados() {
  const selecionados = Array.from(document.querySelectorAll('.chk-select:checked'));
  const ids = selecionados.map((c) => c.value);
  if (ids.length === 0) return showToast('Selecione ao menos um item.');
  if (!await confirmarAcao(`Excluir ${ids.length} registro(s)?`)) return;

  await Promise.all(selecionados.map((c) => animarExclusaoElemento(c.closest('.expense-item'))));

  const mes = $('seletor-mes').value;
  if (ids.includes('receita')) await sb.from('receitas').delete().eq('mes', mes);
  const despIds = ids.filter((x) => x !== 'receita');
  if (despIds.length > 0) await sb.from('despesas').delete().in('id', despIds);
  toggleSelecao(false);
  showToast('Registros excluídos.');
  await carregarTodosOsDados(mes);
}



/* ========================================================================
   NAVEGAÇÃO DE MÊS (PÍLULA), FILTRO MODAL, SELEÇÃO, PAGAR & DUPLICAR (UNDO)
   ======================================================================== */
function definirMesRegistros(mesStr) {
  if (!ciclosDisponiveis.includes(mesStr)) {
    ciclosDisponiveis.push(mesStr);
    ciclosDisponiveis.sort((a, b) => mesParaNumero(b) - mesParaNumero(a));
    popularSelectCiclos(mesStr);
  } else {
    $('seletor-mes').value = mesStr;
  }
  renderizarRegistrosMes();
}

function navegarMesRegistros(delta) {
  const atual = $('seletor-mes').value || mesAtualFormatado();
  const [m, a] = atual.split('/').map(Number);
  const d = new Date(a, m - 1 + delta, 1);
  const novoMes = `${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
  haptic(6);
  definirMesRegistros(novoMes);
}

function abrirSeletorMesRegistros() {
  const atual = $('seletor-mes').value || mesAtualFormatado();
  const [m, a] = atual.split('/');
  _mpTargetInput = null;
  _mpViewYear = parseInt(a, 10);
  _mpSelectedYM = `${a}-${m}`;
  _mpCustomCallback = (ym) => definirMesRegistros(inputMonthParaMes(ym));
  $('modal-monthpicker').classList.remove('is-melinda');
  renderizarMonthPicker();
  haptic(8);
  $('modal-monthpicker').classList.add('active');
}

function abrirModalFiltroRegistros() {
  document.querySelectorAll('#reg-filtro-modal-grid .saude-action-tile').forEach((btn) => {
    const st = btn.dataset.status;
    btn.classList.remove('is-active', 'is-danger-active', 'is-success-active');
    if (st === filtroStatusReg) {
      if (st === 'PENDENTE') btn.classList.add('is-danger-active');
      else if (st === 'PAGO') btn.classList.add('is-success-active');
      else btn.classList.add('is-active');
    }
  });
  haptic(8);
  $('modal-filtro-registros').classList.add('active');
}

function selecionarFiltroRegistros(status) {
  filtroStatusReg = status;
  $('dot-filtro-reg')?.classList.toggle('active', status !== 'todos');
  $('btn-filtro-reg')?.classList.toggle('active', status !== 'todos');
  haptic(8);
  fecharModal('modal-filtro-registros');
  renderizarRegistrosMes();
}

function toggleSelecao(forcarEstado = null) {
  modoSelecaoAtivo = forcarEstado !== null ? forcarEstado : !modoSelecaoAtivo;
  $('registros-card').classList.toggle('selection-mode', modoSelecaoAtivo);

  $('btn-filtro-reg')?.classList.toggle('hidden', modoSelecaoAtivo);
  $('btn-dup-mes')?.classList.toggle('hidden', modoSelecaoAtivo);
  $('btn-toggle-sel')?.classList.toggle('hidden', modoSelecaoAtivo);

  $('btn-sel-all')?.classList.toggle('hidden', !modoSelecaoAtivo);
  $('btn-del-batch')?.classList.toggle('hidden', !modoSelecaoAtivo);
  $('btn-exit-sel')?.classList.toggle('hidden', !modoSelecaoAtivo);

  if (!modoSelecaoAtivo) {
    $('btn-sel-all')?.classList.remove('active');
    document.querySelectorAll('.chk-select:checked').forEach((c) => { c.checked = false; });
  }
}

function selecionarTodosRegistros() {
  const chks = Array.from(document.querySelectorAll('#lista-despesas .chk-select'));
  if (chks.length === 0) return;
  const todosMarcados = chks.every((c) => c.checked);
  chks.forEach((c) => { c.checked = !todosMarcados; });
  $('btn-sel-all')?.classList.toggle('active', !todosMarcados);
  haptic(8);
}

async function marcarPago(id) {
  const item = historicoDespesas.find((d) => d.id === id);
  if (!item) return;
  const statusAnt = item.status || 'PENDENTE';
  const dataAnt = item.data_pagamento || null;
  const hoje = new Date().toLocaleDateString('pt-BR');

  item.status = 'PAGO';
  item.data_pagamento = hoje;
  renderizarRegistrosMes();

  showToast('Despesa marcada como paga!', async () => {
    item.status = statusAnt;
    item.data_pagamento = dataAnt;
    renderizarRegistrosMes();
    await sb.from('despesas').update({ status: statusAnt, data_pagamento: dataAnt }).eq('id', id);
    showToast('Pagamento desfeito.');
  });

  const { error } = await sb.from('despesas').update({ status: 'PAGO', data_pagamento: hoje }).eq('id', id);
  if (error) {
    item.status = statusAnt;
    item.data_pagamento = dataAnt;
    renderizarRegistrosMes();
    showToast('Erro ao sincronizar pagamento.');
  }
}

async function duplicarMesAnterior() {
  const mesDestino = $('seletor-mes').value;
  if (!mesDestino) return;

  const numDestino = mesParaNumero(mesDestino);
  const mesesComDespesa = Array.from(new Set(historicoDespesas.map((d) => d.mes).filter(Boolean)))
    .filter((m) => mesParaNumero(m) < numDestino)
    .sort((a, b) => mesParaNumero(b) - mesParaNumero(a));

  const mesOrigem = mesesComDespesa[0];
  if (!mesOrigem) return showToast('Nenhum mês anterior com despesas encontrado.');

  const originais = historicoDespesas.filter((d) => d.mes === mesOrigem);
  const ok = await confirmarAcao(
    `Copiar ${originais.length} despesa(s) de ${formatarCicloResumido(mesOrigem)} para ${formatarCicloResumido(mesDestino)} com status Pendente?`,
    'Duplicar despesas',
    { confirmText: 'Duplicar', variant: 'primary', icon: 'copy' }
  );
  if (!ok) return;

  const [mDestStr, aDestStr] = mesDestino.split('/');
  const mDest = parseInt(mDestStr, 10);
  const aDest = parseInt(aDestStr, 10);
  const ultimoDiaMes = new Date(aDest, mDest, 0).getDate();

  const novosRegistros = originais.map((d) => {
    let vencNovo = '';
    if (d.vencimento && d.vencimento.includes('/')) {
      const diaOrig = parseInt(d.vencimento.split('/')[0], 10) || 1;
      const diaAjustado = String(Math.min(diaOrig, ultimoDiaMes)).padStart(2, '0');
      vencNovo = `${diaAjustado}/${mDestStr}/${aDestStr}`;
    }
    return {
      mes: mesDestino,
      nome: d.nome,
      vencimento: vencNovo,
      valor: Number(d.valor) || 0,
      obs: d.obs || '',
      status: 'PENDENTE'
    };
  });

  const { data: inseridos, error } = await sb.from('despesas').insert(novosRegistros).select('id');
  if (error) return showToast('Erro ao duplicar despesas.');

  haptic(12);
  await carregarTodosOsDados(mesDestino, 'registros');
  const idsCriados = (inseridos || []).map((r) => r.id);

  showToast(`${novosRegistros.length} despesa(s) copiada(s)!`, idsCriados.length ? async () => {
    await sb.from('despesas').delete().in('id', idsCriados);
    historicoDespesas = historicoDespesas.filter((d) => !idsCriados.includes(d.id));
    renderizarRegistrosMes();
    showToast('Duplicação desfeita.');
  } : null);
}

/* MODO DISCRETO (OCULTAR VALORES) */
function aplicarModoDiscreto() {
  const ativo = localStorage.getItem('gp_privacy_mode') === '1';
  document.body.classList.toggle('privacy-mode', ativo);
  const btn = $('btn-privacy-toggle');
  if (btn) {
    btn.innerHTML = ativo
      ? '<svg viewBox="0 0 24 24"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>'
      : '<svg viewBox="0 0 24 24"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>';
  }
}

function alternarModoDiscreto() {
  const proximo = localStorage.getItem('gp_privacy_mode') !== '1';
  localStorage.setItem('gp_privacy_mode', proximo ? '1' : '0');
  haptic(8);
  aplicarModoDiscreto();
}

aplicarModoDiscreto();
