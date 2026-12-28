package eg.mawzafin.app;

import android.content.Context;

import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;

/**
 * Firebase starts here, on demand, and never at process start.
 *
 * The manifest is written by hand, so the usual FirebaseInitProvider is not there to read
 * google-services.json at launch. The options are therefore built in code: that is the only
 * way the default app is guaranteed to exist before a token is asked for. A failure is
 * recorded, and the next call tries again instead of giving up for ever.
 */
final class FirebaseBoot {
    private static boolean ready;

    private FirebaseBoot() { }

    static synchronized void ensure(Context context) {
        if (ready) return;
        try {
            if (FirebaseApp.getApps(context).isEmpty()) {
                FirebaseOptions options = new FirebaseOptions.Builder()
                        .setApplicationId("1:281101186653:android:78dc372d42219846ce3fb4")
                        .setApiKey("AIzaSyBPCjaRPKu-D0TX4LO6v6fBlcpdfvT-oE0")
                        .setProjectId("mawzafin")
                        .setGcmSenderId("281101186653")
                        .setStorageBucket("mawzafin.firebasestorage.app")
                        .build();
                FirebaseApp.initializeApp(context, options);
            }
            ready = FirebaseApp.getApps(context).size() > 0;
            if (!ready) PushService.saveError(context, "firebase:no_default_app");
        } catch (Throwable problem) {
            ready = false;
            PushService.saveError(context, "firebase:" + problem.getClass().getSimpleName() + ":" + problem.getMessage());
        }
    }
}
