'use strict';

for (const [selector, id] of [
  ['[data-view-paintings]', 'paintings'],
  ['[data-view-plan]', 'plan-comparison'],
  ['[data-view-lattice]', 'lattice-reference'],
]) {
  const dialog = document.getElementById(id);
  for (const button of document.querySelectorAll(selector)) {
    button.addEventListener('click', () => {
      dialog.dispatchEvent(new Event('garden:open-dialog'));
      dialog.showModal();
    });
  }
}
