const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const drawBtn = document.getElementById('draw-btn');
const eraseBtn = document.getElementById('erase-btn');
const clearBtn = document.getElementById('clear-btn');
const colorPicker = document.getElementById('color-picker');
const sizeRange = document.getElementById('size-range');
const pageSelect = document.getElementById('page-select');
const newPageBtn = document.getElementById('new-page-btn');
const docSelect = document.getElementById('doc-select');
const newDocBtn = document.getElementById('new-doc-btn');
const saveDocBtn = document.getElementById('save-doc-btn');

const API_BASE = 'http://localhost:3000/api';

let pages = [];
let documents = [];
let currentPageId = null;
let currentDocId = null;
let pageCounter = 1;
let isDrawing = false;
let mode = 'draw';
let lastX = 0;
let lastY = 0;

function getCanvasBounds() {
  return canvas.getBoundingClientRect();
}

function resizeCanvas() {
  const { width, height } = getCanvasBounds();
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  canvas.width = width;
  canvas.height = height;
  ctx.putImageData(imageData, 0, 0);
  savePageSnapshot(currentPageId);
}

window.addEventListener('resize', resizeCanvas);
resizeCanvas();

drawBtn.addEventListener('click', () => toggleMode('draw'));
eraseBtn.addEventListener('click', () => toggleMode('erase'));
clearBtn.addEventListener('click', () => {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  savePageSnapshot(currentPageId);
});

pageSelect.addEventListener('change', () => switchToPage(pageSelect.value));
newPageBtn.addEventListener('click', () => createPage());
docSelect.addEventListener('change', () => loadDocument(docSelect.value));
newDocBtn.addEventListener('click', () => handleNewDocument());
saveDocBtn.addEventListener('click', () => saveDocument());

canvas.addEventListener('mousedown', startStroke);
canvas.addEventListener('mousemove', draw);
canvas.addEventListener('mouseup', endStroke);
canvas.addEventListener('mouseleave', endStroke);

toggleMode('draw');

function toggleMode(selectedMode) {
  mode = selectedMode;
  drawBtn.classList.toggle('active', mode === 'draw');
  eraseBtn.classList.toggle('active', mode === 'erase');
  drawBtn.setAttribute('aria-pressed', mode === 'draw');
  eraseBtn.setAttribute('aria-pressed', mode === 'erase');
  ctx.globalCompositeOperation = mode === 'erase' ? 'destination-out' : 'source-over';
}

function startStroke(event) {
  isDrawing = true;
  const rect = getCanvasBounds();
  lastX = event.clientX - rect.left;
  lastY = event.clientY - rect.top;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Number(sizeRange.value);
  ctx.strokeStyle = colorPicker.value;
  ctx.beginPath();
  ctx.moveTo(lastX, lastY);
}

function draw(event) {
  if (!isDrawing) return;
  const rect = getCanvasBounds();
  const currentX = event.clientX - rect.left;
  const currentY = event.clientY - rect.top;
  ctx.lineTo(currentX, currentY);
  ctx.stroke();
  lastX = currentX;
  lastY = currentY;
}

function endStroke() {
  if (!isDrawing) return;
  isDrawing = false;
  ctx.closePath();
  savePageSnapshot(currentPageId);
}

function savePageSnapshot(pageId = currentPageId) {
  if (!pageId) return;
  const page = pages.find((entry) => entry.id === pageId);
  if (!page) return;
  page.dataUrl = canvas.toDataURL();
}

function renderPageOptions() {
  const previous = pageSelect.value;
  pageSelect.innerHTML = '';
  pages.forEach((page) => {
    const option = document.createElement('option');
    option.value = page.id;
    option.textContent = page.name;
    pageSelect.appendChild(option);
  });
  if (currentPageId) {
    pageSelect.value = currentPageId;
  } else if (previous) {
    pageSelect.value = previous;
  }
}

function switchToPage(pageId) {
  if (!pageId || currentPageId === pageId) return;
  if (currentPageId) {
    savePageSnapshot(currentPageId);
  }
  currentPageId = pageId;
  const target = pages.find((entry) => entry.id === pageId);
  renderPageOptions();
  if (target) {
    loadPageImage(target.dataUrl);
  }
}

function createPage(name) {
  const id = `page-${pageCounter}`;
  const pageName = name || `Page ${pageCounter}`;
  pageCounter += 1;
  const page = { id, name: pageName, dataUrl: '' };
  pages.push(page);
  renderPageOptions();
  switchToPage(id);
}

function loadPageImage(dataUrl) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (!dataUrl) return;
  const image = new Image();
  image.onload = () => ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.src = dataUrl;
}

function resetPages() {
  pages = [];
  pageCounter = 1;
  currentPageId = null;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  renderPageOptions();
}

function ensurePageCounter() {
  const highest = pages.reduce((max, entry) => {
    const match = entry.id.match(/page-(\d+)/);
    if (match) {
      return Math.max(max, Number(match[1]));
    }
    return max;
  }, 0);
  pageCounter = highest + 1;
}

function applyDocumentPages(docPages = []) {
  pages = (docPages || []).map((entry, index) => ({
    id: entry.id || `page-${index + 1}`,
    name: entry.name || `Page ${index + 1}`,
    dataUrl: entry.dataUrl || '',
  }));
  ensurePageCounter();
  currentPageId = null;
  renderPageOptions();
  if (pages.length === 0) {
    createPage('Page 1');
    return;
  }
  switchToPage(pages[0].id);
}

function renderDocOptions() {
  docSelect.innerHTML = '';
  documents.forEach((doc) => {
    const option = document.createElement('option');
    option.value = doc._id;
    option.textContent = doc.name;
    docSelect.appendChild(option);
  });
  if (currentDocId) {
    docSelect.value = currentDocId;
  }
}

function buildDocumentPayload(name) {
  savePageSnapshot(currentPageId);
  return {
    name,
    pages: pages.map((page) => ({
      id: page.id,
      name: page.name,
      dataUrl: page.dataUrl,
    })),
  };
}

async function fetchDocuments() {
  try {
    const response = await fetch(`${API_BASE}/documents`);
    if (!response.ok) {
      throw new Error('Unable to fetch documents');
    }
    documents = await response.json();
    renderDocOptions();
    if (documents.length) {
      await loadDocument(documents[0]._id);
    } else {
      await handleNewDocument('Document 1');
    }
  } catch (error) {
    console.error(error);
  }
}

async function loadDocument(docId) {
  if (!docId) return;
  savePageSnapshot(currentPageId);
  try {
    const response = await fetch(`${API_BASE}/documents/${docId}`);
    if (!response.ok) {
      throw new Error('Document not available');
    }
    const doc = await response.json();
    currentDocId = doc._id;
    const existingIndex = documents.findIndex((entry) => entry._id === doc._id);
    if (existingIndex >= 0) {
      documents[existingIndex] = doc;
    } else {
      documents.unshift(doc);
    }
    renderDocOptions();
    docSelect.value = currentDocId;
    applyDocumentPages(doc.pages || []);
  } catch (error) {
    console.error(error);
  }
}

async function createBackendDocument(name) {
  try {
    const payload = buildDocumentPayload(name);
    const response = await fetch(`${API_BASE}/documents`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      throw new Error('Failed to create document');
    }
    const doc = await response.json();
    documents.unshift(doc);
    currentDocId = doc._id;
    renderDocOptions();
    docSelect.value = currentDocId;
  } catch (error) {
    console.error(error);
  }
}

async function handleNewDocument(defaultName) {
  const suggested = defaultName || `Document ${documents.length + 1}`;
  const name = defaultName ? suggested : prompt('Name your new document', suggested) || suggested;
  resetPages();
  createPage('Page 1');
  await createBackendDocument(name);
}

async function saveDocument() {
  if (!currentDocId) {
    return;
  }
  try {
    const option = docSelect.selectedOptions[0];
    const docName = option ? option.textContent : `Document ${documents.length + 1}`;
    const payload = buildDocumentPayload(docName);
    const response = await fetch(`${API_BASE}/documents/${currentDocId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      throw new Error('Failed to save document');
    }
    const updated = await response.json();
    const index = documents.findIndex((entry) => entry._id === updated._id);
    if (index >= 0) {
      documents[index] = updated;
    } else {
      documents.unshift(updated);
    }
    renderDocOptions();
    docSelect.value = currentDocId;
  } catch (error) {
    console.error(error);
  }
}

fetchDocuments();
