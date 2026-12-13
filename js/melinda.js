/* ========================================================================
   MÓDULO MELINDA: NASCIMENTO, VACINAS (+ PNG HD), CRESCIMENTO E ANOTAÇÕES
   ======================================================================== */
const VACINAS_CALENDARIO_NACIONAL = [
  { nome: 'BCG', faixa: 'Até 12 meses', cor: '#2563eb', doses: [{ nome: 'Dose única' }] },
  { nome: 'Hepatite B', faixa: 'Até 12 meses', cor: '#ea580c', doses: [{ nome: 'Dose ao nascer' }] },
  { nome: 'Penta', faixa: 'Até 12 meses', cor: '#f59e0b', doses: [{ nome: '1ª Dose' }, { nome: '2ª Dose' }, { nome: '3ª Dose' }] },
  { nome: 'VIP (Poliomielite)', faixa: 'Até 12 meses', cor: '#0284c7', doses: [{ nome: '1ª Dose' }, { nome: '2ª Dose' }, { nome: '3ª Dose' }] },
  { nome: 'Rotavírus humano', faixa: 'Até 12 meses', cor: '#e11d48', doses: [{ nome: '1ª Dose' }, { nome: '2ª Dose' }] },
  { nome: 'Pneumocócica 10V', faixa: 'Até 12 meses', cor: '#eab308', doses: [{ nome: '1ª Dose' }, { nome: '2ª Dose' }, { nome: 'Reforço (12m)' }] },
  { nome: 'Meningocócica C', faixa: 'Até 12 meses', cor: '#0ea5e9', doses: [{ nome: '1ª Dose' }, { nome: '2ª Dose' }, { nome: 'Reforço (12m)' }] },
  { nome: 'Febre Amarela', faixa: 'Até 12 meses', cor: '#06b6d4', doses: [{ nome: 'Dose inicial (9m)' }, { nome: 'Reforço (4 anos)' }] },
  { nome: 'Tríplice Viral', faixa: 'A partir de 12 meses', cor: '#f97316', doses: [{ nome: '1ª Dose (12m)' }] },
  { nome: 'Hepatite A', faixa: 'A partir de 12 meses', cor: '#84cc16', doses: [{ nome: 'Dose única (15m)' }] },
  { nome: 'DTP', faixa: 'A partir de 12 meses', cor: '#64748b', doses: [{ nome: '1º Reforço (15m)' }, { nome: '2º Reforço (4 anos)' }] },
  { nome: 'VOP', faixa: 'A partir de 12 meses', cor: '#0284c7', doses: [{ nome: '1º Reforço (15m)' }, { nome: '2º Reforço (4 anos)' }] },
  { nome: 'Tetra Viral', faixa: 'A partir de 12 meses', cor: '#fb7185', doses: [{ nome: 'Dose única (15m)' }] },
  { nome: 'Varicela', faixa: 'A partir de 12 meses', cor: '#f43f5e', doses: [{ nome: '1ª Dose (4 anos)' }] },
  { nome: 'Influenza', faixa: 'Outras Vacinas', cor: '#10b981', doses: [{ nome: '1ª Dose' }, { nome: '2ª Dose' }] }
];

async function inicializarCalendarioVacinasPadrao() {
  const registros = VACINAS_CALENDARIO_NACIONAL.map((v, idx) => ({
    nome: v.nome,
    faixa: v.faixa,
    cor: v.cor,
    ordem: idx,
    doses: v.doses.map((d) => ({
      nome: d.nome,
      data_aplicacao: '',
      lote: '',
      unidade: '',
      data_proxima: ''
    }))
  }));
  const { data } = await sb.from('melinda_vacinas').insert(registros).select();
  if (data) melindaVacinas = data;
}

function calcularIdadeMelinda(dataISO) {
  if (!dataISO) return '—';
  const nasc = new Date((dataISO || '') + 'T00:00:00');
  const hoje = new Date();
  let anos = hoje.getFullYear() - nasc.getFullYear();
  let meses = hoje.getMonth() - nasc.getMonth();
  if (hoje.getDate() < nasc.getDate()) meses--;
  if (meses < 0) { anos--; meses += 12; }
  if (anos <= 0) return `${Math.max(0, meses)} ${meses === 1 ? 'mês' : 'meses'}`;
  return `${anos} ${anos === 1 ? 'ano' : 'anos'}${meses > 0 ? ` e ${meses} ${meses === 1 ? 'mês' : 'meses'}` : ''}`;
}

function trocarSubAbaMelinda(sub) {
  const ordem = ['vacinas', 'crescimento', 'notas'];
  const idxAnt = ordem.indexOf(subAbaMelinda);
  const idxNovo = ordem.indexOf(sub);
  subAbaMelinda = sub;

  ordem.forEach((t) => {
    $(`mel-tab-${t}`).classList.toggle('active', t === sub);
    $(`mel-painel-${t}`).classList.toggle('hidden', t !== sub);
  });

  if (idxAnt >= 0 && idxNovo >= 0 && idxAnt !== idxNovo) {
    aplicarAnimacaoDirecional($(`mel-painel-${sub}`), idxNovo > idxAnt ? 'anim-slide-right' : 'anim-slide-left');
  }

  if (sub === 'vacinas') renderizarVacinasMelinda();
  else if (sub === 'crescimento') renderizarCrescimentoMelinda();
  else renderizarNotasMelinda();
}

function formatarCpfMelinda(input) {
  let v = (input.value || '').replace(/\D/g, '').slice(0, 11);
  if (v.length > 9) v = v.replace(/(\d{3})(\d{3})(\d{3})(\d{1,2})/, '$1.$2.$3-$4');
  else if (v.length > 6) v = v.replace(/(\d{3})(\d{3})(\d{1,3})/, '$1.$2.$3');
  else if (v.length > 3) v = v.replace(/(\d{3})(\d{1,3})/, '$1.$2');
  input.value = v;
}

function copiarDadoMelinda(valor, rotulo) {
  if (!valor) return;
  haptic(8);
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(valor).then(() => showToast(`${rotulo} copiado!`)).catch(() => showToast('Não foi possível copiar.'));
  } else {
    const ta = document.createElement('textarea');
    ta.value = valor;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    showToast(`${rotulo} copiado!`);
  }
}

function formatarNumeroMedicao(val) {
  const num = Number(val);
  if (!Number.isFinite(num)) return String(val);
  return num.toLocaleString('pt-BR', { maximumFractionDigits: 3 });
}

function formatarMesRefCurto(mesRef) {
  if (!mesRef || !mesRef.includes('-')) return '';
  const [a, m] = mesRef.split('-');
  return `${MESES_CURTOS[m] || m}/${String(a || '').slice(-2)}`;
}

let melDocsExistentes = [];
let melDocsRemovidos = [];
let melNovosDocs = [];

function obterMedidasAtuaisMelinda(perfil) {
  const ordenados = [...(melindaCrescimento || [])]
    .filter((c) => c && c.mes_ref)
    .sort((a, b) => (b.mes_ref || '').localeCompare(a.mes_ref || ''));

  const regAltura = ordenados.find((c) => c.comprimento !== null && c.comprimento !== '' && c.comprimento !== undefined);
  const regPeso = ordenados.find((c) => c.peso !== null && c.peso !== '' && c.peso !== undefined);
  const regPc = ordenados.find((c) => c.pc !== null && c.pc !== '' && c.pc !== undefined);

  const altura = regAltura
    ? `${formatarNumeroMedicao(regAltura.comprimento)} cm`
    : (perfil.altura_cm ? `${escHtml(perfil.altura_cm)} cm` : '—');

  const peso = regPeso
    ? `${formatarNumeroMedicao(regPeso.peso)} kg`
    : (perfil.peso_kg ? `${escHtml(perfil.peso_kg)} kg` : '—');

  const pc = regPc ? `${formatarNumeroMedicao(regPc.pc)} cm` : '—';

  const mesMaisRecente = [regAltura?.mes_ref, regPeso?.mes_ref, regPc?.mes_ref].filter(Boolean).sort().pop();
  const legenda = mesMaisRecente
    ? `Última medição • ${formatarMesRefCurto(mesMaisRecente)}`
    : ((perfil.altura_cm || perfil.peso_kg) ? 'Ao nascer' : '');

  return { altura, peso, pc, legenda };
}

function renderizarMelinda() {
  const p = melindaPerfil || {
    nome: 'Melinda', data_nascimento: '', hora_nascimento: '',
    altura_cm: '', peso_kg: '', hospital: '', medica: '', cpf: '', rg: '', documentos: []
  };

  const { altura, peso, pc, legenda } = obterMedidasAtuaisMelinda(p);
  const heroEl = $('melinda-hero-card');
  heroEl.classList.add('is-clickable');
  heroEl.onclick = () => abrirModalDetalhesMelinda();

  heroEl.innerHTML = `
    <div class="melinda-hero-top">
      <div>
        <div class="melinda-name">${escHtml(p.nome || 'Melinda')}</div>
        <div class="melinda-age">${calcularIdadeMelinda(p.data_nascimento)}${p.data_nascimento ? ` • Nascida em ${formatarDataBR(p.data_nascimento)}${p.hora_nascimento ? ` às ${escHtml(p.hora_nascimento)}` : ''}` : ''}</div>
      </div>
    </div>
    <div class="melinda-birth-grid">
      <div class="melinda-birth-item">
        <div class="melinda-birth-label">Altura</div>
        <div class="melinda-birth-val">${altura}</div>
      </div>
      <div class="melinda-birth-item">
        <div class="melinda-birth-label">Peso</div>
        <div class="melinda-birth-val">${peso}</div>
      </div>
      <div class="melinda-birth-item">
        <div class="melinda-birth-label">PC</div>
        <div class="melinda-birth-val">${pc}</div>
      </div>
    </div>
    ${legenda ? `<div class="melinda-measure-caption">${escHtml(legenda)}</div>` : ''}
  `;

  if (subAbaMelinda === 'vacinas') renderizarVacinasMelinda();
  else if (subAbaMelinda === 'crescimento') renderizarCrescimentoMelinda();
  else renderizarNotasMelinda();
}

async function abrirModalDetalhesMelinda() {
  const p = melindaPerfil || {
    nome: 'Melinda', data_nascimento: '', hora_nascimento: '',
    altura_cm: '', peso_kg: '', hospital: '', medica: '', cpf: '', rg: '', documentos: []
  };

  const btnCopiar = (valor, rotulo) => `
    <button type="button" class="copy-icon-btn" onclick="copiarDadoMelinda('${escHtml(valor)}', '${rotulo}')" title="Copiar ${rotulo}" aria-label="Copiar ${rotulo}">
      <svg viewBox="0 0 24 24"><rect x="9" y="9" width="13" height="13" rx="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
    </button>`;

  const linhaDoc = (rotulo, valor) => `
    <div class="plano-info-row">
      <div style="min-width:0;">
        <div class="plano-info-label">${rotulo}</div>
        <div class="plano-info-val">${valor ? escHtml(valor) : 'Não informado'}</div>
      </div>
      ${valor ? btnCopiar(valor, rotulo) : ''}
    </div>`;

  const nascTxt = p.data_nascimento
    ? `${formatarDataBR(p.data_nascimento)}${p.hora_nascimento ? ` às ${escHtml(p.hora_nascimento)}` : ''}`
    : 'Não informado';

  const docs = Array.isArray(p.documentos) ? p.documentos : [];
  let anexosHtml = '';
  if (docs.length > 0) {
    const urls = await Promise.all(docs.map((path) => obterSignedUrl(path)));
    anexosHtml = `
      <div class="mel-detail-section-label">Anexos (${docs.length})</div>
      <div class="attachments-strip" style="margin-bottom: 6px;">
        ${docs.map((path, idx) => {
          if (!urls[idx]) return '';
          if (isPdfPath(path)) {
            return `
              <a class="att-pdf-tile" href="${urls[idx]}" target="_blank" rel="noopener" title="Abrir PDF">
                <svg viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline></svg>
                <span>PDF</span>
              </a>`;
          }
          return `
            <div class="att-thumb" onclick="abrirLightboxPorPath('${escHtml(path)}')" title="Toque para ampliar">
              <img src="${urls[idx]}" alt="Documento" />
            </div>`;
        }).join('')}
      </div>`;
  }

  $('modal-melinda-detalhes-body').innerHTML = `
    <div class="detail-header">
      <div>
        <div class="detail-kicker">Informações Pessoais</div>
        <h2 class="detail-title">${escHtml(p.nome || 'Melinda')}</h2>
      </div>
      <div class="modal-header-actions">
        <button type="button" class="modal-icon-btn" onclick="fecharModal('modal-melinda-detalhes'); abrirModalPerfilMelinda()" title="Editar dados" aria-label="Editar dados">
          <svg viewBox="0 0 24 24"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
        </button>
        <button type="button" class="modal-icon-btn" onclick="fecharModal('modal-melinda-detalhes')" title="Fechar" aria-label="Fechar">
          <svg viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
        </button>
      </div>
    </div>

    <div class="mel-detail-section-label">Documentos</div>
    <div class="mel-detail-group">
      ${linhaDoc('CPF', p.cpf)}
      ${linhaDoc('RG', p.rg)}
    </div>

    ${anexosHtml}

    <div class="mel-detail-section-label">Nascimento</div>
    <div class="mel-detail-group">
      <div class="plano-info-row">
        <div>
          <div class="plano-info-label">Data e horário</div>
          <div class="plano-info-val">${nascTxt}</div>
        </div>
      </div>
      <div class="plano-info-row">
        <div>
          <div class="plano-info-label">Altura e peso ao nascer</div>
          <div class="plano-info-val">${p.altura_cm ? `${escHtml(p.altura_cm)} cm` : '—'} • ${p.peso_kg ? `${escHtml(p.peso_kg)} kg` : '—'}</div>
        </div>
      </div>
      ${p.hospital ? `
      <div class="plano-info-row">
        <div>
          <div class="plano-info-label">Hospital / Maternidade</div>
          <div class="plano-info-val">${escHtml(p.hospital)}</div>
        </div>
      </div>` : ''}
      ${p.medica ? `
      <div class="plano-info-row">
        <div>
          <div class="plano-info-label">Médica / Obstetra</div>
          <div class="plano-info-val">${escHtml(p.medica)}</div>
        </div>
      </div>` : ''}
    </div>
  `;

  haptic(8);
  $('modal-melinda-detalhes').classList.add('active');
}

async function abrirModalPerfilMelinda() {
  const p = melindaPerfil || { nome: 'Melinda', data_nascimento: '' };
  $('mel-p-nome').value = p.nome || 'Melinda';
  $('mel-p-cpf').value = p.cpf || '';
  $('mel-p-rg').value = p.rg || '';
  $('mel-p-data').value = p.data_nascimento || '';
  $('mel-p-hora').value = p.hora_nascimento || '';
  $('mel-p-altura').value = p.altura_cm || '';
  $('mel-p-peso').value = p.peso_kg || '';
  $('mel-p-hospital').value = p.hospital || '';
  $('mel-p-medica').value = p.medica || '';

  melDocsExistentes = Array.isArray(p.documentos) ? [...p.documentos] : [];
  melDocsRemovidos = [];
  melNovosDocs = [];
  if ($('mel-doc-galeria')) $('mel-doc-galeria').value = '';
  if ($('mel-doc-camera')) $('mel-doc-camera').value = '';
  if ($('mel-doc-pdf')) $('mel-doc-pdf').value = '';

  await renderizarPreviewDocsMelinda();
  $('modal-melinda-perfil').classList.add('active');
}

function adicionarDocsMelinda(fileList) {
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
      melNovosDocs.push(item);

      setTimeout(() => {
        if (!melNovosDocs.includes(item)) return;
        item.status = 'done';
        haptic(8);
        renderizarPreviewDocsMelinda();
        setTimeout(() => {
          if (!melNovosDocs.includes(item)) return;
          item.status = 'ready';
          renderizarPreviewDocsMelinda();
        }, 550);
      }, 1200);
    }
  });
  if ($('mel-doc-galeria')) $('mel-doc-galeria').value = '';
  if ($('mel-doc-camera')) $('mel-doc-camera').value = '';
  if ($('mel-doc-pdf')) $('mel-doc-pdf').value = '';
  renderizarPreviewDocsMelinda();
}

function removerDocExistenteMelinda(idx) {
  const [removido] = melDocsExistentes.splice(idx, 1);
  if (removido) melDocsRemovidos.push(removido);
  renderizarPreviewDocsMelinda();
}

function removerNovoDocMelinda(idx) {
  const [removido] = melNovosDocs.splice(idx, 1);
  if (removido?.previewUrl) URL.revokeObjectURL(removido.previewUrl);
  renderizarPreviewDocsMelinda();
}

async function renderizarPreviewDocsMelinda() {
  const grid = $('mel-doc-preview-grid');
  if (!grid) return;
  const svgX = '<svg viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>';
  let html = '';

  for (let i = 0; i < melDocsExistentes.length; i++) {
    const path = melDocsExistentes[i];
    if (isPdfPath(path)) {
      html += `
        <div class="preview-item" style="display:grid;place-items:center;background:var(--danger-soft);color:var(--danger);font-weight:800;font-size:0.72rem;">
          PDF
          <button type="button" class="preview-remove" onclick="removerDocExistenteMelinda(${i})" aria-label="Remover">${svgX}</button>
        </div>`;
    } else {
      const url = await obterSignedUrl(path);
      html += `
        <div class="preview-item">
          <img src="${url}" alt="Documento salvo" />
          <button type="button" class="preview-remove" onclick="removerDocExistenteMelinda(${i})" aria-label="Remover">${svgX}</button>
        </div>`;
    }
  }

  melNovosDocs.forEach((item, i) => {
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
          <button type="button" class="preview-remove" onclick="removerNovoDocMelinda(${i})" aria-label="Remover">${svgX}</button>
        </div>`;
    } else {
      html += `
        <div class="preview-item">
          <img src="${item.previewUrl}" alt="Novo documento" />
          ${overlayHtml}
          <button type="button" class="preview-remove" onclick="removerNovoDocMelinda(${i})" aria-label="Remover">${svgX}</button>
        </div>`;
    }
  });

  grid.innerHTML = html;
}

async function salvarPerfilMelinda() {
  const btn = $('btn-salvar-melinda-perfil');
  const iconOrig = btn ? btn.innerHTML : '';
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<span class="btn-spinner"></span>';
  }

  try {
    const novosPaths = await Promise.all(melNovosDocs.map(async (item) => {
      const arquivoFinal = item.isPdf ? item.file : await comprimirArquivoImagem(item.file);
      const ext = item.isPdf ? 'pdf' : 'jpg';
      const path = `${currentUser.id}/melinda_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error: upErr } = await sb.storage.from(BUCKET_SAUDE).upload(path, arquivoFinal, {
        cacheControl: '3600',
        upsert: false
      });
      if (upErr) throw new Error('Falha ao enviar documento.');
      return path;
    }));

    const pathsFinais = [...melDocsExistentes, ...novosPaths];

    if (melDocsRemovidos.length > 0) {
      await sb.storage.from(BUCKET_SAUDE).remove(melDocsRemovidos).catch(() => {});
    }

    const payload = {
      nome: $('mel-p-nome').value.trim() || 'Melinda',
      cpf: $('mel-p-cpf').value.trim(),
      rg: $('mel-p-rg').value.trim(),
      data_nascimento: $('mel-p-data').value || '',
      hora_nascimento: $('mel-p-hora').value || '',
      altura_cm: $('mel-p-altura').value.trim(),
      peso_kg: $('mel-p-peso').value.trim(),
      hospital: $('mel-p-hospital').value.trim(),
      medica: $('mel-p-medica').value.trim(),
      documentos: pathsFinais
    };

    const { error } = melindaPerfil?.id
      ? await sb.from('melinda_perfil').update(payload).eq('id', melindaPerfil.id)
      : await sb.from('melinda_perfil').insert(payload);

    if (error) throw error;

    fecharModal('modal-melinda-perfil');
    showToast('Dados da Melinda atualizados!');
    await carregarTodosOsDados();
  } catch (err) {
    showToast(err.message || 'Erro ao salvar dados pessoais.');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = iconOrig;
    }
  }
}

/* VACINAS */
function renderizarVacinasMelinda() {
  const resumoEl = $('mel-vac-resumo');
  if (resumoEl) {
    let totalDoses = 0, aplicadasTotal = 0;
    const hojeISO = new Date().toISOString().split('T')[0];
    const proximasAgendadas = [];

    melindaVacinas.forEach((v) => {
      const doses = Array.isArray(v.doses) ? v.doses : [];
      totalDoses += doses.length;
      const aplVac = doses.filter((d) => d.data_aplicacao).length;
      aplicadasTotal += aplVac;

      doses.forEach((d) => {
        if (d.data_proxima && (aplVac < doses.length || d.data_proxima >= hojeISO)) {
          proximasAgendadas.push({ vacId: v.id, vacNome: v.nome, doseNome: d.nome, data: d.data_proxima });
        }
      });
    });

    const pct = totalDoses > 0 ? Math.round((aplicadasTotal / totalDoses) * 100) : 0;
    const futuras = proximasAgendadas.filter((p) => p.data >= hojeISO).sort((a, b) => a.data.localeCompare(b.data));
    const prox = futuras[0] || proximasAgendadas.sort((a, b) => b.data.localeCompare(a.data))[0];

    resumoEl.innerHTML = `
      <div class="mel-prog-box">
        <div class="mel-prog-top">
          <span>${aplicadasTotal} de ${totalDoses} doses aplicadas</span>
          <span class="mel-prog-pct">${pct}%</span>
        </div>
        <div class="mel-prog-track"><div class="mel-prog-fill" style="width:${pct}%;"></div></div>
      </div>
      ${prox ? `
        <button type="button" class="mel-next-dose-card" onclick="abrirModalDoses('${prox.vacId}')">
          <div style="min-width:0;">
            <div class="mel-next-kicker">${prox.data < hojeISO ? 'Dose prevista em atraso' : 'Próxima dose prevista'}</div>
            <div class="mel-next-title">${escHtml(prox.vacNome)}</div>
          </div>
          <span class="mel-next-date">${formatarDataBR(prox.data)}</span>
        </button>` : ''}
    `;
  }
  const busca = normalizarTexto($('vac-search-input')?.value || '');
  const filtradas = busca
    ? melindaVacinas.filter((v) => normalizarTexto(v.nome).includes(busca) || normalizarTexto(v.faixa).includes(busca))
    : melindaVacinas;

  const el = $('lista-vacinas-melinda');
  if (filtradas.length === 0) {
    el.innerHTML = `<p style="color:var(--text-muted); font-size:0.84rem; text-align:center; padding:18px 0;">Nenhuma vacina encontrada.</p>`;
    return;
  }

  el.innerHTML = filtradas.map((v) => {
    const doses = Array.isArray(v.doses) ? v.doses : [];
    const aplicadas = doses.filter((d) => d.data_aplicacao).length;
    const completa = doses.length > 0 && aplicadas === doses.length;
    const faixa = escHtml(v.faixa || 'Calendário Nacional');
    const infoDose = completa
      ? (doses.length === 1 ? '1 dose' : `${doses.length} doses`)
      : '';
    const subVacina = [faixa, infoDose].filter(Boolean).join(' • ');

    return `
      <div class="vac-card" onclick="abrirModalDoses('${v.id}')">
        <div class="vac-left">
          <div style="min-width:0;">
            <div class="vac-name">${escHtml(v.nome)}</div>
            <div class="vac-meta">${subVacina}</div>
          </div>
        </div>
        <span class="badge vac-badge ${completa ? 'badge-pago is-complete' : (aplicadas > 0 ? 'badge-recebido' : 'prio-baixa')}">
          ${completa ? 'Completa' : `${aplicadas}/${doses.length}`}
        </span>
      </div>`;
  }).join('');
}

function obterUnidadesVacina() {
  const set = new Set(['UBS', 'Clínica']);
  try {
    const salvos = JSON.parse(localStorage.getItem('gp_unidades_vacina') || '[]');
    if (Array.isArray(salvos)) salvos.forEach((u) => { if (u && u.trim()) set.add(u.trim()); });
  } catch {}
  (melindaVacinas || []).forEach((v) => {
    (Array.isArray(v.doses) ? v.doses : []).forEach((d) => {
      if (d.unidade && d.unidade.trim()) set.add(d.unidade.trim());
    });
  });
  return Array.from(set);
}

function registrarUnidadeVacinaLocal(nome) {
  const limpo = String(nome || '').trim();
  if (!limpo) return;
  const lista = obterUnidadesVacina();
  if (!lista.some((u) => normalizarTexto(u) === normalizarTexto(limpo))) {
    lista.push(limpo);
    localStorage.setItem('gp_unidades_vacina', JSON.stringify(lista));
  }
}

function popularSelectUnidadeVacina(selectId, valorAtual = '') {
  const sel = $(selectId);
  if (!sel) return;
  const unidades = obterUnidadesVacina();
  const limpo = String(valorAtual || '').trim();
  if (limpo && !unidades.some((u) => normalizarTexto(u) === normalizarTexto(limpo))) {
    unidades.push(limpo);
  }
  sel.innerHTML = `<option value="">Selecione...</option>` + unidades.map((u) => `<option value="${escHtml(u)}">${escHtml(u)}</option>`).join('');
  sel.value = limpo;
}

function selecionarCategoriaNovaVacina(cat) {
  $('vac-novo-faixa').value = cat;
  document.querySelectorAll('#vac-cat-pills .mel-seg-pill').forEach((b) => {
    b.classList.toggle('active', b.dataset.val === cat);
  });
  haptic(6);
}

function selecionarQtdDosesNovaVacina(qtd) {
  $('vac-novo-qtd').value = String(qtd);
  document.querySelectorAll('#vac-doses-pills .mel-seg-pill').forEach((b) => {
    b.classList.toggle('active', Number(b.dataset.qtd) === Number(qtd));
  });
  haptic(6);
}

let _novaVacStep = 1;
let _novaVacDoses = [];

function temDadosNaoSalvosNovaVacina() {
  if ($('vac-novo-nome')?.value.trim()) return true;
  if (_novaVacStep > 1) return true;
  return _novaVacDoses.some((d) => d.data_aplicacao || d.data_proxima || d.lote || d.unidade || d.obs);
}

function tentarFecharNovaVacina() {
  window.fecharTecladoAtivo?.();
  if (temDadosNaoSalvosNovaVacina()) {
    haptic(12);
    $('modal-descartar-vacina')?.classList.add('active');
    return;
  }
  fecharModal('modal-melinda-vacina');
}

function fecharModalDescartarVacina() {
  $('modal-descartar-vacina')?.classList.remove('active');
}

function confirmarDescartarNovaVacina() {
  fecharModalDescartarVacina();
  _novaVacStep = 1;
  _novaVacDoses = [];
  fecharModal('modal-melinda-vacina');
}

function sincronizarDosesNovaVacina(qtd) {
  const total = Math.max(1, Math.min(6, parseInt(qtd, 10) || 1));
  const lista = [];

  for (let i = 0; i < total; i++) {
    const existente = _novaVacDoses[i];
    const nomePadrao = total === 1 ? 'Dose única' : `${i + 1}ª Dose`;

    if (existente) {
      let nomeFinal = existente.nome;
      if (total > 1 && i === 0 && nomeFinal === 'Dose única') nomeFinal = '1ª Dose';
      else if (total === 1 && i === 0 && nomeFinal === '1ª Dose') nomeFinal = 'Dose única';
      lista.push({ ...existente, nome: nomeFinal });
    } else {
      lista.push({ nome: nomePadrao, data_aplicacao: '', data_proxima: '', lote: '', unidade: '', obs: '' });
    }
  }
  _novaVacDoses = lista;
}

function abrirModalNovaVacina() {
  _novaVacStep = 1;
  _novaVacDoses = [];

  $('vac-novo-nome').value = '';
  selecionarCategoriaNovaVacina('Outras Vacinas');
  selecionarQtdDosesNovaVacina(1);

  $('vac-novo-kicker').textContent = 'Caderneta • 1 de 2';
  $('vac-novo-modal-titulo').textContent = 'Nova Vacina';
  $('btn-vac-novo-voltar')?.classList.add('hidden');
  $('vac-novo-step-1')?.classList.remove('hidden');
  $('vac-novo-step-2')?.classList.add('hidden');
  $('vac-novo-step-3')?.classList.add('hidden');

  $('modal-melinda-vacina').classList.add('active');
  requestAnimationFrame(() => {
    window.atualizarSwapIndicadores?.(true);
    window.atualizarPlaceholdersPicker?.();
  });
}

function renderizarDosesNovaVacina() {
  const el = $('vac-novo-doses-lista');
  if (!el) return;
  el.innerHTML = _novaVacDoses.map((d, idx) => {
    const aplicada = Boolean(d.data_aplicacao);
    const detalhes = [
      d.data_aplicacao ? formatarDataBR(d.data_aplicacao) : '',
      d.unidade ? escHtml(d.unidade) : '',
      d.lote ? `Lote ${escHtml(d.lote)}` : ''
    ].filter(Boolean).join(' • ');

    return `
      <div class="dose-card ${aplicada ? 'is-applied' : 'is-pending'}" onclick="abrirFormDoseNovaVacina(${idx})">
        <div class="dose-status-dot ${aplicada ? 'is-done' : ''}" aria-hidden="true">
          ${aplicada ? '<svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"></polyline></svg>' : ''}
        </div>
        <div class="dose-card-body">
          <div class="dose-card-title">${escHtml(d.nome)}</div>
          ${aplicada
            ? `
              <div class="dose-card-meta">${detalhes}</div>
              ${d.data_proxima ? `<div class="dose-card-next">Próxima: ${formatarDataBR(d.data_proxima)}</div>` : ''}
              ${d.obs ? `<div class="dose-card-obs">${escHtml(d.obs)}</div>` : ''}
            `
            : `<div class="dose-card-hint">Toque para registrar aplicação</div>`
          }
        </div>
        <svg class="dose-card-chevron" viewBox="0 0 24 24"><polyline points="9 18 15 12 9 6"></polyline></svg>
      </div>`;
  }).join('');
}

function avancarParaDosesNovaVacina() {
  const nome = $('vac-novo-nome').value.trim();
  if (!nome) {
    $('vac-novo-nome').focus();
    return showToast('Informe o nome da vacina.');
  }

  window.fecharTecladoAtivo?.();
  sincronizarDosesNovaVacina($('vac-novo-qtd').value);
  renderizarDosesNovaVacina();

  animarAlturaModalMelinda('#modal-melinda-vacina', () => {
    _novaVacStep = 2;
    $('vac-novo-kicker').textContent = 'Doses • 2 de 2';
    $('vac-novo-modal-titulo').textContent = nome;
    $('btn-vac-novo-voltar')?.classList.remove('hidden');
    $('vac-novo-step-1')?.classList.add('hidden');
    $('vac-novo-step-3')?.classList.add('hidden');
    $('vac-novo-step-2')?.classList.remove('hidden');
    aplicarAnimacaoDirecional($('vac-novo-step-2'), 'anim-push-in');
  });

  haptic(8);
  window._empilharHistorico?.();
}

function abrirFormDoseNovaVacina(idx) {
  const d = _novaVacDoses[idx];
  if (!d) return;
  window.fecharTecladoAtivo?.();

  $('vac-novo-dose-idx').value = idx;
  $('vac-novo-dose-heading').textContent = d.nome;
  $('vac-novo-dose-nome').value = d.nome || '';
  $('vac-novo-data').value = d.data_aplicacao || '';
  $('vac-novo-prox').value = d.data_proxima || '';
  $('vac-novo-lote').value = d.lote || '';
  $('vac-novo-obs').value = d.obs || '';
  popularSelectUnidadeVacina('vac-novo-unidade', d.unidade || '');

  animarAlturaModalMelinda('#modal-melinda-vacina', () => {
    _novaVacStep = 3;
    $('vac-novo-kicker').textContent = 'Registrar dose';
    $('vac-novo-step-2')?.classList.add('hidden');
    $('vac-novo-step-3')?.classList.remove('hidden');
    aplicarAnimacaoDirecional($('vac-novo-step-3'), 'anim-push-in');
  });

  haptic(6);
  requestAnimationFrame(() => window.atualizarPlaceholdersPicker?.());
}

function aplicarDoseNovaVacina() {
  const idx = parseInt($('vac-novo-dose-idx').value, 10);
  if (isNaN(idx) || !_novaVacDoses[idx]) return;

  const nomeDose = $('vac-novo-dose-nome').value.trim();
  if (!nomeDose) {
    $('vac-novo-dose-nome').focus();
    return showToast('Informe o nome da dose.');
  }

  const unidade = ($('vac-novo-unidade')?.value || '').trim();
  if (unidade) registrarUnidadeVacinaLocal(unidade);

  _novaVacDoses[idx] = {
    nome: nomeDose,
    data_aplicacao: $('vac-novo-data')?.value || '',
    data_proxima: $('vac-novo-prox')?.value || '',
    lote: ($('vac-novo-lote')?.value || '').trim(),
    unidade,
    obs: ($('vac-novo-obs')?.value || '').trim()
  };

  renderizarDosesNovaVacina();
  haptic(8);
  voltarEtapaNovaVacina();
}

function voltarEtapaNovaVacina() {
  window.fecharTecladoAtivo?.();

  if (_novaVacStep === 3) {
    animarAlturaModalMelinda('#modal-melinda-vacina', () => {
      _novaVacStep = 2;
      $('vac-novo-kicker').textContent = 'Doses • 2 de 2';
      $('vac-novo-step-3')?.classList.add('hidden');
      $('vac-novo-step-2')?.classList.remove('hidden');
      aplicarAnimacaoDirecional($('vac-novo-step-2'), 'anim-pop-in');
    });
    return;
  }

  if (_novaVacStep === 2) {
    animarAlturaModalMelinda('#modal-melinda-vacina', () => {
      _novaVacStep = 1;
      $('vac-novo-kicker').textContent = 'Caderneta • 1 de 2';
      $('vac-novo-modal-titulo').textContent = 'Nova Vacina';
      $('btn-vac-novo-voltar')?.classList.add('hidden');
      $('vac-novo-step-2')?.classList.add('hidden');
      $('vac-novo-step-1')?.classList.remove('hidden');
      aplicarAnimacaoDirecional($('vac-novo-step-1'), 'anim-pop-in');
    });
    requestAnimationFrame(() => window.atualizarSwapIndicadores?.(true));
  }
}

async function salvarNovaVacina() {
  const nome = $('vac-novo-nome').value.trim();
  if (!nome) {
    voltarEtapaNovaVacina();
    return showToast('Informe o nome da vacina.');
  }

  const btn = $('btn-salvar-nova-vacina');
  const iconOrig = btn ? btn.innerHTML : '';
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<span class="btn-spinner"></span>';
  }

  try {
    if (_novaVacDoses.length === 0) {
      sincronizarDosesNovaVacina($('vac-novo-qtd').value);
    }
    const corPadrao = getComputedStyle(document.body).getPropertyValue('--mel-primary').trim() || '#cc5295';

    const { error } = await sb.from('melinda_vacinas').insert({
      nome,
      faixa: $('vac-novo-faixa').value || 'Outras Vacinas',
      cor: corPadrao,
      ordem: melindaVacinas.length,
      doses: _novaVacDoses
    });
    if (error) throw error;

    _novaVacStep = 1;
    _novaVacDoses = [];
    fecharModal('modal-melinda-vacina');
    showToast('Vacina adicionada à caderneta!');
    await carregarTodosOsDados();
  } catch {
    showToast('Erro ao adicionar vacina.');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = iconOrig;
    }
  }
}

function animarAlturaModalMelinda(modalSelector, fnTroca) {
  const box = document.querySelector(`${modalSelector} .modal-box`);
  const aberto = document.querySelector(modalSelector)?.classList.contains('active');
  const hAntes = box && aberto ? box.offsetHeight : 0;

  fnTroca();

  if (box && hAntes > 0) {
    const hDepois = box.offsetHeight;
    if (Math.abs(hAntes - hDepois) > 4) {
      box.style.height = `${hAntes}px`;
      box.style.overflow = 'hidden';
      void box.offsetHeight;
      box.style.transition = 'height 0.24s cubic-bezier(0.22, 1, 0.36, 1)';
      box.style.height = `${hDepois}px`;
      setTimeout(() => {
        box.style.height = '';
        box.style.overflow = '';
        box.style.transition = '';
      }, 260);
    }
  }
}

function abrirModalDoses(vacId) {
  vacinaAbertaId = vacId;
  const v = melindaVacinas.find((item) => item.id === vacId);
  if (!v) return;
  $('doses-modal-faixa').textContent = v.faixa || 'Calendário Nacional';
  $('doses-modal-titulo').textContent = v.nome;
  renderizarListaDosesModal(v);
  cancelarFormDose(false);
  $('modal-melinda-doses').classList.add('active');
}

function renderizarListaDosesModal(v) {
  const doses = Array.isArray(v.doses) ? v.doses : [];
  $('doses-modal-lista').innerHTML = doses.length === 0
    ? `<p style="color:var(--text-muted); font-size:0.83rem; text-align:center; padding:14px 0;">Nenhuma dose cadastrada.</p>`
    : doses.map((d, idx) => {
      const aplicada = Boolean(d.data_aplicacao);
      const detalhes = [
        d.data_aplicacao ? formatarDataBR(d.data_aplicacao) : '',
        d.unidade ? escHtml(d.unidade) : '',
        d.lote ? `Lote ${escHtml(d.lote)}` : ''
      ].filter(Boolean).join(' • ');

      return `
        <div class="dose-card ${aplicada ? 'is-applied' : 'is-pending'}" onclick="abrirFormDose(${idx})">
          <div class="dose-status-dot ${aplicada ? 'is-done' : ''}" aria-hidden="true">
            ${aplicada ? '<svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"></polyline></svg>' : ''}
          </div>
          <div class="dose-card-body">
            <div class="dose-card-title">${escHtml(d.nome)}</div>
            ${aplicada
              ? `
                <div class="dose-card-meta">${detalhes}</div>
                ${d.data_proxima ? `<div class="dose-card-next">Próxima: ${formatarDataBR(d.data_proxima)}</div>` : ''}
                ${d.obs ? `<div class="dose-card-obs">${escHtml(d.obs)}</div>` : ''}
              `
              : `<div class="dose-card-hint">Toque para registrar aplicação</div>`
            }
          </div>
          <svg class="dose-card-chevron" viewBox="0 0 24 24"><polyline points="9 18 15 12 9 6"></polyline></svg>
        </div>`;
    }).join('');
}

function abrirFormDose(idx, dadosOcr = null) {
  const v = melindaVacinas.find((item) => item.id === vacinaAbertaId);
  if (!v) return;
  window.fecharTecladoAtivo?.();

  const d = idx >= 0 && v.doses[idx] ? v.doses[idx] : null;
  $('dose-edit-idx').value = idx;
  $('dose-form-titulo').textContent = d ? 'Editar Dose' : 'Nova Dose';
  $('dose-nome').value = d ? d.nome : `${(v.doses?.length || 0) + 1}ª Dose`;
  $('dose-data-aplic').value = dadosOcr?.data_aplicacao || d?.data_aplicacao || '';
  $('dose-data-prox').value = dadosOcr?.data_proxima || d?.data_proxima || '';
  $('dose-lote').value = dadosOcr?.lote || d?.lote || '';
  $('dose-obs').value = dadosOcr?.obs || d?.obs || '';

  const unidVal = dadosOcr?.unidade || d?.unidade || '';
  popularSelectUnidadeVacina('dose-unidade-select', unidVal);

  animarAlturaModalMelinda('#modal-melinda-doses', () => {
    $('doses-modal-lista').classList.add('hidden');
    $('doses-add-wrap').classList.add('hidden');
    $('btn-doses-excluir').classList.add('hidden');
    $('btn-doses-voltar').classList.remove('hidden');
    $('btn-dose-excluir')?.classList.toggle('hidden', !d);
    $('dose-form-wrap').classList.remove('hidden');
    aplicarAnimacaoDirecional($('dose-form-wrap'), 'anim-push-in');
  });

  requestAnimationFrame(() => window.atualizarPlaceholdersPicker?.());
}

function cancelarFormDose(animar = true) {
  window.fecharTecladoAtivo?.();
  const aplicar = () => {
    $('dose-form-wrap').classList.add('hidden');
    $('btn-doses-voltar').classList.add('hidden');
    $('btn-dose-excluir')?.classList.add('hidden');
    $('btn-doses-excluir').classList.remove('hidden');
    $('doses-modal-lista').classList.remove('hidden');
    $('doses-add-wrap').classList.remove('hidden');
    if (animar) aplicarAnimacaoDirecional($('doses-modal-lista'), 'anim-pop-in');
  };

  if (animar) animarAlturaModalMelinda('#modal-melinda-doses', aplicar);
  else aplicar();
}

async function salvarDoseVacina() {
  const v = melindaVacinas.find((item) => item.id === vacinaAbertaId);
  if (!v) return;
  const idx = parseInt($('dose-edit-idx').value, 10);
  const nome = $('dose-nome').value.trim();
  if (!nome) { $('dose-nome').focus(); return showToast('Informe o nome da dose.'); }

  const unidade = ($('dose-unidade-select').value || '').trim();
  if (unidade) registrarUnidadeVacinaLocal(unidade);

  const novaDose = {
    nome,
    data_aplicacao: $('dose-data-aplic').value || '',
    lote: $('dose-lote').value.trim(),
    unidade,
    data_proxima: $('dose-data-prox').value || '',
    obs: $('dose-obs').value.trim()
  };

  const dosesAtualizadas = Array.isArray(v.doses) ? [...v.doses] : [];
  if (idx >= 0) dosesAtualizadas[idx] = novaDose;
  else dosesAtualizadas.push(novaDose);

  const { error } = await sb.from('melinda_vacinas').update({ doses: dosesAtualizadas }).eq('id', v.id);
  if (error) return showToast('Erro ao salvar dose.');
  v.doses = dosesAtualizadas;
  renderizarListaDosesModal(v);
  cancelarFormDose(true);
  renderizarVacinasMelinda();
  showToast('Dose salva!');
}

async function excluirDoseEmEdicao() {
  const idx = parseInt($('dose-edit-idx').value, 10);
  if (isNaN(idx) || idx < 0) return;
  await excluirDoseVacina(idx, true);
}

async function excluirDoseVacina(idx, voltandoDoForm = false) {
  const v = melindaVacinas.find((item) => item.id === vacinaAbertaId);
  if (!v || !await confirmarAcao('Excluir esta dose?')) return;
  const dosesAtualizadas = v.doses.filter((_, i) => i !== idx);
  const { error } = await sb.from('melinda_vacinas').update({ doses: dosesAtualizadas }).eq('id', v.id);
  if (error) return showToast('Erro ao excluir dose.');
  v.doses = dosesAtualizadas;
  renderizarListaDosesModal(v);
  if (voltandoDoForm) cancelarFormDose(true);
  renderizarVacinasMelinda();
  showToast('Dose removida.');
}

async function excluirVacinaAtual() {
  if (!vacinaAbertaId || !await confirmarAcao('Deseja excluir esta vacina e todas as suas doses?')) return;
  await sb.from('melinda_vacinas').delete().eq('id', vacinaAbertaId);
  fecharModal('modal-melinda-doses');
  showToast('Vacina excluída.');
  await carregarTodosOsDados();
}

let downloadEmAndamento = false;

function abrirModalDownloadVacinas() {
  downloadEmAndamento = false;
  const grid = $('dl-options-grid');
  grid.classList.remove('has-selection');

  ['png', 'pdf'].forEach((fmt) => {
    const btn = $(`dl-opt-${fmt}`);
    btn.classList.remove('is-hidden-opt', 'is-loading', 'is-done');
    $(`dl-title-${fmt}`).textContent = fmt === 'png' ? 'Imagem' : 'PDF';
    $(`dl-sub-${fmt}`).textContent = fmt === 'png' ? 'PNG Alta Definição' : 'Documento HD';
  });

  $('dl-icon-png').innerHTML = '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="3"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline></svg>';
  $('dl-icon-pdf').innerHTML = '<svg viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="8" y1="13" x2="16" y2="13"></line><line x1="8" y1="17" x2="13" y2="17"></line></svg>';

  $('modal-melinda-download').classList.add('active');
}


async function iniciarDownloadCarteiraAnimado(formato) {
  if (downloadEmAndamento) return;
  downloadEmAndamento = true;
  haptic(10);

  const outro = formato === 'png' ? 'pdf' : 'png';
  const btnEscolhido = $(`dl-opt-${formato}`);
  const btnOutro = $(`dl-opt-${outro}`);

  $('dl-options-grid').classList.add('has-selection');
  btnOutro.classList.add('is-hidden-opt');
  btnEscolhido.classList.add('is-loading');
  $(`dl-sub-${formato}`).textContent = 'Gerando arquivo...';

  if (formato === 'pdf' && !window.jspdf?.jsPDF) {
    try { await garantirJsPDF(); } catch {}
  }

  // Tempo mínimo fluido para a animação da borda
  await new Promise((r) => setTimeout(r, 1200));

  baixarCarteiraVacinas(formato);

  btnEscolhido.classList.remove('is-loading');
  btnEscolhido.classList.add('is-done');
  $(`dl-icon-${formato}`).innerHTML = '<svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"></polyline></svg>';
  $(`dl-title-${formato}`).textContent = 'Concluído!';
  $(`dl-sub-${formato}`).textContent = 'Download iniciado';
  haptic(15);

  await new Promise((r) => setTimeout(r, 650));
  fecharModal('modal-melinda-download');
  downloadEmAndamento = false;
}

/* ========================================================================
   SCANNER OCR DE VACINAS (IA DE VISÃO • 1 OU MÚLTIPLAS VACINAS)
   ======================================================================== */
let ocrVacinaEmAndamento = false;
let ocrVacinaDadosTemp = null;
let ocrLoteResultados = [];

function abrirModalOcrVacinas() {
  ocrVacinaEmAndamento = false;
  ocrVacinaDadosTemp = null;
  ocrLoteResultados = [];

  $('ocr-vac-modal-titulo').textContent = 'Ler etiqueta ou caderneta';
  $('ocr-vac-options-grid').classList.remove('hidden', 'has-selection');
  $('ocr-vac-picker-wrap').classList.add('hidden');
  $('ocr-vac-batch-wrap')?.classList.add('hidden');
  $('ocr-vac-edit-wrap')?.classList.add('hidden');
  $('btn-ocr-edit-voltar')?.classList.add('hidden');
  $('vac-ocr-camera').value = '';
  $('vac-ocr-galeria').value = '';

  ['cam', 'gal'].forEach((k) => {
    const el = $(`ocr-vac-opt-${k}`);
    el.classList.remove('is-hidden-opt', 'is-loading', 'is-done');
    $(`ocr-vac-title-${k}`).textContent = k === 'cam' ? 'Tirar Foto' : 'Galeria';
    $(`ocr-vac-sub-${k}`).textContent = k === 'cam' ? 'Usar câmera' : 'Enviar imagem';
  });
  $('ocr-vac-icon-cam').innerHTML = '<svg viewBox="0 0 24 24"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path><circle cx="12" cy="13" r="4"></circle></svg>';
  $('ocr-vac-icon-gal').innerHTML = '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="3"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline></svg>';

  $('modal-melinda-ocr').classList.add('active');
}

function comprimirImagemParaBase64(file, maxLado = 1200) {
  return new Promise((resolve, reject) => {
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
      const dataUrl = canvas.toDataURL('image/jpeg', 0.75);
      resolve({ base64: dataUrl.split(',')[1], mimeType: 'image/jpeg' });
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Falha ao ler imagem.')); };
    img.src = url;
  });
}

function encontrarVacinaPorNome(nomeLido) {
  const norm = normalizarTexto(nomeLido);
  if (!norm) return null;

  let encontrada = melindaVacinas.find((v) => normalizarTexto(v.nome) === norm);
  if (encontrada) return encontrada;

  encontrada = melindaVacinas.find((v) => norm.includes(normalizarTexto(v.nome)) || normalizarTexto(v.nome).includes(norm));
  if (encontrada) return encontrada;

  const apelidos = [
    { chave: 'bcg', termos: ['bcg'] },
    { chave: 'hepatite b', termos: ['hepatite b', 'hep b', 'hepb'] },
    { chave: 'hepatite a', termos: ['hepatite a', 'hep a', 'hepa'] },
    { chave: 'penta', termos: ['penta', 'pentavalente'] },
    { chave: 'vip', termos: ['vip', 'poliomielite', 'polio inativada'] },
    { chave: 'vop', termos: ['vop', 'polio oral'] },
    { chave: 'rotavirus', termos: ['rotavirus', 'vorh'] },
    { chave: 'pneumococica', termos: ['pneumo', 'pneumococica', 'vpc'] },
    { chave: 'meningococica', termos: ['meningo', 'meningococica', 'men c', 'men b', 'acwy'] },
    { chave: 'febre amarela', termos: ['febre amarela'] },
    { chave: 'triplice viral', termos: ['triplice viral', 'scr'] },
    { chave: 'tetra viral', termos: ['tetra viral', 'tetraviral'] },
    { chave: 'dtp', termos: ['dtp'] },
    { chave: 'varicela', termos: ['varicela'] },
    { chave: 'influenza', termos: ['influenza', 'gripe'] }
  ];
  for (const item of apelidos) {
    if (item.termos.some((t) => norm.includes(t))) {
      const v = melindaVacinas.find((x) => normalizarTexto(x.nome).includes(item.chave));
      if (v) return v;
    }
  }
  return null;
}

async function processarOcrVacina(fileList, origem) {
  if (!fileList || !fileList.length || ocrVacinaEmAndamento) return;
  ocrVacinaEmAndamento = true;
  haptic(10);

  const file = fileList[0];
  const outro = origem === 'cam' ? 'gal' : 'cam';
  const btnEscolhido = $(`ocr-vac-opt-${origem}`);
  const btnOutro = $(`ocr-vac-opt-${outro}`);

  $('ocr-vac-options-grid').classList.add('has-selection');
  btnOutro.classList.add('is-hidden-opt');
  btnEscolhido.classList.add('is-loading');
  $(`ocr-vac-title-${origem}`).textContent = 'Analisando';
  $(`ocr-vac-sub-${origem}`).textContent = 'Lendo com IA...';

  try {
    const inicio = Date.now();
    const { base64, mimeType } = await comprimirImagemParaBase64(file);

    const resp = await fetch('/api/ocr-vacinas', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        imageBase64: base64,
        mimeType,
        vacinasExistentes: melindaVacinas.map((v) => v.nome)
      })
    });

    const json = await resp.json();
    if (!resp.ok) throw new Error(json.error || 'Erro ao analisar imagem.');

    const decorrido = Date.now() - inicio;
    if (decorrido < 1000) await new Promise((r) => setTimeout(r, 1000 - decorrido));

    const registros = (json.registros || []).map((r) => ({
      ...r,
      vacina: encontrarVacinaPorNome(r.vacina_nome)
    }));

    const identificados = registros.filter((r) => r.vacina);

    btnEscolhido.classList.remove('is-loading');
    btnEscolhido.classList.add('is-done');
    $(`ocr-vac-icon-${origem}`).innerHTML = '<svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"></polyline></svg>';
    $(`ocr-vac-title-${origem}`).textContent = identificados.length > 1
      ? `${identificados.length} doses lidas!`
      : (identificados.length === 1 ? identificados[0].vacina.nome : 'Leitura pronta!');
    $(`ocr-vac-sub-${origem}`).textContent = identificados.length > 1
      ? 'Confirme para preencher'
      : (identificados.length === 1 ? 'Vacina identificada' : 'Escolha a vacina');
    haptic(15);

    await new Promise((r) => setTimeout(r, 650));

    if (identificados.length === 1) {
      ocrVacinaDadosTemp = identificados[0];
      fecharModal('modal-melinda-ocr');
      aplicarDadosOcrNaVacina(identificados[0].vacina.id);
    } else if (identificados.length > 1) {
      mostrarConfirmacaoLoteOcr(identificados);
    } else {
      ocrVacinaDadosTemp = registros[0] || { data_aplicacao: '', data_proxima: '', lote: '', unidade: '', obs: '' };
      mostrarSeletorVacinaOcr(ocrVacinaDadosTemp);
    }
  } catch (err) {
    showToast(err.message || 'Não foi possível ler a imagem.');
    fecharModal('modal-melinda-ocr');
  } finally {
    ocrVacinaEmAndamento = false;
    $('vac-ocr-camera').value = '';
    $('vac-ocr-galeria').value = '';
  }
}

function mostrarConfirmacaoLoteOcr(lista) {
  ocrLoteResultados = lista.map((item) => ({
    ...item,
    selecionado: item.selecionado !== false
  }));
  renderizarListaLoteOcr();
}

function renderizarListaLoteOcr() {
  $('ocr-vac-modal-titulo').textContent = `${ocrLoteResultados.length} vacinas identificadas`;
  $('ocr-vac-options-grid').classList.add('hidden');
  $('ocr-vac-picker-wrap').classList.add('hidden');
  $('ocr-vac-edit-wrap').classList.add('hidden');
  $('btn-ocr-edit-voltar').classList.add('hidden');
  $('ocr-vac-batch-wrap').classList.remove('hidden');

  $('ocr-vac-batch-list').innerHTML = ocrLoteResultados.map((item, idx) => {
    const detalhes = [
      item.dose_nome ? `<strong>${escHtml(item.dose_nome)}</strong>` : '',
      item.data_aplicacao ? `Data: ${formatarDataBR(item.data_aplicacao)}` : '',
      item.lote ? `Lote: ${escHtml(item.lote)}` : '',
      item.unidade ? `Unid.: ${escHtml(item.unidade)}` : '',
      item.obs ? `Obs.: ${escHtml(item.obs)}` : ''
    ].filter(Boolean).join(' • ');

    return `
      <label class="ocr-batch-card">
        <input type="checkbox" class="ocr-batch-chk" value="${idx}" ${item.selecionado ? 'checked' : ''} onchange="ocrLoteResultados[${idx}].selecionado = this.checked" />
        <div class="ocr-batch-info">
          <div class="ocr-batch-title">${escHtml(item.vacina.nome)}</div>
          <div class="ocr-batch-meta">${detalhes || 'Dados prontos para preencher'}</div>
        </div>
        <button type="button" class="ocr-batch-edit-btn" onclick="event.preventDefault(); event.stopPropagation(); abrirEditorItemLoteOcr(${idx})" title="Editar dados lidos" aria-label="Editar">
          <svg viewBox="0 0 24 24"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
        </button>
      </label>`;
  }).join('');
}

function abrirEditorItemLoteOcr(idx) {
  const item = ocrLoteResultados[idx];
  if (!item) return;
  window.fecharTecladoAtivo?.();
  $('ocr-edit-idx').value = idx;
  $('ocr-vac-modal-titulo').textContent = `Editar • ${item.vacina.nome}`;
  $('ocr-edit-dose').value = item.dose_nome || '';
  $('ocr-edit-data').value = item.data_aplicacao || '';
  $('ocr-edit-prox').value = item.data_proxima || '';
  $('ocr-edit-lote').value = item.lote || '';
  $('ocr-edit-unidade').value = item.unidade || '';
  $('ocr-edit-obs').value = item.obs || '';

  $('ocr-vac-batch-wrap').classList.add('hidden');
  $('btn-ocr-edit-voltar').classList.remove('hidden');
  $('ocr-vac-edit-wrap').classList.remove('hidden');
  requestAnimationFrame(() => window.atualizarPlaceholdersPicker?.());
}

function voltarParaLoteOcr() {
  window.fecharTecladoAtivo?.();
  renderizarListaLoteOcr();
}

function salvarEdicaoItemLoteOcr() {
  const idx = parseInt($('ocr-edit-idx').value, 10);
  const item = ocrLoteResultados[idx];
  if (!item) return;

  item.dose_nome = $('ocr-edit-dose').value.trim() || item.dose_nome;
  item.data_aplicacao = $('ocr-edit-data').value || '';
  item.data_proxima = $('ocr-edit-prox').value || '';
  item.lote = $('ocr-edit-lote').value.trim();
  item.unidade = $('ocr-edit-unidade').value.trim();
  item.obs = $('ocr-edit-obs').value.trim();
  item.selecionado = true;

  haptic(8);
  renderizarListaLoteOcr();
  showToast('Item atualizado na lista!');
}

async function confirmarLoteOcrVacinas() {
  const selecionados = Array.from(document.querySelectorAll('.ocr-batch-chk:checked'))
    .map((c) => ocrLoteResultados[parseInt(c.value, 10)])
    .filter(Boolean);

  if (selecionados.length === 0) return showToast('Selecione ao menos uma vacina.');

  const btn = $('btn-confirmar-lote-ocr');
  btn.disabled = true;

  try {
    const mapaVacinas = new Map();

    selecionados.forEach((item) => {
      const v = melindaVacinas.find((x) => x.id === item.vacina.id);
      if (!v) return;
      if (!mapaVacinas.has(v.id)) {
        mapaVacinas.set(v.id, Array.isArray(v.doses) ? v.doses.map((d) => ({ ...d })) : []);
      }
      const doses = mapaVacinas.get(v.id);

      const normDose = normalizarTexto(item.dose_nome);
      let idxDose = doses.findIndex((d) => normDose && normalizarTexto(d.nome).includes(normDose));
      if (idxDose < 0) idxDose = doses.findIndex((d) => !d.data_aplicacao);

      if (idxDose >= 0) {
        const atual = doses[idxDose];
        doses[idxDose] = {
          nome: atual.nome,
          data_aplicacao: item.data_aplicacao || atual.data_aplicacao || '',
          lote: item.lote || atual.lote || '',
          unidade: item.unidade || atual.unidade || '',
          data_proxima: item.data_proxima || atual.data_proxima || '',
          obs: item.obs || atual.obs || ''
        };
      } else {
        doses.push({
          nome: item.dose_nome || `${doses.length + 1}ª Dose`,
          data_aplicacao: item.data_aplicacao || '',
          lote: item.lote || '',
          unidade: item.unidade || '',
          data_proxima: item.data_proxima || '',
          obs: item.obs || ''
        });
      }
    });

    await Promise.all(
      Array.from(mapaVacinas.entries()).map(([vacId, doses]) =>
        sb.from('melinda_vacinas').update({ doses }).eq('id', vacId)
      )
    );

    fecharModal('modal-melinda-ocr');
    haptic(15);
    showToast(`${selecionados.length} dose(s) preenchida(s) com sucesso!`);
    await carregarTodosOsDados();
  } catch {
    showToast('Erro ao salvar vacinas no banco.');
  } finally {
    btn.disabled = false;
  }
}

function mostrarSeletorVacinaOcr(dados) {
  $('ocr-vac-modal-titulo').textContent = 'Qual vacina preencher?';
  $('ocr-vac-options-grid').classList.add('hidden');
  $('ocr-vac-batch-wrap')?.classList.add('hidden');
  $('ocr-vac-picker-wrap').classList.remove('hidden');

  const partes = [
    dados.data_aplicacao ? `<strong>Aplicação:</strong> ${formatarDataBR(dados.data_aplicacao)}` : '',
    dados.lote ? `<strong>Lote:</strong> ${escHtml(dados.lote)}` : '',
    dados.unidade ? `<strong>Unidade:</strong> ${escHtml(dados.unidade)}` : '',
    dados.data_proxima ? `<strong>Próxima:</strong> ${formatarDataBR(dados.data_proxima)}` : ''
  ].filter(Boolean);

  $('ocr-vac-summary').innerHTML = partes.length > 0
    ? partes.join(' • ')
    : 'Nenhuma vacina identificada automaticamente. Escolha abaixo para preencher:';

  $('ocr-vac-picker-list').innerHTML = melindaVacinas.map((v) => `
    <button type="button" class="ocr-picker-item" onclick="fecharModal('modal-melinda-ocr'); aplicarDadosOcrNaVacina('${v.id}')">
      <span>${escHtml(v.nome)}</span>
      <span style="font-size:0.72rem; font-weight:600; color:var(--mel-primary);">${escHtml(v.faixa || '')}</span>
    </button>
  `).join('');
}

function aplicarDadosOcrNaVacina(vacId) {
  const v = melindaVacinas.find((item) => item.id === vacId);
  if (!v) return;
  abrirModalDoses(vacId);
  const doses = Array.isArray(v.doses) ? v.doses : [];
  const normDose = normalizarTexto(ocrVacinaDadosTemp?.dose_nome || '');
  let idx = doses.findIndex((d) => normDose && normalizarTexto(d.nome).includes(normDose));
  if (idx < 0) idx = doses.findIndex((d) => !d.data_aplicacao);
  abrirFormDose(idx >= 0 ? idx : -1, ocrVacinaDadosTemp);
  showToast('Campos preenchidos pelo OCR! Revise e confirme.');
}

/* DOWNLOAD DA CARTEIRA DE VACINAÇÃO EM PNG DE ALTA DEFINIÇÃO */
function baixarCarteiraVacinas(formato = 'png') {
  const p = melindaPerfil || { nome: 'Melinda', data_nascimento: '' };
  const cols = 4;
  const maxDoses = Math.max(1, ...melindaVacinas.map((v) => (Array.isArray(v.doses) ? v.doses.length : 0)));
  const doseRows = Math.ceil(maxDoses / 3);
  const doseRowH = 222;
  const cardW = 540, cardH = 66 + doseRows * doseRowH + 18, gap = 24, padX = 56, headerH = 155;
  const rows = Math.max(1, Math.ceil(melindaVacinas.length / cols));
  const width = padX * 2 + cols * cardW + (cols - 1) * gap;
  const height = headerH + rows * cardH + (rows - 1) * gap + 70;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  const corTopoMelinda = getComputedStyle(document.body).getPropertyValue('--mel-dark').trim() || '#5c163c';

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = corTopoMelinda;
  ctx.fillRect(0, 0, width, 118);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 36px Inter, sans-serif';
  ctx.fillText('Registro da Aplicação das Vacinas — Calendário Nacional', padX, 56);

  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '600 22px Inter, sans-serif';
  ctx.fillText(`Nome: ${p.nome || 'Melinda'}   •   Data de Nascimento: ${formatarDataBR(p.data_nascimento)}`, padX, 94);

  melindaVacinas.forEach((v, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = padX + col * (cardW + gap);
    const y = headerH + row * (cardH + gap);

    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, cardW, cardH, 16);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = v.cor || '#cc5295';
    ctx.beginPath();
    ctx.roundRect(x, y, cardW, 54, [16, 16, 0, 0]);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = '700 22px Inter, sans-serif';
    ctx.fillText(v.nome, x + 18, y + 35);

    ctx.font = '600 14px Inter, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    const faixaText = v.faixa || '';
    ctx.fillText(faixaText, x + cardW - ctx.measureText(faixaText).width - 18, y + 34);

    const doses = Array.isArray(v.doses) ? v.doses : [];
    const totalLinhasVac = Math.ceil(doses.length / 3);

    for (let r = 0; r < totalLinhasVac; r++) {
      const grupo = doses.slice(r * 3, r * 3 + 3);
      const doseW = (cardW - 24) / Math.max(1, grupo.length);
      const dy = y + 66 + r * doseRowH;

      if (r > 0) {
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x + 14, dy - 10);
        ctx.lineTo(x + cardW - 14, dy - 10);
        ctx.stroke();
      }

      grupo.forEach((d, dIdx) => {
        const dx = x + 12 + dIdx * doseW;
        if (dIdx > 0) {
          ctx.strokeStyle = '#e2e8f0';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(dx - 4, dy);
          ctx.lineTo(dx - 4, dy + doseRowH - 18);
          ctx.stroke();
        }

        ctx.fillStyle = '#0f172a';
        ctx.font = '700 16px Inter, sans-serif';
        ctx.fillText((d.nome || '').slice(0, 18), dx + 6, dy + 18);

        ctx.font = '500 14px Inter, sans-serif';
        ctx.fillStyle = '#475569';
        ctx.fillText(`Aplic.: ${d.data_aplicacao ? formatarDataBR(d.data_aplicacao) : '___/___/___'}`, dx + 6, dy + 54);
        ctx.fillText(`Lote: ${d.lote ? d.lote.slice(0, 14) : '__________'}`, dx + 6, dy + 88);
        ctx.fillText(`Unid.: ${d.unidade ? d.unidade.slice(0, 13) : '_________'}`, dx + 6, dy + 122);
        ctx.fillText(`Próx.: ${d.data_proxima ? formatarDataBR(d.data_proxima) : '___/___/___'}`, dx + 6, dy + 156);

        ctx.font = '700 13px Inter, sans-serif';
        ctx.fillStyle = d.data_aplicacao ? '#059669' : '#94a3b8';
        ctx.fillText(d.data_aplicacao ? '✓ APLICADA' : '• PENDENTE', dx + 6, dy + 194);
      });
    }
  });

  const nomeBase = `carteira-vacinacao-${(p.nome || 'melinda').toLowerCase()}`;
  const imgData = canvas.toDataURL('image/png', 1.0);

  if (formato === 'pdf' && window.jspdf?.jsPDF) {
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({
      orientation: width >= height ? 'landscape' : 'portrait',
      unit: 'px',
      format: [width, height]
    });
    pdf.addImage(imgData, 'PNG', 0, 0, width, height, undefined, 'FAST');
    pdf.save(`${nomeBase}.pdf`);
    showToast('Carteira de vacinação baixada em PDF HD!');
  } else {
    const link = document.createElement('a');
    link.download = `${nomeBase}.png`;
    link.href = imgData;
    link.click();
    showToast('Carteira de vacinação baixada em PNG HD!');
  }
}

/* CRESCIMENTO MENSAL (COMPRIMENTO, PESO E PC) */
function renderizarCrescimentoMelinda() {
  const selAno = $('mel-filtro-ano');
  const anosSet = new Set([String(new Date().getFullYear())]);
  melindaCrescimento.forEach((c) => { if (c.mes_ref) anosSet.add(c.mes_ref.split('-')[0]); });
  const anos = Array.from(anosSet).sort((a, b) => Number(b) - Number(a));
  const valAnt = selAno.value;
  selAno.innerHTML = `<option value="todos">Todos os anos</option>` + anos.map((a) => `<option value="${a}">${a}</option>`).join('');
  selAno.value = valAnt && (valAnt === 'todos' || anos.includes(valAnt)) ? valAnt : 'todos';

  const filtro = selAno.value;
  const dados = (filtro === 'todos'
    ? melindaCrescimento
    : melindaCrescimento.filter((c) => c.mes_ref && c.mes_ref.startsWith(filtro + '-'))
  ).sort((a, b) => (a.mes_ref || '').localeCompare(b.mes_ref || ''));

  const labels = dados.map((d) => {
    const [a, m] = (d.mes_ref || '').split('-');
    return `${MESES_CURTOS[m] || m}/${String(a || '').slice(-2)}`;
  });

  const csMel = getComputedStyle(document.body);
  const corMelPrim = csMel.getPropertyValue('--mel-primary').trim() || '#cc5295';
  const corMelDark = csMel.getPropertyValue('--mel-dark').trim() || '#5c163c';

  chartMelComp = criarGraficoLinhaMelinda('chart-mel-comp', chartMelComp, labels, dados.map((d) => d.comprimento), corMelPrim, 'cm');
  chartMelPeso = criarGraficoLinhaMelinda('chart-mel-peso', chartMelPeso, labels, dados.map((d) => d.peso), '#059669', 'kg');
  chartMelPc = criarGraficoLinhaMelinda('chart-mel-pc', chartMelPc, labels, dados.map((d) => d.pc), corMelDark, 'cm');

  const listaEl = $('lista-crescimento-melinda');
  const inverso = [...dados].reverse();
  listaEl.innerHTML = inverso.length === 0
    ? `<p style="color:var(--text-muted); font-size:0.84rem; text-align:center; padding:16px 0;">Nenhuma medição registrada ainda.</p>`
    : inverso.map((c) => {
      const [a, m] = (c.mes_ref || '').split('-');
      return `
        <div class="growth-row" onclick="abrirModalCrescimento('${c.id}')">
          <div>
            <div class="vac-name">${MESES_CURTOS[m] || m}/${a} ${c.obs ? `• <span style="font-weight:500;color:var(--text-muted);">${escHtml(c.obs)}</span>` : ''}</div>
            <div class="growth-metrics">
              ${c.comprimento ? `<span>Comp.: <strong>${c.comprimento} cm</strong></span>` : ''}
              ${c.peso ? `<span>Peso: <strong>${c.peso} kg</strong></span>` : ''}
              ${c.pc ? `<span>PC: <strong>${c.pc} cm</strong></span>` : ''}
            </div>
          </div>
        </div>`;
    }).join('');
}

function criarGraficoLinhaMelinda(canvasId, instancia, labels, valores, cor, unidade) {
  if (instancia) instancia.destroy();
  return new Chart($(canvasId), {
    type: 'line',
    data: {
      labels,
      datasets: [{
        data: valores,
        borderColor: cor,
        backgroundColor: cor + '1a',
        borderWidth: 2.5,
        pointRadius: 4,
        pointBackgroundColor: cor,
        tension: 0.35,
        fill: true,
        spanGaps: true
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#0f172a',
          cornerRadius: 10,
          padding: 10,
          callbacks: { label: (ctx) => ` ${ctx.parsed.y} ${unidade}` }
        }
      },
      scales: {
        y: {
          grid: { color: document.body.classList.contains('dark-mode') ? 'rgba(255, 255, 255, 0.08)' : '#f1f5f9' },
          ticks: {
            color: document.body.classList.contains('dark-mode') ? '#9fb5bd' : '#64828a',
            font: { family: 'Inter', size: 11 }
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

function abrirModalCrescimento(id = null) {
  const item = id ? melindaCrescimento.find((c) => c.id === id) : null;
  const mesPadrao = new Date().toISOString().slice(0, 7);
  $('modal-cresc-titulo').textContent = item ? 'Editar Medição' : 'Nova Medição';
  $('cresc-id').value = item ? item.id : '';
  $('cresc-mes').value = item ? item.mes_ref : mesPadrao;
  $('cresc-comp').value = item?.comprimento ?? '';
  $('cresc-peso').value = item?.peso ?? '';
  $('cresc-pc').value = item?.pc ?? '';
  $('cresc-obs').value = item?.obs || '';
  $('btn-excluir-cresc').classList.toggle('hidden', !item);
  $('modal-melinda-crescimento').classList.add('active');
}

async function salvarCrescimento() {
  const mes_ref = $('cresc-mes').value;
  if (!mes_ref) return showToast('Informe o mês de referência.');
  const id = $('cresc-id').value;
  const payload = {
    mes_ref,
    comprimento: $('cresc-comp').value ? parseFloat($('cresc-comp').value) : null,
    peso: $('cresc-peso').value ? parseFloat($('cresc-peso').value) : null,
    pc: $('cresc-pc').value ? parseFloat($('cresc-pc').value) : null,
    obs: $('cresc-obs').value.trim()
  };
  const { error } = id
    ? await sb.from('melinda_crescimento').update(payload).eq('id', id)
    : await sb.from('melinda_crescimento').insert(payload);

  if (error) return showToast('Erro ao salvar medição.');
  fecharModal('modal-melinda-crescimento');
  showToast('Medição salva!');
  await carregarTodosOsDados();
}

async function excluirCrescimentoModal() {
  const id = $('cresc-id').value;
  if (!id || !await confirmarAcao('Excluir esta medição?')) return;
  await sb.from('melinda_crescimento').delete().eq('id', id);
  fecharModal('modal-melinda-crescimento');
  showToast('Medição excluída.');
  await carregarTodosOsDados();
}

/* ANOTAÇÕES DA MELINDA (+ CARD DE VOZ) */
let _melVozRec = null;
let _melDitando = false;
let _melVozBase = '';
let _melVozStopTimer = null;

function iniciarDitadoMelinda() {
  clearTimeout(_melVozStopTimer);
  if (_melDitando) return;

  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRec) return showToast('Seu navegador não suporta ditado por voz.');

  const campo = $('mel-nota-texto');
  _melVozBase = campo ? campo.value.trim() : '';

  _melVozRec = new SpeechRec();
  _melVozRec.lang = 'pt-BR';
  _melVozRec.continuous = true;
  _melVozRec.interimResults = true;

  _melVozRec.onstart = () => {
    _melDitando = true;
    $('btn-mel-nota-voz')?.classList.add('recording');
    if ($('mel-voice-label')) $('mel-voice-label').textContent = 'Ouvindo';
    haptic(10);
  };

  _melVozRec.onresult = (event) => {
    let finalTxt = '';
    let interimTxt = '';
    for (let i = 0; i < event.results.length; i++) {
      const trecho = event.results[i][0].transcript;
      if (event.results[i].isFinal) finalTxt += trecho + ' ';
      else interimTxt += trecho;
    }
    const transcrito = (finalTxt + interimTxt).trim();
    if (campo) {
      campo.value = [_melVozBase, transcrito].filter(Boolean).join(_melVozBase ? ' ' : '');
    }
  };

  _melVozRec.onerror = () => pararDitadoMelinda();
  _melVozRec.onend = () => {
    _melDitando = false;
    $('btn-mel-nota-voz')?.classList.remove('recording');
    if ($('mel-voice-label')) $('mel-voice-label').textContent = 'Falar';
  };

  try { _melVozRec.start(); } catch {}
}

function pararDitadoMelinda() {
  clearTimeout(_melVozStopTimer);
  if (_melVozRec) { try { _melVozRec.stop(); } catch {} }
  _melDitando = false;
  $('btn-mel-nota-voz')?.classList.remove('recording');
  if ($('mel-voice-label')) $('mel-voice-label').textContent = 'Falar';
}

(function initMelindaVoiceCard() {
  const btn = $('btn-mel-nota-voz');
  if (!btn) return;
  let pressStart = 0;
  let estavaGravando = false;

  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    pressStart = Date.now();
    estavaGravando = _melDitando;
    if (!_melDitando) iniciarDitadoMelinda();
  });

  const finalizar = (e) => {
    if (!pressStart) return;
    e.stopPropagation();
    const duracao = Date.now() - pressStart;
    pressStart = 0;
    if (estavaGravando) { pararDitadoMelinda(); return; }
    if (duracao >= 320) _melVozStopTimer = setTimeout(() => pararDitadoMelinda(), 350);
  };

  btn.addEventListener('pointerup', finalizar);
  btn.addEventListener('pointercancel', finalizar);
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
})();

function renderizarNotasMelinda() {
  const el = $('lista-notas-melinda');
  if (melindaNotas.length === 0) {
    el.innerHTML = `<p style="color:var(--text-muted); font-size:0.84rem; text-align:center; padding:16px 0;">Nenhuma anotação registrada ainda.</p>`;
    return;
  }
  el.innerHTML = melindaNotas.map((n) => `
    <div class="note-card" onclick="abrirModalNotaMelinda('${n.id}')">
      <div>
        <div class="note-title">${escHtml(n.titulo)}</div>
        ${n.data ? `<div class="note-dates">${formatarDataBR(n.data)}</div>` : ''}
        <div class="note-text">${escHtml(n.texto || '')}</div>
      </div>
    </div>
  `).join('');
}

function abrirModalNotaMelinda(id = null) {
  pararDitadoMelinda();
  const item = id ? melindaNotas.find((n) => n.id === id) : null;
  if ($('mel-nota-modal-titulo')) $('mel-nota-modal-titulo').textContent = item ? 'Editar Anotação' : 'Nova Anotação';
  $('mel-nota-id').value = item ? item.id : '';
  $('mel-nota-titulo').value = item ? item.titulo : '';
  $('mel-nota-data').value = item ? (item.data || '') : '';
  $('mel-nota-texto').value = item ? (item.texto || '') : '';
  $('btn-excluir-mel-nota').classList.toggle('hidden', !item);
  $('modal-melinda-nota').classList.add('active');
  requestAnimationFrame(() => window.atualizarPlaceholdersPicker?.());
}

async function salvarNotaMelinda() {
  pararDitadoMelinda();
  const titulo = $('mel-nota-titulo').value.trim();
  if (!titulo) { $('mel-nota-titulo').focus(); return showToast('Informe o título da anotação.'); }
  const id = $('mel-nota-id').value;
  const payload = {
    titulo,
    data: $('mel-nota-data').value || '',
    texto: $('mel-nota-texto').value.trim()
  };
  const { error } = id
    ? await sb.from('melinda_notas').update(payload).eq('id', id)
    : await sb.from('melinda_notas').insert(payload);

  if (error) return showToast('Erro ao salvar anotação.');
  fecharModal('modal-melinda-nota');
  showToast('Anotação salva!');
  await carregarTodosOsDados();
}

async function excluirNotaMelindaModal() {
  pararDitadoMelinda();
  const id = $('mel-nota-id').value;
  if (!id || !await confirmarAcao('Excluir esta anotação?')) return;
  await sb.from('melinda_notas').delete().eq('id', id);
  fecharModal('modal-melinda-nota');
  showToast('Anotação excluída.');
  await carregarTodosOsDados();
}
