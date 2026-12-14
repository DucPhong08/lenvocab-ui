export const SESSION_SIZE = 10;

export const memoryLevels = [
  { label: 'forgot', quality: 1 },
  { label: 'hesitated', quality: 3 },
  { label: 'remembered', quality: 5 },
] as const;
