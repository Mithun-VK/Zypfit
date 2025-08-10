import React from "react";
import { StyleSheet } from "react-native";
import MapView, { Marker } from "react-native-maps";

export default ({ pickup, dropoff }) => (
  <MapView
    style={styles.map}
    initialRegion={{
      latitude: pickup.lat,
      longitude: pickup.lng,
      latitudeDelta: 0.02,
      longitudeDelta: 0.02,
    }}
  >
    <Marker coordinate={pickup} title="Pickup" pinColor="#FF3366" />
    <Marker coordinate={dropoff} title="Drop-off" pinColor="#6633FF" />
  </MapView>
);

const styles = StyleSheet.create({
  map: {
    flex: 1,
  }
});
