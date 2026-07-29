const STORAGE_KEY = 'bmc_test_supporters';

const amountGrid = document.getElementById('amountGrid');
const customAmountInput = document.getElementById('customAmount');
const nameInput = document.getElementById('name');
const messageInput = document.getElementById('message');
const supportBtn = document.getElementById('supportBtn');
const supportBtnLabel = document.getElementById('supportBtnLabel');

const modalOverlay = document.getElementById('modalOverlay');
const stateProcessing = document.getElementById('stateProcessing');
const stateSuccess = document.getElementById('stateSuccess');
const successText = document.getElementById('successText');
const receiptAmount = document.getElementById('receiptAmount');
const receiptId = document.getElementById('receiptId');
const closeModalBtn = document.getElementById('closeModalBtn');

const supporterCountEl = document.getElementById('supporterCount');
const totalRaisedEl = document.getElementById('totalRaised');
const supportersListEl = document.getElementById('supportersList');

let selectedAmount = 3;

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

function formatMoney(amount) {
  return '$' + amount.toFixed(2).replace(/\.00$/, '');
}

function renderStats(list) {
  const total = list.reduce((sum, s) => sum + s.amount, 0);
  supporterCountEl.textContent = list.length;
  totalRaisedEl.textContent = formatMoney(total);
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
    amountSpan.textContent = formatMoney(s.amount);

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

function setSelectedAmount(amount, sourceBtn) {
  selectedAmount = amount;
  document.querySelectorAll('.amount-btn').forEach((btn) => btn.classList.remove('selected'));
  if (sourceBtn) {
    sourceBtn.classList.add('selected');
    customAmountInput.value = '';
  }
  updateSupportButtonLabel();
}

function updateSupportButtonLabel() {
  const amount = getEffectiveAmount();
  supportBtnLabel.textContent = amount > 0 ? `Support — ${formatMoney(amount)}` : 'Support';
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
  updateSupportButtonLabel();
});

function generateTransactionId() {
  const rand = Math.floor(Math.random() * 1e9).toString(36).toUpperCase();
  return `TEST-${rand}`;
}

function openModal() {
  modalOverlay.classList.add('visible');
  stateProcessing.classList.remove('hidden');
  stateSuccess.classList.add('hidden');
}

function closeModal() {
  modalOverlay.classList.remove('visible');
}

supportBtn.addEventListener('click', () => {
  const amount = getEffectiveAmount();
  if (!amount || amount <= 0) {
    customAmountInput.focus();
    return;
  }

  supportBtn.disabled = true;
  openModal();

  const name = nameInput.value.trim();
  const message = messageInput.value.trim();

  setTimeout(() => {
    const list = loadSupporters();
    list.push({ name, message, amount, ts: Date.now() });
    saveSupporters(list);
    renderSupporters();

    stateProcessing.classList.add('hidden');
    stateSuccess.classList.remove('hidden');
    successText.textContent = `Your ${formatMoney(amount)} coffee is on its way.`;
    receiptAmount.textContent = formatMoney(amount);
    receiptId.textContent = generateTransactionId();

    supportBtn.disabled = false;
  }, 1400);
});

closeModalBtn.addEventListener('click', closeModal);
modalOverlay.addEventListener('click', (e) => {
  if (e.target === modalOverlay) closeModal();
});

// init
document.querySelector('.amount-btn[data-amount="3"]').classList.add('selected');
updateSupportButtonLabel();
renderSupporters();
