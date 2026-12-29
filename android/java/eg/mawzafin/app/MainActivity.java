package eg.mawzafin.app;

import android.Manifest;
import android.app.Activity;
import android.app.DownloadManager;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.GeolocationPermissions;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;

public class MainActivity extends Activity {
    private static final int LOCATION_REQUEST = 42;
    private static final int FILE_REQUEST = 43;
    private static final int NOTIFY_REQUEST = 44;
    private static final String SITE_URL = "https://mrasfour2027-hue.github.io/mawzafin/";
    /** نفس الصفحة اللي بنحمّلها، عشان نقارن اسم البيلد اللي عليها باللي شغال. */
    private static final String SITE_INDEX_URL = SITE_URL + "index.html";

    private WebView web;
    private GeolocationPermissions.Callback pendingLocationCallback;
    private ValueCallback<Uri[]> pendingFileCallback;
    private String pendingLocationOrigin;
    private boolean reloadedForBuild = false;
    /** وقت آخر تحميل للصفحة، عشان فحص البيلد ميبقاش كل رجوع للمقدمة. */
    private long lastLoadAt = 0L;
    private final Handler main = new Handler(Looper.getMainLooper());

    /** What the page can ask the phone to do. */
    private class Bridge {
        @JavascriptInterface
        public boolean open(String url) {
            return launchExternally(url);
        }

        @JavascriptInterface
        public String version() {
            return installedVersionName();
        }

        @JavascriptInterface
        public void toast(String message) {
            Toast.makeText(MainActivity.this, message, Toast.LENGTH_SHORT).show();
        }

        /**
         * The device's push token. Firebase only hands one up after it is asked, so this
         * asks for it and waits a moment instead of returning an empty string for ever.
         */
        @JavascriptInterface
        public String pushToken() {
            try {
                FirebaseBoot.ensure(MainActivity.this);
                String saved = PushService.read(MainActivity.this);
                if (saved != null && saved.length() > 20) return saved;
                final java.util.concurrent.CountDownLatch latch = new java.util.concurrent.CountDownLatch(1);
                try {
                    com.google.firebase.messaging.FirebaseMessaging.getInstance().getToken()
                        .addOnCompleteListener(new com.google.android.gms.tasks.OnCompleteListener<String>() {
                            @Override
                            public void onComplete(com.google.android.gms.tasks.Task<String> task) {
                                try {
                                    if (task.isSuccessful() && task.getResult() != null) {
                                        PushService.save(MainActivity.this, task.getResult());
                                    } else if (!task.isSuccessful()) {
                                        Throwable cause = task.getException();
                                        PushService.saveError(MainActivity.this, "task:" + (cause == null ? "unknown" : (cause.getClass().getSimpleName() + ":" + cause.getMessage())));
                                    }
                                } catch (Throwable ignored) { }
                                latch.countDown();
                            }
                        });
                    if (!latch.await(8, java.util.concurrent.TimeUnit.SECONDS)) {
                        PushService.saveError(MainActivity.this, "timeout");
                    }
                } catch (Throwable noFirebase) {
                    PushService.saveError(MainActivity.this, "messaging:" + noFirebase.getClass().getSimpleName() + ":" + noFirebase.getMessage());
                }
                String token = PushService.read(MainActivity.this);
                if (token == null || token.length() <= 20) {
                    String why = PushService.readError(MainActivity.this);
                    if (why.length() == 0) PushService.saveError(MainActivity.this, "empty_token");
                }
                return token == null ? "" : token;
            } catch (Throwable ignored) {
                return "";
            }
        }

        /** Why the last token attempt failed, or an empty string. */
        @JavascriptInterface
        public String pushError() {
            try {
                return PushService.readError(MainActivity.this);
            } catch (Throwable ignored) {
                return "";
            }
        }

        /** Whether this phone will show a notification right now. */
        @JavascriptInterface
        public boolean notificationsAllowed() {
            try {
                return canNotify();
            } catch (Throwable ignored) {
                return false;
            }
        }

        /**
         * Asked only when the person opens the notifications screen and taps the button.
         * Never at launch: a permission dialog on first open is how apps get closed.
         */
        @JavascriptInterface
        public boolean askNotifications() {
            if (canNotify()) return true;
            if (Build.VERSION.SDK_INT < 33) return canNotify();
            try {
                runOnUiThread(new Runnable() {
                    @Override
                    public void run() {
                        try {
                            requestPermissions(new String[] { "android.permission.POST_NOTIFICATIONS" }, NOTIFY_REQUEST);
                        } catch (Throwable ignored) { }
                    }
                });
            } catch (Throwable ignored) { }
            return false;
        }

        /** Android's own settings page, for someone who refused and changed their mind. */
        @JavascriptInterface
        public void openNotificationSettings() {
            try {
                Intent intent = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS);
                intent.putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName());
                startActivity(intent);
            } catch (Exception problem) {
                Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
                intent.setData(Uri.parse("package:" + getPackageName()));
                try { startActivity(intent); } catch (Exception again) { }
            }
        }
    }

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        try {
            buildUi(state);
        } catch (Throwable problem) {
            openPlainFallback();
        }
    }

    /**
     * Last resort if anything in the normal start-up path throws: the plain 1.18 page.
     * The app must always open something.
     */
    private void openPlainFallback() {
        try {
            LinearLayout fallback = new LinearLayout(this);
            fallback.setOrientation(LinearLayout.VERTICAL);
            WebView view = new WebView(this);
            WebSettings plain = view.getSettings();
            plain.setJavaScriptEnabled(true);
            plain.setDomStorageEnabled(true);
            web = view;
            fallback.addView(view, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
            setContentView(fallback);
            view.loadUrl("https://mrasfour2027-hue.github.io/mawzafin/index.html");
        } catch (Throwable ignored) {
            try { setContentView(new TextView(this)); } catch (Throwable nothing) { }
        }
    }

    private void buildUi(Bundle state) {
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setBackgroundColor(Color.parseColor("#f6f7f9"));


        web = new WebView(this);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setUseWideViewPort(true);
        settings.setLoadWithOverviewMode(true);
        settings.setSupportZoom(false);
        settings.setGeolocationEnabled(true);
        settings.setSupportMultipleWindows(false);

        web.addJavascriptInterface(new Bridge(), "MwNative");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return openExternally(request.getUrl().toString());
            }

            @Override
            @SuppressWarnings("deprecation")
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return openExternally(url);
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            /**
             * The app's photo pickers are plain <input type=file> controls, and a WebView
             * does nothing with those unless the host app answers this. No storage
             * permission is needed: the system picker hands back a content:// Uri we may read.
             */
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (pendingFileCallback != null) {
                    pendingFileCallback.onReceiveValue(null);
                }
                pendingFileCallback = callback;
                try {
                    Intent intent = params.createIntent();
                    intent.addCategory(Intent.CATEGORY_OPENABLE);
                    startActivityForResult(intent, FILE_REQUEST);
                    return true;
                } catch (ActivityNotFoundException missing) {
                    // A phone with no system picker still gets a plain chooser.
                } catch (Exception error) {
                    // fall through to the plain chooser
                }
                try {
                    Intent fallback = new Intent(Intent.ACTION_GET_CONTENT);
                    fallback.addCategory(Intent.CATEGORY_OPENABLE);
                    fallback.setType("image/*");
                    fallback.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                    startActivityForResult(Intent.createChooser(fallback, "اختار صورة"), FILE_REQUEST);
                    return true;
                } catch (Exception error) {
                    pendingFileCallback = null;
                    Toast.makeText(MainActivity.this, "مفيش تطبيق صور على الموبايل يفتح الصور", Toast.LENGTH_LONG).show();
                    return false;
                }
            }

            @Override
            public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback callback) {
                if (hasLocationPermission()) {
                    callback.invoke(origin, true, false);
                    return;
                }
                pendingLocationCallback = callback;
                pendingLocationOrigin = origin;
                requestPermissions(new String[]{
                        Manifest.permission.ACCESS_FINE_LOCATION,
                        Manifest.permission.ACCESS_COARSE_LOCATION
                }, LOCATION_REQUEST);
            }
        });
        web.setBackgroundColor(Color.parseColor("#f6f7f9"));

        root.addView(web, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(root);
        clearCacheIfShellChanged();
        lastLoadAt = System.currentTimeMillis();
        web.loadUrl(appUrl(getIntent()));

    }

    /** The build stamp of the site last seen; part of the URL so a cached page can never win. */
    private String buildStamp() {
        return getSharedPreferences("mawzafin.shell", MODE_PRIVATE).getString("build", "");
    }

    private void rememberBuild(String stamp) {
        if (stamp == null || stamp.length() == 0) return;
        getSharedPreferences("mawzafin.shell", MODE_PRIVATE).edit().putString("build", stamp).apply();
    }

    /** A tapped notification carries the screen it is about; the app reads it once. */
    private String appUrl(Intent intent) {
        String base = "https://mrasfour2027-hue.github.io/mawzafin/index.html";
        StringBuilder url = new StringBuilder(base);
        String stamp = buildStamp();
        if (stamp.length() > 0) url.append("?b=").append(Uri.encode(stamp));
        String route = intent == null ? null : intent.getStringExtra("route");
        if (route != null && route.length() > 0) {
            url.append(stamp.length() > 0 ? "&" : "?").append("go=").append(Uri.encode(route));
        }
        return url.toString();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        try {
            String route = intent == null ? null : intent.getStringExtra("route");
            if (route != null && route.length() > 0 && web != null) {
                web.loadUrl(appUrl(intent));
            }
        } catch (Throwable ignored) {
            // a notification that cannot open its screen still leaves the app usable
        }
    }

    private boolean canNotify() {
        if (Build.VERSION.SDK_INT >= 33) {
            return checkSelfPermission("android.permission.POST_NOTIFICATIONS") == PackageManager.PERMISSION_GRANTED;
        }
        return allowedBySettings();
    }

    @SuppressWarnings("deprecation")
    private boolean allowedBySettings() {
        try {
            return androidx.core.app.NotificationManagerCompat.from(this).areNotificationsEnabled();
        } catch (Throwable ignored) {
            return false;
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        // التطبيق ممكن يفضل مفتوح في الخلفية ساعات أو أيام، والصفحة اللي فتحها ساعتها
        // بتفضل هي هي لأن الـWebView مبيسألش السيرفر لوحده. كل رجوع للمقدمة بنقارن
        // اسم البيلد اللي شغال جوه الصفحة باللي على الموقع، وبنعمل reload بس لو اتغير.
        refreshIfBuildChanged();
    }

    /** بيقارن بيلد الصفحة الحالية ببيلد الموقع، ويعمل reload لو الموقع عليه أحدث. */
    private void refreshIfBuildChanged() {
        if (web == null) return;
        if (System.currentTimeMillis() - lastLoadAt < 45000L) return;
        try {
            web.evaluateJavascript(
                "(function(){var s=document.querySelector('script[type=\"module\"][src]');return s&&s.src?s.src.split('/').pop():'';})()",
                new ValueCallback<String>() {
                    @Override
                    public void onReceiveValue(String value) {
                        final String running = stripQuotes(value);
                        if (running.length() == 0) return;
                        new Thread(new Runnable() {
                            @Override
                            public void run() {
                                final String live = fetchLiveBuild();
                                if (live.length() == 0 || live.equals(running)) return;
                                main.post(new Runnable() {
                                    @Override
                                    public void run() {
                                        try {
                                            web.clearCache(true);
                                            lastLoadAt = System.currentTimeMillis();
                                            web.reload();
                                        } catch (Throwable ignored) { }
                                    }
                                });
                            }
                        }).start();
                    }
                });
        } catch (Throwable ignored) { }
    }

    private static String stripQuotes(String value) {
        if (value == null) return "";
        String text = value.trim();
        if (text.length() >= 2 && text.charAt(0) == '"' && text.charAt(text.length() - 1) == '"') {
            text = text.substring(1, text.length() - 1);
        }
        if (text.equals("null")) return "";
        return text;
    }

    /** بيقرا index.html من الموقع ويطلّع منه اسم بيلد الجافاسكريبت اللي عليه. */
    private String fetchLiveBuild() {
        HttpURLConnection connection = null;
        try {
            URL url = new URL(SITE_INDEX_URL);
            connection = (HttpURLConnection) url.openConnection();
            connection.setConnectTimeout(8000);
            connection.setReadTimeout(8000);
            connection.setUseCaches(false);
            connection.setRequestProperty("Cache-Control", "no-cache");
            connection.setRequestProperty("Pragma", "no-cache");
            InputStream input = new BufferedInputStream(connection.getInputStream());
            StringBuilder page = new StringBuilder();
            byte[] buffer = new byte[4096];
            int read;
            while ((read = input.read(buffer)) > 0 && page.length() < 200000) {
                page.append(new String(buffer, 0, read, "UTF-8"));
            }
            input.close();
            java.util.regex.Matcher matcher = java.util.regex.Pattern
                .compile("assets/(index-[A-Za-z0-9_-]+\\.js)")
                .matcher(page.toString());
            return matcher.find() ? matcher.group(1) : "";
        } catch (Throwable ignored) {
            return "";
        } finally {
            if (connection != null) connection.disconnect();
        }
    }

    /** لو نسخة الأبلكيشن اتغيرت، كاش الـWebView القديم بيتشال مرة واحدة قبل أول تحميل. */
    private void clearCacheIfShellChanged() {
        try {
            String version = installedVersionName();
            String saved = getSharedPreferences("mawzafin.shell", MODE_PRIVATE).getString("version", "");
            if (version.length() > 0 && !version.equals(saved)) {
                web.clearCache(true);
                getSharedPreferences("mawzafin.shell", MODE_PRIVATE).edit().putString("version", version).apply();
            }
        } catch (Throwable ignored) { }
    }

    // ---------- the update bar ----------



    // ---------- checking ----------



    private String installedVersionName() {
        try {
            return getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
        } catch (Exception error) {
            return "";
        }
    }

    // ---------- updates go through the browser, never through an installer here ----------

    /**
     * Play Protect refuses an app that asks to install other apps, so this app does not
     * install anything. The bar only says a newer version exists and takes him to the
     * site, where he taps the install button himself and Android shows its own prompt.
     */
    // ---------- downloading the update inside the app ----------




    /**
     * The file is verified; the person taps it in the phone's own Downloads screen.
     * The app never starts an installer itself: that needs the install-packages
     * permission, which is exactly what gets a sideloaded app flagged.
     */



    // ---------- the rest ----------

    private boolean hasLocationPermission() {
        if (Build.VERSION.SDK_INT < 23) return true;
        return checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
                || checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode != FILE_REQUEST) return;
        Uri[] picked = null;
        if (resultCode == RESULT_OK && data != null) {
            if (data.getClipData() != null) {
                int count = data.getClipData().getItemCount();
                picked = new Uri[count];
                for (int index = 0; index < count; index++) {
                    picked[index] = data.getClipData().getItemAt(index).getUri();
                }
            } else if (data.getData() != null) {
                picked = new Uri[]{ data.getData() };
            }
        }
        if (pendingFileCallback != null) {
            pendingFileCallback.onReceiveValue(picked);
            pendingFileCallback = null;
        }
        if (resultCode != RESULT_OK) {
            Toast.makeText(this, "مفيش صورة اتاختارت", Toast.LENGTH_SHORT).show();
        }
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(requestCode, permissions, results);
        if (requestCode == NOTIFY_REQUEST) {
            try {
                if (web != null) web.reload();
            } catch (Throwable ignored) { }
            return;
        }
        if (requestCode != LOCATION_REQUEST) return;
        boolean granted = results.length > 0;
        for (int result : results) {
            if (result != PackageManager.PERMISSION_GRANTED) granted = false;
        }
        if (pendingLocationCallback != null) {
            pendingLocationCallback.invoke(pendingLocationOrigin, granted, false);
            pendingLocationCallback = null;
            pendingLocationOrigin = null;
        }
        if (!granted) {
            Toast.makeText(this, "من غير إذن الموقع، مشاركة المكان مش هتشتغل", Toast.LENGTH_LONG).show();
        }
    }

    /**
     * Schemes this app hands to the phone. The list is closed on purpose: any string in a
     * link inside the app reaches openExternally, so an unknown scheme is refused rather
     * than fired. intent:// is deliberately absent: it carries a component and extras, so
     * firing it lets a page inside the app start any activity on the phone with any
     * payload. Same for file:, content:, data: and javascript:.
     */
    private static final String[] ALLOWED_SCHEMES = {
            "tel:", "mailto:", "sms:", "whatsapp:", "tg:", "geo:", "market:"
    };

    private boolean allowedScheme(String url) {
        String lower = url.trim().toLowerCase(java.util.Locale.ROOT);
        for (String scheme : ALLOWED_SCHEMES) {
            if (lower.startsWith(scheme)) return true;
        }
        return false;
    }

    private boolean openExternally(String url) {
        if (url == null) return false;
        String trimmed = url.trim();
        if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
            Uri parsed = Uri.parse(trimmed);
            String host = parsed.getHost() == null ? "" : parsed.getHost();
            // The app's own pages stay inside the app; every other domain goes to the phone,
            // so WhatsApp, a map, a shop's site or a payment page opens in its own app.
            if (host.equals("mrasfour2027-hue.github.io")) return false;
            if (launchExternally(trimmed)) return true;
            Toast.makeText(this, "مفيش تطبيق على الموبايل يفتح اللينك ده", Toast.LENGTH_LONG).show();
            return true;
        }
        if (!allowedScheme(trimmed)) {
            // Refused, not fired: an unknown or intent-style scheme inside a page is not
            // something the app will hand to the system.
            Toast.makeText(this, "اللينك ده مش مسموح", Toast.LENGTH_SHORT).show();
            return true;
        }
        return launchExternally(trimmed);
    }

    /**
     * Fire the link, then the app's own scheme, then give up. Never pre-resolves:
     * resolveActivity answers null on Android 11+ unless the package is visible,
     * which is a false negative, so the only honest test is to fire and catch.
     */
    private boolean launchExternally(String url) {
        if (url == null) return false;
        if (fire(url, true)) return true;
        // A phone whose browser is hidden from us still answers a plain VIEW without the
        // browsable category, so the same https link gets a second, narrower try.
        if (fire(url, false)) return true;
        String scheme = schemeFor(url);
        if (scheme != null && fire(scheme, false)) return true;
        return false;
    }

    /** Returns false only when no app on the phone can take this link. */
    private boolean fire(String url, boolean browsable) {
        Intent intent = new Intent(Intent.ACTION_VIEW);
        intent.setData(Uri.parse(url));
        if (browsable) intent.addCategory(Intent.CATEGORY_BROWSABLE);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            startActivity(intent);
            return true;
        } catch (ActivityNotFoundException missing) {
            return false;
        } catch (Exception error) {
            return false;
        }
    }

    /** whatsapp://send or tg://resolve for a chat link, so a blocked https still opens the app. */
    private String schemeFor(String url) {
        Uri parsed = Uri.parse(url);
        String host = parsed.getHost() == null ? "" : parsed.getHost();
        String text = parsed.getQueryParameter("text");
        if (host.endsWith("wa.me") || host.equals("api.whatsapp.com")) {
            // wa.me/<phone>: a real chat with that number. A group invite
            // (chat.whatsapp.com/<code>) and a username (wa.me/MrAhmed922) have no scheme
            // equivalent at all, so both are left to the https link alone.
            String phone = parsed.getLastPathSegment();
            // wa.me/<phone> only. A username (wa.me/MrAhmed922) has no whatsapp:// equivalent,
            // so it must not be turned into whatsapp://send?phone=MrAhmed922 — that is an
            // invalid number and WhatsApp would answer with its own error.
            boolean hasPhone = phone != null && phone.matches("^[+]?[0-9]{6,15}$");
            if (!hasPhone) return null;
            StringBuilder link = new StringBuilder("whatsapp://send");
            link.append("?phone=").append(Uri.encode(phone.replace("+", "")));
            if (text != null && !text.isEmpty()) link.append("&").append("text=").append(Uri.encode(text));
            return link.toString();
        }
        if (host.endsWith("t.me") || host.endsWith("telegram.me")) {
            String domain = parsed.getLastPathSegment();
            if (domain == null || domain.isEmpty()) return "tg://resolve";
            // t.me/+CODE is a group invite, not a username: tg://resolve would 404 on it.
            if (domain.startsWith("+")) {
                return "tg://join?invite=" + Uri.encode(domain.substring(1));
            }
            String link = "tg://resolve?domain=" + Uri.encode(domain);
            return text == null || text.isEmpty() ? link : link + "&text=" + Uri.encode(text);
        }
        return null;
    }

    @Override
    public boolean onKeyDown(int keyCode, KeyEvent event) {
        if (keyCode == KeyEvent.KEYCODE_BACK && web != null && web.canGoBack()) {
            web.goBack();
            return true;
        }
        return super.onKeyDown(keyCode, event);
    }
}
