package com.luxcima.kanakku;

import android.media.AudioManager;
import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import android.webkit.CookieManager;
import com.getcapacitor.BridgeActivity;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.List;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(ShopListenerPlugin.class);   // Shop Mode background listening
        unlockPreview();
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        setVolumeControlStream(AudioManager.STREAM_MUSIC);   // volume buttons control Kanakku's voice (media volume)
    }

    /** "Kanakku Test" only: get Vercel's preview-access cookie before the page loads (normal builds skip this). */
    private void unlockPreview() {
        final String url = BuildConfig.TEST_URL, secret = BuildConfig.VERCEL_BYPASS;
        if (url.isEmpty() || secret.isEmpty()) return;
        Thread t = new Thread(() -> {
            try {
                HttpURLConnection c = (HttpURLConnection) new URL(url + "/?x-vercel-protection-bypass=" + secret + "&x-vercel-set-bypass-cookie=true").openConnection();
                c.setInstanceFollowRedirects(false);
                c.setConnectTimeout(10000);
                c.setReadTimeout(10000);
                List<String> cookies = c.getHeaderFields().get("Set-Cookie");
                if (cookies != null) for (String k : cookies) CookieManager.getInstance().setCookie(url, k);
                CookieManager.getInstance().flush();
                c.disconnect();
            } catch (Exception e) { /* offline: the page shows Vercel's sign-in instead */ }
        });
        t.start();
        try { t.join(12000); } catch (InterruptedException e) { /* go on */ }
    }
}
