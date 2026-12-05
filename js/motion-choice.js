// The Motion switch's rules, kept apart from the browser so Node can test them.
// A stored choice is 'reduce' or 'full'; '' means the page follows the system setting.
export const STORAGE_KEY = 'omp-motion';

// Whether the page moves less: a stored choice wins, otherwise the system setting decides
export const isReduced = (choice, systemReduces) => choice === 'reduce' || (choice !== 'full' && systemReduces);

// What pressing the switch stores: the opposite of now, kept only while it differs from the system setting
export const nextChoice = (choice, systemReduces) => {
  if (!isReduced(choice, systemReduces)) return 'reduce';
  return systemReduces ? 'full' : '';
};
