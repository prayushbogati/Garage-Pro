/* eslint-disable no-console */

import { bootstrapAdmin } from './seed';

bootstrapAdmin()
  .then(() => {
    console.log('Garage Pro admin bootstrap complete');
  })
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
