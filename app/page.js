'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

const FORMATS = [
  { id: 'image/png', label: 'PNG', ext: 'png', lossy: false },
  { id: 'image/jpeg', label: 'JPG', ext: 'jpg', lossy: true },
  { id: 'image/webp', label: 'WebP', ext: 'webp', lossy: true },
];

const formatSize = (b) =>
  b < 1024 ? `${b} B` : b < 1048576 ? `${(b / 1024).toFixed(1)} KB` : `${(b / 1048576).toFixed(2)} MB`;

const baseName = (name) => name.replace(/\.[^.]+$/, '') || 'image';

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not read this file as an image')); };
    img.src = url;
  });
}

async function convertFile(file, format, quality, maxWidth) {
  const img = await loadImage(file);
  let w = img.naturalWidth;
  let h = img.naturalHeight;
  if (!w || !h) throw new Error('Image has no size');
  if (maxWidth && w > maxWidth) {
    h = Math.round((h * maxWidth) / w);
    w = maxWidth;
  }
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (format.id === 'image/jpeg') {
    ctx.fillStyle = '#ffffff'; // JPG has no transparency
    ctx.fillRect(0, 0, w, h);
  }
  ctx.drawImage(img, 0, 0, w, h);
  const blob = await new Promise((res) =>
    canvas.toBlob(res, format.id, format.lossy ? quality : undefined)
  );
  if (!blob || blob.type !== format.id) throw new Error(`This browser can't export ${format.label}`);
  return blob;
}

export default function Home() {
  const [files, setFiles] = useState([]); // { id, file }
  const [results, setResults] = useState({}); // id -> { blob, url, error }
  const [format, setFormat] = useState(FORMATS[2]);
  const [quality, setQuality] = useState(0.85);
  const [maxWidth, setMaxWidth] = useState('');
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef(null);

  const addFiles = useCallback((list) => {
    const images = Array.from(list).filter((f) => f.type.startsWith('image/'));
    setFiles((prev) => [
      ...prev,
      ...images.map((file) => ({ id: crypto.randomUUID(), file })),
    ]);
  }, []);

  // Paste images from the clipboard
  useEffect(() => {
    const onPaste = (e) => e.clipboardData?.files?.length && addFiles(e.clipboardData.files);
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [addFiles]);

  // Convert whenever files or settings change
  useEffect(() => {
    let cancelled = false;
    const created = [];
    const timer = setTimeout(async () => {
      const next = {};
      for (const { id, file } of files) {
        try {
          const blob = await convertFile(file, format, quality, Number(maxWidth) || 0);
          const url = URL.createObjectURL(blob);
          created.push(url);
          next[id] = { blob, url };
        } catch (err) {
          next[id] = { error: err.message };
        }
        if (cancelled) return;
      }
      if (!cancelled) setResults(next);
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      // URLs are revoked lazily after the next results render
      setTimeout(() => created.forEach(URL.revokeObjectURL), 1000);
    };
  }, [files, format, quality, maxWidth]);

  const removeFile = (id) => setFiles((prev) => prev.filter((f) => f.id !== id));

  const downloadAll = async () => {
    const { default: JSZip } = await import('jszip');
    const zip = new JSZip();
    const used = new Set();
    files.forEach(({ id, file }) => {
      const r = results[id];
      if (!r?.blob) return;
      let name = `${baseName(file.name)}.${format.ext}`;
      let n = 1;
      while (used.has(name)) name = `${baseName(file.name)}-${n++}.${format.ext}`;
      used.add(name);
      zip.file(name, r.blob);
    });
    const blob = await zip.generateAsync({ type: 'blob' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'converted-images.zip';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  const ready = files.filter(({ id }) => results[id]?.blob).length;

  return (
    <main className="page">
      <header className="head">
        <h1>Convert images without uploading them.</h1>
        <p>
          Everything happens in your browser, so your files never leave your device.
        </p>
      </header>

      <section
        className={`drop ${dragging ? 'is-dragging' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); addFiles(e.dataTransfer.files); }}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }}
        />
        <p className="drop-title">Drop images here</p>
        <p className="drop-sub">or paste from your clipboard</p>
        <button className="btn" onClick={() => inputRef.current?.click()}>Choose files</button>
      </section>

      <section className="controls" aria-label="Conversion settings">
        <div className="field">
          <span className="label" id="fmt-label">Convert to</span>
          <div className="seg" role="radiogroup" aria-labelledby="fmt-label">
            {FORMATS.map((f) => (
              <button
                key={f.id}
                role="radio"
                aria-checked={format.id === f.id}
                className={format.id === f.id ? 'on' : ''}
                onClick={() => setFormat(f)}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <label className={`field ${format.lossy ? '' : 'is-off'}`}>
          <span className="label">Quality {Math.round(quality * 100)}%</span>
          <input
            type="range" min="0.1" max="1" step="0.05"
            value={quality} disabled={!format.lossy}
            onChange={(e) => setQuality(Number(e.target.value))}
          />
        </label>

        <label className="field">
          <span className="label">Max width (px)</span>
          <input
            type="number" min="1" placeholder="Original size"
            value={maxWidth} onChange={(e) => setMaxWidth(e.target.value)}
          />
        </label>
      </section>

      {files.length > 0 && (
        <section className="list">
          <div className="list-head">
            <h2>{files.length} {files.length === 1 ? 'image' : 'images'}</h2>
            <div>
              <button className="link" onClick={() => setFiles([])}>Clear all</button>
              {files.length > 1 && (
                <button className="btn" disabled={ready === 0} onClick={downloadAll}>
                  Download all (.zip)
                </button>
              )}
            </div>
          </div>

          <ul>
            {files.map(({ id, file }) => {
              const r = results[id];
              const saved = r?.blob ? Math.round((1 - r.blob.size / file.size) * 100) : null;
              return (
                <li key={id} className="row">
                  <div className="thumb">{r?.url && <img src={r.url} alt="" />}</div>
                  <div className="info">
                    <strong>{baseName(file.name)}.{format.ext}</strong>
                    {r?.error ? (
                      <span className="err">{r.error}</span>
                    ) : r?.blob ? (
                      <span>
                        {formatSize(file.size)} → {formatSize(r.blob.size)}{' '}
                        <em className={saved >= 0 ? 'good' : 'bad'}>
                          {saved >= 0 ? `${saved}% smaller` : `${-saved}% larger`}
                        </em>
                      </span>
                    ) : (
                      <span>Converting…</span>
                    )}
                  </div>
                  {r?.url && (
                    <a className="btn small" href={r.url} download={`${baseName(file.name)}.${format.ext}`}>
                      Download
                    </a>
                  )}
                  <button className="x" aria-label={`Remove ${file.name}`} onClick={() => removeFile(id)}>×</button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <footer className="foot">
        Works with PNG, JPG, WebP, GIF, BMP, SVG and anything else your browser can open.
      </footer>
    </main>
  );
}
