// src/hooks/useOrderBadge.js
import { useEffect } from "react";
import { useNavigation } from "@react-navigation/native";

/** Sets a numeric badge on the current tab; pass 0/undefined to clear */
export default function useOrderBadge(count) {
  const navigation = useNavigation();
  useEffect(() => {
    navigation.setOptions({ tabBarBadge: count || undefined });
  }, [count, navigation]);
}
