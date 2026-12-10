declare namespace google.maps {
  interface LatLngLiteral {
    lat: number;
    lng: number;
  }

  interface LatLng {
    lat(): number;
    lng(): number;
  }

  interface MapsEventListener {
    remove(): void;
  }

  interface MapMouseEvent {
    latLng: LatLng | null;
  }

  interface Map {
    addListener(
      eventName: "click",
      handler: (event: MapMouseEvent) => void,
    ): MapsEventListener;
    panTo(latLng: LatLngLiteral | LatLng): void;
    setZoom(zoom: number): void;
    getZoom(): number | undefined;
  }

  interface MapElement extends HTMLElement {
    readonly innerMap: Map;
  }

  namespace marker {
    interface AdvancedMarkerElement extends HTMLElement {
      position: LatLngLiteral | LatLng | null;
      gmpDraggable: boolean;
    }
  }

  function importLibrary(libraryName: "maps" | "marker"): Promise<unknown>;
}

interface Window {
  google?: {
    maps?: Partial<typeof google.maps>;
  };
  gm_authFailure?: () => void;
  __ziumenGoogleMapsReady?: () => void;
}

interface HTMLElementTagNameMap {
  "gmp-map": google.maps.MapElement;
}
