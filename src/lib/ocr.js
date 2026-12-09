// Распознавание текста на фото прямо в телефоне (Tesseract.js, сербская кириллица + латиница).
// Библиотека и модели (~3 МБ) скачиваются при первом использовании, дальше лежат в браузере.
const LIB = 'https://cdn.jsdelivr.net/npm/tesseract.js@7.0.0/dist/tesseract.min.js';

let libP = null;
let workerP = null;
let progressCb = null;

function loadLib() {
  if (window.Tesseract) return Promise.resolve(window.Tesseract);
  if (!libP) {
    libP = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = LIB;
      s.async = true;
      s.onload = () => (window.Tesseract ? resolve(window.Tesseract) : reject(new Error('lib')));
      s.onerror = () => { libP = null; s.remove(); reject(new Error('net')); };
      document.head.appendChild(s);
    });
  }
  return libP;
}

function getWorker(T) {
  if (!workerP) {
    workerP = T.createWorker(['srp', 'srp_latn'], 1, {
      logger: (m) => progressCb && progressCb(m),
      errorHandler: () => {},
    }).catch((e) => { workerP = null; throw e; });
  }
  return workerP;
}

/** Уменьшаем фото: быстрее и точнее (камера телефона даёт 12+ Мп) */
function prepare(file, max = 1800) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * k);
      c.height = Math.round(img.naturalHeight * k);
      const g = c.getContext('2d');
      g.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('image')); };
    img.src = url;
  });
}

/** Этапы для интерфейса: { stage: 'lib'|'model'|'read', p: 0..1 } */
function stageOf(m) {
  const s = m.status || '';
  if (/traineddata|language|core|initializ/i.test(s)) return { stage: 'model', p: m.progress || 0 };
  if (/recogniz/i.test(s)) return { stage: 'read', p: m.progress || 0 };
  return null;
}

export async function recognize(file, onProgress) {
  progressCb = (m) => { const x = stageOf(m); if (x && onProgress) onProgress(x); };
  onProgress?.({ stage: 'lib', p: 0 });
  const T = await loadLib();
  onProgress?.({ stage: 'model', p: 0 });
  const [w, img] = await Promise.all([getWorker(T), prepare(file)]);
  onProgress?.({ stage: 'read', p: 0 });
  const { data } = await w.recognize(img);
  progressCb = null;
  return data.text || '';
}

export const ocrReady = () => !!workerP;
