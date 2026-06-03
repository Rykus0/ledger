import Papa from 'papaparse';

/**
 * Parse a File object into an array of row objects.
 * Returns a Promise<Array<Object>>.
 */
export function parseCSVFile(file) {
  return new Promise((resolve, reject) => {
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: ({ data, errors }) => {
        if (errors.length > 0) {
          console.warn('CSV parse warnings:', errors);
        }
        resolve(data);
      },
      error: reject,
    });
  });
}
