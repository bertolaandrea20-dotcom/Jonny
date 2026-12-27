import { clsx } from 'clsx';

const SIZE = { sm: 'w-9 h-9 text-sm', md: 'w-12 h-12 text-base', lg: 'w-16 h-16 text-xl' };

export function Avatar({ src, name, size = 'md' }: { src?: string | null; name: string; size?: keyof typeof SIZE }) {
  if (src) return <img src={src} alt="" className={clsx('rounded-full object-cover flex-shrink-0', SIZE[size])} />;
  return <span aria-hidden className={clsx('rounded-full grid place-items-center font-bold bg-primary-200 text-primary-900 flex-shrink-0', SIZE[size])}>{name.charAt(0).toUpperCase()}</span>;
}
