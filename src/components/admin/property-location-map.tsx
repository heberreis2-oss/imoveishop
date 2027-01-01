"use client";

import { useEffect, useRef, useState } from "react";
import type { Map, Marker } from "leaflet";
import "leaflet/dist/leaflet.css";
import { parseCoordinate } from "@/lib/geocoding";

type Props = {
  active: boolean;
  formRef: React.RefObject<HTMLFormElement | null>;
  onLocationChange: () => void;
  onSearchingChange: (searching: boolean) => void;
};

export function PropertyLocationMap({
  active,
  formRef,
  onLocationChange,
  onSearchingChange
}: Props) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<Map | null>(null);
  const markerRef = useRef<Marker | null>(null);
  const changeRef = useRef(onLocationChange);
  const searchingChangeRef = useRef(onSearchingChange);
  const [enabled, setEnabled] = useState(false);
  const [message, setMessage] = useState("");

  const [searching, setSearching] = useState(false);

  const addressRevision = useRef(0);
  const searchAbort = useRef<AbortController | null>(null);

  useEffect(() => {
    const form = formRef.current;
    if (!form) return;

    const addressFields = new Set([
      "postal_code", "street", "street_number",
      "neighborhood", "city", "state"
    ]);

    const invalidate = () => {
      addressRevision.current++;
      searchAbort.current?.abort();

      const lat = form.elements.namedItem("latitude");
      const lng = form.elements.namedItem("longitude");

      if (lat instanceof HTMLInputElement) lat.value = "";
      if (lng instanceof HTMLInputElement) lng.value = "";

      markerRef.current?.remove();
      markerRef.current = null;

      changeRef.current();
      setMessage("Endereço alterado. Localize o imóvel novamente.");
    };

    const handleInput = (event: Event) => {
      const target = event.target;

      if (
        target instanceof HTMLInputElement &&
        addressFields.has(target.name)
      ) {
        invalidate();
      }
    };

    form.addEventListener("input", handleInput);
    form.addEventListener("hr-address-changed", invalidate);

    return () => {
      form.removeEventListener("input", handleInput);
      form.removeEventListener("hr-address-changed", invalidate);
      searchAbort.current?.abort();
    };
  }, [formRef]);


  const locateAddress = async () => {
    const form = formRef.current;
    if (!form || searching) return;

    const read = (name: string) => {
      const field = form.elements.namedItem(name);
      return field instanceof HTMLInputElement
        ? field.value.trim()
        : "";
    };

    const fields = ["street", "street_number", "neighborhood", "city", "state", "postal_code"];
    const snapshot = () => fields.map(read).join("\u0000");
    const addressSnapshot = snapshot();
    const revision = addressRevision.current;

    if (!read("street") || !read("street_number") || !read("city") || !read("state")) {
      setMessage("Preencha o logradouro, o número, a cidade e o estado.");
      return;
    }



    const controller = new AbortController();
    searchAbort.current = controller;
    setSearching(true);
    searchingChangeRef.current(true);
    setMessage("Localizando endereço...");

    try {
      const response = await fetch("/api/admin/geocode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          street: read("street"),
          houseNumber: read("street_number"),
          neighborhood: read("neighborhood"),
          city: read("city"),
          state: read("state"),
          postcode: read("postal_code").replace(/\D/g, "")
        }),
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(15000)])
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Endereço não localizado.");
      }

      if (snapshot() !== addressSnapshot || revision !== addressRevision.current) {
        setMessage("O endereço mudou. Faça uma nova consulta.");
        return;
      }

      const lat = form.elements.namedItem("latitude");
      const lng = form.elements.namedItem("longitude");

      if (!(lat instanceof HTMLInputElement) ||
          !(lng instanceof HTMLInputElement)) return;



      lat.value = Number(data.latitude).toFixed(6);
      lng.value = Number(data.longitude).toFixed(6);

      if (mapRef.current) {
        const point = {
          lat: Number(data.latitude),
          lng: Number(data.longitude)
        };

        mapRef.current.setView(point, 18);
        mapRef.current.fire("click", { latlng: point });
      } else {
        setEnabled(true);
      }

      changeRef.current();
      setMessage(data.exact
        ? "O serviço encontrou o número solicitado. Confira o marcador antes de salvar."
        : "Resultado aproximado: o serviço não confirmou o número solicitado. Ajuste o marcador antes de salvar."
      );

    } catch (error) {
      if (controller.signal.aborted || revision !== addressRevision.current) return;
      setMessage(
        error instanceof Error
          ? error.message
          : "Não foi possível localizar o endereço."
      );
    } finally {
      if (searchAbort.current === controller) searchAbort.current = null;
      setSearching(false);
      searchingChangeRef.current(false);
    }
  };

  useEffect(() => {
    changeRef.current = onLocationChange;
  }, [onLocationChange]);

  useEffect(() => {
    searchingChangeRef.current = onSearchingChange;
  }, [onSearchingChange]);

  useEffect(() => {
    if (!active || !enabled) return;

    let cancelled = false;
    let instance: Map | null = null;

    const initialize = async () => {
      const L = await import("leaflet");

      if (cancelled || !container.current) return;

      const form = formRef.current;
      if (!form) return;

      const latInput = form.elements.namedItem("latitude");
      const lngInput = form.elements.namedItem("longitude");

      if (!(latInput instanceof HTMLInputElement) ||
          !(lngInput instanceof HTMLInputElement)) return;

      const lat = parseCoordinate(latInput.value, -90, 90);
      const lng = parseCoordinate(lngInput.value, -180, 180);

      const valid = lat !== null && lng !== null;

      instance = L.map(container.current, {
        scrollWheelZoom: false
      }).setView(
        valid ? [lat, lng] : [-23.4205, -51.9333],
        valid ? 17 : 12
      );

      mapRef.current = instance;

      L.tileLayer(
        "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
        {
          maxZoom: 19,
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        }
      ).addTo(instance);

      const pin = L.divIcon({
        className: "hr-map-marker",
        html: '<span></span>',
        iconSize: [30, 30],
        iconAnchor: [15, 30]
      });

      const update = (latitude: number, longitude: number) => {
        latInput.value = latitude.toFixed(6);
        lngInput.value = longitude.toFixed(6);

        changeRef.current();
        setMessage("Localização definida. Confira antes de salvar.");
      };

      const placeMarker = (latitude: number, longitude: number) => {
        if (!instance) return;

        if (markerRef.current) {
          markerRef.current.setLatLng([latitude, longitude]);
        } else {
          const marker = L.marker([latitude, longitude], {
            draggable: true,
            icon: pin
          }).addTo(instance);

          marker.on("dragend", () => {
            const point = marker.getLatLng();
            update(point.lat, point.lng);
          });

          markerRef.current = marker;
        }
      };

      if (valid) placeMarker(lat, lng);

      const syncManualCoordinates = () => {
        const manualLat = parseCoordinate(latInput.value, -90, 90);
        const manualLng = parseCoordinate(lngInput.value, -180, 180);

        if (manualLat === null || manualLng === null) {
          markerRef.current?.remove();
          markerRef.current = null;
          setMessage("Informe latitude e longitude em formato decimal válido, com até 6 casas.");
          return;
        }

        placeMarker(manualLat, manualLng);
        instance?.setView([manualLat, manualLng], Math.max(instance.getZoom(), 17));
        setMessage("Marcador sincronizado com as coordenadas informadas.");
      };

      latInput.addEventListener("input", syncManualCoordinates);
      lngInput.addEventListener("input", syncManualCoordinates);

      instance.on("click", (event: import("leaflet").LeafletMouseEvent) => {
        placeMarker(event.latlng.lat, event.latlng.lng);
        update(event.latlng.lat, event.latlng.lng);
      });

      instance.invalidateSize();

      instance.on("unload", () => {
        latInput.removeEventListener("input", syncManualCoordinates);
        lngInput.removeEventListener("input", syncManualCoordinates);
      });
    };

    void initialize().catch(() => {
      if (!cancelled) {
        setMessage("Mapa indisponível. Use as coordenadas manuais.");
      }
    });

    return () => {
      cancelled = true;
      instance?.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, [active, enabled, formRef]);

  return (
    <div className="admin-location-map">
      <h3>Localização no mapa</h3>
      <button
        type="button"
        hidden
        data-geocode-trigger
        disabled={searching}
        onClick={() => void locateAddress()}
      >
        Localizar
      </button>
      <p>
        Ao clicar em Localizar, CEP, número e endereço são enviados ao Geoapify,
        que registra dados técnicos da consulta. Confira a precisão do marcador antes de salvar.
        {" "}<a href="https://www.geoapify.com/" target="_blank" rel="noreferrer">Powered by Geoapify</a>
        {" · "}<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a>.
      </p>

      {!enabled ? (
        <>
          <p>
            Abra o mapa para selecionar a posição do imóvel.
            O servidor de mapas do OpenStreetMap recebe informações da área visualizada.
          </p>
          <button
            type="button"
            className="admin-cep-button"
            onClick={() => setEnabled(true)}
          >
            Abrir mapa interativo
          </button>
        </>
      ) : (
        <>
          <p>
            Clique no mapa ou arraste o marcador para ajustar
            a localização.
          </p>
          <div
            ref={container}
            className="admin-leaflet-container"
            aria-label="Mapa de localização do imóvel"
          />
          <button
            type="button"
            className="admin-cep-button"
            onClick={() => setEnabled(false)}
          >
            Fechar mapa
          </button>
        </>
      )}

      {message && <p role="status">{message}</p>}
    </div>
  );
}
