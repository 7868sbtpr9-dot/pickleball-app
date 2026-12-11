import { StyleSheet, View } from "react-native";
import { DoublesDemo } from "../../components/DoublesDemo";

export default function DoublesDemoScreen() {
  return (
    <View style={styles.wrap}>
      <DoublesDemo />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: "#070D18" },
});
