import { writeFileSync } from 'node:fs';
import { totes, pines, extras, storeConfig } from '../src/data/store.ts';
writeFileSync(
  new URL('../server/catalog.json', import.meta.url),
  JSON.stringify(
    {
      totes,
      pines,
      extras,
      variants: ['Crudo natural', 'Negro'],
      config: {
        promotions: storeConfig.promotions,
        shipping: storeConfig.shipping,
        comboPins: storeConfig.comboPins,
        comboDiscount: storeConfig.comboDiscount,
        stand: storeConfig.stand,
      },
    },
    null,
    2,
  ) + '\n',
);
