for (const b of document.querySelectorAll('.copy')) b.onclick = async () => {
  const text = b.parentElement.querySelector('code,pre'), name = b.textContent;
  const mark = () => { getSelection().selectAllChildren(text); b.textContent = 'Press Ctrl+C'; };
  if ('mark' in b.dataset) mark();
  else try { await navigator.clipboard.writeText(text.textContent); b.textContent = 'Copied'; } catch { mark(); }
  setTimeout(() => { b.textContent = name; }, 4000);
};
