import { useCallback, useEffect, useState } from "react";
import { currentSubscription, isPreviewHost, pushSupported, turnOffPush, turnOnPush } from "@/lib/push-device";

/** Notifications on this device, for a switch. */
export function usePushNotifications() {
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("default");
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    if (!pushSupported()) return setPermission("unsupported");
    setPermission(Notification.permission);
    setSubscribed(!!(await currentSubscription().catch(() => null)));
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);

  /** What they answered. */
  const enable = useCallback(async () => {
    setBusy(true);
    try {
      const answer = await turnOnPush();
      setPermission(answer);
      if (answer === "granted") setSubscribed(true);
      return answer;
    } finally {
      setBusy(false);
    }
  }, []);

  const disable = useCallback(async () => {
    setBusy(true);
    try {
      await turnOffPush();
      setSubscribed(false);
    } finally {
      setBusy(false);
    }
  }, []);

  return { supported: permission !== "unsupported", permission, subscribed, busy, enable, disable, refresh, isPreview: isPreviewHost() };
}
