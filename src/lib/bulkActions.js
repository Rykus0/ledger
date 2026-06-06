import { bulkTagTx } from '../stores/data.js';
import { getCategories } from '../lib/database.js';

const categoryList = await getCategories();
const categoryOptions = categoryList.map((cat) => ({
  value: cat.id,
  label: cat.name,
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
];
