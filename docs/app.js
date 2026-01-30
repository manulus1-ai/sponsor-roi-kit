/* Sponsor ROI Kit - no frameworks, no generators */

const $ = (id) => document.getElementById(id);

const DEFAULTS = {
  channel: 'podcast',
  price: 1500,
  audience: 12000,
  ctr: 0.7,
  conv: 4,
  value: 120,
  grossMargin: 70,
  lift: 1.0,
  repeat: 0
};

function clamp(n, min, max) {
  return Math.min(max, Math.max(min, n));
}

function fmtNum(n) {
  return new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 }).format(n);
}

function fmtMoney(n) {
  return new Intl.NumberFormat(undefined, { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n);
}

function fmtPct(n) {
  return new Intl.NumberFormat(undefined, { style: 'percent', maximumFractionDigits: 0 }).format(n);
}

function readStateFromForm() {
  const channel = $('channel').value;
  const price = Number($('price').value);
  const audience = Number($('audience').value);
  const ctr = Number($('ctr').value);
  const conv = Number($('conv').value);
  const value = Number($('value').value);
  const grossMargin = Number($('grossMargin').value);
  const lift = Number($('lift').value);
  const repeat = Number($('repeat').value);

  return {
    channel,
    price: Math.max(0, price || 0),
    audience: Math.max(0, audience || 0),
    ctr: Math.max(0, ctr || 0),
    conv: Math.max(0, conv || 0),
    value: Math.max(0, value || 0),
    grossMargin: clamp(grossMargin || 0, 0, 100),
    lift: Math.max(0, lift || 0),
    repeat: Math.max(0, Math.round(repeat || 0))
  };
}

function writeStateToForm(s) {
  $('channel').value = s.channel ?? DEFAULTS.channel;
  $('price').value = s.price ?? DEFAULTS.price;
  $('audience').value = s.audience ?? DEFAULTS.audience;
  $('ctr').value = s.ctr ?? DEFAULTS.ctr;
  $('conv').value = s.conv ?? DEFAULTS.conv;
  $('value').value = s.value ?? DEFAULTS.value;
  $('grossMargin').value = s.grossMargin ?? DEFAULTS.grossMargin;
  $('lift').value = s.lift ?? DEFAULTS.lift;
  $('repeat').value = s.repeat ?? DEFAULTS.repeat;
}

function compute(state) {
  const ctr = state.ctr / 100;
  const conv = state.conv / 100;

  const clicks = state.audience * ctr;
  const conversions = clicks * conv * state.lift;

  // revenue includes repeat purchases within window
  const totalPurchasesPerCustomer = 1 + state.repeat;
  const revenue = conversions * state.value * totalPurchasesPerCustomer;

  const grossProfit = revenue * (state.grossMargin / 100) - state.price;
  const roi = state.price > 0 ? (revenue - state.price) / state.price : 0;

  const profitPerConversionGross = state.value * totalPurchasesPerCustomer * (state.grossMargin / 100);
  const paybackConversions = profitPerConversionGross > 0 ? state.price / profitPerConversionGross : Infinity;

  const cpm = state.audience > 0 ? state.price / (state.audience / 1000) : Infinity;
  const cpa = conversions > 0 ? state.price / conversions : Infinity;

  const breakEvenConversions = profitPerConversionGross > 0 ? state.price / profitPerConversionGross : Infinity;
  const breakEvenCtr = (state.audience > 0 && conv > 0 && state.lift > 0)
    ? (breakEvenConversions / (state.audience * conv * state.lift))
    : Infinity;
  const breakEvenConv = (state.audience > 0 && ctr > 0 && state.lift > 0)
    ? (breakEvenConversions / (state.audience * ctr * state.lift))
    : Infinity;

  return {
    clicks,
    conversions,
    revenue,
    grossProfit,
    roi,
    paybackConversions,
    cpm,
    cpa,
    breakEvenConversions,
    breakEvenCtr,
    breakEvenConv
  };
}

function scenario(state, multCtr, multConv) {
  const s = { ...state, ctr: state.ctr * multCtr, conv: state.conv * multConv };
  const r = compute(s);
  return {
    name: `CTR ${Math.round(multCtr * 100)}% / Conv ${Math.round(multConv * 100)}%`,
    roi: r.roi,
    revenue: r.revenue,
    conversions: r.conversions
  };
}

function render(state) {
  const r = compute(state);

  $('kpiClicks').textContent = fmtNum(r.clicks);
  $('kpiConversions').textContent = fmtNum(r.conversions);
  $('kpiRevenue').textContent = fmtMoney(r.revenue);

  const profitEl = $('kpiProfit');
  profitEl.textContent = fmtMoney(r.grossProfit);
  profitEl.style.color = r.grossProfit >= 0 ? 'var(--good)' : 'var(--bad)';

  const roiEl = $('kpiRoi');
  roiEl.textContent = fmtPct(r.roi);
  roiEl.style.color = r.roi >= 0 ? 'var(--good)' : 'var(--bad)';

  $('kpiPayback').textContent = Number.isFinite(r.paybackConversions) ? `${fmtNum(Math.ceil(r.paybackConversions))}` : '—';

  $('kpiCpm').textContent = Number.isFinite(r.cpm) ? fmtMoney(r.cpm) : '—';
  $('kpiCpa').textContent = Number.isFinite(r.cpa) ? fmtMoney(r.cpa) : '—';

  $('breakEvenConv').textContent = Number.isFinite(r.breakEvenConversions) ? fmtNum(Math.ceil(r.breakEvenConversions)) : '—';
  $('breakEvenCtr').textContent = Number.isFinite(r.breakEvenCtr) ? fmtPct(r.breakEvenCtr) : '—';
  $('breakEvenLpConv').textContent = Number.isFinite(r.breakEvenConv) ? fmtPct(r.breakEvenConv) : '—';

  const channelLabel = ({podcast:'podcast episode', newsletter:'newsletter issue', youtube:'YouTube video'})[state.channel] || 'placement';

  const pitch = [
    `Projected results for this ${channelLabel}:`,
    `• Impressions: ${fmtNum(state.audience)}`,
    `• Expected clicks/responses: ${fmtNum(r.clicks)} (CTR ${state.ctr}%)`,
    `• Expected conversions: ${fmtNum(r.conversions)} (LP conv ${state.conv}%, lift ×${state.lift})`,
    `• Estimated revenue: ${fmtMoney(r.revenue)} (value $${state.value}${state.repeat ? `, +${state.repeat} repeat purchase(s)` : ''})`,
    `• ROI: ${fmtPct(r.roi)} on sponsor cost ${fmtMoney(state.price)}`,
    `• Payback: ~${Number.isFinite(r.paybackConversions) ? Math.ceil(r.paybackConversions) : 'N/A'} conversions at ${state.grossMargin}% gross margin`
  ].join('\n');

  $('pitch').textContent = pitch;

  // Sensitivity table
  const rows = [
    scenario(state, 0.5, 0.5),
    scenario(state, 0.5, 1.0),
    scenario(state, 1.0, 0.5),
    scenario(state, 1.0, 1.0),
    scenario(state, 1.5, 1.0),
    scenario(state, 1.0, 1.5),
    scenario(state, 1.5, 1.5)
  ];

  const body = $('sensRows');
  body.innerHTML = '';
  for (const row of rows) {
    const tr = document.createElement('tr');

    const tdName = document.createElement('td');
    tdName.textContent = row.name;

    const tdRoi = document.createElement('td');
    tdRoi.textContent = fmtPct(row.roi);
    tdRoi.style.color = row.roi >= 0 ? 'var(--good)' : 'var(--bad)';

    const tdRev = document.createElement('td');
    tdRev.textContent = fmtMoney(row.revenue);

    const tdConv = document.createElement('td');
    tdConv.textContent = fmtNum(row.conversions);

    tr.append(tdName, tdRoi, tdRev, tdConv);
    body.appendChild(tr);
  }
}

function encodeState(state) {
  const json = JSON.stringify(state);
  // Base64-url
  return btoa(unescape(encodeURIComponent(json)))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');
}

function decodeState(encoded) {
  const pad = encoded.length % 4 === 0 ? '' : '='.repeat(4 - (encoded.length % 4));
  const b64 = (encoded + pad).replaceAll('-', '+').replaceAll('_', '/');
  const json = decodeURIComponent(escape(atob(b64)));
  return JSON.parse(json);
}

function setStatus(msg) {
  $('status').textContent = msg || '';
}

async function copyToClipboard(text) {
  await navigator.clipboard.writeText(text);
}

function currentShareUrl() {
  const state = readStateFromForm();
  const encoded = encodeState(state);
  const url = new URL(window.location.href);
  url.hash = `s=${encoded}`;
  return url.toString();
}

function loadFromHash() {
  const h = (window.location.hash || '').replace(/^#/, '');
  const params = new URLSearchParams(h);
  const encoded = params.get('s');
  if (!encoded) return null;
  try {
    const state = decodeState(encoded);
    return state;
  } catch {
    return null;
  }
}

function wireUp() {
  $('form').addEventListener('submit', (e) => {
    e.preventDefault();
    const s = readStateFromForm();
    render(s);
    setStatus('Updated.');
  });

  for (const id of ['channel','price','audience','ctr','conv','value','grossMargin','lift','repeat']) {
    $(id).addEventListener('input', () => {
      render(readStateFromForm());
      setStatus('');
      // keep URL share state in sync (non-destructive: only update hash)
      const url = new URL(window.location.href);
      url.hash = `s=${encodeState(readStateFromForm())}`;
      history.replaceState(null, '', url);
    });
  }

  $('btnCopyLink').addEventListener('click', async () => {
    try {
      const url = currentShareUrl();
      await copyToClipboard(url);
      setStatus('Share link copied to clipboard.');
    } catch {
      setStatus('Could not copy. Your browser may block clipboard access.');
    }
  });

  $('btnCopyPitch').addEventListener('click', async () => {
    try {
      await copyToClipboard($('pitch').textContent);
      setStatus('Pitch blurb copied to clipboard.');
    } catch {
      setStatus('Could not copy pitch.');
    }
  });

  $('btnReset').addEventListener('click', () => {
    writeStateToForm(DEFAULTS);
    render(readStateFromForm());
    history.replaceState(null, '', window.location.pathname);
    setStatus('Reset to defaults.');
  });

  $('btnExport').addEventListener('click', () => {
    const state = readStateFromForm();
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'sponsor-roi-scenario.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setStatus('Exported scenario JSON.');
  });

  $('importFile').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const state = JSON.parse(text);
      writeStateToForm({ ...DEFAULTS, ...state });
      render(readStateFromForm());
      setStatus('Imported scenario JSON.');
    } catch {
      setStatus('Import failed: invalid JSON file.');
    } finally {
      e.target.value = '';
    }
  });
}

(function init() {
  const fromHash = loadFromHash();
  writeStateToForm({ ...DEFAULTS, ...(fromHash || {}) });
  render(readStateFromForm());

  // ensure hash exists for shareability without a click
  if (!fromHash) {
    const url = new URL(window.location.href);
    url.hash = `s=${encodeState(readStateFromForm())}`;
    history.replaceState(null, '', url);
  }

  wireUp();
})();
