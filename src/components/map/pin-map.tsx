"use client";

import dynamic from "next/dynamic";
import { useDict } from "@/components/dictionary-provider";
import type { LatLng } from "@/components/map/pin-leaflet";

function PinLoading() {
  const { dict } = useDict();
  return (
    <div className="flex h-60 w-full items-center justify-center bg-paper/70 sm:h-64" aria-busy="true">
      <p className="rounded-full border border-line bg-card px-4 py-2 text-sm font-semibold text-muted shadow-sm">
        {dict.map.loadingMap}
      </p>
    </div>
  );
}

const DynamicPinLeaflet = dynamic(
  () => import("@/components/map/pin-leaflet").then((m) => m.PinLeaflet),
  { ssr: false, loading: () => <PinLoading /> },
);

export function PinMap({
  center,
  value,
  onChange,
}: {
  center: LatLng;
  value: LatLng | null;
  onChange: (lat: number, lng: number) => void;
}) {
  return (
    <div className="relative isolate h-60 w-full overflow-hidden rounded-2xl border border-line sm:h-64">
      <DynamicPinLeaflet center={center} value={value} onChange={onChange} />
    </div>
  );
}
