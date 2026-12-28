import React from 'react';
import {WifiOff} from 'lucide-react';
import {useOnlineStatus} from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full border border-[#5f3d39] bg-[#241817] px-3.5 py-2 text-xs font-medium text-[#f3f1ec] shadow-lg lg:bottom-6"
    >
      <WifiOff className="h-3.5 w-3.5 text-[#d7a097]" />
      <span>Offline — saved widget and prompts stay ready</span>
    </div>
  );
};
