import com.onthegomap.planetiler.FeatureCollector;
import com.onthegomap.planetiler.Planetiler;
import com.onthegomap.planetiler.Profile;
import com.onthegomap.planetiler.config.Arguments;
import com.onthegomap.planetiler.geo.GeometryException;
import com.onthegomap.planetiler.reader.SourceFeature;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Set;
import org.locationtech.jts.geom.Geometry;
import org.locationtech.jts.geom.TopologyException;
import org.locationtech.jts.geom.prep.PreparedGeometry;
import org.locationtech.jts.geom.prep.PreparedGeometryFactory;
import org.locationtech.jts.index.strtree.STRtree;

/** Local emergency reference basemap. Buildings and roads are OSM geometries, independent of live services. */
public class ShelterTiles implements Profile {
  private static final Set<String> ROAD = Set.of("motorway", "trunk", "primary", "secondary", "tertiary",
      "residential", "unclassified", "living_street", "service", "pedestrian", "footway", "steps",
      "cycleway", "path", "track", "bridleway", "road", "busway", "bus_guideway");
  private static final Set<String> AREAS = Set.of("residential", "commercial", "retail", "industrial", "railway",
      "forest", "wood", "grass", "grassland", "meadow", "park", "garden", "village_green", "recreation_ground",
      "school", "college", "university", "kindergarten", "hospital", "farmland", "orchard", "wetland", "beach");
  private static final Set<String> OMIT_BUILDINGS = Set.of("no", "construction", "ruins");
  private static final String[] AREA_KEYS = {"amenity", "landuse", "leisure", "natural"};
  private final Evidence evidence;

  private ShelterTiles(Evidence evidence) {
    this.evidence = evidence;
  }

  public static void main(String[] args) throws Exception {
    var options = Arguments.fromArgs(args);
    // Resolve evidence against complete buildings before they are split into zoom levels or tiles.
    var evidence = new Evidence();
    Path scratch = Files.createTempDirectory(Path.of("."), "role-index-");
    Path unusedArchive = scratch.resolve("empty.mbtiles");
    try {
      var indexOptions = Arguments.of("output", unusedArchive.toUri().toString(),
          "tmpdir", scratch.resolve("scratch").toString()).orElse(options);
      Planetiler.create(indexOptions).addOsmSource("osm", Path.of("south-korea.osm.pbf"))
          .setProfile(evidence).setOutput(unusedArchive).run();
      evidence.index.build();
    } finally {
      Files.deleteIfExists(unusedArchive);
      // The outer build script owns this temporary working directory, including Planetiler scratch files.
    }
    Planetiler.create(options)
        .addOsmSource("osm", Path.of("south-korea.osm.pbf"))
        .setProfile(new ShelterTiles(evidence))
        .setOutput(Path.of("shelter-south-korea-detail.mbtiles"))
        .run();
  }

  @Override public String name() { return "South Korea offline shelter basemap"; }
  @Override public String attribution() { return "© OpenStreetMap contributors · ODbL 1.0"; }

  private static String tag(SourceFeature f, String key) {
    return f.getString(key, "");
  }

  private static String label(SourceFeature f) {
    return f.getString("name:ko", f.getString("name"));
  }

  private static String use(SourceFeature f, String building) {
    if (f.hasTag("railway", "station") || f.hasTag("public_transport", "station")) return "transit";
    var byAmenity = switch (tag(f, "amenity")) {
      case "fire_station", "police", "townhall", "courthouse" -> "civic";
      case "bus_station", "ferry_terminal" -> "transit";
      case "school", "university", "college", "kindergarten" -> "education";
      default -> "";
    };
    if (!byAmenity.isEmpty()) return byAmenity;
    return switch (f.getString("building:use", building)) {
      case "residential", "apartments", "house", "detached", "semidetached_house", "terrace", "bungalow", "dormitory" -> "residential";
      case "civic", "government", "fire_station", "police", "townhall" -> "civic";
      case "train_station", "transportation", "station" -> "transit";
      case "commercial", "office", "retail", "supermarket", "hotel" -> "commercial";
      case "industrial", "factory", "warehouse", "manufacture" -> "industrial";
      case "school", "university", "college", "kindergarten" -> "education";
      default -> "unknown";
    };
  }

  private record Parcel(String role, PreparedGeometry geometry, double area) {}

  /** Spatial join, built once for all zoom levels. Uncertain footprints remain unclassified. */
  private static class Evidence implements Profile {
    final STRtree index = new STRtree();

    @Override public void processFeature(SourceFeature f, FeatureCollector out) {
      if (!f.canBePolygon() || f.hasTag("building") || f.hasTag("building:part")) return;
      String role = switch (tag(f, "amenity")) {
        case "school", "college", "university", "kindergarten" -> "education";
        case "bus_station" -> "transit";
        default -> switch (tag(f, "landuse")) {
          case "industrial" -> "industrial"; case "residential" -> "residential";
          case "commercial", "retail" -> "commercial"; case "railway" -> "transit";
          default -> "";
        };
      };
      if (role.isEmpty()) return;
      try {
        Geometry geometry = f.polygon();
        if (geometry.isEmpty() || !geometry.isValid()) return;
        var parcel = new Parcel(role, PreparedGeometryFactory.prepare(geometry), geometry.getArea());
        synchronized (index) { index.insert(geometry.getEnvelopeInternal(), parcel); }
      } catch (GeometryException invalid) { /* Incomplete multipolygon in the source extract. */ }
    }

    String containingUse(SourceFeature f) {
      try {
        Geometry footprint = f.polygon();
        var bounds = footprint.getEnvelopeInternal();
        Parcel best = null;
        boolean ambiguous = false;
        for (var item : index.query(bounds)) {
          Parcel p = (Parcel) item;
          if ((best != null && p.area() > best.area())
              || !p.geometry().getGeometry().getEnvelopeInternal().covers(bounds)
              || !p.geometry().covers(footprint)) continue;
          if (best != null && best.area() == p.area()) {
            ambiguous |= !best.role().equals(p.role());
          } else {
            best = p;
            ambiguous = false;
          }
        }
        if (best != null && !ambiguous) return best.role();
      } catch (GeometryException | TopologyException invalid) { /* Keep uncertain footprints neutral. */ }
      return "unknown";
    }
  }

  private static double number(String raw, boolean meters) {
    if (raw.isEmpty()) return Double.NaN;
    String text = raw.trim();
    double scale = 1;
    if (meters && text.endsWith("ft")) {
      scale = 0.3048;
      text = text.substring(0, text.length() - 2).trim();
    } else if (meters && text.endsWith("m")) {
      text = text.substring(0, text.length() - 1).trim();
    }
    try {
      double value = Double.parseDouble(text) * scale;
      return value >= 0 && value <= 1000 ? value : Double.NaN;
    } catch (NumberFormatException invalid) { return Double.NaN; }
  }

  private void building(SourceFeature f, FeatureCollector out, String b) {
    double height = number(tag(f, "height"), true);
    String heightSource = "tag";
    if (!(height > 0)) {
      double levels = number(tag(f, "building:levels"), false);
      height = levels > 0 && levels <= 200 ? levels * 3 : 5;
      heightSource = levels > 0 && levels <= 200 ? "levels" : "estimated";
    }
    double base = number(tag(f, "min_height"), true);
    if (Double.isNaN(base)) base = number(tag(f, "building:min_level"), false) * 3;
    // Invalid reversed heights cannot produce a meaningful above-ground extrusion.
    if (Double.isNaN(base) || base >= height) base = 0;
    String role = use(f, b);
    boolean inferred = role.equals("unknown");
    if (inferred) role = evidence.containingUse(f);
    out.polygon("building").setMinZoom(13).setMinPixelSizeAtMaxZoom(0).setPixelToleranceAtMaxZoom(0)
        .setAttr("role", role).setAttr("role_source", role.equals("unknown") ? "unknown" : inferred ? "landuse" : "tag")
        .setAttr("height", height).setAttr("min_height", base)
        .setAttr("height_source", heightSource).setAttr("name", label(f));
  }

  @Override public void processFeature(SourceFeature f, FeatureCollector out) {
    if (f.isPoint() && f.hasTag("place") && label(f) != null) {
      String place = tag(f, "place");
      int z = switch (place) {
        case "city" -> 5; case "town", "borough" -> 8; case "suburb", "village" -> 10;
        case "neighbourhood", "quarter", "hamlet", "locality" -> 12; default -> 16;
      };
      if (z < 16) out.point("place").setMinZoom(z).setAttr("class", place).setAttr("name", label(f));
    }
    if (f.canBeLine()) {
      String highway = tag(f, "highway");
      String kind = highway.endsWith("_link") ? highway.substring(0, highway.length() - 5) : highway;
      if (ROAD.contains(kind) && !f.hasTag("area", "yes")) {
        int z = switch (kind) {
          case "motorway", "trunk" -> 5; case "primary" -> 7; case "secondary" -> 9;
          case "tertiary" -> 10; case "residential", "unclassified", "living_street" -> 12; default -> 13;
        };
        out.line("road").setMinZoom(z).setMinPixelSizeAtMaxZoom(0)
            .setAttr("class", highway).setAttrWithMinzoom("name", label(f), 11);
      }
      if (f.hasTag("railway", "rail", "light_rail", "subway", "tram", "narrow_gauge", "monorail"))
        out.line("rail").setMinZoom(9).setAttr("class", tag(f, "railway")).setAttrWithMinzoom("name", label(f), 12);
      if (f.hasTag("waterway", "river", "canal", "stream"))
        out.line("waterway").setMinZoom(f.hasTag("waterway", "river") ? 8 : 12).setAttr("class", tag(f, "waterway"));
      if (f.hasTag("natural", "coastline")) out.line("coastline").setMinZoom(4);
    }
    if (!f.canBePolygon()) return;
    String b = f.getString("building:part", tag(f, "building"));
    if (!b.isEmpty() && !OMIT_BUILDINGS.contains(b) && !f.hasTag("location", "underground"))
      building(f, out, b.equals("yes") ? f.getString("building", b) : b);
    if (f.hasTag("natural", "water") || f.hasTag("waterway", "riverbank") || f.hasTag("landuse", "reservoir", "basin"))
      out.polygon("water").setMinZoom(5).setAttr("class", f.getString("water", "water"));
    for (String key : AREA_KEYS) {
      String area = tag(f, key);
      if (AREAS.contains(area)) {
        out.polygon("landuse").setMinZoom(8).setAttr("class", area);
        break;
      }
    }
  }
}
