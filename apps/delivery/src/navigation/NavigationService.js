// src/navigation/NavigationService.js
import { createNavigationContainerRef } from '@react-navigation/native';

export const navRef = createNavigationContainerRef();

/** Safe navigate from anywhere (sockets, timers, background tasks) */
export function navigate(name, params) {
  if (navRef.isReady()) navRef.navigate(name, params);
}
