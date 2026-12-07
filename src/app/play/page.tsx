import { PhoneGate } from "@/components/sites/gtgta/PhoneGate";
import { GameRouteFrame } from "@/components/platform/GameRouteFrame";

export default function Play() {
  return (
    <GameRouteFrame>
      <PhoneGate />
      <noscript>Enable JavaScript to start Grand Theft GTA.</noscript>
    </GameRouteFrame>
  );
}
