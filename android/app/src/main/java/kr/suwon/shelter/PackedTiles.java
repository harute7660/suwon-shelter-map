package kr.suwon.shelter;

import android.content.res.AssetFileDescriptor;
import android.content.res.AssetManager;
import android.webkit.WebResourceResponse;
import java.io.ByteArrayInputStream;
import java.io.DataInputStream;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.util.Arrays;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.zip.GZIPInputStream;

/** Looks up XYZ tiles inside uncompressed APK assets without extracting the national map. */
final class PackedTiles {
    private static final String BASE = "data/basemap/";
    private static final String MIME = "application/vnd.mapbox-vector-tile";
    private static final Pattern PATH = Pattern.compile("/tiles/(\\d{1,2})/(\\d{1,5})/(\\d{1,5})\\.pbf");
    private static final byte[] MAGIC = {'S','M','T','I','L','E','1',0};
    private static final int HEADER = 12;
    private static final int RECORD = 12;
    private final AssetManager assets;
    private ByteBuffer index;

    PackedTiles(AssetManager assets) { this.assets = assets; }

    private synchronized ByteBuffer index() throws IOException {
        if (index != null) return index;
        try (AssetFileDescriptor idx = assets.openFd(BASE + "tiles.idx");
             AssetFileDescriptor pack = assets.openFd(BASE + "tiles.pack");
             DataInputStream reader = new DataInputStream(idx.createInputStream())) {
            long length = idx.getLength();
            if (length < HEADER + 2 * RECORD || length > 32 * 1024 * 1024) throw new IOException("Invalid index size");
            byte[] bytes = new byte[(int) length];
            reader.readFully(bytes);
            ByteBuffer table = ByteBuffer.wrap(bytes).order(ByteOrder.LITTLE_ENDIAN);
            int count = table.getInt(8);
            if (!Arrays.equals(MAGIC, Arrays.copyOf(bytes, 8)) || count < 1
                || HEADER + (count + 1L) * RECORD != length || table.getInt(bytes.length - RECORD) != -1
                || table.getLong(bytes.length - 8) != pack.getLength()) throw new IOException("Invalid tile index");
            index = table;
            return index;
        }
    }

    WebResourceResponse open(String path) throws IOException {
        Matcher match = PATH.matcher(path);
        if (!match.matches()) return BundledSite.missing();
        int z = Integer.parseInt(match.group(1)), x = Integer.parseInt(match.group(2)), y = Integer.parseInt(match.group(3));
        if (z > 14 || x >= (1 << z) || y >= (1 << z)) return BundledSite.missing();
        int key = ((1 << (2*z)) - 1) / 3 + (x << z) + y;
        ByteBuffer table = index();
        int low = 0, high = table.getInt(8) - 1;
        while (low <= high) {
            int mid = (low + high) >>> 1;
            int pos = HEADER + mid * RECORD;
            int current = table.getInt(pos);
            if (current < key) low = mid + 1;
            else if (current > key) high = mid - 1;
            else {
                long start = table.getLong(pos + 4);
                long size = table.getLong(pos + RECORD + 4) - start;
                if (size <= 0 || size > 16 * 1024 * 1024) throw new IOException("Invalid tile size");
                byte[] bytes = new byte[(int) size];
                try (AssetFileDescriptor pack = assets.openFd(BASE + "tiles.pack");
                     FileInputStream input = new FileInputStream(pack.getFileDescriptor())) {
                    // Positional reads do not change the shared APK file offset.
                    ByteBuffer buffer = ByteBuffer.wrap(bytes);
                    long offset = pack.getStartOffset() + start;
                    while (buffer.hasRemaining()) {
                        int n = input.getChannel().read(buffer, offset + buffer.position());
                        if (n <= 0) throw new IOException("Truncated vector tile");
                    }
                }
                InputStream decoded = new GZIPInputStream(new ByteArrayInputStream(bytes));
                return new WebResourceResponse(MIME, null, decoded);
            }
        }
        return new WebResourceResponse(MIME, null, new ByteArrayInputStream(new byte[0]));
    }
}
