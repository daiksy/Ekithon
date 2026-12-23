import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { CircleMarker, MapContainer, Marker, Polyline, TileLayer, Tooltip } from "react-leaflet";
import type { CourseProgress } from "../progress.ts";
import { pathUntil } from "../progress.ts";

const runnerIcon = L.divIcon({
  className: "runner-icon",
  html: "<span>🏃</span>",
  iconSize: [36, 36],
  iconAnchor: [18, 30],
});

export function CourseMap({ progress }: { progress: CourseProgress }) {
  const { course, arrivals, doneKm, position } = progress;
  const all = course.points.map((p) => [p.lat, p.lng] as [number, number]);
  const done = pathUntil(course, doneKm).map((p) => [p.lat, p.lng] as [number, number]);

  return (
    <MapContainer
      key={course.id}
      bounds={L.latLngBounds(all).pad(0.08)}
      className="course-map"
      scrollWheelZoom
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <Polyline positions={all} pathOptions={{ color: "#64748b", weight: 4, dashArray: "6 8", opacity: 0.8 }} />
      <Polyline positions={done} pathOptions={{ color: "#fc4c02", weight: 6, opacity: 0.95 }} />
      {arrivals.map(({ point, reachedAt }, i) => (
        <CircleMarker
          key={`${point.name}-${i}`}
          center={[point.lat, point.lng]}
          radius={reachedAt ? 7 : 5}
          pathOptions={{
            color: reachedAt ? "#fc4c02" : "#475569",
            fillColor: reachedAt ? "#fff7ed" : "#e2e8f0",
            fillOpacity: 1,
            weight: 3,
          }}
        >
          <Tooltip direction="top" offset={[0, -6]}>
            <strong>{point.name}</strong> ({point.km.toFixed(1)}km)
            <br />
            {reachedAt ? `到達: ${reachedAt.slice(0, 10)}` : "未到達"}
          </Tooltip>
        </CircleMarker>
      ))}
      {!progress.completed && <Marker position={[position.lat, position.lng]} icon={runnerIcon} />}
    </MapContainer>
  );
}
