"use client";

import { createContext, useContext, useState } from "react";
import type { PlatformSelection } from "@/lib/platform-games";

type PlatformStateValue = {
  selection: PlatformSelection;
  setSelection: (selection: PlatformSelection) => void;
};

const PlatformStateContext = createContext<PlatformStateValue | null>(null);

export function PlatformStateProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [selection, setSelection] = useState<PlatformSelection>("welcome");

  return (
    <PlatformStateContext.Provider value={{ selection, setSelection }}>
      {children}
    </PlatformStateContext.Provider>
  );
}

export function usePlatformState() {
  const state = useContext(PlatformStateContext);
  if (!state) {
    throw new Error("usePlatformState must be used within PlatformStateProvider.");
  }
  return state;
}
