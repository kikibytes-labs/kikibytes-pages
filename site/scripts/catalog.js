const library = document.querySelector('.catalog .project-grid');
const filters = document.querySelector('.catalog-tools');
const catalogTitle = document.getElementById('catalog-title');
if (library && filters && catalogTitle) {
  const buttons = filters.querySelectorAll('button[data-filter]');
  const status = filters.querySelector('[role="status"]');
  const projects = [...library.children];
  for (const button of buttons) {
    button.addEventListener('click', () => {
      const kind = button.dataset.filter;
      catalogTitle.textContent = button.dataset.title;
      let visible = 0;
      for (const item of projects) {
        item.hidden = kind !== 'all' && item.dataset.kind !== kind;
        if (!item.hidden) visible++;
      }
      for (const choice of buttons) {
        choice.setAttribute('aria-pressed', String(choice === button));
      }
      const count = visible === 1 ? '1 project shown' : visible + ' projects shown';
      status.textContent = catalogTitle.textContent + ', ' + count;
    });
  }
  filters.hidden = false;
}
