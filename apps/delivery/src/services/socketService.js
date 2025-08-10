import { io } from "socket.io-client";
import { useEffect, useRef } from "react";
import { navigate } from "../navigation/NavigationService";
import Constants from "expo-constants";

// If you set BACKEND_URL in app.json -> expo.extra.BACKEND_URL
const { BACKEND_URL } = Constants.expoConfig?.extra || {};
const RT_URL = `${BACKEND_URL || "http://localhost:5001"}/rt`;

let socketSingleton = null;

export function createSocket({ token, partnerId }) {
  if (socketSingleton) return socketSingleton;
  socketSingleton = io(RT_URL, {
    transports: ["websocket"],
    auth: { token, role: "partner", partnerId },
  });
  return socketSingleton;
}

export function useSocket(partner) {
  const sockRef = useRef(null);

  useEffect(() => {
    if (!partner?.id) return;

    const s = createSocket({ token: null, partnerId: partner.id });
    sockRef.current = s;

    s.on("connect", () => {
      s.emit("partner:online", { partnerId: partner.id });
    });

    // New order invite → open modal
    const onInvite = (order) => {
      navigate("AcceptModal", { order });
    };
    const onAssigned = (order) => {
      // optional toast; incoming list will refresh via API in screen hook
    };
    const onUpdate = (order) => {
      // optional toast or state patch
    };

    s.on("order:invite", onInvite);
    s.on("order:assigned", onAssigned);
    s.on("order:update", onUpdate);

    return () => {
      s.off("order:invite", onInvite);
      s.off("order:assigned", onAssigned);
      s.off("order:update", onUpdate);
    };
  }, [partner?.id]);

  return sockRef.current;
}

// Utility to push live location periodically (call while on trip)
export function emitPartnerLocation(coords, partnerId) {
  if (!socketSingleton) return;
  socketSingleton.emit("partner:location", { partnerId, coords });
}
