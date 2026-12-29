'use strict';
// CI runs tests/*.test.cjs; register the shared ESM geometry suite here.
import('./axo-car.test.mjs').catch(error=>{throw error});
