// The opening screen in index.html: the logo, until the first car is ready.
const screen = document.getElementById('opening')!;

export const open = () => screen.classList.add('gone');

/** Shows the screen again with a message, because React removes the page after an error. */
export function fail(error: unknown) {
  console.error(error);
  const text = document.createElement('p');
  text.textContent = 'The page did not open. Reload it, or try a different browser.';
  screen.replaceChildren(screen.querySelector('img')!, text);
  screen.classList.remove('gone');
}
