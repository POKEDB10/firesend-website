for (const b of document.querySelectorAll('.copy')) b.onclick = async () => {
  const text = b.parentElement.querySelector('code,pre');
  try { await navigator.clipboard.writeText(text.textContent); b.textContent = 'Copied'; } catch { getSelection().selectAllChildren(text); b.textContent = 'Press Ctrl+C'; }
  setTimeout(() => { b.textContent = 'Copy'; }, 2000);
};
