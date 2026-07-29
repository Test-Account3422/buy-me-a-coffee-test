const STORAGE_KEY = 'bmc_test_supporters';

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

// Real IRL donations — hardcoded so they survive the admin "reset" button
// (which only clears localStorage) and any Vercel redeploy. ts values are
// small sequential integers just to fix their relative order; any real
// future donation (ts = Date.now()) will still sort after them as "recent".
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

function loadStoredSupporters() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function loadSupporters() {
  return [...SEED_SUPPORTERS, ...loadStoredSupporters()];
}

function addSupporter(entry) {
  const stored = loadStoredSupporters();
  stored.push(entry);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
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
  const total = list.reduce((sum, s) => sum + (s.usdAmount ?? s.amount ?? 0), 0);
  supporterCountEl.textContent = list.length;
  totalRaisedEl.textContent = formatMoney(total, 'USD');
}

function renderSupporters() {
  const list = loadSupporters();
  renderStats(list);

  if (list.length === 0) {
    supportersListEl.innerHTML = '<li class="empty-state">No supporters yet — be the first!</li>';
    return;
  }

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
    amountSpan.textContent = formatMoney(s.nativeAmount ?? s.amount ?? 0, s.nativeCurrency || s.currency || 'USD');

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

// --- PayPal sandbox checkout ---
// client-id=sb is PayPal's public test client ID, so this runs against PayPal's
// real sandbox environment without needing an account yet. The SDK/order always
// uses USD; the currency picker only converts the displayed amount.

if (window.paypal) {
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

      return actions.order.capture().then(function (details) {
        const capturedValue = details.purchase_units?.[0]?.payments?.captures?.[0]?.amount?.value;
        const usdAmount = capturedValue !== undefined ? parseFloat(capturedValue) : toUsd(nativeAmount, nativeCurrency);

        addSupporter({
          name: nameInput.value.trim(),
          message: messageInput.value.trim(),
          nativeAmount,
          nativeCurrency,
          usdAmount,
          ts: Date.now()
        });
        renderSupporters();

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
      errorText.textContent = 'The sandbox checkout could not be completed. Please try again.';
      openModal('error');
    }
  }).render('#paypal-button-container');
}

// --- Admin: reset demo data (client-side only, not real security) ---
const ADMIN_PASSWORD = 'P732';
const adminToggle = document.getElementById('adminToggle');
const adminPanel = document.getElementById('adminPanel');
const adminPasswordInput = document.getElementById('adminPassword');
const adminResetBtn = document.getElementById('adminResetBtn');
const adminError = document.getElementById('adminError');

adminToggle.addEventListener('click', () => {
  adminPanel.classList.toggle('hidden');
});

adminResetBtn.addEventListener('click', () => {
  if (adminPasswordInput.value === ADMIN_PASSWORD) {
    localStorage.removeItem(STORAGE_KEY);
    renderSupporters();
    adminError.classList.add('hidden');
    adminPasswordInput.value = '';
    adminPanel.classList.add('hidden');
  } else {
    adminError.classList.remove('hidden');
  }
});

// init
document.querySelector('.amount-btn[data-amount="3"]').classList.add('selected');
refreshAmountButtonLabels();
renderSupporters();
