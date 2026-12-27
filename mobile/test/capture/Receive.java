package app.trainingcourt.testreceiver;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import java.io.InputStream;
import java.io.FileOutputStream;
import java.security.MessageDigest;

// Emulator only. No network or storage permission; keep the digest, never the PNG.
public final class Receive extends Activity {
    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        Intent intent = getIntent();
        try {
            if (!Intent.ACTION_SEND.equals(intent.getAction()) || !"image/png".equals(intent.getType())) return;
            Uri uri = intent.getParcelableExtra(Intent.EXTRA_STREAM);
            if (uri == null || !"content".equals(uri.getScheme()) ||
                    !uri.getAuthority().startsWith("app.trainingcourt.mobile.captureqa.")) return;
            MessageDigest hash = MessageDigest.getInstance("SHA-256");
            try (InputStream in = getContentResolver().openInputStream(uri)) {
                byte[] buf = new byte[8192];
                for (int n; (n = in.read(buf)) > 0;) hash.update(buf, 0, n);
            }
            try (FileOutputStream out = openFileOutput("digest", MODE_PRIVATE)) {
                out.write(hash.digest());
            }
        } catch (Exception e) {
            android.util.Log.e("TCReceiver", "PNG handoff failed", e);
        } finally { finish(); }
    }
}
