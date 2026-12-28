/* Lab Roteiros RSL · interações */

// URL do Google Apps Script publicado como app da web (ver apps-script/LEIA-ME.md).
// Enquanto estiver vazia, o formulário funciona em MODO DE TESTE e não envia nada.
const ENDPOINT = 'https://script.google.com/macros/s/AKfycbybEnvuNVh5Cm4m9cQ_I8JhzN4--siGtmpG9zLENDCtoKNAvNZx4a_Qb8ChD2WnCtnF/exec';

document.documentElement.classList.remove('no-js');

/* ---------- Quebra de linha proporcional ----------
   1) Junta as duas últimas palavras (&nbsp;) para nunca sobrar uma palavra sozinha.
   2) Em títulos e textos curtos, procura a menor largura que mantém o mesmo número de linhas.
      Como o texto preenche as linhas de cima primeiro, a primeira linha fica um pouco maior
      que a de baixo, sem grande diferença entre elas. */
(() => {
  const NBSP_SEL = 'p, li, dd, dt, h1, h2, h3, legend, summary, label';
  const FIT_SEL = 'h1, h2, h3, legend, .sub, .intro, .hero__lead, .note, .tl__body p, .alt-channel p, .done p, .ineligible p';
  const MAX_LINES = 6;

  // 1) sem palavra sozinha na última linha
  document.querySelectorAll(NBSP_SEL).forEach(el => {
    if (el.querySelector(NBSP_SEL)) return; // só no bloco mais interno, para não juntar 3 palavras
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let last = null, n;
    while ((n = walker.nextNode())) if (n.nodeValue.trim()) last = n;
    if (!last) return;
    const v = last.nodeValue.replace(/\s+$/, '');
    const i = v.lastIndexOf(' ');
    const pair = v.length - (v.lastIndexOf(' ', i - 1) + 1); // tamanho das duas últimas palavras juntas
    if (i > 0 && pair <= 22) last.nodeValue = v.slice(0, i) + ' ' + v.slice(i + 1) + last.nodeValue.slice(v.length);
  });

  // palavras com hífen (curta-metragem) não quebram no hífen: a simulação abaixo só conhece espaços
  document.querySelectorAll(FIT_SEL).forEach(el => {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walker.nextNode())) {
      if (/\w-\w/.test(n.nodeValue)) n.nodeValue = n.nodeValue.replace(/(\w)-(?=\w)/g, '$1-⁠');
    }
  });

  // 2) largura proporcional: simula a quebra palavra a palavra e escolhe a menor largura
  //    em que cada linha é maior ou igual à de baixo, com o mesmo número de linhas
  const greedy = (ws, sp, W) => {
    const out = []; let cur = -1;
    for (const w of ws) {
      if (cur < 0) cur = w;
      else if (cur + sp + w <= W) cur += sp + w;
      else { out.push(cur); cur = w; }
    }
    if (cur >= 0) out.push(cur);
    return out;
  };
  const fit = () => {
    document.querySelectorAll(FIT_SEL).forEach(el => {
      el.style.maxWidth = '';
      el.style.marginLeft = el.style.marginRight = '';
      if (!el.offsetParent) return; // escondido
      const words = el.textContent.trim().split(/[ \t\n\r]+/).filter(Boolean);
      if (words.length < 3) return;
      const fullW = el.getBoundingClientRect().width;

      const probe = document.createElement('span');
      probe.style.cssText = 'position:absolute;visibility:hidden;white-space:pre;left:0;top:0';
      el.appendChild(probe);
      const measure = (s) => { probe.textContent = s; return probe.getBoundingClientRect().width; };
      const ws = words.map(measure);
      const sp = measure('x x') - measure('xx');
      probe.remove();

      const lines = greedy(ws, sp, fullW).length;
      if (lines < 2 || lines > MAX_LINES) return;

      // larguras candidatas: fim de cada sequência de palavras
      const cands = new Set();
      for (let a = 0; a < ws.length; a++) {
        let s = ws[a];
        cands.add(s);
        for (let b = a + 1; b < ws.length; b++) { s += sp + ws[b]; if (s > fullW) break; cands.add(s); }
      }
      // entre as larguras em que cada linha é >= à de baixo, fica a de menor diferença
      // entre a primeira e a última linha (primeira um pouco maior, sem distância grande)
      let best = null, bestScore = Infinity;
      [...cands].filter(w => w <= fullW).sort((x, y) => x - y).forEach(W => {
        const g = greedy(ws, sp, W);
        if (g.length !== lines) return;
        for (let i = 1; i < g.length; i++) if (g[i] > g[i - 1] + 0.5) return;
        const score = g[0] - g[g.length - 1];
        if (score < bestScore - 0.5) { bestScore = score; best = W; }
      });
      if (!best) return;
      el.style.maxWidth = Math.ceil(best) + 2 + 'px';
      const align = getComputedStyle(el).textAlign;
      if (align === 'center') { el.style.marginLeft = 'auto'; el.style.marginRight = 'auto'; }
      else if (align === 'right' || align === 'end') el.style.marginLeft = 'auto';
    });
  };
  window.__fitText = fit;
  const run = () => requestAnimationFrame(fit);
  // roda de novo quando as fontes da web terminam de carregar (a medida muda com a fonte)
  (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(run);
  if (document.fonts) document.fonts.addEventListener('loadingdone', run);
  window.addEventListener('load', () => { run(); setTimeout(run, 700); });
  let t;
  window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(run, 150); });
})();

/* ---------- Selo giratório "Inscrições abertas" ----------
   Some quando a ficha está na tela; o × esconde até a próxima página ou recarga. */
(() => {
  const header = document.querySelector('.topbar');
  // recuo dos links internos (#inscricao) igual à altura real do cabeçalho
  if (header && 'ResizeObserver' in window) {
    new ResizeObserver(() => document.documentElement.style.setProperty('--sticky-h', header.offsetHeight + 'px')).observe(header);
  }
  const seal = document.getElementById('seal');
  if (!seal) return;
  // fechado vale só para esta visita: ao recarregar ou trocar de página, o selo volta
  let closed = false;
  seal.querySelector('.seal__close').addEventListener('click', () => {
    closed = true;
    seal.classList.add('is-out');
    setTimeout(() => seal.classList.add('is-gone'), 450);
  });
  // a animação de entrada roda uma vez; depois disso o selo só entra e sai pela transição
  seal.addEventListener('animationend', (e) => { if (e.target === seal) seal.style.animation = 'none'; });
  // some sobre a ficha; no celular, some também enquanto o botão principal do topo está na tela
  // (o selo ficaria por cima dele, e os dois levam ao mesmo lugar)
  const form = document.getElementById('inscricao');
  const heroBtn = document.querySelector('.hero__cta .btn');
  const phone = matchMedia('(max-width: 600px)');
  const seen = new Map();
  const update = () => {
    if (closed) return;
    const hide = seen.get(form) || (phone.matches && seen.get(heroBtn));
    seal.classList.toggle('is-out', !!hide);
  };
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach(e => seen.set(e.target, e.isIntersecting));
      update();
    }, { threshold: 0.15 });
    [form, heroBtn].filter(Boolean).forEach(el => io.observe(el));
    phone.addEventListener('change', update);
  }
})();

/* ---------- Animação de entrada ---------- */
(() => {
  const items = document.querySelectorAll('.reveal');
  if (!('IntersectionObserver' in window)) { items.forEach(el => el.classList.add('is-visible')); return; }
  const io = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('is-visible'); io.unobserve(e.target); }
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  items.forEach(el => io.observe(el));
})();

/* ---------- Faixa rolando: pausar ---------- */
(() => {
  const m = document.querySelector('.marquee');
  const b = m && m.querySelector('.marquee__toggle');
  if (!b) return;
  b.addEventListener('click', () => {
    const paused = m.classList.toggle('is-paused');
    b.setAttribute('aria-pressed', String(paused));
    b.textContent = paused ? 'Retomar animação' : 'Pausar animação';
  });
})();

/* ---------- Formulário em etapas ---------- */
(() => {
  const form = document.getElementById('form');
  if (!form) return;

  const TOTAL = 4;
  const DRAFT_KEY = 'labroteiros-rascunho';
  const panels = [...form.querySelectorAll('.step-panel')];
  const bar = form.querySelector('.progress__bar');
  const label = document.getElementById('step-label');
  const prev = document.getElementById('prev');
  const next = document.getElementById('next');
  const submit = document.getElementById('submit');
  const nav = document.getElementById('form-nav');
  const status = document.getElementById('form-status');
  const inelig = document.getElementById('ineligible');
  const sensWrap = document.getElementById('sensitive-wrap');
  const done = document.getElementById('done');
  let step = 1;

  /* --- utilidades --- */
  const fieldOf = (el) => el.closest('.field');
  const setError = (field, msg) => {
    if (!field) return;
    const err = field.querySelector('.field__err');
    field.classList.toggle('is-invalid', !!msg);
    field.classList.toggle('is-valid', !msg);
    if (err) err.textContent = msg || '';
    field.querySelectorAll('input, select').forEach(i => {
      if (msg) i.setAttribute('aria-invalid', 'true'); else i.removeAttribute('aria-invalid');
    });
  };
  const radioVal = (name) => (form.querySelector(`input[name="${name}"]:checked`) || {}).value || '';
  const checkedVals = (name) => [...form.querySelectorAll(`input[name="${name}"]:checked`)].map(i => i.value);

  const parseDate = (s) => {
    const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s);
    if (!m) return null;
    const d = new Date(+m[3], +m[2] - 1, +m[1]);
    if (d.getFullYear() !== +m[3] || d.getMonth() !== +m[2] - 1 || d.getDate() !== +m[1]) return null;
    return d;
  };
  const ageOn = (birth, ref = new Date()) => {
    let a = ref.getFullYear() - birth.getFullYear();
    const mo = ref.getMonth() - birth.getMonth();
    if (mo < 0 || (mo === 0 && ref.getDate() < birth.getDate())) a--;
    return a;
  };

  /* --- máscaras --- */
  const nasc = form.nascimento;
  nasc.addEventListener('input', () => {
    const d = nasc.value.replace(/\D/g, '').slice(0, 8);
    nasc.value = d.length > 4 ? `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}` : d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d;
  });
  const wpp = form.whatsapp;
  wpp.addEventListener('input', () => {
    const d = wpp.value.replace(/\D/g, '').slice(0, 11);
    if (d.length <= 2) wpp.value = d ? `(${d}` : '';
    else if (d.length <= 6) wpp.value = `(${d.slice(0, 2)}) ${d.slice(2)}`;
    else if (d.length <= 10) wpp.value = `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
    else wpp.value = `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  });

  /* --- validação por campo --- */
  const validators = {
    nome: (v) => v.trim().split(/\s+/).length < 2 ? 'Escreva seu nome completo (nome e sobrenome).' : '',
    nascimento: (v) => {
      if (!v) return 'Informe sua data de nascimento.';
      const d = parseDate(v);
      if (!d) return 'Use o formato dia/mês/ano, por exemplo 23/04/1995.';
      const a = ageOn(d);
      if (a > 110 || d > new Date()) return 'Confira o ano de nascimento.';
      if (a < 18) return 'O lab é para pessoas com 18 anos ou mais.';
      return '';
    },
    email: (v) => !v ? 'Informe seu e-mail.' : !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? 'Confira o e-mail. Exemplo: nome@gmail.com' : '',
    whatsapp: (v) => { const n = v.replace(/\D/g, ''); return n.length < 10 ? 'Informe o número com DDD. Exemplo: (47) 99999-9999' : ''; },
    bairro: (v) => !v.trim() ? 'Informe o bairro onde você mora.' : '',
    motivacao: (v) => {
      const n = v.trim().length;
      if (!n) return 'Conte por que você quer participar do lab.';
      if (n < 40) return 'Escreva um pouco mais, pelo menos duas ou três frases.';
      return '';
    },
  };
  const STEP2 = ['nome', 'nascimento', 'email', 'whatsapp', 'bairro'];

  // contador de caracteres da carta de interesse
  const mot = form.motivacao;
  const motCount = document.getElementById('c-motivacao');
  const updateCount = () => { motCount.textContent = `${mot.value.length} de ${mot.maxLength} caracteres`; };
  mot.addEventListener('input', updateCount);

  // perguntas opcionais de escolha única: tocar de novo na etiqueta marcada desmarca
  form.querySelectorAll('.tags--one input[type="radio"]').forEach(input => {
    let was = false;
    input.closest('label').addEventListener('pointerdown', () => { was = input.checked; });
    input.addEventListener('click', () => { if (was) { input.checked = false; was = false; } });
  });
  const validateInput = (input) => {
    const fn = validators[input.name];
    if (!fn) return true;
    const msg = fn(input.value);
    setError(fieldOf(input), msg);
    return !msg;
  };
  // valida ao sair do campo; depois de um erro, revalida enquanto digita
  Object.keys(validators).forEach(name => {
    const input = form[name];
    input.addEventListener('blur', () => { if (input.value) validateInput(input); });
    input.addEventListener('input', () => { if (fieldOf(input).classList.contains('is-invalid')) validateInput(input); });
  });

  // limpa o erro de perguntas de escolha e caixas de consentimento assim que a pessoa responde
  form.addEventListener('change', (ev) => {
    const t = ev.target;
    if ((t.type === 'radio' || t.type === 'checkbox') && fieldOf(t) && fieldOf(t).classList.contains('is-invalid')) setError(fieldOf(t), '');
  });

  const validateStep = (n) => {
    let ok = true;
    let firstBad = null;
    if (n === 1) {
      [['mora_rsl', 'Responda se você mora em Rio do Sul.'], ['maior_18', 'Responda se você tem 18 anos ou mais.'], ['disponibilidade', 'Responda sobre a sua disponibilidade.']].forEach(([name, msg]) => {
        const input = form.querySelector(`input[name="${name}"]`);
        const bad = !radioVal(name);
        setError(fieldOf(input), bad ? msg : '');
        if (bad) { ok = false; firstBad = firstBad || input; }
      });
    }
    if (n === 2) {
      STEP2.forEach(name => {
        if (!validateInput(form[name])) { ok = false; firstBad = firstBad || form[name]; }
      });
    }
    if (n === 4) {
      if (!validateInput(form.motivacao)) { ok = false; firstBad = firstBad || form.motivacao; }
      const c = form.consentimento;
      setError(fieldOf(c), c.checked ? '' : 'Para enviar, é preciso autorizar o uso dos dados.');
      if (!c.checked) { ok = false; firstBad = firstBad || c; }
      if (hasSensitive()) {
        const s = form.consentimento_sensivel;
        setError(fieldOf(s), s.checked ? '' : 'Marque esta autorização ou desmarque as opções de reserva e acessibilidade na etapa anterior.');
        if (!s.checked) { ok = false; firstBad = firstBad || s; }
      }
    }
    if (firstBad) firstBad.focus();
    return ok;
  };

  const hasSensitive = () => [...form.querySelectorAll('[data-sensitive]')].some(i => (i.type === 'checkbox' ? i.checked : i.value.trim() !== ''));

  /* --- navegação --- */
  const show = (n, focus = true) => {
    step = n;
    panels.forEach(p => { p.hidden = +p.dataset.step !== n; });
    inelig.hidden = true;
    nav.hidden = false;
    bar.style.width = `${(n / TOTAL) * 100}%`;
    label.textContent = `Etapa ${n} de ${TOTAL}`;
    prev.hidden = n === 1;
    next.hidden = n === TOTAL;
    submit.hidden = n !== TOTAL;
    if (n === TOTAL) { buildReview(); sensWrap.hidden = !hasSensitive(); }
    status.textContent = '';
    status.classList.remove('is-error');
    if (window.__fitText) requestAnimationFrame(window.__fitText);
    if (focus) {
      const legend = panels[n - 1].querySelector('legend');
      legend.setAttribute('tabindex', '-1');
      legend.focus({ preventScroll: true });
      form.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    }
  };

  next.addEventListener('click', () => {
    if (!validateStep(step)) return;
    if (step === 1 && ['mora_rsl', 'maior_18', 'disponibilidade'].some(n => radioVal(n) === 'nao')) {
      panels.forEach(p => { p.hidden = true; });
      nav.hidden = true;
      inelig.hidden = false;
      inelig.focus();
      if (window.__fitText) requestAnimationFrame(window.__fitText);
      return;
    }
    saveDraft();
    show(step + 1);
  });
  prev.addEventListener('click', () => show(step - 1));
  document.getElementById('back-eligibility').addEventListener('click', () => show(1));

  /* --- revisão --- */
  const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const buildReview = () => {
    const rows = [
      ['Nome', form.nome.value],
      ['Nome social', form.nome_social.value],
      ['Nascimento', form.nascimento.value],
      ['E-mail', form.email.value],
      ['WhatsApp', form.whatsapp.value],
      ['Bairro', form.bairro.value],
      ['Reserva de vagas', checkedVals('reserva').join(', ')],
      ['Acessibilidade', [...checkedVals('acessibilidade'), form.acess_outro.value.trim()].filter(Boolean).join(', ')],
    ].filter(([, v]) => v);
    document.getElementById('review').innerHTML =
      `<h4>Confira seus dados</h4><dl>${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;
  };

  /* --- rascunho no aparelho --- */
  const collect = () => ({
    mora_rsl: radioVal('mora_rsl'),
    maior_18: radioVal('maior_18'),
    disponibilidade: radioVal('disponibilidade'),
    nome: form.nome.value.trim(),
    nome_social: form.nome_social.value.trim(),
    nascimento: form.nascimento.value,
    email: form.email.value.trim(),
    whatsapp: form.whatsapp.value,
    bairro: form.bairro.value.trim(),
    reserva: checkedVals('reserva').join('; '),
    acessibilidade: [...checkedVals('acessibilidade'), form.acess_outro.value.trim()].filter(Boolean).join('; '),
    motivacao: form.motivacao.value.trim(),
    experiencia: form.experiencia.value,
    origem: form.origem.value,
    consentimento: form.consentimento.checked ? 'sim' : 'não',
    consentimento_sensivel: hasSensitive() ? (form.consentimento_sensivel.checked ? 'sim' : 'não') : 'não se aplica',
    utm: new URLSearchParams(location.search).get('utm_source') || '',
    site: form.site.value,
  });
  const saveDraft = () => {
    try {
      const d = collect();
      delete d.consentimento; delete d.consentimento_sensivel; delete d.site;
      localStorage.setItem(DRAFT_KEY, JSON.stringify(d));
    } catch (_) { /* armazenamento indisponível */ }
  };
  const loadDraft = () => {
    try {
      const d = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null');
      if (!d) return;
      ['nome', 'nome_social', 'nascimento', 'email', 'whatsapp', 'bairro', 'motivacao', 'experiencia', 'origem'].forEach(k => { if (d[k]) form[k].value = d[k]; });
      updateCount();
      ['mora_rsl', 'maior_18', 'disponibilidade'].forEach(k => {
        const r = form.querySelector(`input[name="${k}"][value="${d[k]}"]`); if (r) r.checked = true;
      });
      (d.reserva || '').split('; ').forEach(v => { const c = form.querySelector(`input[name="reserva"][value="${v}"]`); if (c) c.checked = true; });
      const ac = (d.acessibilidade || '').split('; ').filter(Boolean);
      const known = [...form.querySelectorAll('input[name="acessibilidade"]')].map(i => i.value);
      ac.forEach(v => { const c = form.querySelector(`input[name="acessibilidade"][value="${v}"]`); if (c) c.checked = true; });
      form.acess_outro.value = ac.filter(v => !known.includes(v)).join('; ');
    } catch (_) { /* rascunho inválido */ }
  };
  form.addEventListener('change', saveDraft);
  loadDraft();

  /* --- envio --- */
  const fmtNow = (d) => d.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'medium' });

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    if (step !== TOTAL) { next.click(); return; }
    if (!validateStep(TOTAL)) return;

    const data = collect();
    submit.disabled = true;
    submit.textContent = 'Enviando…';
    status.classList.remove('is-error');
    status.textContent = 'Enviando sua inscrição…';

    try {
      let res;
      if (!ENDPOINT) {
        // fora do computador de quem edita, sem planilha ligada, nunca confirma uma inscrição que não foi gravada
        if (!['localhost', '127.0.0.1'].includes(location.hostname)) throw new Error('Planilha não configurada');
        // MODO DE TESTE: nada é enviado
        await new Promise(r => setTimeout(r, 600));
        res = { ok: true, protocolo: 'TESTE-000', dataHora: fmtNow(new Date()) };
        console.warn('[Lab Roteiros] Formulário em modo de teste. Configure ENDPOINT em js/main.js.', data);
      } else {
        const r = await fetch(ENDPOINT, {
          method: 'POST',
          // text/plain evita a verificação prévia de CORS no Apps Script
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify(data),
        });
        res = await r.json();
      }
      if (!res.ok) throw new Error(res.erro || 'Falha no envio');

      try { localStorage.removeItem(DRAFT_KEY); } catch (_) {}
      form.hidden = true;
      document.getElementById('done-proto').textContent = res.protocolo;
      document.getElementById('done-time').textContent = `Recebida em ${res.dataHora}.`;
      done.hidden = false;
      done.focus();
      if (window.__fitText) requestAnimationFrame(window.__fitText);
      done.scrollIntoView({ block: 'start' });
    } catch (err) {
      status.classList.add('is-error');
      status.textContent = 'Não conseguimos enviar agora. Confira sua conexão e tente de novo. Se continuar, use o contato abaixo e fazemos a inscrição com você.';
      submit.disabled = false;
      submit.textContent = 'Enviar inscrição';
    }
  });

  show(1, false);
})();
