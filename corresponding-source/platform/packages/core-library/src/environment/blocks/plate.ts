import { defineBlock } from './_block.js';
import { plain } from './_pixels.js';

const light = plain(0xe4e5e8);
const shaded = plain(0xc3c7ce);

/** The plain light floor an empty Voxel place starts on; the squares on it are drawn by the runtime. */
export default defineBlock({
  key: 'plate',
  name: 'Baseplate',
  look: {
    top: light,
    side: shaded,
    bottom: shaded,
    plain: { top: light, side: shaded, bottom: shaded },
    opacity: 1,
  },
});
