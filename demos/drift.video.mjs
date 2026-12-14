import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { checkPlayer, loadPlayer } from './fixture.mjs';

// Use an existing installation or point STOP_MOTION_UI_ROOT at a built checkout.
const root = process.env.STOP_MOTION_UI_ROOT;
const { defineVideo, kokoroSpeech } = await import(root
  ? pathToFileURL(join(root, 'lib/index.mjs')).href : '@daxur-studios/stop-motion-ui');
const phone = process.env.DRIFT_VIEW === 'phone';
const button = name => page => page.getByRole('button', { name, exact: typeof name === 'string' });
const click = (id, name, label, narration, ready) => ({
  id, target: button(name), label, click: true, narration, ready,
});
const player = (notes, upper) => page => checkPlayer(page, notes, upper);
const queue = open => page => page.locator('aside[data-expanded="' + open + '"]').waitFor();

const desktopSteps = [
  { id: 'intro', narration: 'Watch how Portal Layout moves the player around this music app.' },
  click('collapse', 'Queue', 'Fold the queue', 'The queue folds into a custom handle.', queue(false)),
  click('notes', 'Field notes', 'Open field notes',
    'Open the notes page. The same album cover shrinks into the toolbar.', player(true, false)),
  click('save', 'Save note', 'Page action',
    'The notes page puts its own save button up here.',
    page => button('✓ Saved')(page).waitFor()),
  click('return', 'Player', 'Back to player',
    'Leave the page, and its button disappears. The cover returns.', player(false, false)),
  click('raise', '↑ Dock above', 'Move controls',
    'Move playback to the top. The clock keeps running.', player(false, true)),
  click('lower', '↓ Dock below', 'Restore controls',
    'The controls set their own row height in either position.', player(false, false)),
  click('restore', 'Queue', 'Reopen queue',
    'Open the queue again. The same track is still playing.', async page => {
      await queue(true)(page);
      await checkPlayer(page, false, false);
    }),
];

const phoneSteps = [
  { id: 'intro', narration: 'On a phone, the queue sits above the artwork.' },
  click('select', /Lagoon/, 'Lagoon', 'Choose a different track.',
    page => page.getByRole('heading', { name: 'Lagoon' }).waitFor()),
  click('collapse', 'Queue', 'Fold', 'Fold the queue to give the cover more room.', queue(false)),
  click('menu', 'Menu', 'Menu', 'The navigation fits behind a single icon.',
    page => button('Field notes')(page).waitFor()),
  click('notes', 'Field notes', 'Notes', 'The artwork now fits beside the save button.', player(true, false)),
  click('return', 'Player', 'Player', 'Come back to the same track.', player(false, false)),
  click('close', 'Menu', 'Close', 'Close the menu.', page => button('Player')(page).waitFor({ state: 'hidden' })),
  click('raise', '↑ Dock above', 'Move up', 'Dock the controls just below the header.', player(false, true)),
];

export default defineVideo({
  viewport: phone ? { width: 420, height: 860 } : { width: 1120, height: 680 },
  pointer: phone ? { x: 365, y: 680 } : { x: 970, y: 510 },
  audioProvider: kokoroSpeech({ voice: 'af_heart' }),
  async ready(page) {
    await loadPlayer(page);
    await checkPlayer(page, false, false);
  },
  steps: phone ? phoneSteps : desktopSteps,
});
