export function LoadingSpinner({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const sizeClass = size === 'sm' ? 'h-4 w-4' : size === 'lg' ? 'h-8 w-8' : 'h-6 w-6';
  return (
    <div
      className={`animate-spin rounded-full border-2 border-slate-600 border-t-slate-300 ${sizeClass}`}
      role="status"
      aria-label="読み込み中"
    />
  );
}
