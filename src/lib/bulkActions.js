import { derived } from 'svelte/store';
import {
  bulkTagTx,
  bulkMerchantTx,
  categories,
  merchants,
} from '../stores/data.js';

const toOptions = (items) =>
  items
    .toSorted((a, b) => a.name.localeCompare(b.name))
    .map((item) => ({ value: item.id, label: item.name }));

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
            type: 'select',
            label: 'Select category',
            name: 'categoryId',
            options: toOptions($categories),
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
            type: 'select',
            label: 'Select merchant',
            name: 'merchantId',
            options: toOptions($merchants),
            required: true,
          },
        ],
      },
    },
  ]
);
