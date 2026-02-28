import { useState } from 'react';

export const useCanvasAccess = () => {
  const [hasAccess, setHasAccess] = useState(false);

  const checkAccess = async (url: string) => {
    try {
      const origin = new URL(url).origin + '/*';
      const containsInfo = await browser.permissions.contains({
        origins: [origin]
      });
      setHasAccess(containsInfo);
      return containsInfo;
    } catch (err) {
      console.error('URL parse or permissions check failed', err);
      return false;
    }
  };

  const requestAccess = async (url: string) => {
    try {
      const origin = new URL(url).origin + '/*';
      const granted = await browser.permissions.request({
        origins: [origin]
      });
      setHasAccess(granted);
      return granted;
    } catch (err) {
      console.error('Request permissions failed', err);
      return false;
    }
  };

  return { hasAccess, checkAccess, requestAccess };
};
