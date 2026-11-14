import { WifiOff } from 'lucide-react';

interface OfflineBannerProps {
  isOnline: boolean;
}

export const OfflineBanner = ({ isOnline }: OfflineBannerProps) => {
  if (isOnline) return null;

  return (
    <div className="border-b border-line bg-mark/50 px-4 py-2 text-[13px] text-ink flex items-center justify-center gap-2">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>You’re offline. Converted files are still readable; new conversions need a connection.</span>
    </div>
  );
};
