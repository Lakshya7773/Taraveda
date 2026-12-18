import { enCopy, type LocaleCopy } from './en';
import { hiCopy } from './hi';

export function getCopy(lang: 'en' | 'hi'): LocaleCopy {
  return lang === 'hi' ? hiCopy : enCopy;
}

export { enCopy, hiCopy };
export type { LocaleCopy };
