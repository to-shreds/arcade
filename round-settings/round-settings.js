// Selecting a setting must never clear a save, deal cards, or begin a timer.
(() => {
  const start = document.getElementById('startRound');
  const choices = [...document.querySelectorAll('button[data-choice]')];
  function select(option) {
    for (const candidate of choices) candidate.setAttribute('aria-pressed', candidate === option);
    start.value = option.dataset.choice;
    start.textContent = 'Start Game · ' + option.dataset.label;
  }
  for (const option of choices) option.addEventListener('click', () => select(option));
  select(choices.find((option) => option.dataset.choice === start.value));
})();
