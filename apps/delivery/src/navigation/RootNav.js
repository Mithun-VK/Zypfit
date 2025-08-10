// src/navigation/RootNav.js
import React, { useContext } from "react";
import { NavigationContainer } from "@react-navigation/native";
import { AuthContext }        from "../context/AuthContext";
import AuthStack              from "./AuthStack";
import MainTabs               from "./MainTabs";

export default function RootNav() {
  const { partner } = useContext(AuthContext);
  return (
    <NavigationContainer>
      {partner ? <MainTabs /> : <AuthStack />}
    </NavigationContainer>
  );
}
