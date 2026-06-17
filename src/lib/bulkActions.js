import { bulkTagTx, bulkMerchantTx } from '../stores/data.js';
import { getCategories, getMerchants } from '../lib/database.js';

const categoryList = await getCategories();
const categoryOptions = categoryList
  .toSorted((a, b) => a.name > b.name)
  .map((cat) => ({
    value: cat.id,
    label: cat.name,
  }));

const merchantList = await getMerchants();
const merchantOptions = merchantList
  .toSorted((a, b) => a.name > b.name)
  .map((merchant) => ({
    value: merchant.id,
    label: merchant.name,
  }));

export const actions = [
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
          options: categoryOptions,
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
          options: merchantOptions,
          required: true,
        },
      ],
    },
  },
];
