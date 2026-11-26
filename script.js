const dialog = document.querySelector('dialog');
document.querySelectorAll('[data-doc]').forEach(link => {
  link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || !dialog.showModal) return;
    event.preventDefault();
    dialog.querySelector('strong').textContent = link.dataset.doc;
    const image = dialog.querySelector('img');
    image.src = link.href;
    image.alt = link.dataset.doc;
    dialog.querySelector('.full').href = link.href;
    dialog.showModal();
  });
});
dialog.addEventListener('click', event => {
  if (event.target === dialog) {
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
  }
});
const search = document.getElementById('search');
if (search) {
  const groups = document.getElementById('group');
  const rows = Array.from(document.querySelectorAll('.record'));
  function update() {
    const term = search.value.toLocaleLowerCase('de').trim();
    const terms = term.split(/\s+/);
    let matches = 0;
    for (const row of rows) {
      const content = row.textContent.toLocaleLowerCase('de');
      row.hidden = (groups.value && groups.value !== row.dataset.group) || !terms.every(word => content.includes(word));
      if (!row.hidden) matches++;
    }
    document.getElementById('count').textContent = matches ? matches + (matches === 1 ? ' Nachweis' : ' Nachweise') : 'Keine passenden Nachweise gefunden. Versuchen Sie einen anderen Suchbegriff.';
  }
  search.addEventListener('input', update);
  groups.addEventListener('change', update);
}
const legacyAnchors = { '#qualifikation':'zertifikate.html', '#zertifikate':'zertifikate.html', '#craniosacral':'cranio.html', '#japanische-akupunktur':'japan.html', '#stems-branches':'tcm.html' };
if (legacyAnchors[location.hash]) location.replace(legacyAnchors[location.hash]);
