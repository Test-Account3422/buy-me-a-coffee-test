// Fixed approximate demo rates: 1 unit of currency = this many USD.
// Not live rates — just enough to demo currency conversion.
const CURRENCIES = {
  USD: { symbol: '$', decimals: 2, rateToUsd: 1 },
  EUR: { symbol: '€', decimals: 2, rateToUsd: 1.08 },
  GBP: { symbol: '£', decimals: 2, rateToUsd: 1.27 },
  CAD: { symbol: 'CA$', decimals: 2, rateToUsd: 0.73 },
  AUD: { symbol: 'A$', decimals: 2, rateToUsd: 0.66 },
  JPY: { symbol: '¥', decimals: 0, rateToUsd: 0.0064 },
  AED: { symbol: 'AED', decimals: 2, rateToUsd: 0.2723 },
  BHD: { symbol: 'BHD', decimals: 3, rateToUsd: 2.6596 }
};

const PRESET_USD_AMOUNTS = [3, 5, 10];

// Real IRL donations — hardcoded so they survive resets and redeploys.
// ts values are small sequential integers just to fix their relative order;
// real donations (ts = Date.now()) always sort after them as "recent".
const SEED_SUPPORTERS = [
  { name: '', message: '', nativeAmount: 3, nativeCurrency: 'USD', usdAmount: 3, ts: 1 },
  { name: 'Ahmed', message: '', nativeAmount: 36.72, nativeCurrency: 'AED', usdAmount: 10.00, ts: 2 },
  { name: '', message: '', nativeAmount: 1000, nativeCurrency: 'AED', usdAmount: 272.30, ts: 3 },
  { name: 'Amanda', message: '', nativeAmount: 10000, nativeCurrency: 'USD', usdAmount: 10000, ts: 4 },
  { name: '', message: '', nativeAmount: 200, nativeCurrency: 'AED', usdAmount: 54.46, ts: 5 }
];

const amountGrid = document.getElementById('amountGrid');
const customAmountInput = document.getElementById('customAmount');
const currencySymbolEl = document.getElementById('currencySymbol');
const currencySelect = document.getElementById('currencySelect');
const usdEquivalentEl = document.getElementById('usdEquivalent');
const nameInput = document.getElementById('name');
const messageInput = document.getElementById('message');
const amountWarning = document.getElementById('amountWarning');
const modeBanner = document.getElementById('modeBanner');
const disclaimerText = document.getElementById('disclaimerText');

const modalOverlay = document.getElementById('modalOverlay');
const stateProcessing = document.getElementById('stateProcessing');
const stateSuccess = document.getElementById('stateSuccess');
const stateError = document.getElementById('stateError');
const successText = document.getElementById('successText');
const receiptNativeRow = document.getElementById('receiptNativeRow');
const receiptNative = document.getElementById('receiptNative');
const receiptAmount = document.getElementById('receiptAmount');
const receiptId = document.getElementById('receiptId');
const closeModalBtn = document.getElementById('closeModalBtn');
const errorText = document.getElementById('errorText');
const closeErrorBtn = document.getElementById('closeErrorBtn');

const supporterCountEl = document.getElementById('supporterCount');
const totalRaisedEl = document.getElementById('totalRaised');
const supportersListEl = document.getElementById('supportersList');

let selectedAmount = PRESET_USD_AMOUNTS[0];
let currentCurrency = 'USD';
let siteMode = 'sandbox';

async function fetchSupporters() {
  try {
    const res = await fetch('/api/supporters');
    if (!res.ok) throw new Error('bad response');
    const data = await res.json();
    return [...SEED_SUPPORTERS, ...(data.supporters || [])];
  } catch {
    return [...SEED_SUPPORTERS];
  }
}

async function postSupporter(entry) {
  try {
    await fetch('/api/supporters', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(entry)
    });
  } catch (err) {
    console.error('Failed to save supporter', err);
  }
}

function formatMoney(amount, currency) {
  const meta = CURRENCIES[currency] || CURRENCIES.USD;
  return meta.symbol + amount.toFixed(meta.decimals);
}

function toUsd(amount, currency) {
  return amount * (CURRENCIES[currency] || CURRENCIES.USD).rateToUsd;
}

function fromUsd(usdAmount, currency) {
  return usdAmount / (CURRENCIES[currency] || CURRENCIES.USD).rateToUsd;
}

function renderStats(list) {
  const total = list.reduce((sum, s) => sum + (s.usdAmount ?? 0), 0);
  supporterCountEl.textContent = list.length;
  totalRaisedEl.textContent = formatMoney(total, 'USD');
}

function renderSupportersList(list) {
  supportersListEl.innerHTML = '';
  list.slice().reverse().slice(0, 20).forEach((s) => {
    const li = document.createElement('li');

    const row = document.createElement('div');
    row.className = 'supporter-row';

    const nameSpan = document.createElement('span');
    nameSpan.className = 'supporter-name';
    nameSpan.textContent = s.name || 'Anonymous';

    const amountSpan = document.createElement('span');
    amountSpan.className = 'supporter-amount';
    amountSpan.textContent = formatMoney(s.nativeAmount ?? 0, s.nativeCurrency || 'USD');

    row.appendChild(nameSpan);
    row.appendChild(amountSpan);
    li.appendChild(row);

    if (s.message) {
      const msg = document.createElement('div');
      msg.className = 'supporter-message';
      msg.textContent = s.message;
      li.appendChild(msg);
    }

    supportersListEl.appendChild(li);
  });
}

async function refreshSupporters() {
  const list = await fetchSupporters();
  renderStats(list);

  if (list.length === 0) {
    supportersListEl.innerHTML = '<li class="empty-state">No supporters yet — be the first!</li>';
    return;
  }

  renderSupportersList(list);
}

function refreshAmountButtonLabels() {
  const decimals = CURRENCIES[currentCurrency].decimals;

  document.querySelectorAll('.amount-btn').forEach((btn, i) => {
    const displayAmount = fromUsd(PRESET_USD_AMOUNTS[i], currentCurrency);
    btn.dataset.amount = displayAmount.toFixed(decimals);
    btn.textContent = `${btn.dataset.cups} ${formatMoney(displayAmount, currentCurrency)}`;
  });
  currencySymbolEl.textContent = CURRENCIES[currentCurrency].symbol;

  const selectedBtn = document.querySelector('.amount-btn.selected');
  if (selectedBtn) {
    selectedAmount = parseFloat(selectedBtn.dataset.amount);
  }

  updateUsdEquivalent();
}

function updateUsdEquivalent() {
  const amount = getEffectiveAmount();
  const usd = toUsd(amount, currentCurrency);
  usdEquivalentEl.textContent = `≈ ${formatMoney(usd, 'USD')} USD`;
}

function setSelectedAmount(amount, sourceBtn) {
  selectedAmount = amount;
  document.querySelectorAll('.amount-btn').forEach((btn) => btn.classList.remove('selected'));
  if (sourceBtn) {
    sourceBtn.classList.add('selected');
    customAmountInput.value = '';
  }
  updateUsdEquivalent();
}

function getEffectiveAmount() {
  const custom = parseFloat(customAmountInput.value);
  if (!isNaN(custom) && custom > 0) return custom;
  return selectedAmount;
}

amountGrid.addEventListener('click', (e) => {
  const btn = e.target.closest('.amount-btn');
  if (!btn) return;
  setSelectedAmount(parseFloat(btn.dataset.amount), btn);
});

customAmountInput.addEventListener('input', () => {
  if (customAmountInput.value) {
    document.querySelectorAll('.amount-btn').forEach((btn) => btn.classList.remove('selected'));
  }
  updateUsdEquivalent();
});

currencySelect.addEventListener('change', () => {
  currentCurrency = currencySelect.value;
  refreshAmountButtonLabels();
});

function openModal(state) {
  modalOverlay.classList.add('visible');
  stateProcessing.classList.toggle('hidden', state !== 'processing');
  stateSuccess.classList.toggle('hidden', state !== 'success');
  stateError.classList.toggle('hidden', state !== 'error');
}

function closeModal() {
  modalOverlay.classList.remove('visible');
}

closeModalBtn.addEventListener('click', closeModal);
closeErrorBtn.addEventListener('click', closeModal);
modalOverlay.addEventListener('click', (e) => {
  if (e.target === modalOverlay) closeModal();
});

// --- PayPal checkout ---
// Mode (sandbox vs live) and the matching PayPal client-id come from /api/mode,
// which is shared server-side so an admin's toggle applies to every visitor.
// The order itself always uses USD; the currency picker only converts the
// displayed amount.

function applyModeUi(mode) {
  siteMode = mode;
  const isLive = mode === 'live';

  modeBanner.textContent = isLive ? '🔴 LIVE MODE — real payments' : '🧪 Test mode — no real money moves';
  modeBanner.classList.toggle('live', isLive);

  disclaimerText.innerHTML = isLive
    ? '🔴 Live mode: this charges a real card or PayPal balance. Real money moves.'
    : '🧪 Sandbox test mode: this is PayPal\'s real checkout flow using PayPal\'s public test environment. Use a <a href="https://developer.paypal.com/tools/sandbox/card-testing/" target="_blank" rel="noopener">PayPal sandbox test card</a> — no real money moves.';

  const adminCurrentMode = document.getElementById('adminCurrentMode');
  if (adminCurrentMode) adminCurrentMode.textContent = mode;
}

function loadPaypalSdkAndRender(clientId) {
  const script = document.createElement('script');
  script.src = `https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(clientId)}&currency=USD&intent=capture`;
  script.onload = renderPaypalButtons;
  script.onerror = () => {
    errorText.textContent = 'Could not load PayPal SDK.';
  };
  document.body.appendChild(script);
}

function renderPaypalButtons() {
  if (!window.paypal) return;

  paypal.Buttons({
    style: { layout: 'vertical', color: 'gold', label: 'donate', height: 45 },

    createOrder: function (data, actions) {
      const nativeAmount = getEffectiveAmount();
      const usdAmount = toUsd(nativeAmount, currentCurrency);

      if (!usdAmount || usdAmount < 1) {
        amountWarning.classList.remove('hidden');
        return Promise.reject(new Error('invalid amount'));
      }
      amountWarning.classList.add('hidden');

      return actions.order.create({
        purchase_units: [{
          description: (messageInput.value.trim() || 'Coffee donation').slice(0, 127),
          amount: {
            value: usdAmount.toFixed(2),
            currency_code: 'USD'
          }
        }]
      });
    },

    onApprove: function (data, actions) {
      openModal('processing');
      const nativeAmount = getEffectiveAmount();
      const nativeCurrency = currentCurrency;

      return actions.order.capture().then(async function (details) {
        const capturedValue = details.purchase_units?.[0]?.payments?.captures?.[0]?.amount?.value;
        const usdAmount = capturedValue !== undefined ? parseFloat(capturedValue) : toUsd(nativeAmount, nativeCurrency);

        await postSupporter({
          name: nameInput.value.trim(),
          message: messageInput.value.trim(),
          nativeAmount,
          nativeCurrency,
          usdAmount,
          orderId: details.id
        });
        refreshSupporters();

        successText.textContent = `Your ${formatMoney(usdAmount, 'USD')} coffee is on its way.`;

        if (nativeCurrency === 'USD') {
          receiptNativeRow.classList.add('hidden');
        } else {
          receiptNativeRow.classList.remove('hidden');
          receiptNative.textContent = formatMoney(nativeAmount, nativeCurrency);
        }
        receiptAmount.textContent = formatMoney(usdAmount, 'USD');
        receiptId.textContent = details.id;
        openModal('success');
      });
    },

    onCancel: function () {
      closeModal();
    },

    onError: function (err) {
      console.error(err);
      errorText.textContent = siteMode === 'live'
        ? 'The checkout could not be completed. Please try again.'
        : 'The sandbox checkout could not be completed. Please try again.';
      openModal('error');
    }
  }).render('#paypal-button-container');
}

async function initMode() {
  try {
    const res = await fetch('/api/mode');
    if (!res.ok) throw new Error('bad response');
    const data = await res.json();
    applyModeUi(data.mode);
    loadPaypalSdkAndRender(data.clientId || 'sb');
  } catch {
    applyModeUi('sandbox');
    loadPaypalSdkAndRender('sb');
  }
}

// --- Admin panel ---
const adminToggle = document.getElementById('adminToggle');
const adminPanel = document.getElementById('adminPanel');
const adminPasswordInput = document.getElementById('adminPassword');
const adminResetBtn = document.getElementById('adminResetBtn');
const adminError = document.getElementById('adminError');
const setSandboxBtn = document.getElementById('setSandboxBtn');
const setLiveBtn = document.getElementById('setLiveBtn');

adminToggle.addEventListener('click', () => {
  adminPanel.classList.toggle('hidden');
});

async function setMode(mode) {
  adminError.classList.add('hidden');
  try {
    const res = await fetch('/api/mode', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: adminPasswordInput.value, mode })
    });
    if (!res.ok) {
      adminError.classList.remove('hidden');
      return;
    }
    const data = await res.json();
    applyModeUi(data.mode);
    location.reload();
  } catch {
    adminError.classList.remove('hidden');
  }
}

setSandboxBtn.addEventListener('click', () => setMode('sandbox'));
setLiveBtn.addEventListener('click', () => setMode('live'));

adminResetBtn.addEventListener('click', async () => {
  adminError.classList.add('hidden');
  try {
    const res = await fetch('/api/reset', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: adminPasswordInput.value })
    });
    if (!res.ok) {
      adminError.classList.remove('hidden');
      return;
    }
    refreshSupporters();
    adminPasswordInput.value = '';
    adminPanel.classList.add('hidden');
  } catch {
    adminError.classList.remove('hidden');
  }
});

// init
document.querySelector('.amount-btn[data-amount="3"]').classList.add('selected');
refreshAmountButtonLabels();
refreshSupporters();
initMode();
