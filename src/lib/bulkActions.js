import { derived } from 'svelte/store';
import {
  addCategory,
  addMerchant,
  bulkTagTx,
  bulkMerchantTx,
  categories,
  merchants,
} from '../stores/data.js';

export const actions = derived(
  [categories, merchants],
  ([$categories, $merchants]) => [
    {
      label: 'Set Category',
      handler: async (event) => {
        event.preventDefault();

        if (confirm(`Apply category to selected transactions?`)) {
          const formData = new FormData(event.target);
          const categoryId = Number.parseInt(formData.get('categoryId'), 10);
          await bulkTagTx(categoryId);
        }
      },
      form: {
        title: `Set Category`,
        fields: [
          {
            type: 'combobox',
            label: 'Select category',
            name: 'categoryId',
            items: $categories,
            create: (name) => addCategory(name),
            required: true,
          },
        ],
      },
    },
    {
      label: 'Set Merchant',
      handler: async (event) => {
        event.preventDefault();

        if (confirm(`Apply merchant to selected transactions?`)) {
          const formData = new FormData(event.target);
          const merchantId = Number.parseInt(formData.get('merchantId'), 10);
          await bulkMerchantTx(merchantId);
        }
      },
      form: {
        title: `Set Merchant`,
        fields: [
          {
            type: 'combobox',
            label: 'Select merchant',
            name: 'merchantId',
            items: $merchants,
            create: (name) => addMerchant(name),
            required: true,
          },
        ],
      },
    },
  ]
);
