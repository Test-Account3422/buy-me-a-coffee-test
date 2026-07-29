const STORAGE_KEY = 'bmc_test_supporters';

const CURRENCIES = {
  USD: { symbol: '$', decimals: 2 },
  EUR: { symbol: '€', decimals: 2 },
  GBP: { symbol: '£', decimals: 2 },
  CAD: { symbol: 'CA$', decimals: 2 },
  AUD: { symbol: 'A$', decimals: 2 },
  JPY: { symbol: '¥', decimals: 0 }
};

const amountGrid = document.getElementById('amountGrid');
const customAmountInput = document.getElementById('customAmount');
const currencySymbolEl = document.getElementById('currencySymbol');
const currencySelect = document.getElementById('currencySelect');
const nameInput = document.getElementById('name');
const messageInput = document.getElementById('message');
const amountWarning = document.getElementById('amountWarning');

const modalOverlay = document.getElementById('modalOverlay');
const stateProcessing = document.getElementById('stateProcessing');
const stateSuccess = document.getElementById('stateSuccess');
const stateError = document.getElementById('stateError');
const successText = document.getElementById('successText');
const receiptAmount = document.getElementById('receiptAmount');
const receiptId = document.getElementById('receiptId');
const closeModalBtn = document.getElementById('closeModalBtn');
const errorText = document.getElementById('errorText');
const closeErrorBtn = document.getElementById('closeErrorBtn');

const supporterCountEl = document.getElementById('supporterCount');
const totalRaisedEl = document.getElementById('totalRaised');
const statsCurrencyNote = document.getElementById('statsCurrencyNote');
const supportersListEl = document.getElementById('supportersList');

let selectedAmount = 3;
let currentCurrency = 'USD';

function loadSupporters() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveSupporters(list) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
}

function formatMoney(amount, currency) {
  const meta = CURRENCIES[currency] || CURRENCIES.USD;
  return meta.symbol + amount.toFixed(meta.decimals);
}

function renderStats(list) {
  const inCurrency = list.filter((s) => (s.currency || 'USD') === currentCurrency);
  const total = inCurrency.reduce((sum, s) => sum + s.amount, 0);
  supporterCountEl.textContent = inCurrency.length;
  totalRaisedEl.textContent = formatMoney(total, currentCurrency);
  statsCurrencyNote.textContent = `raised in ${currentCurrency}`;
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
    amountSpan.textContent = formatMoney(s.amount, s.currency || 'USD');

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
  const symbol = CURRENCIES[currentCurrency].symbol;
  document.querySelectorAll('.amount-btn').forEach((btn) => {
    btn.textContent = `${btn.dataset.cups} ${symbol}${btn.dataset.amount}`;
  });
  currencySymbolEl.textContent = symbol;
}

function setSelectedAmount(amount, sourceBtn) {
  selectedAmount = amount;
  document.querySelectorAll('.amount-btn').forEach((btn) => btn.classList.remove('selected'));
  if (sourceBtn) {
    sourceBtn.classList.add('selected');
    customAmountInput.value = '';
  }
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
// real sandbox environment without needing an account yet. The SDK's currency is
// fixed per script load, so switching currency reloads the SDK script.

let paypalScriptEl = null;
let paypalButtonsInstance = null;

function loadPaypalSdk(currency) {
  return new Promise((resolve, reject) => {
    if (paypalScriptEl) paypalScriptEl.remove();
    delete window.paypal;

    const script = document.createElement('script');
    script.src = `https://www.paypal.com/sdk/js?client-id=sb&currency=${currency}&intent=capture`;
    script.onload = resolve;
    script.onerror = reject;
    document.body.appendChild(script);
    paypalScriptEl = script;
  });
}

function renderPaypalButtons() {
  const container = document.getElementById('paypal-button-container');
  container.innerHTML = '';

  if (paypalButtonsInstance) {
    try { paypalButtonsInstance.close(); } catch {}
  }

  paypalButtonsInstance = paypal.Buttons({
    style: { layout: 'vertical', color: 'gold', label: 'donate', height: 45 },

    createOrder: function (data, actions) {
      const amount = getEffectiveAmount();
      const meta = CURRENCIES[currentCurrency];

      if (!amount || amount < 1) {
        amountWarning.classList.remove('hidden');
        return Promise.reject(new Error('invalid amount'));
      }
      amountWarning.classList.add('hidden');

      return actions.order.create({
        purchase_units: [{
          description: (messageInput.value.trim() || 'Coffee donation').slice(0, 127),
          amount: {
            value: amount.toFixed(meta.decimals),
            currency_code: currentCurrency
          }
        }]
      });
    },

    onApprove: function (data, actions) {
      openModal('processing');
      return actions.order.capture().then(function (details) {
        const capturedValue = details.purchase_units?.[0]?.payments?.captures?.[0]?.amount?.value;
        const amount = capturedValue !== undefined ? parseFloat(capturedValue) : getEffectiveAmount();
        const currency = details.purchase_units?.[0]?.payments?.captures?.[0]?.amount?.currency_code || currentCurrency;

        const list = loadSupporters();
        list.push({
          name: nameInput.value.trim(),
          message: messageInput.value.trim(),
          amount,
          currency,
          ts: Date.now()
        });
        saveSupporters(list);
        renderSupporters();

        successText.textContent = `Your ${formatMoney(amount, currency)} coffee is on its way.`;
        receiptAmount.textContent = formatMoney(amount, currency);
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
  });

  paypalButtonsInstance.render('#paypal-button-container');
}

async function setCurrency(currency) {
  currentCurrency = currency;
  refreshAmountButtonLabels();
  renderStats(loadSupporters());
  await loadPaypalSdk(currency);
  renderPaypalButtons();
}

currencySelect.addEventListener('change', () => {
  setCurrency(currencySelect.value);
});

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
setCurrency(currentCurrency);
