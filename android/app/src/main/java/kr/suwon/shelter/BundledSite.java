package kr.suwon.shelter;

import android.content.res.AssetManager;
import android.net.Uri;
import android.webkit.MimeTypeMap;
import android.webkit.WebResourceResponse;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.Collections;
import java.util.Locale;

/** Resolves this HTTPS origin from the APK, including a local 404 for missing assets. */
final class BundledSite {
    static final String HOST = "appassets.androidplatform.net";
    static final String ORIGIN = "https://" + HOST;
    private final AssetManager assets;
    private final PackedTiles tiles;

    BundledSite(AssetManager assets) {
        this.assets = assets;
        this.tiles = new PackedTiles(assets);
    }

    static boolean isLocal(Uri uri) {
        return "https".equals(uri.getScheme()) && HOST.equals(uri.getHost())
            && uri.getUserInfo() == null && (uri.getPort() == -1 || uri.getPort() == 443);
    }

    WebResourceResponse open(Uri uri) {
        String path = uri.getPath();
        if (path == null || path.equals("/")) path = "/index.html";
        if (!path.startsWith("/") || path.indexOf('\\') >= 0 || path.indexOf('\0') >= 0) return missing();
        for (String part : path.substring(1).split("/")) {
            if (part.equals(".") || part.equals("..") || part.isEmpty()) return missing();
        }
        try {
            if (path.startsWith("/tiles/")) return tiles.open(path);
            InputStream input = assets.open(path.substring(1), AssetManager.ACCESS_STREAMING);
            String mime = mimeType(path);
            boolean text = mime.startsWith("text/") || mime.endsWith("json") || mime.endsWith("xml");
            return new WebResourceResponse(mime, text ? "utf-8" : null, input);
        } catch (IOException notBundled) {
            return missing();
        }
    }

    static WebResourceResponse missing() {
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found",
            Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
    }

    private static String mimeType(String path) {
        String ext = path.substring(path.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT);
        switch (ext) {
            case "js": case "mjs": return "text/javascript";
            case "css": return "text/css";
            case "html": return "text/html";
            case "geojson": return "application/geo+json";
            case "json": return "application/json";
            case "woff2": return "font/woff2";
            case "webp": return "image/webp";
            case "svg": return "image/svg+xml";
            default:
                String mime = MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext);
                return mime == null ? "application/octet-stream" : mime;
        }
    }
}
