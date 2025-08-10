// src/navigation/RootNav.js
import React, { useContext, useMemo } from "react";
import { NavigationContainer, DefaultTheme } from "@react-navigation/native";
import { AuthContext } from "../context/AuthContext";
import AuthStack from "./AuthStack";
import AppStack from "./AppStack";
import { navRef } from "./NavigationService";
import { Colors } from "../theme";

const navTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: Colors.background,
    card: Colors.card,
    text: Colors.text,
  },
};

export default function RootNav() {
  const { partner } = useContext(AuthContext);
  const isAuthed = !!partner;
  const content = useMemo(() => (isAuthed ? <AppStack /> : <AuthStack />), [isAuthed]);

  return (
    <NavigationContainer ref={navRef} theme={navTheme}>
      {content}
    </NavigationContainer>
  );
}
