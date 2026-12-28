package eg.mawzafin.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import androidx.core.app.NotificationCompat;

import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;

/** Receives the app's pushes and turns each one into a phone notification that opens the right screen. */
public class PushService extends FirebaseMessagingService {
    static final String CHANNEL = "mawzafin";
    static final String PREFS = "mawzafin.push";
    static final String TOKEN_KEY = "token";

    @Override
    public void onCreate() {
        super.onCreate();
        FirebaseBoot.ensure(this);
    }

    @Override
    public void onNewToken(String token) {
        try {
            save(this, token);
        } catch (Throwable ignored) { }
    }

    static void save(Context context, String token) {
        if (token == null) return;
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(TOKEN_KEY, token).apply();
    }

    /** The last thing that went wrong while asking Firebase for a token. */
    static void saveError(Context context, String error) {
        try {
            String text = error == null ? "" : error;
            if (text.length() > 200) text = text.substring(0, 200);
            context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString("error", text).apply();
        } catch (Throwable ignored) { }
    }

    static String readError(Context context) {
        try {
            String error = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("error", "");
            return error == null ? "" : error;
        } catch (Throwable ignored) {
            return "";
        }
    }

    static String read(Context context) {
        String token = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(TOKEN_KEY, "");
        return token == null ? "" : token;
    }

    @Override
    public void onMessageReceived(RemoteMessage message) {
        try {
            handle(message);
        } catch (Throwable ignored) {
            // a malformed push must never crash the app
        }
    }

    private void handle(RemoteMessage message) {
        String title = "";
        String body = "";
        if (message.getNotification() != null) {
            title = message.getNotification().getTitle() == null ? "" : message.getNotification().getTitle();
            body = message.getNotification().getBody() == null ? "" : message.getNotification().getBody();
        }
        String dataTitle = message.getData().get("title");
        String dataBody = message.getData().get("body");
        if (dataTitle != null && dataTitle.length() > 0) title = dataTitle;
        if (dataBody != null && dataBody.length() > 0) body = dataBody;
        if (title.length() == 0) title = "منطقتنا";
        String route = message.getData().get("route");
        show(title, body, route == null ? "" : route);
    }

    private void show(String title, String body, String route) {
        NotificationManager manager = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager == null) return;
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel channel = new NotificationChannel(CHANNEL, "إشعارات منطقتنا", NotificationManager.IMPORTANCE_DEFAULT);
            channel.setDescription("طلبات المشاوير والرسائل والتقييمات");
            manager.createNotificationChannel(channel);
        }
        Intent open = new Intent(this, MainActivity.class);
        open.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        if (route.length() > 0) open.putExtra("route", route);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
        PendingIntent pending = PendingIntent.getActivity(this, route.hashCode(), open, flags);
        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CHANNEL)
                .setSmallIcon(R.mipmap.ic_launcher)
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
                .setAutoCancel(true)
                .setContentIntent(pending);
        try {
            manager.notify((int) (System.currentTimeMillis() % 100000), builder.build());
        } catch (SecurityException denied) {
            // notifications refused on this phone: the in-app bell still works
        }
    }
}
