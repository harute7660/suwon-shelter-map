package kr.suwon.shelter;

import android.Manifest;
import android.app.Activity;
import android.content.pm.PackageManager;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;

/** One foreground fix. GNSS works independently of a validated internet connection. */
final class DeviceLocation implements LocationListener {
    interface Result { void finish(int id, Location location, String error); }
    private static final long MAX_AGE_MS = 30_000L;
    private static final long WAIT_MS = 60_000L;
    private final Activity activity;
    private final LocationManager manager;
    private final Result result;
    private final Handler main = new Handler(Looper.getMainLooper());
    private Location best;
    private final Runnable timeout = () -> finish(isFresh(best) ? "" : "timeout");
    private int id;
    private boolean fine;

    DeviceLocation(Activity activity, Result result) {
        this.activity = activity;
        this.manager = activity.getSystemService(LocationManager.class);
        this.result = result;
    }

    void start(int requestId) {
        cancel();
        id = requestId;
        if (manager == null) { finish("disabled"); return; }
        fine = activity.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
        boolean subscribed = false;
        // Register GNSS explicitly: a device may have GPS and no network provider.
        for (String provider : new String[] { LocationManager.GPS_PROVIDER, LocationManager.NETWORK_PROVIDER, "fused" }) {
            if (!fine && LocationManager.GPS_PROVIDER.equals(provider)) continue;
            try {
                if (!manager.isProviderEnabled(provider)) continue;
                manager.requestLocationUpdates(provider, 1000L, 0f, this, Looper.getMainLooper());
                subscribed = true;
                remember(manager.getLastKnownLocation(provider));
            } catch (SecurityException | IllegalArgumentException unavailable) {
                // OEMs differ in which providers allow approximate permission.
            }
        }
        if (!subscribed) { finish(fine ? "disabled" : "approximate"); return; }
        if (best != null && (!fine || best.getAccuracy() <= 100f)) finish("");
        else main.postDelayed(timeout, WAIT_MS);
    }

    private static boolean isFresh(Location fix) {
        if (fix == null || !fix.hasAccuracy() || !Float.isFinite(fix.getAccuracy())
            || fix.getAccuracy() < 0f) return false;
        long age = (SystemClock.elapsedRealtimeNanos() - fix.getElapsedRealtimeNanos()) / 1_000_000L;
        return age >= 0 && age <= MAX_AGE_MS;
    }

    private void remember(Location fix) {
        if (isFresh(fix) && (!isFresh(best) || fix.getAccuracy() <= best.getAccuracy())) best = fix;
    }

    @Override public void onLocationChanged(Location location) {
        if (id == 0) return;
        remember(location);
        if (isFresh(best) && (!fine || best.getAccuracy() <= 100f)) finish("");
    }
    @Override public void onProviderDisabled(String provider) { /* Other subscribed providers may still deliver. */ }
    @Override public void onProviderEnabled(String provider) { }
    @Override public void onStatusChanged(String provider, int status, Bundle extras) { }

    private void finish(String error) {
        int finishedId = id;
        Location fix = best;
        cancel();
        if (finishedId != 0) result.finish(finishedId, fix, error);
    }
    void cancel() {
        main.removeCallbacks(timeout);
        if (manager != null && id != 0) {
            try { manager.removeUpdates(this); } catch (SecurityException revoked) { /* Permission changed while locating. */ }
        }
        id = 0;
        best = null;
    }
}
