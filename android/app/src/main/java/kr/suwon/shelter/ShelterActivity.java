package kr.suwon.shelter;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowInsets;
import android.webkit.GeolocationPermissions;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

public class ShelterActivity extends Activity {
    private static final int LOCATION_REQUEST = 1;
    private WebView web;
    private ConnectivityManager connectivity;
    private GeolocationPermissions.Callback locationPrompt;
    private String locationOrigin;

    private final ConnectivityManager.NetworkCallback networkEvents = new ConnectivityManager.NetworkCallback() {
        @Override public void onCapabilitiesChanged(Network n, NetworkCapabilities caps) { refreshNetwork(); }
        @Override public void onLost(Network n) { refreshNetwork(); }
    };

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        FrameLayout frame = new FrameLayout(this);
        if (Build.VERSION.SDK_INT >= 35) {
            frame.setOnApplyWindowInsetsListener((view, insets) -> {
                android.graphics.Insets safe = insets.getInsets(
                    WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                view.setPadding(safe.left, safe.top, safe.right, safe.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        web = new WebView(this);
        frame.addView(web);
        setContentView(frame);
        connectivity = getSystemService(ConnectivityManager.class);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setGeolocationEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setSupportMultipleWindows(false);
        BundledSite site = new BundledSite(getAssets());
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
                Uri uri = req.getUrl();
                if (BundledSite.isLocal(uri)) {
                    return "GET".equals(req.getMethod()) ? site.open(uri) : BundledSite.missing();
                }
                // Sources and shopping links go to another app. Remote scripts never run on the local origin.
                String scheme = uri.getScheme();
                if ("https".equals(scheme) || "http".equals(scheme)) return BundledSite.missing();
                return super.shouldInterceptRequest(view, req);
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                Uri uri = req.getUrl();
                if (BundledSite.isLocal(uri)) return false;
                if (req.isForMainFrame() && "https".equals(uri.getScheme()) && uri.getHost() != null
                    && uri.getUserInfo() == null) openExternal(uri);
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback cb) {
                if (!BundledSite.isLocal(Uri.parse(origin))) {
                    cb.invoke(origin, false, false);
                    return;
                }
                if (hasLocationPermission()) {
                    cb.invoke(origin, true, false);
                    return;
                }
                boolean alreadyRequesting = locationPrompt != null;
                finishLocationRequest(false);
                locationOrigin = origin;
                locationPrompt = cb;
                if (!alreadyRequesting) requestPermissions(new String[]{Manifest.permission.ACCESS_COARSE_LOCATION,
                    Manifest.permission.ACCESS_FINE_LOCATION}, LOCATION_REQUEST);
            }
            @Override public void onGeolocationPermissionsHidePrompt() { finishLocationRequest(false); }
        });
        web.setNetworkAvailable(isOnline());
        connectivity.registerDefaultNetworkCallback(networkEvents);
        if (state == null || web.restoreState(state) == null) web.loadUrl(BundledSite.ORIGIN + "/index.html");
    }

    private boolean isOnline() {
        NetworkCapabilities caps = connectivity.getNetworkCapabilities(connectivity.getActiveNetwork());
        return caps != null && caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED);
    }

    private void refreshNetwork() {
        runOnUiThread(() -> { if (web != null) web.setNetworkAvailable(isOnline()); });
    }

    private void openExternal(Uri uri) {
        if (!isOnline()) {
            Toast.makeText(this, R.string.offline_link, Toast.LENGTH_SHORT).show();
            return;
        }
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, uri).addCategory(Intent.CATEGORY_BROWSABLE));
        } catch (ActivityNotFoundException e) {
            Toast.makeText(this, R.string.no_browser, Toast.LENGTH_SHORT).show();
        }
    }

    private boolean hasLocationPermission() {
        return checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
            || checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    private void finishLocationRequest(boolean allow) {
        if (locationPrompt != null) {
            locationPrompt.invoke(locationOrigin, allow, false);
            locationPrompt = null;
            locationOrigin = null;
        }
    }

    @Override public void onRequestPermissionsResult(int code, String[] names, int[] results) {
        super.onRequestPermissionsResult(code, names, results);
        if (code == LOCATION_REQUEST) finishLocationRequest(hasLocationPermission());
    }

    @Override public void onBackPressed() {
        web.evaluateJavascript("!window.dispatchEvent(new Event('shelter:back',{cancelable:true}))", handled -> {
            if (web == null || "true".equals(handled)) return;
            if (web.canGoBack()) web.goBack(); else finish();
        });
    }

    @Override protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }
    @Override protected void onResume() { super.onResume(); web.onResume(); }
    @Override protected void onPause() { web.onPause(); super.onPause(); }
    @Override protected void onDestroy() {
        connectivity.unregisterNetworkCallback(networkEvents);
        finishLocationRequest(false);
        ((FrameLayout) web.getParent()).removeView(web);
        web.destroy();
        web = null;
        super.onDestroy();
    }
}
