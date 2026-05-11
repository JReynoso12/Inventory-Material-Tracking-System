type Props = { message?: string | null };

export function ErrorBanner({ message }: Props) {
  if (!message) return null;
  return (
    <div className="mb-4 rounded-xl border border-red-900/60 bg-red-950/50 px-4 py-3 text-sm text-red-100">
      {message}
    </div>
  );
}
