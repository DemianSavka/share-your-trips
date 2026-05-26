window.mapService = {
  map: null,
  routingControl: null,
  globalMarkers: [],
  isBuildingMode: false,
  builderStops: [],
  geocoderControl: null,
  calculatedDistance: "",
  calculatedDuration: "",

  init(containerId) {
    this.map = L.map(containerId).setView([49.0, 31.0], 6);
    L.tileLayer("https://mt1.google.com/vt/lyrs=m&hl=uk&x={x}&y={y}&z={z}", {
      attribution: "&copy; Google Maps",
      maxZoom: 20,
    }).addTo(this.map);

    if (typeof L.Control.Geocoder !== "undefined") {
      this.geocoderControl = L.Control.geocoder({
        defaultMarkGeocode: false,
        placeholder: "Місто, замок...",
        errorMessage: "Нічого не знайдено.",
        geocoder: L.Control.Geocoder.nominatim({
          geocodingQueryParams: { countrycodes: "ua", limit: 5 },
        }),
      })
        .on("markgeocode", (e) => {
          this.map.fitBounds(e.geocode.bbox);
          if (this.isBuildingMode)
            this.addBuilderStop(e.geocode.center, e.geocode.name.split(",")[0]);
        })
        .addTo(this.map);
    }

    this.map.on("click", async (e) => {
      if (this.isBuildingMode) {
        let defaultName = `Зупинка ${this.builderStops.length + 1}`;
        let finalName = defaultName;
        document.body.style.cursor = "wait";
        try {
          const response = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${e.latlng.lat}&lon=${e.latlng.lng}&accept-language=uk`,
          );
          const data = await response.json();
          if (data && data.name) finalName = data.name;
          else if (data && data.address)
            finalName =
              data.address.city ||
              data.address.town ||
              data.address.village ||
              data.address.road ||
              defaultName;
        } catch (error) {
        } finally {
          document.body.style.cursor = "default";
        }
        this.addBuilderStop(e.latlng, finalName);
      }
    });
  },

  clearMap() {
    if (this.routingControl) {
      this.map.removeControl(this.routingControl);
      this.routingControl = null;
    }
    this.globalMarkers.forEach((m) => this.map.removeLayer(m));
    this.globalMarkers = [];
  },

  showAllRouteMarkers(routes) {
    this.clearMap();
    routes.forEach((route) => {
      if (route.stops && route.stops.length > 0) {
        const start = route.stops[0];
        this.globalMarkers.push(
          L.marker([start.coords.lat, start.coords.lng])
            .addTo(this.map)
            .bindPopup(
              `<b>${route.title}</b><br>Клікніть зліва, щоб подивитись деталі!`,
            ),
        );
      }
    });
  },

  drawActiveRoute(activeStops) {
    this.clearMap();
    this.calculatedDistance = "";
    this.calculatedDuration = "";
    if (activeStops.length === 0) return;
    if (typeof L.Routing === "undefined") return;

    const waypoints = activeStops.map((stop) =>
      L.latLng(stop.coords.lat, stop.coords.lng),
    );

    try {
      this.routingControl = L.Routing.control({
        waypoints: waypoints,
        routeWhileDragging: false,
        addWaypoints: false,
        show: false,
        router: L.Routing.osrmv1({
          serviceUrl: "https://router.project-osrm.org/route/v1",
          profile: "driving",
        }),
        lineOptions: {
          styles: [{ color: "#3498db", opacity: 0.8, weight: 6 }],
        },
        createMarker: (i, waypoint, n) => {
          const stop = activeStops[i];
          const originalIndex = stop.idx !== undefined ? stop.idx + 1 : i + 1;
          const icon = L.divIcon({
            className: "custom-div-icon",
            html: `<div style="background-color:#3498db;color:white;border-radius:50%;width:24px;height:24px;text-align:center;line-height:24px;border:2px solid white;font-weight:bold;">${originalIndex}</div>`,
            iconSize: [30, 30],
            iconAnchor: [15, 15],
          });

          let popupHtml = `<div style="text-align:center; min-width: 150px;"><b>${originalIndex}. ${stop.name}</b><br>`;
          if (stop.images && stop.images.length > 0) {
            popupHtml += `<div style="display:flex; gap:5px; overflow-x:auto; margin:8px 0; padding-bottom:5px;">`;
            stop.images.forEach((img) => {
              popupHtml += `<img src="${img}" style="height:90px; width:120px; object-fit:cover; border-radius:5px; border:1px solid #ddd; flex-shrink:0;">`;
            });
            popupHtml += `</div>`;
          } else if (stop.image) {
            popupHtml += `<img src="${stop.image}" style="width:100%; max-height:120px; object-fit:cover; margin:8px 0; border-radius:5px; border:1px solid #ddd;">`;
          }
          if (stop.description && stop.description !== "Власна зупинка")
            popupHtml += `<p style="font-size:0.85rem; margin:0; color:#555;">${stop.description}</p>`;
          popupHtml += `</div>`;

          return L.marker(waypoint.latLng, { icon: icon }).bindPopup(popupHtml);
        },
      }).addTo(this.map);

      this.routingControl.on("routesfound", (e) => {
        const summary = e.routes[0].summary;
        this.calculatedDistance = `${(summary.totalDistance / 1000).toFixed(1)} км`;
        const totalMinutes = Math.round(summary.totalTime / 60);
        this.calculatedDuration =
          totalMinutes >= 60
            ? `${Math.floor(totalMinutes / 60)} год ${totalMinutes % 60} хв`
            : `${totalMinutes} хв`;

        if (this.isBuildingMode && window.updateRoutingSummaryUI)
          window.updateRoutingSummaryUI(
            this.calculatedDistance,
            this.calculatedDuration,
          );
      });
      this.routingControl.on("routingerror", (e) => {
        this.globalMarkers.push(
          L.polyline(waypoints, {
            color: "red",
            dashArray: "10, 10",
            weight: 3,
          }).addTo(this.map),
        );
      });
    } catch (err) {
      console.error("Routing crash:", err);
    }
  },

  resetView() {
    this.map.setView([49.0, 31.0], 6);
  },

  enableBuilderMode() {
    this.isBuildingMode = true;
    this.builderStops = [];
    this.clearMap();
  },
  disableBuilderMode() {
    this.isBuildingMode = false;
    this.builderStops = [];
    this.clearMap();
  },

  addBuilderStop(latlng, name) {
    this.builderStops.push({
      name: name,
      description: "",
      coords: { lat: latlng.lat, lng: latlng.lng },
      isRemoved: false,
      idx: this.builderStops.length,
    });
    this.drawBuilderRoute();
    if (window.updateBuilderUI) window.updateBuilderUI(this.builderStops);
  },

  removeBuilderStop(index) {
    this.builderStops.splice(index, 1);
    this.builderStops.forEach((stop, i) => {
      stop.idx = i;
      if (stop.name.startsWith("Зупинка")) stop.name = `Зупинка ${i + 1}`;
    });
    this.drawBuilderRoute();
    if (window.updateBuilderUI) window.updateBuilderUI(this.builderStops);
  },

  drawBuilderRoute() {
    this.clearMap();
    if (this.builderStops.length === 0) {
      if (window.updateRoutingSummaryUI) window.updateRoutingSummaryUI("", "");
      return;
    }
    if (this.builderStops.length === 1) {
      const stop = this.builderStops[0];
      const icon = L.divIcon({
        className: "custom-div-icon",
        html: `<div style="background-color:#27ae60;color:white;border-radius:50%;width:24px;height:24px;text-align:center;line-height:24px;border:2px solid white;font-weight:bold;">1</div>`,
        iconSize: [30, 30],
        iconAnchor: [15, 15],
      });

      let popupHtml = `<div style="text-align:center; min-width: 150px;"><b>${stop.name}</b><br><span style="font-size:0.8rem;color:#777;">Початкова точка</span><br>`;
      if (stop.image)
        popupHtml += `<img src="${stop.image}" style="width:100%; max-height:120px; object-fit:cover; margin:8px 0; border-radius:5px;">`;
      if (stop.description)
        popupHtml += `<p style="font-size:0.85rem; margin:0; color:#555;">${stop.description}</p>`;
      popupHtml += `</div>`;

      this.globalMarkers.push(
        L.marker([stop.coords.lat, stop.coords.lng], { icon: icon })
          .addTo(this.map)
          .bindPopup(popupHtml),
      );
      if (window.updateRoutingSummaryUI)
        window.updateRoutingSummaryUI("0 км", "0 хв");
      return;
    }
    this.drawActiveRoute(this.builderStops);
  },
};
