function copyToClipboard(text, event) {
  var dummy = document.createElement("textarea");
  document.body.appendChild(dummy);
  var replacedText = text.replace(/<br\s*\/?>/gi, "\n");
  replacedText = replacedText.replace(/\n{2,}/g, "\n\n");
  dummy.value = replacedText;
  dummy.select();
  document.execCommand("copy");
  document.body.removeChild(dummy);

  var copyButton = event.target;
  copyButton.classList.add('animate');
  copyButton.classList.add('active');

  setTimeout(function () {
    copyButton.classList.remove('animate');
  }, 200);

  setTimeout(function () {
    copyButton.classList.remove('active');
  }, 2000);
}

function getAllTags() {
  const allTags = new Set();
  document.querySelectorAll('.text-button').forEach(button => {
    const text = button.textContent;
    const idx = text.indexOf('@');
    if (idx !== -1) {
      const tag = text.slice(idx);
      allTags.add(tag);
    }
  });
  return Array.from(allTags).join(' ');
}

function copyTagToClipboard(tag, event) {
  if (tag) {
    const tagToCopy = tag.startsWith('@') ? tag.slice(1) : tag;
    copyToClipboard(tagToCopy, event);
  } else {
    const allTagsText = getAllTags();
    copyToClipboard(allTagsText, event);
  }
}

async function openTagPage(tag, event) {
  try {
    if (event) {
      const btn = event.target && event.target.closest('button');
      if (btn) {
        btn.classList.add('animate');
        setTimeout(() => btn.classList.remove('animate'), 200);
      }
    }
    const clean = (tag || '').toString().trim().replace(/^@/, '');
    await fetch('/open-tag', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tag: clean })
    });
  } catch (_) { }
}

async function openAllTagPages() {
  const tags = getAllTags().split(' ').map(t => t.trim().replace(/^@/, '')).filter(Boolean);
  if (tags.length === 0) return;
  try {
    await fetch('/open-tags', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tags })
    });
  } catch (_) { }
}

document.addEventListener('DOMContentLoaded', () => {
  const tagButtons = document.querySelectorAll('.copy-button.tag-button');

  tagButtons.forEach(button => {
    button.removeAttribute('onclick');
    let hasCopied = false;

    button.addEventListener('click', e => {
      e.preventDefault();
      e.stopImmediatePropagation();
    }, true);

    button.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      e.preventDefault();
      hasCopied = false;
      button.classList.add('holding');
    });

    button.addEventListener('pointerup', e => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      if (!hasCopied) {
        hasCopied = true;
        button.classList.remove('holding');
        button.classList.add('animate');
        button.classList.add('completed');
        const textButton = button.previousElementSibling;
        if (textButton && textButton.classList.contains('text-button')) {
          let text = textButton.textContent;
          let idx = text.indexOf('@');
          if (idx !== -1) {
            let tag = text.slice(idx);
            copyTagToClipboard(tag, e);
          }
        }
        setTimeout(() => button.classList.remove('animate'), 300);
        setTimeout(() => button.classList.remove('completed'), 2000);
      }
    });

    button.addEventListener('animationend', e => {
      if (e.animationName === 'clockFill') {
        hasCopied = true;
        button.classList.remove('holding');
        button.classList.add('completed');
        copyTagToClipboard(null, e);
        setTimeout(() => button.classList.remove('completed'), 2000);
      }
    });

    button.addEventListener('pointercancel', () => {
      button.classList.remove('holding', 'animate', 'completed');
    });
  });

  const openButtons = document.querySelectorAll('.copy-button.open-button');
  openButtons.forEach(button => {
    button.removeAttribute('onclick');
    let openedAll = false;

    button.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      openedAll = false;
      button.classList.add('holding');
    });

    button.addEventListener('pointerleave', () => {
      button.classList.remove('holding');
    });

    button.addEventListener('pointercancel', () => {
      button.classList.remove('holding', 'completed');
    });

    button.addEventListener('animationend', e => {
      if (e.animationName !== 'clockFill') return;
      openedAll = true;
      button.classList.remove('holding');
      button.classList.add('completed');
      openAllTagPages();
      setTimeout(() => button.classList.remove('completed'), 2000);
    });

    button.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      button.classList.remove('holding');
      if (openedAll) {
        openedAll = false;
        return;
      }
      const textButton = button.previousElementSibling && button.previousElementSibling.previousElementSibling;
      if (textButton && textButton.classList && textButton.classList.contains('text-button')) {
        const content = textButton.textContent || '';
        const idx = content.indexOf('@');
        if (idx !== -1) {
          const tag = content.slice(idx);
          openTagPage(tag, e);
        }
      }
    });
  });
});

let rotationStates = {};

async function rotateMedia(mediaId, direction, filePath, mediaType) {
  const mediaElement = document.getElementById(mediaId);

  if (!mediaElement) return;

  if (!rotationStates[mediaId]) {
    rotationStates[mediaId] = 0;
  }

  rotationStates[mediaId] += (direction === 'right' ? 90 : -90);
  rotationStates[mediaId] = ((rotationStates[mediaId] % 360) + 360) % 360;

  try {
    const response = await fetch('/rotate-media', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        filePath: filePath,
        direction: direction,
        mediaType: mediaType
      })
    });

    if (!response.ok) {
      console.error('Failed to rotate media on server');
      return;
    }

    if (!mediaElement) return;

    if (mediaType === 'image' && mediaElement.dataset.mediaUrl) {
      rotationStates[mediaId] = 0;
      mediaElement.style.transform = '';
      mediaElement.style.maxWidth = '';
      mediaElement.style.maxHeight = '';
      mediaElement.src = `${mediaElement.dataset.mediaUrl}?v=${Date.now()}`;
      try { await saveBetweenQueueUsers(); } catch (_) { }
      return;
    }

    mediaElement.style.transform = `rotate(${rotationStates[mediaId]}deg)`;

    if (rotationStates[mediaId] % 180 === 0) {
      mediaElement.style.maxWidth = '310px';
      mediaElement.style.maxHeight = '';
    } else {
      mediaElement.style.maxWidth = '';
      mediaElement.style.maxHeight = '310px';
    }

    try { await saveBetweenQueueUsers(); } catch (_) { }

  } catch (error) {
    console.error('Error rotating media:', error);
  }
}

function copyImageToClipboard(imgBase64, event) {
  var img = new Image();
  img.onload = function () {
    var canvas = document.createElement('canvas');
    canvas.width = this.width;
    canvas.height = this.height;
    var ctx = canvas.getContext('2d');
    ctx.drawImage(this, 0, 0);
    canvas.toBlob(function (blob) {
      var item = new ClipboardItem({ 'image/png': blob });
      navigator.clipboard.write([item]);

      var copyButton = event.target;
      copyButton.classList.add('animate');
      copyButton.classList.add('active');

      setTimeout(function () {
        copyButton.classList.remove('animate');
      }, 200);

      setTimeout(function () {
        copyButton.classList.remove('active');
      }, 2000);
    });
  };
  img.src = imgBase64;
}

async function copyVideoToClipboard(videoPath, event) {
  try {
    var copyButton = event.target;
    copyButton.classList.add('animate');
    copyButton.classList.add('active');

    setTimeout(function () {
      copyButton.classList.remove('animate');
    }, 200);

    setTimeout(function () {
      copyButton.classList.remove('active');
    }, 2000);

    await fetch('/copy-video', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ path: videoPath }),
    });
  } catch (err) {
    console.error('Could not copy video: ', err);
  }
}

async function openFolder() {
  var copyButton = document.getElementById('open-folder-button');
  copyButton.classList.add('animate');
  setTimeout(function () {
    copyButton.classList.remove('animate');
  }, 200);

  fetch('/open-folder', { method: 'POST' })
    .then(response => response.json())
    .then(data => {
      var element = document.getElementById('delete-status');
      if (data.message) {
        element.textContent = data.message;
        element.classList.add('show');
        element.style.animation = 'slide-up 0.5s forwards';
        setTimeout(function () {
          element.classList.remove('show');
          element.style.animation = 'none';
        }, 5000);
      }
    });
}

function showAssistantsLogStatus(message) {
  var element = document.getElementById('delete-status');
  if (!element || !message) return;
  element.textContent = message;
  element.classList.add('show');
  element.style.animation = 'slide-up 0.5s forwards';
  setTimeout(function () {
    element.classList.remove('show');
    element.style.animation = 'none';
  }, 5000);
}

function toggleAssistantsLogMenu() {
  var dd = document.getElementById('assistants-log-dropdown');
  if (!dd) return;
  var willShow = !dd.classList.contains('show');
  dd.classList.toggle('show', willShow);
  if (willShow) loadAssistantsLogAccounts();
}

function loadAssistantsLogAccounts() {
  var list = document.getElementById('assistants-log-accounts');
  if (!list) return;
  Promise.all([
    fetch('/get-active-clients').then(response => response.json()),
    fetch('/assistants-log-settings').then(response => response.json())
  ]).then(function (results) {
    var accounts = (results[0] && results[0].clients) || [];
    var settings = results[1] || {};
    var selected = settings.selected || [];
    var timeBox = document.getElementById('assistants-log-include-time');
    var hintBox = document.getElementById('assistants-log-include-hint');
    if (timeBox) timeBox.checked = settings.include_time !== false;
    if (hintBox) hintBox.checked = settings.include_hint !== false;
    list.innerHTML = '';
    if (!accounts.length) {
      var empty = document.createElement('div');
      empty.className = 'assistants-log-empty';
      empty.textContent = 'No accounts connected';
      list.appendChild(empty);
      return;
    }
    accounts.forEach(function (account) {
      var row = document.createElement('div');
      row.className = 'setting-row-inline';
      var box = document.createElement('input');
      box.type = 'checkbox';
      box.className = 'hint-checkbox';
      box.id = 'assistants-log-account-' + account.id;
      box.value = String(account.id);
      box.checked = selected.indexOf(String(account.id)) !== -1;
      box.addEventListener('change', saveAssistantsLogAccounts);
      var label = document.createElement('label');
      label.className = 'setting-label';
      label.htmlFor = box.id;
      label.textContent = account.phone;
      row.appendChild(box);
      row.appendChild(label);
      list.appendChild(row);
    });
  }).catch(() => { });
}

function saveAssistantsLogAccounts() {
  var selected = Array.from(document.querySelectorAll('#assistants-log-accounts input[type="checkbox"]'))
    .filter(function (box) { return box.checked; })
    .map(function (box) { return box.value; });
  fetch('/assistants-log-settings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ selected: selected })
  }).catch(() => { });
}

function saveAssistantsLogOptions() {
  var timeBox = document.getElementById('assistants-log-include-time');
  var hintBox = document.getElementById('assistants-log-include-hint');
  fetch('/assistants-log-settings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      include_time: !!(timeBox && timeBox.checked),
      include_hint: !!(hintBox && hintBox.checked)
    })
  }).catch(() => { });
}

function loadAutoQueueSettings() {
  fetch('/auto-queue-settings')
    .then(response => response.json())
    .then(data => {
      if (!data) return;
      var input = document.getElementById('aq-scan-hours');
      if (input && data.scan_hours && document.activeElement !== input) {
        input.value = data.scan_hours;
      }
      _aqPaintToggle('aq-auto-load-toggle', data.auto_load);
      _aqPaintToggle('aq-auto-post-toggle', data.auto_post);
    })
    .catch(() => { });
}

function _aqPaintToggle(id, enabled) {
  var toggle = document.getElementById(id);
  if (toggle) toggle.classList.toggle('active', !!enabled);
}

function _aqSaveToggle(key, id) {
  var toggle = document.getElementById(id);
  if (!toggle) return;
  var enabled = !toggle.classList.contains('active');
  _aqPaintToggle(id, enabled);
  var body = {};
  body[key] = enabled;
  fetch('/auto-queue-settings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  })
    .then(response => response.json())
    .then(data => {
      if (!data) return;
      _aqPaintToggle('aq-auto-load-toggle', data.auto_load);
      _aqPaintToggle('aq-auto-post-toggle', data.auto_post);
    })
    .catch(() => { _aqPaintToggle(id, !enabled); });
}

function toggleAutoQueueAutoLoad() {
  _aqSaveToggle('auto_load', 'aq-auto-load-toggle');
}

function toggleAutoQueueAutoPost() {
  _aqSaveToggle('auto_post', 'aq-auto-post-toggle');
}

function saveAutoQueueScanHours() {
  var input = document.getElementById('aq-scan-hours');
  if (!input) return;
  fetch('/auto-queue-settings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ scan_hours: input.value })
  })
    .then(response => response.json())
    .then(data => {
      if (data && data.scan_hours) input.value = data.scan_hours;
    })
    .catch(() => { });
}

document.addEventListener('DOMContentLoaded', loadAutoQueueSettings);

function openAssistantsLog() {
  fetch('/open-assistants-log', { method: 'POST' })
    .then(response => response.json())
    .then(data => showAssistantsLogStatus(data.message))
    .catch(() => { });
}

function confirmClearAssistantsLog() {
  showConfirmDialog(
    'Clear file?',
    'All entries will be deleted from the assistants file. This cannot be undone.',
    function () {
      fetch('/clear-assistants-log', { method: 'POST' })
        .then(response => response.json())
        .then(data => showAssistantsLogStatus(data.message))
        .catch(() => { });
    }
  );
}

function exportAssistantsLog(button) {
  if (button) button.disabled = true;
  fetch('/assistants-log-export', { method: 'POST' })
    .then(response => response.json())
    .then(data => showAssistantsLogStatus(data.message))
    .catch(() => showAssistantsLogStatus('Failed to send'))
    .finally(() => { if (button) button.disabled = false; });
}

document.addEventListener('click', function (event) {
  var dd = document.getElementById('assistants-log-dropdown');
  if (!dd || !dd.classList.contains('show')) return;
  var btn = document.getElementById('assistants-log-btn');
  if (dd.contains(event.target) || (btn && btn.contains(event.target))) return;
  if (event.target.closest && event.target.closest('#ofh-confirm-modal')) return;
  dd.classList.remove('show');
});

async function copyFiles() {
  var copyButton = document.getElementById('copy-files-button');
  copyButton.classList.add('animate');
  setTimeout(function () {
    copyButton.classList.remove('animate');
  }, 200);

  fetch('/copy-files', { method: 'POST' })
    .then(response => response.json())
    .then(data => {
      var element = document.getElementById('delete-status');
      if (data.message) {
        element.textContent = data.message;
        element.classList.add('show');
        element.style.animation = 'slide-up 0.5s forwards';
        setTimeout(function () {
          element.classList.remove('show');
          element.style.animation = 'none';
        }, 5000);
      }
    });
}

function sendFiles(receiver_id, client_id, event) {
  var copyButton = event.target;
  copyButton.classList.add('animate');

  setTimeout(function () {
    copyButton.classList.remove('animate');
  }, 200);

  var data = {
    receiver_id: receiver_id,
    client_id: client_id,
  };

  var statusElement = document.getElementById('send-status');
  if (statusElement) {
    statusElement.textContent = "Sending files...";
    statusElement.classList.add('show');
    statusElement.style.animation = 'slide-up 0.5s forwards';
  }

  fetch('/sendFiles', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(data)
  })
    .then(response => response.json())
    .then(data => {
      startStatusCheck(copyButton);
    })
    .catch((error) => {
      console.error('Error:', error);
      if (statusElement) {
        statusElement.textContent = "Error: " + error;
      }
      copyButton.style.backgroundColor = '#FF6B6B';
    });
}

function startStatusCheck(button) {
  var statusCheckInterval = setInterval(function () {
    checkSendStatus(button, function () {
      clearInterval(statusCheckInterval);
    });
  }, 1000);

  setTimeout(function () {
    clearInterval(statusCheckInterval);
  }, 30000);
}

function checkSendStatus(button, callback) {
  fetch('/get_send_status')
    .then(response => response.json())
    .then(data => {
      var statusElement = document.getElementById('send-status');

      if (data.message && data.success !== null) {

        if (statusElement) {
          statusElement.textContent = data.message;

          setTimeout(function () {
            statusElement.classList.remove('show');
            statusElement.style.animation = 'none';
          }, 5000);
        }

        if (button) {
          button.style.backgroundColor = data.success ? '#D0FF6B' : '#FF6B6B';
        }

        if (callback) callback();
      }
    })
    .catch(error => {
      console.error('Error checking status:', error);
    });
}

let lastProcessedStatusId = null;

function setupStatusMonitor() {
  setInterval(function () {
    fetch('/get_send_status')
      .then(response => response.json())
      .then(data => {
        const statusId = data.message + "_" + data.success + "_" + new Date().getTime();

        if (data.success !== null && data.message && statusId !== lastProcessedStatusId) {
          lastProcessedStatusId = statusId;

          var button = document.getElementById('send-button');
          var statusElement = document.getElementById('send-status');

          if (statusElement) {
            statusElement.textContent = data.message;
            statusElement.classList.add('show');
            statusElement.style.animation = 'slide-up 0.5s forwards';

            setTimeout(function () {
              statusElement.classList.remove('show');
              statusElement.style.animation = 'none';

              fetch('/get_send_status?clear=true')
                .catch(err => console.error('Error clearing status:', err));
            }, 5000);
          }

          if (button) {
            button.style.backgroundColor = data.success ? '#D0FF6B' : '#FF6B6B';
          }
        }
      })
      .catch(error => {
        console.error('Error checking status:', error);
      });
  }, 2000);
}

function deleteFiles() {
  var copyButton = document.getElementsByClassName('button2')[0];
  copyButton.classList.add('animate');
  setTimeout(function () {
    copyButton.classList.remove('animate');
  }, 200);

  fetch('/delete-files', { method: 'POST' })
    .then(response => response.json())
    .then(data => {
      var element = document.getElementById('delete-status');
      if (data.message) {
        element.textContent = data.message;
        element.classList.add('show');
        element.style.animation = 'slide-up 0.5s forwards';
        setTimeout(function () {
          element.classList.remove('show');
          element.style.animation = 'none';
        }, 5000);
      }
    });
}

function deleteOneFile() {
  var copyButton = document.getElementsByClassName('button1')[0];;
  copyButton.classList.add('animate');
  setTimeout(function () {
    copyButton.classList.remove('animate');
  }, 200);

  fetch('/delete-files-one', { method: 'POST' })
    .then(response => response.json())
    .then(data => {
      var element = document.getElementById('delete-status');
      if (data.message) {
        element.textContent = data.message;
        element.classList.add('show');
        element.style.animation = 'slide-up 0.5s forwards';
        setTimeout(function () {
          element.classList.remove('show');
          element.style.animation = 'none';
        }, 5000);
      }
    });
}

function checkFiles(nickname) {
  fetch('/check-files')
    .then(response => response.json())
    .then(data => {
      document.getElementById('button-text').textContent = data.files
      document.getElementById('send-button').textContent = 'Send ' + data.files + ' files to ' + nickname;
      document.getElementById('file-count').textContent = data.count;
      document.getElementById('file-size').textContent = data.size;
    });
}

function toggleQueueDropdown() {
  const dropdown = document.getElementById('queue-dropdown');
  const isOpening = !dropdown.classList.contains('show');

  if (!isOpening) {
    try { saveQueueDropdownScroll(); } catch (_) { }
    // Remember if AQ panel was open, then close it
    var aqPanel = document.getElementById('auto-queue-panel');
    var aqWasOpen = aqPanel && aqPanel.style.display !== 'none' && aqPanel.style.display !== '';
    localStorage.setItem('autoQueuePanelOpen', aqWasOpen ? 'true' : 'false');
    if (aqWasOpen) {
      var panel = document.getElementById('auto-queue-panel');
      if (panel) panel.style.display = 'none';
      clearInterval(aqScanInterval);
    }
  }

  dropdown.classList.toggle('show');
  _updateQueueArrow();
  localStorage.setItem('queueDropdownOpen', isOpening ? 'true' : 'false');

  if (dropdown.classList.contains('show')) {
    try { ensurePersistQueueControl(); } catch (_) { }
    try { restoreQueueDropdownScroll(); } catch (_) { }
    loadInitialQueueData();
    // Restore AQ panel if it was open before
    if (localStorage.getItem('autoQueuePanelOpen') === 'true') {
      openAutoQueuePanel();
    }
  }
}

function _updateQueueArrow() {
  const dropdown = document.getElementById('queue-dropdown');
  const btn = document.querySelector('.queue-toggle-btn');
  if (!btn || !dropdown) return;
  const isOpen = dropdown.classList.contains('show');
  const span = btn.querySelector('span');
  if (span) span.textContent = isOpen ? '▲' : '▼';
}

function saveAutoQueuePanelScroll() {
  try {
    const panel = document.getElementById('auto-queue-panel');
    if (!panel) return;
    localStorage.setItem('autoQueuePanelScroll', String(panel.scrollTop || 0));
  } catch (_) { }
}

function restoreAutoQueuePanelScroll() {
  try {
    const panel = document.getElementById('auto-queue-panel');
    if (!panel) return;
    const raw = localStorage.getItem('autoQueuePanelScroll');
    if (raw != null) {
      const val = parseInt(raw, 10);
      if (Number.isFinite(val) && val >= 0) {
        panel.scrollTop = val;
        requestAnimationFrame(() => {
          panel.scrollTop = val;
          setTimeout(() => { panel.scrollTop = val; }, 200);
        });
      }
    }
  } catch (_) { }
}

function saveQueueDropdownScroll() {
  try {
    const dropdown = document.getElementById('queue-dropdown');
    if (!dropdown) return;
    localStorage.setItem('queueDropdownScroll', String(dropdown.scrollTop || 0));
  } catch (_) { }
}

function restoreQueueDropdownScroll() {
  try {
    const dropdown = document.getElementById('queue-dropdown');
    if (!dropdown) return;

    const raw = localStorage.getItem('queueDropdownScroll');
    if (raw != null) {
      const val = parseInt(raw, 10);
      if (Number.isFinite(val) && val >= 0) {
        dropdown.scrollTop = val;
        requestAnimationFrame(() => {
          dropdown.scrollTop = val;
          setTimeout(() => { dropdown.scrollTop = val; }, 200);
        });
      }
    }
  } catch (_) { }
}

let queueScrollSaveRaf = null;

function ensurePersistQueueControl() {
  try {
    const dropdown = document.getElementById('queue-dropdown');
    if (!dropdown) return;
    const modeSwitch = dropdown.querySelector('.queue-mode-switch');
    if (!modeSwitch) return;

    let row = modeSwitch.querySelector('.queue-mode-row');
    if (!row) {
      row = document.createElement('div');
      row.className = 'queue-mode-row';

      const label = modeSwitch.querySelector('.queue-mode-label');
      const toggle = modeSwitch.querySelector('.queue-mode-toggle');
      if (label) row.appendChild(label);
      if (toggle) row.appendChild(toggle);

      modeSwitch.insertAdjacentElement('afterbegin', row);
    }

    let persistRow = modeSwitch.querySelector('.persist-queue-row');
    if (!persistRow) {
      persistRow = document.createElement('div');
      persistRow.className = 'persist-queue-row setting-row-inline';
      persistRow.innerHTML = `
          <span class="setting-label" style="margin-right: auto; font-size: 14px;">Save queue on exit</span>
          <input type="checkbox" id="persist-queue-enabled" style="display:none;" onchange="updateQueueSettings()">
          <div id="persist-queue-toggle" class="queue-mode-toggle" onclick="document.getElementById('persist-queue-enabled').click(); this.classList.toggle('active', document.getElementById('persist-queue-enabled').checked)"></div>
      `;
      modeSwitch.appendChild(persistRow);
    }
  } catch (_) { }
}

function toggleQueueMode() {
  fetch('/toggle-queue-mode', { method: 'POST' })
    .then(response => response.json())
    .then(data => {
      updateQueueModeUI(data.enabled);

      if (data.enabled) {
        loadInitialQueueData();
      }
    })
    .catch(error => {
      console.error('Error toggling queue mode:', error);
    });
}

function updateQueueModeUI(enabled) {
  const toggleBtn = document.querySelector('.queue-toggle-btn');
  const modeToggle = document.querySelector('.queue-mode-toggle');
  try { ensurePersistQueueControl(); } catch (_) { }
  const actionButtons = document.getElementById('queue-action-buttons');
  const queueStatus = document.getElementById('queue-status');
  const userButtons = document.getElementById('user-buttons');
  const browserStatus = document.getElementById('browser-status');
  const browserSettings = document.getElementById('browser-settings');

  const _isOpen = document.getElementById('queue-dropdown')?.classList.contains('show');
  toggleBtn.innerHTML = `Q ${enabled ? 'ON' : 'OFF'} <span>${_isOpen ? '▲' : '▼'}</span>`;

  const autoQueueSection = document.getElementById('auto-queue-section');

  if (enabled) {
    toggleBtn.classList.add('active');
    modeToggle.classList.add('active');
    try {
      const dropdown = document.getElementById('queue-dropdown');
      const persistRow = dropdown ? dropdown.querySelector('.persist-queue-row') : null;
      if (persistRow) persistRow.style.display = 'flex';
    } catch (_) { }
    actionButtons.style.display = 'flex';
    queueStatus.style.display = 'block';
    userButtons.style.display = 'block';
    browserStatus.style.display = 'block';
    browserSettings.style.display = 'block';
    if (autoQueueSection) autoQueueSection.style.display = 'block';
    const scheduleRow = document.getElementById('queue-schedule-row');
    if (scheduleRow) scheduleRow.style.display = 'flex';

  } else {
    toggleBtn.classList.remove('active');
    modeToggle.classList.remove('active');
    try {
      const dropdown = document.getElementById('queue-dropdown');
      const persistRow = dropdown ? dropdown.querySelector('.persist-queue-row') : null;
      if (persistRow) persistRow.style.display = 'none';
    } catch (_) { }
    actionButtons.style.display = 'none';
    queueStatus.style.display = 'none';
    userButtons.style.display = 'none';
    browserStatus.style.display = 'none';
    browserSettings.style.display = 'none';
    if (autoQueueSection) autoQueueSection.style.display = 'none';
    const scheduleRow = document.getElementById('queue-schedule-row');
    if (scheduleRow) scheduleRow.style.display = 'none';
    try { updateQueueScheduleInfo(null); } catch (_) { }
    closeAutoQueuePanel();

    const dropdown = document.getElementById('queue-dropdown');
    if (dropdown) {
      try { saveQueueDropdownScroll(); } catch (_) { }
      dropdown.classList.remove('show');
      localStorage.setItem('queueDropdownOpen', 'false');
    }
  }
}

function startQueue() {

  const queueData = currentQueueData;
  if (queueData && queueData.users && queueData.users.length > 1 && queueData.current_user > 0) {
    const currentUser = queueData.users[queueData.current_user];
    const firstUser = queueData.users[0];

    showQueueStartModal(currentUser, firstUser);
  } else {

    fetch('/start-queue', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({})
    })
      .then(response => response.json())
      .then(data => {
        if (data.success) {
          showStatus('Queue started', 'success');

          loadInitialQueueData();
        } else {
          if (data.invalid_users && Array.isArray(data.invalid_users) && data.invalid_users.length > 0) {
            showInvalidUsersPrompt(data.invalid_users);
          } else {
            showStatus(data.message, 'error');
          }
        }
      });
  }
}

function showQueueStartModal(currentUser, firstUser) {

  let modal = document.getElementById('queue-start-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'queue-start-modal';
    modal.className = 'queue-modal hidden';
    document.body.appendChild(modal);
  }

  modal.innerHTML = `
        <div class="queue-modal-content">
            <div class="queue-modal-header">
                <h3>Start Queue Processing</h3>
            </div>
            <div class="queue-modal-body">
                <p>Current active user is <strong>User ${currentUser.user_number} (${currentUser.nickname})</strong></p>
                <p>Choose where to start queue processing:</p>
            </div>
            <div class="queue-modal-buttons">
                <button class="queue-modal-btn queue-modal-btn-primary" onclick="startQueueFromFirst()">
                    Start from User ${firstUser.user_number}
                </button>
                <button class="queue-modal-btn queue-modal-btn-secondary" onclick="startQueueFromCurrent()">
                    Start from User ${currentUser.user_number}
                </button>
            </div>
        </div>
    `;

  modal.classList.remove('hidden');

  modal.addEventListener('click', function (e) {
    if (e.target === modal) {
      closeQueueStartModal();
    }
  });
}

function closeQueueStartModal() {
  const modal = document.getElementById('queue-start-modal');
  if (modal) {
    modal.classList.add('hidden');
  }
  pendingScheduleTime = null;
}

let pendingScheduleTime = null;

function buildQueueTimePicker() {
  const hoursColumn = document.getElementById('queue-time-hours');
  const minutesColumn = document.getElementById('queue-time-minutes');
  if (!hoursColumn || !minutesColumn || hoursColumn.childElementCount) return;

  const addOptions = (column, count, part) => {
    for (let value = 0; value < count; value++) {
      const label = String(value).padStart(2, '0');
      const option = document.createElement('button');
      option.type = 'button';
      option.className = 'queue-time-option';
      option.dataset.part = part;
      option.dataset.value = label;
      option.textContent = label;
      option.onclick = () => pickQueueTimePart(part, label);
      column.appendChild(option);
    }
  };

  addOptions(hoursColumn, 24, 'hours');
  addOptions(minutesColumn, 60, 'minutes');
}

function currentQueueTimeParts() {
  const input = document.getElementById('queue-start-time');
  const value = input && input.value ? input.value : '';
  const match = value.match(/^(\d{2}):(\d{2})$/);
  return match ? { hours: match[1], minutes: match[2] } : { hours: null, minutes: null };
}

function paintQueueTimePicker() {
  const { hours, minutes } = currentQueueTimeParts();
  document.querySelectorAll('.queue-time-option').forEach(option => {
    const chosen = option.dataset.part === 'hours' ? hours : minutes;
    option.classList.toggle('selected', chosen !== null && option.dataset.value === chosen);
  });

  const display = document.getElementById('queue-time-display');
  if (display) display.textContent = hours !== null ? `${hours}:${minutes}` : '--:--';
}

function pickQueueTimePart(part, value) {
  const input = document.getElementById('queue-start-time');
  if (!input) return;

  const parts = currentQueueTimeParts();
  const hours = part === 'hours' ? value : (parts.hours || String(new Date().getHours()).padStart(2, '0'));
  const minutes = part === 'minutes' ? value : (parts.minutes || '00');

  input.value = `${hours}:${minutes}`;
  paintQueueTimePicker();
}

function scrollQueueTimeToSelected() {
  const now = new Date();
  const fallback = { hours: String(now.getHours()).padStart(2, '0'), minutes: String(now.getMinutes()).padStart(2, '0') };

  document.querySelectorAll('.queue-time-column').forEach(column => {
    const part = column.id === 'queue-time-hours' ? 'hours' : 'minutes';
    const target = column.querySelector('.queue-time-option.selected')
      || column.querySelector(`.queue-time-option[data-value="${fallback[part]}"]`);
    if (!target) return;

    const shift = target.offsetTop - column.offsetTop;
    column.scrollTop = Math.max(0, shift - (column.clientHeight - target.clientHeight) / 2);
  });
}

function toggleQueueTimePicker(forceClose) {
  const picker = document.getElementById('queue-time-picker');
  const display = document.getElementById('queue-time-display');
  if (!picker) return;

  buildQueueTimePicker();

  const opened = picker.style.display === 'flex';
  const next = forceClose === true ? false : !opened;

  picker.style.display = next ? 'flex' : 'none';
  if (display) display.classList.toggle('active', next);

  if (next) {
    paintQueueTimePicker();
    scrollQueueTimeToSelected();
  }
}

document.addEventListener('click', (event) => {
  const picker = document.getElementById('queue-time-picker');
  if (!picker || picker.style.display !== 'flex') return;
  if (picker.contains(event.target)) return;
  if (event.target.closest('#queue-time-display')) return;
  toggleQueueTimePicker(true);
});

function scheduleQueueStart() {
  const input = document.getElementById('queue-start-time');
  const time = input ? input.value : '';
  if (!time) {
    showStatus('Choose the start time first', 'error');
    return;
  }

  const queueData = currentQueueData;
  if (queueData && queueData.users && queueData.users.length > 1 && queueData.current_user > 0) {
    pendingScheduleTime = time;
    showQueueStartModal(queueData.users[queueData.current_user], queueData.users[0]);
    return;
  }

  sendQueueSchedule(time, false);
}

function sendQueueSchedule(time, switchToFirst) {
  fetch('/schedule-queue-start', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ time: time, switch_to_first: switchToFirst })
  })
    .then(response => response.json())
    .then(data => {
      if (data.success) {
        showStatus(data.message, 'success');
        refreshQueueDisplay();
      } else if (data.invalid_users && Array.isArray(data.invalid_users) && data.invalid_users.length > 0) {
        showInvalidUsersPrompt(data.invalid_users);
      } else {
        showStatus(data.message, 'error');
      }
    })
    .catch(() => showStatus('Failed to schedule the start', 'error'));
}

function cancelQueueStart() {
  fetch('/cancel-queue-start', { method: 'POST' })
    .then(response => response.json())
    .then(data => {
      showStatus(data.message, 'success');
      refreshQueueDisplay();
    })
    .catch(() => { });
}

function updateQueueScheduleInfo(schedule) {
  const info = document.getElementById('queue-schedule-info');
  if (!info) return;

  if (!schedule || !schedule.time) {
    info.classList.remove('show');
    info.style.display = 'none';
    info.innerHTML = '';
    info.removeAttribute('data-at');
    return;
  }

  const text = `Starts at ${schedule.time}`;
  if (info.getAttribute('data-at') !== String(schedule.at)) {
    info.innerHTML = '';
    const label = document.createElement('span');
    label.textContent = text;
    const cancel = document.createElement('button');
    cancel.className = 'queue-schedule-cancel';
    cancel.textContent = 'Cancel';
    cancel.onclick = cancelQueueStart;
    info.appendChild(label);
    info.appendChild(cancel);
    info.setAttribute('data-at', String(schedule.at));
  } else {
    const label = info.querySelector('span');
    if (label) label.textContent = text;
  }
  info.style.display = 'flex';
  info.classList.add('show');
}

function startQueueFromFirst() {
  const scheduledTime = pendingScheduleTime;
  closeQueueStartModal();

  if (scheduledTime) {
    sendQueueSchedule(scheduledTime, true);
    return;
  }

  fetch('/start-queue', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ switch_to_first: true })
  })
    .then(response => response.json())
    .then(data => {
      if (data.success) {
        showStatus('Queue started from first user', 'success');
        loadInitialQueueData();
      } else {
        if (data.invalid_users && Array.isArray(data.invalid_users) && data.invalid_users.length > 0) {
          showInvalidUsersPrompt(data.invalid_users);
        } else {
          showStatus(data.message, 'error');
        }
      }
    });
}

function startQueueFromCurrent() {
  const scheduledTime = pendingScheduleTime;
  closeQueueStartModal();

  if (scheduledTime) {
    sendQueueSchedule(scheduledTime, false);
    return;
  }

  fetch('/start-queue', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ switch_to_first: false })
  })
    .then(response => response.json())
    .then(data => {
      if (data.success) {
        showStatus('Queue started from current user', 'success');
        loadInitialQueueData();
      } else {
        if (data.invalid_users && Array.isArray(data.invalid_users) && data.invalid_users.length > 0) {
          showInvalidUsersPrompt(data.invalid_users);
        } else {
          showStatus(data.message, 'error');
        }
      }
    });
}

function showInvalidUsersPrompt(invalidUsers) {
  let modal = document.getElementById('queue-invalid-hints-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'queue-invalid-hints-modal';
    modal.className = 'queue-modal hidden';
    document.body.appendChild(modal);
  }

  const items = invalidUsers.map(u => `
      <div class="invalid-user-item">
        <div class="invalid-user-text">User ${u.user_number} (${u.nickname || 'Unknown'})</div>
        <div class="invalid-user-actions">
          <button class="queue-modal-btn queue-modal-btn-secondary" onclick="switchToUser(${u.index}); closeInvalidUsersPrompt()">Switch</button>
          <button class="queue-modal-btn queue-modal-btn-danger" onclick="removeQueueUser(${u.index}); closeInvalidUsersPrompt()">Remove</button>
        </div>
      </div>
    `).join('');

  modal.innerHTML = `
      <div class="queue-modal-content">
        <div class="queue-modal-header">
          <h3>Invalid Active Hints</h3>
        </div>
        <div class="queue-modal-body">
          <p>These users have no required posts count in their active hint:</p>
          <div class="invalid-users-list">${items}</div>
        </div>
        <div class="queue-modal-buttons">
          <button class="queue-modal-btn queue-modal-btn-secondary" onclick="closeInvalidUsersPrompt()">Close</button>
        </div>
      </div>
    `;

  modal.classList.remove('hidden');
  modal.addEventListener('click', function (e) {
    if (e.target === modal) {
      closeInvalidUsersPrompt();
    }
  });
}

function closeInvalidUsersPrompt() {
  const modal = document.getElementById('queue-invalid-hints-modal');
  if (modal) modal.classList.add('hidden');
}

function stopQueue() {
  fetch('/stop-queue', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({})
  })
    .then(response => response.json())
    .then(data => {
      showStatus(data.message, 'success');

      loadInitialQueueData();
    });
}

async function switchToUser(userIndex, force = false) {
  const button = document.querySelector(`button[onclick="switchToUser(${userIndex})"]`);
  if (button && button.disabled) {
    console.log('Switch already in progress, ignoring click');
    return;
  }

  try {
    const currentUserIndex = currentQueueData?.current_user;
    if (currentUserIndex !== null && currentUserIndex !== undefined) {
      saveQueueDropdownScroll();
    }
  } catch (_) { }

  const allUserButtons = document.querySelectorAll('.user-btn');
  allUserButtons.forEach(btn => btn.disabled = true);

  try {

    let saveAttempts = 0;
    const maxSaveAttempts = 3;

    while (saveAttempts < maxSaveAttempts) {
      try {
        await saveBetweenQueueUsers();
        console.log('State saved successfully');
        break;
      } catch (error) {
        saveAttempts++;
        console.warn(`Save attempt ${saveAttempts} failed:`, error);
        if (saveAttempts >= maxSaveAttempts) {
          throw new Error('Failed to save current state after multiple attempts');
        }
        await new Promise(resolve => setTimeout(resolve, 500));
      }
    }

    showStatus('Switching user...', 'info');

    let switchAttempts = 0;
    const maxSwitchAttempts = 3;
    let switchSuccess = false;

    while (switchAttempts < maxSwitchAttempts && !switchSuccess) {
      try {
        const response = await fetch(`/switch-to-user/${userIndex}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ force: force })
        });

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        const data = await response.json();

        if (data.success) {
          showStatus(data.message, 'success');
          switchSuccess = true;
        } else {
          throw new Error(data.error || 'Switch failed without specific error');
        }
      } catch (error) {
        switchAttempts++;
        console.warn(`Switch attempt ${switchAttempts} failed:`, error);

        if (switchAttempts >= maxSwitchAttempts) {
          showStatus(`Failed to switch after ${maxSwitchAttempts} attempts: ${error.message}`, 'error');
        } else {
          showStatus(`Switch attempt ${switchAttempts} failed, retrying...`, 'info');
          await new Promise(resolve => setTimeout(resolve, 1000));
        }
      }
    }
  } catch (error) {
    console.error('Error in switchToUser:', error);
    showStatus('Error switching user: ' + error.message, 'error');
  } finally {
    setTimeout(() => {
      allUserButtons.forEach(btn => btn.disabled = false);
    }, 2000);
  }
}

const selectedQueueUsers = new Set();

const QUEUE_KEEP_ONE_HINT = 'At least one user must stay in the queue';

function toggleQueueUserSelection(userNumber, checkbox) {
  const total = document.querySelectorAll('#user-buttons .user-select-check').length;
  if (checkbox && checkbox.checked) {
    if (total > 0 && selectedQueueUsers.size + 1 >= total) {
      checkbox.checked = false;
      showStatus(QUEUE_KEEP_ONE_HINT, 'error');
      return;
    }
    selectedQueueUsers.add(userNumber);
  } else {
    selectedQueueUsers.delete(userNumber);
  }
  updateQueueBulkBar();
}

function syncQueueSelection(users) {
  const alive = (users || []).map(u => u.user_number);
  const aliveSet = new Set(alive);
  Array.from(selectedQueueUsers).forEach(function (num) {
    if (!aliveSet.has(num)) selectedQueueUsers.delete(num);
  });
  while (alive.length > 0 && selectedQueueUsers.size >= alive.length) {
    selectedQueueUsers.delete(Math.min.apply(null, Array.from(selectedQueueUsers)));
  }
  document.querySelectorAll('#user-buttons .user-select-check').forEach(function (box) {
    const num = parseInt(box.getAttribute('data-user-number'), 10);
    box.checked = selectedQueueUsers.has(num);
  });
  updateQueueBulkBar();
}

function clearQueueSelection() {
  selectedQueueUsers.clear();
  document.querySelectorAll('#user-buttons .user-select-check').forEach(function (box) {
    box.checked = false;
  });
  updateQueueBulkBar();
}

function updateQueueBulkBar() {
  lockQueueSelectChecks();
  const bar = document.getElementById('queue-bulk-bar');
  if (!bar) return;
  const count = selectedQueueUsers.size;
  bar.style.display = count > 0 ? 'flex' : 'none';
  const label = document.getElementById('queue-bulk-count');
  if (label) label.textContent = count + ' selected';
}

function lockQueueSelectChecks() {
  const boxes = document.querySelectorAll('#user-buttons .user-select-check');
  const locked = boxes.length > 0 && selectedQueueUsers.size >= boxes.length - 1;
  boxes.forEach(function (box) {
    const blocked = locked && !box.checked;
    box.disabled = blocked;
    box.title = blocked ? QUEUE_KEEP_ONE_HINT : 'Select for removal';
  });
}

function removeSelectedQueueUsers() {
  const numbers = Array.from(selectedQueueUsers).sort((a, b) => a - b);
  if (numbers.length === 0) return;
  const total = document.querySelectorAll('#user-buttons .user-select-check').length;
  if (total > 0 && numbers.length >= total) {
    showStatus(QUEUE_KEEP_ONE_HINT, 'error');
    return;
  }
  if (!confirm('Remove ' + numbers.length + ' user(s) from queue?')) return;

  fetch('/remove-queue-users', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ user_numbers: numbers })
  })
    .then(response => response.json())
    .then(data => {
      if (data.success) {
        showStatus(data.message, 'success');
      } else {
        showStatus(data.error || 'Error removing users', 'error');
      }
      clearQueueSelection();
      loadInitialQueueData();
      var aqPanel = document.getElementById('auto-queue-panel');
      if (aqPanel && aqPanel.style.display !== 'none') {
        fetch('/auto-queue-scan-status')
          .then(function (r) { return r.json(); })
          .then(function (d) {
            renderAQList(d.candidates || []);
            updateAQStartWrap(d.candidates || []);
          }).catch(function () { });
      }
    })
    .catch(error => {
      console.error('Error removing users:', error);
      showStatus('Error removing users', 'error');
    });
}

function removeQueueUser(userIndex) {
  if (confirm('Are you sure you want to remove this user from queue?')) {
    fetch(`/remove-queue-user/${userIndex}`, { method: 'POST' })
      .then(response => response.json())
      .then(data => {
        if (data.success) {
          showStatus(data.message, 'success');
          loadInitialQueueData();
          // Refresh auto-queue list to reflect updated loaded status
          var aqPanel = document.getElementById('auto-queue-panel');
          if (aqPanel && aqPanel.style.display !== 'none') {
            fetch('/auto-queue-scan-status')
              .then(function (r) { return r.json(); })
              .then(function (d) {
                renderAQList(d.candidates || []);
                updateAQStartWrap(d.candidates || []);
              }).catch(function () { });
          }
        } else {
          showStatus(data.message, 'error');
        }
      })
      .catch(error => {
        console.error('Error removing user:', error);
        showStatus('Error removing user', 'error');
      });
  }
}

function spinInput(id, delta) {
  var el = document.getElementById(id);
  if (!el || el.disabled) return;
  var val = parseInt(el.value) || 0;
  var min = parseInt(el.min) || 1;
  var max = parseInt(el.max) || 9999;
  el.value = Math.min(max, Math.max(min, val + delta));
  el.dispatchEvent(new Event('change'));
}

function updateQueueSettings() {
  const tabThreshold = document.getElementById('tab-threshold-input').value;
  const minOverrideEnabledEl = document.getElementById('min-override-enabled');
  const minOverrideTabsEl = document.getElementById('min-override-tabs');
  const switchTabsEnabledEl = document.getElementById('switch-tabs-enabled');
  const persistQueueEnabledEl = document.getElementById('persist-queue-enabled');
  const minOverrideEnabled = !!(minOverrideEnabledEl && minOverrideEnabledEl.checked);
  if (minOverrideTabsEl) {
    minOverrideTabsEl.disabled = !minOverrideEnabled;
  }
  let minOverrideTabs = minOverrideTabsEl ? parseInt(minOverrideTabsEl.value || '1', 10) : 1;
  if (minOverrideTabs < 1) minOverrideTabs = 1;

  fetch('/update-queue-settings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      tab_threshold: parseInt(tabThreshold),
      min_override_enabled: minOverrideEnabled,
      min_override_tabs: minOverrideTabs,
      switch_tabs_enabled: !!(switchTabsEnabledEl && switchTabsEnabledEl.checked),
      persist_queue_enabled: !!(persistQueueEnabledEl && persistQueueEnabledEl.checked)
    })
  })
    .then(response => response.json())
    .then(data => {
      if (data.success) {
        showStatus('Queue settings updated', 'success');

        loadInitialQueueData();
      }
    })
    .catch(error => {
      console.error('Error updating settings:', error);
      showStatus('Error updating settings', 'error');
    });
}

function clearAllBrowsers() {
  if (confirm('Are you sure you want to clear all browsers from tracking?')) {
    fetch('/clear-all-browsers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    })
      .then(response => response.json())
      .then(data => {
        if (data.success) {
          showStatus(data.message, 'success');

          loadInitialQueueData();
        } else {
          showStatus(data.message || 'Error clearing browsers', 'error');
        }
      })
      .catch(error => {
        console.error('Error clearing browsers:', error);
        showStatus('Error clearing browsers', 'error');
      });
  }
}

window.skipSwitchTabsPhase = function () {
  fetch('/switch-tabs-skip', { method: 'POST' })
    .then(() => {
      showStatus('Switch check skipped', 'warning');
    })
    .catch(() => { });
}

function showQueueCompletionModal() {

  let modal = document.getElementById('queue-completion-modal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'queue-completion-modal';
    modal.className = 'queue-modal hidden';
    document.body.appendChild(modal);
  }

  modal.innerHTML = `
        <div class="queue-modal-content">
            <div class="queue-modal-header">
                <h3>Queue Processing Completed</h3>
            </div>
            <div class="queue-modal-body">
                <p>All users in the queue have been processed successfully!</p>
                <p>Would you like to clear the queue and keep only the current user?</p>
            </div>
            <div class="queue-modal-buttons">
                <button class="queue-modal-btn queue-modal-btn-primary" onclick="clearQueueExceptCurrent()">
                    Yes, Clear Queue
                </button>
                <button class="queue-modal-btn queue-modal-btn-secondary" onclick="closeQueueCompletionModal()">
                    No, Keep Queue
                </button>
            </div>
        </div>
    `;

  modal.classList.remove('hidden');

  showStatus('Queue processing completed!', 'success');

  modal.addEventListener('click', function (e) {
    if (e.target === modal) {
      closeQueueCompletionModal();
    }
  });
}

function closeQueueCompletionModal() {
  const modal = document.getElementById('queue-completion-modal');
  if (modal) {
    modal.classList.add('hidden');
  }
}

function confirmClearQueue() {
  showConfirmDialog(
    'Clear queue?',
    'All users except the current one will be removed from the queue.',
    clearQueueExceptCurrent
  );
}

function clearQueueExceptCurrent() {
  closeQueueCompletionModal();

  fetch('/clear-queue-except-current', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
  })
    .then(response => response.json())
    .then(data => {
      if (data.success) {
        showStatus(data.message, 'success');
        loadInitialQueueData();
      } else {
        showStatus(data.message || 'Error clearing queue', 'error');
      }
    })
    .catch(error => {
      console.error('Error clearing queue:', error);
      showStatus('Error clearing queue', 'error');
    });
}

function disableBrowser(browserNumber) {
  if (confirm(`Are you sure you want to disable Browser ${browserNumber}?`)) {
    fetch('/disable-browser', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        browser_number: browserNumber
      })
    })
      .then(response => response.json())
      .then(data => {
        if (data.success) {
          showStatus(`Browser ${browserNumber} disabled`, 'success');

          loadInitialQueueData();
        }
      })
      .catch(error => {
        console.error('Error disabling browser:', error);
        showStatus('Error disabling browser', 'error');
      });
  }
}

let currentQueueData = null;
let currentBrowserData = null;

let lastHintsChatIdRefreshed = null;

function beginHintsLoading() {
  try {
    const container = document.getElementById('hints-container');
    if (!container) return;
    if (!container.hasAttribute('data-prev-display')) {
      container.setAttribute('data-prev-display', container.style.display || '');
    }
    container.style.display = 'none';
    container.innerHTML = '';
  } catch (_) { }
}

function endHintsLoading() {
  try {
    const container = document.getElementById('hints-container');
    if (!container) return;
    const prev = container.getAttribute('data-prev-display') || '';
    container.style.display = prev;
    container.removeAttribute('data-prev-display');
  } catch (_) { }
}

async function refreshHintsByChatId(chatId, userIndex = null) {
  try {
    beginHintsLoading();

    const res = await fetch('/get-hints', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        user_index: userIndex
      })
    });
    const payload = await res.json();
    if (!payload || !payload.success) return;
    lastHintsChatIdRefreshed = String(chatId);
    const personal = payload.personal || {};
    const general = payload.general || { hints: [], checkbox: '' };

    const personalKeys = Object.keys(personal).filter(k => k !== 'now' && k !== 'checkbox');
    const activePersonal = personal.checkbox && personalKeys.includes(personal.checkbox) ? personal.checkbox : '';
    const activeGeneral = general.checkbox || '';
    let currentMode = localStorage.getItem('sortMode') || 'usage';

    const totalHintsCount = (activePersonal ? 1 : 0) + personalKeys.length + (Array.isArray(general.hints) ? general.hints.length : 0);
    if (totalHintsCount === 0) {
      try {

        if (userIndex !== null) {
          const userContainers = document.querySelectorAll('.user-container');
          userContainers.forEach(userContainer => {
            const userBtn = userContainer.querySelector('.user-btn');
            if (userBtn) {

              let currentUserIndex;
              if (userBtn.hasAttribute('data-user-index')) {
                currentUserIndex = parseInt(userBtn.getAttribute('data-user-index'));
              } else {

                currentUserIndex = parseInt(userBtn.textContent.trim());
              }

              if (currentUserIndex === userIndex) {
                const activeHintDisplay = userContainer.querySelector('.active-hint-display');
                if (activeHintDisplay) {
                  activeHintDisplay.remove();
                }
              }
            }
          });
        }
      } catch (_) { }

      const container = document.getElementById('hints-container');
      if (container) {
        container.remove();
      }
      endHintsLoading();
      return;
    }

    let container = document.getElementById('hints-container');
    if (!container) {

      let chatSection = document.querySelector('.chat-section');
      if (!chatSection) {
        chatSection = document.createElement('div');
        chatSection.className = 'chat-section';
        document.body.appendChild(chatSection);
      }
      container = document.createElement('div');
      container.id = 'hints-container';
      container.className = 'hints-container';
      chatSection.appendChild(container);
    }

    container.innerHTML = '';

    let html = '';
    if (totalHintsCount >= 2) {
      html += `
            <div class="sort-buttons">
                <button onclick="switchSortMode('usage')" class="sort-btn ${currentMode === 'usage' ? 'active' : ''}">
                    <svg width="24" height="24" viewBox="0 0 16 16" xmlns="http://www.w3.org/2000/svg" fill="#000000" class="bi bi-sort-numeric-down-alt">
                        <g id="SVGRepo_iconCarrier">
                            <path fill-rule="evenodd" clip-rule="evenodd" d="M11.36 7.098c-1.137 0-1.708-.657-1.762-1.278h1.004c.058.223.343.45.773.45.824 0 1.164-.829 1.133-1.856h-.059c-.148.39-.57.742-1.261.742-.91 0-1.72-.613-1.72-1.758 0-1.148.848-1.836 1.973-1.836 1.09 0 2.063.637 2.063 2.688 0 1.867-.723 2.848-2.145 2.848zm.062-2.735c.504 0 .933-.336.933-.972 0-.633-.398-1.008-.94-1.008-.52 0-.927.375-.927 1 0 .64.418.98.934.98z"/>
                            <path d="M12.438 8.668V14H11.39V9.684h-.051l-1.211.859v-.969l1.262-.906h1.046zM4.5 2.5a.5.5 0 0 0-1 0v9.793l-1.146-1.147a.5.5 0 0 0-.708.708l2 1.999.007.007a.497.497 0 0 0 .7-.006l2-2a.5.5 0 0 0-.707-.708L4.5 12.293V2.5z"/>
                        </g>
                    </svg>
                </button>
                <button onclick="switchSortMode('time')" class="sort-btn ${currentMode === 'time' ? 'active' : ''}">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" stroke="#000000" stroke-width="0.00024">
                        <g id="SVGRepo_iconCarrier">
                            <path fill-rule="evenodd" clip-rule="evenodd" d="M1.25 7C1.25 6.58579 1.58579 6.25 2 6.25H10C10.4142 6.25 10.75 6.58579 10.75 7C10.75 7.41421 10.4142 7.75 10 7.75H2C1.58579 7.75 1.25 7.41421 1.25 7ZM17 7.75C14.6528 7.75 12.75 9.65279 12.75 12C12.75 14.3472 14.6528 16.25 17 16.25C19.3472 16.25 21.25 14.3472 21.25 12C21.25 9.65279 19.3472 7.75 17 7.75ZM11.25 12C11.25 8.82436 13.8244 6.25 17 6.25C20.1756 6.25 22.75 8.82436 22.75 12C22.75 15.1756 20.1756 17.75 17 17.75C13.8244 17.75 11.25 15.1756 11.25 12ZM17 9.25C17.4142 9.25 17.75 9.58579 17.75 10V11.5664L18.5668 12.5088C18.838 12.8218 18.8042 13.2955 18.4912 13.5668C18.1782 13.838 17.7045 13.8042 17.4332 13.4912L16.4332 12.3374C16.3151 12.201 16.25 12.0266 16.25 11.8462V10C16.25 9.58579 16.5858 9.25 17 9.25ZM1.25 12C1.25 11.5858 1.58579 11.25 2 11.25H8C8.41421 11.25 8.75 11.5858 8.75 12C8.75 12.4142 8.41421 12.75 8 12.75H2C1.58579 12.75 1.25 12.4142 1.25 12ZM1.25 17C1.25 16.5858 1.58579 16.25 2 16.25H10C10.4142 16.25 10.75 16.5858 10.75 17C10.75 17.4142 10.4142 17.75 10 17.75H2C1.58579 17.75 1.25 17.4142 1.25 17Z" fill="#000000"/>
                        </g>
                    </svg>
                </button>
            </div>`;
    }
    html += `
            <div class="hints-wrapper">`;
    if (activePersonal) {
      html += `
            <div class="hint-item active">
                <div class="hint-wrapper">
                    <input type="checkbox" id="checkbox-personal-${activePersonal}" checked class="hint-checkbox" onchange="updateHintCheckbox('${payload.chat_id}', '${activePersonal}', 'update', 'personal', ${userIndex !== null ? userIndex : 'null'})">
                    <label for="checkbox-personal-${activePersonal}" class="hint-label">${activePersonal}</label>
                    <button class="hint-delete-btn" onclick="deleteHint('${payload.chat_id}', '${activePersonal}', 'personal', ${userIndex !== null ? userIndex : 'null'})" aria-label="Delete personal hint"></button>
                </div>
            </div>`;
    }
    personalKeys.filter(k => k !== activePersonal).forEach(h => {
      html += `
            <div class="hint-item">
                <div class="hint-wrapper">
                    <input type="checkbox" id="checkbox-personal-${h}" class="hint-checkbox" onchange="updateHintCheckbox('${payload.chat_id}', '${h}', 'update', 'personal', ${userIndex !== null ? userIndex : 'null'})">
                    <label for="checkbox-personal-${h}" class="hint-label">${h}</label>
                    <button class="hint-delete-btn" onclick="deleteHint('${payload.chat_id}', '${h}', 'personal', ${userIndex !== null ? userIndex : 'null'})" aria-label="Delete personal hint"></button>
                </div>
            </div>`;
    });
    const generalHints = Array.isArray(general.hints) ? general.hints : [];
    generalHints.forEach(h => {
      const isChecked = activeGeneral && h === activeGeneral;
      html += `
            <div class="hint-item general-hint ${isChecked ? 'active' : ''}">
                <div class="hint-wrapper">
                    <input type="checkbox" id="checkbox-general-${h}" ${isChecked ? 'checked' : ''} class="hint-checkbox" onchange="updateHintCheckbox('${payload.chat_id}', '${h}', 'update', 'general', ${userIndex !== null ? userIndex : 'null'})">
                    <label for="checkbox-general-${h}" class="hint-label general">${h}</label>
                    <button class="hint-delete-btn" onclick="deleteHint('${payload.chat_id}', '${h}', 'general', ${userIndex !== null ? userIndex : 'null'})" aria-label="Delete general hint"></button>
                </div>
            </div>`;
    });
    html += '</div>';
    container.innerHTML = html;

    const deleteBtnSvg = `
        <svg xmlns="http://www.w3.org/2000/svg" x="0px" y="0px" width="32" height="32" viewBox="0 0 64 64">
          <rect width="48" height="10" x="7" y="7" fill="#f9e3ae" rx="2" ry="2"></rect>
          <rect width="36" height="4" x="13" y="55" fill="#f9e3ae" rx="2" ry="2"></rect>
          <path fill="#c2cde7" d="M47 55L15 55 10 17 52 17 47 55z"></path>
          <path fill="#ced8ed" d="M25 55L15 55 10 17 24 17 25 55z"></path>
          <path fill="#b5c4e0" d="M11,17v2a3,3 0,0,0 3,3H38L37,55H47l5-38Z"></path>
          <path fill="#8d6c9f" d="M16 10a1 1 0 0 0-1 1v2a1 1 0 0 0 2 0V11A1 1 0 0 0 16 10zM11 10a1 1 0 0 0-1 1v2a1 1 0 0 0 2 0V11A1 1 0 0 0 11 10zM21 10a1 1 0 0 0-1 1v2a1 1 0 0 0 2 0V11A1 1 0 0 0 21 10zM26 10a1 1 0 0 0-1 1v2a1 1 0 0 0 2 0V11A1 1 0 0 0 26 10zM31 10a1 1 0 0 0-1 1v2a1 1 0 0 0 2 0V11A1 1 0 0 0 31 10zM36 10a1 1 0 0 0-1 1v2a1 1 0 0 0 2 0V11A1 1 0 0 0 36 10zM41 10a1 1 0 0 0-1 1v2a1 1 0 0 0 2 0V11A1 1 0 0 0 41 10zM46 10a1 1 0 0 0-1 1v2a1 1 0 0 0 2 0V11A1 1 0 0 0 46 10zM51 10a1 1 0 0 0-1 1v2a1 1 0 0 0 2 0V11A1 1 0 0 0 51 10z"></path>
          <path fill="#8d6c9f" d="M53,6H9A3,3 0,0,0 6,9v6a3,3 0,0,0 3,3c0,.27 4.89 36.22 4.89 36.22A3 3 0,0,0 15,60H47a3,3 0,0,0 1.11 -5.78l2.28 -17.3a1 1 0,0,0 .06 -.47L52.92 18H53a3,3 0,0,0 3 -3V9A3,3 0,0,0 53,6ZM24.59 18l5 5 -4.78 4.78a1 1 0,1,0 1.41 1.41L31 24.41 37.59 31 31 37.59l-7.29 -7.29h0l-5.82 -5.82a1 1 0,0,0-1.41 1.41L21.41 31l-7.72 7.72L12.33 27.08 21.41 18Zm16 0 3.33 3.33a1 1 0,0,0 1.41-1.41L43.41 18h7.17L39 29.59 32.41 23l5-5Zm-11 21L23 45.59l-5.11 -5.11a1 1 0,0,0 -1.41 1.41L21.59 47l-5.86 5.86L14.2 41.22l8.8-8.8Zm7.25 4.42L32.41 39 39 32.41l5.14 5.14a1 1 0,0,0 1.41-1.41L40.41 31 47 24.41l2.67 2.67 -1.19 9L38.3 46.28h0L31 53.59 24.41 47 31 40.41l4.42 4.42a1 1 0,0,0 1.41-1.41ZM23 48.41 28.59 54H17.41Zm16 0L44.59 54H33.41ZM40.41 47 48 39.37 46.27 52.86ZM50 24.58 48.41 23l2.06 -2.06Zm-19-3L27.41 18h7.17Zm-19.47 -.64L13.59 23 12 24.58Zm3.47 .64L11.41 18h7.17ZM47 58H15a1,1 0,0,1 0 -2H47a1,1 0,0,1 0 2Zm7-43a1,1 0,0,1-1 1H9a1,1 0,0,1-1-1V9A3,3 0,0,1 9 8H53a1,1 0,0,1 1 1Z"></path>
        </svg>`;
    container.querySelectorAll('.hint-delete-btn').forEach(btn => {
      if (!btn.innerHTML || btn.innerHTML.trim() === '') {
        btn.innerHTML = deleteBtnSvg;
      }
    });
    try { switchSortMode(currentMode); } catch (_) { }
    endHintsLoading();
  } catch (_) { }
}

function getHintAdjustmentFromText(activeHint) {
  if (!activeHint || typeof activeHint !== 'string') return 0;
  const trimmed = activeHint.trim();
  if (trimmed.length === 0) return 0;
  const parts = trimmed.split(/\s+/);
  if (parts.length < 2) return 0;
  const secondToken = parts[1] || '';
  const match = secondToken.match(/\d+/);
  if (!match) return 0;
  const value = parseInt(match[0], 10);
  return Number.isFinite(value) && value > 0 ? value : 0;
}

function getActiveHintAdjustmentFromDOM() {
  try {
    const hintsContainer = document.getElementById('hints-container');
    if (!hintsContainer) return 0;
    let labelEl = hintsContainer.querySelector('.hint-item.active .hint-label');
    if (!labelEl) {
      const checked = hintsContainer.querySelector('.hint-checkbox:checked');
      if (checked) {
        labelEl = checked.nextElementSibling;
      }
    }
    if (!labelEl) return 0;
    const text = labelEl.textContent || '';
    return getHintAdjustmentFromText(text);
  } catch (_) {
    return 0;
  }
}

function silentlyRefreshAQList() {
  var panel = document.getElementById('auto-queue-panel');
  if (!panel || panel.style.display === 'none') return;
  fetch('/auto-queue-scan-status')
    .then(function (r) { return r.json(); })
    .then(function (data) {
      renderAQList(data.candidates || []);
      if (data.candidates && data.candidates.length > 0) {
        updateAQStartWrap(data.candidates);
      }
    }).catch(function () { });
}

function updateQueueStatus(queueData = null, browserData = null) {
  silentlyRefreshAQList();
  const data = queueData || currentQueueData;
  const browserInfo = browserData || currentBrowserData;

  if (!data) return;

  checkQueueCompletion(data);

  if (browserInfo) {
    data.browser_tab_counts = browserInfo.browser_tab_counts;
    data.queue_settings = browserInfo.queue_settings;
  }

  if (queueData) {
    currentQueueData = JSON.parse(JSON.stringify(queueData));
  }
  if (browserData) {
    currentBrowserData = JSON.parse(JSON.stringify(browserData));
  }

  const statusDiv = document.getElementById('queue-status');
  const userButtonsDiv = document.getElementById('user-buttons');
  const browserStatusDiv = document.getElementById('browser-status');
  const browserSettingsDiv = document.getElementById('browser-settings');

  const startBtn = document.querySelector('.queue-start-btn');
  const stopBtn = document.querySelector('.queue-stop-btn');

  try { updateQueueScheduleInfo(data.scheduled_start); } catch (_) { }

  if (browserSettingsDiv) {
    const currentInput = browserSettingsDiv.querySelector('#tab-threshold-input');
    const currentThreshold = data.queue_settings?.tab_threshold || 25;

    if (!currentInput || parseInt(currentInput.value) !== currentThreshold) {

      const activeElement = document.activeElement;
      const isInputFocused = activeElement && activeElement.id === 'tab-threshold-input';

      if (!isInputFocused) {
        const minEnabled = !!data.queue_settings?.min_override_enabled;
        const minTabs = parseInt(data.queue_settings?.min_override_tabs || 5);
        const switchTabsEnabled = !!data.queue_settings?.switch_tabs_enabled;
        let settingsHtml = `
                        <div class="browser-settings-header">Browser Settings</div>
                        <div class="setting-row setting-row-inline">
                            <input type="checkbox" class="hint-checkbox" disabled style="visibility:hidden">
                            <span class="setting-label">Upper tabs limit</span>
                            <div class="spin-wrap">
                                <button class="spin-btn" onclick="spinInput('tab-threshold-input',-1)">&#8722;</button>
                                <input type="number" id="tab-threshold-input" class="setting-input"
                                       value="${currentThreshold}"
                                       onchange="updateQueueSettings()" min="1" max="100">
                                <button class="spin-btn" onclick="spinInput('tab-threshold-input',1)">&#43;</button>
                            </div>
                        </div>
                        <div class="setting-row setting-row-inline">
                            <input type="checkbox" id="min-override-enabled" class="hint-checkbox" ${minEnabled ? 'checked' : ''} onchange="updateQueueSettings()">
                            <label for="min-override-enabled" class="setting-label">Lower tabs limit</label>
                            <div class="spin-wrap">
                                <button class="spin-btn" onclick="spinInput('min-override-tabs',-1)" ${minEnabled ? '' : 'disabled'}>&#8722;</button>
                                <input type="number" id="min-override-tabs" class="setting-input" value="${minTabs}" min="1" max="100" ${minEnabled ? '' : 'disabled'} onchange="updateQueueSettings()">
                                <button class="spin-btn" onclick="spinInput('min-override-tabs',1)" ${minEnabled ? '' : 'disabled'}>&#43;</button>
                            </div>
                        </div>
                        <div class="setting-row switch-tabs-row setting-row-inline">
                            <input type="checkbox" id="switch-tabs-enabled" class="hint-checkbox" ${switchTabsEnabled ? 'checked' : ''} onchange="updateQueueSettings()">
                            <label for="switch-tabs-enabled" class="setting-label">Switch tabs</label>
                        </div>

                        <div id="switch-tabs-status-inline" class="switch-tabs-inline"></div>
                        <div class="setting-row clear-buttons">
                            <button class="clear-queue-btn" onclick="confirmClearQueue()">Clear queue</button>
                            <button class="clear-browsers-btn" onclick="clearAllBrowsers()">Clear all browsers</button>
                        </div>
                    `;
        browserSettingsDiv.innerHTML = settingsHtml;
      }
    }

    browserSettingsDiv.style.display = data.queue_mode_enabled ? 'block' : 'none';

    try {
      const switchRow = browserSettingsDiv.querySelector('.switch-tabs-row');
      let inlineContainer = browserSettingsDiv.querySelector('#switch-tabs-status-inline');
      if (!inlineContainer) {
        inlineContainer = document.createElement('div');
        inlineContainer.id = 'switch-tabs-status-inline';
        inlineContainer.className = 'switch-tabs-inline';
      }
      if (switchRow && inlineContainer.previousElementSibling !== switchRow) {
        switchRow.insertAdjacentElement('afterend', inlineContainer);
      }
    } catch (_) { }
  }
  if (browserStatusDiv) {
    browserStatusDiv.style.display = data.queue_mode_enabled ? 'block' : 'none';
  }

  let browserListDiv = document.getElementById('browser-list');
  if (!browserListDiv && browserStatusDiv) {
    browserListDiv = document.createElement('div');
    browserListDiv.id = 'browser-list';
    browserStatusDiv.appendChild(browserListDiv);
  }
  if (browserListDiv) {
    const threshold = data.queue_settings?.tab_threshold || 25;
    const browsers = data.browser_tab_counts || {};

    let hintAdjustment = 0;
    const domAdjPrimary = getActiveHintAdjustmentFromDOM();
    if (Number.isFinite(domAdjPrimary) && domAdjPrimary > 0) {
      hintAdjustment = domAdjPrimary;
    } else {

      if (data.queue_mode_enabled && data.users && data.users.length > 0) {
        const currentUser = data.users[data.current_user];
        if (currentUser && currentUser.active_hint) {
          const fromHint = getHintAdjustmentFromText(currentUser.active_hint);
          if (Number.isFinite(fromHint) && fromHint > 0) {
            hintAdjustment = fromHint;
          }
        }
      }

      if (!(Number.isFinite(hintAdjustment) && hintAdjustment > 0)) {
        if (browserInfo && typeof browserInfo.hint_adjustment === 'number') {
          hintAdjustment = browserInfo.hint_adjustment;
        } else if (data.browser_data && typeof data.browser_data.hint_adjustment === 'number') {
          hintAdjustment = data.browser_data.hint_adjustment;
        } else if (data.hint_adjustment && typeof data.hint_adjustment === 'number') {
          hintAdjustment = data.hint_adjustment;
        } else if (data.queue_data && typeof data.queue_data.hint_adjustment === 'number') {
          hintAdjustment = data.queue_data.hint_adjustment;
        } else if (currentBrowserData && typeof currentBrowserData.hint_adjustment === 'number') {
          hintAdjustment = currentBrowserData.hint_adjustment;
        }
      }
    }

    if (Object.keys(browsers).length === 0) {
      const noBrowsersContent = '<div class="no-browsers">No browser data received yet<br><small>Please wait or reload your browser tabs...</small></div>';
      if (browserListDiv.innerHTML !== noBrowsersContent) {
        browserListDiv.innerHTML = noBrowsersContent;
      }
    } else {
      let browserHtml = '';

      Object.keys(browsers)
        .map(num => parseInt(num))
        .sort((a, b) => a - b)
        .forEach(browserNum => {
          const currentTabCount = browsers[browserNum];

          let effectiveAdjustment = hintAdjustment;
          if (!Number.isFinite(effectiveAdjustment) || effectiveAdjustment === 0) {
            const domAdj = getActiveHintAdjustmentFromDOM();
            if (Number.isFinite(domAdj) && domAdj > 0) {
              effectiveAdjustment = domAdj;
            }
          }
          const adjustedTabCount = currentTabCount + (Number.isFinite(effectiveAdjustment) ? effectiveAdjustment : 0);

          let tabClass = '';
          if (adjustedTabCount > threshold) tabClass = 'danger';
          else if (adjustedTabCount === threshold || adjustedTabCount >= threshold * 0.8) tabClass = 'warning';

          let currentTabClass = '';
          if (currentTabCount > threshold) currentTabClass = 'danger';
          else if (currentTabCount === threshold || currentTabCount >= threshold * 0.8) currentTabClass = 'warning';

          const minEnabled = !!data.queue_settings?.min_override_enabled;
          const minTabs = parseInt(data.queue_settings?.min_override_tabs || 5);
          if (minEnabled && currentTabCount <= minTabs) {
            currentTabClass = 'lowlimit';
          }

          let displayContent;
          if ((Number.isFinite(effectiveAdjustment) ? effectiveAdjustment : 0) > 0) {
            displayContent = `
                                <span class="tab-count ${currentTabClass}">${currentTabCount}</span>
                                <span class="arrow">→</span>
                                <span class="tab-count ${tabClass}">${adjustedTabCount}</span>
                            `;
          } else {
            displayContent = `<span class=\"tab-count ${currentTabClass}\">${currentTabCount}</span>`;
          }

          browserHtml += `
                            <div class="browser-item">
                                <span class="browser-name">Browser ${browserNum}:</span>
                                <div class="browser-tabs-container">${displayContent}</div>
                                <button class="browser-close-btn" onclick="disableBrowser(${browserNum})" title="Off browser">✕</button>
                            </div>
                        `;
        });

      if (browserListDiv.innerHTML !== browserHtml) {
        browserListDiv.innerHTML = browserHtml;
      }

      try {
        const status = (data.status && data.status.switch_tabs) ? data.status.switch_tabs : {};

        let statusContainer = document.getElementById('switch-tabs-status-inline');
        if (!statusContainer) {
          statusContainer = document.getElementById('switch-tabs-status');
          if (!statusContainer) {
            statusContainer = document.createElement('div');
            statusContainer.id = 'switch-tabs-status';
            browserStatusDiv.appendChild(statusContainer);
          }
        }
        const enabled = !!data.queue_settings?.switch_tabs_enabled;
        statusContainer.style.display = enabled ? 'block' : 'none';
        if (enabled) {
          function buildPhaseBlock(phaseKey, title, isActive) {
            const browsersKeys = Object.keys(browsers).map(n => String(n));
            const phase = status && status[phaseKey] ? status[phaseKey] : null;
            const expected = (phase && Array.isArray(phase.expected)) ? phase.expected.slice().sort((a, b) => parseInt(a) - parseInt(b)) : browsersKeys.slice().sort((a, b) => parseInt(a) - parseInt(b));
            const results = (phase && phase.results) ? phase.results : {};
            const items = expected.map(k => {
              let cls = 'none';
              if (isActive) {
                cls = (results[k] === true) ? 'success' : (results[k] === false ? 'error' : 'pending');
              } else {
                if (results[k] === true) cls = 'success';
                else if (results[k] === false) cls = 'error';
                else cls = 'none';
              }
              return `<div class="user-screenshot-status ${cls}"><span class="user-number">B${k}</span></div>`;
            }).join('');
            return `
                        <div class="queue-status-item full-width">
                          <span class="queue-status-label">${title}:</span>
                          <div class="screenshots-status-grid">${items}</div>
                        </div>`;
          }
          const activePhase = (status && status.active) ? String(status.active) : null;

          const stateSignature = JSON.stringify({
            enabled,
            active: activePhase,
            first: {
              exp: (status && status.first && Array.isArray(status.first.expected)) ? status.first.expected.slice().sort((a, b) => parseInt(a) - parseInt(b)) : Object.keys(browsers).map(String).sort((a, b) => parseInt(a) - parseInt(b)),
              res: (status && status.first && status.first.results) ? status.first.results : {}
            },
            last: {
              exp: (status && status.last && Array.isArray(status.last.expected)) ? status.last.expected.slice().sort((a, b) => parseInt(a) - parseInt(b)) : Object.keys(browsers).map(String).sort((a, b) => parseInt(a) - parseInt(b)),
              res: (status && status.last && status.last.results) ? status.last.results : {}
            }
          });

          if (statusContainer.getAttribute('data-state') !== stateSignature) {
            const html = `
                        ${buildPhaseBlock('last', 'Switch to last tab', activePhase === 'last')}
                        <div style="display:flex; justify-content:center; margin: 6px 0;">
                          <button class="skip-switch-btn-neutral" onclick="skipSwitchTabsPhase()">Skip</button>
                        </div>
                        ${buildPhaseBlock('first', 'Switch to first tab', activePhase === 'first')}
                      `;
            statusContainer.innerHTML = html;
            statusContainer.setAttribute('data-state', stateSignature);
          }
        } else {
          if (statusContainer.innerHTML !== '') {
            statusContainer.innerHTML = '';
            statusContainer.removeAttribute('data-state');
          }
        }
      } catch (e) { }
    }
  }

  if (statusDiv && data.queue_mode_enabled) {
    let statusHTML = '';

    const generateScreenshotsHTML = (users, currentUserIndex) => {
      let screenshotsHTML = '';
      users.forEach((user, index) => {
        const status = user.screenshot_status || 'none';
        const isCurrent = index === currentUserIndex;
        let className = '';

        switch (status) {
          case 'success':
            className = 'success';
            break;
          case 'failed':
            className = 'error';
            break;
          case 'pending':
            className = 'pending';
            break;
          default:
            className = 'none';
        }

        screenshotsHTML += `
                    <div class="user-screenshot-status ${isCurrent ? 'current' : ''} ${className}">
                        <span class="user-number">U${user.user_number}</span>
                    </div>
                `;
      });
      return screenshotsHTML;
    };

    if (data.queue_running) {
      const currentUser = data.users[data.current_user] || {};
      const threshold = data.queue_settings?.tab_threshold;
      const browsers = data.browser_tab_counts || {};

      let hintAdjustment = 0;
      const domAdj2 = getActiveHintAdjustmentFromDOM();
      if (Number.isFinite(domAdj2) && domAdj2 > 0) {
        hintAdjustment = domAdj2;
      } else {

        if (data.queue_mode_enabled && data.users && data.users.length > 0) {
          const currentUserForHint = data.users[data.current_user];
          if (currentUserForHint && currentUserForHint.active_hint) {
            const fromHint = getHintAdjustmentFromText(currentUserForHint.active_hint);
            if (Number.isFinite(fromHint) && fromHint > 0) {
              hintAdjustment = fromHint;
            }
          }
        }

        if (!(Number.isFinite(hintAdjustment) && hintAdjustment > 0)) {
          if (browserInfo && typeof browserInfo.hint_adjustment === 'number') {
            hintAdjustment = browserInfo.hint_adjustment;
          } else if (data.browser_data && typeof data.browser_data.hint_adjustment === 'number') {
            hintAdjustment = data.browser_data.hint_adjustment;
          } else if (data.hint_adjustment && typeof data.hint_adjustment === 'number') {
            hintAdjustment = data.hint_adjustment;
          } else if (data.queue_data && typeof data.queue_data.hint_adjustment === 'number') {
            hintAdjustment = data.queue_data.hint_adjustment;
          } else if (currentBrowserData && typeof currentBrowserData.hint_adjustment === 'number') {
            hintAdjustment = currentBrowserData.hint_adjustment;
          }
        }
      }

      let browsersReady = true;
      if (Object.keys(browsers).length > 0) {
        const minEnabled = !!data.queue_settings?.min_override_enabled;
        const minTabs = parseInt(data.queue_settings?.min_override_tabs || 5);

        let allUpperOk = true;
        let allLowerOk = minEnabled;

        for (const [, currentTabs] of Object.entries(browsers)) {
          const adjustedTabs = currentTabs + hintAdjustment;
          if (adjustedTabs > threshold) allUpperOk = false;
          if (minEnabled && currentTabs > minTabs) allLowerOk = false;
        }

        browsersReady = allUpperOk || (minEnabled && allLowerOk);
      }

      const totalPosts = browserInfo?.total_queue_posts || 0;
      const screenshotsHTML = generateScreenshotsHTML(data.users, data.current_user);

      statusHTML = `
                <div class="queue-status-header">Queue Processing Status</div>
                <div class="queue-status-grid">
                    <div class="queue-status-item">
                        <span class="queue-status-label">Current User</span>
                        <span class="queue-status-value">
                            <span class="queue-total-users">${data.current_user + 1}/${data.total_users}</span>
                        </span>
                    </div>
                    ${totalPosts > 0 ? `
                    <div class="queue-status-item">
                        <span class="queue-status-label">Total Posts</span>
                        <span class="queue-status-value">
                            <span class="queue-total-posts">${totalPosts}</span>
                        </span>
                    </div>` : ''}
                    <div class="queue-status-item">
                        <span class="queue-status-label">Browsers Ready</span>
                        <span class="queue-status-value">
                            <span class="queue-status-icon ${browsersReady ? 'success' : 'error'}">
                                ${browsersReady ? '✓' : '✗'}
                            </span>
                        </span>
                    </div>
                    ${screenshotsHTML ? `
                    <div class="queue-status-item full-width">
                        <span class="queue-status-label">Screenshots Status</span>
                        <div class="screenshots-status-grid">
                            ${screenshotsHTML}
                        </div>
                    </div>` : ''}
                </div>
            `;

      if (startBtn && !startBtn.disabled) {
        startBtn.disabled = true;
        startBtn.style.opacity = '0.5';
      }
      if (stopBtn && stopBtn.disabled) {
        stopBtn.disabled = false;
        stopBtn.style.opacity = '1';
      }
    } else {
      const totalPosts = browserInfo?.total_queue_posts || 0;
      const screenshotsHTML = generateScreenshotsHTML(data.users, -1);

      statusHTML = `
                    <div class="queue-status-header">Queue Status</div>
                    <div class="queue-status-grid">
                        <div class="queue-status-item">
                            <span class="queue-status-label">Status</span>
                            <span class="queue-status-value">
                                <span style="color: #ccc;">${data.total_users} loaded</span>
                            </span>
                        </div>
                        ${totalPosts > 0 ? `
                        <div class="queue-status-item">
                            <span class="queue-status-label">Total Posts</span>
                            <span class="queue-status-value">
                                <span class="queue-total-posts">${totalPosts}</span>
                            </span>
                        </div>` : ''}
                        ${screenshotsHTML ? `
                        <div class="queue-status-item full-width">
                            <span class="queue-status-label">Screenshots Status</span>
                            <div class="screenshots-status-grid">
                                ${screenshotsHTML}
                            </div>
                        </div>` : ''}
                    </div>
                `;

      if (startBtn && (startBtn.disabled !== (data.total_users === 0))) {
        startBtn.disabled = data.total_users === 0;
        startBtn.style.opacity = data.total_users === 0 ? '0.5' : '1';
      }
      if (stopBtn && !stopBtn.disabled) {
        stopBtn.disabled = true;
        stopBtn.style.opacity = '0.5';
      }
    }

    if (statusDiv.innerHTML !== statusHTML) {
      statusDiv.innerHTML = statusHTML;
      try {
        if (document.getElementById('queue-dropdown')?.classList.contains('show')) {
          restoreQueueDropdownScroll();
        }
      } catch (_) { }
    }
  }

  if (userButtonsDiv && data.queue_mode_enabled && data.users && data.users.length > 0) {
    const currentActiveUser = data.current_user;
    const canDelete = data.users.length > 1;

    const stateHash = JSON.stringify({
      users: data.users.map(u => ({
        user_number: u.user_number,
        nickname: u.nickname,
        status: u.status,
        active_hint: u.active_hint
      })),
      current_user: currentActiveUser,
      can_delete: canDelete,
      skip_chat_id: data.skip_chat_id || null
    });

    if (userButtonsDiv.getAttribute('data-state-hash') === stateHash) {

      if (userButtonsDiv.querySelectorAll('.queue-user-item').length > 0) {
        updateDragAndDropListeners();
      }
      return;
    }

    let newUserButtonsHTML = '';
    data.users.forEach((user, index) => {
      const activeClass = (index === currentActiveUser && !data.skip_chat_id) ? ' active' : '';
      const completedClass = user.status === 'completed' ? ' completed' : '';
      const processingClass = user.status === 'processing' ? ' processing' : '';
      const deleteButtonDisabled = !canDelete ? ' disabled' : '';
      const deleteButtonStyle = !canDelete ? ' style="opacity: 0.3; cursor: not-allowed;"' : '';
      const deleteOnClick = canDelete ? ` onclick="removeQueueUser(${index})"` : '';

      let activeHintDisplay = '';
      if (user.active_hint) {
        activeHintDisplay = ` <span class="active-hint-display">[${user.active_hint}]</span>`;
      }

      const userNumber = user.user_number || (index + 1);
      const selectedAttr = selectedQueueUsers.has(userNumber) ? ' checked' : '';

      newUserButtonsHTML += `
                    <div class="user-container queue-user-item" data-user-index="${index}">
                        <input type="checkbox" class="user-select-check" data-user-number="${userNumber}"${selectedAttr} title="Select for removal" onchange="toggleQueueUserSelection(${userNumber}, this)">
                        <button class="user-btn${activeClass}${completedClass}${processingClass}" onclick="switchToUser(${index})" data-user-index="${index}">
                            ${user.user_number || (index + 1)}
                        </button>
                        <span class="user-nickname">${(user.nickname ? user.nickname.split(' ')[0] : 'Unknown')}${activeHintDisplay}</span>
                        <button class="user-delete-btn${deleteButtonDisabled}"${deleteOnClick} title="${canDelete ? 'Remove ' + (user.nickname || 'User ' + (index + 1)) : 'Cannot remove last user'}"${deleteButtonStyle}>×</button>
                    </div>
                `;
    });

    userButtonsDiv.innerHTML = newUserButtonsHTML;
    userButtonsDiv.setAttribute('data-state-hash', stateHash);
    try { updateDragAndDropListeners(); } catch (_) { }
    try { syncQueueSelection(data.users); } catch (_) { }

    try {
      if (document.getElementById('queue-dropdown')?.classList.contains('show')) {
        restoreQueueDropdownScroll();
      }
    } catch (_) { }

    try {
      if (data.skip_chat_id && data.skip_chat_id !== lastHintsChatIdRefreshed) {
        refreshHintsByChatId(data.skip_chat_id, null);
      } else {
        const activeUser = data.users && typeof currentActiveUser === 'number' ? data.users[currentActiveUser] : null;
        const activeChatId = activeUser ? activeUser.chat_id : null;
        if (activeChatId) {
          const targetId = String(activeChatId);
          if (targetId !== lastHintsChatIdRefreshed) {
            refreshHintsByChatId(targetId, currentActiveUser);
          }
        }
      }
    } catch (_) { }
  } else if (userButtonsDiv && data.queue_mode_enabled && (!data.users || data.users.length === 0)) {
    try { syncQueueSelection([]); } catch (_) { }
    const noUsersContent = '<div style="color: #ccc; text-align: center; padding: 10px; font-style: italic;">No users in queue</div>';
    if (userButtonsDiv.innerHTML !== noUsersContent) {
      userButtonsDiv.innerHTML = noUsersContent;
    }
  } else if (userButtonsDiv && !data.queue_mode_enabled) {
    try { syncQueueSelection([]); } catch (_) { }
    userButtonsDiv.style.display = 'none';
    if (userButtonsDiv.innerHTML !== '') {
      userButtonsDiv.innerHTML = '';
    }
  }

  const queueToggleBtn = document.querySelector('.queue-toggle-btn');
  const queueModeToggle = document.querySelector('.queue-mode-toggle');
  const actionButtons = document.getElementById('queue-action-buttons');
  const queueStatus = document.getElementById('queue-status');
  const userButtons = document.getElementById('user-buttons');

  if (queueToggleBtn) {
    const _arrow = document.getElementById('queue-dropdown')?.classList.contains('show') ? '▲' : '▼';
    const newInnerHTML = `Q ${data.queue_mode_enabled ? 'ON' : 'OFF'} <span>${_arrow}</span>`;
    if (queueToggleBtn.innerHTML !== newInnerHTML) {
      queueToggleBtn.innerHTML = newInnerHTML;
    }
    if (data.queue_mode_enabled && !queueToggleBtn.classList.contains('active')) {
      queueToggleBtn.classList.add('active');
    } else if (!data.queue_mode_enabled && queueToggleBtn.classList.contains('active')) {
      queueToggleBtn.classList.remove('active');
    }
  }

  if (queueModeToggle) {
    if (data.queue_mode_enabled && !queueModeToggle.classList.contains('active')) {
      queueModeToggle.classList.add('active');
    } else if (!data.queue_mode_enabled && queueModeToggle.classList.contains('active')) {
      queueModeToggle.classList.remove('active');
    }
  }

  if (actionButtons) {
    const targetDisplay = data.queue_mode_enabled ? 'flex' : 'none';
    if (actionButtons.style.display !== targetDisplay) {
      actionButtons.style.display = targetDisplay;
    }
  }

  if (queueStatus) {
    const targetDisplay = data.queue_mode_enabled ? 'block' : 'none';
    if (queueStatus.style.display !== targetDisplay) {
      queueStatus.style.display = targetDisplay;
    }
  }

  if (userButtons) {
    const targetDisplay = data.queue_mode_enabled ? 'block' : 'none';
    if (userButtons.style.display !== targetDisplay) {
      userButtons.style.display = targetDisplay;
    }
  }

}

function switchAutoDelete() {
  var copyButton = document.getElementsByClassName('button3')[0];
  copyButton.classList.add('animate');
  setTimeout(function () {
    copyButton.classList.remove('animate');
  }, 200);
  fetch('/switch-auto-delete', { method: 'POST' })
    .then(response => response.json())
    .then(data => {
      var element = document.getElementById('delete-status');
      if (data.message) {
        element.textContent = data.message;
        element.classList.add('show');
        element.style.animation = 'slide-up 0.5s forwards';
        setTimeout(function () {
          element.classList.remove('show');
          element.style.animation = 'none';
        }, 5000);
      }

      const isEnabled = data.message.includes('on');
      copyButton.style.backgroundColor = isEnabled ? '#488b5b' : '#a42004';
    });
}

function switchAutoSend() {
  var sendButton = document.getElementsByClassName('button4')[0];
  sendButton.classList.add('animate');
  setTimeout(function () {
    sendButton.classList.remove('animate');
  }, 200);

  fetch('/switch-auto-send', { method: 'POST' })
    .then(response => response.json())
    .then(data => {
      var element = document.getElementById('send-status');
      if (data.message) {
        element.textContent = data.message;
        element.classList.add('show');
        element.style.animation = 'slide-up 0.5s forwards';
        setTimeout(function () {
          element.classList.remove('show');
          element.style.animation = 'none';
        }, 5000);
      }

      const isEnabled = data.message.includes('on');
      sendButton.style.backgroundColor = isEnabled ? '#488b5b' : '#a42004';
    });
}

function showConfirmDialog(title, text, onConfirm) {
  const existing = document.getElementById('ofh-confirm-modal');
  if (existing) existing.remove();

  const modal = document.createElement('div');
  modal.id = 'ofh-confirm-modal';
  modal.className = 'modal';

  const content = document.createElement('div');
  content.className = 'modal-content';

  const header = document.createElement('div');
  header.className = 'confirm-header';
  header.textContent = title;

  const message = document.createElement('div');
  message.className = 'confirm-text';
  message.textContent = text;

  const wrapper = document.createElement('div');
  wrapper.className = 'btn-wrapper';

  const cancelBtn = document.createElement('button');
  cancelBtn.className = 'confirm-btn cancel';
  cancelBtn.textContent = 'Cancel';

  const okBtn = document.createElement('button');
  okBtn.className = 'confirm-btn ok';
  okBtn.textContent = 'OK';

  const close = () => {
    document.removeEventListener('keydown', onKey);
    modal.remove();
  };

  const onKey = (event) => {
    if (event.key === 'Escape') close();
    else if (event.key === 'Enter') { close(); onConfirm(); }
  };

  cancelBtn.addEventListener('click', close);
  okBtn.addEventListener('click', () => { close(); onConfirm(); });
  modal.addEventListener('click', (event) => { if (event.target === modal) close(); });
  document.addEventListener('keydown', onKey);

  wrapper.appendChild(cancelBtn);
  wrapper.appendChild(okBtn);
  content.appendChild(header);
  content.appendChild(message);
  content.appendChild(wrapper);
  modal.appendChild(content);
  document.body.appendChild(modal);
}

function toggleAutoDelete() {
  const currentSwitch = document.querySelector('.toggle-switch');
  const turningOn = !(currentSwitch && currentSwitch.classList.contains('active'));

  if (turningOn) {
    showConfirmDialog(
      'Delete all media?',
      'Turning autodelete on clears the media folder. This cannot be undone.',
      applyAutoDeleteToggle
    );
    return;
  }

  applyAutoDeleteToggle();
}

function applyAutoDeleteToggle() {
  fetch('/toggle_auto_delete', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    }
  })
    .then(response => response.json())
    .then(data => {
      const toggleSwitch = document.querySelector('.toggle-switch');
      toggleSwitch.classList.toggle('active', data.enabled);
      var element = document.getElementById('delete-status');
      if (data.message) {
        element.textContent = data.message;
        element.classList.add('show');
        element.style.animation = 'slide-up 0.5s forwards';
        setTimeout(function () {
          element.classList.remove('show');
          element.style.animation = 'none';
        }, 5000);
      }
      if (data.enabled && data.cleared) {
        var countEl = document.getElementById('file-count');
        if (countEl) countEl.textContent = '0';
        var sizeEl = document.getElementById('file-size');
        if (sizeEl) sizeEl.textContent = '0 B';
      }
    })
    .catch(error => console.error('Error:', error));
}

function clearAllHintCheckboxes() {
  const hintsContainer = document.getElementById('hints-container');
  if (!hintsContainer) return;

  const allCheckboxes = hintsContainer.querySelectorAll('input[type="checkbox"]');
  const allHintItems = hintsContainer.querySelectorAll('.hint-item');

  allCheckboxes.forEach(checkbox => {
    checkbox.checked = false;
  });
  allHintItems.forEach(item => {
    item.classList.remove('active');
  });
}

function updateHintCheckbox(chatId, hintKey, action = 'update', hintType = 'personal', userIndex = null) {
  fetch('/update_hints', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      chat_id: chatId,
      hint_key: hintKey,
      action: action,
      hint_type: hintType,
      user_index: userIndex
    })
  })
    .then(response => response.json())
    .then(data => {
      const hintsContainer = document.getElementById('hints-container');
      const allCheckboxes = Array.from(hintsContainer.querySelectorAll('input[type="checkbox"]'));
      const allHintItems = Array.from(hintsContainer.querySelectorAll('.hint-item'));
      const checkboxId = `checkbox-${hintType}-${hintKey}`;

      if (action === 'delete') {
        const indexToRemove = allHintItems.findIndex(item => item.querySelector('input').id === checkboxId);
        if (indexToRemove !== -1) {
          allHintItems[indexToRemove].remove();
        }

        const remainingItems = hintsContainer.querySelectorAll('.hint-item');
        if (remainingItems.length === 0) {
          try {

            if (userIndex !== null) {
              const userContainers = document.querySelectorAll('.user-container');
              userContainers.forEach(userContainer => {
                const userBtn = userContainer.querySelector('.user-btn');
                if (userBtn) {

                  let currentUserIndex;
                  if (userBtn.hasAttribute('data-user-index')) {
                    currentUserIndex = parseInt(userBtn.getAttribute('data-user-index'));
                  } else {

                    currentUserIndex = parseInt(userBtn.textContent.trim());
                  }

                  if (currentUserIndex === userIndex) {
                    const activeHintDisplay = userContainer.querySelector('.active-hint-display');
                    if (activeHintDisplay) {
                      activeHintDisplay.remove();
                    }
                  }
                }
              });
            }
          } catch (_) { }
          hintsContainer.remove();
          return;
        }

        const newActiveCheckbox = hintsContainer.querySelector('input[type="checkbox"]');
        if (newActiveCheckbox) {
          const newActiveItem = newActiveCheckbox.closest('.hint-item');

          clearAllHintCheckboxes();
          newActiveCheckbox.checked = true;
          newActiveItem.classList.add('active');

          const isGeneralHint = newActiveItem.classList.contains('general-hint');
          const newHintType = isGeneralHint ? 'general' : 'personal';

          const newHintKey = newActiveCheckbox.id.split('-').pop();
          fetch('/update_hints', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              chat_id: chatId,
              hint_key: newHintKey,
              action: 'update',
              hint_type: newHintType,
              user_index: userIndex
            })
          });
        }

        const hintsWrapper = document.querySelector('.hints-wrapper');
        if (hintsWrapper) {
          const remainingItems = hintsWrapper.children.length;
          if (remainingItems === 0) {
            try {

              if (userIndex !== null) {
                const userContainers = document.querySelectorAll('.user-container');
                userContainers.forEach(userContainer => {
                  const userBtn = userContainer.querySelector('.user-btn');
                  if (userBtn) {

                    let currentUserIndex;
                    if (userBtn.hasAttribute('data-user-index')) {
                      currentUserIndex = parseInt(userBtn.getAttribute('data-user-index'));
                    } else {

                      currentUserIndex = parseInt(userBtn.textContent.trim());
                    }

                    if (currentUserIndex === userIndex) {
                      const activeHintDisplay = userContainer.querySelector('.active-hint-display');
                      if (activeHintDisplay) {
                        activeHintDisplay.remove();
                      }
                    }
                  }
                });
              }
            } catch (_) { }
            hintsContainer.remove();
          } else if (remainingItems < 2) {
            const sortButtons = hintsContainer.querySelector('.sort-buttons');
            if (sortButtons) {
              sortButtons.remove();
            }
          }
        }
      } else if (action === 'update') {

        clearAllHintCheckboxes();

        const targetCheckbox = allCheckboxes.find(cb => cb.id === checkboxId);
        if (targetCheckbox) {
          targetCheckbox.checked = true;
          targetCheckbox.closest('.hint-item').classList.add('active');
        }

        const currentMode = localStorage.getItem('sortMode') || 'usage';
        switchSortMode(currentMode);

        setTimeout(() => {
          fetch('/get-queue-data', {
            method: 'GET'
          })
            .then(response => response.json())
            .then(data => {
              if (data && data.success && data.queue_data && data.browser_data) {
                console.log('Updating queue status after hint change');
                updateQueueStatus(data.queue_data, data.browser_data);
              }
            })
            .catch(error => console.log('Error refreshing queue data after hint change:', error));
        }, 200);
      }
    })
    .catch(error => console.error('Error:', error));
}

function deleteHint(chatId, hintKey, hintType = 'personal', userIndex = null) {
  updateHintCheckbox(chatId, hintKey, 'delete', hintType, userIndex);
}

function saveHint(chatId, messageCount, hintType = 'personal', userIndex = null) {
  const newHintInput = document.getElementById(hintType === 'personal' ? 'hint-input' : 'general-hint-input');
  const newHintKey = newHintInput.value.trim();

  if (!newHintKey) {
    alert('Hint is not valid!');
    return;
  }

  fetch('/add-hint', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      chat_id: chatId,
      hint_key: newHintKey,
      message_count: messageCount,
      hint_type: hintType,
      user_index: userIndex
    })
  })
    .then(response => response.json())
    .then(data => {
      if (data.success) {
        const fullHintKey = data.full_hint_key;
        let hintsContainer = document.getElementById('hints-container');

        if (!hintsContainer) {
          let chatSection = document.querySelector('.chat-section');
          if (!chatSection) {
            chatSection = document.createElement('div');
            chatSection.className = 'chat-section';
            document.body.appendChild(chatSection);
          }
          hintsContainer = document.createElement('div');
          hintsContainer.id = 'hints-container';
          hintsContainer.className = 'hints-container';
          hintsContainer.innerHTML = `
                    <div class="sort-buttons">
                        <button onclick="switchSortMode('usage')" class="sort-btn active">
                            <svg width="24" height="24" viewBox="0 0 16 16" xmlns="http://www.w3.org/2000/svg" fill="#000000" class="bi bi-sort-numeric-down-alt">
                                <g id="SVGRepo_iconCarrier">
                                    <path fill-rule="evenodd" clip-rule="evenodd" d="M11.36 7.098c-1.137 0-1.708-.657-1.762-1.278h1.004c.058.223.343.45.773.45.824 0 1.164-.829 1.133-1.856h-.059c-.148.39-.57.742-1.261.742-.91 0-1.72-.613-1.72-1.758 0-1.148.848-1.836 1.973-1.836 1.09 0 2.063.637 2.063 2.688 0 1.867-.723 2.848-2.145 2.848zm.062-2.735c.504 0 .933-.336.933-.972 0-.633-.398-1.008-.94-1.008-.52 0-.927.375-.927 1 0 .64.418.98.934.98z"/>
                                    <path d="M12.438 8.668V14H11.39V9.684h-.051l-1.211.859v-.969l1.262-.906h1.046zM4.5 2.5a.5.5 0 0 0-1 0v9.793l-1.146-1.147a.5.5 0 0 0-.708.708l2 1.999.007.007a.497.497 0 0 0 .7-.006l2-2a.5.5 0 0 0-.707-.708L4.5 12.293V2.5z"/>
                                </g>
                            </svg>
                        </button>
                        <button onclick="switchSortMode('time')" class="sort-btn">
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" stroke="#000000" stroke-width="0.00024">
                                <g id="SVGRepo_iconCarrier">
                                    <path fill-rule="evenodd" clip-rule="evenodd" d="M1.25 7C1.25 6.58579 1.58579 6.25 2 6.25H10C10.4142 6.25 10.75 6.58579 10.75 7C10.75 7.41421 10.4142 7.75 10 7.75H2C1.58579 7.75 1.25 7.41421 1.25 7ZM17 7.75C14.6528 7.75 12.75 9.65279 12.75 12C12.75 14.3472 14.6528 16.25 17 16.25C19.3472 16.25 21.25 14.3472 21.25 12C21.25 9.65279 19.3472 7.75 17 7.75ZM11.25 12C11.25 8.82436 13.8244 6.25 17 6.25C20.1756 6.25 22.75 8.82436 22.75 12C22.75 15.1756 20.1756 17.75 17 17.75C13.8244 17.75 11.25 15.1756 11.25 12ZM17 9.25C17.4142 9.25 17.75 9.58579 17.75 10V11.5664L18.5668 12.5088C18.838 12.8218 18.8042 13.2955 18.4912 13.5668C18.1782 13.838 17.7045 13.8042 17.4332 13.4912L16.4332 12.3374C16.3151 12.201 16.25 12.0266 16.25 11.8462V10C16.25 9.58579 16.5858 9.25 17 9.25ZM1.25 12C1.25 11.5858 1.58579 11.25 2 11.25H8C8.41421 11.25 8.75 11.5858 8.75 12C8.75 12.4142 8.41421 12.75 8 12.75H2C1.58579 12.75 1.25 12.4142 1.25 12ZM1.25 17C1.25 16.5858 1.58579 16.25 2 16.25H10C10.4142 16.25 10.75 16.5858 10.75 17C10.75 17.4142 10.4142 17.75 10 17.75H2C1.58579 17.75 1.25 17.4142 1.25 17Z" fill="#000000"/>
                                </g>
                            </svg>
                        </button>
                    </div>
                    <div class="hints-wrapper"></div>
                `;
          chatSection.appendChild(hintsContainer);
        }

        const hintsWrapper = hintsContainer.querySelector('.hints-wrapper');
        if (!hintsWrapper) {
          console.error('Hints wrapper not found');
          return;
        }

        const checkboxId = `checkbox-${hintType}-${fullHintKey}`;
        const newHintItem = document.createElement('div');
        newHintItem.className = `hint-item ${hintType === 'general' ? 'general-hint' : ''} active`;
        newHintItem.innerHTML = `
                <div class="hint-wrapper">
                    <input type="checkbox" 
                        id="${checkboxId}" 
                        onchange="updateHintCheckbox('${chatId}', '${fullHintKey}', 'update', '${hintType}', ${userIndex !== null ? userIndex : 'null'})"
                        class="hint-checkbox"
                        checked>
                    <label for="${checkboxId}" 
                        class="hint-label ${hintType === 'general' ? 'general' : ''}">${fullHintKey}</label>
                    <button class="hint-delete-btn" 
                        onclick="deleteHint('${chatId}', '${fullHintKey}', '${hintType}', ${userIndex !== null ? userIndex : 'null'})"
                        aria-label="Delete ${hintType} hint">
                        <svg xmlns="http://www.w3.org/2000/svg" x="0px" y="0px" width="32" height="32" viewBox="0 0 64 64">
                            <rect width="48" height="10" x="7" y="7" fill="#f9e3ae" rx="2" ry="2"></rect>
                            <rect width="36" height="4" x="13" y="55" fill="#f9e3ae" rx="2" ry="2"></rect>
                            <path fill="#c2cde7" d="M47 55L15 55 10 17 52 17 47 55z"></path>
                            <path fill="#ced8ed" d="M25 55L15 55 10 17 24 17 25 55z"></path>
                            <path fill="#b5c4e0" d="M11,17v2a3,3 0,0,0 3,3H38L37,55H47l5-38Z"></path>
                            <path fill="#8d6c9f" d="M16 10a1 1 0 0 0-1 1v2a1 1 0 0 0 2 0V11A1 1 0 0 0 16 10zM11 10a1 1 0 0 0-1 1v2a1 1 0 0 0 2 0V11A1 1 0 0 0 11 10zM21 10a1 1 0 0 0-1 1v2a1 1 0 0 0 2 0V11A1 1 0 0 0 21 10zM26 10a1 1 0 0 0-1 1v2a1 1 0 0 0 2 0V11A1 1 0 0 0 26 10zM31 10a1 1 0 0 0-1 1v2a1 1 0 0 0 2 0V11A1 1 0 0 0 31 10zM36 10a1 1 0 0 0-1 1v2a1 1 0 0 0 2 0V11A1 1 0 0 0 36 10zM41 10a1 1 0 0 0-1 1v2a1 1 0 0 0 2 0V11A1 1 0 0 0 41 10zM46 10a1 1 0 0 0-1 1v2a1 1 0 0 0 2 0V11A1 1 0 0 0 46 10zM51 10a1 1 0 0 0-1 1v2a1 1 0 0 0 2 0V11A1 1 0 0 0 51 10z"></path>
                    <path fill="#8d6c9f" d="M53,6H9A3,3 0,0,0 6,9v6a3,3 0,0,0 3,3c0,.27 4.89 36.22 4.89 36.22A3 3 0,0,0 15,60H47a3,3 0,0,0 1.11 -5.78l2.28 -17.3a1 1 0,0,0 .06 -.47L52.92 18H53a3,3 0,0,0 3 -3V9A3,3 0,0,0 53,6ZM24.59 18l5 5 -4.78 4.78a1 1 0,1,0 1.41 1.41L31 24.41 37.59 31 31 37.59l-7.29 -7.29h0l-5.82 -5.82a1 1 0,0,0-1.41 1.41L21.41 31l-7.72 7.72L12.33 27.08 21.41 18Zm16 0 3.33 3.33a1 1 0,0,0 1.41-1.41L43.41 18h7.17L39 29.59 32.41 23l5-5Zm-11 21L23 45.59l-5.11 -5.11a1 1 0,0,0 -1.41 1.41L21.59 47l-5.86 5.86L14.2 41.22l8.8-8.8Zm7.25 4.42L32.41 39 39 32.41l5.14 5.14a1 1 0,0,0 1.41-1.41L40.41 31 47 24.41l2.67 2.67 -1.19 9L38.3 46.28h0L31 53.59 24.41 47 31 40.41l4.42 4.42a1 1 0,0,0 1.41-1.41ZM23 48.41 28.59 54H17.41Zm16 0L44.59 54H33.41ZM40.41 47 48 39.37 46.27 52.86ZM50 24.58 48.41 23l2.06 -2.06Zm-19-3L27.41 18h7.17Zm-19.47 -.64L13.59 23 12 24.58Zm3.47 .64L11.41 18h7.17ZM47 58H15a1,1 0,0,1 0 -2H47a1,1 0,0,1 0 2Zm7-43a1,1 0,0,1-1 1H9a1,1 0,0,1-1-1V9A3,3 0,0,1 9 8H53a1,1 0,0,1 1 1Z"></path>
                </svg>
            </button>
        </div>
    `;

        if (hintsWrapper.children.length === 0) {
          hintsWrapper.appendChild(newHintItem);
        } else {

          clearAllHintCheckboxes();
          hintsWrapper.appendChild(newHintItem);
        }

        if (hintsWrapper.children.length >= 2) {
          const sortButtons = hintsContainer.querySelector('.sort-buttons');
          if (sortButtons) {
            sortButtons.style.display = 'flex';
          }
        }

        fetch('/update_hints', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            chat_id: chatId,
            hint_key: fullHintKey,
            action: 'update',
            hint_type: hintType
          })
        });

        const currentMode = localStorage.getItem('sortMode') || 'usage';
        switchSortMode(currentMode);

        setTimeout(() => {
          fetch('/get-queue-data', {
            method: 'GET'
          })
            .then(response => response.json())
            .then(data => {
              if (data && data.success && data.queue_data && data.browser_data) {
                console.log('Updating queue status after hint change');
                updateQueueStatus(data.queue_data, data.browser_data);
              }
            })
            .catch(error => console.log('Error refreshing queue data after hint change:', error));
        }, 200);
      } else {
        alert(data.message || 'Ошибка при добавлении ключа');
      }
    })
    .catch(error => {
      console.error('Ошибка:', error);
      alert('Произошла ошибка при добавлении ключа.');
    });
}

function processContentLoader(button, messageData, client_id) {
  const currentReverseMode = localStorage.getItem('reverseMode') === 'true';
  const useReverseOrder = messageData.is_all_button ? currentReverseMode : messageData.reverse_order || false;

  const buttonNumber = button.dataset.number;
  updateActiveButton(buttonNumber);

  const data = {
    message_id: messageData.message_id,
    sender_id: messageData.sender_id,
    client_id: client_id,
    chat_id_to_use: messageData.chat_id_to_use,
    is_all_button: messageData.is_all_button || false,
    reverse_order: useReverseOrder
  };

  fetch('/process_content_loader', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(data)
  })
    .then(response => response.json())
    .then(data => {
      if (data.success) {

        updateActiveButton(buttonNumber);
        localStorage.setItem('activeButtonNumber', buttonNumber);
        localStorage.setItem('reverseMode', data.reverse_order ? 'true' : 'false');
      } else {

        const previousActive = localStorage.getItem('activeButtonNumber') || '0';
        updateActiveButton(previousActive);
      }
    })
    .catch(error => {
      console.error('Error processing message:', error);

      const previousActive = localStorage.getItem('activeButtonNumber') || '0';
      updateActiveButton(previousActive);
    });
}

function reloadCurrentAssistant() {
  fetch('/reload-current-assistant', { method: 'POST' })
    .then(r => r.json())
    .then(data => {
      if (data.success) {
        showStatus('Duplicating content...', 'info');
        if (data.queue_mode_just_enabled) {
          updateQueueModeUI(true);
          loadInitialQueueData();
        }
      } else {
        showStatus(data.error || 'Failed to reload assistant', 'error');
      }
    })
    .catch(err => {
      console.error('Error duplicating content:', err);
      showStatus('Error duplicating content', 'error');
    });
}

function restoreActiveQueueUser() {
  const skipActive = !!currentQueueData?.skip_chat_id;
  const userIndex = skipActive ? currentQueueData?.current_user : currentQueueData?.previous_user;

  if (userIndex === null || userIndex === undefined) {
    showStatus('No previous user to restore', 'error');
    return;
  }

  switchToUser(userIndex, true);
}

function updateActiveButton(activeNumber) {
  const buttons = document.querySelectorAll('.message-button');

  buttons.forEach(button => {
    button.classList.remove('active');
  });

  buttons.forEach(button => {
    if (button.dataset.number === String(activeNumber)) {
      button.classList.add('active');
    }
  });

  localStorage.setItem('activeButtonNumber', String(activeNumber));
}

function parse_time(time_str) {
  const match = time_str.match(/^(\d+)([as])$/);
  if (!match) return null;

  let [_, digits, period] = match;
  const is_pm = period === 's';

  let hours, minutes;
  if (digits.length === 3) {
    hours = parseInt(digits[0]);
    minutes = parseInt(digits.slice(1, 3));
  } else if (digits.length === 4) {
    hours = parseInt(digits.slice(0, 2));
    minutes = parseInt(digits.slice(2, 4));
  } else {
    return null;
  }

  if (is_pm && hours !== 12) hours += 12;
  else if (!is_pm && hours === 12) hours = 0;

  return [hours, minutes];
}

function extract_leading_number(s) {
  const match = s.match(/^\d+/);
  return match ? parseInt(match[0]) : 0;
}

function sort_hints_by_time(hints) {

  let checkedHint = Array.from(hints).find(hint =>
    hint.classList.contains('active') ||
    hint.querySelector('input[type="checkbox"]').checked
  );

  if (!checkedHint) {
    const hintsData = JSON.parse(document.getElementById('hints-data').textContent);
    const chatId = JSON.parse(document.getElementById('chat-id').textContent);
    const chatData = hintsData[chatId] || {};
    const checkedValue = chatData.checkbox || '';
    checkedHint = Array.from(hints).find(hint =>
      hint.querySelector('.hint-label').textContent === checkedValue
    );
  }

  const groups = {
    numeric: [],
    q: [],
    w: [],
    e: [],
    other: []
  };

  Array.from(hints).forEach(hint => {
    if (hint === checkedHint) return;

    const label = hint.querySelector('.hint-label').textContent;
    const parts = label.split(' ');
    const firstPart = parts[0] || '';

    if (!firstPart) {
      groups.other.push(hint);
      return;
    }

    const firstChar = firstPart[0].toLowerCase();
    if (/^\d/.test(firstChar)) {
      const num = parseInt(firstPart.match(/^\d+/)[0]);
      groups.numeric.push([num, hint]);
    } else if (['q', 'w', 'e'].includes(firstChar)) {
      const timeCode = firstPart.slice(1);
      const time = parse_time(timeCode);
      groups[firstChar].push([time, hint]);
    } else {
      groups.other.push(hint);
    }
  });

  ['numeric', 'q', 'w', 'e'].forEach(group => {
    groups[group].sort((a, b) => {
      if (!a[0]) return 1;
      if (!b[0]) return -1;
      if (Array.isArray(a[0])) {
        return a[0][0] === b[0][0] ? a[0][1] - b[0][1] : a[0][0] - b[0][0];
      }
      return a[0] - b[0];
    });
  });

  return [
    ...(checkedHint ? [checkedHint] : []),
    ...groups.numeric.map(x => x[1]),
    ...groups.q.map(x => x[1]),
    ...groups.w.map(x => x[1]),
    ...groups.e.map(x => x[1]),
    ...groups.other
  ];
}

function sort_hints_by_usage(hints) {

  const hintsData = JSON.parse(document.getElementById('hints-data').textContent);
  const chatId = JSON.parse(document.getElementById('chat-id').textContent);
  const chatData = hintsData[chatId] || {};

  let checkedHint = Array.from(hints).find(hint =>
    hint.querySelector('input[type="checkbox"]').checked
  );

  if (!checkedHint) {
    const hintsData = JSON.parse(document.getElementById('hints-data').textContent);
    const chatId = JSON.parse(document.getElementById('chat-id').textContent);
    const chatData = hintsData[chatId] || {};
    const checkedValue = chatData.checkbox || '';
    checkedHint = Array.from(hints).find(hint =>
      hint.querySelector('.hint-label').textContent === checkedValue
    );
  }

  const usageGroups = new Map();

  Array.from(hints)
    .filter(hint => hint !== checkedHint)
    .forEach(hint => {
      const label = hint.querySelector('.hint-label').textContent;
      const usage = chatData[label] || 0;

      if (!usageGroups.has(usage)) {
        usageGroups.set(usage, []);
      }
      usageGroups.get(usage).push(hint);
    });

  for (let [usage, hintGroup] of usageGroups) {
    hintGroup.sort((a, b) => {
      const labelA = a.querySelector('.hint-label').textContent;
      const labelB = b.querySelector('.hint-label').textContent;

      const timeStrA = labelA.split(' ')[0];
      const timeStrB = labelB.split(' ')[0];

      const typeA = timeStrA[0].toLowerCase();
      const typeB = timeStrB[0].toLowerCase();

      if (typeA !== typeB) {
        if (typeA === 'q') return -1;
        if (typeB === 'q') return 1;
        if (typeA === 'w') return -1;
        if (typeB === 'w') return 1;
        return 0;
      }

      const timeA = parse_time(timeStrA.slice(1));
      const timeB = parse_time(timeStrB.slice(1));

      if (!timeA) return 1;
      if (!timeB) return -1;

      if (timeA[0] !== timeB[0]) {
        return timeA[0] - timeB[0];
      }
      return timeA[1] - timeB[1];
    });
  }

  const sortedHints = [];

  if (checkedHint) {
    sortedHints.push(checkedHint);
  }

  Array.from(usageGroups.keys())
    .sort((a, b) => b - a)
    .forEach(usage => {
      sortedHints.push(...usageGroups.get(usage));
    });

  return sortedHints;
}

function switchSortMode(newMode) {

  if (!localStorage.getItem('sortMode')) {
    localStorage.setItem('sortMode', 'usage');
  }

  const currentMode = localStorage.getItem('sortMode');
  if (currentMode === newMode) return;

  localStorage.setItem('sortMode', newMode);

  document.querySelectorAll('.sort-btn').forEach(btn => {
    btn.classList.remove('active');
  });
  document.querySelector(`button[onclick*="switchSortMode('${newMode}')"]`).classList.add('active');

  const container = document.getElementById('hints-container');
  if (!container) return;

  const hints = Array.from(container.querySelectorAll('.hint-item'));

  const sortedHints = newMode === 'usage'
    ? sort_hints_by_usage(hints)
    : sort_hints_by_time(hints);

  const hintsWrapper = container.querySelector('.hints-wrapper') || container;
  hintsWrapper.replaceChildren(...sortedHints);
}

function saveImageToServer(imageData, imagePath) {

  var statusElement = document.getElementById('delete-status');
  statusElement.textContent = 'Saving image...';
  statusElement.classList.add('show');
  statusElement.style.animation = 'slide-up 0.5s forwards';

  fetch('/save_cropped_image', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      image_data: imageData,
      file_path: imagePath
    })
  })
    .then(response => response.json())
    .then(data => {

      var element = document.getElementById('delete-status');
      if (data.success) {
        element.textContent = 'Image successfully saved';
      } else {
        element.textContent = 'Error saving image: ' + (data.error || 'unknown error');
      }

      element.classList.add('show');
      element.style.animation = 'slide-up 0.5s forwards';
      setTimeout(function () {
        element.classList.remove('show');
        element.style.animation = 'none';
      }, 5000);
    })
    .catch(error => {

      var element = document.getElementById('delete-status');
      element.textContent = 'Error saving image: ' + error.message;
      element.classList.add('show');
      element.style.animation = 'slide-up 0.5s forwards';
      setTimeout(function () {
        element.classList.remove('show');
        element.style.animation = 'none';
      }, 5000);

      console.error('Error saving image:', error);
    });
}

function recropImage(mediaId, imagePath) {
  const img = document.getElementById(mediaId);
  if (!img) return;

  const currentTransform = img.style.transform || '';
  const rotateMatch = currentTransform.match(/rotate\(([^)]+)\)/);
  const currentRotation = rotateMatch ? rotateMatch[1] : '0deg';
  const rotationDegrees = parseInt(currentRotation) || 0;

  const normalizedRotation = ((rotationDegrees % 360) + 360) % 360;
  const shouldSwapDimensions = (normalizedRotation > 45 && normalizedRotation < 135) ||
    (normalizedRotation > 225 && normalizedRotation < 315);

  const cropContainer = document.createElement('div');
  cropContainer.className = 'crop-container';

  const imgContainer = document.createElement('div');
  imgContainer.className = 'img-container';

  const imgClone = new Image();
  imgClone.src = img.src;
  imgClone.className = 'img-clone';
  imgClone.style.transform = `rotate(${currentRotation})`;
  imgContainer.appendChild(imgClone);

  const cropRect = document.createElement('div');
  cropRect.className = 'crop-rect';
  cropRect.style.boxSizing = 'border-box';

  const markers = ['nw', 'ne', 'sw', 'se'];
  markers.forEach(pos => {
    const marker = document.createElement('div');
    marker.dataset.position = pos;
    marker.className = `marker marker-${pos}`;
    cropRect.appendChild(marker);
  });

  const controlsContainer = document.createElement('div');
  controlsContainer.className = 'controls-container';

  const infoContainer = document.createElement('div');
  infoContainer.className = 'info-container';

  const dimensionsInfo = document.createElement('div');
  dimensionsInfo.className = 'info-text dimensions-info';

  const applyButton = document.createElement('button');
  applyButton.textContent = 'Apply';
  applyButton.className = 'button apply-button';
  applyButton.onmouseover = function () {
    this.classList.add('button-hover');
  };
  applyButton.onmouseout = function () {
    this.classList.remove('button-hover');
  };

  const cancelButton = document.createElement('button');
  cancelButton.textContent = 'Cancel';
  cancelButton.className = 'button cancel-button';
  cancelButton.onmouseover = function () {
    this.classList.add('button-hover');
  };
  cancelButton.onmouseout = function () {
    this.classList.remove('button-hover');
  };

  controlsContainer.appendChild(applyButton);
  controlsContainer.appendChild(cancelButton);
  cropContainer.appendChild(imgContainer);
  infoContainer.appendChild(dimensionsInfo);
  document.body.appendChild(cropContainer);
  document.body.appendChild(infoContainer)
  document.body.appendChild(controlsContainer)

  let originalWidth, originalHeight;

  let normalizedCropCoords = {
    left: 0,
    top: 0,
    width: 1,
    height: 1
  };

  imgClone.onload = function () {
    originalWidth = imgClone.naturalWidth;
    originalHeight = imgClone.naturalHeight;

    initCropArea();
  };

  function initCropArea() {
    setTimeout(() => {

      const containerBox = imgContainer.getBoundingClientRect();
      const imageBox = imgClone.getBoundingClientRect();

      const offsetX = Math.floor(imageBox.left - containerBox.left);
      const offsetY = Math.floor(imageBox.top - containerBox.top);

      const imgDisplayWidth = Math.floor(imageBox.width);
      const imgDisplayHeight = Math.floor(imageBox.height);

      const minX = offsetX + 1;
      const minY = offsetY + 1;
      const maxX = offsetX + imgDisplayWidth - 1;
      const maxY = offsetY + imgDisplayHeight - 1;

      const initialWidth = Math.max(1, imgDisplayWidth - 2);
      const initialHeight = Math.max(1, imgDisplayHeight - 2);

      if (normalizedCropCoords.width === 1) {
        cropRect.style.left = minX + 'px';
        cropRect.style.top = minY + 'px';
        cropRect.style.width = initialWidth + 'px';
        cropRect.style.height = initialHeight + 'px';

        normalizedCropCoords = {
          left: 1 / imgDisplayWidth,
          top: 1 / imgDisplayHeight,
          width: initialWidth / imgDisplayWidth,
          height: initialHeight / imgDisplayHeight
        };
      } else {

        const newCropLeft = offsetX + (normalizedCropCoords.left * imgDisplayWidth);
        const newCropTop = offsetY + (normalizedCropCoords.top * imgDisplayHeight);
        const newCropWidth = normalizedCropCoords.width * imgDisplayWidth;
        const newCropHeight = normalizedCropCoords.height * imgDisplayHeight;

        cropRect.style.left = Math.max(minX, Math.min(maxX - newCropWidth, newCropLeft)) + 'px';
        cropRect.style.top = Math.max(minY, Math.min(maxY - newCropHeight, newCropTop)) + 'px';
        cropRect.style.width = Math.min(newCropWidth, maxX - parseInt(cropRect.style.left)) + 'px';
        cropRect.style.height = Math.min(newCropHeight, maxY - parseInt(cropRect.style.top)) + 'px';
      }

      if (!imgContainer.contains(cropRect)) {
        imgContainer.appendChild(cropRect);
      }

      updateDimensionsInfo();

      setupEventListeners();
    }, 50);
  }

  function setupEventListeners() {

    const oldEventListeners = cropRect._eventHandlers || {};

    if (oldEventListeners.mousedown) {
      cropRect.removeEventListener('mousedown', oldEventListeners.mousedown);
    }
    if (oldEventListeners.mousemove) {
      document.removeEventListener('mousemove', oldEventListeners.mousemove);
    }
    if (oldEventListeners.mouseup) {
      document.removeEventListener('mouseup', oldEventListeners.mouseup);
    }

    let isDragging = false;
    let isResizing = false;
    let resizeDirection = '';
    let startX, startY;
    let startLeft, startTop, startWidth, startHeight;
    let lastX, lastY;

    function onMouseDown(e) {
      if (e.target.dataset.position) return;
      isDragging = true;
      startX = lastX = e.clientX;
      startY = lastY = e.clientY;
      startLeft = parseInt(cropRect.style.left) || 0;
      startTop = parseInt(cropRect.style.top) || 0;
      e.preventDefault();
    }

    function onResizeStart(e) {
      isResizing = true;
      resizeDirection = e.target.dataset.position;

      startX = lastX = e.clientX;
      startY = lastY = e.clientY;
      startLeft = parseInt(cropRect.style.left) || 0;
      startTop = parseInt(cropRect.style.top) || 0;
      startWidth = parseInt(cropRect.style.width) || cropRect.offsetWidth;
      startHeight = parseInt(cropRect.style.height) || cropRect.offsetHeight;

      e.preventDefault();
      e.stopPropagation();
    }

    function onMouseMove(e) {

      const currentImageBox = imgClone.getBoundingClientRect();
      const containerBox = imgContainer.getBoundingClientRect();

      const imgWidth = Math.floor(currentImageBox.width);
      const imgHeight = Math.floor(currentImageBox.height);

      const offsetX = Math.ceil(currentImageBox.left - containerBox.left);
      const offsetY = Math.ceil(currentImageBox.top - containerBox.top);

      const minX = offsetX + 1;
      const minY = offsetY + 1;
      const maxX = offsetX + imgWidth - 1;
      const maxY = offsetY + imgHeight - 1;

      if (isDragging) {

        const deltaX = e.clientX - startX;
        const deltaY = e.clientY - startY;

        let newLeft = startLeft + deltaX;
        let newTop = startTop + deltaY;
        const rectWidth = parseInt(cropRect.style.width) || cropRect.offsetWidth;
        const rectHeight = parseInt(cropRect.style.height) || cropRect.offsetHeight;

        if (newLeft < minX) newLeft = minX;
        if (newLeft + rectWidth > maxX) newLeft = maxX - rectWidth;
        if (newTop < minY) newTop = minY;
        if (newTop + rectHeight > maxY) newTop = maxY - rectHeight;

        cropRect.style.left = newLeft + 'px';
        cropRect.style.top = newTop + 'px';
        cropRect.classList.add('active');

        updateNormalizedCoords();
        updateDimensionsInfo();
      } else if (isResizing) {

        const deltaX = e.clientX - lastX;
        const deltaY = e.clientY - lastY;

        let currentLeft = parseInt(cropRect.style.left) || 0;
        let currentTop = parseInt(cropRect.style.top) || 0;
        let currentWidth = parseInt(cropRect.style.width) || cropRect.offsetWidth;
        let currentHeight = parseInt(cropRect.style.height) || cropRect.offsetHeight;

        if (resizeDirection.includes('n')) {

          let newTop = currentTop + deltaY;
          let newHeight = currentHeight - deltaY;

          if (newHeight <= 0) {

            newHeight = 1;
            newTop = currentTop + currentHeight - 1;

            resizeDirection = resizeDirection.replace('n', 's');
          }

          if (newTop < minY) {
            newHeight = currentHeight + (currentTop - minY);
            newTop = minY;
          }

          cropRect.style.top = newTop + 'px';
          cropRect.style.height = newHeight + 'px';
        }

        if (resizeDirection.includes('s')) {

          let newHeight = currentHeight + deltaY;

          if (newHeight <= 0) {

            newHeight = 1;
            cropRect.style.top = (currentTop + currentHeight - 1) + 'px';

            resizeDirection = resizeDirection.replace('s', 'n');
          } else if (currentTop + newHeight > maxY) {

            newHeight = maxY - currentTop;
          }

          cropRect.style.height = newHeight + 'px';
        }

        if (resizeDirection.includes('w')) {

          let newLeft = currentLeft + deltaX;
          let newWidth = currentWidth - deltaX;

          if (newWidth <= 0) {

            newWidth = 1;
            newLeft = currentLeft + currentWidth - 1;

            resizeDirection = resizeDirection.replace('w', 'e');
          }

          if (newLeft < minX) {
            newWidth = currentWidth + (currentLeft - minX);
            newLeft = minX;
          }

          cropRect.style.left = newLeft + 'px';
          cropRect.style.width = newWidth + 'px';
        }

        if (resizeDirection.includes('e')) {

          let newWidth = currentWidth + deltaX;

          if (newWidth <= 0) {

            newWidth = 1;
            cropRect.style.left = (currentLeft + currentWidth - 1) + 'px';

            resizeDirection = resizeDirection.replace('e', 'w');
          } else if (currentLeft + newWidth > maxX) {

            newWidth = maxX - currentLeft;
          }

          cropRect.style.width = newWidth + 'px';
        }

        cropRect.classList.add('active');

        updateNormalizedCoords();
        updateDimensionsInfo();

        lastX = e.clientX;
        lastY = e.clientY;
      }
    }

    function onMouseUp() {
      isDragging = false;
      isResizing = false;
      cropRect.classList.remove('active');
    }

    cropRect._eventHandlers = {
      mousedown: onMouseDown,
      mousemove: onMouseMove,
      mouseup: onMouseUp
    };

    cropRect.addEventListener('mousedown', onMouseDown);
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);

    const resizeMarkers = cropRect.querySelectorAll('[data-position]');
    resizeMarkers.forEach(marker => {

      const oldHandler = marker._resizeStartHandler;
      if (oldHandler) {
        marker.removeEventListener('mousedown', oldHandler);
      }

      marker._resizeStartHandler = onResizeStart;
      marker.addEventListener('mousedown', onResizeStart);
    });
  }

  function updateNormalizedCoords() {
    const imageBox = imgClone.getBoundingClientRect();
    const containerBox = imgContainer.getBoundingClientRect();
    const offsetX = imageBox.left - containerBox.left;
    const offsetY = imageBox.top - containerBox.top;

    const cropLeft = parseInt(cropRect.style.left) || 0;
    const cropTop = parseInt(cropRect.style.top) || 0;
    const cropWidth = parseInt(cropRect.style.width) || cropRect.offsetWidth;
    const cropHeight = parseInt(cropRect.style.height) || cropRect.offsetHeight;

    const relativeLeft = Math.max(0, cropLeft - offsetX);
    const relativeTop = Math.max(0, cropTop - offsetY);

    normalizedCropCoords = {
      left: relativeLeft / imageBox.width,
      top: relativeTop / imageBox.height,
      width: cropWidth / imageBox.width,
      height: cropHeight / imageBox.height
    };
  }

  function updateDimensionsInfo() {
    const imageBox = imgClone.getBoundingClientRect();
    const rectWidth = parseInt(cropRect.style.width) || cropRect.offsetWidth;
    const rectHeight = parseInt(cropRect.style.height) || cropRect.offsetHeight;

    const scaleX = originalWidth / (shouldSwapDimensions ? imageBox.height : imageBox.width);
    const scaleY = originalHeight / (shouldSwapDimensions ? imageBox.width : imageBox.height);

    let actualWidth, actualHeight;

    if (shouldSwapDimensions) {
      actualWidth = Math.round(rectHeight * scaleY);
      actualHeight = Math.round(rectWidth * scaleX);
    } else {
      actualWidth = Math.round(rectWidth * scaleX);
      actualHeight = Math.round(rectHeight * scaleY);
    }
    dimensionsInfo.textContent = `${originalWidth}×${originalHeight} → ${actualWidth}×${actualHeight}`;
  }

  const handleResize = function () {

    clearTimeout(resizeTimeout);
    resizeTimeout = setTimeout(function () {
      if (document.body.contains(cropContainer)) {
        initCropArea();
      }
    }, 100);
  };

  let resizeTimeout;
  window.addEventListener('resize', handleResize);

  cancelButton.addEventListener('click', function () {
    window.removeEventListener('resize', handleResize);
    document.body.removeChild(cropContainer);
    document.body.removeChild(infoContainer);
    document.body.removeChild(controlsContainer);
  });

  applyButton.addEventListener('click', function () {
    const statusElement = document.getElementById('delete-status');
    if (statusElement) {
      statusElement.textContent = 'Processing image...';
      statusElement.classList.add('show');
      statusElement.style.animation = 'slide-up 0.5s forwards';
    }

    const rectLeft = parseInt(cropRect.style.left) || 0;
    const rectTop = parseInt(cropRect.style.top) || 0;
    const rectWidth = parseInt(cropRect.style.width) || cropRect.offsetWidth;
    const rectHeight = parseInt(cropRect.style.height) || cropRect.offsetHeight;

    const containerBox = imgContainer.getBoundingClientRect();
    const imageBox = imgClone.getBoundingClientRect();
    const offsetX = imageBox.left - containerBox.left;
    const offsetY = imageBox.top - containerBox.top;

    const relativeLeft = rectLeft - offsetX;
    const relativeTop = rectTop - offsetY;
    const relativeRight = relativeLeft + rectWidth;
    const relativeBottom = relativeTop + rectHeight;

    let normalizedLeft, normalizedTop, normalizedRight, normalizedBottom;

    if (shouldSwapDimensions) {
      const imageWidth = imageBox.width;
      const imageHeight = imageBox.height;

      if (normalizedRotation > 45 && normalizedRotation < 135) {
        normalizedLeft = relativeTop / imageHeight;
        normalizedTop = (imageWidth - relativeRight) / imageWidth;
        normalizedRight = relativeBottom / imageHeight;
        normalizedBottom = (imageWidth - relativeLeft) / imageWidth;
      } else {
        normalizedLeft = (imageHeight - relativeBottom) / imageHeight;
        normalizedTop = relativeLeft / imageWidth;
        normalizedRight = (imageHeight - relativeTop) / imageHeight;
        normalizedBottom = relativeRight / imageWidth;
      }
    } else {
      normalizedLeft = relativeLeft / imageBox.width;
      normalizedTop = relativeTop / imageBox.height;
      normalizedRight = relativeRight / imageBox.width;
      normalizedBottom = relativeBottom / imageBox.height;

      if (normalizedRotation > 135 && normalizedRotation < 225) {
        [normalizedLeft, normalizedRight] = [1 - normalizedRight, 1 - normalizedLeft];
        [normalizedTop, normalizedBottom] = [1 - normalizedBottom, 1 - normalizedTop];
      }
    }

    window.removeEventListener('resize', handleResize);

    const originalImg = new Image();
    originalImg.onload = function () {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');

      const origLeft = Math.max(0, Math.round(normalizedLeft * originalImg.width));
      const origTop = Math.max(0, Math.round(normalizedTop * originalImg.height));
      const origWidth = Math.min(originalImg.width - origLeft, Math.round((normalizedRight - normalizedLeft) * originalImg.width));
      const origHeight = Math.min(originalImg.height - origTop, Math.round((normalizedBottom - normalizedTop) * originalImg.height));

      canvas.width = origWidth;
      canvas.height = origHeight;

      ctx.drawImage(
        originalImg,
        origLeft, origTop, origWidth, origHeight,
        0, 0, origWidth, origHeight
      );

      const croppedImageData = canvas.toDataURL('image/png');

      const tempImg = new Image();
      tempImg.onload = function () {
        img.src = croppedImageData;

        saveImageToServer(croppedImageData, imagePath, rotationDegrees, mediaId);

        document.body.removeChild(cropContainer);
        document.body.removeChild(infoContainer);
        document.body.removeChild(controlsContainer);
      };
      tempImg.src = croppedImageData;
    };

    originalImg.src = img.src;
  });
}

function saveImageToServer(imageData, imagePath, rotation = 0, mediaId = null) {
  fetch('/save_cropped_image', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      image_data: imageData,
      file_path: imagePath,
      rotation: rotation
    })
  })
    .then(response => response.json())
    .then(async data => {
      const savedImage = mediaId ? document.getElementById(mediaId) : null;
      if (data.success && data.media_url && savedImage && savedImage.dataset.mediaUrl) {
        savedImage.dataset.mediaUrl = data.media_url;
        savedImage.src = `${data.media_url}?v=${Date.now()}`;
      }
      const statusElement = document.getElementById('delete-status');
      if (statusElement) {
        if (data.success) {
          statusElement.textContent = 'Image saved successfully!';
          setTimeout(() => {
            statusElement.classList.remove('show');
            statusElement.style.animation = 'slide-down 0.5s forwards';
          }, 2000);
        } else {
          statusElement.textContent = 'Error: ' + (data.error || 'Unknown error');
          statusElement.style.backgroundColor = '#f44336';
        }
      }
      try { await saveBetweenQueueUsers(); } catch (_) { }
    })
    .catch(error => {
      console.error('Error saving image:', error);
      const statusElement = document.getElementById('delete-status');
      if (statusElement) {
        statusElement.textContent = 'Error saving image';
        statusElement.style.backgroundColor = '#f44336';
      }
    });
}

function replaceMedia(mediaId, mediaPath) {
  navigator.clipboard.read()
    .then(clipboardItems => {
      let foundImage = false;

      for (const clipboardItem of clipboardItems) {
        for (const type of clipboardItem.types) {
          if (type.startsWith('image/')) {
            foundImage = true;
            clipboardItem.getType(type)
              .then(blob => {
                const reader = new FileReader();
                reader.onload = function (e) {
                  const mediaElement = document.getElementById(mediaId);
                  if (mediaElement) {
                    processAndReplaceImage(e.target.result, mediaElement, mediaPath);
                  }
                };
                reader.readAsDataURL(blob);
              })
              .catch(error => {
                console.error('Ошибка получения изображения из буфера:', error);
                showStatus('No image in buffer...');
              });
            return;
          }
        }
      }

      if (!foundImage) {
        showStatus('No image in buffer...');
      }
    })
    .catch(error => {
      console.error('Buffer access error...', error);
      showStatus('Buffer access error...');
    });
}

function switchAlbumMedia(button) {
  if (button.dataset.busy === '1') return;
  button.dataset.busy = '1';
  button.classList.add('loading');
  showStatus('Loading album media...');

  const mainContainer = button.closest('.main-container');

  fetch('/switch_album_media', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_id: button.dataset.client,
      chat_id: button.dataset.chat,
      text_id: button.dataset.text,
      ids: button.dataset.ids,
      index: button.dataset.index,
      media_path: button.dataset.path,
      message_index: button.dataset.messageIndex,
      skip: button.dataset.skip
    })
  })
    .then(response => response.json())
    .then(async data => {
      if (!data.success || !data.html || !mainContainer) {
        showStatus('Error!');
        return;
      }
      const oldNumber = mainContainer.querySelector('.image-number');
      const copyBtn = mainContainer.nextElementSibling;

      const template = document.createElement('template');
      template.innerHTML = data.html;
      const newContainer = template.content.querySelector('.main-container');
      const newNumber = newContainer && newContainer.querySelector('.image-number');
      if (oldNumber && newNumber) newNumber.textContent = oldNumber.textContent;

      mainContainer.parentNode.insertBefore(template.content, mainContainer);
      if (copyBtn && copyBtn.classList.contains('copy-button')) copyBtn.remove();
      mainContainer.remove();

      showStatus('Success!');
      try { await saveBetweenQueueUsers(); } catch (_) { }
    })
    .catch(error => {
      console.error('Album switch error:', error);
      showStatus('Server error...');
    })
    .finally(() => {
      button.dataset.busy = '';
      button.classList.remove('loading');
    });
}

function processAndReplaceImage(dataUrl, mediaElement, mediaPath) {
  const tempImg = new Image();
  tempImg.onload = function () {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');

    let width = tempImg.width;
    let height = tempImg.height;
    const maxSize = 1000;

    if (width > maxSize || height > maxSize) {
      const ratio = width / height;
      if (width > height) {
        width = maxSize;
        height = maxSize / ratio;
      } else {
        height = maxSize;
        width = maxSize * ratio;
      }
    }

    canvas.width = width;
    canvas.height = height;

    ctx.drawImage(tempImg, 0, 0, width, height);

    const processedDataUrl = canvas.toDataURL('image/png');

    replaceElementWithImage(mediaElement, processedDataUrl, mediaPath);
  };
  tempImg.src = dataUrl;
}

function replaceElementWithImage(mediaElement, dataUrl, mediaPath) {
  const container = mediaElement.parentElement;
  const mediaId = mediaElement.id;
  const newImage = document.createElement('img');

  newImage.id = mediaId;
  newImage.src = dataUrl;

  const pathParts = mediaPath.split('.');
  const basePath = pathParts.slice(0, pathParts.length - 1).join('.');
  const newPath = `${basePath}.png`;

  container.replaceChild(newImage, mediaElement);

  const replaceBtn = container.querySelector('.replace-button');
  if (replaceBtn) {
    replaceBtn.setAttribute('onclick', `replaceMedia('${mediaId}', '${newPath}')`);
  }

  const rotateLeftBtn = container.querySelector('.rotate-button.left');
  const rotateRightBtn = container.querySelector('.rotate-button.right');

  if (rotateLeftBtn) {
    rotateLeftBtn.setAttribute('onclick', `rotateMedia('${mediaId}', 'left', '${newPath}', 'image')`);
  }

  if (rotateRightBtn) {
    rotateRightBtn.setAttribute('onclick', `rotateMedia('${mediaId}', 'right', '${newPath}', 'image')`);
  }

  const isVideoElement = mediaElement.tagName.toLowerCase() === 'video';

  if (isVideoElement && !container.querySelector('.crop-button')) {
    const controlsContainer = container.querySelector('.media-controls');

    if (controlsContainer) {
      const cropButton = document.createElement('span');
      cropButton.className = 'crop-button control-button';
      cropButton.setAttribute('onclick', `recropImage('${mediaId}', '${newPath}')`);
      cropButton.innerHTML = `
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M7 21C8.65685 21 10 19.6569 10 18C10 16.3431 8.65685 15 7 15C5.34315 15 4 16.3431 4 18C4 19.6569 5.34315 21 7 21Z" stroke="white" stroke-width="2"/>
                    <path d="M17 21C18.6569 21 20 19.6569 20 18C20 16.3431 18.6569 15 17 15C15.3431 15 14 16.3431 14 18C14 19.6569 15.3431 21 17 21Z" stroke="white" stroke-width="2"/>
                    <path d="M16.0001 3L8.66479 15.2255" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                    <path d="M8.00007 3L15.3066 15.1776" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
            `;

      controlsContainer.insertBefore(cropButton, controlsContainer.firstChild);
    }
  }

  const mainContainer = container.closest('.main-container');
  const copyBtn = mainContainer.nextElementSibling;

  if (copyBtn && copyBtn.classList.contains('copy-button')) {
    copyBtn.setAttribute('onclick', `copyImageToClipboard(document.getElementById('${mediaId}').src, event)`);
    copyBtn.textContent = 'copy image';
  }

  const libraryBtn = container.querySelector('.promo-lib-button');
  if (libraryBtn) libraryBtn.dataset.path = newPath;
  const albumBtn = container.querySelector('.album-button');
  if (albumBtn) albumBtn.dataset.path = newPath;

  fetch('/replace_media', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      media_data: dataUrl,
      file_path: mediaPath,
      new_file_path: newPath,
      media_type: 'image',
      tag: mainContainer ? mainContainer.dataset.tag : undefined
    })
  })
    .then(response => response.json())
    .then(async data => {
      if (data.success && data.media_url) {
        newImage.dataset.mediaUrl = data.media_url;
        newImage.src = `${data.media_url}?v=${Date.now()}`;
      }
      if (data.success && data.library_key && data.library_count != null && typeof promoLibUpdateBadges === 'function') {
        promoLibUpdateBadges([data.library_key], data.library_count);
      }
      showStatus(data.success ? "Success!" : "Error!");
      try { await saveBetweenQueueUsers(); } catch (_) { }
    })
    .catch(error => {
      console.error('Ошибка отправки данных на сервер:', error);
      showStatus('Server error...');
    });
}

function showStatus(message) {
  var element = document.getElementById('delete-status');
  element.textContent = message;
  element.classList.add('show');
  element.style.animation = 'slide-up 0.5s forwards';
  setTimeout(function () {
    element.classList.remove('show');
    element.style.animation = 'none';
  }, 5000);
}

function loadInitialQueueData() {

  const queueDataToSend = currentQueueData ? {
    queue_mode_enabled: currentQueueData.queue_mode_enabled || false,
    queue_running: currentQueueData.queue_running || false,
    current_user: currentQueueData.current_user || 0,
    total_users: currentQueueData.total_users || 0,
    status: currentQueueData.status || {},
    users: currentQueueData.users || []
  } : {};

  const browserDataToSend = currentBrowserData ? {
    browser_tab_counts: currentBrowserData.browser_tab_counts || {},
    queue_settings: currentBrowserData.queue_settings || {}
  } : {};

  fetch('/get-queue-data', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      queue_data: queueDataToSend,
      browser_data: browserDataToSend
    })
  })
    .then(response => {
      if (response.status === 204) {
        console.log('No changes in initial queue data');
        return null;
      }
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      return response.json();
    })
    .then(data => {
      if (data && data.success && data.queue_data && data.browser_data) {
        updateQueueStatus(data.queue_data, data.browser_data);

        setTimeout(() => {
          initializeDragAndDrop();
        }, 100);

        try {
          const shouldOpen = localStorage.getItem('queueDropdownOpen') === 'true';
          const dropdown = document.getElementById('queue-dropdown');
          if (dropdown) {
            if (shouldOpen) {
              dropdown.classList.add('show');
              try { restoreQueueDropdownScroll(); } catch (_) { }
            } else {
              dropdown.classList.remove('show');
            }
            try { _updateQueueArrow(); } catch (_) { }
          }
        } catch (_) { }
      }
    })
    .catch(error => console.log('Error loading initial queue data:', error));
}

let pollingActive = true;
let pollingTimeoutId = null;

function startQueueDataPolling() {
  function pollQueueData() {
    if (!pollingActive) return;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);

    const queueDataToSend = currentQueueData ? {
      queue_mode_enabled: currentQueueData.queue_mode_enabled || false,
      queue_running: currentQueueData.queue_running || false,
      current_user: currentQueueData.current_user || 0,
      total_users: currentQueueData.total_users || 0,
      status: currentQueueData.status || {},
      users: currentQueueData.users || []
    } : {};

    const browserDataToSend = currentBrowserData ? {
      browser_tab_counts: currentBrowserData.browser_tab_counts || {},
      queue_settings: currentBrowserData.queue_settings || {}
    } : {};

    fetch('/get-queue-data', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        queue_data: queueDataToSend,
        browser_data: browserDataToSend
      }),
      signal: controller.signal
    })
      .then(response => {
        clearTimeout(timeoutId);
        if (response.status === 204) {
          return null;
        }
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        return response.json();
      })
      .then(data => {
        if (data && data.success && data.queue_data && data.browser_data) {
          updateQueueStatus(data.queue_data, data.browser_data);

          try {
            const shouldOpen = localStorage.getItem('queueDropdownOpen') === 'true';
            const dropdown = document.getElementById('queue-dropdown');
            if (dropdown) {
              if (shouldOpen) {
                dropdown.classList.add('show');
                try {
                  restoreQueueDropdownScroll();
                } catch (_) { }
              } else {
                dropdown.classList.remove('show');
              }
            }
          } catch (_) { }
        }
      })
      .catch(error => {
        clearTimeout(timeoutId);
        if (error.name !== 'AbortError') {
          console.log('Queue polling error:', error);
        }
      })
      .finally(() => {
        if (pollingActive) {
          pollingTimeoutId = setTimeout(pollQueueData, 2000);
        }
      });
  }

  pollQueueData();
}

function stopQueueDataPolling() {
  pollingActive = false;
  if (pollingTimeoutId) {
    clearTimeout(pollingTimeoutId);
    pollingTimeoutId = null;
  }
}

let lastQueueRunning = null;

function checkQueueCompletion(currentQueueData) {

  if (currentQueueData.queue_running === false &&
    currentQueueData.total_users > 1 &&
    lastQueueRunning === true) {

    console.log('Queue finished with multiple users, showing completion modal');
    showQueueCompletionModal();
  } else if (currentQueueData.queue_running === false &&
    currentQueueData.total_users === 1 &&
    lastQueueRunning === true) {

    console.log('Queue finished with single user, no modal needed');
    showStatus('Queue processing completed!', 'success');
  }
  lastQueueRunning = currentQueueData.queue_running;
}

function saveBetweenQueueUsers() {
  if (!currentQueueData?.queue_mode_enabled) {
    return Promise.resolve();
  }

  if (currentQueueData?.skip_chat_id) {
    return Promise.resolve();
  }

  return new Promise((resolve, reject) => {
    try {
      const currentHtml = document.documentElement.outerHTML;

      if (!currentHtml || currentHtml.length < 100 ||
        (!currentHtml.includes('<!DOCTYPE html>') && !currentHtml.includes('<html>'))) {
        console.warn('Invalid HTML content detected, skipping save');
        resolve();
        return;
      }

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);

      fetch('/auto-save-user-state', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          html_content: currentHtml,
          save_type: 'full_state'
        }),
        signal: controller.signal
      })
        .then(response => {
          clearTimeout(timeoutId);
          if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
          }
          return response.json();
        })
        .then(data => {
          if (data.success) {
            console.log('State saved before switching user');
            resolve();
          } else {
            console.warn('Save failed:', data.error);
            reject(new Error(data.error || 'Unknown save error'));
          }
        })
        .catch(error => {
          clearTimeout(timeoutId);
          if (error.name === 'AbortError') {
            reject(new Error('Save operation timed out'));
          } else {
            console.error('Save error:', error);
            reject(error);
          }
        });

    } catch (error) {
      console.error('Error in saveBetweenQueueUsers:', error);
      reject(error);
    }
  });
}

function setupAutoSave() {
  if (!currentQueueData?.queue_mode_enabled) return;

  let saveTimeout;

  function triggerAutoSave() {
    clearTimeout(saveTimeout);
    saveTimeout = setTimeout(() => {
      saveBetweenQueueUsers().catch(err => {
        console.log('Auto-save failed:', err);
      });
    }, 2000);
  }

  document.addEventListener('change', (e) => {
    if (e.target.type === 'checkbox') {
      triggerAutoSave();
    }
  });

  const observer = new MutationObserver((mutations) => {
    let shouldSave = false;
    mutations.forEach((mutation) => {
      if (mutation.type === 'childList' && (mutation.removedNodes.length > 0 || mutation.addedNodes.length > 0)) {
        shouldSave = true;
      }
      if (mutation.type === 'attributes' && (mutation.attributeName === 'style' || mutation.attributeName === 'class')) {
        shouldSave = true;
      }
    });

    if (shouldSave) {
      triggerAutoSave();
    }
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['style', 'class', 'src']
  });
}

document.addEventListener('DOMContentLoaded', () => {
  setupStatusMonitor();

  loadAppState();
  loadInitialQueueData();
  startQueueDataPolling();
  setupAutoSave();

  _aqStartSendWatcher();

  setTimeout(() => {
    initializeDragAndDrop();
  }, 1000);

  (function enforceSingleActiveHintOnLoad() {
    try {
      const hintsContainer = document.getElementById('hints-container');
      if (!hintsContainer) return;
      const activeItem = hintsContainer.querySelector('.hint-item.active');
      const checked = hintsContainer.querySelectorAll('.hint-checkbox:checked');
      if (activeItem && checked.length > 1) {
        const allItems = hintsContainer.querySelectorAll('.hint-item');
        allItems.forEach(item => {
          const checkbox = item.querySelector('.hint-checkbox');
          if (!checkbox) return;
          if (item === activeItem) {
            checkbox.checked = true;
            item.classList.add('active');
          } else {
            checkbox.checked = false;
            item.classList.remove('active');
          }
        });
      }
    } catch (e) {
      console.warn('Failed to enforce single active hint on load:', e);
    }
  })();


  if (!document.getElementById('send-status')) {
    var statusElement = document.createElement('div');
    statusElement.id = 'send-status';
    statusElement.className = 'status-message';
    document.body.appendChild(statusElement);
  }

  const setupModal = (config) => {
    const {
      addBtn,
      saveBtn,
      modal,
      closeBtn,
      inputField
    } = config;

    const toggleModal = (show = false) => {
      modal?.classList.toggle('hidden', !show);
      if (inputField) inputField.value = '';
    };

    addBtn?.addEventListener('click', () => toggleModal(true));
    saveBtn?.addEventListener('click', () => toggleModal());
    closeBtn?.addEventListener('click', () => toggleModal());

    modal?.addEventListener('click', (event) => {
      if (event.target === modal) toggleModal();
    });
  };

  setupModal({
    addBtn: document.getElementById('add-hint-btn'),
    saveBtn: document.getElementById('save-hint-btn'),
    modal: document.getElementById('hint-modal'),
    closeBtn: document.getElementById('close-modal-btn'),
    inputField: document.getElementById('hint-input')
  });

  setupModal({
    addBtn: document.getElementById('add-general-hint-btn'),
    saveBtn: document.getElementById('save-general-hint-btn'),
    modal: document.getElementById('hint-modal-general'),
    closeBtn: document.getElementById('close-general-modal-btn'),
    inputField: document.getElementById('general-hint-input')
  });

  if (!localStorage.getItem('sortMode')) {
    localStorage.setItem('sortMode', 'usage');
  }

  try {
    const shouldOpen = localStorage.getItem('queueDropdownOpen') === 'true';
    const dropdown = document.getElementById('queue-dropdown');
    if (dropdown) {
      if (shouldOpen) {
        dropdown.classList.add('show');
        try {
          restoreQueueDropdownScroll();
        } catch (_) { }
      }
      else dropdown.classList.remove('show');

      dropdown.addEventListener('scroll', () => {
        if (queueScrollSaveRaf) return;
        queueScrollSaveRaf = requestAnimationFrame(() => {
          queueScrollSaveRaf = null;
          try {
            saveQueueDropdownScroll();
          } catch (_) { }
        });
      }, { passive: true });
    }

    const aqShouldOpen = shouldOpen && localStorage.getItem('autoQueuePanelOpen') === 'true';
    const aqPanel = document.getElementById('auto-queue-panel');
    if (aqPanel) {
      if (aqShouldOpen) {
        aqPanel.style.display = 'block';

        if (typeof renderAQList === 'function' && typeof updateAQStartWrap === 'function') {
          fetch('/auto-queue-scan-status')
            .then(r => r.json())
            .then(data => {
              renderAQList(data.candidates || []);
              if (data.candidates && data.candidates.length > 0) {
                updateAQStartWrap(data.candidates);
              }
              try { restoreAutoQueuePanelScroll(); } catch (_) { }
            }).catch(() => { });
        } else {
          try { restoreAutoQueuePanelScroll(); } catch (_) { }
        }
      } else {
        aqPanel.style.display = 'none';
      }

      let aqScrollSaveRaf = null;
      aqPanel.addEventListener('scroll', () => {
        if (aqScrollSaveRaf) return;
        aqScrollSaveRaf = requestAnimationFrame(() => {
          aqScrollSaveRaf = null;
          try { saveAutoQueuePanelScroll(); } catch (_) { }
        });
      }, { passive: true });
    }
  } catch (_) { }

  const activeNumber = localStorage.getItem('activeButtonNumber') || '0';

  setTimeout(() => {
    updateActiveButton(activeNumber);

    const activeButtons = document.querySelectorAll('.message-button.active');
    if (activeButtons.length > 1) {
      console.warn('Multiple active buttons detected, fixing...');
      activeButtons.forEach((btn, index) => {
        if (index > 0) {
          btn.classList.remove('active');
        }
      });
    }
  }, 100);

  const currentMode = localStorage.getItem('sortMode');
  document.querySelectorAll('.sort-btn').forEach(btn => {
    btn.classList.remove('active');
  });
  try {
    document.querySelector(`button[onclick*="switchSortMode('${currentMode}')"]`).classList.add('active');
    const hintsWrapper = document.querySelector('.hints-wrapper')
    const hints = Array.from(hintsWrapper.querySelectorAll('.hint-item'));
    const sortedHints = currentMode === 'usage'
      ? sort_hints_by_usage(hints)
      : sort_hints_by_time(hints);
    hintsWrapper.replaceChildren(...sortedHints);
  }
  catch { }
});

async function deleteMedia(mediaId, mediaPath, messageIndex) {
  if (!confirm('Are you sure you want to delete this media?')) {
    return;
  }

  messageIndex = parseInt(messageIndex);

  try {
    const chatIdRaw = document.getElementById('chat-id').textContent;
    const chatId = chatIdRaw.replace(/"/g, '').trim();

    if (!mediaId || !mediaPath || isNaN(messageIndex)) {
      console.error('Missing parameters:', { mediaId, mediaPath, messageIndex });
      return;
    }

    const response = await fetch('/delete-media', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        media_id: mediaId,
        media_path: mediaPath,
        message_index: messageIndex,
        chat_id: chatId,
        user_index: (currentQueueData && typeof currentQueueData.current_user === 'number') ? currentQueueData.current_user : null,
        confirmed: true
      })
    });

    const data = await response.json();

    if (data.success) {
      const mediaContainer = document.getElementById(mediaId)?.closest('.main-container');
      if (mediaContainer) {

        let nextElement = mediaContainer.nextElementSibling;
        while (nextElement) {
          if (nextElement.classList.contains('button-container')) {
            nextElement.remove();
            break;
          }
          nextElement = nextElement.nextElementSibling;
        }

        const copyImgButton = mediaContainer.nextElementSibling;
        if (copyImgButton && copyImgButton.classList.contains('copy-button') && copyImgButton.classList.contains('img')) {
          copyImgButton.remove();
        }

        mediaContainer.remove();
      }
      const textBlock = document.getElementById(`text-block-${messageIndex}`);
      if (textBlock) {
        textBlock.remove();
      }
      const lenMessagesDiv = document.querySelector('.len-messages');

      if (lenMessagesDiv) {
        const parts = lenMessagesDiv.textContent.split('/');
        let currentCount = parseInt(parts[0]);
        let totalCount = parseInt(parts[1]);
        if (currentCount > totalCount) {
          currentCount = totalCount
        }
        lenMessagesDiv.textContent = `${currentCount - 1} / ${totalCount - 1}`;
        newNumber = currentCount - 1;
      }

      const allSeparators = document.querySelectorAll('.message-separator');
      allSeparators.forEach(separator => {
        let hasMediaBelow = false;
        let nextElement = separator.nextElementSibling;

        while (nextElement) {
          if (nextElement.classList.contains('main-container')) {
            const mediaElement = nextElement.querySelector('img, video');
            if (mediaElement) {
              hasMediaBelow = true;
              break;
            }
          }

          if (nextElement.classList.contains('message-separator')) {
            break;
          }
          nextElement = nextElement.nextElementSibling;
        }

        if (!hasMediaBelow) {
          separator.remove();
        }
      });

      const allContainers = document.querySelectorAll('.main-container');

      allContainers.forEach((container, index) => {
        const imageNumber = container.querySelector('.image-number');
        if (imageNumber) {
          imageNumber.textContent = index;
        }

        const mediaElement = container.querySelector('img, video');
        if (mediaElement) {
          const mediaId = mediaElement.id;

          const deleteButton = container.querySelector('.delete-button');
          let mediaPath = '';
          if (deleteButton) {
            const onclickAttr = deleteButton.getAttribute('onclick');
            const match = onclickAttr.match(/deleteMedia\('.*?', '(.*?)',/);
            if (match) {
              mediaPath = match[1];
            }
          }

          if (mediaPath) {
            if (deleteButton) {
              const newOnclick = `deleteMedia('${mediaId}', '${mediaPath}', ${index})`;
              deleteButton.setAttribute('onclick', newOnclick);
            }

            const rotateLeftButton = container.querySelector('.rotate-button.left');
            if (rotateLeftButton) {
              rotateLeftButton.setAttribute('onclick', `rotateMedia('${mediaId}', 'left', '${mediaPath}', '${mediaElement.tagName.toLowerCase()}')`);
            }
            const rotateRightButton = container.querySelector('.rotate-button.right');
            if (rotateRightButton) {
              rotateRightButton.setAttribute('onclick', `rotateMedia('${mediaId}', 'right', '${mediaPath}', '${mediaElement.tagName.toLowerCase()}')`);
            }

            const replaceButton = container.querySelector('.replace-button');
            if (replaceButton) {
              replaceButton.setAttribute('onclick', `replaceMedia('${mediaId}', '${mediaPath}')`);
            }

            const cropButton = container.querySelector('.crop-button');
            if (cropButton && mediaElement.tagName.toLowerCase() === 'img') {
              cropButton.setAttribute('onclick', `recropImage('${mediaId}', '${mediaPath}')`);
            }
          } else {
            console.error('Failed to extract mediaPath for container:', index);
          }
        }
      });

      try {
        const resHints = await fetch('/get-hints', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ chat_id: chatId })
        });
        const hintsPayload = await resHints.json();
        if (hintsPayload && hintsPayload.success) {
          const personal = hintsPayload.personal || {};
          const general = hintsPayload.general || { hints: [], checkbox: '' };
          const container = document.getElementById('hints-container');
          if (container) {

            container.innerHTML = '';

            const personalKeys = Object.keys(personal).filter(k => k !== 'now' && k !== 'checkbox');
            const activePersonal = personal.checkbox && personalKeys.includes(personal.checkbox) ? personal.checkbox : '';
            const activeGeneral = general.checkbox || '';

            let currentMode = localStorage.getItem('sortMode') || 'usage';
            let html = `
                            <div class="sort-buttons">
                                <button onclick="switchSortMode('usage')" class="sort-btn ${currentMode === 'usage' ? 'active' : ''}">
                                    <svg width="24" height="24" viewBox="0 0 16 16" xmlns="http://www.w3.org/2000/svg" fill="#000000" class="bi bi-sort-numeric-down-alt">
                                        <g id="SVGRepo_iconCarrier">
                                            <path fill-rule="evenodd" clip-rule="evenodd" d="M11.36 7.098c-1.137 0-1.708-.657-1.762-1.278h1.004c.058.223.343.45.773.45.824 0 1.164-.829 1.133-1.856h-.059c-.148.39-.57.742-1.261.742-.91 0-1.72-.613-1.72-1.758 0-1.148.848-1.836 1.973-1.836 1.09 0 2.063.637 2.063 2.688 0 1.867-.723 2.848-2.145 2.848zm.062-2.735c.504 0 .933-.336.933-.972 0-.633-.398-1.008-.94-1.008-.52 0-.927.375-.927 1 0 .64.418.98.934.98z"/>
                                            <path d="M12.438 8.668V14H11.39V9.684h-.051l-1.211.859v-.969l1.262-.906h1.046zM4.5 2.5a.5.5 0 0 0-1 0v9.793l-1.146-1.147a.5.5 0 0 0-.708.708l2 1.999.007.007a.497.497 0 0 0 .7-.006l2-2a.5.5 0 0 0-.707-.708L4.5 12.293V2.5z"/>
                                        </g>
                                    </svg>
                                </button>
                                <button onclick="switchSortMode('time')" class="sort-btn ${currentMode === 'time' ? 'active' : ''}">
                                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" stroke="#000000" stroke-width="0.00024">
                                        <g id="SVGRepo_iconCarrier">
                                            <path fill-rule="evenodd" clip-rule="evenodd" d="M1.25 7C1.25 6.58579 1.58579 6.25 2 6.25H10C10.4142 6.25 10.75 6.58579 10.75 7C10.75 7.41421 10.4142 7.75 10 7.75H2C1.58579 7.75 1.25 7.41421 1.25 7ZM17 7.75C14.6528 7.75 12.75 9.65279 12.75 12C12.75 14.3472 14.6528 16.25 17 16.25C19.3472 16.25 21.25 14.3472 21.25 12C21.25 9.65279 19.3472 7.75 17 7.75ZM11.25 12C11.25 8.82436 13.8244 6.25 17 6.25C20.1756 6.25 22.75 8.82436 22.75 12C22.75 15.1756 20.1756 17.75 17 17.75C13.8244 17.75 11.25 15.1756 11.25 12ZM17 9.25C17.4142 9.25 17.75 9.58579 17.75 10V11.5664L18.5668 12.5088C18.838 12.8218 18.8042 13.2955 18.4912 13.5668C18.1782 13.838 17.7045 13.8042 17.4332 13.4912L16.4332 12.3374C16.3151 12.201 16.25 12.0266 16.25 11.8462V10C16.25 9.58579 16.5858 9.25 17 9.25ZM1.25 12C1.25 11.5858 1.58579 11.25 2 11.25H8C8.41421 11.25 8.75 11.5858 8.75 12C8.75 12.4142 8.41421 12.75 8 12.75H2C1.58579 12.75 1.25 12.4142 1.25 12ZM1.25 17C1.25 16.5858 1.58579 16.25 2 16.25H10C10.4142 16.25 10.75 16.5858 10.75 17C10.75 17.4142 10.4142 17.75 10 17.75H2C1.58579 17.75 1.25 17.4142 1.25 17Z" fill="#000000"/>
                                        </g>
                                    </svg>
                                </button>
                            </div>
                            <div class="hints-wrapper">`;

            if (activePersonal) {
              html += `
                                <div class="hint-item active">
                                    <div class="hint-wrapper">
                                        <input type="checkbox" id="checkbox-personal-${activePersonal}" checked class="hint-checkbox" onchange="updateHintCheckbox('${hintsPayload.chat_id}', '${activePersonal}', 'update', 'personal')">
                                        <label for="checkbox-personal-${activePersonal}" class="hint-label">${activePersonal}</label>
                                        <button class="hint-delete-btn" onclick="deleteHint('${hintsPayload.chat_id}', '${activePersonal}', 'personal')" aria-label="Delete personal hint">
                                            <svg xmlns="http://www.w3.org/2000/svg" x="0px" y="0px" width="32" height="32" viewBox="0 0 64 64">
                                                <rect width="48" height="10" x="7" y="7" fill="#f9e3ae" rx="2" ry="2"></rect>
                                                <rect width="36" height="4" x="13" y="55" fill="#f9e3ae" rx="2" ry="2"></rect>
                                                <path fill="#c2cde7" d="M47 55L15 55 10 17 52 17 47 55z"></path>
                                                <path fill="#ced8ed" d="M25 55L15 55 10 17 24 17 25 55z"></path>
                                                <path fill="#b5c4e0" d="M11,17v2a3,3 0,0,0 3,3H38L37,55H47l5-38Z"></path>
                                                <path fill="#8d6c9f" d="M16 10a1 1 0 0 0-1 1v2a1 1 0 0 0 2 0V11A1 1 0 0 0 16 10zM11 10a1 1 0 0 0-1 1v2a1 1 0 0 0 2 0V11A1 1 0 0 0 11 10zM21 10a1 1 0 0 0-1 1v2a1 1 0 0 0 2 0V11A1 1 0 0 0 21 10zM26 10a1 1 0 0 0-1 1v2a1 1 0 0 0 2 0V11A1 1 0 0 0 26 10zM31 10a1 1 0 0 0-1 1v2a1 1 0 0 0 2 0V11A1 1 0 0 0 31 10zM36 10a1 1 0 0 0-1 1v2a1 1 0 0 0 2 0V11A1 1 0 0 0 36 10zM41 10a1 1 0 0 0-1 1v2a1 1 0 0 0 2 0V11A1 1 0 0 0 41 10zM46 10a1 1 0 0 0-1 1v2a1 1 0 0 0 2 0V11A1 1 0 0 0 46 10zM51 10a1 1 0 0 0-1 1v2a1 1 0 0 0 2 0V11A1 1 0 0 0 51 10z"></path>
                                                <path fill="#8d6c9f" d="M53,6H9A3,3 0 0 0 6,9v6a3,3 0,0,0 3,3c0,.27 4.89 36.22 4.89 36.22A3 3 0 0 0 15 60H47a3,3 0 0 0 1.11 -5.78l2.28 -17.3a1 1 0 0 0 .06 -.47L52.92 18H53a3,3 0 0 0 3 -3V9A3,3 0 0 0 53 6ZM24.59 18l5 5 -4.78 4.78a1 1 0 1 0 1.41 1.41L31 24.41 37.59 31 31 37.59l-7.29 -7.29h0l-5.82 -5.82a1 1 0 0 0 -1.41 1.41L21.41 31l-7.72 7.72L12.33 27.08 21.41 18Zm16 0 3.33 3.33a1 1 0 0 0 1.41 -1.41L43.41 18h7.17L39 29.59 32.41 23l5 -5Zm-11 21L23 45.59l-5.11 -5.11a1 1 0 0 0 -1.41 1.41L21.59 47l-5.86 5.86L14.2 41.22l8.8 -8.8Zm7.25 4.42L32.41 39 39 32.41l5.14 5.14a1 1 0 0 0 1.41 -1.41L40.41 31 47 24.41l2.67 2.67 -1.19 9L38.3 46.28h0L31 53.59 24.41 47 31 40.41l4.42 4.42a1 1 0 0 0 1.41 -1.41ZM23 48.41 28.59 54H17.41Zm16 0L44.59 54H33.41ZM40.41 47 48 39.37 46.27 52.86ZM50 24.58 48.41 23l2.06 -2.06Zm-19-3L27.41 18h7.17Zm-19.47 -.64L13.59 23 12 24.58Zm3.47 .64L11.41 18h7.17ZM47 58H15a1,1 0,0,1 0 -2H47a1,1 0,0,1 0 2Zm7 -43a1,1 0,0,1 -1 1H9a1,1 0,0,1 -1 -1V9A3,3 0,0,1 9 8H53a1,1 0,0,1 1 1Z"></path>
                                            </svg>
                                        </button>
                                    </div>
                                </div>`;
            }
            personalKeys.filter(k => k !== activePersonal).forEach(h => {
              html += `
                                <div class="hint-item">
                                    <div class="hint-wrapper">
                                        <input type="checkbox" id="checkbox-personal-${h}" class="hint-checkbox" onchange="updateHintCheckbox('${hintsPayload.chat_id}', '${h}', 'update', 'personal')">
                                        <label for="checkbox-personal-${h}" class="hint-label">${h}</label>
                                        <button class="hint-delete-btn" onclick="deleteHint('${hintsPayload.chat_id}', '${h}', 'personal')" aria-label="Delete personal hint">
                                            <svg xmlns="http://www.w3.org/2000/svg" x="0px" y="0px" width="32" height="32" viewBox="0 0 64 64">
                                                <rect width="48" height="10" x="7" y="7" fill="#f9e3ae" rx="2" ry="2"></rect>
                                                <rect width="36" height="4" x="13" y="55" fill="#f9e3ae" rx="2" ry="2"></rect>
                                                <path fill="#c2cde7" d="M47 55L15 55 10 17 52 17 47 55z"></path>
                                                <path fill="#ced8ed" d="M25 55L15 55 10 17 24 17 25 55z"></path>
                                                <path fill="#b5c4e0" d="M11,17v2a3,3 0,0,0 3,3H38L37,55H47l5-38Z"></path>
                                                <path fill="#8d6c9f" d="M16 10a1 1 0 0 0-1 1v2a1 1 0 0 0 2 0V11A1 1 0 0 0 16 10zM11 10a1 1 0 0 0-1 1v2a1 1 0 0 0 2 0V11A1 1 0 0 0 11 10zM21 10a1 1 0 0 0-1 1v2a1 1 0 0 0 2 0V11A1 1 0 0 0 21 10zM26 10a1 1 0 0 0-1 1v2a1 1 0 0 0 2 0V11A1 1 0 0 0 26 10zM31 10a1 1 0 0 0-1 1v2a1 1 0 0 0 2 0V11A1 1 0 0 0 31 10zM36 10a1 1 0 0 0-1 1v2a1 1 0 0 0 2 0V11A1 1 0 0 0 36 10zM41 10a1 1 0 0 0-1 1v2a1 1 0 0 0 2 0V11A1 1 0 0 0 41 10zM46 10a1 1 0 0 0-1 1v2a1 1 0 0 0 2 0V11A1 1 0 0 0 46 10zM51 10a1 1 0 0 0-1 1v2a1 1 0 0 0 2 0V11A1 1 0 0 0 51 10z"></path>
                                                <path fill="#8d6c9f" d="M53,6H9A3,3 0 0 0 6,9v6a3,3 0,0,0 3,3c0,.27 4.89 36.22 4.89 36.22A3 3 0 0 0 15 60H47a3,3 0 0 0 1.11 -5.78l2.28 -17.3a1 1 0 0 0 .06 -.47L52.92 18H53a3,3 0 0 0 3 -3V9A3,3 0 0 0 53 6ZM24.59 18l5 5 -4.78 4.78a1 1 0 1 0 1.41 1.41L31 24.41 37.59 31 31 37.59l-7.29 -7.29h0l-5.82 -5.82a1 1 0 0 0 -1.41 1.41L21.41 31l-7.72 7.72L12.33 27.08 21.41 18Zm16 0 3.33 3.33a1 1 0 0 0 1.41 -1.41L43.41 18h7.17L39 29.59 32.41 23l5 -5Zm-11 21L23 45.59l-5.11 -5.11a1 1 0 0 0 -1.41 1.41L21.59 47l-5.86 5.86L14.2 41.22l8.8 -8.8Zm7.25 4.42L32.41 39 39 32.41l5.14 5.14a1 1 0 0 0 1.41 -1.41L40.41 31 47 24.41l2.67 2.67 -1.19 9L38.3 46.28h0L31 53.59 24.41 47 31 40.41l4.42 4.42a1 1 0 0 0 1.41 -1.41ZM23 48.41 28.59 54H17.41Zm16 0L44.59 54H33.41ZM40.41 47 48 39.37 46.27 52.86ZM50 24.58 48.41 23l2.06 -2.06Zm-19-3L27.41 18h7.17Zm-19.47 -.64L13.59 23 12 24.58Zm3.47 .64L11.41 18h7.17ZM47 58H15a1,1 0,0,1 0 -2H47a1,1 0,0,1 0 2Zm7 -43a1,1 0,0,1 -1 1H9a1,1 0,0,1 -1 -1V9A3,3 0,0,1 9 8H53a1,1 0,0,1 1 1Z"></path>
                                            </svg>
                                        </button>
                                    </div>
                                </div>`;
            });
            const generalHints = Array.isArray(general.hints) ? general.hints : [];
            generalHints.forEach(h => {
              const isChecked = activeGeneral && h === activeGeneral;
              html += `
                                <div class="hint-item general-hint ${isChecked ? 'active' : ''}">
                                    <div class="hint-wrapper">
                                        <input type="checkbox" id="checkbox-general-${h}" ${isChecked ? 'checked' : ''} class="hint-checkbox" onchange="updateHintCheckbox('${hintsPayload.chat_id}', '${h}', 'update', 'general')">
                                        <label for="checkbox-general-${h}" class="hint-label general">${h}</label>
                                        <button class="hint-delete-btn" onclick="deleteHint('${hintsPayload.chat_id}', '${h}', 'general')" aria-label="Delete general hint">
                                            <svg xmlns="http://www.w3.org/2000/svg" x="0px" y="0px" width="32" height="32" viewBox="0 0 64 64">
                                                <rect width="48" height="10" x="7" y="7" fill="#f9e3ae" rx="2" ry="2"></rect>
                                                <rect width="36" height="4" x="13" y="55" fill="#f9e3ae" rx="2" ry="2"></rect>
                                                <path fill="#c2cde7" d="M47 55L15 55 10 17 52 17 47 55z"></path>
                                                <path fill="#ced8ed" d="M25 55L15 55 10 17 24 17 25 55z"></path>
                                                <path fill="#b5c4e0" d="M11,17v2a3,3 0,0,0 3,3H38L37,55H47l5-38Z"></path>
                                                <path fill="#8d6c9f" d="M16 10a1 1 0 0 0-1 1v2a1 1 0 0 0 2 0V11A1 1 0 0 0 16 10zM11 10a1 1 0 0 0-1 1v2a1 1 0 0 0 2 0V11A1 1 0 0 0 11 10zM21 10a1 1 0 0 0-1 1v2a1 1 0 0 0 2 0V11A1 1 0 0 0 21 10zM26 10a1 1 0 0 0-1 1v2a1 1 0 0 0 2 0V11A1 1 0 0 0 26 10zM31 10a1 1 0 0 0-1 1v2a1 1 0 0 0 2 0V11A1 1 0 0 0 31 10zM36 10a1 1 0 0 0-1 1v2a1 1 0 0 0 2 0V11A1 1 0 0 0 36 10zM41 10a1 1 0 0 0-1 1v2a1 1 0 0 0 2 0V11A1 1 0 0 0 41 10zM46 10a1 1 0 0 0-1 1v2a1 1 0 0 0 2 0V11A1 1 0 0 0 46 10zM51 10a1 1 0 0 0-1 1v2a1 1 0 0 0 2 0V11A1 1 0 0 0 51 10z"></path>
                                                <path fill="#8d6c9f" d="M53,6H9A3,3 0 0 0 6,9v6a3,3 0,0,0 3,3c0,.27 4.89 36.22 4.89 36.22A3 3 0 0 0 15 60H47a3,3 0 0 0 1.11 -5.78l2.28 -17.3a1 1 0 0 0 .06 -.47L52.92 18H53a3,3 0 0 0 3 -3V9A3,3 0 0 0 53 6ZM24.59 18l5 5 -4.78 4.78a1 1 0 1 0 1.41 1.41L31 24.41 37.59 31 31 37.59l-7.29 -7.29h0l-5.82 -5.82a1 1 0 0 0 -1.41 1.41L21.41 31l-7.72 7.72L12.33 27.08 21.41 18Zm16 0 3.33 3.33a1 1 0 0 0 1.41 -1.41L43.41 18h7.17L39 29.59 32.41 23l5 -5Zm-11 21L23 45.59l-5.11 -5.11a1 1 0 0 0 -1.41 1.41L21.59 47l-5.86 5.86L14.2 41.22l8.8 -8.8Zm7.25 4.42L32.41 39 39 32.41l5.14 5.14a1 1 0 0 0 1.41 -1.41L40.41 31 47 24.41l2.67 2.67 -1.19 9L38.3 46.28h0L31 53.59 24.41 47 31 40.41l4.42 4.42a1 1 0 0 0 1.41 -1.41ZM23 48.41 28.59 54H17.41Zm16 0L44.59 54H33.41ZM40.41 47 48 39.37 46.27 52.86ZM50 24.58 48.41 23l2.06 -2.06Zm-19-3L27.41 18h7.17Zm-19.47 -.64L13.59 23 12 24.58Zm3.47 .64L11.41 18h7.17ZM47 58H15a1,1 0,0,1 0 -2H47a1,1 0,0,1 0 2Zm7 -43a1,1 0,0,1 -1 1H9a1,1 0,0,1 -1 -1V9A3,3 0,0,1 9 8H53a1,1 0,0,1 1 1Z"></path>
                                            </svg>
                                        </button>
                                    </div>
                                </div>`;
            });

            html += '</div>';

            container.innerHTML = html;

            const deleteBtnSvg = `
                            <svg xmlns="http://www.w3.org/2000/svg" x="0px" y="0px" width="32" height="32" viewBox="0 0 64 64">
                                <rect width="48" height="10" x="7" y="7" fill="#f9e3ae" rx="2" ry="2"></rect>
                                <rect width="36" height="4" x="13" y="55" fill="#f9e3ae" rx="2" ry="2"></rect>
                                <path fill="#c2cde7" d="M47 55L15 55 10 17 52 17 47 55z"></path>
                                <path fill="#ced8ed" d="M25 55L15 55 10 17 24 17 25 55z"></path>
                                <path fill="#b5c4e0" d="M11,17v2a3,3 0,0,0 3,3H38L37,55H47l5-38Z"></path>
                                <path fill="#8d6c9f" d="M16 10a1 1 0 0 0-1 1v2a1 1 0 0 0 2 0V11A1 1 0 0 0 16 10zM11 10a1 1 0 0 0-1 1v2a1 1 0 0 0 2 0V11A1 1 0 0 0 11 10zM21 10a1 1 0 0 0-1 1v2a1 1 0 0 0 2 0V11A1 1 0 0 0 21 10zM26 10a1 1 0 0 0-1 1v2a1 1 0 0 0 2 0V11A1 1 0 0 0 26 10zM31 10a1 1 0 0 0-1 1v2a1 1 0 0 0 2 0V11A1 1 0 0 0 31 10zM36 10a1 1 0 0 0-1 1v2a1 1 0 0 0 2 0V11A1 1 0 0 0 36 10zM41 10a1 1 0 0 0-1 1v2a1 1 0 0 0 2 0V11A1 1 0 0 0 41 10zM46 10a1 1 0 0 0-1 1v2a1 1 0 0 0 2 0V11A1 1 0 0 0 46 10zM51 10a1 1 0 0 0-1 1v2a1 1 0 0 0 2 0V11A1 1 0 0 0 51 10z"></path>
                                <path fill="#8d6c9f" d="M53,6H9A3,3 0 0 0 6,9v6a3,3 0,0,0 3,3c0,.27 4.89 36.22 4.89 36.22A3 3 0 0 0 15 60H47a3,3 0 0 0 1.11 -5.78l2.28 -17.3a1 1 0 0 0 .06 -.47L52.92 18H53a3,3 0 0 0 3 -3V9A3,3 0 0 0 53 6ZM24.59 18l5 5 -4.78 4.78a1 1 0 1 0 1.41 1.41L31 24.41 37.59 31 31 37.59l-7.29 -7.29h0l-5.82 -5.82a1 1 0 0 0 -1.41 1.41L21.41 31l-7.72 7.72L12.33 27.08 21.41 18Zm16 0 3.33 3.33a1 1 0 0 0 1.41 -1.41L43.41 18h7.17L39 29.59 32.41 23l5 -5Zm-11 21L23 45.59l-5.11 -5.11a1 1 0 0 0 -1.41 1.41L21.59 47l-5.86 5.86L14.2 41.22l8.8 -8.8Zm7.25 4.42L32.41 39 39 32.41l5.14 5.14a1 1 0 0 0 1.41 -1.41L40.41 31 47 24.41l2.67 2.67 -1.19 9L38.3 46.28h0L31 53.59 24.41 47 31 40.41l4.42 4.42a1 1 0 0 0 1.41 -1.41ZM23 48.41 28.59 54H17.41Zm16 0L44.59 54H33.41ZM40.41 47 48 39.37 46.27 52.86ZM50 24.58 48.41 23l2.06 -2.06Zm-19-3L27.41 18h7.17Zm-19.47 -.64L13.59 23 12 24.58Zm3.47 .64L11.41 18h7.17ZM47 58H15a1,1 0,0,1 0 -2H47a1,1 0,0,1 0 2Zm7 -43a1,1 0,0,1 -1 1H9a1,1 0,0,1 -1 -1V9A3,3 0,0,1 9 8H53a1,1 0,0,1 1 1Z"></path>
                            </svg>`;

            container.querySelectorAll('.hint-delete-btn').forEach(btn => {
              if (!btn.innerHTML || btn.innerHTML.trim() === '') {
                btn.innerHTML = deleteBtnSvg;
              }
            });

            try { switchSortMode(currentMode); } catch (_) { }

            const hintsDataScript = document.getElementById('hints-data');
            if (hintsDataScript) {
              const existing = (() => { try { return JSON.parse(hintsDataScript.textContent || '{}'); } catch (_) { return {}; } })();
              if (hintsPayload.chat_id) {
                existing[String(hintsPayload.chat_id)] = personal;
                hintsDataScript.textContent = JSON.stringify(existing);
              }
            }
          }
        }
      } catch (e) {
        console.warn('Failed to refresh hints after deletion', e);
      }

      try {
        if (currentQueueData && currentQueueData.queue_mode_enabled) {
          const userIndex = currentQueueData.current_user;
          if (currentQueueData.users && typeof userIndex === 'number' && currentQueueData.users[userIndex]) {
            if (typeof data.active_hint === 'string') {
              currentQueueData.users[userIndex].active_hint = data.active_hint;
            }

            const userButtonsDiv = document.getElementById('user-buttons');
            if (userButtonsDiv) {
              try {
                updateQueueStatus(currentQueueData, currentBrowserData || null);
              } catch (_) { }
            }
          }
        }
      } catch (_) { }

      try {
        await saveBetweenQueueUsers();
      } catch (err) {
        console.warn('Auto-save after delete failed:', err);
      }
    } else {
      console.error('Failed to delete media:', data.error);
    }
  } catch (error) {
    console.error('Error deleting media:', error);
  }
}

let draggedElement = null;
let draggedIndex = null;
let dropTarget = null;
let dragPlaceholder = null;
let dragOffsetX = 0;
let dragOffsetY = 0;
let dragContainer = null;
let isCustomDragging = false;
let dragRaf = 0;
let dragNextX = 0;
let dragNextY = 0;

function initializeDragAndDrop() {
  const userButtonsDiv = document.getElementById('user-buttons');
  if (!userButtonsDiv) return;

  updateDragAndDropListeners();
}

const dragReadyUsers = new WeakSet();

function updateDragAndDropListeners() {
  const userButtonsDiv = document.getElementById('user-buttons');
  if (!userButtonsDiv) return;

  const queueUsers = userButtonsDiv.querySelectorAll('.queue-user-item');

  if (queueUsers.length === 0) {
    return;
  }

  queueUsers.forEach((userElement, index) => {
    userElement.setAttribute('data-user-index', index);
    if (dragReadyUsers.has(userElement)) return;
    dragReadyUsers.add(userElement);
    userElement.removeAttribute('data-drag-listeners-attached');
    userElement.removeAttribute('draggable');
    userElement.addEventListener('mousedown', startCustomDrag);
    userElement.style.cursor = 'grab';
  });
}

function startCustomDrag(e) {
  if (e.button !== 0) return;
  const targetDeleteBtn = e.target.closest('.user-delete-btn');
  if (targetDeleteBtn) return;
  const targetSelectCheck = e.target.closest('.user-select-check');
  if (targetSelectCheck) return;
  const targetUserBtn = e.target.closest('.user-btn');
  if (targetUserBtn) return;

  draggedElement = e.currentTarget.closest('.queue-user-item');
  if (!draggedElement) return;

  dragContainer = draggedElement.parentElement;
  const rect = draggedElement.getBoundingClientRect();
  draggedIndex = parseInt(draggedElement.getAttribute('data-user-index'));
  if (!Number.isInteger(draggedIndex) || draggedIndex < 0) return;

  isCustomDragging = true;
  document.body.classList.add('drag-active-cursor');
  draggedElement.classList.add('dragging');

  dragOffsetX = e.clientX - rect.left;
  dragOffsetY = e.clientY - rect.top;

  dragPlaceholder = document.createElement('div');
  dragPlaceholder.className = 'queue-user-placeholder';
  dragPlaceholder.style.height = rect.height + 'px';
  dragPlaceholder.style.marginBottom = getComputedStyle(draggedElement).marginBottom;

  draggedElement.parentNode.insertBefore(dragPlaceholder, draggedElement);

  draggedElement.style.width = rect.width + 'px';
  draggedElement.style.position = 'fixed';
  draggedElement.style.left = '0px';
  draggedElement.style.top = '0px';
  draggedElement.style.transform = `translate3d(${(e.clientX - dragOffsetX)}px, ${(e.clientY - dragOffsetY)}px, 0)`;
  draggedElement.style.zIndex = '10001';
  draggedElement.style.pointerEvents = 'none';
  draggedElement.style.transition = 'none';
  draggedElement.style.willChange = 'transform';

  document.addEventListener('mousemove', onCustomDragMove);
  document.addEventListener('mouseup', endCustomDrag);
  e.preventDefault();
}

function onCustomDragMove(e) {
  if (!isCustomDragging || !draggedElement) return;
  dragNextX = e.clientX - dragOffsetX;
  dragNextY = e.clientY - dragOffsetY;
  if (!dragRaf) {
    dragRaf = requestAnimationFrame(() => {
      if (draggedElement) {
        draggedElement.style.transform = `translate3d(${dragNextX}px, ${dragNextY}px, 0)`;
      }
      dragRaf = 0;
    });
  }

  const siblings = Array.from(dragContainer.querySelectorAll('.queue-user-item')).filter(el => el !== draggedElement);
  const mouseY = e.clientY;

  let inserted = false;
  for (let i = 0; i < siblings.length; i++) {
    const r = siblings[i].getBoundingClientRect();
    const centerY = r.top + r.height / 2;
    if (mouseY < centerY) {
      dragContainer.insertBefore(dragPlaceholder, siblings[i]);
      inserted = true;
      break;
    }
  }
  if (!inserted) {
    dragContainer.appendChild(dragPlaceholder);
  }
}

function endCustomDrag() {
  if (!isCustomDragging || !draggedElement) return;
  document.removeEventListener('mousemove', onCustomDragMove);
  document.removeEventListener('mouseup', endCustomDrag);
  if (dragRaf) {
    cancelAnimationFrame(dragRaf);
    dragRaf = 0;
  }

  const placeholderIndex = Array.from(dragContainer.children).indexOf(dragPlaceholder);
  let targetIndex = placeholderIndex;
  if (Number.isInteger(placeholderIndex) && Number.isInteger(draggedIndex) && placeholderIndex > draggedIndex) {
    targetIndex = placeholderIndex - 1;
  }

  draggedElement.style.position = '';
  draggedElement.style.left = '';
  draggedElement.style.top = '';
  draggedElement.style.width = '';
  draggedElement.style.zIndex = '';
  draggedElement.style.pointerEvents = '';
  draggedElement.style.transform = '';
  draggedElement.style.willChange = '';
  draggedElement.style.transition = '';
  draggedElement.classList.remove('dragging');
  document.body.classList.remove('drag-active-cursor');

  dragContainer.insertBefore(draggedElement, dragPlaceholder);
  dragPlaceholder.remove();

  isCustomDragging = false;

  if (Number.isInteger(targetIndex) && targetIndex !== draggedIndex) {
    try { showLoadingOverlay(); } catch (_) { }
    reorderQueueUsers(draggedIndex, targetIndex).catch(() => { try { hideLoadingOverlay(); } catch (_) { } });
  }

  draggedElement = null;
  dragPlaceholder = null;
  dragContainer = null;
  draggedIndex = null;
}

async function reorderQueueUsers(fromIndex, toIndex) {
  try {
    const localUsers = (currentQueueData && Array.isArray(currentQueueData.users)) ? currentQueueData.users : null;

    if (localUsers && localUsers.length > 0) {
      if (fromIndex < 0 || fromIndex >= localUsers.length || toIndex < 0 || toIndex > localUsers.length) {
        throw new Error(`Invalid indices: ${fromIndex} -> ${toIndex}`);
      }
      if (fromIndex === toIndex) return;

      const newOrder = Array.from({ length: localUsers.length }, (_, i) => i);
      const moved = newOrder.splice(fromIndex, 1)[0];
      newOrder.splice(toIndex, 0, moved);

      const reorderResponse = await fetch('/reorder-queue-users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ newOrder })
      });
      if (!reorderResponse.ok) throw new Error('Failed to reorder users');
      const result = await reorderResponse.json();
      if (result.success) {
        await refreshQueueDisplay();
        showStatus('Order was changed');
        return;
      }
      throw new Error(result.message || 'Failed to reorder users');
    }

    const response = await fetch('/get-queue-data', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({})
    });
    if (!response.ok) throw new Error('Failed to get queue data from server');
    const data = await response.json();
    if (!data.success) throw new Error('Server returned unsuccessful response');
    const queueData = data.queue_data;
    if (!queueData) throw new Error('No queue_data in server response');

    currentQueueData = JSON.parse(JSON.stringify(queueData));
    const queueUsers = queueData.users || [];
    if (queueUsers.length === 0) throw new Error('No users found in queue data');
    if (fromIndex < 0 || fromIndex >= queueUsers.length || toIndex < 0 || toIndex >= queueUsers.length) {
      throw new Error(`Invalid user indices: fromIndex=${fromIndex}, toIndex=${toIndex}, totalUsers=${queueUsers.length}`);
    }
    if (fromIndex === toIndex) return;

    const newOrder = Array.from({ length: queueUsers.length }, (_, i) => i);
    const draggedElementIndex = newOrder.splice(fromIndex, 1)[0];
    newOrder.splice(toIndex, 0, draggedElementIndex);

    const reorderResponse = await fetch('/reorder-queue-users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ newOrder })
    });
    if (!reorderResponse.ok) throw new Error('Failed to reorder users');
    const result = await reorderResponse.json();
    if (result.success) {
      await refreshQueueDisplay();
      showStatus('Order was changed');
    } else {
      throw new Error(result.message || 'Failed to reorder users');
    }
  } catch (error) {
    console.error('Error reordering queue users:', error);
    showStatus('Error while changing order: ' + error.message);
    try { hideLoadingOverlay(); } catch (_) { }
  }
}

async function refreshQueueDisplay() {
  try {

    const response = await fetch('/get-queue-data', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({})
    });

    if (response.ok) {
      const data = await response.json();

      if (data && data.success) {
        currentQueueData = JSON.parse(JSON.stringify(data.queue_data || {}));
        currentBrowserData = JSON.parse(JSON.stringify(data.browser_data || {}));
        updateQueueStatus(data.queue_data, data.browser_data || null);
      }

    }
  } catch (error) {
    console.error('Error refreshing queue display:', error);
  }
}

function showLoadingOverlay() {
  let overlay = document.getElementById('queue-loading-overlay');
  if (overlay) return;
  overlay = document.createElement('div');
  overlay.id = 'queue-loading-overlay';
  overlay.className = 'loading-overlay';
  overlay.innerHTML = `
      <div class="loading-spinner" role="status" aria-live="polite" aria-label="Updating order">
        <span class="ring"></span>
        <span class="ring"></span>
        <span class="ring"></span>
        <span class="spinner-center-glow"></span>
      </div>
    `;
  document.body.appendChild(overlay);
}

function hideLoadingOverlay() {
  const overlay = document.getElementById('queue-loading-overlay');
  if (overlay && overlay.parentNode) {
    overlay.parentNode.removeChild(overlay);
  }
}

function loadAppState() {
  fetch('/get-app-state', {
    method: 'GET',
    headers: { 'Content-Type': 'application/json' }
  })
    .then(response => response.json())
    .then(data => {
      if (data.success) {

        updateQueueModeUI(data.queue_mode_enabled);
        try {
          ensurePersistQueueControl();
          const dropdown = document.getElementById('queue-dropdown');
          const persistEl = dropdown ? dropdown.querySelector('#persist-queue-enabled') : null;
          if (persistEl && typeof data.persist_queue_enabled !== 'undefined') {
            persistEl.checked = !!data.persist_queue_enabled;
            const toggle = dropdown.querySelector('#persist-queue-toggle');
            if (toggle) toggle.classList.toggle('active', persistEl.checked);
          }
        } catch (_) { }

        const autoDeleteBtn = document.querySelector('.button3');
        if (autoDeleteBtn) {
          const color = data.auto_delete_enabled ? '#488b5b' : '#a42004';
          autoDeleteBtn.style.backgroundColor = color;
        }

        const autoSendBtn = document.querySelector('.button4');
        if (autoSendBtn) {
          const color = data.auto_send_enabled ? '#488b5b' : '#a42004';
          autoSendBtn.style.backgroundColor = color;
        }
      }
    })
    .catch(error => console.log('Error loading app state:', error));
}

// ---- AUTO QUEUE ----

var aqScanInterval = null;
var aqSendInterval = null;
var _aqSendWasRunning = false;

function _updateScanBtnText(candidates) {
  var btn = document.getElementById('aq-scan-btn');
  if (!btn) return;
  btn.textContent = (candidates && candidates.length > 0) ? 'Rescan' : 'Scan';
}

function openAutoQueuePanel() {
  var panel = document.getElementById('auto-queue-panel');
  if (panel) panel.style.display = 'block';
  localStorage.setItem('autoQueuePanelOpen', 'true');
  fetch('/auto-queue-scan-status')
    .then(function (r) { return r.json(); })
    .then(function (data) {
      renderAQList(data.candidates || []);
      _updateScanBtnText(data.candidates);
      if (data.candidates && data.candidates.length > 0) {
        updateAQStartWrap(data.candidates);
      }
    }).catch(function () { });
}

function toggleAutoQueuePanel() {
  var panel = document.getElementById('auto-queue-panel');
  if (!panel) return;
  if (panel.style.display === 'none' || panel.style.display === '') {
    openAutoQueuePanel();
  } else {
    closeAutoQueuePanel();
  }
}

function resetAutoQueue() {
  fetch('/auto-queue-reset', { method: 'POST' })
    .then(function () {
      var list = document.getElementById('aq-list');
      var wrap = document.getElementById('aq-start-wrap');
      var count = document.getElementById('aq-count');
      if (list) list.innerHTML = '';
      if (wrap) wrap.style.display = 'none';
      if (count) count.textContent = '';
    }).catch(function () { });
}

function closeAutoQueuePanel() {
  var panel = document.getElementById('auto-queue-panel');
  if (panel) panel.style.display = 'none';
  localStorage.setItem('autoQueuePanelOpen', 'false');
  clearInterval(aqScanInterval);
}

function cancelAutoQueueScan() {
  fetch('/auto-queue-scan-cancel', { method: 'POST' }).catch(function () { });
  clearInterval(aqScanInterval);
  var scanBtn = document.getElementById('aq-scan-btn');
  var cancelBtn = document.getElementById('aq-cancel-btn');
  var progress = document.getElementById('aq-progress');
  if (scanBtn) { scanBtn.disabled = false; scanBtn.style.opacity = '1'; }
  if (cancelBtn) cancelBtn.style.display = 'none';
  if (progress) progress.style.display = 'none';
}

function startAutoQueueScan() {
  var useFolders = document.getElementById('aq-use-folders');
  var foldersEnabled = useFolders && useFolders.checked;

  fetch('/get-active-clients')
    .then(function (r) { return r.json(); })
    .then(function (data) {
      var clientList = data.clients || [];
      if (clientList.length > 1) {
        _showAQClientModal(clientList, foldersEnabled);
      } else {
        var singleId = clientList.length === 1 ? [clientList[0].id] : null;
        if (foldersEnabled) {
          _showAQFolderModal(singleId, function (folderFilter) {
            _doStartScan(singleId, folderFilter);
          });
        } else {
          _doStartScan(null, null);
        }
      }
    })
    .catch(function () { _doStartScan(null, null); });
}

function _showAQClientModal(clientList, foldersEnabled) {
  var existing = document.getElementById('aq-client-modal');
  if (existing) existing.remove();

  var overlay = document.createElement('div');
  overlay.id = 'aq-client-modal';
  overlay.className = 'aqd-modal';
  overlay.style.display = 'flex';

  var checks = clientList.map(function (c) {
    return '<label class="aq-client-row">' +
      '<input type="checkbox" class="aq-client-check" value="' + c.id + '" checked>' +
      '<span class="aq-client-phone">' + aqEscape(c.phone) + '</span>' +
      '</label>';
  }).join('');

  var btnLabel = foldersEnabled ? 'Next' : 'Scan';
  overlay.innerHTML =
    '<div class="aqd-content" style="height:auto;max-height:60vh;width:320px;">' +
    '<div class="aqd-header">' +
    '<span id="aqd-title">Select Accounts</span>' +
    '<button class="aqd-close-btn" onclick="document.getElementById(\'aq-client-modal\').remove()">X</button>' +
    '</div>' +
    '<div style="padding:14px;display:flex;flex-direction:column;gap:8px;">' +
    checks +
    '</div>' +
    '<div style="padding:0 14px 14px;">' +
    '<button onclick="_aqClientModalConfirm(' + (foldersEnabled ? 'true' : 'false') + ')" ' +
    'style="width:100%;background:#fb8556;color:black;border:2px solid black;' +
    'padding:10px;border-radius:10px;cursor:pointer;font-family:\'Varela Round\',sans-serif;' +
    'font-weight:bold;font-size:14px;text-transform:uppercase;transition:all 0.3s ease;">' +
    btnLabel +
    '</button>' +
    '</div>' +
    '</div>';

  overlay.addEventListener('click', function (e) {
    if (e.target === overlay) overlay.remove();
  });
  document.body.appendChild(overlay);
}

function _aqClientModalConfirm(foldersEnabled) {
  var checks = document.querySelectorAll('#aq-client-modal .aq-client-check:checked');
  var selectedIds = Array.from(checks).map(function (c) { return c.value; });
  var clientLabels = {};
  Array.from(checks).forEach(function (c) {
    var row = c.closest('.aq-client-row');
    var phone = row ? (row.querySelector('.aq-client-phone') || {}).textContent : null;
    clientLabels[c.value] = phone || c.value;
  });
  var modal = document.getElementById('aq-client-modal');
  if (modal) modal.remove();

  if (foldersEnabled) {
    _showAQFolderModal(selectedIds.length > 0 ? selectedIds : null, function (folderFilter) {
      _doStartScan(selectedIds.length > 0 ? selectedIds : null, folderFilter);
    }, clientLabels);
  } else {
    _doStartScan(selectedIds.length > 0 ? selectedIds : null, null);
  }
}

var _aqFolderCallback = null;

function _showAQFolderModal(clientIds, callback, clientLabels) {
  _aqFolderCallback = callback;
  var existing = document.getElementById('aq-folder-modal');
  if (existing) existing.remove();

  fetch('/get-client-folders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ client_ids: clientIds })
  })
    .then(function (r) { return r.json(); })
    .then(function (data) { _renderAQFolderModal(data.folders || {}, clientIds, clientLabels || {}); })
    .catch(function () { if (_aqFolderCallback) _aqFolderCallback(null); });
}

function _renderAQFolderModal(foldersMap, clientIds, clientLabels) {
  var overlay = document.createElement('div');
  overlay.id = 'aq-folder-modal';
  overlay.className = 'aqd-modal';
  overlay.style.display = 'flex';

  // Build client labels from existing client modal data (already fetched)
  var bodyHtml = '';
  var clientKeys = clientIds || Object.keys(foldersMap);
  clientKeys.forEach(function (cid) {
    var folders = foldersMap[String(cid)] || [];
    if (folders.length === 0) return;
    bodyHtml +=
      '<div class="aq-folder-client-block">' +
      '<div class="aq-folder-client-label">' + aqEscape((clientLabels || {})[String(cid)] || String(cid)) + '</div>' +
      folders.map(function (f) {
        return '<label class="aq-folder-row">' +
          '<input type="checkbox" class="aq-folder-check" data-client="' + cid + '" value="' + f.id + '">' +
          '<span class="aq-folder-name">' + aqEscape(f.title) + '</span>' +
          '</label>';
      }).join('') +
      '</div>';
  });

  if (!bodyHtml) {
    bodyHtml = '<div class="aqd-placeholder aqd-placeholder--muted" style="padding:16px;text-align:center;">No folders found</div>';
  }

  overlay.innerHTML =
    '<div class="aqd-content" style="height:auto;max-height:70vh;width:340px;">' +
    '<div class="aqd-header">' +
    '<span id="aqd-title">Select Folders</span>' +
    '<button class="aqd-close-btn" onclick="document.getElementById(\'aq-folder-modal\').remove()">X</button>' +
    '</div>' +
    '<div style="padding:14px;display:flex;flex-direction:column;gap:4px;overflow-y:auto;max-height:50vh;">' +
    bodyHtml +
    '</div>' +
    '<div style="padding:0 14px 14px;">' +
    '<button onclick="_aqFolderModalScan()" ' +
    'style="width:100%;background:#fb8556;color:black;border:2px solid black;' +
    'padding:10px;border-radius:10px;cursor:pointer;font-family:\'Varela Round\',sans-serif;' +
    'font-weight:bold;font-size:14px;text-transform:uppercase;transition:all 0.3s ease;">' +
    'Scan' +
    '</button>' +
    '</div>' +
    '</div>';

  overlay.addEventListener('click', function (e) {
    if (e.target === overlay) overlay.remove();
  });
  document.body.appendChild(overlay);
}

function _aqFolderModalScan() {
  var checks = document.querySelectorAll('#aq-folder-modal .aq-folder-check:checked');
  var folderFilter = {};
  checks.forEach(function (el) {
    var cid = el.getAttribute('data-client');
    if (!folderFilter[cid]) folderFilter[cid] = [];
    folderFilter[cid].push(parseInt(el.value));
  });
  var modal = document.getElementById('aq-folder-modal');
  if (modal) modal.remove();
  if (_aqFolderCallback) {
    _aqFolderCallback(Object.keys(folderFilter).length > 0 ? folderFilter : null);
  }
}

function _doStartScan(clientIds, folderFilter) {
  var scanBtn = document.getElementById('aq-scan-btn');
  var cancelBtn = document.getElementById('aq-cancel-btn');
  var progress = document.getElementById('aq-progress');
  var list = document.getElementById('aq-list');
  var startWrap = document.getElementById('aq-start-wrap');
  var count = document.getElementById('aq-count');
  var errorDiv = document.getElementById('aq-error');

  if (scanBtn) { scanBtn.disabled = true; scanBtn.style.opacity = '0.5'; }
  if (cancelBtn) cancelBtn.style.display = 'block';
  if (progress) progress.style.display = 'block';
  if (list) list.innerHTML = '';
  if (startWrap) startWrap.style.display = 'none';
  if (count) count.textContent = '';
  if (errorDiv) errorDiv.style.display = 'none';
  clearInterval(aqScanInterval);

  var bodyObj = {};
  if (clientIds) bodyObj.client_ids = clientIds;
  if (folderFilter) bodyObj.folder_filter = folderFilter;
  var hoursInput = document.getElementById('aq-scan-hours');
  var hours = hoursInput ? parseInt(hoursInput.value, 10) : NaN;
  if (hours > 0) bodyObj.hours = hours;
  var body = JSON.stringify(bodyObj);
  fetch('/auto-queue-scan', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: body
  })
    .then(function (r) { return r.json(); })
    .then(function (data) {
      if (!data.success) {
        if (scanBtn) { scanBtn.disabled = false; scanBtn.style.opacity = '1'; }
        if (cancelBtn) cancelBtn.style.display = 'none';
        if (progress) progress.style.display = 'none';
        if (errorDiv) { errorDiv.textContent = data.message || 'Failed to start scan'; errorDiv.style.display = 'block'; }
        return;
      }
      aqScanInterval = setInterval(pollAQScanStatus, 1500);
    })
    .catch(function (e) {
      if (scanBtn) { scanBtn.disabled = false; scanBtn.style.opacity = '1'; }
      if (cancelBtn) cancelBtn.style.display = 'none';
      if (errorDiv) { errorDiv.textContent = 'Request error: ' + e; errorDiv.style.display = 'block'; }
    });
}

function pollAQScanStatus() {
  fetch('/auto-queue-scan-status')
    .then(function (r) { return r.json(); })
    .then(function (data) {
      var progressText = document.getElementById('aq-progress-text');
      var errorDiv = document.getElementById('aq-error');
      var scanBtn = document.getElementById('aq-scan-btn');
      var progress = document.getElementById('aq-progress');

      if (progressText) progressText.textContent = (data.progress || 0) + ' / ' + (data.total || 0);

      if (data.error) {
        if (errorDiv) { errorDiv.textContent = 'Error: ' + data.error; errorDiv.style.display = 'block'; }
      }

      renderAQList(data.candidates || []);

      if (!data.running) {
        clearInterval(aqScanInterval);
        var cancelBtn2 = document.getElementById('aq-cancel-btn');
        if (scanBtn) { scanBtn.disabled = false; scanBtn.style.opacity = '1'; }
        if (cancelBtn2) cancelBtn2.style.display = 'none';
        if (progress) progress.style.display = 'none';
        updateAQStartWrap(data.candidates || []);
        _updateScanBtnText(data.candidates);
      }
    })
    .catch(function () { });
}

function renderAQList(candidates) {
  var list = document.getElementById('aq-list');
  if (!list) return;

  var newHash = JSON.stringify(candidates || []);
  if (list.dataset.lastCandidates === newHash) return;
  list.dataset.lastCandidates = newHash;

  var panel = document.getElementById('auto-queue-panel');
  var oldScroll = panel ? panel.scrollTop : 0;

  list.innerHTML = '';

  if (!candidates || candidates.length === 0) {
    if (panel) panel.scrollTop = oldScroll;
    return;
  }

  candidates.forEach(function (c, idx) {
    var nickname = c.nickname || ('User ' + c.chat_id);
    var loaded = !!c.loaded;
    var included = c.included !== false;

    var container = document.createElement('div');
    container.className = 'aq-item';
    container.setAttribute('data-chat-id', c.chat_id);
    container.setAttribute('data-nickname', nickname);
    container.setAttribute('data-loaded', loaded ? 'true' : 'false');
    container.setAttribute('data-included', included ? 'true' : 'false');

    var textRaw = c.message_preview || '';
    var preview = Array.from(textRaw).slice(0, 35).join('');

    var middleHtml = c.needs_manual_selection
      ? '<span class="aq-item-manual" title="' + aqEscape(c.reason || 'no suitable message found') + '">\u26a0 select msg</span>'
      : (preview ? '<span class="aq-item-preview" title="' + aqEscape(c.message_preview || '') + '">' + aqEscape(preview) + '</span>' : '');

    container.innerHTML =
      '<span class="aq-item-num">' + (idx + 1) + '</span>' +
      '<span class="aq-item-nick" title="' + aqEscape(nickname) + '">' + aqEscape(nickname) + '</span>' +
      middleHtml +
      '<input type="checkbox" class="aq-item-check"' + (included ? ' checked' : '') + (loaded ? ' disabled' : '') +
      ' onchange="toggleAQItem(' + c.chat_id + ', this)">' +
      '<button class="aq-item-edit" onclick="openAQDialog(' + c.chat_id + ')">edit</button>';

    list.appendChild(container);
  });

  if (panel) panel.scrollTop = oldScroll;
}

function updateAQStartWrap(candidates) {
  var wrap = document.getElementById('aq-start-wrap');
  var count = document.getElementById('aq-count');
  var confirmBtn = document.getElementById('aq-confirm-btn');
  if (!wrap) return;
  var pending = (candidates || []).filter(function (c) {
    return c.included !== false && !c.loaded;
  });
  wrap.style.display = 'block';
  if (count) {
    var loaded = (candidates || []).filter(function (c) { return c.loaded; }).length;
    count.textContent = pending.length + ' to load' +
      (loaded > 0 ? ' \u00b7 ' + loaded + ' already loaded' : '');
  }
  if (confirmBtn && !_aqSendWasRunning) {
    var needsManual = pending.filter(function (c) { return c.needs_manual_selection; }).length;
    var blocked = pending.length === 0 || needsManual > 0;
    confirmBtn.disabled = blocked;
    confirmBtn.style.opacity = blocked ? '0.4' : '1';
    confirmBtn.title = needsManual > 0
      ? needsManual + ' user(s) require manual message selection'
      : '';
  }
}

function toggleAQItem(chatId, checkbox) {
  fetch('/auto-queue-update-item', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, included: checkbox.checked })
  }).catch(function () { });
}

// ---- AQ DIALOG MODAL ----

var _aqDialogChatId = null;
var _aqDialogOffset = 0;
var _aqDialogLoadingMore = false;

function openAQDialog(chatId) {
  _aqDialogChatId = chatId;
  _aqDialogOffset = 0;
  _aqDialogLoadingMore = false;

  // Create modal if doesn't exist
  var existing = document.getElementById('aq-dialog-modal');
  if (!existing) {
    var modal = document.createElement('div');
    modal.id = 'aq-dialog-modal';
    modal.style.display = 'flex';
    modal.innerHTML =
      '<div class="aqd-content">' +
      '<div class="aqd-header">' +
      '<span id="aqd-title">Dialog</span>' +
      '<button class="aqd-close-btn" onclick="closeAQDialog()">X</button>' +
      '</div>' +
      '<div class="aqd-pinned-section">' +
      '<div class="aqd-section-label">Pinned</div>' +
      '<div id="aqd-pinned"></div>' +
      '</div>' +
      '<div class="aqd-msg-section">' +
      '<div class="aqd-section-label aqd-section-label--messages">Messages</div>' +
      '<div id="aqd-load-more" style="display:none;">' +
      '<button class="aqd-load-more-btn" onclick="aqDialogLoadMore()">Load older</button>' +
      '</div>' +
      '<div id="aqd-messages"></div>' +
      '</div>' +
      '<div class="aqd-footer">Click a message to set it as the reply target</div>' +
      '</div>';
    document.body.appendChild(modal);
    // Close on backdrop click
    modal.addEventListener('click', function (e) {
      if (e.target === modal) closeAQDialog();
    });
  } else {
    existing.style.display = 'flex';
  }

  document.getElementById('aqd-pinned').innerHTML = '<div class="aqd-placeholder">Loading...</div>';
  document.getElementById('aqd-messages').innerHTML = '<div class="aqd-placeholder">Loading...</div>';
  document.getElementById('aqd-load-more').style.display = 'none';
  _fetchAQDialog(0, false);
}

function closeAQDialog() {
  var modal = document.getElementById('aq-dialog-modal');
  if (modal) modal.style.display = 'none';
  _aqDialogChatId = null;
  fetch('/auto-queue-scan-status')
    .then(function (r) { return r.json(); })
    .then(function (d) {
      renderAQList(d.candidates || []);
      updateAQStartWrap(d.candidates || []);
    })
    .catch(function () { });
}

function aqDialogLoadMore() {
  if (_aqDialogLoadingMore) return;
  _aqDialogOffset += 50;
  _fetchAQDialog(_aqDialogOffset, true);
}

function _fetchAQDialog(offset, prepend) {
  if (!_aqDialogChatId) return;
  _aqDialogLoadingMore = true;
  var loadMoreBtn = document.getElementById('aqd-load-more');
  if (loadMoreBtn) loadMoreBtn.style.display = 'none';

  fetch('/auto-queue-dialog/' + _aqDialogChatId + '?offset=' + offset)
    .then(function (r) { return r.json(); })
    .then(function (data) {
      _aqDialogLoadingMore = false;
      if (data.error) {
        document.getElementById('aqd-messages').innerHTML =
          '<div class="aqd-placeholder aqd-placeholder--error">Error: ' + aqEscape(data.error) + '</div>';
        return;
      }

      // Update title with nickname
      var titleEl = document.getElementById('aqd-title');
      if (titleEl) {
        var nicknameRow = document.querySelector('#aq-list [data-chat-id="' + _aqDialogChatId + '"]');
        var nick = nicknameRow ? nicknameRow.getAttribute('data-nickname') : null;
        if (nick) titleEl.textContent = nick;
      }

      if (!prepend) {
        // Render pinned
        var pinnedEl = document.getElementById('aqd-pinned');
        if (data.pinned && data.pinned.length > 0) {
          pinnedEl.innerHTML = data.pinned.map(function (m) {
            return _aqMsgHtml(m, data.target_id);
          }).join('');
        } else {
          pinnedEl.innerHTML = '<div class="aqd-placeholder aqd-placeholder--muted">No pinned messages</div>';
        }
        // Render messages
        var msgsEl = document.getElementById('aqd-messages');
        msgsEl.innerHTML = (data.messages || []).map(function (m) {
          return _aqMsgHtml(m, data.target_id);
        }).join('');
        // Scroll to target
        setTimeout(function () {
          var target = msgsEl.querySelector('[data-is-target="1"]');
          if (target) target.scrollIntoView({ block: 'center' });
          else msgsEl.scrollTop = msgsEl.scrollHeight;
        }, 50);
      } else {
        // Prepend older messages
        var msgsEl2 = document.getElementById('aqd-messages');
        var oldScrollH = msgsEl2.scrollHeight;
        var newHtml = (data.messages || []).map(function (m) {
          return _aqMsgHtml(m, data.target_id);
        }).join('');
        msgsEl2.insertAdjacentHTML('afterbegin', newHtml);
        // Maintain scroll position
        msgsEl2.scrollTop = msgsEl2.scrollHeight - oldScrollH;
      }

      // Show load more if has_more
      var loadMoreEl = document.getElementById('aqd-load-more');
      if (loadMoreEl) loadMoreEl.style.display = data.has_more ? 'block' : 'none';
    })
    .catch(function (e) {
      _aqDialogLoadingMore = false;
      document.getElementById('aqd-messages').innerHTML =
        '<div class="aqd-placeholder aqd-placeholder--error">Request failed</div>';
    });
}

function _aqFormatText(rawText) {
  if (!rawText) return '';
  var tags = [];
  var regex = /(\[(?:photo(?: x\d+)?|media)\])/g;
  var cleaned = rawText.replace(regex, function (match) {
    tags.push(match);
    return '';
  });
  cleaned = cleaned.trim();

  var safeText = aqEscape(cleaned);
  if (tags.length > 0) {
    var tagsHtml = tags.map(function (t) {
      return '<span class="aqd-media-tag">' + aqEscape(t) + '</span>';
    }).join(' ');
    if (safeText) {
      return tagsHtml + '\n\n' + safeText;
    }
    return tagsHtml;
  }
  return safeText;
}

function _aqMsgHtml(m, targetId) {
  var isTarget = m.is_target || m.id === targetId;
  var isMe = m.direction === 'me';
  var label = isMe ? 'Me' : 'Them';

  return '<div class="aqd-msg"' +
    ' data-msg-id="' + m.id + '"' +
    ' data-is-target="' + (isTarget ? '1' : '0') + '"' +
    ' data-me="' + (isMe ? '1' : '0') + '"' +
    ' onclick="selectAQTarget(' + m.id + ')">' +
    '<div class="aqd-msg-meta">' +
    '<span class="aqd-msg-name">' + label + '</span>' +
    '<span class="aqd-msg-date">' + aqEscape(m.date) + '</span>' +
    (isTarget ? '<span class="aqd-msg-target-label">target</span>' : '') +
    '</div>' +
    '<div class="aqd-msg-text">' + _aqFormatText(m.text || '') + '</div>' +
    '</div>';
}

function selectAQTarget(msgId) {
  if (!_aqDialogChatId) return;
  fetch('/auto-queue-update-item', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: _aqDialogChatId, message_id: msgId })
  }).then(function () {
    // Update target highlight in modal
    var allMsgs = document.querySelectorAll('#aqd-messages [data-msg-id], #aqd-pinned [data-msg-id]');
    allMsgs.forEach(function (el) {
      var id = parseInt(el.getAttribute('data-msg-id'));
      var isNowTarget = id === msgId;
      el.setAttribute('data-is-target', isNowTarget ? '1' : '0');
      // Update target label
      var targetLabel = el.querySelector('.aqd-msg-target-label');
      if (isNowTarget && !targetLabel) {
        var dateSpan = el.querySelector('.aqd-msg-date');
        if (dateSpan) dateSpan.insertAdjacentHTML('afterend', '<span class="aqd-msg-target-label">target</span>');
      } else if (!isNowTarget && targetLabel) {
        targetLabel.remove();
      }
    });
    // Update preview in list
    fetch('/auto-queue-scan-status')
      .then(function (r) { return r.json(); })
      .then(function (d) { renderAQList(d.candidates || []); })
      .catch(function () { });
  }).catch(function () { });
}

// ---- END AQ DIALOG MODAL ----

function confirmAutoQueue() {
  _aqSendWasRunning = true;
  _aqSetStopLoadingBtn();
  fetch('/auto-queue-confirm', { method: 'POST' })
    .then(function () {
      _aqStartSendWatcher();
    })
    .catch(function () {
      _aqSendWasRunning = false;
      _aqResetConfirmBtn();
    });
}

function _aqStartSendWatcher() {
  if (!aqSendInterval) {
    aqSendInterval = setInterval(pollAQSendStatus, 2000);
  }
  pollAQSendStatus();
}

function stopAutoQueue() {
  fetch('/auto-queue-send-cancel', { method: 'POST' })
    .then(function () { pollAQSendStatus(); })
    .catch(function () { });
}

function _aqSetStopLoadingBtn() {
  var confirmBtn = document.getElementById('aq-confirm-btn');
  if (!confirmBtn) return;
  confirmBtn.disabled = false;
  confirmBtn.style.opacity = '1';
  confirmBtn.textContent = 'Stop Loading';
  confirmBtn.style.background = '#f44336';
  confirmBtn.onclick = stopAutoQueue;
}

function _aqResetConfirmBtn() {
  var confirmBtn = document.getElementById('aq-confirm-btn');
  if (!confirmBtn) return;
  confirmBtn.disabled = false;
  confirmBtn.style.opacity = '1';
  confirmBtn.textContent = 'Start Loading';
  confirmBtn.style.background = '#4CAF50';
  confirmBtn.onclick = confirmAutoQueue;
}

function pollAQSendStatus() {
  fetch('/auto-queue-send-status')
    .then(function (r) { return r.json(); })
    .then(function (data) {
      if (data.running) {
        _aqSendWasRunning = true;
        _aqSetStopLoadingBtn();
        var count = document.getElementById('aq-count');
        if (data.total > 0 && count) {
          count.textContent = 'Loading: ' + (data.current + 1) + ' / ' + data.total;
        }
        return;
      }
      if (_aqSendWasRunning) {
        _aqSendWasRunning = false;
        _aqResetConfirmBtn();
        fetch('/auto-queue-scan-status')
          .then(function (r) { return r.json(); })
          .then(function (d) {
            renderAQList(d.candidates || []);
            updateAQStartWrap(d.candidates || []);
          }).catch(function () { });
      }
      if (data.clear_old_pending) {
        showAQDoneModal(data.clear_old_loaded || 0);
      }
    })
    .catch(function () { });
}

function showAQDoneModal(loadedCount) {
  if (document.getElementById('aq-done-modal')) return;

  var overlay = document.createElement('div');
  overlay.id = 'aq-done-modal';
  overlay.className = 'queue-modal';
  overlay.style.display = 'flex';

  overlay.innerHTML =
    '<div class="queue-modal-content" style="max-width:340px;">' +
    '<div class="queue-modal-header"><h3>Auto Queue Complete</h3></div>' +
    '<div class="queue-modal-body">' +
    '<p>Loaded <strong>' + loadedCount + '</strong> user(s) into the queue.</p>' +
    '<p>Remove users from the queue who were not loaded by Auto Queue?</p>' +
    '</div>' +
    '<div class="queue-modal-buttons">' +
    '<button class="queue-modal-btn queue-modal-btn-primary" onclick="aqClearOldUsers()">Clear old users</button>' +
    '<button class="queue-modal-btn queue-modal-btn-secondary" onclick="aqKeepOldUsers()">Keep all</button>' +
    '</div>' +
    '</div>';

  document.body.appendChild(overlay);
}

function aqKeepOldUsers() {
  var modal = document.getElementById('aq-done-modal');
  if (modal) modal.remove();
  fetch('/auto-queue-clear-old-dismiss', { method: 'POST' }).catch(function () { });
}

function aqClearOldUsers() {
  var openModal = document.getElementById('aq-done-modal');
  if (openModal) openModal.remove();
  fetch('/auto-queue-clear-old', { method: 'POST' })
    .then(function (r) { return r.json(); })
    .then(function () {
      var modal = document.getElementById('aq-done-modal');
      if (modal) modal.remove();
      // Re-render candidates to reflect updated loaded status
      fetch('/auto-queue-scan-status')
        .then(function (r) { return r.json(); })
        .then(function (d) {
          renderAQList(d.candidates || []);
          updateAQStartWrap(d.candidates || []);
        }).catch(function () { });
    })
    .catch(function () { });
}

function aqEscape(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ---- END AUTO QUEUE ----

const promoLib = {
  modal: null,
  models: [],
  current: null,
  card: null,
  search: '',
  uploading: 0,
  applying: false
};

function openPromoLibraryForCard(button) {
  const container = button.closest('.main-container');
  promoLib.card = {
    container: container,
    key: button.dataset.key,
    tag: button.dataset.tag,
    path: button.dataset.path,
    messageIndex: button.dataset.messageIndex
  };
  promoLibOpen(button.dataset.tag);
}

function promoLibEsc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function promoLibFormatDuration(sec) {
  if (!sec) return '';
  const s = Math.round(sec);
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

function promoLibAgo(ts) {
  if (!ts) return '';
  const d = Math.max(0, Date.now() / 1000 - ts);
  if (d < 60) return 'just now';
  if (d < 3600) return Math.floor(d / 60) + 'm ago';
  if (d < 86400) return Math.floor(d / 3600) + 'h ago';
  return Math.floor(d / 86400) + 'd ago';
}

function promoLibApi(url, body) {
  const opts = body instanceof FormData
    ? { method: 'POST', body: body }
    : body !== undefined
      ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
      : { method: 'GET' };
  return fetch(url, opts).then(r => r.json().catch(() => ({ success: false, error: 'Bad response' })));
}

function promoLibBuild() {
  if (promoLib.modal) return promoLib.modal;
  const modal = document.createElement('div');
  modal.id = 'promo-lib-modal';
  modal.innerHTML = `
    <div class="promo-lib-window">
      <aside class="promo-lib-sidebar">
        <div class="promo-lib-title">Promo library</div>
        <input type="text" class="promo-lib-search" placeholder="Search @model" spellcheck="false">
        <div class="promo-lib-models"></div>
        <form class="promo-lib-new">
          <input type="text" placeholder="@new_model" spellcheck="false">
          <button type="submit" title="Add model">+</button>
        </form>
      </aside>
      <section class="promo-lib-main">
        <header class="promo-lib-head">
          <div class="promo-lib-head-info">
            <div class="promo-lib-name"></div>
            <div class="promo-lib-tags"></div>
          </div>
          <button type="button" class="promo-lib-close" title="Close (Esc)">&times;</button>
        </header>
        <div class="promo-lib-actions">
          <button type="button" class="promo-lib-action upload">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M12 16V4M12 4L7 9M12 4L17 9" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M4 15V19C4 19.6 4.4 20 5 20H19C19.6 20 20 19.6 20 19V15" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>
            Upload
          </button>
          <span class="promo-lib-counter"></span>
          <span class="promo-lib-tip">Drop files or Ctrl+V here</span>
          <input type="file" class="promo-lib-file" multiple accept="image/*,video/*,.gif,.heic,.heif" hidden>
        </div>
        <div class="promo-lib-grid"></div>
      </section>
      <div class="promo-lib-drop">Drop to add to <span></span></div>
    </div>`;

  const q = sel => modal.querySelector(sel);

  modal.addEventListener('mousedown', e => { if (e.target === modal) promoLibClose(); });
  q('.promo-lib-close').addEventListener('click', promoLibClose);

  q('.promo-lib-search').addEventListener('input', e => {
    promoLib.search = e.target.value.trim().replace(/^@/, '').toLowerCase();
    promoLibRenderModels();
  });

  q('.promo-lib-new').addEventListener('submit', e => {
    e.preventDefault();
    const input = q('.promo-lib-new input');
    const tag = input.value.trim().replace(/^@/, '');
    if (!tag) return;
    input.value = '';
    promoLibSelect(null, tag);
  });

  q('.promo-lib-action.upload').addEventListener('click', () => q('.promo-lib-file').click());
  q('.promo-lib-file').addEventListener('change', e => {
    promoLibUpload(Array.from(e.target.files || []));
    e.target.value = '';
  });

  let dragDepth = 0;
  const win = q('.promo-lib-window');
  win.addEventListener('dragenter', e => {
    if (!e.dataTransfer || !Array.from(e.dataTransfer.types || []).includes('Files')) return;
    e.preventDefault();
    dragDepth++;
    win.classList.add('dragging');
  });
  win.addEventListener('dragover', e => {
    if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files')) e.preventDefault();
  });
  win.addEventListener('dragleave', () => {
    dragDepth = Math.max(0, dragDepth - 1);
    if (!dragDepth) win.classList.remove('dragging');
  });
  win.addEventListener('drop', e => {
    e.preventDefault();
    dragDepth = 0;
    win.classList.remove('dragging');
    promoLibUpload(Array.from((e.dataTransfer && e.dataTransfer.files) || []));
  });

  document.body.appendChild(modal);
  promoLib.modal = modal;
  return modal;
}

function promoLibOnKey(e) {
  if (!promoLib.modal || !promoLib.modal.classList.contains('open')) return;
  if (document.getElementById('ofh-confirm-modal')) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    promoLibClose();
  }
}

function promoLibOnPaste(e) {
  if (!promoLib.modal || !promoLib.modal.classList.contains('open')) return;
  const target = e.target;
  if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
  const files = Array.from((e.clipboardData && e.clipboardData.files) || []);
  if (files.length) {
    e.preventDefault();
    promoLibUpload(files);
  }
}

function promoLibOpen(tag) {
  const modal = promoLibBuild();
  modal.classList.add('open');
  modal.classList.toggle('card-mode', !!promoLib.card);
  document.addEventListener('keydown', promoLibOnKey, true);
  document.addEventListener('paste', promoLibOnPaste);
  promoLib.current = null;
  promoLibRenderMain();
  promoLibLoadModels().then(() => {
    if (tag) return promoLibSelect(null, tag);
    if (promoLib.models.length) return promoLibSelect(promoLib.models[0].id);
    promoLibRenderMain();
  });
  if (!promoLib.card) setTimeout(() => modal.querySelector('.promo-lib-search').focus(), 50);
}

function promoLibClose() {
  if (!promoLib.modal) return;
  promoLib.modal.classList.remove('open');
  document.removeEventListener('keydown', promoLibOnKey, true);
  document.removeEventListener('paste', promoLibOnPaste);
}

function promoLibLoadModels() {
  return promoLibApi('/promo-library/models').then(data => {
    promoLib.models = data.success ? data.models : [];
    promoLibRenderModels();
  }).catch(() => { promoLib.models = []; promoLibRenderModels(); });
}

function promoLibSelect(id, tag) {
  const url = id ? `/promo-library/model?id=${encodeURIComponent(id)}`
    : `/promo-library/model?tag=${encodeURIComponent(tag)}`;
  return promoLibApi(url).then(data => {
    if (!data.success) { showStatus(data.error || 'Error!'); return; }
    promoLibSetCurrent(data.model);
  });
}

function promoLibSetCurrent(model) {
  promoLib.current = model;
  promoLibRenderModels();
  promoLibRenderMain();
}

function promoLibUpdateBadges(keys, count, hasAuto) {
  (keys || []).forEach(key => {
    document.querySelectorAll(`.promo-lib-button[data-key="${CSS.escape(key)}"]`).forEach(btn => {
      const el = btn.querySelector('.promo-lib-count');
      if (el) {
        el.textContent = count;
        el.classList.toggle('empty', !count);
      }
      if (hasAuto !== undefined) btn.classList.toggle('has-auto', !!hasAuto);
    });
  });
}

function promoLibAfterChange(data) {
  if (!data.success) { showStatus(data.error || 'Error!'); return false; }
  if (data.model) {
    promoLibUpdateBadges(data.model.keys, data.model.count, !!data.model.auto);
    if (data.unlinked) promoLibUpdateBadges([data.unlinked], 0, false);
    if (data.removed_model) promoLibUpdateBadges(data.keys, 0, false);
    promoLibSetCurrent(data.model);
  }
  promoLibLoadModels();
  return true;
}

function promoLibRenderModels() {
  const modal = promoLib.modal;
  if (!modal) return;
  const list = modal.querySelector('.promo-lib-models');
  const cur = promoLib.current;
  const s = promoLib.search;
  let models = promoLib.models.slice();
  if (cur && !cur.id) {
    models.unshift({ id: null, name: cur.name, tags: cur.tags, keys: cur.keys, count: 0, cover: null, stub: true });
  }
  if (s) models = models.filter(m => m.keys.some(k => k.includes(s.replace(/\./g, '-'))) || m.name.toLowerCase().includes(s));

  if (!models.length) {
    list.innerHTML = `<div class="promo-lib-models-empty">${promoLib.models.length ? 'Nothing found' : 'No models yet'}</div>`;
    return;
  }
  list.innerHTML = models.map(m => {
    const active = cur && ((m.id && m.id === cur.id) || (!m.id && !cur.id));
    const cover = m.cover
      ? `<img src="${promoLibEsc(m.cover)}" alt="">`
      : `<span class="promo-lib-cover-empty">${promoLibEsc((m.name || '@').charAt(1).toUpperCase())}</span>`;
    const aliases = m.tags.length > 1 ? `<span class="promo-lib-model-aliases">+${m.tags.length - 1} tag${m.tags.length > 2 ? 's' : ''}</span>` : '';
    return `<div class="promo-lib-model${active ? ' active' : ''}" data-id="${promoLibEsc(m.id || '')}" data-tag="${promoLibEsc(m.tags[0])}">
        <div class="promo-lib-cover">${cover}</div>
        <div class="promo-lib-model-text">
          <span class="promo-lib-model-name">${promoLibEsc(m.name)}</span>
          ${aliases}
        </div>
        ${m.auto ? '<span class="promo-lib-model-auto" title="Auto-replace is on">&#9733;</span>' : ''}
        <span class="promo-lib-model-count">${m.stub ? 'new' : m.count}</span>
      </div>`;
  }).join('');
  list.querySelectorAll('.promo-lib-model').forEach(el => {
    el.addEventListener('click', () => {
      if (el.dataset.id) promoLibSelect(el.dataset.id);
      else promoLibSelect(null, el.dataset.tag);
    });
  });
  const active = list.querySelector('.promo-lib-model.active');
  if (active && active.scrollIntoViewIfNeeded) active.scrollIntoViewIfNeeded(false);
}

function promoLibRenderMain() {
  const modal = promoLib.modal;
  if (!modal) return;
  const cur = promoLib.current;
  const q = sel => modal.querySelector(sel);
  const grid = q('.promo-lib-grid');
  const main = q('.promo-lib-main');
  main.classList.toggle('no-model', !cur);

  if (!cur) {
    q('.promo-lib-name').textContent = 'Promo library';
    q('.promo-lib-tags').innerHTML = '';
    q('.promo-lib-counter').textContent = '';
    q('.promo-lib-drop span').textContent = '';
    grid.innerHTML = `<div class="promo-lib-empty">
        <div class="promo-lib-empty-title">Pick a model on the left</div>
        <div>or add a new one by its @tag</div>
      </div>`;
    return;
  }

  q('.promo-lib-name').textContent = cur.name;
  q('.promo-lib-drop span').textContent = cur.name;
  q('.promo-lib-counter').textContent = cur.items.length
    ? `${cur.items.length} promo${cur.items.length === 1 ? '' : 's'}` : '';

  const tags = q('.promo-lib-tags');
  const canEdit = !!cur.id;
  tags.innerHTML = cur.tags.map(t =>
    `<span class="promo-lib-chip">@${promoLibEsc(t)}${canEdit && cur.tags.length > 1
      ? `<button type="button" data-tag="${promoLibEsc(t)}" title="Unlink tag">&times;</button>` : ''}</span>`
  ).join('') + (canEdit
    ? `<form class="promo-lib-chip-add" title="Same model under another tag? Link it — content is merged">
         <input type="text" placeholder="+ link tag" spellcheck="false">
       </form>` : '');
  tags.querySelectorAll('.promo-lib-chip button').forEach(b => {
    b.addEventListener('click', () => promoLibUnlinkTag(b.dataset.tag));
  });
  const addForm = tags.querySelector('.promo-lib-chip-add');
  if (addForm) {
    addForm.addEventListener('submit', e => {
      e.preventDefault();
      const v = addForm.querySelector('input').value.trim().replace(/^@/, '');
      if (v) promoLibLinkTag(v);
    });
  }

  const pending = Array.from({ length: promoLib.uploading }, () =>
    '<div class="promo-lib-tile pending"><div class="promo-lib-spinner"></div></div>').join('');

  if (!cur.items.length && !promoLib.uploading) {
    grid.innerHTML = `<div class="promo-lib-empty dropzone">
        <svg width="42" height="42" viewBox="0 0 24 24" fill="none"><path d="M12 16V4M12 4L7 9M12 4L17 9" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M4 15V19C4 19.6 4.4 20 5 20H19C19.6 20 20 19.6 20 19V15" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
        <div class="promo-lib-empty-title">No promos for ${promoLibEsc(cur.name)} yet</div>
        <div>Upload photos / videos, drop them here or press Ctrl+V.<br>Every replace via the circle button is saved here automatically.</div>
      </div>`;
    grid.querySelector('.dropzone').addEventListener('click', () => q('.promo-lib-file').click());
    return;
  }

  grid.innerHTML = pending + cur.items.map(item => {
    let media;
    if (item.thumb) media = `<img src="${promoLibEsc(item.thumb)}" loading="lazy" alt="">`;
    else if (item.type === 'video') media = `<video src="${promoLibEsc(item.url)}#t=0.5" preload="metadata" muted></video>`;
    else media = `<img src="${promoLibEsc(item.url)}" loading="lazy" alt="">`;
    const typeBadge = item.type === 'video'
      ? `<span class="promo-lib-badge type">&#9654; ${promoLibFormatDuration(item.duration)}</span>`
      : item.type === 'gif' ? '<span class="promo-lib-badge type">GIF</span>' : '';
    const uses = item.uses
      ? `<span class="promo-lib-badge uses" title="Used ${item.uses}× · last ${promoLibAgo(item.last_used)}">&#10003; ${item.uses}</span>` : '';
    const source = { replace: 'from replace', card: 'from card', upload: 'uploaded' }[item.source] || '';
    const isAuto = cur.auto === item.id;
    return `<div class="promo-lib-tile${isAuto ? ' auto' : ''}" data-id="${promoLibEsc(item.id)}" title="${promoLibEsc(source)} · ${promoLibAgo(item.added)}">
        ${media}
        ${typeBadge}${uses}
        ${isAuto ? '<span class="promo-lib-badge auto">&#9733; AUTO</span>' : ''}
        <div class="promo-lib-tile-use">Use</div>
        <div class="promo-lib-tile-tools">
          <button type="button" class="star${isAuto ? ' on' : ''}" title="${isAuto ? 'Turn off auto-replace' : 'Auto-replace: new cards of this model get this promo'}">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="${isAuto ? 'currentColor' : 'none'}"><path d="M12 3L14.7 8.6L20.8 9.4L16.4 13.6L17.5 19.7L12 16.8L6.5 19.7L7.6 13.6L3.2 9.4L9.3 8.6L12 3Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>
          </button>
          <button type="button" class="del" title="Delete from library">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M6 6L18 18M18 6L6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>
          </button>
        </div>
      </div>`;
  }).join('');

  grid.querySelectorAll('.promo-lib-tile[data-id]').forEach(tile => {
    const id = tile.dataset.id;
    tile.addEventListener('click', e => {
      if (e.target.closest('.promo-lib-tile-tools')) return;
      promoLibApply(id, tile);
    });
    tile.querySelector('.star').addEventListener('click', () => promoLibSetAuto(cur.auto === id ? null : id));
    tile.querySelector('.del').addEventListener('click', () => promoLibDelete(id));
  });
}

function promoLibUpload(files) {
  const cur = promoLib.current;
  if (!files.length) return;
  if (!cur) { showStatus('Pick a model first'); return; }
  const form = new FormData();
  form.append('tag', cur.tags[0]);
  if (cur.id) form.append('model_id', cur.id);
  files.forEach(f => form.append('files', f, f.name || 'clipboard.png'));
  promoLib.uploading += files.length;
  promoLibRenderMain();
  promoLibApi('/promo-library/upload', form)
    .then(data => {
      promoLib.uploading = Math.max(0, promoLib.uploading - files.length);
      if (promoLibAfterChange(data)) {
        let msg = `Added: ${data.added}`;
        if (data.skipped) msg += `, already there: ${data.skipped}`;
        if (data.errors && data.errors.length) msg += `, errors: ${data.errors.length}`;
        showStatus(msg);
        if (data.errors && data.errors.length) console.warn('Promo library upload errors:', data.errors);
      } else {
        promoLibRenderMain();
      }
    })
    .catch(() => {
      promoLib.uploading = Math.max(0, promoLib.uploading - files.length);
      promoLibRenderMain();
      showStatus('Server error...');
    });
}

function promoLibSetAuto(itemId) {
  const cur = promoLib.current;
  if (!cur || !cur.id) return;
  promoLibApi('/promo-library/set-auto', { model_id: cur.id, item_id: itemId })
    .then(data => {
      if (promoLibAfterChange(data)) {
        showStatus(itemId ? `Auto-replace on for ${cur.name}` : `Auto-replace off for ${cur.name}`);
      }
    })
    .catch(() => showStatus('Server error...'));
}

function promoLibDelete(itemId) {
  const cur = promoLib.current;
  if (!cur || !cur.id) return;
  showConfirmDialog('Delete promo', 'Remove this file from the library? The card itself will not change.', () => {
    promoLibApi('/promo-library/delete-item', { model_id: cur.id, item_id: itemId })
      .then(data => { if (promoLibAfterChange(data)) showStatus('Deleted'); })
      .catch(() => showStatus('Server error...'));
  });
}

function promoLibLinkTag(tag) {
  const cur = promoLib.current;
  if (!cur || !cur.id) return;
  const key = tag.toLowerCase().replace(/\./g, '-').replace(/-+$/, '');
  const other = promoLib.models.find(m => m.id !== cur.id && m.keys.includes(key));
  const run = () => promoLibApi('/promo-library/link-tag', { model_id: cur.id, tag: tag })
    .then(data => { if (promoLibAfterChange(data)) showStatus(other ? 'Models merged' : 'Tag linked'); })
    .catch(() => showStatus('Server error...'));
  if (other) {
    showConfirmDialog('Merge models',
      `${other.name} already has ${other.count} promo(s). Merge it into ${cur.name}?`, run);
  } else {
    run();
  }
}

function promoLibUnlinkTag(tag) {
  const cur = promoLib.current;
  if (!cur || !cur.id) return;
  promoLibApi('/promo-library/unlink-tag', { model_id: cur.id, tag: tag })
    .then(data => { if (promoLibAfterChange(data)) showStatus('Tag unlinked'); })
    .catch(() => showStatus('Server error...'));
}

function promoLibApply(itemId, tile) {
  const card = promoLib.card;
  const cur = promoLib.current;
  if (!card || !cur || !cur.id || promoLib.applying) return;
  const container = card.container;
  if (!container || !container.isConnected) {
    showStatus('Card is gone');
    promoLibClose();
    return;
  }
  promoLib.applying = true;
  if (tile) tile.classList.add('applying');
  promoLib.modal.classList.add('busy');
  showStatus('Replacing promo...');

  promoLibApi('/promo-library/apply', {
    model_id: cur.id,
    item_id: itemId,
    media_path: card.path,
    message_index: card.messageIndex,
    tag: card.tag
  }).then(async data => {
    if (!data.success || !data.html) {
      showStatus(data.error || 'Error!');
      return;
    }
    const oldNumber = container.querySelector('.image-number');
    const copyBtn = container.nextElementSibling;
    const albumBtn = container.querySelector('.album-button');
    const template = document.createElement('template');
    template.innerHTML = data.html;
    const newContainer = template.content.querySelector('.main-container');
    if (newContainer) {
      const newNumber = newContainer.querySelector('.image-number');
      if (oldNumber && newNumber) newNumber.textContent = oldNumber.textContent;
      const controls = newContainer.querySelector('.media-controls');
      if (albumBtn && controls) {
        albumBtn.dataset.path = data.new_path;
        controls.insertBefore(albumBtn, controls.firstChild);
      }
    }
    container.parentNode.insertBefore(template.content, container);
    if (copyBtn && copyBtn.classList.contains('copy-button')) copyBtn.remove();
    container.remove();

    promoLib.card = null;
    promoLibClose();
    showStatus('Promo replaced!');
    promoLibLoadModels();
    try { await saveBetweenQueueUsers(); } catch (_) { }
  }).catch(err => {
    console.error('Promo library apply error:', err);
    showStatus('Server error...');
  }).finally(() => {
    promoLib.applying = false;
    if (promoLib.modal) promoLib.modal.classList.remove('busy');
    if (tile) tile.classList.remove('applying');
  });
}

