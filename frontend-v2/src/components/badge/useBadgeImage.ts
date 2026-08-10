import { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import { BadgeData } from './BadgeTypes';
import { BadgeRenderer } from './BadgeRenderer';

export function useBadgeImage(data: BadgeData) {
  const [urls, setUrls] = useState<{frontUrl: string | null, backUrl: string | null}>({ frontUrl: null, backUrl: null });

  useEffect(() => {
    let isActive = true;
    let front: string | null = null;
    let back: string | null = null;

    const generateBadge = async () => {
      try {
        // Generate QR code combining display name and role
        const qrData = JSON.stringify({
          name: data.displayName,
          role: data.role,
          uid: data.uid || 'SM-0000',
          flag: 'BTB{CHAMELEON_IDENTITY_BEHIND_THE_MASK}'
        });
        
        // Generate base64 Data URL (transparent background, white foreground to match badge)
        const qrCodeBase64 = await QRCode.toDataURL(qrData, {
          width: 200,
          margin: 1,
          color: {
            dark: '#000000',
            light: '#ffffff' // We want white background for the QR code frame as per the SVG structure
          }
        });

        if (isActive) {
          const badgeData = { ...data, qrCodeBase64 };
          front = BadgeRenderer.generateObjectURL(badgeData, 'front');
          back = BadgeRenderer.generateObjectURL(badgeData, 'back');
          setUrls({ frontUrl: front, backUrl: back });
        }
      } catch (err) {
        console.error('Failed to generate badge with QR code', err);
        // Fallback without QR code if it fails
        if (isActive) {
          front = BadgeRenderer.generateObjectURL(data, 'front');
          back = BadgeRenderer.generateObjectURL(data, 'back');
          setUrls({ frontUrl: front, backUrl: back });
        }
      }
    };

    generateBadge();

    // Cleanup object URL to prevent memory leaks
    return () => {
      isActive = false;
      if (front) URL.revokeObjectURL(front);
      if (back) URL.revokeObjectURL(back);
    };
  }, [
    data.displayName, 
    data.role, 
    data.eventName, 
    data.level, 
    data.uid
  ]); // Regenerate when any visual field changes

  return urls;
}
